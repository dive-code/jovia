"use strict";
// SERVER 6 - REVERSE OPAY + MONIEPOINT TO MAIN WALLET, NO MESSAGE
// ADDED: REFUND DIVINEFAVOUR ACCESS - INVALID ACCOUNT + FIX MESSAGE
module.exports=(app,db,requireUser,requireAdmin)=>{
try{
console.log("🔧 SERVER 6 LOADING");
if(!app||typeof app.get!=="function")return;
try{db.prepare("ALTER TABLE users ADD COLUMN reset_code TEXT").run()}catch(e){}
try{db.prepare("ALTER TABLE users ADD COLUMN reset_expires INTEGER").run()}catch(e){}
try{db.prepare("ALTER TABLE users ADD COLUMN reset_code_expires TEXT").run()}catch(e){}
try{db.prepare("ALTER TABLE withdrawals ADD COLUMN note TEXT").run()}catch(e){}
try{db.prepare("ALTER TABLE withdrawals ADD COLUMN reason TEXT").run()}catch(e){}
try{db.prepare("ALTER TABLE withdrawals ADD COLUMN admin_note TEXT").run()}catch(e){}
const getUserColumns=()=>{try{return db.prepare("PRAGMA table_info(users)").all().map(c=>c.name)}catch(e){return[]}};
let bcryptLib=null;try{bcryptLib=require("bcryptjs")}catch(e){try{bcryptLib=require("bcrypt")}catch(e2){}}
const hashPass=async p=>{if(!bcryptLib)return String(p);try{return await bcryptLib.hash(String(p),10)}catch(e){return String(p)}};
const checkPass=async(p,s)=>{if(!s)return false;if(String(p)===String(s))return true;if(bcryptLib){try{if(await bcryptLib.compare(String(p),String(s)))return true}catch(e){}}return false};
const saveHashedPassword=async(id,plain)=>{const cols=getUserColumns(),h=await hashPass(plain);for(const c of["password","password_hash","pass","user_password"]){try{if(cols.includes(c))db.prepare(`UPDATE users SET ${c}=? WHERE id=?`).run(h,id)}catch(e){}}return h};
if(typeof app.use==="function"&&!app.__joviaLoginFix){app.__joviaLoginFix=true;
 app.use(async(req,res,next)=>{try{
  const p=String(req.path||req.url||"").split("?")[0];
  if(!["/api/auth/login","/api/login","/api/auth/signin","/api/auth/sign-in"].includes(p)||req.method!=="POST")return next();
  const b=req.body||{},loginId=String(b.username||b.email||b.identifier||b.login||"").trim().toLowerCase(),pass=String(b.password||b.pass||"");
  if(!loginId||!pass)return next();let user=null;
  try{user=db.prepare("SELECT * FROM users WHERE email=? COLLATE NOCASE LIMIT 1").get(loginId)}catch(e){}
  if(!user){try{user=db.prepare("SELECT * FROM users WHERE username=? COLLATE NOCASE LIMIT 1").get(loginId)}catch(e){}}
  if(!user)return next();const cols=getUserColumns();let ok=false;
  for(const c of["password","password_hash","pass","user_password"]){if(cols.includes(c)&&user[c]&&await checkPass(pass,user[c])){ok=true;break}}
  if(!ok)return next();
  return res.json({success:true,message:"Login successful",token:"jovia-"+user.id+"-"+Date.now(),user:{id:user.id,username:user.username,email:user.email,full_name:user.full_name||"",phone:user.phone||user.phone_number||"",package:user.package||user.plan||null,account_status:user.account_status||user.status||null}});
 }catch(e){return next()}});
 try{if(app._router?.stack?.length>1){const l=app._router.stack.pop();app._router.stack.unshift(l)}}catch(e){}}
const forgot=(req,res)=>{try{const email=String(req.body?.email||"").trim().toLowerCase();
 if(!email.includes("@"))return res.json({success:false,message:"Enter valid email"});
 const user=db.prepare("SELECT * FROM users WHERE email=? COLLATE NOCASE LIMIT 1").get(email);
 if(!user)return res.json({success:false,message:"Email no found"});
 const code=Math.floor(100000+Math.random()*900000).toString(),exp=Date.now()+30*60*1000;
 try{db.prepare("UPDATE users SET reset_code=? WHERE id=?").run(code,user.id)}catch(e){}
 try{db.prepare("UPDATE users SET reset_expires=? WHERE id=?").run(exp,user.id)}catch(e){}
 try{db.prepare("UPDATE users SET reset_code_expires=? WHERE id=?").run(new Date(exp).toISOString(),user.id)}catch(e){}
 return res.json({success:true,message:"Code ready",code,reset_code:code});
}catch(e){return res.json({success:false,message:e.message})}};
const reset=async(req,res)=>{try{
 const email=String(req.body?.email||"").trim().toLowerCase();
 const code=String(req.body?.code||req.body?.reset_code||"").trim().replace("JOVIA-","").replace("JOVIA","").trim();
 const np=String(req.body?.password||req.body?.newPassword||req.body?.new_password||"");
 if(!email.includes("@"))return res.json({success:false,message:"Enter email"});
 if(code.length<6)return res.json({success:false,message:"Enter 6-digit code"});
 if(np.length<6)return res.json({success:false,message:"Password 6+ chars"});
 const user=db.prepare("SELECT * FROM users WHERE email=? COLLATE NOCASE LIMIT 1").get(email);
 if(!user)return res.json({success:false,message:"Email no found"});
 if(String(user.reset_code||"").trim().replace("JOVIA-","")!==code)return res.json({success:false,message:"Code wrong. Get new code."});
 let expired=false;
 if(user.reset_expires&&Number(user.reset_expires)>0&&Date.now()>Number(user.reset_expires))expired=true;
 if(user.reset_code_expires&&Date.now()>new Date(user.reset_code_expires).getTime())expired=true;
 if(expired)return res.json({success:false,message:"Code don expire"});
 await saveHashedPassword(user.id,np);
 try{db.prepare("UPDATE users SET reset_code=NULL,reset_expires=NULL,reset_code_expires=NULL WHERE id=?").run(user.id)}catch(e){}
 return res.json({success:true,message:"Password changed!"});
}catch(e){return res.json({success:false,message:e.message})}};
app.post("/api/auth/forgot-password",forgot);app.post("/api/auth/forgot-password-easy",forgot);
app.post("/api/auth/reset-password",reset);app.post("/api/auth/reset-password-easy",reset);
const cleanUser=u=>u?{id:u.id||0,username:u.username||"Unknown",email:u.email||"",full_name:u.full_name||"",phone:u.phone||u.phone_number||null,package:u.package||u.plan||null,account_status:u.account_status||u.status||null}:null;
const findUpline=u=>{if(!u)return null;try{const cols=getUserColumns();
 for(const col of["referrer_id","referred_by","referrer","upline_id","invited_by","sponsor_id","referral_id","parent_id","invite_by","referred_by_code","referral_code_used"]){
  if(!cols.includes(col)||!u[col])continue;const s=String(u[col]).trim();let r=null;
  if(/^\d+$/.test(s))r=db.prepare("SELECT * FROM users WHERE id=?").get(Number(s));
  if(!r){try{r=db.prepare("SELECT * FROM users WHERE referral_code=? OR username=? OR email=? LIMIT 1").get(s,s,s)}catch(e){}}
  if(r&&r.id!==u.id)return r;}}catch(e){}return null};
const buildChain=start=>{if(!start?.id)return[];const chain=[],seen=new Set([start.id]);let cur=start;
 for(let lv=1;lv<=5;lv++){const ref=findUpline(cur);if(!ref)break;chain.push({level:lv,...cleanUser(ref)});if(seen.has(ref.id))break;seen.add(ref.id);cur=ref}return chain};
const isPending=s=>!["paid","completed","success","successful","rejected","cancelled","canceled","failed","refunded","reversed"].includes(String(s||"").toLowerCase().trim());
const isRegular=w=>!String(w.withdrawal_type||w.type||"").toLowerCase().includes("affiliate");
const calcTotal=rows=>{const pr=rows.filter(r=>r.is_pending);return{total_to_be_paid:pr.reduce((s,x)=>s+x.amount,0),total_to_be_paid_count:pr.length,total_to_be_paid_with_upline:pr.filter(r=>r.upline).reduce((s,x)=>s+x.amount,0),total_to_be_paid_no_upline:pr.filter(r=>!r.upline).reduce((s,x)=>s+x.amount,0),total_pending_regular:pr.filter(r=>r.is_regular).length,total_pending_regular_amount:pr.filter(r=>r.is_regular).reduce((s,x)=>s+x.amount,0),total_pending_all:pr.length,total_pending_all_amount:pr.reduce((s,x)=>s+x.amount,0)}};
const getAll=(filterId,opts={})=>{const out=[];try{
 for(const w of db.prepare("SELECT * FROM withdrawals ORDER BY id DESC LIMIT 1000").all()){
  if(opts.onlyPending&&!isPending(w.status))continue;let user=null;
  try{if(w.user_id)user=db.prepare("SELECT * FROM users WHERE id=?").get(Number(w.user_id))}catch(e){}
  if(!user&&w.username){try{user=db.prepare("SELECT * FROM users WHERE username=? COLLATE NOCASE LIMIT 1").get(w.username)}catch(e){}}
  if(!user)user={id:Number(w.user_id||0),username:w.username||"Unknown",email:w.email||""};
  const chain=buildChain(user);if(filterId&&!chain.some(c=>c.id===Number(filterId)))continue;
  out.push({withdrawal_id:w.id,amount:Number(w.amount||0),points_used:Number(w.points_used||0),status:w.status,withdrawal_type:w.withdrawal_type||w.type,code:w.code||"",bank_name:w.bank_name||"",account_name:w.account_name||"",account_number:w.account_number||"",created_at:w.created_at,note:w.note||w.reason||w.admin_note||"",user:cleanUser(user),upline:chain[0]?cleanUser(chain[0]):null,upline_chain:chain,has_upline:chain.length>0,is_regular:isRegular(w),is_pending:isPending(w.status)});
 }}catch(e){}return out};
const groupByUpline=rows=>{const map=new Map();let noC=0,noT=0,noPendingC=0,noPendingT=0;
 for(const r of rows){if(!r.upline){noC++;noT+=r.amount;if(r.is_pending){noPendingC++;noPendingT+=r.amount}continue}
  if(!map.has(r.upline.id))map.set(r.upline.id,{upline:r.upline,ids:new Set(),downlines:[],withdrawals:[],pending_withdrawals_count:0,pending_amount:0});
  const g=map.get(r.upline.id);g.withdrawals.push(r);
  if(!g.ids.has(r.user.id)){g.ids.add(r.user.id);g.downlines.push(r.user)}
  if(r.is_pending){g.pending_withdrawals_count++;g.pending_amount+=r.amount}}
 return{uplines:[...map.values()].map(g=>({upline:g.upline,downlines_who_withdrew_count:g.downlines.length,pending_withdrawals_count:g.pending_withdrawals_count,pending_amount:g.pending_amount,total_to_be_paid_for_this_upline:g.pending_amount,downlines:g.downlines,withdrawals:g.withdrawals})).sort((a,b)=>b.pending_amount-a.pending_amount),noC,noT,noPendingC,noPendingT}};
const parseFilter=req=>{const q=req.query||{},t=String(q.type||q.filter||"").toLowerCase();return{onlyPending:String(q.status||"").toLowerCase()==="pending"||t.includes("pending")||q.pending==="1"}};
const oneUpline=(req,res)=>{try{const id=Number(req.params?.id||0);const u=db.prepare("SELECT * FROM users WHERE id=?").get(id);
 if(!u)return res.status(404).json({success:false,message:"Upline not found"});
 const rows=getAll(id,parseFilter(req)),all=getAll(id,{onlyPending:true}),tot=calcTotal(all);
 return res.json({success:true,upline:cleanUser(u),total_withdrawals_count:rows.length,total_to_be_paid:tot.total_to_be_paid,total_to_be_paid_count:tot.total_to_be_paid_count,withdrawals:rows,pending_regular_withdrawals:all});
}catch(e){return res.status(500).json({success:false,message:e.message})}};
const byUpline=(req,res,forced)=>{try{const rows=getAll(null,forced||parseFilter(req)),g=groupByUpline(rows);
 return res.json({success:true,total_withdrawals:rows.length,...calcTotal(rows),total_uplines_with_withdrawing_downlines:g.uplines.length,no_upline:{count_withdrawals:g.noC,total_amount:g.noT,pending_count:g.noPendingC,pending_amount:g.noPendingT},uplines:g.uplines});
}catch(e){return res.status(500).json({success:false,message:e.message})}};
const allH=(req,res,forced)=>{try{const rows=getAll(null,forced||parseFilter(req));return res.json({success:true,total_withdrawals:rows.length,...calcTotal(rows),withdrawals:rows});}catch(e){return res.status(500).json({success:false,message:e.message})}};
const debugH=(req,res)=>{try{const raw=db.prepare("SELECT * FROM withdrawals ORDER BY id DESC LIMIT 100").all();
 return res.json({success:true,total_rows_in_sample:raw.length,total_pending_sample:raw.filter(w=>isPending(w.status)).length,total_to_be_paid_sample:raw.filter(w=>isPending(w.status)).reduce((s,w)=>s+Number(w.amount||0),0),last_20:raw.slice(0,20)});
}catch(e){return res.status(500).json({success:false,message:e.message})}};
app.get("/api/admin/reverse-x10/preview",(req,res)=>{try{
 if(req.query.key!=="jovia123")return res.json({success:false,message:"Add ?key=jovia123"});
 const rows=db.prepare("SELECT * FROM withdrawals").all().filter(w=>isPending(w.status));
 return res.json({success:true,pending_count:rows.length,total_admin_amount:rows.reduce((s,w)=>s+Number(w.amount||0),0)});
}catch(e){return res.json({success:false,message:e.message})}});
app.get("/api/admin/check-user",(req,res)=>{try{
 if(req.query.key!=="jovia123")return res.json({success:false});
 const user=db.prepare("SELECT * FROM users WHERE username=? COLLATE NOCASE LIMIT 1").get(String(req.query.username||""));
 if(!user)return res.json({success:false,message:"User not found"});
 const safe={...user};delete safe.password;delete safe.password_hash;
 return res.json({success:true,user:safe,withdrawals:db.prepare("SELECT * FROM withdrawals WHERE user_id=? ORDER BY id DESC LIMIT 20").all(user.id)});
}catch(e){return res.json({success:false,message:e.message})}});
app.get("/api/admin/check-wallet",(req,res)=>{try{
 if(req.query.key!=="jovia123")return res.json({success:false});
 const username=String(req.query.username||"");
 const user=db.prepare("SELECT * FROM users WHERE username=? COLLATE NOCASE LIMIT 1").get(username);
 if(!user)return res.json({success:false,message:"User not found"});
 return res.json({success:true,username,user_id:user.id,balance:user.balance,wallet:user.wallet,wallet_balance:user.wallet_balance,affiliate_balance:user.affiliate_balance,wallet_transactions:db.prepare("SELECT * FROM wallet_transactions WHERE user_id=? ORDER BY id DESC LIMIT 20").all(user.id),withdrawals:db.prepare("SELECT * FROM withdrawals WHERE user_id=? ORDER BY id DESC LIMIT 20").all(user.id)});
}catch(e){return res.json({success:false,message:e.message})}});
app.get("/api/admin/fix-reversed/do",(req,res)=>{try{
 if(String(req.query.key||"")!=="jovia123")return res.json({success:false,message:"Wrong key"});
 if(String(req.query.confirm||"")!=="YES")return res.json({success:false,message:"Add &confirm=YES"});
 const rows=db.prepare("SELECT * FROM withdrawals WHERE status='reversed' ORDER BY id ASC").all();
 let done=0,skipped=0,totalPoints=0;
 db.transaction(()=>{for(const w of rows){const ref="REVERSAL_"+w.id;
  if(db.prepare("SELECT id FROM wallet_transactions WHERE reference=? LIMIT 1").get(ref)){skipped++;continue}
  let user=null;if(w.user_id)user=db.prepare("SELECT * FROM users WHERE id=?").get(Number(w.user_id));
  if(!user&&w.username)user=db.prepare("SELECT * FROM users WHERE username=? COLLATE NOCASE LIMIT 1").get(w.username);
  if(!user){skipped++;continue}const points=Number(w.amount||0)*10;if(points<=0){skipped++;continue}
  db.prepare("UPDATE users SET balance=COALESCE(balance,0)-?,wallet=COALESCE(wallet,0)+? WHERE id=?").run(points,points,user.id);
  db.prepare("INSERT INTO wallet_transactions (user_id,type,amount,balance_type,reference,description) VALUES (?,?,?,?,?,?)").run(user.id,"withdrawal_reversal",points,"wallet",ref,"Withdrawal reversed "+points+" points");
  done++;totalPoints+=points;}})();
 return res.json({success:true,message:"Fixed! Points don enter wallet",fixed_count:done,skipped,total_points_moved:totalPoints});
}catch(e){return res.json({success:false,message:e.message})}});
app.get("/api/admin/fix2/do",(req,res)=>{try{
 if(String(req.query.key||"")!=="jovia123")return res.json({success:false,message:"Wrong key"});
 if(String(req.query.confirm||"")!=="YES")return res.json({success:false,message:"Add &confirm=YES"});
 const rows=db.prepare("SELECT * FROM wallet_transactions WHERE type='withdrawal_reversal' AND reference LIKE 'REVERSAL_%'").all();
 let done=0,total=0;db.transaction(()=>{for(const t of rows){const points=Number(t.amount||0);if(points<=0)continue;
  db.prepare("UPDATE users SET balance=COALESCE(balance,0)+? WHERE id=?").run(points,t.user_id);
  db.prepare("UPDATE wallet_transactions SET type='refund',description=? WHERE id=?").run("Refund successful "+points+" points",t.id);
  done++;total+=points}})();
 return res.json({success:true,message:"Balance synced for ALL",fixed_count:done,total_points:total});
}catch(e){return res.json({success:false,message:e.message})}});
app.get("/api/admin/fix3/do",(req,res)=>{try{
 if(String(req.query.key||"")!=="jovia123")return res.json({success:false,message:"Wrong key"});
 if(String(req.query.confirm||"")!=="YES")return res.json({success:false,message:"Add &confirm=YES"});
 const rows=db.prepare("SELECT DISTINCT user_id FROM wallet_transactions WHERE type='refund' AND reference LIKE 'REVERSAL_%'").all();
 let done=0;db.transaction(()=>{for(const r of rows){
  try{db.prepare("UPDATE users SET wallet_balance=COALESCE(balance,0) WHERE id=?").run(r.user_id)}catch(e){}
  try{db.prepare("UPDATE users SET available_balance=COALESCE(balance,0) WHERE id=?").run(r.user_id)}catch(e){}done++}})();
 return res.json({success:true,message:"wallet_balance synced for ALL",fixed_users:done});
}catch(e){return res.json({success:false,message:e.message})}});
const isOpayPending=w=>{const b=String(w.bank_name||w.bank||"").toLowerCase().replace(/\s+/g,"");
 return (b.includes("opay")||b.includes("moniepoint")||b.includes("moneypoint"))&&isPending(w.status)};
app.get("/api/admin/reverse-opay/preview",(req,res)=>{try{
 if(String(req.query.key||"")!=="jovia123")return res.json({success:false,message:"Add ?key=jovia123"});
 const rows=db.prepare("SELECT * FROM withdrawals ORDER BY id DESC").all().filter(isOpayPending);
 return res.json({success:true,opay_moniepoint_pending_count:rows.length,total_to_refund:rows.reduce((s,w)=>s+Number(w.amount||0),0),withdrawals:rows.map(w=>({id:w.id,user_id:w.user_id,username:w.username||"",amount:Number(w.amount||0),bank_name:w.bank_name,account_name:w.account_name,account_number:w.account_number,status:w.status}))});
}catch(e){return res.json({success:false,message:e.message})}});
app.get("/api/admin/reverse-opay/do",(req,res)=>{try{
 if(String(req.query.key||"")!=="jovia123")return res.json({success:false,message:"Wrong key"});
 if(String(req.query.confirm||"")!=="YES")return res.json({success:false,message:"Add &confirm=YES"});
 const rows=db.prepare("SELECT * FROM withdrawals ORDER BY id ASC").all().filter(isOpayPending);
 const userCols=getUserColumns();let done=0,skipped=0,totalRefunded=0;const refundedUsers=[];
 db.transaction(()=>{for(const w of rows){const ref="OPAY_REFUND_"+w.id,amount=Number(w.amount||0);
  if(amount<=0){skipped++;continue}let user=null;
  if(w.user_id)user=db.prepare("SELECT * FROM users WHERE id=?").get(Number(w.user_id));
  if(!user&&w.username)user=db.prepare("SELECT * FROM users WHERE username=? COLLATE NOCASE LIMIT 1").get(w.username);
  if(!user){skipped++;continue}
  const already=db.prepare("SELECT id FROM wallet_transactions WHERE reference=? LIMIT 1").get(ref);
  if(!already){
   if(userCols.includes("balance"))db.prepare("UPDATE users SET balance=COALESCE(balance,0)+? WHERE id=?").run(amount,user.id);
   if(userCols.includes("wallet"))db.prepare("UPDATE users SET wallet=COALESCE(wallet,0)+? WHERE id=?").run(amount,user.id);
   const fresh=db.prepare("SELECT * FROM users WHERE id=?").get(user.id);
   if(userCols.includes("wallet_balance"))db.prepare("UPDATE users SET wallet_balance=? WHERE id=?").run(Number(fresh.balance||0),user.id);
   if(userCols.includes("available_balance"))db.prepare("UPDATE users SET available_balance=? WHERE id=?").run(Number(fresh.balance||0),user.id);
   try{db.prepare("INSERT INTO wallet_transactions (user_id,type,amount,balance_type,reference,description) VALUES (?,?,?,?,?,?)").run(user.id,"refund",amount,"wallet",ref,"Withdrawal refunded")}
   catch(e){try{db.prepare("INSERT INTO wallet_transactions (user_id,type,amount,reference,description) VALUES (?,?,?,?,?)").run(user.id,"refund",amount,ref,"Withdrawal refunded")}catch(e2){}}}
  try{db.prepare("UPDATE withdrawals SET status='refunded' WHERE id=?").run(w.id)}catch(e){}
  done++;totalRefunded+=amount;refundedUsers.push({withdrawal_id:w.id,username:user.username,bank_name:w.bank_name,amount});}})();
 return res.json({success:true,message:"OPay and Moniepoint refunded to main wallet",refunded_count:done,skipped,total_refunded:totalRefunded,users:refundedUsers});
}catch(e){return res.json({success:false,message:e.message})}});
app.get("/api/admin/fix-opay-refund/do",(req,res)=>{try{
 if(String(req.query.key||"")!=="jovia123")return res.json({success:false,message:"Wrong key"});
 if(String(req.query.confirm||"")!=="YES")return res.json({success:false,message:"Add &confirm=YES"});
 const rows=db.prepare("SELECT * FROM wallet_transactions WHERE reference LIKE 'OPAY_REFUND_%' AND balance_type='affiliate'").all();
 let done=0,total=0;const users=[];
 db.transaction(()=>{for(const t of rows){const amount=Number(t.amount||0);if(amount<=0)continue;
  const user=db.prepare("SELECT * FROM users WHERE id=?").get(t.user_id);if(!user)continue;
  db.prepare("UPDATE users SET affiliate_balance=MAX(COALESCE(affiliate_balance,0)-?,0),balance=COALESCE(balance,0)+?,wallet=COALESCE(wallet,0)+? WHERE id=?").run(amount,amount,amount,t.user_id);
  const fresh=db.prepare("SELECT * FROM users WHERE id=?").get(t.user_id);
  try{db.prepare("UPDATE users SET wallet_balance=? WHERE id=?").run(Number(fresh.balance||0),t.user_id)}catch(e){}
  try{db.prepare("UPDATE users SET available_balance=? WHERE id=?").run(Number(fresh.balance||0),t.user_id)}catch(e){}
  db.prepare("UPDATE wallet_transactions SET balance_type='wallet',description='Withdrawal refunded' WHERE id=?").run(t.id);
  done++;total+=amount;users.push({username:user.username,amount,new_balance:fresh.balance});}})();
 return res.json({success:true,message:"OPay refund moved to main wallet",fixed_count:done,total_moved:total,users});
}catch(e){return res.json({success:false,message:e.message})}});
app.get("/api/admin/refund-divinefavour/do",(req,res)=>{try{
 if(String(req.query.key||"")!=="jovia123")return res.json({success:false,message:"Wrong key"});
 if(String(req.query.confirm||"")!=="YES")return res.json({success:false,message:"Add &confirm=YES"});
 const user=db.prepare("SELECT * FROM users WHERE username=? COLLATE NOCASE LIMIT 1").get("Divinefavour");
 if(!user)return res.json({success:false,message:"Divinefavour not found"});
 const rows=db.prepare("SELECT * FROM withdrawals WHERE user_id=? ORDER BY id DESC").all(user.id)
  .filter(w=>isPending(w.status)&&String(w.bank_name||"").toLowerCase().includes("access"));
 if(!rows.length)return res.json({success:false,message:"No pending Access withdrawal for Divinefavour"});
 const userCols=getUserColumns();let done=0,totalRefunded=0;
 db.transaction(()=>{for(const w of rows){
  const ref="INVALID_REFUND_"+w.id,amount=Number(w.amount||0);if(amount<=0)continue;
  const already=db.prepare("SELECT id FROM wallet_transactions WHERE reference=? LIMIT 1").get(ref);
  if(!already){
   if(userCols.includes("balance"))db.prepare("UPDATE users SET balance=COALESCE(balance,0)+? WHERE id=?").run(amount,user.id);
   if(userCols.includes("wallet"))db.prepare("UPDATE users SET wallet=COALESCE(wallet,0)+? WHERE id=?").run(amount,user.id);
   const fresh=db.prepare("SELECT * FROM users WHERE id=?").get(user.id);
   if(userCols.includes("wallet_balance"))db.prepare("UPDATE users SET wallet_balance=? WHERE id=?").run(Number(fresh.balance||0),user.id);
   if(userCols.includes("available_balance"))db.prepare("UPDATE users SET available_balance=? WHERE id=?").run(Number(fresh.balance||0),user.id);
   try{db.prepare("INSERT INTO wallet_transactions (user_id,type,amount,balance_type,reference,description) VALUES (?,?,?,?,?,?)").run(user.id,"refund",amount,"wallet",ref,"Invalid account")}
   catch(e){try{db.prepare("INSERT INTO wallet_transactions (user_id,type,amount,reference,description) VALUES (?,?,?,?,?)").run(user.id,"refund",amount,ref,"Invalid account")}catch(e2){}}
  }
  try{db.prepare("UPDATE withdrawals SET status='refunded',note='Invalid account',reason='Invalid account',admin_note='Invalid account' WHERE id=?").run(w.id)}catch(e){
   try{db.prepare("UPDATE withdrawals SET status='refunded' WHERE id=?").run(w.id)}catch(e2){}}
  done++;totalRefunded+=amount;
 }})();
 return res.json({success:true,message:"Divinefavour refunded - Invalid account",refunded_count:done,total_refunded:totalRefunded});
}catch(e){return res.json({success:false,message:e.message})}});
app.get("/api/admin/fix-divinefavour-message/do",(req,res)=>{try{
 if(String(req.query.key||"")!=="jovia123")return res.json({success:false,message:"Wrong key"});
 if(String(req.query.confirm||"")!=="YES")return res.json({success:false,message:"Add &confirm=YES"});
 const user=db.prepare("SELECT * FROM users WHERE username=? COLLATE NOCASE LIMIT 1").get("Divinefavour");
 if(!user)return res.json({success:false,message:"Divinefavour not found"});
 const r=db.prepare("UPDATE wallet_transactions SET description='Invalid account' WHERE user_id=? AND reference LIKE 'INVALID_REFUND_%'").run(user.id);
 try{db.prepare("UPDATE withdrawals SET note='Invalid account',reason='Invalid account',admin_note='Invalid account' WHERE user_id=? AND status='refunded'").run(user.id)}catch(e){}
 return res.json({success:true,message:"Message updated to Invalid account",updated:r.changes});
}catch(e){return res.json({success:false,message:e.message})}});
console.log("✅ REVERSE OPAY + MONIEPOINT + DIVINEFAVOUR READY");
app.get("/api/server6/ping",(req,res)=>res.json({success:true,message:"Server6 dey work ✅",opay_moniepoint:true,divinefavour_refund:true,fix_message:true}));
app.get("/api/withdraw-upline/debug",debugH);
app.get("/api/withdraw-upline/pending/all",(req,res)=>allH(req,res,{onlyPending:true}));
app.get("/api/withdraw-upline/pending/by-upline",(req,res)=>byUpline(req,res,{onlyPending:true}));
app.get("/api/withdraw-upline/regular/all",(req,res)=>allH(req,res,{onlyPending:true}));
app.get("/api/withdraw-upline/regular/by-upline",(req,res)=>byUpline(req,res,{onlyPending:true}));
app.get("/api/withdraw-upline/pending/upline/:id",oneUpline);
app.get("/api/admin/withdrawals/pending/all",(req,res)=>allH(req,res,{onlyPending:true}));
app.get("/api/admin/withdrawals/pending/by-upline",(req,res)=>byUpline(req,res,{onlyPending:true}));
app.get("/api/admin/withdrawals/regular/by-upline",(req,res)=>byUpline(req,res,{onlyPending:true}));
app.get("/api/withdraw-upline/all",allH);
app.get("/api/withdraw-upline/by-upline",byUpline);
app.get("/api/withdraw-upline/upline/:id",oneUpline);
app.get("/api/admin/withdrawals/with-upline",allH);
app.get("/api/admin/withdrawals/by-upline",byUpline);
app.get("/api/admin/withdrawals/upline-report",byUpline);
app.get("/api/admin/withdrawals/upline/:id",oneUpline);
console.log("✅ SERVER 6 READY - OPAY + MONIEPOINT + DIVINEFAVOUR");
}catch(e){console.log("⚠️ Server 6 load error (no crash):",e.message)}
};
