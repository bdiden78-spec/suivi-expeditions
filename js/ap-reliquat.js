/* LogiTrak 0.7.2.1 — reliquat Algérie Poste calculé PAR COMMANDE sur les DERNIERS paquets produits. */
(function(){
 const digits=v=>Number(String(v??'').replace(/[^0-9]/g,''))||0;
 const num8=v=>{const d=String(v??'').replace(/\s/g,'');return /^\d{8}$/.test(d)?Number(d):null;};
 const fmt8=n=>String(n).padStart(8,'0').replace(/^(\d{2})(\d{3})(\d{3})$/,'$1 $2 $3');
 function consumption(run,lines,boxes){
  const used=(lines||[]).filter(l=>l.ap_production_id===run.id).reduce((n,l)=>n+digits(l.quantite),0);
  const boxed=(boxes||[]).filter(b=>!b.expedition_id).flatMap(b=>b.contenu||[]).filter(p=>p.run_id===run.id).reduce((n,p)=>n+Number(p.quantity||0),0);
  return used+boxed;
 }
 /* runs : paquets TERMINE d'UNE commande ; cap : ID par carton plein ; retourne le reliquat et la liste exacte des paquets. */
 function orderReliquat({runs,lines,boxes,cap}){
  const list=(runs||[]).filter(r=>r.statut==='TERMINE').map(r=>{const reserved=consumption(r,lines,boxes);return{run:r,reserved,avail:Number(r.quantite_imprimee)-reserved};}).filter(x=>x.avail>0);
  list.sort((a,b)=>(num8(a.run.numero_debut)??digits(a.run.numero_debut))-(num8(b.run.numero_debut)??digits(b.run.numero_debut))||String(a.run.created_at||'').localeCompare(String(b.run.created_at||'')));
  const total=list.reduce((n,x)=>n+x.avail,0),full=cap>0?Math.floor(total/cap):0,rem=cap>0?total%cap:0,parts=[];
  let left=rem;
  for(let i=list.length-1;i>=0&&left>0;i--){
   const x=list[i],take=Math.min(x.avail,left),start=num8(x.run.numero_debut);
   const first=start!==null?start+x.reserved:null,last=first!==null?first+take-1:null;
   parts.push({run:x.run,quantity:take,first:first!==null?fmt8(first):x.run.numero_debut,last:last!==null?fmt8(last):x.run.numero_fin});
   left-=take;
  }
  parts.reverse();
  return{total,full,rem,cap,parts};
 }
 const api={orderReliquat,fmt8,num8,digits};
 if(typeof module!=='undefined')module.exports=api;else window.APReliquat=api;
})();
