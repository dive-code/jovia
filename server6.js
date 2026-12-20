"use strict";
// SERVER 6 - WITHDRAW + UPLINE TRACKER - REGULAR PENDING SEPARATE + TOTAL TO BE PAID
// Regular = NOT affiliate. Pending = pending / awaiting / processing
// TOTAL TO BE PAID = sum of ALL pending regular withdrawals (with upline + no upline)
// NEW: /api/withdraw-upline/pending/by-upline - only regular + pending, per upline stand-alone + total_to_be_paid
// NEW: /api/withdraw-upline/pending/all - only regular + pending list + total_to_be_paid
module.exports=(app,db,requireUser,requireAdmin)=>{
try{
console.log("🔧 SERVER 6 - FORCED LOADING - WITHDRAW + UPLINE - REGULAR PENDING + TOTAL TO PAY");
if(!app||typeof app.get!=="function"){console.log("⚠️ Server6 skip - no app");return;}
const cleanUser=(u)=>{ if(!u) return null; return {id:u.id,username:u.username,email:u.email,full_name:u.full_name,phone:u.phone||u.phone_number||null,package:u.package||u.plan||null,account_status:u.account_status||u.status||null}; };
const findUpline=(u)=>{ if(!u) return null; try{ const cols=db.prepare("PRAGMA table_info(users)").all().map(c=>c.name); const list=["referrer_id","referred_by","referrer","upline_id","invited_by","sponsor_id","referral_id","parent_id","invite_by","referred_by_code","referral_code_used"]; for(const col of list){ if(!cols.includes(col)) continue; const raw=u[col]; if(!raw) continue; const s=String(raw).trim(); if(!s) continue; let r=null; if(/^\d+$/.test(s)) r=db.prepare("SELECT * FROM users WHERE id=?").get(Number(s)); if(!r){ try{ r=db.prepare("SELECT * FROM users WHERE referral_code=? OR username=? OR email=? LIMIT 1").get(s,s,s); }catch{} } if(!r){ try{ r=db.prepare("SELECT * FROM users WHERE username=? OR email=? LIMIT 1").get(s,s); }catch{} } if(!r){ try{ const cr=db.prepare("SELECT * FROM referral_codes WHERE code=? LIMIT 1").get(s); if(cr&&cr.user_id) r=db.prepare("SELECT * FROM users WHERE id=?").get(cr.user_id); }catch{} } if(r&&r.id!==u.id) return r; } }catch{} return null; };
const buildChain=(start)=>{ const chain=[]; const seen=new Set([start.id]); let cur=start; for(let lv=1;lv<=5;lv++){ const ref=findUpline(cur); if(!ref) break; if(seen.has(ref.id)){ chain.push({level:lv,...cleanUser(ref),warning:"CIRCULAR"}); break; } seen.add(ref.id); chain.push({level:lv,...cleanUser(ref)}); cur=ref; } return chain; };
const isPending=(s)=>{ return ["pending","awaiting","processing","requested","waiting","in_progress","approved"].includes(String(s||"").toLowerCase().trim()); };
const isRegular=(w)=>{ const t=String(w.withdrawal_type||w.type||"").toLowerCase(); if(t.includes("affiliate")) return false; return true; };
const calcTotalToPay=(rows)=>{ const pr=rows.filter(r=>r.is_pending&&r.is_regular); const withUp=pr.filter(r=>r.upline); const noUp=pr.filter(r=>!r.upline); return {total_to_be_paid:pr.reduce((s,x)=>s+Number(x.amount||0),0),total_to_be_paid_count:pr.length,total_to_be_paid_with_upline:withUp.reduce((s,x)=>s+Number(x.amount||0),0),total_to_be_paid_with_upline_count:withUp.length,total_to_be_paid_no_upline:noUp.reduce((s,x)=>s+Number(x.amount||0),0),total_to_be_paid_no_upline_count:noUp.length,total_pending_regular:pr.length,total_pending_regular_amount:pr.reduce((s,x)=>s+Number(x.amount||0),0)}; };
const getAll=(filterId,opts)=>{ const o=opts||{}; const out=[]; try{ const raw=db.prepare("SELECT * FROM withdrawals ORDER BY id DESC LIMIT 1000").all(); for(const w of raw){ if(o.onlyPending && !isPending(w.status)) continue; if(o.onlyRegular && !isRegular(w)) continue; if(o.onlyAffiliate && isRegular(w)) continue; let user=null; try{ if(w.user_id) user=db.prepare("SELECT * FROM users WHERE id=?").get(Number(w.user_id)); }catch{} if(!user&&w.username){ try{ user=db.prepare("SELECT * FROM users WHERE username=? COLLATE NOCASE LIMIT 1").get(w.username); }catch{} } if(!user&&w.email){ try{ user=db.prepare("SELECT * FROM users WHERE email=? COLLATE NOCASE LIMIT 1").get(w.email); }catch{} } if(!user) continue; const chain=buildChain(user); const up=chain[0]||null; if(filterId&&!chain.some(c=>c.id===Number(filterId))) continue; out.push({withdrawal_id:w.id,amount:Number(w.amount||0),points_used:Number(w.points_used||0),status:w.status,withdrawal_type:w.withdrawal_type||w.type,code:w.code||"",bank_name:w.bank_name||"",account_name:w.account_name||"",account_number:w.account_number||"",created_at:w.created_at,user:cleanUser(user),upline:up,upline_chain:chain,upline_summary:chain.length?chain.map(c=>`L${c.level}: ${c.username}`).join(" -> "):"No upline",has_upline:chain.length>0,is_regular:isRegular(w),is_pending:isPending(w.status)}); } }catch(e){ console.log("server6 getAll",e.message); } return out; };
const groupByUpline=(rows)=>{ const map=new Map(); let noC=0,noT=0,noPendingC=0,noPendingT=0; for(const r of rows){ if(!r.upline){ noC++; noT+=Number(r.amount||0); if(r.is_pending){ noPendingC++; noPendingT+=Number(r.amount||0); } continue; } if(!map.has(r.upline.id)) map.set(r.upline.id,{upline:r.upline,ids:new Set(),downlines:[],withdrawals:[],total_withdrawals_count:0,total_withdrawn_amount:0,pending_withdrawals_count:0,pending_amount:0,pending_downlines:new Set(),pending_regular_count:0,pending_regular_amount:0}); const g=map.get(r.upline.id); g.total_withdrawals_count++; g.total_withdrawn_amount+=Number(r.amount||0); g.withdrawals.push({withdrawal_id:r.withdrawal_id,amount:r.amount,status:r.status,withdrawal_type:r.withdrawal_type,created_at:r.created_at,user:r.user,is_regular:r.is_regular,is_pending:r.is_pending}); if(!g.ids.has(r.user.id)){ g.ids.add(r.user.id); g.downlines.push(r.user); } if(r.is_pending){ g.pending_withdrawals_count++; g.pending_amount+=Number(r.amount||0); if(!g.pending_downlines.has(r.user.id)){ g.pending_downlines.add(r.user.id); } } if(r.is_pending&&r.is_regular){ g.pending_regular_count++; g.pending_regular_amount+=Number(r.amount||0); } } const uplines=Array.from(map.values()).map(g=>({upline:g.upline,downlines_who_withdrew_count:g.downlines.length,total_withdrawals_count:g.total_withdrawals_count,total_withdrawn_amount:g.total_withdrawn_amount,pending_withdrawals_count:g.pending_withdrawals_count,pending_amount:g.pending_amount,pending_regular_count:g.pending_regular_count,pending_regular_amount:g.pending_regular_amount,total_to_be_paid_for_this_upline:g.pending_regular_amount,pending_downlines_count:g.pending_downlines.size,downlines:g.downlines,withdrawals:g.withdrawals,pending_withdrawals:g.withdrawals.filter(x=>x.is_pending),pending_regular_withdrawals:g.withdrawals.filter(x=>x.is_pending&&x.is_regular)})).sort((a,b)=>b.pending_regular_amount-a.pending_amount); return {uplines,noC,noT,noPendingC,noPendingT}; };
const parseFilter=(req)=>{ const q=req.query||{}; const t=String(q.type||q.filter||"").toLowerCase(); return {onlyPending: String(q.status||"").toLowerCase()==="pending" || t.includes("pending") || q.pending==="1", onlyRegular: t.includes("regular") || t.includes("wallet") || q.regular==="1", onlyAffiliate: t.includes("affiliate")}; };
const oneUpline=(req,res)=>{ try{ const uplineId=Number(req.params?.id||0); if(!uplineId) return res.status(400).json({success:false,message:"Upline ID required"}); const uplineUser=db.prepare("SELECT * FROM users WHERE id=?").get(uplineId); if(!uplineUser) return res.status(404).json({success:false,message:"Upline user not found"}); const f=parseFilter(req); const rows=getAll(uplineId,f); const allRows=getAll(uplineId,{onlyRegular:true,onlyPending:true}); const uniq=new Map(); let total=0; for(const r of rows){ total+=Number(r.amount||0); if(!uniq.has(r.user.id)) uniq.set(r.user.id,r.user); } const tot=calcTotalToPay(allRows); return res.json({success:true,filter:f,upline:cleanUser(uplineUser),downlines_who_withdrew_count:uniq.size,total_withdrawals_count:rows.length,total_withdrawn_amount:total,pending_regular_count:allRows.length,pending_regular_amount:tot.total_to_be_paid,pending_regular_downlines_count:new Set(allRows.map(x=>x.user.id)).size,total_to_be_paid:tot.total_to_be_paid,total_to_be_paid_count:tot.total_to_be_paid_count,total_to_be_paid_for_this_upline:tot.total_to_be_paid,downlines:Array.from(uniq.values()),withdrawals:rows,pending_regular_withdrawals:allRows}); }catch(e){ return res.status(500).json({success:false,message:e.message}); } };
const byUplineHandler=(req,res,forced)=>{ try{ const f=forced||parseFilter(req); const rows=getAll(null,f); const g=groupByUpline(rows); const tot=calcTotalToPay(rows); return res.json({success:true,filter:f,total_withdrawals:rows.length,total_pending_regular:tot.total_pending_regular,total_pending_regular_amount:tot.total_pending_regular_amount,total_to_be_paid:tot.total_to_be_paid,total_to_be_paid_count:tot.total_to_be_paid_count,total_to_be_paid_with_upline:tot.total_to_be_paid_with_upline,total_to_be_paid_with_upline_count:tot.total_to_be_paid_with_upline_count,total_to_be_paid_no_upline:tot.total_to_be_paid_no_upline,total_to_be_paid_no_upline_count:tot.total_to_be_paid_no_upline_count,total_uplines_with_withdrawing_downlines:g.uplines.length,no_upline:{count_withdrawals:g.noC,total_amount:g.noT,pending_count:g.noPendingC,pending_amount:g.noPendingT},uplines:g.uplines}); }catch(e){ return res.status(500).json({success:false,message:e.message}); } };
const allHandler=(req,res,forced)=>{ try{ const f=forced||parseFilter(req); const rows=getAll(null,f); const tot=calcTotalToPay(rows); return res.json({success:true,filter:f,total_withdrawals:rows.length,total_to_be_paid:tot.total_to_be_paid,total_to_be_paid_count:tot.total_to_be_paid_count,total_to_be_paid_with_upline:tot.total_to_be_paid_with_upline,total_to_be_paid_no_upline:tot.total_to_be_paid_no_upline,total_pending_regular:tot.total_pending_regular,total_pending_regular_amount:tot.total_pending_regular_amount,withdrawals:rows}); }catch(e){ return res.status(500).json({success:false,message:e.message}); } };
try{
  if(typeof app.use==="function" && !app.__server6UplineInstalled){
    app.__server6UplineInstalled=true;
    app.use((req,res,next)=>{
      try{
        const p=String(req.path||req.url||"").split("?")[0];
        const isPendingAll=(p==="/api/withdraw-upline/pending/all"||p==="/api/withdraw-upline/regular/all"||p==="/api/admin/withdrawals/pending/all");
        const isPendingBy=(p==="/api/withdraw-upline/pending/by-upline"||p==="/api/withdraw-upline/regular/by-upline"||p==="/api/admin/withdrawals/pending/by-upline"||p==="/api/admin/withdrawals/regular/by-upline");
        const isAll=(p==="/api/withdraw-upline/all"||p==="/api/admin/withdrawals/with-upline");
        const isBy=(p==="/api/withdraw-upline/by-upline"||p==="/api/admin/withdrawals/by-upline"||p==="/api/admin/withdrawals/upline-report");
        const mOne=p.match(/^\/api\/withdraw-upline\/upline\/(\d+)$/);
        const mOne2=p.match(/^\/api\/admin\/withdrawals\/upline\/(\d+)$/);
        const mPendingOne=p.match(/^\/api\/withdraw-upline\/pending\/upline\/(\d+)$/);
        if(!isPendingAll&&!isPendingBy&&!isAll&&!isBy&&!mOne&&!mOne2&&!mPendingOne) return next();
        if(req.method!=="GET") return next();
        if(isPendingAll) return allHandler(req,res,{onlyPending:true,onlyRegular:true});
        if(isPendingBy) return byUplineHandler(req,res,{onlyPending:true,onlyRegular:true});
        if(isAll) return allHandler(req,res);
        if(isBy) return byUplineHandler(req,res);
        if(mPendingOne){ req.params={id:mPendingOne[1]}; return oneUpline(req,res); }
        return next();
      }catch(e){ return res.status(500).json({success:false,message:e.message}); }
    });
    try{ if(app._router&&app._router.stack&&app._router.stack.length>1){ const last=app._router.stack.pop(); app._router.stack.unshift(last); } }catch{}
    console.log("✅ SERVER 6 TOP INTERCEPTOR INSTALLED - REGULAR PENDING + TOTAL TO PAY");
  }
}catch(e){ console.log("Server6 interceptor fail",e.message); }
app.get("/api/server6/ping",(req,res)=>{ return res.json({success:true,message:"Server6 dey work ✅ - WITHDRAW + UPLINE - REGULAR PENDING + TOTAL TO PAY"}); });
app.get("/api/withdraw-upline/pending/all",(req,res)=>allHandler(req,res,{onlyPending:true,onlyRegular:true}));
app.get("/api/withdraw-upline/pending/by-upline",(req,res)=>byUplineHandler(req,res,{onlyPending:true,onlyRegular:true}));
app.get("/api/withdraw-upline/regular/all",(req,res)=>allHandler(req,res,{onlyPending:true,onlyRegular:true}));
app.get("/api/withdraw-upline/regular/by-upline",(req,res)=>byUplineHandler(req,res,{onlyPending:true,onlyRegular:true}));
app.get("/api/withdraw-upline/pending/upline/:id",oneUpline);
app.get("/api/admin/withdrawals/pending/all",(req,res)=>allHandler(req,res,{onlyPending:true,onlyRegular:true}));
app.get("/api/admin/withdrawals/pending/by-upline",(req,res)=>byUplineHandler(req,res,{onlyPending:true,onlyRegular:true}));
app.get("/api/admin/withdrawals/regular/by-upline",(req,res)=>byUplineHandler(req,res,{onlyPending:true,onlyRegular:true}));
app.get("/api/withdraw-upline/all",(req,res)=>allHandler(req,res));
app.get("/api/withdraw-upline/by-upline",(req,res)=>byUplineHandler(req,res));
app.get("/api/withdraw-upline/upline/:id",oneUpline);
app.get("/api/admin/withdrawals/with-upline",(req,res)=>allHandler(req,res));
app.get("/api/admin/withdrawals/by-upline",(req,res)=>byUplineHandler(req,res));
app.get("/api/admin/withdrawals/upline-report",(req,res)=>byUplineHandler(req,res));
app.get("/api/admin/withdrawals/upline/:id",oneUpline);
console.log("✅ SERVER 6 READY - WITHDRAW + UPLINE - REGULAR PENDING SEPARATE + TOTAL TO BE PAID");
}catch(e){ console.log("⚠️ Server 6 load error (no crash):",e.message); }
};
