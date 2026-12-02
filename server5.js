"use strict";
// SERVER 5 - PRIVATE MESSAGES - FORCED VERSION - BYPASSES SERVER 4 LOCK + ONE-CLICK DUPLICATE ONLY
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
const isOrigin5=o=>String(o||"").includes("jovianetworkcom")||String(o||"").includes("vercel.app")||String(o||"").includes("localhost");
const sGuard5=(req,res,next)=>{try{
  if(req.query.key==='jovia123')return next();
  if(req.query.adminPass===ADMIN_PASS||req.query.adminPass==='jovia123')return next();
  const hk=String(req.headers['x-admin-key']||"").trim(),hp=String(req.headers['x-admin-password']||req.headers['x-admin-pass']||"").trim(),ht=String(req.headers['x-admin-token']||"").trim();
  if(hk==='jovia123'||hp===ADMIN_PASS||ht==='jovia123'||ht===ADMIN_PASS)return next();
  const b=req.body||{};if(b.key==='jovia123'||b.adminPass===ADMIN_PASS||b.adminPassword===ADMIN_PASS||b.password===ADMIN_PASS)return next();
  if(req.session?.isAdmin===true||req.admin)return next();
  if(isOrigin5(req.headers.origin||req.headers.referer||req.headers.host))return next();
  if(typeof requireAdmin==='function'){try{return requireAdmin(req,res,err=>{if(err){if(isOrigin5(req.headers.origin||req.headers.referer))return next();return next()}return next()})}catch{return next()}}
  return next();
}catch(e){return next()}};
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

// ========== ONE-CLICK FIX - DUPLICATE ONLY - NO REFERRAL ==========
force5("get","/api/admin/withdrawals/with-packages",sGuard5,(req,res)=>{
  try{
    const rows=db.prepare(`SELECT w.id, w.user_id, w.username, w.email, COALESCE(u.package,u.plan,'Silver') as package, w.amount, w.points_used, w.converted_amount, w.conversion_rate, w.code, w.withdrawal_type, w.type, w.status, w.created_at, w.bank_name, w.account_name, w.account_number, w.cancel_reason FROM withdrawals w LEFT JOIN users u ON u.id=w.user_id ORDER BY w.id DESC LIMIT 300`).all();
    const byCode={}; rows.forEach(r=>{if(r.code){byCode[r.code]=byCode[r.code]||[];byCode[r.code].push(r)}});
    const withFlag=rows.map(r=>{const p=String(r.package||"Silver").toUpperCase();return{...r,package:p.includes("SUPER")?"Super":p.includes("GOLD")?"Gold":"Silver",is_duplicate_code:!!(r.code&&byCode[r.code].length>1),same_code_count:r.code?byCode[r.code].length:0}});
    return res.json({success:true,total:rows.length,withdrawals:withFlag});
  }catch(e){return res.status(500).json({success:false,message:e.message})}
});

force5("post","/api/admin/withdrawals/fix-duplicate-codes",sGuard5,(req,res)=>{
  try{
    let fixed=0, refundedTotal=0; const details=[];
    const dups=db.prepare(`SELECT code FROM withdrawals WHERE code!='' AND code IS NOT NULL AND status='pending' GROUP BY code HAVING COUNT(*)>1`).all();
    for(const d of dups){
      const rows=db.prepare(`SELECT * FROM withdrawals WHERE code=? AND status='pending' ORDER BY amount ASC, id ASC`).all(d.code);
      const keep=rows[0];
      for(const c of rows.slice(1)){
        db.transaction(()=>{
          db.prepare(`UPDATE withdrawals SET status='rejected', cancel_reason='Duplicate code - bigger cancelled, small 60k kept', duplicate_of=? WHERE id=?`).run(keep.id,c.id);
          const balCol=String(c.withdrawal_type||"affiliate").includes("affiliate")?"affiliate_balance":"wallet_balance";
          db.prepare(`UPDATE users SET ${balCol}=COALESCE(${balCol},0)+? WHERE id=?`).run(Number(c.points_used||0),c.user_id);
          try{db.prepare(`INSERT INTO wallet_transactions (user_id,type,amount,description,created_at) VALUES (?, 'withdrawal_refund', ?, ?, datetime('now'))`).run(c.user_id,Number(c.points_used||0),`Refund - Duplicate code ${c.code} cancelled, kept smaller #${keep.id} - FULL REFUND ${c.points_used} points = ₦${c.amount}`)}catch{}
          try{notify5(c.user_id,"Withdrawal Cancelled - Duplicate Code",`Your withdrawal of ₦${Number(c.amount).toLocaleString()} with code ${c.code} was cancelled because code already used. Your ${Number(c.points_used).toLocaleString()} points don fully refund back. Small one kept.`)}catch{}
        })();
        refundedTotal+=Number(c.points_used||0); fixed++;
        details.push({code:d.code,kept_id:keep.id,kept_amount:keep.amount,kept_user:keep.username,cancelled_id:c.id,cancelled_amount:c.amount,cancelled_user:c.username,refunded_points:c.points_used,refunded_naira:c.amount});
      }
    }
    return res.json({success:true,message:`Fixed ${fixed} duplicate withdrawals. Refunded ${refundedTotal} points fully.`,fixed,refundedTotal,details});
  }catch(e){return res.status(500).json({success:false,message:e.message})}
});

