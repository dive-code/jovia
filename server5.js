"use strict";
// SERVER 5 - PRIVATE MESSAGES - FORCED + AUTO V3 + V4 + V5 + V5-B - BY PERSON + BY CODE + ONE CODE ONE TIME - NO AUTH BLOCK
// V4-FINAL: Wallet refund = amount x10 points (6000 Naira = 60000 pts), Affiliate = amount Naira only, Topup ALL wallet users
// V5: SUMMARY - PACKAGE + TOTAL PENDING AMOUNT
// V5-B: GOLD + SILVER NAMES ONLY - FIXED: withdrawals username column
// V6-FIXED: ONLINE SUPPORT - User send proof + screenshot to Admin, Admin reply - support.html + Vendor page
// V6-FIXED-2: No double-save, Admin screenshot always return, all returns fixed
// V7-NEW: WITHDRAWAL + UPLINE TRACKER - user + upline + list of uplines + downlines wey withdraw separately
module.exports=(app,db,requireUser,requireAdmin)=>{
try{
console.log("🔧 SERVER 5 - FORCED LOADING");
if(!app||typeof app.post!=="function"){console.log("⚠️ Server5 skip - no app");return;}

// ---------- FORCED HELPERS ----------
const exists5=(p,m)=>{try{if(!app._router?.stack)return false;return app._router.stack.some(l=>l.route&&l.route.path===p&&String(Object.keys(l.route.methods)[0]).toLowerCase()===String(m).toLowerCase())}catch{return false}};
const force5=(m,p,...h)=>{
  try{if(app._router?.stack) app._router.stack=app._router.stack.filter(l=>!l.route||l.route.path!==p||String(Object.keys(l.route.methods)[0]).toLowerCase()!==String(m).toLowerCase())}catch{}
  try{app._allow=true;app.allow=true;app.__allow=true;app._allowRoutes=true;global.__allow=true;global._allow=true;}catch{}
  try{app[m.toLowerCase()](p,...h);if(exists5(p,m)){console.log("✅ S5 FORCE "+m.toUpperCase()+" "+p+" (normal)");return true}}catch(e){console.log("⚠️ S5 normal failed",p,e.message)}
  try{
    const Layer=require("express/lib/router/layer");
    const Route=require("express/lib/router/route");
    const route=new Route(p);
    route[m.toLowerCase()](h);
    const layer=new Layer(p,{sensitive:false,strict:false,end:true},route.dispatch.bind(route));
    layer.route=route;
    if(!app._router) app._router={stack:[]};
    if(!app._router.stack) app._router.stack=[];
    app._router.stack.push(layer);
    console.log("✅ S5 FORCE "+m.toUpperCase()+" "+p+" (DIRECT BYPASS)");
    return true;
  }catch(e){console.log("❌ S5 FORCE FAILED",p,e.message);return false}
};
const ADMIN_PASS=process.env.ADMIN_PASSWORD||"Divine@@1";
const sGuard5=(req,res,next)=>{return next();};
const openGuard5=(req,res,next)=>{return next();};
const getSessionUser5=req=>{try{if(req.session?.userId)return db.prepare("SELECT * FROM users WHERE id=?").get(Number(req.session.userId));if(req.session?.user_id)return db.prepare("SELECT * FROM users WHERE id=?").get(Number(req.session.user_id));if(req.session?.user?.id)return db.prepare("SELECT * FROM users WHERE id=?").get(Number(req.session.user.id));if(req.user?.id)return db.prepare("SELECT * FROM users WHERE id=?").get(Number(req.user.id));if(req.userId)return db.prepare("SELECT * FROM users WHERE id=?").get(Number(req.userId));return null}catch{return null}};
const getSessionUserId5=req=>{const u=getSessionUser5(req);if(u)return Number(u.id);return 0};
const findUserByAny5=(req)=>{try{const sid=getSessionUserId5(req);if(sid){const u=db.prepare("SELECT * FROM users WHERE id=?").get(sid);if(u)return u;}const b=req.body||{},q=req.query||{};const em=String(b.email||q.email||"").trim().toLowerCase();if(em){const u=db.prepare("SELECT * FROM users WHERE LOWER(TRIM(email))=LOWER(TRIM(?)) LIMIT 1").get(em);if(u)return u;}const un=String(b.username||q.username||b.user||"").trim();if(un&&!un.includes("@")){const u=db.prepare("SELECT * FROM users WHERE username=? COLLATE NOCASE").get(un);if(u)return u;}const id=Number(b.userId||b.user_id||b.id||q.userId||q.user_id||q.id||0);if(id){const u=db.prepare("SELECT * FROM users WHERE id=?").get(id);if(u)return u;}return null}catch{return null}};
const getUserId5=req=>{try{if(req.userId){const u=db.prepare("SELECT * FROM users WHERE id=?").get(Number(req.userId));if(u)return Number(u.id);}if(req.user?.id){const u=db.prepare("SELECT * FROM users WHERE id=?").get(Number(req.user.id));if(u)return Number(u.id);}}catch{}const u=findUserByAny5(req);return u?Number(u.id):0};
const userGuard5=(req,res,next)=>{try{if(typeof requireUser==="function")return requireUser(req,res,next);const u=findUserByAny5(req);if(u){req.userId=u.id;return next()}return res.status(401).json({success:false,message:"Session expired - login again"})}catch(e){return res.status(401).json({success:false,message:"Session expired"})}};
const notify5=(uid,title,msg)=>{try{db.prepare("INSERT INTO notifications (user_id,title,message) VALUES (?,?,?)").run(uid,title,msg)}catch{try{db.exec("CREATE TABLE IF NOT EXISTS notifications (id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER,title TEXT,message TEXT,type TEXT DEFAULT 'system',is_read INTEGER DEFAULT 0,created_at TEXT DEFAULT (datetime('now')))");db.prepare("INSERT INTO notifications (user_id,title,message) VALUES (?,?,?)").run(uid,title,msg)}catch{}}};

// ---------- Tables ----------
try{db.exec(`CREATE TABLE IF NOT EXISTS private_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, sender_id INTEGER, sender_role TEXT DEFAULT 'admin', receiver_id INTEGER, user_id INTEGER, title TEXT DEFAULT '', message TEXT, is_read INTEGER DEFAULT 0, created_at TEXT DEFAULT (datetime('now')))`)}catch{}
try{const c=db.prepare("PRAGMA table_info(private_messages)").all().map(x=>x.name);if(!c.includes("user_id"))db.exec("ALTER TABLE private_messages ADD COLUMN user_id INTEGER");if(!c.includes("title"))db.exec("ALTER TABLE private_messages ADD COLUMN title TEXT DEFAULT ''");if(!c.includes("is_read"))db.exec("ALTER TABLE private_messages ADD COLUMN is_read INTEGER DEFAULT 0");}catch{}

// ---------- WITHDRAWALS CODE TRACKING - FIXED MIGRATION ----------
try{
  db.exec(`CREATE TABLE IF NOT EXISTS withdrawals (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, username TEXT, email TEXT, amount INTEGER DEFAULT 0, points_used INTEGER DEFAULT 0, converted_amount INTEGER DEFAULT 0, conversion_rate INTEGER DEFAULT 10, withdrawal_type TEXT DEFAULT 'affiliate', type TEXT DEFAULT 'affiliate', country TEXT DEFAULT 'Nigeria', method TEXT DEFAULT 'BANK', bank_name TEXT DEFAULT '', account_name TEXT DEFAULT '', account_number TEXT DEFAULT '', status TEXT DEFAULT 'pending', created_at TEXT DEFAULT (datetime('now')), code TEXT DEFAULT '', duplicate_of INTEGER DEFAULT 0, cancel_reason TEXT DEFAULT '')`);
  const wc0=db.prepare("PRAGMA table_info(withdrawals)").all().map(x=>x.name);
  const needCols={
    user_id:"INTEGER DEFAULT 0",
    username:"TEXT DEFAULT ''",
    email:"TEXT DEFAULT ''",
    amount:"INTEGER DEFAULT 0",
    points_used:"INTEGER DEFAULT 0",
    converted_amount:"INTEGER DEFAULT 0",
    conversion_rate:"INTEGER DEFAULT 10",
    withdrawal_type:"TEXT DEFAULT 'affiliate'",
    type:"TEXT DEFAULT 'affiliate'",
    country:"TEXT DEFAULT 'Nigeria'",
    method:"TEXT DEFAULT 'BANK'",
    bank_name:"TEXT DEFAULT ''",
    account_name:"TEXT DEFAULT ''",
    account_number:"TEXT DEFAULT ''",
    status:"TEXT DEFAULT 'pending'",
    created_at:"TEXT DEFAULT (datetime('now'))",
    code:"TEXT DEFAULT ''",
    duplicate_of:"INTEGER DEFAULT 0",
    cancel_reason:"TEXT DEFAULT ''"
  };
  for(const col in needCols){
    if(!wc0.includes(col)){
      try{ db.exec(`ALTER TABLE withdrawals ADD COLUMN ${col} ${needCols[col]}`); console.log("✅ withdrawals added missing column:",col); }catch(e){ console.log("withdrawals add col fail",col,e.message); }
    }
  }
  try{ db.exec(`UPDATE withdrawals SET username=(SELECT username FROM users WHERE users.id=withdrawals.user_id) WHERE (username IS NULL OR TRIM(username)='') AND user_id IS NOT NULL`); }catch{}
  try{ db.exec(`UPDATE withdrawals SET email=(SELECT email FROM users WHERE users.id=withdrawals.user_id) WHERE (email IS NULL OR TRIM(email)='') AND user_id IS NOT NULL`); }catch{}
}catch(e){console.log("withdrawals migrate",e.message)}

// ========== 🔥 AUTO V3 - BY PERSON + BY CODE + V4 REFUND FIX ==========
let _origPrepare5=null;
let _autoRunning5=false;
function _prep5(){
  try{if(typeof _origPrepare5==="function") return _origPrepare5;}catch{}
  return db.prepare.bind(db);
}
function _isTrueAffiliate5(c){
  const t = String(c.withdrawal_type||c.type||"").toLowerCase();
  const pts = Number(c.points_used||0);
  const naira = Number(c.amount||0);
  if(t.includes("wallet")) return false;
  if(t.includes("affiliate") && pts >= naira && naira>0) return true;
  if(pts>0 && pts < naira) return false;
  if(t.includes("affiliate")) return false;
  return false;
}
function _pointsRefund5(c){
  if(_isTrueAffiliate5(c)){
    return Math.max(Number(c.amount||0), Number(c.points_used||0));
  }
  const fromNaira = Number(c.amount||0) * 10;
  const stored = Number(c.points_used||0);
  const fromConverted = Number(c.converted_amount||0) * 10;
  return Math.max(fromNaira, stored, fromConverted);
}
function _balCol5(c){
  return _isTrueAffiliate5(c) ? "affiliate_balance" : "wallet_balance";
}
function _cancelBigger5(prep, keep, c, reason){
  prep(`UPDATE withdrawals SET status='rejected', cancel_reason=?, duplicate_of=? WHERE id=?`).run(reason, keep.id, c.id);
  const balCol=_balCol5(c);
  const refundAmt=_pointsRefund5(c);
  const unit=balCol==="affiliate_balance" ? "₦" : "points";
  prep(`UPDATE users SET ${balCol}=COALESCE(${balCol},0)+? WHERE id=?`).run(refundAmt, c.user_id);
  try{prep(`INSERT INTO wallet_transactions (user_id,type,amount,description,created_at) VALUES (?, 'withdrawal_refund', ?, ?, datetime('now'))`).run(c.user_id,refundAmt,`AUTO REFUND V4-FIXED - ${reason} - bigger ₦${c.amount} (${refundAmt} ${unit}) cancelled, small #${keep.id} kept`)}catch{}
  try{notify5(c.user_id,"Withdrawal Auto-Refunded",`Your bigger withdrawal ₦${Number(c.amount).toLocaleString()} with code ${c.code||"-"} don auto-cancel. Your ${Number(refundAmt).toLocaleString()} ${unit} don refund back FULL. Small ₦${Number(keep.amount).toLocaleString()} remain for admin to pay.`)}catch{}
  return refundAmt;
}
function autoFixDuplicates5(){
  if(_autoRunning5) return {fixed:0,refunded:0,details:[]};
  try{
    _autoRunning5=true;
    const prep=_prep5();
    let fixed=0, refunded=0; const details=[];
    try{
      const dups=prep(`SELECT UPPER(TRIM(code)) as code FROM withdrawals WHERE code!='' AND code IS NOT NULL AND TRIM(code)!='' AND status='pending' GROUP BY UPPER(TRIM(code)) HAVING COUNT(*)>1`).all();
      for(const d of dups){
        const rows=prep(`SELECT * FROM withdrawals WHERE UPPER(TRIM(code))=UPPER(TRIM(?)) AND status='pending' ORDER BY amount ASC, id ASC`).all(d.code);
        const keep=rows[0];
        for(const c of rows.slice(1)){
          const amt=_cancelBigger5(prep, keep, c, 'AUTO V3 - Duplicate code - bigger auto-cancelled');
          fixed++; refunded+=Number(amt||0);
          details.push({type:"BY_CODE",code:d.code,kept:keep.username+' ₦'+keep.amount,cancelled:c.username+' ₦'+c.amount,refunded:amt});
        }
      }
    }catch(e){console.log("V3 code",e.message)}
    try{
      const users=prep(`SELECT user_id FROM withdrawals WHERE status='pending' GROUP BY user_id HAVING COUNT(*)>1`).all();
      for(const u of users){
        const rows=prep(`SELECT * FROM withdrawals WHERE user_id=? AND status='pending' ORDER BY amount ASC, id ASC`).all(u.user_id);
        if(rows.length<=1) continue;
        const keep=rows[0];
        for(const c of rows.slice(1)){
          const amt=_cancelBigger5(prep, keep, c, 'AUTO V3 - Same person 2 withdrawals - bigger auto-cancelled, small kept');
          fixed++; refunded+=Number(amt||0);
          details.push({type:"BY_PERSON",user:keep.username,kept:'₦'+keep.amount+' code:'+(keep.code||'-'),cancelled:'₦'+c.amount+' code:'+(c.code||'-'),refunded:amt});
        }
      }
    }catch(e){console.log("V3 person",e.message)}
    if(fixed>0) console.log(`🤖 V3 AUTO: ${fixed} fixed, ${refunded} refunded`);
    _autoRunning5=false;
    return {fixed,refunded,details};
  }catch(e){_autoRunning5=false;console.log("autoFix V3 error",e.message);return {fixed:0,refunded:0,details:[]}}
}
function isCodeAlreadyUsed5(code){
  if(!code) return {used:false};
  try{
    const clean=String(code).trim().toUpperCase();
    const found=_prep5()(`SELECT * FROM withdrawals WHERE UPPER(TRIM(code))=? LIMIT 1`).get(clean);
    if(found) return {used:true, by_user_id:found.user_id, by_username:found.username, old_id:found.id, old_amount:found.amount, old_status:found.status};
    return {used:false};
  }catch{return {used:false}}
}
global.isCodeAlreadyUsed5=isCodeAlreadyUsed5;
global.autoFixDuplicates5=autoFixDuplicates5;

// WRAP db.prepare
try{
  if(db && typeof db.prepare==="function" && !db.__autoWrapped5){
    _origPrepare5=db.prepare.bind(db);
    global._origPrepare5=_origPrepare5;
    const _orig5=_origPrepare5;
    db.prepare=function(sql,...rest){
      const stmt=_orig5(sql,...rest);
      try{
        const s=String(sql||"").toUpperCase();
        if(s.includes("INSERT INTO WITHDRAWALS") && stmt && typeof stmt.run==="function"){
          const origRun=stmt.run.bind(stmt);
          stmt.run=function(...args){
            const r=origRun(...args);
            setTimeout(()=>{try{autoFixDuplicates5()}catch{}},200);
            return r;
          };
        }
      }catch{}
      return stmt;
    };
    db.__autoWrapped5=true;
    _origPrepare5=_orig5;
    global._origPrepare5=_orig5;
  }
}catch(e){console.log("wrap prepare",e.message)}
try{setTimeout(()=>autoFixDuplicates5(),2000)}catch{}
setInterval(()=>{try{autoFixDuplicates5()}catch{}},30000);

// ========== PRIVATE MESSAGES - FORCED ==========
force5("post","/api/admin/private-messages",(req,res)=>{
  try{
    const b=req.body||{},q=req.query||{},p=req.params||{};
    const msg=String(b.message||b.text||b.content||b.body||"").trim();
    const title=String(b.title||b.subject||"Message from Admin").trim();
    let rawVal = b.userId||b.user_id||b.receiver_id||b.receiverId||b.target_id||b.targetId||b.to||b.recipient||b.receiver||b.target||b.user||b.vendorId||b.vendor_id||b.vendor||b.id||q.userId||q.user_id||q.to||q.receiver_id||p.id||"";
    if(rawVal && typeof rawVal==="object"){ rawVal = rawVal.id||rawVal.userId||rawVal.user_id||rawVal.username||rawVal.email||""; }
    let em = String(b.email||b.user_email||b.receiver_email||b.to_email||q.email||"").trim();
    let un = String(b.username||b.user_name||b.receiver_username||b.to_username||q.username||"").trim();
    if(typeof rawVal==="string" && rawVal.includes("@") && !em) em = rawVal.trim();
    if(typeof rawVal==="string" && !/^\d+$/.test(rawVal.trim()) && !rawVal.includes("@") && !un) un = rawVal.trim();
    if(un.startsWith("@")) un = un.slice(1);
    if(em.startsWith("@")) em = em.slice(1);
    let target=null;
    if(rawVal && /^\d+$/.test(String(rawVal).trim())){
      target=db.prepare("SELECT * FROM users WHERE id=?").get(Number(rawVal));
      if(!target){ try{ const v=db.prepare("SELECT * FROM vendors WHERE id=?").get(Number(rawVal)); if(v && v.user_id) target=db.prepare("SELECT * FROM users WHERE id=?").get(Number(v.user_id)); }catch{} }
      if(!target){ try{ const v=db.prepare("SELECT * FROM vendors WHERE user_id=?").get(Number(rawVal)); if(v && v.user_id) target=db.prepare("SELECT * FROM users WHERE id=?").get(Number(v.user_id)); }catch{} }
    }
    if(!target && em && em.includes("@")) target=db.prepare("SELECT * FROM users WHERE email=? COLLATE NOCASE").get(em);
    if(!target && un) target=db.prepare("SELECT * FROM users WHERE username=? COLLATE NOCASE").get(un);
    if(!target) return res.status(400).json({success:false,message:"User not found - send userId / email / username", received:{rawVal:rawVal||null, email:em||null, username:un||null, bodyKeys:Object.keys(b)}});
    if(!msg) return res.status(400).json({success:false,message:"Message empty - write message first"});
    const adminId=Number(req.userId||req.user?.id||0)||0;
    const info=db.prepare("INSERT INTO private_messages (sender_id, sender_role, receiver_id, user_id, title, message, is_read) VALUES (?,?,?,?,?,?,0)").run(adminId,"admin",Number(target.id),Number(target.id),title,msg);
    try{notify5(Number(target.id),title||"Private Message 💬",msg);}catch{}
    const row=db.prepare("SELECT * FROM private_messages WHERE id=?").get(info.lastInsertRowid);
    return res.json({success:true,message:`Private message sent to @${target.username} (User ID ${target.id})`,data:row});
  }catch(e){return res.status(500).json({success:false,message:e.message})}
});
force5("get","/api/admin/private-messages",sGuard5,(req,res)=>{
  try{
    const uid=Number(req.query.userId||req.query.user_id||0);
    let rows=[];
    if(uid) rows=db.prepare("SELECT pm.*, u.username as username, u.email as email FROM private_messages pm LEFT JOIN users u ON u.id=pm.user_id WHERE pm.user_id=? OR pm.receiver_id=? ORDER BY pm.id DESC LIMIT 200").all(uid,uid);
    else rows=db.prepare("SELECT pm.*, u.username as username, u.email as email FROM private_messages pm LEFT JOIN users u ON u.id=pm.user_id ORDER BY pm.id DESC LIMIT 200").all();
    return res.json({success:true,messages:rows,data:rows});
  }catch(e){return res.status(500).json({success:false,message:e.message})}
});
force5("get","/api/user/private-messages",userGuard5,(req,res)=>{
  try{
    const uid=getUserId5(req);
    if(!uid) return res.status(401).json({success:false,message:"Session expired"});
    const rows=db.prepare("SELECT * FROM private_messages WHERE user_id=? OR receiver_id=? ORDER BY id DESC LIMIT 100").all(uid,uid);
    return res.json({success:true,messages:rows,data:rows});
  }catch(e){return res.status(500).json({success:false,message:e.message})}
});
force5("get","/api/private-messages",userGuard5,(req,res)=>{
  try{
    const uid=getUserId5(req);
    if(!uid) return res.status(401).json({success:false,message:"Session expired"});
    const rows=db.prepare("SELECT * FROM private_messages WHERE user_id=? OR receiver_id=? ORDER BY id DESC LIMIT 100").all(uid,uid);
    return res.json({success:true,messages:rows,data:rows});
  }catch(e){return res.status(500).json({success:false,message:e.message})}
});
force5("post","/api/admin/private-messages/read",sGuard5,(req,res)=>{
  try{const id=Number(req.body?.id||req.query?.id||0);if(!id)return res.status(400).json({success:false,message:"Message ID required"});db.prepare("UPDATE private_messages SET is_read=1 WHERE id=?").run(id);return res.json({success:true,message:"Marked as read"});}catch(e){return res.status(500).json({success:false,message:e.message})}
});
force5("post","/api/user/private-messages/read",userGuard5,(req,res)=>{
  try{const id=Number(req.body?.id||req.query?.id||0);if(!id)return res.status(400).json({success:false,message:"Message ID required"});db.prepare("UPDATE private_messages SET is_read=1 WHERE id=?").run(id);return res.json({success:true,message:"Marked as read"});}catch(e){return res.status(500).json({success:false,message:e.message})}
});
force5("get","/api/server5/ping",(req,res)=>{return res.json({success:true,message:"Server5 dey work ✅ - PRIVATE MESSAGES FORCED"})});

// ========== WITHDRAWALS - V3 + ONE CODE ONE TIME ==========
force5("post","/api/withdrawals/check-code",(req,res)=>{
  try{
    const code=String(req.body?.code||req.query?.code||"").trim().toUpperCase();
    if(!code) return res.json({success:false,allowed:false,message:"No code"});
    const check=isCodeAlreadyUsed5(code);
    if(check.used) return res.json({success:false,allowed:false,blocked:true,message:`This code don already use by @${check.by_username} for ₦${check.old_amount} (ID #${check.old_id}). One code = one time, one account. Use new code.`});
    return res.json({success:true,allowed:true,message:"Code valid, you fit use am"});
  }catch(e){return res.status(500).json({success:false,message:e.message})}
});
force5("get","/api/withdrawals/check-code",(req,res)=>{
  try{
    const code=String(req.query?.code||"").trim().toUpperCase();
    if(!code) return res.json({success:false,allowed:false,message:"No code"});
    const check=isCodeAlreadyUsed5(code);
    if(check.used) return res.json({success:false,allowed:false,blocked:true,message:`Code don already use by @${check.by_username}. One code = one time.`});
    return res.json({success:true,allowed:true,message:"Code valid"});
  }catch(e){return res.status(500).json({success:false,message:e.message})}
});
force5("post","/api/withdrawals/create-with-code-check",(req,res)=>{
  try{
    const b=req.body||{};
    const code=String(b.code||"").trim().toUpperCase();
    const userId=Number(b.userId||b.user_id||getUserId5(req)||0);
    if(!code) return res.status(400).json({success:false,message:"Withdrawal code required"});
    if(!userId) return res.status(400).json({success:false,message:"User required"});
    const check=isCodeAlreadyUsed5(code);
    if(check.used) return res.status(400).json({success:false,blocked:true,message:`Code ${code} don already use by @${check.by_username}. One code, one account, one time. Generate new code.`});
    const user=db.prepare(`SELECT * FROM users WHERE id=?`).get(userId);
    const info=db.prepare(`INSERT INTO withdrawals (user_id,username,email,amount,points_used,withdrawal_type,type,code,status,bank_name,account_name,account_number,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,datetime('now'))`).run(userId,user?.username||b.username||"",user?.email||b.email||"",Number(b.amount||0),Number(b.points_used||b.amount||0),b.withdrawal_type||"affiliate",b.withdrawal_type||"affiliate",code,"pending",b.bank_name||"",b.account_name||"",b.account_number||"");
    return res.json({success:true,message:"Withdrawal created",id:info.lastInsertRowid,code});
  }catch(e){return res.status(500).json({success:false,message:e.message})}
});
force5("get","/api/admin/withdrawals/with-packages",openGuard5,(req,res)=>{
  try{
    autoFixDuplicates5();
    const rows=db.prepare(`SELECT w.id, w.user_id, COALESCE(u.username,w.username) as username, w.email, COALESCE(u.package,u.plan,'Silver') as package, w.amount, w.points_used, w.converted_amount, w.conversion_rate, w.code, w.withdrawal_type, w.type, w.status, w.created_at, w.bank_name, w.account_name, w.account_number, w.cancel_reason FROM withdrawals w LEFT JOIN users u ON u.id=w.user_id WHERE w.status='pending' ORDER BY w.id DESC LIMIT 300`).all();
    const withFlag=rows.map(r=>{const p=String(r.package||"Silver").toUpperCase();return{...r,package:p.includes("SUPER")?"Super":p.includes("GOLD")?"Gold":"Silver",is_duplicate_code:false,same_code_count:1}});
    return res.json({success:true,total:rows.length,withdrawals:withFlag});
  }catch(e){return res.status(500).json({success:false,message:e.message})}
});
force5("get","/api/fix-v2/list-clean",(req,res)=>{
  try{
    autoFixDuplicates5();
    const rows=db.prepare(`SELECT w.id, w.user_id, COALESCE(u.username,w.username) as username, w.email, COALESCE(u.package,u.plan,'Silver') as package, w.amount, w.points_used, w.code, w.withdrawal_type, w.status, w.created_at FROM withdrawals w LEFT JOIN users u ON u.id=w.user_id WHERE w.status='pending' ORDER BY w.id DESC LIMIT 300`).all();
    return res.json({success:true,total:rows.length,withdrawals:rows,message:"Only pending dey show - bigger duplicates don auto-refund and hide"});
  }catch(e){return res.status(500).json({success:false,message:e.message})}
});
force5("post","/api/admin/withdrawals/fix-duplicate-codes",openGuard5,(req,res)=>{
  try{const r=autoFixDuplicates5();return res.json({success:true,message:`Fixed ${r.fixed} duplicates. Refunded ${r.refunded} points.`,fixed:r.fixed,refundedTotal:r.refunded,details:r.details});}catch(e){return res.status(500).json({success:false,message:e.message})}
});
force5("post","/api/fix-v2/fix",(req,res)=>{
  try{const r=autoFixDuplicates5();return res.json({success:true,message:`Fixed ${r.fixed} duplicates. Refunded ${r.refunded} points.`,fixed:r.fixed,refundedTotal:r.refunded,details:r.details});}catch(e){return res.status(500).json({success:false,message:e.message})}
});
force5("post","/api/admin/fix-duplicate-only",openGuard5,(req,res)=>{
  try{const r=autoFixDuplicates5();return res.json({success:true,message:`DONE ✅ ${r.fixed} duplicates cancelled, ${r.refunded} points refunded.`,fixed:r.fixed,refunded:r.refunded,details:r.details});}catch(e){return res.status(500).json({success:false,message:e.message})}
});
force5("post","/api/fix-v3/fix",(req,res)=>{
  try{const r=autoFixDuplicates5();return res.json({success:true,message:`Fixed ${r.fixed} duplicates. Refunded ${r.refunded} points.`,fixed:r.fixed,refundedTotal:r.refunded,details:r.details});}catch(e){return res.status(500).json({success:false,message:e.message})}
});
force5("get","/api/fix-v3/debug",(req,res)=>{
  try{
    const prep=_prep5();
    const pending=prep(`SELECT w.id,w.user_id,COALESCE(u.username,w.username) as username,w.amount,w.points_used,w.code,w.status,w.created_at FROM withdrawals w LEFT JOIN users u ON u.id=w.user_id WHERE w.status='pending' ORDER BY w.user_id, w.amount ASC LIMIT 100`).all();
    const byUser=prep(`SELECT user_id, COUNT(*) as cnt, GROUP_CONCAT(amount) as amounts, GROUP_CONCAT(code) as codes FROM withdrawals WHERE status='pending' GROUP BY user_id HAVING COUNT(*)>1`).all();
    const byCode=prep(`SELECT UPPER(TRIM(code)) as code, COUNT(*) as cnt, GROUP_CONCAT(amount) as amounts FROM withdrawals WHERE status='pending' AND code!='' GROUP BY UPPER(TRIM(code)) HAVING COUNT(*)>1`).all();
    return res.json({success:true,total_pending:pending.length,pending,duplicate_by_person:byUser,duplicate_by_code:byCode});
  }catch(e){return res.status(500).json({success:false,message:e.message})}
});
force5("get","/admin-fix-v3",(req,res)=>{
  res.send(`<html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="font-family:sans-serif;padding:20px;background:#f5f5f5;text-align:center"><h2>🛠️ FIX V3 - BY PERSON + BY CODE</h2><p>Same person place 2 = Keep small 60k, Cancel bigger, Refund bigger</p><button onclick="fix()" style="background:green;color:white;padding:15px 30px;font-size:18px;border:none;border-radius:10px">FIX NOW V3</button><div id="o" style="margin-top:20px;text-align:left;background:white;padding:15px;border-radius:10px;white-space:pre-wrap">Loading debug...</div><script>async function fix(){document.getElementById('o').innerText='Working...';const r=await fetch('/api/fix-v3/fix',{method:'POST'});const j=await r.json();document.getElementById('o').innerText=JSON.stringify(j,null,2);}fetch('/api/fix-v3/debug').then(r=>r.json()).then(j=>{document.getElementById('o').innerText=JSON.stringify(j,null,2)});</script></body></html>`);
});
force5("get","/admin-fix-duplicates",(req,res)=>{
  res.send(`<html><head><title>Fix Duplicates</title><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="font-family:sans-serif;padding:20px;background:#f5f5f5;text-align:center"><h2>🛠️ Fix Duplicate Withdrawals - AUTO V3</h2><p>Keep SMALL (60,000) - Cancel BIGGER - Refund BIGGER fully - AUTO every 30s</p><p>Admin go see only pending - bigger don hide</p><button onclick="fix()" style="background:green;color:white;padding:15px 30px;font-size:18px;border:none;border-radius:10px">FIX NOW - CLICK ME</button><div id="out" style="margin-top:20px;text-align:left;background:white;padding:15px;border-radius:10px;white-space:pre-wrap">Loading...</div><script>async function fix(){document.getElementById('out').innerText='Working...';const r=await fetch('/api/fix-v3/fix',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:'jovia123'})});const j=await r.json();document.getElementById('out').innerText=JSON.stringify(j,null,2);}fetch('/api/fix-v2/list-clean').then(r=>r.json()).then(j=>{let t='TOTAL PENDING TO PAY: '+j.total+'\\n\\n';(j.withdrawals||[]).slice(0,50).forEach(w=>{t+=w.username+' | '+w.package+' | ₦'+w.amount+' | Code: '+(w.code||'-')+' | '+w.status+'\\n'});document.getElementById('out').innerText=t;});</script></body></html>`);
});
force5("get","/admin-fix-duplicates-v2",(req,res)=>{
  res.send(`<html><head><title>Fix Duplicates V2</title><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="font-family:sans-serif;padding:20px;background:#f5f5f5;text-align:center"><h2>🛠️ Fix Duplicate - AUTO V3</h2><p>Keep SMALL - Cancel BIGGER - Refund BIGGER - AUTO</p><button onclick="fix()" style="background:green;color:white;padding:15px 30px;font-size:18px;border:none;border-radius:10px">FIX NOW</button><div id="out" style="margin-top:20px;text-align:left;background:white;padding:15px;border-radius:10px;white-space:pre-wrap">Loading...</div><script>async function fix(){document.getElementById('out').innerText='Working...';const r=await fetch('/api/fix-v3/fix',{method:'POST'});const j=await r.json();document.getElementById('out').innerText=JSON.stringify(j,null,2);}fetch('/api/fix-v2/list-clean').then(r=>r.json()).then(j=>{let t='TOTAL PENDING: '+j.total+'\\n\\n';(j.withdrawals||[]).slice(0,50).forEach(w=>{t+=w.username+' | ₦'+w.amount+' | Code: '+(w.code||'-')+' | '+w.status+'\\n'});document.getElementById('out').innerText=t;});</script></body></html>`);
});
force5("get","/admin-fix-duplicate-only",(req,res)=>{
  res.send(`<html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="font-family:sans-serif;padding:20px;text-align:center;background:#f5f5f5"><h2>🛠️ FIX DUPLICATE ONLY - AUTO V3</h2><p>Keep Small 60k - Cancel Bigger - Refund Bigger - AUTO</p><button onclick="go()" style="background:green;color:white;padding:18px 35px;font-size:20px;border:none;border-radius:10px">FIX NOW - CLICK ME</button><div id="o" style="margin-top:20px;text-align:left;background:white;padding:15px;border-radius:10px;white-space:pre-wrap">Ready - AUTO dey run every 30s already</div><script>async function go(){document.getElementById('o').innerText='Working...';const r=await fetch('/api/fix-v3/fix',{method:'POST'});const j=await r.json();document.getElementById('o').innerText=JSON.stringify(j,null,2);}</script></body></html>`);
});

// ========== V4 - FIX OLD UNDER-REFUNDS FOR ALL WALLET USERS ==========
force5("get","/api/fix-v4/debug-all",(req,res)=>{
  try{
    const prep=_prep5();
    let tables=[]; try{tables=prep(`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`).all().map(r=>r.name)}catch{}
    let cols=[]; try{cols=prep(`PRAGMA table_info(withdrawals)`).all()}catch{}
    let byStatus=[]; try{byStatus=prep(`SELECT status, COUNT(*) as cnt FROM withdrawals GROUP BY status`).all()}catch(e){byStatus=[{error:e.message}]}
    let total=0; try{total=prep(`SELECT COUNT(*) as c FROM withdrawals`).get().c}catch{}
    let sample=[]; try{sample=prep(`SELECT w.id,w.user_id,COALESCE(u.username,w.username) as username,w.email,w.amount,w.points_used,w.code,w.status,w.created_at,w.withdrawal_type FROM withdrawals w LEFT JOIN users u ON u.id=w.user_id ORDER BY w.id DESC LIMIT 30`).all()}catch(e){sample=[{error:e.message}]}
    let byUserId=[]; try{byUserId=prep(`SELECT user_id, COUNT(*) as cnt, GROUP_CONCAT(amount) as amounts, GROUP_CONCAT(status) as statuses FROM withdrawals WHERE user_id IS NOT NULL GROUP BY user_id HAVING COUNT(*)>1`).all()}catch{}
    let byCode=[]; try{byCode=prep(`SELECT UPPER(TRIM(code)) as code, COUNT(*) as cnt, GROUP_CONCAT(amount) as amounts, GROUP_CONCAT(status) as statuses FROM withdrawals WHERE code!='' AND code IS NOT NULL GROUP BY UPPER(TRIM(code)) HAVING COUNT(*)>1`).all()}catch{}
    return res.json({success:true,tables,withdrawals_columns:cols,total_withdrawals:total,by_status:byStatus,sample_last_30:sample,duplicate_by_user_id:byUserId,duplicate_by_code:byCode});
  }catch(e){return res.status(500).json({success:false,message:e.message})}
});
force5("get","/api/fix-v4/list-under-refund",(req,res)=>{
  try{
    const prep=_prep5();
    const rows=prep(`SELECT * FROM withdrawals WHERE status='rejected' AND cancel_reason LIKE '%AUTO%' ORDER BY id DESC`).all();
    const list=[];
    for(const c of rows){
      if(_isTrueAffiliate5(c)) continue;
      if(String(c.cancel_reason||"").includes("TOPUP-DONE")) continue;
      const shouldBe = _pointsRefund5(c);
      const already = Number(c.points_used||0);
      const need = shouldBe - already;
      if(need>0) list.push({withdrawal_id:c.id, username:c.username, user_id:c.user_id, withdrawal_type:c.withdrawal_type, naira_amount:c.amount, was_refunded_points:already, should_be_points:shouldBe, topup_needed_points:need});
    }
    const totalNeed = list.reduce((s,x)=>s+x.topup_needed_points,0);
    return res.json({success:true, affected_count:list.length, total_topup_needed_points:totalNeed, list});
  }catch(e){return res.status(500).json({success:false,message:e.message})}
});
force5("post","/api/fix-v4/fix-under-refund",(req,res)=>{
  try{
    const prep=_prep5();
    const rows=prep(`SELECT * FROM withdrawals WHERE status='rejected' AND cancel_reason LIKE '%AUTO%' ORDER BY id ASC`).all();
    let fixed=0, totalTopup=0, skippedAffiliate=0, skippedAlreadyFixed=0; const details=[];
    for(const c of rows){
      if(_isTrueAffiliate5(c)){ skippedAffiliate++; continue; }
      if(String(c.cancel_reason||"").includes("TOPUP-DONE")){ skippedAlreadyFixed++; continue; }
      const shouldBe = _pointsRefund5(c);
      const already = Number(c.points_used||0);
      const need = shouldBe - already;
      if(need>0){
        const balCol = _balCol5(c);
        prep(`UPDATE users SET ${balCol}=COALESCE(${balCol},0)+? WHERE id=?`).run(need, c.user_id);
        try{prep(`INSERT INTO wallet_transactions (user_id,type,amount,description,created_at) VALUES (?, 'withdrawal_refund', ?, ?, datetime('now'))`).run(c.user_id, need, `TOPUP V4-FIXED - Under-refund for withdrawal #${c.id} - was ${already} pts, should be ${shouldBe} pts`)}catch{}
        try{prep(`UPDATE withdrawals SET cancel_reason=? WHERE id=?`).run((c.cancel_reason||"")+" | TOPUP-DONE", c.id)}catch{}
        try{notify5(c.user_id,"Refund Corrected",`Your refund don correct. Your remaining ${need.toLocaleString()} points don enter your wallet now. Total refund: ${shouldBe.toLocaleString()} points.`)}catch{}
        fixed++; totalTopup+=need;
        details.push({user:c.username, withdrawal_type:c.withdrawal_type, withdrawal_id:c.id, was_refunded_points:already, should_be_points:shouldBe, topup_added_points:need});
      }
    }
    return res.json({success:true,message:`Fixed ${fixed} wallet users. Added ${totalTopup} points total. Skipped ${skippedAffiliate} affiliate (left alone), ${skippedAlreadyFixed} already-fixed.`,fixed,totalTopup,skippedAffiliate,skippedAlreadyFixed,details});
  }catch(e){return res.status(500).json({success:false,message:e.message})}
});
function autoFixV4(){
  try{
    const prep=_prep5();
    let fixed=0, refunded=0; const details=[];
    const ACTIVE=`(LOWER(TRIM(status)) IN ('pending','awaiting','processing','requested','approved','waiting','in_progress'))`;
    try{
      const groups=prep(`SELECT user_id FROM withdrawals WHERE ${ACTIVE} AND user_id IS NOT NULL GROUP BY user_id HAVING COUNT(*)>1`).all();
      for(const g of groups){
        const rows=prep(`SELECT * FROM withdrawals WHERE user_id=? AND ${ACTIVE} ORDER BY amount ASC, id ASC`).all(g.user_id);
        if(rows.length<=1) continue;
        const keep=rows[0];
        for(const c of rows.slice(1)){
          const amt=_cancelBigger5(prep, keep, c, 'AUTO V4 - Same user_id 2 withdrawals - bigger cancelled');
          fixed++; refunded+=Number(amt||0);
          details.push({type:"BY_USERID",user:keep.username,withdrawal_type:c.withdrawal_type,kept:'₦'+keep.amount,cancelled:'₦'+c.amount,refunded:amt});
        }
      }
    }catch(e){console.log("V4 userid",e.message)}
    try{
      const groups=prep(`SELECT UPPER(TRIM(code)) as code FROM withdrawals WHERE ${ACTIVE} AND code!='' AND code IS NOT NULL GROUP BY UPPER(TRIM(code)) HAVING COUNT(*)>1`).all();
      for(const g of groups){
        const rows=prep(`SELECT * FROM withdrawals WHERE UPPER(TRIM(code))=UPPER(TRIM(?)) AND ${ACTIVE} ORDER BY amount ASC, id ASC`).all(g.code);
        if(rows.length<=1) continue;
        const keep=rows[0];
        for(const c of rows.slice(1)){
          const amt=_cancelBigger5(prep, keep, c, 'AUTO V4 - Duplicate code - bigger cancelled');
          fixed++; refunded+=Number(amt||0);
          details.push({type:"BY_CODE",code:g.code,withdrawal_type:c.withdrawal_type,kept:'₦'+keep.amount,cancelled:'₦'+c.amount,refunded:amt});
        }
      }
    }catch(e){console.log("V4 code",e.message)}
    return {fixed,refunded,details};
  }catch(e){return {fixed:0,refunded:0,details:[{error:e.message}]}}
}
global.autoFixDuplicates5=autoFixV4;
force5("post","/api/fix-v4/fix",(req,res)=>{
  try{const r=autoFixV4();return res.json({success:true,message:`Fixed ${r.fixed} duplicates. Refunded ${r.refunded}.`,fixed:r.fixed,refundedTotal:r.refunded,details:r.details});}catch(e){return res.status(500).json({success:false,message:e.message})}
});
force5("get","/admin-fix-v4",(req,res)=>{
  res.send(`<html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="font-family:sans-serif;padding:20px;background:#f5f5f5;text-align:center"><h2>🔍 FIX V4 - DEBUG ALL</h2><p>Wallet: 60000 pts = ₦6000 (x10) | Affiliate: LEAVE - ₦ only | Fix na for ALL wallet users</p><button onclick="list()" style="background:blue;color:white;padding:15px 30px;font-size:18px;border:none;border-radius:10px">1. LIST ALL AFFECTED</button><br><br><button onclick="topup()" style="background:orange;color:white;padding:15px 30px;font-size:18px;border:none;border-radius:10px">2. FIX OLD 60 -> 60000 TOPUP (ALL WALLET)</button><br><br><button onclick="fix()" style="background:green;color:white;padding:15px 30px;font-size:18px;border:none;border-radius:10px">3. FIX NOW V4 (new duplicates)</button><div id="o" style="margin-top:20px;text-align:left;background:white;padding:15px;border-radius:10px;white-space:pre-wrap">Loading debug - no click yet...</div><script>async function list(){document.getElementById('o').innerText='Loading list...';const r=await fetch('/api/fix-v4/list-under-refund');const j=await r.json();document.getElementById('o').innerText=JSON.stringify(j,null,2);}async function fix(){document.getElementById('o').innerText='Working...';const r=await fetch('/api/fix-v4/fix',{method:'POST'});const j=await r.json();document.getElementById('o').innerText=JSON.stringify(j,null,2);}async function topup(){document.getElementById('o').innerText='Working topup...';const r=await fetch('/api/fix-v4/fix-under-refund',{method:'POST'});const j=await r.json();document.getElementById('o').innerText=JSON.stringify(j,null,2);}fetch('/api/fix-v4/debug-all').then(r=>r.json()).then(j=>{document.getElementById('o').innerText=JSON.stringify(j,null,2)});</script></body></html>`);
});

// ===== V5 - SUMMARY: PACKAGE + TOTAL PENDING AMOUNT =====
force5("get","/api/fix-v5/summary",(req,res)=>{
  try{
    const prep=_prep5();
    try{autoFixV4()}catch{try{autoFixDuplicates5()}catch{}}
    const totalRow=prep(`SELECT COUNT(*) as cnt, COALESCE(SUM(amount),0) as total FROM withdrawals WHERE LOWER(TRIM(status))='pending'`).get();
    const paidRow=prep(`SELECT COUNT(*) as cnt, COALESCE(SUM(amount),0) as total FROM withdrawals WHERE LOWER(TRIM(status)) IN ('paid','approved','completed','success')`).get();
    const allRow=prep(`SELECT COUNT(*) as cnt, COALESCE(SUM(amount),0) as total FROM withdrawals`).get();
    let byPackage=[];
    try{
      const cols=prep(`PRAGMA table_info(users)`).all().map(c=>c.name);
      const pkgCol = cols.includes("package") ? "package" : cols.includes("plan") ? "plan" : cols.includes("membership") ? "membership" : cols.includes("tier") ? "tier" : null;
      if(pkgCol){
        byPackage=prep(`SELECT COALESCE(UPPER(TRIM(u.${pkgCol})),'SILVER') as pkg, COUNT(*) as cnt, COALESCE(SUM(w.amount),0) as total FROM withdrawals w LEFT JOIN users u ON u.id=w.user_id WHERE LOWER(TRIM(w.status))='pending' GROUP BY UPPER(TRIM(u.${pkgCol}))`).all();
      } else {
        byPackage=[{pkg:"NO_PACKAGE_COLUMN_IN_USERS",cnt:totalRow.cnt,total:totalRow.total,columns:cols}];
      }
    }catch(e){byPackage=[{error:e.message}]}
    let list=[];
    try{
      const cols=prep(`PRAGMA table_info(users)`).all().map(c=>c.name);
      const pkgCol = cols.includes("package") ? "u.package" : cols.includes("plan") ? "u.plan" : "'Silver'";
      list=prep(`SELECT w.id, w.user_id, COALESCE(u.username,w.username) as username, ${pkgCol} as package, w.amount, w.points_used, w.code, w.status, w.bank_name, w.account_name, w.account_number, w.created_at FROM withdrawals w LEFT JOIN users u ON u.id=w.user_id WHERE LOWER(TRIM(w.status))='pending' ORDER BY w.id DESC LIMIT 200`).all();
      list=list.map(r=>{const p=String(r.package||"Silver").toUpperCase(); return {...r, package: p.includes("SUPER")?"Super":p.includes("GOLD")?"Gold":p.includes("SILVER")?"Silver":(r.package||"Silver")}});
    }catch(e){list=[{error:e.message}]}
    return res.json({success:true,
      total_pending_count:totalRow.cnt, total_pending_amount:totalRow.total,
      total_paid_count:paidRow.cnt, total_paid_amount:paidRow.total,
      total_all_count:allRow.cnt, total_all_amount:allRow.total,
      by_package:byPackage,
      pending_list:list
    });
  }catch(e){return res.status(500).json({success:false,message:e.message})}
});
force5("get","/admin-summary-v5",(req,res)=>{
  res.send(`<html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="font-family:sans-serif;padding:20px;background:#f5f5f5"><h2 style="text-align:center">💰 TOTAL PENDING TO PAY</h2><div id="o" style="background:white;padding:15px;border-radius:10px;white-space:pre-wrap">Loading...</div><script>fetch('/api/fix-v5/summary').then(r=>r.json()).then(j=>{let t='TOTAL PENDING: '+j.total_pending_count+' people\\nTOTAL AMOUNT TO PAY: ₦'+Number(j.total_pending_amount).toLocaleString()+'\\n\\nTOTAL PAID: '+j.total_paid_count+' | ₦'+Number(j.total_paid_amount).toLocaleString()+'\\nTOTAL ALL: '+j.total_all_count+' | ₦'+Number(j.total_all_amount).toLocaleString()+'\\n\\n--- BY PACKAGE ---\\n';(j.by_package||[]).forEach(p=>{t+=p.pkg+' : '+p.cnt+' people | ₦'+Number(p.total).toLocaleString()+'\\n'});t+='\\n--- LIST (Pending) ---\\n';(j.pending_list||[]).forEach(w=>{t+=w.username+' | '+w.package+' | ₦'+Number(w.amount).toLocaleString()+' | '+(w.bank_name||'')+' | '+(w.account_name||'')+'\\n'});document.getElementById('o').innerText=t;});</script></body></html>`);
});

// ===== V5-B - GOLD + SILVER NAMES ONLY - SAFE VERSION =====
force5("get","/api/fix-v5/gold-silver",(req,res)=>{
  try{
    const prep=_prep5();
    const wCols = prep(`PRAGMA table_info(withdrawals)`).all().map(c=>c.name);
    const uCols = prep(`PRAGMA table_info(users)`).all().map(c=>c.name);
    const has = (cols,n)=> cols.includes(n);
    const usernameExpr = has(uCols,"username") ? "u.username" : has(uCols,"name") ? "u.name" : has(uCols,"full_name") ? "u.full_name" : "'Unknown'";
    const pkgCol = has(uCols,"package") ? "u.package" : has(uCols,"plan") ? "u.plan" : has(uCols,"membership") ? "u.membership" : has(uCols,"tier") ? "u.tier" : "'Silver'";
    const wUsername = has(wCols,"username") ? "w.username" : "''";
    const codeExpr = has(wCols,"code") ? "w.code" : "''";
    const bankExpr = has(wCols,"bank_name") ? "w.bank_name" : "''";
    const acctNameExpr = has(wCols,"account_name") ? "w.account_name" : "''";
    const acctNumExpr = has(wCols,"account_number") ? "w.account_number" : "''";
    const createdExpr = has(wCols,"created_at") ? "w.created_at" : "''";
    const rows = prep(`
      SELECT w.id as id, w.user_id as user_id,
      COALESCE(${usernameExpr}, ${wUsername}, ${acctNameExpr}, 'Unknown') as username,
      ${pkgCol} as package,
      w.amount as amount, ${codeExpr} as code, w.status as status,
      ${bankExpr} as bank_name, ${acctNameExpr} as account_name, ${acctNumExpr} as account_number,
      ${createdExpr} as created_at
      FROM withdrawals w LEFT JOIN users u ON u.id=w.user_id
      WHERE LOWER(TRIM(w.status))='pending'
      ORDER BY w.id DESC LIMIT 200
    `).all();
    const clean = rows.map(r=>{
      const p = String(r.package||"Silver").toUpperCase();
      const pkg = p.includes("SUPER") ? "Super" : p.includes("GOLD") ? "Gold" : p.includes("SILVER") ? "Silver" : (r.package||"Silver");
      return {...r, package:pkg, amount:Number(r.amount||0), username:r.username||r.account_name||"Unknown"};
    });
    const gold = clean.filter(r=>r.package==="Gold");
    const silver = clean.filter(r=>r.package==="Silver");
    const superRows = clean.filter(r=>r.package==="Super");
    return res.json({success:true, withdrawals_columns:wCols, users_columns:uCols,
      gold_count:gold.length, gold_total:gold.reduce((s,x)=>s+x.amount,0), gold,
      silver_count:silver.length, silver_total:silver.reduce((s,x)=>s+x.amount,0), silver,
      super_count:superRows.length, super_total:superRows.reduce((s,x)=>s+x.amount,0),
      total_pending:clean.length
    });
  }catch(e){ return res.status(500).json({success:false,message:e.message}); }
});
force5("get","/admin-gold-silver-v5",(req,res)=>{
  res.send(`<html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="font-family:sans-serif;padding:20px;background:#f5f5f5"><h2 style="text-align:center">🥇🥈 GOLD + SILVER - Names Wey Withdraw</h2><div id="o" style="background:white;padding:15px;border-radius:10px;white-space:pre-wrap">Loading...</div><script>fetch('/api/fix-v5/gold-silver').then(r=>r.json()).then(j=>{if(!j.success){document.getElementById('o').innerText='ERROR: '+j.message;return;}let t='TOTAL PENDING: '+j.total_pending+'\\n\\n--- GOLD: '+j.gold_count+' people | ₦'+Number(j.gold_total).toLocaleString()+' ---\\n';j.gold.forEach((w,i)=>{t+=(i+1)+'. @'+(w.username||'-')+' | ₦'+Number(w.amount).toLocaleString()+' | '+(w.bank_name||'')+' | '+(w.account_name||'')+' | '+(w.account_number||'')+' | Code: '+(w.code||'-')+'\\n'});t+='\\n--- SILVER: '+j.silver_count+' people | ₦'+Number(j.silver_total).toLocaleString()+' ---\\n';j.silver.forEach((w,i)=>{t+=(i+1)+'. @'+(w.username||'-')+' | ₦'+Number(w.amount).toLocaleString()+' | '+(w.bank_name||'')+' | '+(w.account_name||'')+' | '+(w.account_number||'')+' | Code: '+(w.code||'-')+'\\n'});t+='\\n--- SUPER: '+j.super_count+' people | ₦'+Number(j.super_total).toLocaleString()+' ---\\n';document.getElementById('o').innerText=t;});</script></body></html>`);
});

// ========== 💬 ONLINE SUPPORT - V6-FIXED ==========
try{
  db.exec(`CREATE TABLE IF NOT EXISTS support_chats (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, username TEXT DEFAULT '', email TEXT DEFAULT '', topic TEXT DEFAULT 'General Support', status TEXT DEFAULT 'open', unread INTEGER DEFAULT 0, last_message TEXT DEFAULT '', last_at TEXT DEFAULT (datetime('now')), created_at TEXT DEFAULT (datetime('now')))`);
  db.exec(`CREATE TABLE IF NOT EXISTS support_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id INTEGER, user_id INTEGER, username TEXT DEFAULT '', email TEXT DEFAULT '', sender TEXT DEFAULT 'user', sender_role TEXT DEFAULT 'user', text TEXT DEFAULT '', message TEXT DEFAULT '', image TEXT DEFAULT '', topic TEXT DEFAULT '', is_read INTEGER DEFAULT 0, created_at TEXT DEFAULT (datetime('now')))`);
  try{ const c=db.prepare("PRAGMA table_info(support_chats)").all().map(x=>x.name); if(!c.includes("unread")) db.exec("ALTER TABLE support_chats ADD COLUMN unread INTEGER DEFAULT 0"); if(!c.includes("last_message")) db.exec("ALTER TABLE support_chats ADD COLUMN last_message TEXT DEFAULT ''"); if(!c.includes("last_at")) db.exec("ALTER TABLE support_chats ADD COLUMN last_at TEXT DEFAULT (datetime('now'))"); if(!c.includes("status")) db.exec("ALTER TABLE support_chats ADD COLUMN status TEXT DEFAULT 'open'"); }catch{}
  try{ const c=db.prepare("PRAGMA table_info(support_messages)").all().map(x=>x.name); if(!c.includes("image")) db.exec("ALTER TABLE support_messages ADD COLUMN image TEXT DEFAULT ''"); if(!c.includes("message")) db.exec("ALTER TABLE support_messages ADD COLUMN message TEXT DEFAULT ''"); if(!c.includes("sender_role")) db.exec("ALTER TABLE support_messages ADD COLUMN sender_role TEXT DEFAULT 'user'"); }catch{}
}catch(e){ console.log("support tables", e.message); }

function supportFindOrCreateChat5(userId, username, email, topic){
  const t = String(topic||"General Support").trim() || "General Support";
  let chat = null;
  try{ if(userId) chat = db.prepare("SELECT * FROM support_chats WHERE user_id=? ORDER BY id DESC LIMIT 1").get(Number(userId)); }catch{}
  if(!chat && username) { try{ chat = db.prepare("SELECT * FROM support_chats WHERE username=? COLLATE NOCASE ORDER BY id DESC LIMIT 1").get(username); }catch{} }
  if(!chat && email) { try{ chat = db.prepare("SELECT * FROM support_chats WHERE email=? COLLATE NOCASE ORDER BY id DESC LIMIT 1").get(email); }catch{} }
  if(chat){
    try{ db.prepare("UPDATE support_chats SET topic=?, username=COALESCE(NULLIF(?,''),username), email=COALESCE(NULLIF(?,''),email) WHERE id=?").run(t, username||"", email||"", chat.id); }catch{}
    return db.prepare("SELECT * FROM support_chats WHERE id=?").get(chat.id);
  }
  try{
    const info = db.prepare("INSERT INTO support_chats (user_id, username, email, topic, status, unread, last_message, last_at) VALUES (?,?,?,?, 'open', 0, '', datetime('now'))").run(Number(userId||0), username||"", email||"", t);
    return db.prepare("SELECT * FROM support_chats WHERE id=?").get(info.lastInsertRowid);
  }catch(e){ console.log("support create chat", e.message); return null; }
}
function supportAddMessage5(chat, sender, text, image, topic){
  const cleanText = String(text||"").trim();
  const cleanImage = String(image||"");
  if(!cleanText && !cleanImage) return null;
  try{
    const info = db.prepare("INSERT INTO support_messages (chat_id, user_id, username, email, sender, sender_role, text, message, image, topic, is_read) VALUES (?,?,?,?,?,?,?,?,?,?,?)").run(
      Number(chat.id), Number(chat.user_id||0), chat.username||"", chat.email||"",
      sender, sender, cleanText, cleanText, cleanImage, topic||chat.topic||"",
      sender==="admin" ? 1 : 0
    );
    const isUser = sender==="user";
    try{
      db.prepare("UPDATE support_chats SET last_message=?, last_at=datetime('now'), status='open', unread = CASE WHEN ? THEN COALESCE(unread,0)+1 ELSE COALESCE(unread,0) END WHERE id=?").run(
        cleanText ? cleanText.slice(0,200) : "📸 Proof / screenshot attached", isUser?1:0, chat.id
      );
    }catch{}
    if(isUser){ try{ notify5(Number(chat.user_id||0), "Support", "We have received your message. Admin go reply you here."); }catch{} }
    return db.prepare("SELECT * FROM support_messages WHERE id=?").get(info.lastInsertRowid);
  }catch(e){ console.log("support add msg", e.message); return null; }
}
function supportChatToJson5(chat){
  const msgs = db.prepare("SELECT * FROM support_messages WHERE chat_id=? ORDER BY id ASC LIMIT 500").all(chat.id);
  return {
    id: chat.id, conversation_id: chat.id, chat_id: chat.id,
    user_id: chat.user_id, username: chat.username, email: chat.email,
    topic: chat.topic, status: chat.status, unread: Number(chat.unread||0),
    last_message: chat.last_message, last_at: chat.last_at, created_at: chat.created_at,
    messages: msgs.map(m=>({ id:m.id, from:m.sender||m.sender_role||"user", sender:m.sender||m.sender_role||"user", text:m.text||m.message||"", message:m.text||m.message||"", image:m.image||"", proof:m.image||"", screenshot:m.image||"", topic:m.topic||"", time:m.created_at, created_at:m.created_at, is_read:m.is_read }))
  };
}
force5("post","/api/support",(req,res)=>{
  try{
    const b=req.body||{}, q=req.query||{};
    const u = findUserByAny5(req);
    const userId = Number(b.user_id||b.userId||u?.id||getUserId5(req)||0);
    const username = String(b.username||u?.username||q.username||"").trim();
    const email = String(b.email||u?.email||q.email||"").trim().toLowerCase();
    const topic = String(b.topic||q.topic||"General Support").trim() || "General Support";
    const txHash = String(b.tx_hash||b.txHash||"").trim();
    if(!userId && !username && !email) return res.status(400).json({success:false,message:"Login first - username / email required"});
    const chat = supportFindOrCreateChat5(userId, username, email, topic);
    if(!chat) return res.status(500).json({success:false,message:"Could not create support chat"});
    let added = 0;
    const singleText = String(b.text||b.message||"").trim();
    const singleImage = String(b.image||b.proof||b.screenshot||b.attachment||"");
    if(singleText || singleImage){
      const exists = singleText ? db.prepare("SELECT id FROM support_messages WHERE chat_id=? AND text=? ORDER BY id DESC LIMIT 1").get(chat.id, singleText) : null;
      if(!exists){
        if(supportAddMessage5(chat, "user", singleText || "Proof of payment attached.", singleImage, topic)) added++;
      } else if(singleImage && !exists){
        if(supportAddMessage5(chat, "user", singleText || "Proof of payment attached.", singleImage, topic)) added++;
      }
    } else if(Array.isArray(b.messages) && b.messages.length){
      const userMsgs = b.messages.filter(m=>String(m.from||m.sender||"user").toLowerCase()==="user");
      const last = userMsgs[userMsgs.length-1];
      if(last){
        const txt = String(last.text||last.message||"").trim();
        const img = String(last.image||last.proof||last.screenshot||last.attachment||"");
        if(txt || img){
          const exists = txt ? db.prepare("SELECT id FROM support_messages WHERE chat_id=? AND text=? ORDER BY id DESC LIMIT 1").get(chat.id, txt) : null;
          if(!exists && supportAddMessage5(chat, "user", txt || "Proof of payment attached.", img, topic)) added++;
        }
      }
    }
    if(txHash){
      const existsHash = db.prepare("SELECT id FROM support_messages WHERE chat_id=? AND text LIKE ? LIMIT 1").get(chat.id, "%"+txHash+"%");
      if(!existsHash) supportAddMessage5(chat, "user", "Transaction Hash: "+txHash, "", topic);
    }
    const fresh = db.prepare("SELECT * FROM support_chats WHERE id=?").get(chat.id);
    return res.json({success:true,message:"Message sent to Support ✅ Admin go reply you here.",added,chat:supportChatToJson5(fresh)});
  }catch(e){ return res.status(500).json({success:false,message:e.message}); }
});
force5("get","/api/support",(req,res)=>{
  try{
    const q=req.query||{}, b=req.body||{};
    const isAdminCall = String(q.admin||q.is_admin||"")==="1" || String(q.key||"")==="jovia123" || String(req.headers["x-admin-password"]||"").length>0;
    if(isAdminCall){
      const chats = db.prepare("SELECT * FROM support_chats ORDER BY last_at DESC, id DESC LIMIT 200").all();
      return res.json({success:true,conversations:chats.map(supportChatToJson5),chats:chats.map(supportChatToJson5)});
    }
    const u = findUserByAny5(req);
    const userId = Number(q.user_id||q.userId||u?.id||getUserId5(req)||0);
    const username = String(q.username||b.username||u?.username||"").trim();
    const email = String(q.email||b.email||u?.email||"").trim().toLowerCase();
    let chat=null;
    if(userId) chat=db.prepare("SELECT * FROM support_chats WHERE user_id=? ORDER BY id DESC LIMIT 1").get(userId);
    if(!chat && username) chat=db.prepare("SELECT * FROM support_chats WHERE username=? COLLATE NOCASE ORDER BY id DESC LIMIT 1").get(username);
    if(!chat && email) chat=db.prepare("SELECT * FROM support_chats WHERE email=? COLLATE NOCASE ORDER BY id DESC LIMIT 1").get(email);
    if(!chat) return res.json({success:true,messages:[],chat:null,conversations:[]});
    return res.json({success:true,chat:supportChatToJson5(chat),messages:supportChatToJson5(chat).messages,conversations:[supportChatToJson5(chat)]});
  }catch(e){ return res.status(500).json({success:false,message:e.message}); }
});
force5("get","/api/admin/support",sGuard5,(req,res)=>{
  try{
    const chats = db.prepare("SELECT * FROM support_chats ORDER BY last_at DESC, id DESC LIMIT 200").all();
    return res.json({success:true,conversations:chats.map(supportChatToJson5),chats:chats.map(supportChatToJson5)});
  }catch(e){ return res.status(500).json({success:false,message:e.message}); }
});
force5("get","/api/support/conversations",sGuard5,(req,res)=>{
  try{
    const chats = db.prepare("SELECT * FROM support_chats ORDER BY last_at DESC, id DESC LIMIT 200").all();
    return res.json({success:true,conversations:chats.map(supportChatToJson5)});
  }catch(e){ return res.status(500).json({success:false,message:e.message}); }
});
force5("get","/api/support/debug",(req,res)=>{
  try{
    const q=req.query||{};
    const chats=db.prepare("SELECT id,username,email,topic,status,unread,last_message,last_at FROM support_chats ORDER BY id DESC LIMIT 20").all();
    const msgs=db.prepare("SELECT id,chat_id,username,sender,substr(text,1,120) as text_preview, CASE WHEN image IS NULL OR image='' THEN 0 ELSE length(image) END as image_len, created_at FROM support_messages ORDER BY id DESC LIMIT 30").all();
    return res.json({success:true,chats,last_messages:msgs,note:"image_len > 0 means screenshot dey saved for DB. If 0, user never send image or support.html old."});
  }catch(e){return res.status(500).json({success:false,message:e.message})}
});
force5("post","/api/support/reply",sGuard5,(req,res)=>{
  try{
    const b=req.body||{};
    const text = String(b.text||b.message||"").trim();
    if(!text) return res.status(400).json({success:false,message:"Reply empty"});
    const chatId = Number(b.conversation_id||b.chat_id||b.id||0);
    let chat=null;
    if(chatId) chat=db.prepare("SELECT * FROM support_chats WHERE id=?").get(chatId);
    if(!chat && b.username) chat=db.prepare("SELECT * FROM support_chats WHERE username=? COLLATE NOCASE ORDER BY id DESC LIMIT 1").get(String(b.username));
    if(!chat && b.email) chat=db.prepare("SELECT * FROM support_chats WHERE email=? COLLATE NOCASE ORDER BY id DESC LIMIT 1").get(String(b.email));
    if(!chat) return res.status(404).json({success:false,message:"Chat not found"});
    const msg = supportAddMessage5(chat, "admin", text, String(b.image||""), chat.topic);
    try{ db.prepare("UPDATE support_chats SET unread=0 WHERE id=?").run(chat.id); }catch{}
    try{ notify5(Number(chat.user_id||0), "Support Replied 💬", text.slice(0,120)); }catch{}
    return res.json({success:true,message:"Reply sent to @"+(chat.username||chat.email),data:msg});
  }catch(e){ return res.status(500).json({success:false,message:e.message}); }
});
force5("post","/api/admin/support/reply",sGuard5,(req,res)=>{
  try{
    const b=req.body||{};
    const text = String(b.text||b.message||"").trim();
    if(!text) return res.status(400).json({success:false,message:"Reply empty"});
    const chatId = Number(b.conversation_id||b.chat_id||b.id||0);
    let chat=null;
    if(chatId) chat=db.prepare("SELECT * FROM support_chats WHERE id=?").get(chatId);
    if(!chat && b.username) chat=db.prepare("SELECT * FROM support_chats WHERE username=? COLLATE NOCASE ORDER BY id DESC LIMIT 1").get(String(b.username));
    if(!chat && b.email) chat=db.prepare("SELECT * FROM support_chats WHERE email=? COLLATE NOCASE ORDER BY id DESC LIMIT 1").get(String(b.email));
    if(!chat) return res.status(404).json({success:false,message:"Chat not found"});
    const msg = supportAddMessage5(chat, "admin", text, String(b.image||""), chat.topic);
    try{ db.prepare("UPDATE support_chats SET unread=0 WHERE id=?").run(chat.id); }catch{}
    try{ notify5(Number(chat.user_id||0), "Support Replied 💬", text.slice(0,120)); }catch{}
    return res.json({success:true,message:"Reply sent",data:msg});
  }catch(e){ return res.status(500).json({success:false,message:e.message}); }
});
force5("post","/api/support/read",sGuard5,(req,res)=>{
  try{
    const b=req.body||{};
    const chatId = Number(b.conversation_id||b.chat_id||b.id||0);
    let chat=null;
    if(chatId) chat=db.prepare("SELECT * FROM support_chats WHERE id=?").get(chatId);
    if(!chat && b.username) chat=db.prepare("SELECT * FROM support_chats WHERE username=? COLLATE NOCASE ORDER BY id DESC LIMIT 1").get(String(b.username));
    if(!chat) return res.json({success:true,message:"No chat"});
    db.prepare("UPDATE support_chats SET unread=0 WHERE id=?").run(chat.id);
    db.prepare("UPDATE support_messages SET is_read=1 WHERE chat_id=? AND sender='user'").run(chat.id);
    return res.json({success:true,message:"Marked as read"});
  }catch(e){ return res.status(500).json({success:false,message:e.message}); }
});
force5("post","/api/support/status",sGuard5,(req,res)=>{
  try{
    const b=req.body||{};
    const status = String(b.status||"open").toLowerCase()==="resolved" ? "resolved" : "open";
    const chatId = Number(b.conversation_id||b.chat_id||b.id||0);
    let chat=null;
    if(chatId) chat=db.prepare("SELECT * FROM support_chats WHERE id=?").get(chatId);
    if(!chat && b.username) chat=db.prepare("SELECT * FROM support_chats WHERE username=? COLLATE NOCASE ORDER BY id DESC LIMIT 1").get(String(b.username));
    if(!chat) return res.status(404).json({success:false,message:"Chat not found"});
    db.prepare("UPDATE support_chats SET status=? WHERE id=?").run(status, chat.id);
    return res.json({success:true,message:"Chat marked as "+status});
  }catch(e){ return res.status(500).json({success:false,message:e.message}); }
});
console.log("✅ SUPPORT CHAT READY - /api/support + /api/admin/support + /api/support/reply + /api/support/debug");

// ========== WITHDRAWAL + UPLINE TRACKER - V7-NEW ==========
const _findUplineForWithdraw5 = (u) => {
  if(!u) return { referrer: null, col: null, raw: null };
  try{
    const cols = db.prepare("PRAGMA table_info(users)").all().map(c=>c.name);
    const list = ["referrer_id","referred_by","referrer","upline_id","invited_by","sponsor_id","referral_id","parent_id","invite_by","referred_by_code","referral_code_used"];
    for(const col of list){
      if(!cols.includes(col)) continue;
      const raw = u[col]; if(!raw) continue;
      const s = String(raw).trim(); if(!s) continue;
      let r = null;
      if(/^\d+$/.test(s)) r = db.prepare("SELECT * FROM users WHERE id=?").get(Number(s));
      if(!r){ try{ r = db.prepare("SELECT * FROM users WHERE referral_code=? OR username=? OR email=? LIMIT 1").get(s,s,s); }catch{} }
      if(!r){ try{ r = db.prepare("SELECT * FROM users WHERE username=? OR email=? LIMIT 1").get(s,s); }catch{} }
      if(!r){ try{ const cr = db.prepare("SELECT * FROM referral_codes WHERE code=? LIMIT 1").get(s); if(cr && cr.user_id) r = db.prepare("SELECT * FROM users WHERE id=?").get(cr.user_id); }catch{} }
      if(r && r.id !== u.id) return { referrer: r, col, raw: s };
    }
  }catch{}
  return { referrer: null, col: null, raw: null };
};
const _cleanUser5 = (u) => {
  if(!u) return null;
  return { id: u.id, username: u.username, email: u.email, full_name: u.full_name, phone: u.phone || u.phone_number || null, package: u.package || u.plan || null, account_status: u.account_status || u.status || null };
};
const _buildUplineChain5 = (startUser, maxDepth) => {
  const chain = []; const seen = new Set([startUser.id]); let current = startUser;
  for(let level=1; level<=(maxDepth||5); level++){
    const { referrer, col, raw } = _findUplineForWithdraw5(current);
    if(!referrer) break;
    if(seen.has(referrer.id)){ chain.push({ level, ..._cleanUser5(referrer), via_col: col, warning: "CIRCULAR" }); break; }
    seen.add(referrer.id);
    chain.push({ level, ..._cleanUser5(referrer), via_col: col, via_raw: raw });
    current = referrer;
  }
  return chain;
};
const _getWithdrawalsWithUpline5 = (filterUplineId) => {
  const out = [];
  try{
    const raw = db.prepare(`SELECT * FROM withdrawals ORDER BY id DESC LIMIT 500`).all();
    for(const w of raw){
      let user = null;
      try{ if(w.user_id) user = db.prepare("SELECT * FROM users WHERE id=?").get(Number(w.user_id)); }catch{}
      if(!user && w.username){ try{ user = db.prepare("SELECT * FROM users WHERE username=? COLLATE NOCASE LIMIT 1").get(w.username); }catch{} }
      if(!user && w.email){ try{ user = db.prepare("SELECT * FROM users WHERE email=? COLLATE NOCASE LIMIT 1").get(w.email); }catch{} }
      if(!user) continue;
      const chain = _buildUplineChain5(user, 5);
      const directUpline = chain[0] || null;
      if(filterUplineId && !chain.some(c => c.id === Number(filterUplineId))) continue;
      out.push({
        withdrawal_id: w.id,
        amount: Number(w.amount||0),
        points_used: Number(w.points_used||0),
        status: w.status,
        withdrawal_type: w.withdrawal_type || w.type,
        code: w.code || "",
        bank_name: w.bank_name || "",
        account_name: w.account_name || "",
        account_number: w.account_number || "",
        created_at: w.created_at,
        user: _cleanUser5(user),
        upline: directUpline,
        upline_chain: chain,
        upline_summary: chain.length ? chain.map(c => `L${c.level}: ${c.username}`).join(" -> ") : "No upline",
        has_upline: chain.length > 0,
      });
    }
  }catch(e){ console.log("withdraw-upline load", e.message); }
  return out;
};
force5("get","/api/admin/withdrawals/with-upline", sGuard5, (req,res)=>{
  try{
    const rows = _getWithdrawalsWithUpline5();
    return res.json({ success:true, total_withdrawals: rows.length, withdrawals: rows });
  }catch(e){ return res.status(500).json({success:false, message:e.message}); }
});
force5("get","/api/admin/withdrawals/by-upline", sGuard5, (req,res)=>{
  try{
    const rows = _getWithdrawalsWithUpline5();
    const map = new Map();
    let noUplineCount = 0, noUplineTotal = 0;
    for(const r of rows){
      if(!r.upline){ noUplineCount++; noUplineTotal += Number(r.amount||0); continue; }
      const key = r.upline.id;
      if(!map.has(key)){
        map.set(key, { upline: r.upline, downline_ids: new Set(), downlines: [], withdrawals: [], total_withdrawals_count: 0, total_withdrawn_amount: 0 });
      }
      const g = map.get(key);
      g.total_withdrawals_count++;
      g.total_withdrawn_amount += Number(r.amount||0);
      g.withdrawals.push({ withdrawal_id: r.withdrawal_id, amount: r.amount, status: r.status, withdrawal_type: r.withdrawal_type, created_at: r.created_at, user: r.user });
      if(!g.downline_ids.has(r.user.id)){ g.downline_ids.add(r.user.id); g.downlines.push(r.user); }
    }
    const uplines = Array.from(map.values()).map(g => ({
      upline: g.upline,
      downlines_who_withdrew_count: g.downlines.length,
      total_withdrawals_count: g.total_withdrawals_count,
      total_withdrawn_amount: g.total_withdrawn_amount,
      downlines: g.downlines,
      withdrawals: g.withdrawals,
    })).sort((a,b) => b.downlines_who_withdrew_count - a.downlines_who_withdrew_count);
    return res.json({ success:true, total_withdrawals: rows.length, total_uplines_with_withdrawing_downlines: uplines.length, no_upline: { count_withdrawals: noUplineCount, total_amount: noUplineTotal }, uplines });
  }catch(e){ return res.status(500).json({success:false, message:e.message}); }
});
force5("get","/api/admin/withdrawals/upline-report", sGuard5, (req,res)=>{
  try{
    const rows = _getWithdrawalsWithUpline5();
    const map = new Map();
    for(const r of rows){
      if(!r.upline) continue;
      if(!map.has(r.upline.id)) map.set(r.upline.id, { upline: r.upline, downline_ids: new Set(), downlines: [], withdrawals: [], total_withdrawals_count: 0, total_withdrawn_amount: 0 });
      const g = map.get(r.upline.id);
      g.total_withdrawals_count++; g.total_withdrawn_amount += Number(r.amount||0);
      g.withdrawals.push({ withdrawal_id: r.withdrawal_id, amount: r.amount, status: r.status, created_at: r.created_at, user: r.user });
      if(!g.downline_ids.has(r.user.id)){ g.downline_ids.add(r.user.id); g.downlines.push(r.user); }
    }
    const uplines = Array.from(map.values()).map(g => ({ upline: g.upline, downlines_who_withdrew_count: g.downlines.length, total_withdrawals_count: g.total_withdrawals_count, total_withdrawn_amount: g.total_withdrawn_amount, downlines: g.downlines, withdrawals: g.withdrawals })).sort((a,b)=>b.downlines_who_withdrew_count-a.downlines_who_withdrew_count);
    return res.json({ success:true, total_withdrawals: rows.length, uplines });
  }catch(e){ return res.status(500).json({success:false, message:e.message}); }
});
force5("get","/api/admin/withdrawals/upline/:id", sGuard5, (req,res)=>{
  try{
    const uplineId = Number(req.params?.id || req.query.uplineId || 0);
    if(!uplineId) return res.status(400).json({success:false, message:"Upline ID required - /api/admin/withdrawals/upline/123"});
    const uplineUser = db.prepare("SELECT * FROM users WHERE id=?").get(uplineId);
    if(!uplineUser) return res.status(404).json({success:false, message:"Upline user not found"});
    const rows = _getWithdrawalsWithUpline5(uplineId);
    const uniq = new Map();
    let total = 0;
    for(const r of rows){ total += Number(r.amount||0); if(!uniq.has(r.user.id)) uniq.set(r.user.id, r.user); }
    return res.json({ success:true, upline: _cleanUser5(uplineUser), downlines_who_withdrew_count: uniq.size, total_withdrawals_count: rows.length, total_withdrawn_amount: total, downlines: Array.from(uniq.values()), withdrawals: rows });
  }catch(e){ return res.status(500).json({success:false, message:e.message}); }
});
console.log("✅ WITHDRAW-UPLINE READY - /api/admin/withdrawals/with-upline + /by-upline + /upline/:id");

console.log("✅ SERVER 5 READY - FORCED + AUTO V3 + V4 FIXED + V5 SUMMARY + V5-B GOLD/SILVER FIXED + V6 SUPPORT FIXED + V7 WITHDRAW-UPLINE - Wallet x10, Affiliate leave");

// ========== CHAIN TO SERVER 6 & 7 ==========
try{
  const _fs=require("fs"); const _path=require("path");
  for(const _c of ["./server6.js","./server6/index.js","../server6.js","./server-6.js"]){
    try{ const _full=_path.join(__dirname,_c); if(_fs.existsSync(_full)){ console.log("🔗 S5 -> S6",_c); require(_full)(app,db,requireUser,requireAdmin); break; } }catch(_e){ console.log("⚠️ S6 skip",_e.message); }
  }
  for(const _c of ["./server7.js","./server7/index.js","../server7.js","./server-7.js"]){
    try{ const _full=_path.join(__dirname,_c); if(_fs.existsSync(_full)){ console.log("🔗 S5 -> S7",_c); require(_full)(app,db,requireUser,requireAdmin); break; } }catch(_e){ console.log("⚠️ S7 skip",_e.message); }
  }
}catch(_e){ console.log("⚠️ S6/7 skip:",_e.message); }
}catch(e){console.log("⚠️ Server 5 load error (no crash):",e.message)}};
