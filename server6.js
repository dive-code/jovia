"use strict";
// SERVER 6 - CHECKED + FIXED - TOTAL TO BE PAID = ALL PENDING
// FIXED: Reset saves HASH + Login accepts HASH + PLAIN
// ADDED: REVERSE ALL PENDING WITHDRAWALS x10 BACK TO DASHBOARD
// ADDED: CHECK ONE USER DIAGNOSTIC
// ADDED: CHECK WALLET TRANSACTIONS
module.exports=(app,db,requireUser,requireAdmin)=>{
try{
console.log("🔧 SERVER 6 - FORCED LOADING - CHECKED + FIXED");
if(!app||typeof app.get!=="function"){console.log("⚠️ Server6 skip - no app");return;}
try{
  try{ db.prepare("ALTER TABLE users ADD COLUMN reset_code TEXT").run(); }catch(e){}
  try{ db.prepare("ALTER TABLE users ADD COLUMN reset_expires INTEGER").run(); }catch(e){}
  try{ db.prepare("ALTER TABLE users ADD COLUMN reset_code_expires TEXT").run(); }catch(e){}
}catch(e){ console.log("forgot cols check", e.message); }
const getUserColumns = () => { try{ return db.prepare("PRAGMA table_info(users)").all().map(c=>c.name); }catch(e){ return []; } };
let bcryptLib = null;
try{ bcryptLib = require("bcryptjs"); }catch(e){ try{ bcryptLib = require("bcrypt"); }catch(e2){ bcryptLib = null; } }
const hashPass = async (plain) => { if(!bcryptLib) return String(plain); try{ return await bcryptLib.hash(String(plain), 10); }catch(e){ return String(plain); } };
const checkPass = async (plain, stored) => { if(!stored) return false; if(String(plain) === String(stored)) return true; if(bcryptLib){ try{ if(await bcryptLib.compare(String(plain), String(stored))) return true; }catch(e){} } return false; };
const saveHashedPassword = async (userId, plain) => {
  const cols = getUserColumns(); const hashed = await hashPass(plain);
  try{ if(cols.includes("password")) db.prepare("UPDATE users SET password=? WHERE id=?").run(hashed, userId); }catch(e){}
  try{ if(cols.includes("password_hash")) db.prepare("UPDATE users SET password_hash=? WHERE id=?").run(hashed, userId); }catch(e){}
  try{ if(cols.includes("pass")) db.prepare("UPDATE users SET pass=? WHERE id=?").run(hashed, userId); }catch(e){}
  try{ if(cols.includes("user_password")) db.prepare("UPDATE users SET user_password=? WHERE id=?").run(hashed, userId); }catch(e){}
  return hashed;
};
if(typeof app.use === "function" && !app.__joviaLoginFix){
  app.__joviaLoginFix = true;
  app.use(async (req, res, next) => {
    try{
      const p = String(req.path || req.url || "").split("?")[0];
      const isLogin = (p === "/api/auth/login" || p === "/api/login" || p === "/api/auth/signin" || p === "/api/auth/sign-in");
      if(!isLogin || req.method !== "POST") return next();
      const body = req.body || {};
      const loginId = String(body.username || body.email || body.identifier || body.login || "").trim().toLowerCase();
      const pass = String(body.password || body.pass || "");
      if(!loginId || !pass) return next();
      let user = null;
      try{ user = db.prepare("SELECT * FROM users WHERE email=? COLLATE NOCASE LIMIT 1").get(loginId); }catch(e){}
      if(!user){ try{ user = db.prepare("SELECT * FROM users WHERE username=? COLLATE NOCASE LIMIT 1").get(loginId); }catch(e){} }
      if(!user) return next();
      const cols = getUserColumns(); let ok = false;
      for(const col of ["password","password_hash","pass","user_password"]){ if(cols.includes(col) && user[col]){ if(await checkPass(pass, user[col])){ ok = true; break; } } }
      if(!ok) return next();
      return res.json({ success: true, message: "Login successful", token: "jovia-" + user.id + "-" + Date.now(), user: { id: user.id, username: user.username, email: user.email, full_name: user.full_name || "", phone: user.phone || user.phone_number || "", package: user.package || user.plan || null, account_status: user.account_status || user.status || null } });
    }catch(e){ return next(); }
  });
  try{ if(app._router && app._router.stack && app._router.stack.length>1){ const last = app._router.stack.pop(); app._router.stack.unshift(last); } }catch(e){}
  console.log("✅ LOGIN FIX INSTALLED - HASH + PLAIN GO WORK");
}
app.post("/api/auth/forgot-password", (req,res)=>{
  try{
    const email = String(req.body?.email || "").trim().toLowerCase();
    if(!email || !email.includes("@")) return res.json({ success:false, message:"Enter valid email" });
    let user = null; try{ user = db.prepare("SELECT * FROM users WHERE email=? COLLATE NOCASE LIMIT 1").get(email); }catch(e){}
    if(!user) return res.json({ success:false, message:"Email no found. Check am." });
    const code = Math.floor(100000 + Math.random()*900000).toString();
    const expiresMs = Date.now() + 30*60*1000; const expiresText = new Date(expiresMs).toISOString();
    try{ db.prepare("UPDATE users SET reset_code=? WHERE id=?").run(code, user.id); }catch(e){}
    try{ db.prepare("UPDATE users SET reset_expires=? WHERE id=?").run(expiresMs, user.id); }catch(e){}
    try{ db.prepare("UPDATE users SET reset_code_expires=? WHERE id=?").run(expiresText, user.id); }catch(e){}
    return res.json({ success:true, message:"Code ready", code: code, reset_code: code });
  }catch(e){ return res.status(500).json({ success:false, message:e.message }); }
});
app.post("/api/auth/reset-password", async (req,res)=>{
  try{
    const email = String(req.body?.email || "").trim().toLowerCase();
    const rawCode = String(req.body?.code || req.body?.reset_code || "").trim().replace("JOVIA-","").replace("JOVIA","").trim();
    const newPass = req.body?.password || req.body?.newPassword || req.body?.new_password || "";
    if(!email || !email.includes("@")) return res.json({ success:false, message:"Enter email" });
    if(!rawCode || rawCode.length < 6) return res.json({ success:false, message:"Enter 6-digit code" });
    if(!newPass || String(newPass).length < 6) return res.json({ success:false, message:"Password must be 6+ characters" });
    let user = null; try{ user = db.prepare("SELECT * FROM users WHERE email=? COLLATE NOCASE LIMIT 1").get(email); }catch(e){}
    if(!user) return res.json({ success:false, message:"Email no found" });
    const savedCode = String(user.reset_code || "").trim().replace("JOVIA-","").replace("JOVIA","").trim();
    if(savedCode !== rawCode) return res.json({ success:false, message:"Code wrong. Tap Get Code again." });
    let expired = false;
    if(user.reset_expires){ const v = Number(user.reset_expires); if(!isNaN(v) && v > 0){ if(Date.now() > v) expired = true; } else { const d = new Date(String(user.reset_expires)); if(!isNaN(d.getTime()) && Date.now() > d.getTime()) expired = true; } }
    if(user.reset_code_expires){ const d = new Date(String(user.reset_code_expires)); if(!isNaN(d.getTime()) && Date.now() > d.getTime()) expired = true; }
    if(expired) return res.json({ success:false, message:"Code don expire. Tap Get Code again." });
    await saveHashedPassword(user.id, String(newPass));
    try{ db.prepare("UPDATE users SET reset_code=NULL WHERE id=?").run(user.id); }catch(e){}
    try{ db.prepare("UPDATE users SET reset_expires=NULL WHERE id=?").run(user.id); }catch(e){}
    try{ db.prepare("UPDATE users SET reset_code_expires=NULL WHERE id=?").run(user.id); }catch(e){}
    return res.json({ success:true, message:"Password changed! You fit login now." });
  }catch(e){ return res.status(500).json({ success:false, message:e.message }); }
});
app.post("/api/auth/forgot-password-easy", (req,res)=>{
  try{
    const email = String(req.body?.email || "").trim().toLowerCase();
    if(!email || !email.includes("@")) return res.json({ success:false, message:"Enter valid email" });
    let user=null; try{ user = db.prepare("SELECT * FROM users WHERE email=? COLLATE NOCASE LIMIT 1").get(email); }catch(e){}
    if(!user) return res.json({ success:false, message:"Email no found" });
    const code = Math.floor(100000 + Math.random()*900000).toString();
    const expiresMs = Date.now() + 30*60*1000; const expiresText = new Date(expiresMs).toISOString();
    try{ db.prepare("UPDATE users SET reset_code=? WHERE id=?").run(code, user.id); }catch(e){}
    try{ db.prepare("UPDATE users SET reset_expires=? WHERE id=?").run(expiresMs, user.id); }catch(e){}
    try{ db.prepare("UPDATE users SET reset_code_expires=? WHERE id=?").run(expiresText, user.id); }catch(e){}
    return res.json({ success:true, message:"Code ready", code: code, reset_code: code });
  }catch(e){ return res.json({ success:false, message:e.message }); }
});
app.post("/api/auth/reset-password-easy", async (req,res)=>{
  try{
    const email = String(req.body?.email || "").trim().toLowerCase();
    const code = String(req.body?.code || req.body?.reset_code || "").trim().replace("JOVIA-","").replace("JOVIA","").trim();
    const np = String(req.body?.password || req.body?.newPassword || req.body?.new_password || "");
    if(!email.includes("@")) return res.json({ success:false, message:"Enter email" });
    if(code.length<6) return res.json({ success:false, message:"Enter 6-digit code" });
    if(np.length<6) return res.json({ success:false, message:"Password 6+ chars" });
    let user=null; try{ user = db.prepare("SELECT * FROM users WHERE email=? COLLATE NOCASE LIMIT 1").get(email); }catch(e){}
    if(!user) return res.json({ success:false, message:"Email no found" });
    if(String(user.reset_code||"").trim() !== code) return res.json({ success:false, message:"Code wrong. Get new code." });
    let expired=false;
    if(user.reset_expires){ const v=Number(user.reset_expires); if(!isNaN(v)&&v>0&&Date.now()>v) expired=true; else{ const d=new Date(String(user.reset_expires)); if(!isNaN(d.getTime())&&Date.now()>d.getTime()) expired=true; } }
    if(user.reset_code_expires){ const d=new Date(String(user.reset_code_expires)); if(!isNaN(d.getTime())&&Date.now()>d.getTime()) expired=true; }
    if(expired) return res.json({ success:false, message:"Code don expire. Get new one." });
    await saveHashedPassword(user.id, np);
    try{ db.prepare("UPDATE users SET reset_code=NULL WHERE id=?").run(user.id); }catch(e){}
    try{ db.prepare("UPDATE users SET reset_expires=NULL WHERE id=?").run(user.id); }catch(e){}
    try{ db.prepare("UPDATE users SET reset_code_expires=NULL WHERE id=?").run(user.id); }catch(e){}
    return res.json({ success:true, message:"Password changed!" });
  }catch(e){ return res.json({ success:false, message:e.message }); }
});
const cleanUser=(u)=>{ if(!u) return null; return {id:u?.id||0,username:u?.username||"Unknown",email:u?.email||"",full_name:u?.full_name||"",phone:u?.phone||u?.phone_number||null,package:u?.package||u?.plan||null,account_status:u?.account_status||u?.status||null}; };
const findUpline=(u)=>{ if(!u) return null; try{ const cols=db.prepare("PRAGMA table_info(users)").all().map(c=>c.name); const list=["referrer_id","referred_by","referrer","upline_id","invited_by","sponsor_id","referral_id","parent_id","invite_by","referred_by_code","referral_code_used"]; for(const col of list){ if(!cols.includes(col)) continue; const raw=u[col]; if(!raw) continue; const s=String(raw).trim(); if(!s) continue; let r=null; if(/^\d+$/.test(s)) r=db.prepare("SELECT * FROM users WHERE id=?").get(Number(s)); if(!r){ try{ r=db.prepare("SELECT * FROM users WHERE referral_code=? OR username=? OR email=? LIMIT 1").get(s,s,s); }catch{} } if(!r){ try{ r=db.prepare("SELECT * FROM users WHERE username=? OR email=? LIMIT 1").get(s,s); }catch{} } if(!r){ try{ const cr=db.prepare("SELECT * FROM referral_codes WHERE code=? LIMIT 1").get(s); if(cr&&cr.user_id) r=db.prepare("SELECT * FROM users WHERE id=?").get(cr.user_id); }catch{} } if(r&&r.id!==u.id) return r; } }catch{} return null; };
const buildChain=(start)=>{ if(!start||!start.id) return []; const chain=[]; const seen=new Set([start.id]); let cur=start; for(let lv=1;lv<=5;lv++){ const ref=findUpline(cur); if(!ref) break; if(seen.has(ref.id)){ chain.push({level:lv,...cleanUser(ref),warning:"CIRCULAR"}); break; } seen.add(ref.id); chain.push({level:lv,...cleanUser(ref)}); cur=ref; } return chain; };
const isPending=(s)=>{ const v=String(s||"").toLowerCase().trim(); if(!v) return true; if(["paid","completed","success","successful","rejected","cancelled","canceled","failed","refunded","reversed"].includes(v)) return false; return true; };
const isRegular=(w)=>{ const t=String(w.withdrawal_type||w.type||"").toLowerCase(); if(t.includes("affiliate")) return false; return true; };
const calcTotalToPay=(rows)=>{ const pr=rows.filter(r=>r.is_pending); const withUp=pr.filter(r=>r.upline); const noUp=pr.filter(r=>!r.upline); const reg=pr.filter(r=>r.is_regular); const aff=pr.filter(r=>!r.is_regular); return {total_to_be_paid:pr.reduce((s,x)=>s+Number(x.amount||0),0),total_to_be_paid_count:pr.length,total_to_be_paid_with_upline:withUp.reduce((s,x)=>s+Number(x.amount||0),0),total_to_be_paid_with_upline_count:withUp.length,total_to_be_paid_no_upline:noUp.reduce((s,x)=>s+Number(x.amount||0),0),total_to_be_paid_no_upline_count:noUp.length,total_pending_regular:reg.length,total_pending_regular_amount:reg.reduce((s,x)=>s+Number(x.amount||0),0),total_pending_affiliate:aff.length,total_pending_affiliate_amount:aff.reduce((s,x)=>s+Number(x.amount||0),0),total_pending_all:pr.length,total_pending_all_amount:pr.reduce((s,x)=>s+Number(x.amount||0),0)}; };
const getAll=(filterId,opts)=>{ const o=opts||{}; const out=[]; try{ const raw=db.prepare("SELECT * FROM withdrawals ORDER BY id DESC LIMIT 1000").all(); for(const w of raw){ if(o.onlyPending && !isPending(w.status)) continue; if(o.onlyRegular && !isRegular(w)) continue; if(o.onlyAffiliate && isRegular(w)) continue; let user=null; try{ if(w.user_id) user=db.prepare("SELECT * FROM users WHERE id=?").get(Number(w.user_id)); }catch{} if(!user&&w.username){ try{ user=db.prepare("SELECT * FROM users WHERE username=? COLLATE NOCASE LIMIT 1").get(w.username); }catch{} } if(!user&&w.email){ try{ user=db.prepare("SELECT * FROM users WHERE email=? COLLATE NOCASE LIMIT 1").get(w.email); }catch{} } if(!user) user={id:Number(w.user_id||0),username:w.username||"Unknown",email:w.email||""}; const chain=buildChain(user); const up=chain[0]||null; if(filterId&&!chain.some(c=>c.id===Number(filterId))) continue; out.push({withdrawal_id:w.id,amount:Number(w.amount||0),points_used:Number(w.points_used||0),status:w.status,withdrawal_type:w.withdrawal_type||w.type,code:w.code||"",bank_name:w.bank_name||"",account_name:w.account_name||"",account_number:w.account_number||"",created_at:w.created_at,user:cleanUser(user),upline:up?cleanUser(up):null,upline_chain:chain,upline_summary:chain.length?chain.map(c=>`L${c.level}: ${c.username}`).join(" -> "):"No upline",has_upline:chain.length>0,is_regular:isRegular(w),is_pending:isPending(w.status)}); } }catch(e){ console.log("server6 getAll",e.message); } return out; };
const groupByUpline=(rows)=>{ const map=new Map(); let noC=0,noT=0,noPendingC=0,noPendingT=0; for(const r of rows){ if(!r.upline){ noC++; noT+=Number(r.amount||0); if(r.is_pending){ noPendingC++; noPendingT+=Number(r.amount||0); } continue; } if(!map.has(r.upline.id)) map.set(r.upline.id,{upline:r.upline,ids:new Set(),downlines:[],withdrawals:[],total_withdrawals_count:0,total_withdrawn_amount:0,pending_withdrawals_count:0,pending_amount:0,pending_downlines:new Set(),pending_regular_count:0,pending_regular_amount:0}); const g=map.get(r.upline.id); g.total_withdrawals_count++; g.total_withdrawn_amount+=Number(r.amount||0); g.withdrawals.push({withdrawal_id:r.withdrawal_id,amount:r.amount,status:r.status,withdrawal_type:r.withdrawal_type,created_at:r.created_at,user:r.user,is_regular:r.is_regular,is_pending:r.is_pending}); if(!g.ids.has(r.user.id)){ g.ids.add(r.user.id); g.downlines.push(r.user); } if(r.is_pending){ g.pending_withdrawals_count++; g.pending_amount+=Number(r.amount||0); if(!g.pending_downlines.has(r.user.id)){ g.pending_downlines.add(r.user.id); } } if(r.is_pending&&r.is_regular){ g.pending_regular_count++; g.pending_regular_amount+=Number(r.amount||0); } } const uplines=Array.from(map.values()).map(g=>({upline:g.upline,downlines_who_withdrew_count:g.downlines.length,total_withdrawals_count:g.total_withdrawals_count,total_withdrawn_amount:g.total_withdrawn_amount,pending_withdrawals_count:g.pending_withdrawals_count,pending_amount:g.pending_amount,pending_regular_count:g.pending_regular_count,pending_regular_amount:g.pending_regular_amount,total_to_be_paid_for_this_upline:g.pending_amount,pending_downlines_count:g.pending_downlines.size,downlines:g.downlines,withdrawals:g.withdrawals,pending_withdrawals:g.withdrawals.filter(x=>x.is_pending),pending_regular_withdrawals:g.withdrawals.filter(x=>x.is_pending&&x.is_regular)})).sort((a,b)=>b.pending_amount-a.pending_amount); return {uplines,noC,noT,noPendingC,noPendingT}; };
const parseFilter=(req)=>{ const q=req.query||{}; const t=String(q.type||q.filter||"").toLowerCase(); return {onlyPending: String(q.status||"").toLowerCase()==="pending" || t.includes("pending") || q.pending==="1", onlyRegular: t.includes("regular") || t.includes("wallet") || q.regular==="1", onlyAffiliate: t.includes("affiliate")}; };
const oneUpline=(req,res)=>{ try{ const uplineId=Number(req.params?.id||0); if(!uplineId) return res.status(400).json({success:false,message:"Upline ID required"}); const uplineUser=db.prepare("SELECT * FROM users WHERE id=?").get(uplineId); if(!uplineUser) return res.status(404).json({success:false,message:"Upline user not found"}); const f=parseFilter(req); const rows=getAll(uplineId,f); const allRows=getAll(uplineId,{onlyPending:true}); const uniq=new Map(); let total=0; for(const r of rows){ total+=Number(r.amount||0); if(!uniq.has(r.user.id)) uniq.set(r.user.id,r.user); } const tot=calcTotalToPay(allRows); return res.json({success:true,filter:f,upline:cleanUser(uplineUser),downlines_who_withdrew_count:uniq.size,total_withdrawals_count:rows.length,total_withdrawn_amount:total,pending_regular_count:allRows.length,pending_regular_amount:tot.total_to_be_paid,pending_regular_downlines_count:new Set(allRows.map(x=>x.user.id)).size,total_to_be_paid:tot.total_to_be_paid,total_to_be_paid_count:tot.total_to_be_paid_count,total_to_be_paid_for_this_upline:tot.total_to_be_paid,downlines:Array.from(uniq.values()),withdrawals:rows,pending_regular_withdrawals:allRows}); }catch(e){ return res.status(500).json({success:false,message:e.message}); } };
const byUplineHandler=(req,res,forced)=>{ try{ const f=forced||parseFilter(req); const rows=getAll(null,f); const g=groupByUpline(rows); const tot=calcTotalToPay(rows); return res.json({success:true,filter:f,total_withdrawals:rows.length,total_pending_regular:tot.total_pending_regular,total_pending_regular_amount:tot.total_pending_regular_amount,total_to_be_paid:tot.total_to_be_paid,total_to_be_paid_count:tot.total_to_be_paid_count,total_to_be_paid_with_upline:tot.total_to_be_paid_with_upline,total_to_be_paid_with_upline_count:tot.total_to_be_paid_with_upline_count,total_to_be_paid_no_upline:tot.total_to_be_paid_no_upline,total_to_be_paid_no_upline_count:tot.total_to_be_paid_no_upline_count,total_pending_all:tot.total_pending_all,total_pending_all_amount:tot.total_pending_all_amount,total_uplines_with_withdrawing_downlines:g.uplines.length,no_upline:{count_withdrawals:g.noC,total_amount:g.noT,pending_count:g.noPendingC,pending_amount:g.noPendingT},uplines:g.uplines}); }catch(e){ return res.status(500).json({success:false,message:e.message}); } };
const allHandler=(req,res,forced)=>{ try{ const f=forced||parseFilter(req); const rows=getAll(null,f); const tot=calcTotalToPay(rows); return res.json({success:true,filter:f,total_withdrawals:rows.length,total_to_be_paid:tot.total_to_be_paid,total_to_be_paid_count:tot.total_to_be_paid_count,total_to_be_paid_with_upline:tot.total_to_be_paid_with_upline,total_to_be_paid_no_upline:tot.total_to_be_paid_no_upline,total_pending_regular:tot.total_pending_regular,total_pending_regular_amount:tot.total_pending_regular_amount,withdrawals:rows}); }catch(e){ return res.status(500).json({success:false,message:e.message}); } };
const debugHandler=(req,res)=>{ try{ const raw=db.prepare("SELECT id,user_id,username,amount,status,withdrawal_type,type,code,created_at FROM withdrawals ORDER BY id DESC LIMIT 100").all(); const byStatus={}; const byType={}; let totalAll=0,totalPending=0,pendingCount=0; for(const w of raw){ const s=String(w.status||"").toLowerCase()||"(empty)"; const t=String(w.withdrawal_type||w.type||"").toLowerCase()||"(empty)"; byStatus[s]=(byStatus[s]||{count:0,amount:0}); byStatus[s].count++; byStatus[s].amount+=Number(w.amount||0); byType[t]=(byType[t]||{count:0,amount:0}); byType[t].count++; byType[t].amount+=Number(w.amount||0); totalAll+=Number(w.amount||0); if(isPending(w.status)){ pendingCount++; totalPending+=Number(w.amount||0); } } return res.json({success:true,total_rows_in_sample:raw.length,total_all_amount_sample:totalAll,total_pending_sample:pendingCount,total_to_be_paid_sample:totalPending,by_status:byStatus,by_type:byType,last_20:raw.slice(0,20)}); }catch(e){ return res.status(500).json({success:false,message:e.message}); } };
// ===== REVERSE ALL PENDING WITHDRAWALS x10 BACK TO DASHBOARD =====
const REVERSE_KEY = "jovia123";
const findBalanceColumns = () => {
  const cols = getUserColumns();
  const list = ["balance","wallet_balance","wallet","available_balance","earnings","total_balance","account_balance","main_balance","affiliate_balance","regular_balance"];
  return list.filter(c=>cols.includes(c));
};
app.get("/api/admin/reverse-x10/preview", (req,res)=>{
  try{
    if(String(req.query.key||"") !== REVERSE_KEY) return res.json({success:false,message:"Add ?key=jovia123"});
    const balCols = findBalanceColumns();
    const rows = db.prepare("SELECT * FROM withdrawals ORDER BY id DESC").all().filter(w => isPending(w.status));
    const totalAdmin = rows.reduce((s,w)=>s+Number(w.amount||0),0);
    return res.json({ success:true, balance_columns_found:balCols, main_balance_column:balCols[0]||null, user_columns:getUserColumns(), pending_count:rows.length, total_admin_amount:totalAdmin, total_to_return_x10:totalAdmin*10, sample:rows.slice(0,20).map(w=>({id:w.id,user_id:w.user_id,username:w.username,admin_amount:Number(w.amount||0),return_amount:Number(w.amount||0)*10,status:w.status,type:w.withdrawal_type||w.type})) });
  }catch(e){ return res.json({success:false,message:e.message}); }
});
const reverseX10Handler = (req,res)=>{
  try{
    const key = String(req.query.key||req.body?.key||"");
    const confirm = String(req.query.confirm||req.body?.confirm||"");
    if(key !== REVERSE_KEY) return res.json({success:false,message:"Wrong key"});
    if(confirm !== "YES") return res.json({success:false,message:"Add &confirm=YES if you sure"});
    const balCols = findBalanceColumns();
    if(!balCols.length) return res.json({success:false,message:"I no find balance column. Check preview.",user_columns:getUserColumns()});
    const balCol = balCols[0];
    const rows = db.prepare("SELECT * FROM withdrawals ORDER BY id ASC").all().filter(w => isPending(w.status));
    let done=0, skipped=0, totalReturned=0; const errors=[];
    const runAll = db.transaction(()=>{
      for(const w of rows){
        const returnAmt = Number(w.amount||0) * 10;
        if(returnAmt <= 0){ skipped++; continue; }
        let user=null;
        if(w.user_id){ try{ user=db.prepare("SELECT * FROM users WHERE id=?").get(Number(w.user_id)); }catch(e){} }
        if(!user && w.username){ try{ user=db.prepare("SELECT * FROM users WHERE username=? COLLATE NOCASE LIMIT 1").get(w.username); }catch(e){} }
        if(!user && w.email){ try{ user=db.prepare("SELECT * FROM users WHERE email=? COLLATE NOCASE LIMIT 1").get(w.email); }catch(e){} }
        if(!user){ skipped++; errors.push({withdrawal_id:w.id,reason:"user not found",username:w.username}); continue; }
        db.prepare(`UPDATE users SET ${balCol} = COALESCE(${balCol},0) + ? WHERE id=?`).run(returnAmt, user.id);
        try{ db.prepare("UPDATE withdrawals SET status='reversed' WHERE id=?").run(w.id); }catch(e){}
        done++; totalReturned += returnAmt;
      }
    });
    runAll();
    return res.json({success:true,message:"Done! Money don return x10 to dashboard",reversed_count:done,skipped,total_returned:totalReturned,balance_column:balCol,errors:errors.slice(0,20)});
  }catch(e){ return res.json({success:false,message:e.message}); }
};
app.get("/api/admin/reverse-x10/do", reverseX10Handler);
app.post("/api/admin/reverse-x10/do", reverseX10Handler);
console.log("✅ REVERSE x10 READY");
// ===== END REVERSE x10 =====
// ===== CHECK ONE USER - DIAGNOSTIC =====
app.get("/api/admin/check-user", (req,res)=>{
  try{
    if(String(req.query.key||"") !== "jovia123") return res.json({success:false,message:"Add ?key=jovia123&username=CHIVIC"});
    const username = String(req.query.username||"").trim();
    let user=null;
    try{ user=db.prepare("SELECT * FROM users WHERE username=? COLLATE NOCASE LIMIT 1").get(username); }catch(e){}
    if(!user) return res.json({success:false,message:"User not found",username});
    const safeUser={...user};
    delete safeUser.password; delete safeUser.password_hash; delete safeUser.pass;
    let tables=[];
    try{ tables=db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(t=>t.name); }catch(e){}
    let withdrawals=[];
    try{ withdrawals=db.prepare("SELECT * FROM withdrawals WHERE user_id=? OR username=? COLLATE NOCASE ORDER BY id DESC LIMIT 20").all(user.id, username); }catch(e){ withdrawals=[{error:e.message}]; }
    let transactions=[]; let transactionColumns=[];
    try{ transactionColumns=db.prepare("PRAGMA table_info(transactions)").all().map(c=>c.name); }catch(e){}
    try{
      if(transactionColumns.includes("user_id")) transactions=db.prepare("SELECT * FROM transactions WHERE user_id=? ORDER BY id DESC LIMIT 20").all(user.id);
      else if(transactionColumns.includes("username")) transactions=db.prepare("SELECT * FROM transactions WHERE username=? COLLATE NOCASE ORDER BY id DESC LIMIT 20").all(username);
    }catch(e){ transactions=[{error:e.message}]; }
    return res.json({success:true,user:safeUser,user_columns:getUserColumns(),tables,withdrawals,transaction_columns:transactionColumns,transactions});
  }catch(e){ return res.json({success:false,message:e.message}); }
});
console.log("✅ CHECK USER READY");
// ===== END CHECK USER =====
// ===== CHECK WALLET TRANSACTIONS =====
app.get("/api/admin/check-wallet", (req,res)=>{
  try{
    if(String(req.query.key||"") !== "jovia123") return res.json({success:false,message:"Add ?key=jovia123&username=CHIVIC"});
    const username=String(req.query.username||"").trim();
    let user=db.prepare("SELECT * FROM users WHERE username=? COLLATE NOCASE LIMIT 1").get(username);
    if(!user) return res.json({success:false,message:"User not found"});
    const cols=db.prepare("PRAGMA table_info(wallet_transactions)").all().map(c=>c.name);
    let rows=[];
    try{
      if(cols.includes("user_id")) rows=db.prepare("SELECT * FROM wallet_transactions WHERE user_id=? ORDER BY id DESC LIMIT 20").all(user.id);
      else if(cols.includes("username")) rows=db.prepare("SELECT * FROM wallet_transactions WHERE username=? COLLATE NOCASE ORDER BY id DESC LIMIT 20").all(username);
    }catch(e){ rows=[{error:e.message}]; }
    return res.json({success:true,username,user_id:user.id,balance:user.balance,wallet:user.wallet,wallet_balance:user.wallet_balance,affiliate_balance:user.affiliate_balance,total_earned:user.total_earned,wallet_transaction_columns:cols,wallet_transactions:rows});
  }catch(e){ return res.json({success:false,message:e.message}); }
});
console.log("✅ CHECK WALLET READY");
// ===== END CHECK WALLET =====
try{
  if(typeof app.use==="function" && !app.__server6UplineInstalled){
    app.__server6UplineInstalled=true;
    app.use((req,res,next)=>{
      try{
        const p=String(req.path||req.url||"").split("?")[0];
        if(p==="/api/withdraw-upline/debug"){ if(req.method!=="GET") return next(); return debugHandler(req,res); }
        const isPendingAll=(p==="/api/withdraw-upline/pending/all"||p==="/api/withdraw-upline/regular/all"||p==="/api/admin/withdrawals/pending/all");
        const isPendingBy=(p==="/api/withdraw-upline/pending/by-upline"||p==="/api/withdraw-upline/regular/by-upline"||p==="/api/admin/withdrawals/pending/by-upline"||p==="/api/admin/withdrawals/regular/by-upline");
        const isAll=(p==="/api/withdraw-upline/all"||p==="/api/admin/withdrawals/with-upline");
        const isBy=(p==="/api/withdraw-upline/by-upline"||p==="/api/admin/withdrawals/by-upline"||p==="/api/admin/withdrawals/upline-report");
        const mOne=p.match(/^\/api\/withdraw-upline\/upline\/(\d+)$/);
        const mOne2=p.match(/^\/api\/admin\/withdrawals\/upline\/(\d+)$/);
        const mPendingOne=p.match(/^\/api\/withdraw-upline\/pending\/upline\/(\d+)$/);
        if(!isPendingAll&&!isPendingBy&&!isAll&&!isBy&&!mOne&&!mOne2&&!mPendingOne) return next();
        if(req.method!=="GET") return next();
        if(isPendingAll) return allHandler(req,res,{onlyPending:true});
        if(isPendingBy) return byUplineHandler(req,res,{onlyPending:true});
        if(isAll) return allHandler(req,res);
        if(isBy) return byUplineHandler(req,res);
        if(mPendingOne){ req.params={id:mPendingOne[1]}; return oneUpline(req,res); }
        return next();
      }catch(e){ return res.status(500).json({success:false,message:e.message}); }
    });
    try{ if(app._router&&app._router.stack&&app._router.stack.length>1){ const last=app._router.stack.pop(); app._router.stack.unshift(last); } }catch{}
    console.log("✅ SERVER 6 TOP INTERCEPTOR INSTALLED - CHECKED FIXED");
  }
}catch(e){ console.log("Server6 interceptor fail",e.message); }
app.get("/api/server6/ping",(req,res)=>{ return res.json({success:true,message:"Server6 dey work ✅ - CHECKED FIXED"}); });
app.get("/api/withdraw-upline/debug",debugHandler);
app.get("/api/withdraw-upline/pending/all",(req,res)=>allHandler(req,res,{onlyPending:true}));
app.get("/api/withdraw-upline/pending/by-upline",(req,res)=>byUplineHandler(req,res,{onlyPending:true}));
app.get("/api/withdraw-upline/regular/all",(req,res)=>allHandler(req,res,{onlyPending:true}));
app.get("/api/withdraw-upline/regular/by-upline",(req,res)=>byUplineHandler(req,res,{onlyPending:true}));
app.get("/api/withdraw-upline/pending/upline/:id",oneUpline);
app.get("/api/admin/withdrawals/pending/all",(req,res)=>allHandler(req,res,{onlyPending:true}));
app.get("/api/admin/withdrawals/pending/by-upline",(req,res)=>byUplineHandler(req,res,{onlyPending:true}));
app.get("/api/admin/withdrawals/regular/by-upline",(req,res)=>byUplineHandler(req,res,{onlyPending:true}));
app.get("/api/withdraw-upline/all",(req,res)=>allHandler(req,res));
app.get("/api/withdraw-upline/by-upline",(req,res)=>byUplineHandler(req,res));
app.get("/api/withdraw-upline/upline/:id",oneUpline);
app.get("/api/admin/withdrawals/with-upline",(req,res)=>allHandler(req,res));
app.get("/api/admin/withdrawals/by-upline",(req,res)=>byUplineHandler(req,res));
app.get("/api/admin/withdrawals/upline-report",(req,res)=>byUplineHandler(req,res));
app.get("/api/admin/withdrawals/upline/:id",oneUpline);
console.log("✅ SERVER 6 READY - CHECKED FIXED - TOTAL = ALL PENDING");
}catch(e){ console.log("⚠️ Server 6 load error (no crash):",e.message); }
};