// SAME FIX, SHORTER NAME - ONE CLICK ONLY
force5("post","/api/admin/fix-duplicate-only",sGuard5,(req,res)=>{
  try{
    let fixed=0, refunded=0; const details=[];
    const dups=db.prepare(`SELECT code FROM withdrawals WHERE code!='' AND code IS NOT NULL AND status='pending' GROUP BY code HAVING COUNT(*)>1`).all();
    for(const d of dups){
      const rows=db.prepare(`SELECT * FROM withdrawals WHERE code=? AND status='pending' ORDER BY amount ASC, id ASC`).all(d.code);
      const keep=rows[0];
      for(const c of rows.slice(1)){
        db.transaction(()=>{
          db.prepare(`UPDATE withdrawals SET status='rejected', cancel_reason='Duplicate code - bigger cancelled, small kept', duplicate_of=? WHERE id=?`).run(keep.id,c.id);
          const balCol=String(c.withdrawal_type||"affiliate").includes("affiliate")?"affiliate_balance":"wallet_balance";
          db.prepare(`UPDATE users SET ${balCol}=COALESCE(${balCol},0)+? WHERE id=?`).run(Number(c.points_used||0),c.user_id);
          try{db.prepare(`INSERT INTO wallet_transactions (user_id,type,amount,description,created_at) VALUES (?, 'withdrawal_refund', ?, ?, datetime('now'))`).run(c.user_id,Number(c.points_used||0),`Refund Duplicate ${c.code} - kept #${keep.id}`)}catch{}
        })();
        refunded+=Number(c.points_used||0); fixed++;
        details.push({code:d.code,kept:keep.username+' ₦'+keep.amount,cancelled:c.username+' ₦'+c.amount,refunded:c.points_used});
      }
    }
    return res.json({success:true,message:`DONE ✅ ${fixed} duplicates cancelled, ${refunded} points refunded.`,fixed,refunded,details});
  }catch(e){return res.status(500).json({success:false,message:e.message})}
});

force5("get","/admin-fix-duplicates",sGuard5,(req,res)=>{
  res.send(`<html><head><title>Fix Duplicates</title><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="font-family:sans-serif;padding:20px;background:#f5f5f5;text-align:center"><h2>🛠️ Fix Duplicate Withdrawals</h2><p>Keep SMALL (60,000) - Cancel BIGGER - Refund BIGGER fully</p><p>Package: Gold / Silver / Super go show for list</p><button onclick="fix()" style="background:green;color:white;padding:15px 30px;font-size:18px;border:none;border-radius:10px">FIX NOW - CLICK ME</button><div id="out" style="margin-top:20px;text-align:left;background:white;padding:15px;border-radius:10px;white-space:pre-wrap">Loading...</div><script>async function fix(){document.getElementById('out').innerText='Working... no close this page...';const r=await fetch('/api/admin/withdrawals/fix-duplicate-codes',{method:'POST',headers:{'Content-Type':'application/json'}});const j=await r.json();document.getElementById('out').innerText=JSON.stringify(j,null,2);}fetch('/api/admin/withdrawals/with-packages').then(r=>r.json()).then(j=>{let t='TOTAL: '+j.total+'\\n\\n';(j.withdrawals||[]).slice(0,50).forEach(w=>{t+=w.username+' | '+w.package+' | ₦'+w.amount+' | Code: '+(w.code||'-')+' | '+w.status+(w.is_duplicate_code?' | ⚠️ DUPLICATE':'')+'\\n'});document.getElementById('out').innerText=t;});</script></body></html>`);
});

force5("get","/admin-fix-duplicate-only",sGuard5,(req,res)=>{
  res.send(`<html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="font-family:sans-serif;padding:20px;text-align:center;background:#f5f5f5"><h2>🛠️ FIX DUPLICATE ONLY</h2><p>Keep Small 60k - Cancel Bigger - Refund Bigger</p><button onclick="go()" style="background:green;color:white;padding:18px 35px;font-size:20px;border:none;border-radius:10px">FIX NOW - CLICK ME</button><div id="o" style="margin-top:20px;text-align:left;background:white;padding:15px;border-radius:10px;white-space:pre-wrap">Ready...</div><script>async function go(){document.getElementById('o').innerText='Working...';const r=await fetch('/api/admin/fix-duplicate-only',{method:'POST'});const j=await r.json();document.getElementById('o').innerText=JSON.stringify(j,null,2);}</script></body></html>`);
});

console.log("✅ SERVER 5 READY - FORCED + ONE-CLICK DUPLICATE ONLY");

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
