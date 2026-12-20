"use strict";
// SERVER 6 - WITHDRAW + UPLINE TRACKER ONLY - NO OTHER FUNCTION
// Endpoints:
// GET /api/withdraw-upline/all
// GET /api/withdraw-upline/by-upline
// GET /api/withdraw-upline/upline/:id
// GET /api/admin/withdrawals/with-upline
// GET /api/admin/withdrawals/by-upline
// GET /api/admin/withdrawals/upline-report
// GET /api/admin/withdrawals/upline/:id
// GET /api/server6/ping
module.exports=(app,db,requireUser,requireAdmin)=>{
try{
console.log("🔧 SERVER 6 - FORCED LOADING - WITHDRAW + UPLINE ONLY");
if(!app||typeof app.get!=="function"){console.log("⚠️ Server6 skip - no app");return;}
const cleanUser=(u)=>{ if(!u) return null; return {id:u.id,username:u.username,email:u.email,full_name:u.full_name,phone:u.phone||u.phone_number||null,package:u.package||u.plan||null,account_status:u.account_status||u.status||null}; };
const findUpline=(u)=>{ if(!u) return null; try{ const cols=db.prepare("PRAGMA table_info(users)").all().map(c=>c.name); const list=["referrer_id","referred_by","referrer","upline_id","invited_by","sponsor_id","referral_id","parent_id","invite_by","referred_by_code","referral_code_used"]; for(const col of list){ if(!cols.includes(col)) continue; const raw=u[col]; if(!raw) continue; const s=String(raw).trim(); if(!s) continue; let r=null; if(/^\d+$/.test(s)) r=db.prepare("SELECT * FROM users WHERE id=?").get(Number(s)); if(!r){ try{ r=db.prepare("SELECT * FROM users WHERE referral_code=? OR username=? OR email=? LIMIT 1").get(s,s,s); }catch{} } if(!r){ try{ r=db.prepare("SELECT * FROM users WHERE username=? OR email=? LIMIT 1").get(s,s); }catch{} } if(!r){ try{ const cr=db.prepare("SELECT * FROM referral_codes WHERE code=? LIMIT 1").get(s); if(cr&&cr.user_id) r=db.prepare("SELECT * FROM users WHERE id=?").get(cr.user_id); }catch{} } if(r&&r.id!==u.id) return r; } }catch{} return null; };
const buildChain=(start)=>{ const chain=[]; const seen=new Set([start.id]); let cur=start; for(let lv=1;lv<=5;lv++){ const ref=findUpline(cur); if(!ref) break; if(seen.has(ref.id)){ chain.push({level:lv,...cleanUser(ref),warning:"CIRCULAR"}); break; } seen.add(ref.id); chain.push({level:lv,...cleanUser(ref)}); cur=ref; } return chain; };
const getAll=(filterId)=>{ const out=[]; try{ const raw=db.prepare("SELECT * FROM withdrawals ORDER BY id DESC LIMIT 500").all(); for(const w of raw){ let user=null; try{ if(w.user_id) user=db.prepare("SELECT * FROM users WHERE id=?").get(Number(w.user_id)); }catch{} if(!user&&w.username){ try{ user=db.prepare("SELECT * FROM users WHERE username=? COLLATE NOCASE LIMIT 1").get(w.username); }catch{} } if(!user&&w.email){ try{ user=db.prepare("SELECT * FROM users WHERE email=? COLLATE NOCASE LIMIT 1").get(w.email); }catch{} } if(!user) continue; const chain=buildChain(user); const up=chain[0]||null; if(filterId&&!chain.some(c=>c.id===Number(filterId))) continue; out.push({withdrawal_id:w.id,amount:Number(w.amount||0),points_used:Number(w.points_used||0),status:w.status,withdrawal_type:w.withdrawal_type||w.type,code:w.code||"",bank_name:w.bank_name||"",account_name:w.account_name||"",account_number:w.account_number||"",created_at:w.created_at,user:cleanUser(user),upline:up,upline_chain:chain,upline_summary:chain.length?chain.map(c=>`L${c.level}: ${c.username}`).join(" -> "):"No upline",has_upline:chain.length>0}); } }catch(e){ console.log("server6 getAll",e.message); } return out; };
const groupByUpline=(rows)=>{ const map=new Map(); let noC=0,noT=0; for(const r of rows){ if(!r.upline){ noC++; noT+=Number(r.amount||0); continue; } if(!map.has(r.upline.id)) map.set(r.upline.id,{upline:r.upline,ids:new Set(),downlines:[],withdrawals:[],total_withdrawals_count:0,total_withdrawn_amount:0}); const g=map.get(r.upline.id); g.total_withdrawals_count++; g.total_withdrawn_amount+=Number(r.amount||0); g.withdrawals.push({withdrawal_id:r.withdrawal_id,amount:r.amount,status:r.status,withdrawal_type:r.withdrawal_type,created_at:r.created_at,user:r.user}); if(!g.ids.has(r.user.id)){ g.ids.add(r.user.id); g.downlines.push(r.user); } } const uplines=Array.from(map.values()).map(g=>({upline:g.upline,downlines_who_withdrew_count:g.downlines.length,total_withdrawals_count:g.total_withdrawals_count,total_withdrawn_amount:g.total_withdrawn_amount,downlines:g.downlines,withdrawals:g.withdrawals})).sort((a,b)=>b.downlines_who_withdrew_count-a.downlines_who_withdrew_count); return {uplines,noC,noT}; };
const oneUpline=(req,res)=>{ try{ const uplineId=Number(req.params?.id||0); if(!uplineId) return res.status(400).json({success:false,message:"Upline ID required"}); const uplineUser=db.prepare("SELECT * FROM users WHERE id=?").get(uplineId); if(!uplineUser) return res.status(404).json({success:false,message:"Upline user not found"}); const rows=getAll(uplineId); const uniq=new Map(); let total=0; for(const r of rows){ total+=Number(r.amount||0); if(!uniq.has(r.user.id)) uniq.set(r.user.id,r.user); } return res.json({success:true,upline:cleanUser(uplineUser),downlines_who_withdrew_count:uniq.size,total_withdrawals_count:rows.length,total_withdrawn_amount:total,downlines:Array.from(uniq.values()),withdrawals:rows}); }catch(e){ return res.status(500).json({success:false,message:e.message}); } };
// ===== TOP INTERCEPTOR - MUST BEAT 404 =====
try{
  if(typeof app.use==="function" && !app.__server6UplineInstalled){
    app.__server6UplineInstalled=true;
    app.use((req,res,next)=>{
      try{
        const p=String(req.path||req.url||"").split("?")[0];
        const isAll=(p==="/api/withdraw-upline/all"||p==="/api/admin/withdrawals/with-upline");
        const isBy=(p==="/api/withdraw-upline/by-upline"||p==="/api/admin/withdrawals/by-upline"||p==="/api/admin/withdrawals/upline-report");
        const mOne=p.match(/^\/api\/withdraw-upline\/upline\/(\d+)$/);
        const mOne2=p.match(/^\/api\/admin\/withdrawals\/upline\/(\d+)$/);
        if(!isAll&&!isBy&&!mOne&&!mOne2) return next();
        if(req.method!=="GET") return next();
        if(isAll){ const rows=getAll(); return res.json({success:true,total_withdrawals:rows.length,withdrawals:rows}); }
        if(isBy){ const rows=getAll(); const g=groupByUpline(rows); return res.json({success:true,total_withdrawals:rows.length,total_uplines_with_withdrawing_downlines:g.uplines.length,no_upline:{count_withdrawals:g.noC,total_amount:g.noT},uplines:g.uplines}); }
        const uid=Number((mOne&&mOne[1])||(mOne2&&mOne2[1])||0);
        if(!uid) return res.status(400).json({success:false,message:"Upline ID required"});
        const upUser=db.prepare("SELECT * FROM users WHERE id=?").get(uid);
        if(!upUser) return res.status(404).json({success:false,message:"Upline user not found"});
        const rows=getAll(uid); const uniq=new Map(); let total=0;
        for(const r of rows){ total+=Number(r.amount||0); if(!uniq.has(r.user.id)) uniq.set(r.user.id,r.user); }
        return res.json({success:true,upline:cleanUser(upUser),downlines_who_withdrew_count:uniq.size,total_withdrawals_count:rows.length,total_withdrawn_amount:total,downlines:Array.from(uniq.values()),withdrawals:rows});
      }catch(e){ return res.status(500).json({success:false,message:e.message}); }
    });
    try{ if(app._router&&app._router.stack&&app._router.stack.length>1){ const last=app._router.stack.pop(); app._router.stack.unshift(last); } }catch{}
    console.log("✅ SERVER 6 TOP INTERCEPTOR INSTALLED");
  }
}catch(e){ console.log("Server6 interceptor fail",e.message); }
// ===== NORMAL ROUTES - BACKUP =====
app.get("/api/server6/ping",(req,res)=>{ return res.json({success:true,message:"Server6 dey work ✅ - WITHDRAW + UPLINE"}); });
app.get("/api/withdraw-upline/all",(req,res)=>{ try{ const rows=getAll(); return res.json({success:true,total_withdrawals:rows.length,withdrawals:rows}); }catch(e){ return res.status(500).json({success:false,message:e.message}); } });
app.get("/api/withdraw-upline/by-upline",(req,res)=>{ try{ const rows=getAll(); const g=groupByUpline(rows); return res.json({success:true,total_withdrawals:rows.length,total_uplines_with_withdrawing_downlines:g.uplines.length,no_upline:{count_withdrawals:g.noC,total_amount:g.noT},uplines:g.uplines}); }catch(e){ return res.status(500).json({success:false,message:e.message}); } });
app.get("/api/withdraw-upline/upline/:id",oneUpline);
app.get("/api/admin/withdrawals/with-upline",(req,res)=>{ try{ const rows=getAll(); return res.json({success:true,total_withdrawals:rows.length,withdrawals:rows}); }catch(e){ return res.status(500).json({success:false,message:e.message}); } });
app.get("/api/admin/withdrawals/by-upline",(req,res)=>{ try{ const rows=getAll(); const g=groupByUpline(rows); return res.json({success:true,total_withdrawals:rows.length,total_uplines_with_withdrawing_downlines:g.uplines.length,no_upline:{count_withdrawals:g.noC,total_amount:g.noT},uplines:g.uplines}); }catch(e){ return res.status(500).json({success:false,message:e.message}); } });
app.get("/api/admin/withdrawals/upline-report",(req,res)=>{ try{ const rows=getAll(); const g=groupByUpline(rows); return res.json({success:true,total_withdrawals:rows.length,uplines:g.uplines}); }catch(e){ return res.status(500).json({success:false,message:e.message}); } });
app.get("/api/admin/withdrawals/upline/:id",oneUpline);
console.log("✅ SERVER 6 READY - WITHDRAW + UPLINE ONLY");
}catch(e){ console.log("⚠️ Server 6 load error (no crash):",e.message); }
};
