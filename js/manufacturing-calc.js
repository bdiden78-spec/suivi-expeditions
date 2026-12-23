/* LogiTrak — calcul pur, longueurs en micromètres pour éviter les égalités flottantes. */
(function(root){
 'use strict';
 const positive=(v,name)=>{v=Number(v);if(!Number.isFinite(v)||v<=0)throw Error(name+' doit être positif.');return v;};
 function manualLanes(c,w,width){const count=integer(c.lanes,'Bobines filles par drop');if(count*um(width)+um(20)>um(w))throw Error('Laize insuffisante pour ce nombre de bobines par drop.');return count;}
 const integer=(v,name)=>{v=positive(v,name);if(!Number.isSafeInteger(v))throw Error(name+' doit être entier.');return v;};
 const um=v=>Math.round(Number(v)*1000000);
 function labelWebWidth(c,width,lanes){if(c.row_gap===undefined||c.row_gap===null)return (width+Number(c.edge||0))*lanes;const gap=Number(c.row_gap),side=Number(c.side_margin??2);if(!Number.isFinite(gap)||gap<0||!Number.isFinite(side)||side<0)throw Error('Marges et gap entre rangées invalides.');return width*lanes+Math.max(0,lanes-1)*gap+2*side;}
 function calculate(c,sources){
  const target=integer(c.target,'Quantité commandée');
  if(target>1000000)throw Error('Limite de préparation : 1 000 000 unités.');
  if(!['ETQ','RUBAN'].includes(c.category))throw Error('Catégorie de calcul invalide.');
  const length=c.category==='ETQ'?(positive(c.height,'Hauteur')+Number(c.gap||0))*integer(c.labels,'Étiquettes par bobine')/1000:positive(c.length,'Longueur');
  if(Number(c.gap||0)<0)throw Error('Le gap ne peut pas être négatif.');
  const width=positive(c.width,'Largeur'),finishedWidth=width+(c.category==='ETQ'?Number(c.edge||0):0);
  if(finishedWidth<width)throw Error('La marge de la bobine ne peut pas être négative.');
  const n=c.category==='ETQ'?integer(c.lanes,'Rangées'):null,L=um(length);
  if(!L)throw Error('Longueur trop petite.');
  if(!sources.length)throw Error('Sélectionnez les bobines mères.');
  const ids=new Set(),lots=new Set();
  const material=sources.map((s,i)=>{
   if(!s.id||ids.has(s.id))throw Error('Une bobine mère ne peut apparaître deux fois.');ids.add(s.id);
   const lot=String(s.lot||'').trim().toUpperCase();if(!lot||lots.has(lot))throw Error('Chaque bobine mère doit avoir un lot de production distinct.');lots.add(lot);
   const available=positive(s.available,'Métrage disponible'),w=positive(s.width,'Laize mère');
   const lanes=c.category==='ETQ'?n:manualLanes(c,w,width);
   if(lanes<1||c.category==='ETQ'&&um(labelWebWidth(c,width,n))>um(w))throw Error('Laize insuffisante sur '+(s.number||s.id));
   return {...s,lot,available,width:w,lanes,order:i,consumed:0,quantity:0};
  });
  const runs=[];let produced=0;
  if(c.category==='RUBAN'){
   for(const s of material){
    const capacity=Math.max(0,Math.floor((um(s.available)-um(100))/L));
    const drops=Math.min(capacity,Math.ceil((target-produced)/s.lanes));
    if(drops<=0)continue;
    s.consumed=drops*L/1000000;s.quantity=Math.min(target-produced,drops*s.lanes);
    runs.push({lot:s.lot,quantity:s.quantity,from:produced+1,to:produced+s.quantity,drops,sources:[{id:s.id,metres:s.consumed}]});produced+=s.quantity;
    if(produced>=target)break;
   }
  }else{
   const drops=Math.ceil(target/n);let index=0,left=um(material[0].available);
   for(let d=0;d<drops;d++){
    let needed=L,parts=[];
    while(needed>0){
     while(left===0&&index<material.length-1){index++;left=um(material[index].available);}
     if(left===0)throw Error('Matière insuffisante pour terminer la commande.');
     const take=Math.min(left,needed),s=material[index];parts.push({id:s.id,amount:take,index});s.consumed+=take/1000000;left-=take;needed-=take;
    }
    // >= : en cas d'égalité, le dernier segment, donc le nouveau lot, gagne.
    const winner=parts.reduce((a,b)=>b.amount>=a.amount?b:a),s=material[winner.index];
    const units=Math.min(n,target-produced);s.quantity+=units;
    runs.push({lot:s.lot,quantity:units,from:produced+1,to:produced+units,drops:1,sources:parts.map(p=>({id:p.id,metres:p.amount/1000000}))});produced+=units;
   }
  }
  if(produced<target)throw Error('Matière insuffisante : '+produced+' unités possibles pour '+target+' demandées.');
  material.forEach(s=>{s.consumed=Math.round(s.consumed*1000000)/1000000;s.remaining=Math.round((s.available-s.consumed)*1000000)/1000000;});
  return {target,produced,surplus:produced-target,length,finishedWidth,material,runs,lots:material.filter(s=>s.quantity).map(s=>({lot:s.lot,quantity:s.quantity,mother_id:s.id})),totalMetres:material.reduce((t,s)=>t+s.consumed,0)};
 }
 function cartons(lots,capacity,mixed=false){
  capacity=integer(capacity,'Capacité du carton');const boxes=[];let box=null;
  for(const l of lots){let left=l.quantity;while(left>0){if(!box||box.quantity===capacity||!mixed&&box.parts[0].lot!==l.lot){box={number:boxes.length+1,quantity:0,parts:[]};boxes.push(box);}const q=Math.min(left,capacity-box.quantity);box.parts.push({lot:l.lot,quantity:q});box.quantity+=q;left-=q;}}
  return boxes;
 }
 function cartonRanges(boxes){
  const groups=[];
  for(const box of boxes){const previous=groups.at(-1),mixed=box.parts.length>1,signature=JSON.stringify(box.parts);
   if(!mixed&&previous&&!previous.mixed&&previous.signature===signature&&previous.to+1===box.number){previous.to=box.number;previous.count++;}
   else groups.push({from:box.number,to:box.number,count:1,parts:box.parts.map(p=>({...p})),quantity:box.quantity,mixed,signature});
  }
  return groups;
 }
 function cartonTable(boxes,options={}){
  const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),pad=n=>String(n).padStart(2,'0');
  const weight=Number(options.unitWeight||0),hasWeight=Number.isFinite(weight)&&weight>0,hasTare=hasWeight&&options.tare!==null&&options.tare!==undefined&&Number.isFinite(Number(options.tare));
  const kg=n=>(Math.round(n*1000)/1000).toLocaleString('fr-FR',{minimumFractionDigits:3,maximumFractionDigits:3})+' kg';
  return '<table class="w-full text-xs carton-range-table" style="width:100%;border-collapse:collapse;min-width:620px"><thead><tr style="background:#eef3fa">'+['Plage de cartons','Nb cartons','Type','Affectation par carton',...(hasWeight?['Poids net / carton']:[]),...(hasTare?['Poids brut / carton']:[])].map(t=>'<th style="padding:12px;text-align:left;border-bottom:1px solid #c4d3e3">'+t+'</th>').join('')+'</tr></thead><tbody>'+cartonRanges(boxes).map(g=>'<tr'+(g.mixed?' class="mixed-carton-range" style="background:#fff4c4"':'')+'><td style="padding:12px;border-bottom:1px solid #c4d3e3"><strong>'+(g.count>1?'Cartons '+pad(g.from)+' à '+pad(g.to):'Carton '+pad(g.from))+'</strong></td><td style="padding:12px;border-bottom:1px solid #c4d3e3">'+g.count+' carton(s)</td><td style="padding:12px;border-bottom:1px solid #c4d3e3"><span style="display:inline-block;padding:5px 9px;border-radius:999px;white-space:nowrap;background:'+(g.mixed?'#f59e0b;color:#fff':'#dcfce7;color:#166534')+'">'+(g.mixed?'MIXTE (Transition)':'Lot unique')+'</span></td><td style="padding:12px;border-bottom:1px solid #c4d3e3">'+g.parts.map(p=>'<strong>'+p.quantity+' bobine'+(p.quantity>1?'s':'')+'</strong> — '+escape(p.lot)).join(' &nbsp; + &nbsp; ')+'</td>'+(hasWeight?'<td style="padding:12px;border-bottom:1px solid #c4d3e3;white-space:nowrap">'+kg(g.quantity*weight)+'</td>':'')+(hasTare?'<td style="padding:12px;border-bottom:1px solid #c4d3e3;white-space:nowrap">'+kg(g.quantity*weight+Number(options.tare))+'</td>':'')+'</tr>').join('')+'</tbody></table>';
 }
 function assess(c,sources){
  const target=integer(c.target,'Quantité à produire'),width=positive(c.width,'Largeur');
  const length=c.category==='ETQ'?(positive(c.height,'Hauteur')+Number(c.gap||0))*integer(c.labels,'Étiquettes par bobine')/1000:positive(c.length,'Longueur');
  const lanes=c.category==='ETQ'?integer(c.lanes,'Rangées'):null,required=c.category==='ETQ'?Math.ceil(target/lanes)*um(length):null;
  let available=0,capacity=0;
  const normalized=sources.map((s,i)=>{const metres=positive(s.available,'Longueur mère'),w=positive(s.width,'Laize mère');if(c.category==='ETQ'&&labelWebWidth(c,width,lanes)>w)throw Error('Laize insuffisante sur '+(s.number||'la bobine mère'));const perDrop=c.category==='ETQ'?lanes:manualLanes(c,w,width);if(perDrop<1)throw Error('Laize insuffisante sur la bobine mère');available+=um(metres);capacity+=Math.max(0,Math.floor((um(metres)-(c.category==='RUBAN'?um(100):0))/um(length)))*perDrop;return {...s,lot:'ASSESS-'+i};});
  const enough=c.category==='ETQ'?available>=required:capacity>=target;
  if(!enough)return {enough:false,requiredMetres:required===null?null:required/1e6,availableMetres:available/1e6,missingMetres:required===null?null:(required-available)/1e6,missingUnits:c.category==='RUBAN'?target-capacity:null,usedIds:normalized.map(s=>s.id),unusedIds:[]};
  const plan=calculate(c,normalized),used=plan.material.filter(s=>s.consumed>0),unused=plan.material.filter(s=>s.consumed===0);
  return {enough:true,requiredMetres:plan.totalMetres,availableMetres:available/1e6,missingMetres:0,missingUnits:0,usedIds:used.map(s=>s.id),unusedIds:unused.map(s=>s.id),remainingMetres:used.reduce((n,s)=>n+s.remaining,0)};
 }
 function labelYield(plate,materialWidth){
  if(!plate)return null;const width=Number(plate.largeur_etiquette),height=Number(plate.hauteur_etiquette),lanes=Number(plate.nb_poses_front),web=Number(materialWidth),gap=plate.entre_pose_avance;
  if(!(width>0&&height>0&&Number.isSafeInteger(lanes)&&lanes>0&&web>0&&gap!==null&&gap!==undefined&&gap!==''&&Number.isFinite(Number(gap))&&Number(gap)>=0))return null;
  const raw=plate.entre_pose_frontale,across=raw!==null&&raw!==undefined&&raw!==''?Number(raw):(/DEST/i.test(plate.matiere_cible||'')?6:4);
  if(!Number.isFinite(across)||across<0)return null;
  const minimumWidth=lanes*width+(lanes-1)*across+4,precise=lanes*1000000/(web*(height+Number(gap)));
  return {valid:minimumWidth<=web+1e-9,minimumWidth,rowGap:across,sideMargin:2,precise,perM2:Math.floor(precise),surfacePerThousand:1000/precise};
 }

 const pvcLabels={OVERLAY:'Overlay',SHEET:'Sheet',CORE:'Core',ADHESIVE:'Adhésif'};
 function pvcKinds(composition){return composition==='ADHESIVE'?['OVERLAY','CORE','ADHESIVE']:composition==='FOUR'?['OVERLAY','CORE','CORE','OVERLAY']:['OVERLAY','SHEET','CORE','SHEET','OVERLAY'];}
 function pvcDefaults(composition='FIVE',rfid=false){const coreIndex=composition==='FIVE'?2:1;return {composition,rfid,printed:false,layers:pvcKinds(composition).map((kind,i)=>({kind,thickness:kind==='OVERLAY'?(rfid?.05:.08):kind==='SHEET'?.15:kind==='ADHESIVE'?.08:rfid&&i===coreIndex?.36:.30,rfid:kind==='CORE'&&rfid&&i===coreIndex,material:'',number:'',supplier_lot:''}))};}
 function pvcError(pvc,complete=false){if(!pvc||!['FIVE','FOUR','ADHESIVE'].includes(pvc.composition))return 'Choisissez la composition PVC.';const kinds=pvcKinds(pvc.composition);if(!Array.isArray(pvc.layers)||pvc.layers.length!==kinds.length||pvc.layers.some((l,i)=>l.kind!==kinds[i]))return 'Composition PVC invalide.';const has=pvc.layers.some(l=>l.kind==='CORE'&&l.rfid);if(Boolean(pvc.rfid)!==has)return 'Précisez le core RFID utilisé.';for(const l of pvc.layers){if((l.kind==='OVERLAY'&&![.05,.08].includes(Number(l.thickness)))||(l.kind==='SHEET'&&Number(l.thickness)!==.15)||(l.kind==='ADHESIVE'&&Number(l.thickness)!==.08)||(l.kind==='CORE'&&Number(l.thickness)!==(l.rfid?.36:.30))||(has&&l.kind==='OVERLAY'&&Number(l.thickness)!==.05))return 'Épaisseur incompatible avec la composition PVC.';if(complete&&!l.material?.trim())return 'Complétez la désignation de chaque couche PVC.';}return '';}
 const pvcEsc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function pvcTable(pvc,trace=false){if(!pvc?.layers)return '';return '<table class="pvc-layer-table"><thead><tr><th>Couche</th><th>Épaisseur</th><th>Matière</th>'+(trace?'<th>N° matière</th><th>Lot fournisseur</th>':'')+'</tr></thead><tbody>'+pvc.layers.map((l,i)=>'<tr><td>'+Number(i+1)+'. '+pvcLabels[l.kind]+(l.rfid?' RFID':'')+'</td><td>'+Number(l.thickness).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+' mm</td><td>'+pvcEsc(l.material||'—')+'</td>'+(trace?'<td>'+pvcEsc(l.number||'—')+'</td><td>'+pvcEsc(l.supplier_lot||'—')+'</td>':'')+'</tr>').join('')+'</tbody></table>';}
 function pvcEditor(host,{trace=false,onChange=()=>{}}={}){
  let value=pvcDefaults(),locked=false,adhesive=false;const read=()=>{host.querySelectorAll('[data-layer]').forEach(el=>{const l=value.layers[Number(el.dataset.layer)],key=el.dataset.key;if(key==='thickness'){l.thickness=Number(el.value);if(l.kind==='CORE')l.rfid=l.thickness===.36;}else l[key]=el.value.trim().toUpperCase();});return structuredClone(value);};
  function render(){host.innerHTML='<label class="lbl">Composition<select data-pvc-composition class="inp"'+(locked?' disabled':'')+'>'+(adhesive?'<option value="ADHESIVE">Overlay – Core – Adhésif</option>':'<option value="FIVE">Overlay – Sheet – Core – Sheet – Overlay</option><option value="FOUR">Overlay – Core – Core – Overlay</option>')+'</select></label><div style="overflow:auto"><table class="pvc-layer-table"><thead><tr><th>Couche</th><th>Épaisseur</th><th>Désignation matière</th>'+(trace?'<th>N° matière</th><th>Lot fournisseur</th>':'')+'</tr></thead><tbody>'+value.layers.map((l,i)=>{const options=l.kind==='OVERLAY'?(value.rfid?[.05]:[.05,.08]):l.kind==='SHEET'?[.15]:l.kind==='ADHESIVE'?[.08]:(value.rfid?[.30,.36]:[.30]);const field=(key)=>'<input class="inp" aria-label="'+pvcLabels[l.kind]+' '+(i+1)+' '+key+'" data-layer="'+i+'" data-key="'+key+'" maxlength="150" value="'+pvcEsc(l[key])+'"'+'>';return '<tr><td>'+Number(i+1)+'. '+pvcLabels[l.kind]+'</td><td><select class="inp" data-layer="'+i+'" data-key="thickness"'+(locked?' disabled':'')+'>'+options.map(n=>'<option value="'+n+'"'+(n===Number(l.thickness)?' selected':'')+'>'+n.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+' mm'+(l.kind==='CORE'&&n===.36?' RFID':'')+'</option>').join('')+'</select></td><td>'+field('material')+'</td>'+(trace?'<td>'+field('number')+'</td><td>'+field('supplier_lot')+'</td>':'')+'</tr>';}).join('')+'</tbody></table></div>';host.querySelector('[data-pvc-composition]').value=value.composition;}
  host.addEventListener('input',e=>{if(e.target.matches('input[data-layer]')){e.target.value=e.target.value.toUpperCase();read();onChange();}});host.addEventListener('change',e=>{read();if(e.target.matches('[data-pvc-composition]')){const old=value;value=pvcDefaults(e.target.value,old.rfid);value.printed=old.printed;}if(e.target.matches('select[data-layer]')||e.target.matches('[data-pvc-composition]'))render();onChange();});render();
  return {get:read,reference(ref){const next=/-AC$/i.test(String(ref||'').trim());if(next!==adhesive||(next&&value.composition!=='ADHESIVE')||(!next&&value.composition==='ADHESIVE')){read();adhesive=next;const old=value;if(next&&old.composition!=='ADHESIVE'||!next&&old.composition==='ADHESIVE'){value=pvcDefaults(next?'ADHESIVE':'FIVE',old.rfid);value.printed=old.printed;for(const l of value.layers){const prior=old.layers.find(x=>x.kind===l.kind);if(prior)l.material=prior.material||'';}}render();}},set(v){value=structuredClone(v||pvcDefaults());render();},flags(rfid,printed){read();if(value.rfid!==rfid){value.rfid=rfid;const cores=value.layers.filter(l=>l.kind==='CORE');cores.forEach((l,i)=>{l.rfid=rfid&&i===0;l.thickness=l.rfid?.36:.30;});value.layers.filter(l=>l.kind==='OVERLAY').forEach(l=>{if(rfid)l.thickness=.05;});render();}value.printed=printed;},lock(v){if(locked!==v){read();locked=v;render();}}};
 }
 const api={pvcDefaults,pvcError,pvcTable,pvcEditor,labelYield,calculate,cartons,cartonRanges,cartonTable,assess};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.LTManufacturing=api;
})(typeof window!=='undefined'?window:globalThis);
