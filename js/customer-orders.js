/* Une commande par client + OF ; les reprises et lots ne gonflent pas le classement. */
(function(root){'use strict';
 function topClients(orders,production,category,start,end){
  const groups=new Map(),norm=v=>String(v||'').trim().toUpperCase();
  const cat=p=>{const s=norm([p.category,p.categorie,p.type_produit].filter(Boolean).join(' '));return /PVC|\bCARTES?\b/.test(s)?'PVC':/\bTAGS?\b/.test(s)?'TAG':/RFID/.test(s)?'RFID':/RUBAN|TTR/.test(s)?'RUBAN':/ETQ|ETIQUET|ÉTIQUET/.test(s)?'ETQ':s;};
  function add(p,prepared){const c=cat(p),client=norm(p.client),of=norm(p.of_numero);if(c!==category||!client||client==='STOCK'||!of)return;const key=JSON.stringify([c,client,of]),date=prepared?p.order_date:p.date_commande||p.date_production;if(!date)return;const previous=groups.get(key);if(!previous||prepared&&!previous.prepared||prepared===previous.prepared&&date<previous.date)groups.set(key,{client,date,prepared});}
  (production||[]).forEach(p=>add(p,false));(orders||[]).forEach(p=>add(p,true));
  const counts=new Map();for(const p of groups.values())if(p.date>=start&&p.date<=end)counts.set(p.client,(counts.get(p.client)||0)+1);
  return [...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'fr')).slice(0,5).map(([client,count])=>({client,count}));
 }
  const normName=v=>String(v||'').trim().toUpperCase();
 const catOf=p=>{const s=normName([p.category,p.categorie,p.type_produit].filter(Boolean).join(' '));return /PVC|\bCARTES?\b/.test(s)?'PVC':/\bTAGS?\b/.test(s)?'TAG':/RFID/.test(s)?'RFID':/RUBAN|TTR/.test(s)?'RUBAN':/ETQ|ETIQUET|ÉTIQUET/.test(s)?'ETQ':s;};
 const ranking=totals=>[...totals].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'fr')).slice(0,5).map(([client,count])=>({client,count:Math.round(count*10)/10}));
 /* Classement par nombre d'unités produites (cartes PVC, étiquettes RFID). */
 function topClientsByProduced(production,category,start,end){
  const totals=new Map();
  for(const p of production||[]){const client=normName(p.client),date=String(p.date_production||'').slice(0,10),quantity=Number(p.quantite_produite);if(catOf(p)!==category||!client||client==='STOCK'||!date||date<start||date>end||!Number.isFinite(quantity)||quantity<=0)continue;totals.set(client,(totals.get(client)||0)+quantity);}
  return ranking(totals);
 }
 /* Classement par matière consommée en mètres (étiquettes, rubans), d'après les validations de production non annulées. */
 function topClientsByMaterial(events,orders,category,start,end){
  const byId=new Map((orders||[]).map(o=>[o.id,o])),totals=new Map();
  for(const ev of events||[]){if(ev.cancelled_at)continue;const o=byId.get(ev.order_id);if(!o)continue;const client=normName(o.client),date=String(ev.production_date||'').slice(0,10);if(catOf(o)!==category||!client||client==='STOCK'||!date||date<start||date>end)continue;const metres=(ev.consumptions||[]).reduce((sum,x)=>sum+(Number(x.metres)||0),0);if(metres>0)totals.set(client,(totals.get(client)||0)+metres);}
  return ranking(totals);
 }
 const api={topClients,topClientsByProduced,topClientsByMaterial};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.LTCustomerOrders=api;
})(typeof window!=='undefined'?window:globalThis);
