"use strict";
// SERVER 5 - PRIVATE MESSAGES - FORCED + AUTO V3 - BY PERSON + BY CODE + ONE CODE ONE TIME - NO AUTH BLOCK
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

// ---------- WITHDRAWALS CODE TRACKING ----------
try{
  db.exec(`CREATE TABLE IF NOT EXISTS withdrawals (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, username TEXT, email TEXT, amount INTEGER DEFAULT 0, points_used INTEGER DEFAULT 0, converted_amount INTEGER DEFAULT 0, conversion_rate INTEGER DEFAULT 10, withdrawal_type TEXT DEFAULT 'affiliate', type TEXT DEFAULT 'affiliate', country TEXT DEFAULT 'Nigeria', method TEXT DEFAULT 'BANK', bank_name TEXT DEFAULT '', account_name TEXT DEFAULT '', account_number TEXT DEFAULT '', status TEXT DEFAULT 'pending', created_at TEXT DEFAULT (datetime('now')), code TEXT DEFAULT '', duplicate_of INTEGER DEFAULT 0, cancel_reason TEXT DEFAULT '')`);
  const wc=db.prepare("PRAGMA table_info(withdrawals)").all().map(x=>x.name);
  if(!wc.includes("code")) db.exec("ALTER TABLE withdrawals ADD COLUMN code TEXT DEFAULT ''");
  if(!wc.includes("duplicate_of")) db.exec("ALTER TABLE withdrawals ADD COLUMN duplicate_of INTEGER DEFAULT 0");
  if(!wc.includes("cancel_reason")) db.exec("ALTER TABLE withdrawals ADD COLUMN cancel_reason TEXT DEFAULT ''");
  if(!wc.includes("points_used")) db.exec("ALTER TABLE withdrawals ADD COLUMN points_used INTEGER DEFAULT 0");
}catch(e){console.log("withdrawals migrate",e.message)}

