/* Colisage volontaire au moment de l’envoi, LogiTrak 5.3.4. */
function dispatchPlanParts(quantities,type,unitKg){
 if(!['H1','H2'].includes(type)||!quantities.length||quantities.some(n=>!Number.isSafeInteger(n)||n<1))throw Error('Indiquez des quantités entières positives par carton.');
 return quantities.map(qte=>({type,nb:1,qte,poids:Math.round((LTColis.tareOf(type)+qte*unitKg)*1000)/1000}));
}
function renderDispatchPacking(){
 let box=document.getElementById('dispatchPackingEditor');if(!box){box=document.createElement('details');box.id='dispatchPackingEditor';box.className='panel-soft p-3';box.innerHTML='<summary class="font-bold cursor-pointer">Ajuster les cartons de l’envoi</summary><div data-plans class="space-y-3 mt-3"></div>';document.getElementById('apCartonSummary').after(box);}
 const groups=new Map();
 for(const row of $$('#itemsBody tr')){const d=getDetail(row);if(!row.dataset.prod||d?.mixte||d?.ap_production_id)continue;const field=n=>row.querySelector('[data-field="'+n+'"]').value;const key=JSON.stringify([field('reference'),field('destinataire'),field('unite')]);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row);}
 const signature=JSON.stringify([...groups].map(([key,rows])=>[key,rows.map(row=>[row.dataset.prod,row.querySelector('[data-field="quantite"]').value])]));
 const currentRows=[...groups.values()].flat();
 if(box.dataset.signature===signature&&box._currentRows?.length===currentRows.length&&currentRows.every((row,index)=>row===box._currentRows[index]))return;
 box._currentRows=currentRows;box.dataset.signature=signature;box.querySelector('[data-plans]').replaceChildren();box.hidden=!groups.size;
 for(const [key,rows]of groups){const qty=rows.reduce((n,row)=>n+parseQty(row.querySelector('[data-field="quantite"]').value),0),first=rows[0],detail=getDetail(first)||{},spec=JSON.parse(key);const card=document.createElement('div');card.className='panel p-3 space-y-2';const label=document.createElement('b');label.textContent=spec[0]+' · '+spec[1]+' · '+qty+' '+spec[2];
 const type=document.createElement('select');type.className='inp';type.innerHTML='<option>H1</option><option>H2</option>';type.value=detail.type_carton||'H2';
 const quantities=document.createElement('input');quantities.className='inp';quantities.placeholder='Contenu de chaque carton, ex. 18, 16, 16';quantities.setAttribute('aria-label','Quantités par carton');if(detail.dispatch_plan)quantities.value=detail.parts.flatMap(part=>Array(part.nb).fill(part.qte)).join(', ');
 const weight=document.createElement('input');weight.type='number';weight.step='0.001';weight.min='0';weight.className='inp';weight.value=detail.poids_bobine||LTColis.unitWeight(detail)||0;weight.setAttribute('aria-label','Poids par unité en kg');const note=document.createElement('p');note.className='text-xs';note.textContent='Choisissez le carton et son contenu réel. Exemple : 50 bobines → 18, 16, 16. Le poids unitaire est exprimé en kg.';
 const apply=document.createElement('button');apply.type='button';apply.className='btn btn-primary';apply.textContent='Appliquer ce colisage';apply.onclick=async()=>{try{const values=quantities.value.split(/[,;]+/).map(n=>Number(n.trim()));if(values.reduce((n,q)=>n+q,0)!==qty)throw Error('Le total des cartons doit être égal à '+qty+'.');const kg=Number(weight.value);if(!Number.isFinite(kg)||kg<0)throw Error('Poids unitaire invalide.');const parts=dispatchPlanParts(values,type.value,kg);if(parts.some(p=>p.poids>15)&&!await confirmDialog('Un carton dépasse 15 kg. Vérifiez son contenu et son poids. Confirmer ce colisage ?'))return;
 rows.forEach((row,i)=>{const d=getDetail(row)||{};Object.assign(d,{dispatch_plan:key,parts:i?[]:parts,manual:false,type_carton:type.value,poids_bobine:kg});setDetail(row,d);row.querySelector('[data-field="cartons"]').value=i?0:parts.length;});updateModalTotals();note.textContent='Colisage appliqué : '+parts.length+' carton(s), poids total '+parts.reduce((n,p)=>n+p.poids,0).toFixed(3)+' kg.';}catch(error){note.textContent=error.message;}};
 card.append(label,type,quantities,weight,note,apply);box.querySelector('[data-plans]').append(card);
 }
}
function validateDispatchPlans(items){const groups=new Map();for(const item of items){const d=item.colisage_detail;if(!d?.dispatch_plan)continue;if(!groups.has(d.dispatch_plan))groups.set(d.dispatch_plan,{qty:0,planned:0});const group=groups.get(d.dispatch_plan);group.qty+=Number(item.quantite);group.planned+=(d.parts||[]).reduce((n,p)=>n+p.nb*p.qte,0);}for(const group of groups.values())if(group.qty!==group.planned)return 'La quantité a changé : ajustez de nouveau les cartons de cet envoi.';return null;}

async function importAPStockBox(id){
 if(!requireOperator())return;
 try{const {error}=await state.supabase.rpc('lt_expire_stock_boxes');if(error)throw error;const {data:box,error:readError}=await state.supabase.from('lt_ap_stock_boxes').select('*').eq('id',id).maybeSingle();if(readError)throw readError;if(!box||box.expedition_id&&box.expedition_id!==$('#expId').value)throw Error('Carton indisponible ou défait après 8 heures.');if($$('#itemsBody tr').some(row=>getDetail(row)?.ap_stock_box_id===id))throw Error('Ce carton est déjà dans cet envoi.');
 for(const row of $$('#itemsBody tr'))if(!row.querySelector('[data-field="reference"]').value&&!row.querySelector('[data-field="designation"]').value)row.remove();
 for(const part of box.contenu){const spec=apProductSpec(part.type);addItemRow({reference:spec.reference,categorie:'ALGERIE POSTE',designation:spec.label+' · '+part.ap_numero+' · De '+part.first+' à '+part.last,destinataire:box.client,unite:'ID',quantite:String(part.quantity),cartons:0,colisage_detail:{ap_stock_box_id:box.id,ap_production_id:part.run_id,ap_trace:part,mixte:true,carton_mixte:box.type_carton,qte:part.quantity,poids_bobine:part.packet_kg/1000}});}
 updateModalTotals();toast('Carton mixte AP ajouté : un seul carton, toutes les plages conservées.','success');
 }catch(error){toast(error.message,'error');}
}
async function openAPStockBoxPicker(){
 try{const {error}=await state.supabase.rpc('lt_expire_stock_boxes');if(error)throw error;const {data,error:readError}=await state.supabase.from('lt_ap_stock_boxes').select('*').is('expedition_id',null).order('created_at');if(readError)throw readError;const box=document.getElementById('apOrderPicker');box.hidden=false;box.replaceChildren();const link=document.createElement('a');link.href='cartons-ap.html';link.className='btn btn-secondary';link.textContent='Composer un nouveau carton AP';box.append(link);if(!data.length){const p=document.createElement('p');p.textContent='Aucun carton AP composé en stock.';box.append(p);}for(const entry of data){const button=document.createElement('button');button.type='button';button.className='btn btn-primary';button.textContent=entry.client+' · '+entry.type_carton+' · '+Number(entry.gross_kg).toFixed(3)+' kg';button.onclick=async()=>{await importAPStockBox(entry.id);box.hidden=true;};box.append(button);}}
 catch(error){toast(error.message,'error');}
}