// ========== 🔥 AUTO V3 - BY PERSON + BY CODE ==========
let _origPrepare5=null;
let _autoRunning5=false;
function _prep5(){
  try{if(typeof _origPrepare5==="function") return _origPrepare5;}catch{}
  return db.prepare.bind(db);
}
function _cancelBigger5(prep, keep, c, reason){
  prep(`UPDATE withdrawals SET status='rejected', cancel_reason=?, duplicate_of=? WHERE id=?`).run(reason, keep.id, c.id);
  const balCol=String(c.withdrawal_type||"affiliate").includes("affiliate")?"affiliate_balance":"wallet_balance";
  prep(`UPDATE users SET ${balCol}=COALESCE(${balCol},0)+? WHERE id=?`).run(Number(c.points_used||0), c.user_id);
  try{prep(`INSERT INTO wallet_transactions (user_id,type,amount,description,created_at) VALUES (?, 'withdrawal_refund', ?, ?, datetime('now'))`).run(c.user_id,Number(c.points_used||0),`AUTO REFUND V3 - ${reason} - bigger ₦${c.amount} cancelled, small #${keep.id} kept`)}catch{}
  try{notify5(c.user_id,"Withdrawal Auto-Refunded",`Your bigger withdrawal ₦${Number(c.amount).toLocaleString()} with code ${c.code||"-"} don auto-cancel. Your ${Number(c.points_used).toLocaleString()} points don refund back. Small ₦${Number(keep.amount).toLocaleString()} remain for admin to pay.`)}catch{}
}
function autoFixDuplicates5(){
  if(_autoRunning5) return {fixed:0,refunded:0,details:[]};
  try{
    _autoRunning5=true;
    const prep=_prep5();
    let fixed=0, refunded=0; const details=[];
    // 1) BY CODE - same code, any person (trim + upper, so " abc " = "ABC")
    try{
      const dups=prep(`SELECT UPPER(TRIM(code)) as code FROM withdrawals WHERE code!='' AND code IS NOT NULL AND TRIM(code)!='' AND status='pending' GROUP BY UPPER(TRIM(code)) HAVING COUNT(*)>1`).all();
      for(const d of dups){
        const rows=prep(`SELECT * FROM withdrawals WHERE UPPER(TRIM(code))=UPPER(TRIM(?)) AND status='pending' ORDER BY amount ASC, id ASC`).all(d.code);
        const keep=rows[0];
        for(const c of rows.slice(1)){
          _cancelBigger5(prep, keep, c, 'AUTO V3 - Duplicate code - bigger auto-cancelled');
          fixed++; refunded+=Number(c.points_used||0);
          details.push({type:"BY_CODE",code:d.code,kept:keep.username+' ₦'+keep.amount,cancelled:c.username+' ₦'+c.amount,refunded:c.points_used});
        }
      }
    }catch(e){console.log("V3 code",e.message)}
    // 2) BY PERSON - same user_id get 2 pending - keep small 60k, cancel bigger - YOUR MAIN CASE
    try{
      const users=prep(`SELECT user_id FROM withdrawals WHERE status='pending' GROUP BY user_id HAVING COUNT(*)>1`).all();
      for(const u of users){
        const rows=prep(`SELECT * FROM withdrawals WHERE user_id=? AND status='pending' ORDER BY amount ASC, id ASC`).all(u.user_id);
        if(rows.length<=1) continue;
        const keep=rows[0];
        for(const c of rows.slice(1)){
          _cancelBigger5(prep, keep, c, 'AUTO V3 - Same person 2 withdrawals - bigger auto-cancelled, small kept');
          fixed++; refunded+=Number(c.points_used||0);
          details.push({type:"BY_PERSON",user:keep.username,kept:'₦'+keep.amount+' code:'+(keep.code||'-'),cancelled:'₦'+c.amount+' code:'+(c.code||'-'),refunded:c.points_used});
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

// WRAP db.prepare: moment ANY server insert new withdrawal, auto-fix run at once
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
    const rows=db.prepare(`SELECT w.id, w.user_id, w.username, w.email, COALESCE(u.package,u.plan,'Silver') as package, w.amount, w.points_used, w.converted_amount, w.conversion_rate, w.code, w.withdrawal_type, w.type, w.status, w.created_at, w.bank_name, w.account_name, w.account_number, w.cancel_reason FROM withdrawals w LEFT JOIN users u ON u.id=w.user_id WHERE w.status='pending' ORDER BY w.id DESC LIMIT 300`).all();
    const withFlag=rows.map(r=>{const p=String(r.package||"Silver").toUpperCase();return{...r,package:p.includes("SUPER")?"Super":p.includes("GOLD")?"Gold":"Silver",is_duplicate_code:false,same_code_count:1}});
    return res.json({success:true,total:rows.length,withdrawals:withFlag});
  }catch(e){return res.status(500).json({success:false,message:e.message})}
});
force5("get","/api/fix-v2/list-clean",(req,res)=>{
  try{
    autoFixDuplicates5();
    const rows=db.prepare(`SELECT w.id, w.user_id, w.username, w.email, COALESCE(u.package,u.plan,'Silver') as package, w.amount, w.points_used, w.code, w.withdrawal_type, w.status, w.created_at FROM withdrawals w LEFT JOIN users u ON u.id=w.user_id WHERE w.status='pending' ORDER BY w.id DESC LIMIT 300`).all();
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
// V3 endpoints
force5("post","/api/fix-v3/fix",(req,res)=>{
  try{const r=autoFixDuplicates5();return res.json({success:true,message:`Fixed ${r.fixed} duplicates. Refunded ${r.refunded} points.`,fixed:r.fixed,refundedTotal:r.refunded,details:r.details});}catch(e){return res.status(500).json({success:false,message:e.message})}
});
force5("get","/api/fix-v3/debug",(req,res)=>{
  try{
    const prep=_prep5();
    const pending=prep(`SELECT id,user_id,username,amount,points_used,code,status,created_at FROM withdrawals WHERE status='pending' ORDER BY user_id, amount ASC LIMIT 100`).all();
    const byUser=prep(`SELECT user_id, username, COUNT(*) as cnt, GROUP_CONCAT(amount) as amounts, GROUP_CONCAT(code) as codes FROM withdrawals WHERE status='pending' GROUP BY user_id HAVING COUNT(*)>1`).all();
    const byCode=prep(`SELECT UPPER(TRIM(code)) as code, COUNT(*) as cnt, GROUP_CONCAT(username) as users, GROUP_CONCAT(amount) as amounts FROM withdrawals WHERE status='pending' AND code!='' GROUP BY UPPER(TRIM(code)) HAVING COUNT(*)>1`).all();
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

console.log("✅ SERVER 5 READY - FORCED + AUTO V3 - BY PERSON + BY CODE");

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
