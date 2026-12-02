function plaqueIdentity(plaque){
 const original=String(typeof plaque==='object'?plaque?.code_plaque||'':plaque||'').trim(),match=/^(\d+)\s*\(([^()]+)\)\s*$/.exec(original);
 return {number:match?match[1]:original,supplier:String((typeof plaque==='object'?plaque?.fournisseur:'')||match?.[2]||'').trim()};
}
function currentProductionTraits(){
 const base=productReference(document.getElementById('fRef').value,document.getElementById('fCat').value);
 if(typeFromCat(document.getElementById('fCat').value)!=='CARTE_PVC')return base;
 const rfid=Boolean(document.getElementById('fPvcRfid')?.checked),printed=Boolean(document.getElementById('fPvcPrinted')?.checked);
 return {...base,rfid,labels:[...base.labels.filter(label=>label!=='RFID'),...(rfid?['RFID']:[]),...(printed?['Carte PVC imprimée']:[])]};
}
function setPVCProductionFlags(record){
 const traits=productReference(record?.reference||document.getElementById('fRef').value,record?.categorie||document.getElementById('fCat').value);
 document.getElementById('fPvcRfid').checked=typeof record?.pvc_rfid==='boolean'?record.pvc_rfid:traits.rfid;
 document.getElementById('fPvcPrinted').checked=typeof record?.pvc_imprime==='boolean'?record.pvc_imprime:/IMPRIM/i.test(record?.designation||'');
}
function productionPVCBadges(lot){
 if(typeFromCat(lot.categorie)!=='CARTE_PVC')return '';
 const rfid=typeof lot.pvc_rfid==='boolean'?lot.pvc_rfid:productReference(lot.reference,lot.categorie).rfid,printed=lot.pvc_imprime===true;
 let html='<div class="pvc-production-badges">';
 if(!rfid&&!printed)html+='<span class="badge" title="Carte PVC simple"><i class="fa-solid fa-credit-card" aria-hidden="true"></i> Simple</span>';
 if(printed)html+='<span class="badge" title="Carte PVC imprimée"><i class="fa-solid fa-print" aria-hidden="true"></i> Imprimée</span>';
 if(rfid)html+='<span class="badge" title="Carte PVC RFID"><i class="fa-solid fa-tower-broadcast" aria-hidden="true"></i> RFID</span>'+(lot.inlay?'<span class="text-xs">Inlay : '+esc(lot.inlay)+'</span>':'');
 return html+'</div>';
}
function defaultPlateRowGap(material){return /\bDEST(?:RUCTIBLE)?\b/.test(String(material||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase())?6:4;}
function plateRowGap(plaque){return defaultPlateRowGap(plaque.matiere_cible||plaque.matiere);}
function resolveProductionPlaque(lot,plaques){
  const explicit=plaques.find(p=>p.id===lot.plaque_id);if(explicit)return explicit;
  const cut=parseCut(lot.gabarit||lot.dim_produit||''),norm=v=>String(v||'').trim().toUpperCase();
  const candidates=productionPlateMatches(plaques,lot.reference,cut);
  const linked=candidates.filter(p=>(p.references_liees||[]).some(r=>norm(r)===norm(lot.reference)));
  let pool=linked.length?linked:candidates;
  // A width/height match is directional: 40x20 is not interchangeable with 20x40.
  const destructible=defaultPlateRowGap(lot.matiere)===6;
  if(destructible){const exact=pool.filter(p=>defaultPlateRowGap(p.matiere_cible)===6);if(exact.length)pool=exact;else pool=pool.filter(p=>!p.matiere_cible||p.matiere_cible==='MULTI');}
  else pool=pool.filter(p=>defaultPlateRowGap(p.matiere_cible)!==6);
  return pool.length===1?pool[0]:null;
}
function productionLabelLength(lot,plaques){
  if(typeFromCat(lot.categorie)!=='ETIQUETTE')return null;
  const plaque=resolveProductionPlaque(lot,plaques);if(!plaque)return null;
  const height=Number(plaque.hauteur_etiquette),raw=plaque.entre_pose_avance,count=Number(lot.etq_par_bobine);
  if(raw===null||raw===undefined||raw==='')return null;
  const gap=Number(raw);if(!Number.isFinite(height)||height<=0||!Number.isFinite(gap)||gap<0||!Number.isSafeInteger(count)||count<1)return null;
  return {plaque,height,gap,count,metres:count*(height+gap)/1000};
}
/* Production 5.6.0 : champs regroupés et rappel des plaques, sans abandon du brouillon. */
function plateDescription(p){return plaqueIdentity(p).number+(plaqueIdentity(p).supplier?' · '+plaqueIdentity(p).supplier:'')+' · '+p.largeur_etiquette+' × '+p.hauteur_etiquette+' mm · '+p.nb_poses_front+' rangée(s) · entre rangées '+plateRowGap(p)+' mm · avancement '+(p.entre_pose_avance??3)+' mm · laize utile hors marges '+(Number(p.nb_poses_front)*Number(p.largeur_etiquette)+Math.max(0,Number(p.nb_poses_front)-1)*Number(plateRowGap(p)))+' mm';}
function productionPlateMatches(plaques,ref,cut){
  const norm=v=>String(v||'').trim().toUpperCase();
  return plaques.filter(p=>(!p.statut||p.statut==='EN_SERVICE')&&((p.references_liees||[]).some(r=>norm(r)===norm(ref))||(cut&&Number(p.largeur_etiquette)===cut.width&&Number(p.hauteur_etiquette)===cut.height)))
    .sort((a,b)=>Number((b.references_liees||[]).some(r=>norm(r)===norm(ref)))-Number((a.references_liees||[]).some(r=>norm(r)===norm(ref))));
}
function refreshProductionPlaques(preferred){
  const select=document.getElementById('fPlaque'),ref=document.getElementById('fRef').value.trim().toUpperCase(),cut=parseCut(document.getElementById('fCut').value);
  const previous=preferred||select.value,candidates=productionPlateMatches(state.plaques,ref,cut);
  select.replaceChildren(new Option(candidates.length?'— Choisir la plaque —':'— Aucune plaque liée : choisir ou créer —',''));
  for(const p of state.plaques.filter(p=>!p.statut||p.statut==='EN_SERVICE'))select.add(new Option(plateDescription(p),p.id));
  const linked=candidates.filter(p=>(p.references_liees||[]).some(r=>String(r).trim().toUpperCase()===ref));
  // Several plates can share a size but have different spacing/material: do not choose arbitrarily.
  const chosen=state.plaques.find(p=>p.id===previous&&(!p.statut||p.statut==='EN_SERVICE')&&(preferred||candidates.some(c=>c.id===p.id)));
  select.value=chosen?.id||(linked.length===1?linked[0].id:candidates.length===1?candidates[0].id:'');
  const p=state.plaques.find(p=>p.id===select.value),info=document.getElementById('productionPlateInfo');
  if(info)info.textContent=p?plateDescription(p):candidates.length>1?'Plusieurs plaques correspondent : vérifiez la matière et le gap entre rangées.':'Choisissez une plaque existante ou créez-la ; les champs de production seront conservés.';
  if(p){document.getElementById('fCalcGap').value=p.entre_pose_avance??3;document.getElementById('fCalcPoses').value=p.nb_poses_front||'';}
  recalcDropsAndLinear();
}
function createPlaqueFromProduction(){
  if(!state.isOperator)return;
  state.plaqueReturnToProduction=true;
  openPlaqueModal();
}
function syncProductionProductFields(){
  const type=typeFromCat(document.getElementById('fCat').value),traits=currentProductionTraits();
  const label=type==='ETIQUETTE',ribbon=type==='RUBAN',card=type==='CARTE_PVC';
  const source=state.lots.find(l=>l.id===state.resumeId);
  document.getElementById('fEtqParBob').readOnly=Boolean(source&&Number(source.etq_par_bobine)>0);
  document.getElementById('fRibbonLength').readOnly=Boolean(source&&Number(source.lineaire_par_bobine_m)>0);
  document.getElementById('fPlaque').disabled=Boolean(source?.plaque_id);
  document.getElementById('productionNewPlaque').hidden=Boolean(source?.plaque_id);
  for(const [id,show] of Object.entries({productionLabelCount:label,productionRibbonLength:ribbon,productionCards:card,productionPVCOptions:card,productionPlateField:label,productionCutField:label||type==='AUTRE',ribbonDropFields:ribbon}))document.getElementById(id).hidden=!show;
  document.getElementById('fInlayField').hidden=!traits.rfid;document.getElementById('fInlay').required=traits.rfid;document.getElementById('fInlay').readOnly=Boolean(source&&source.inlay);
  document.getElementById('fPvcRfid').disabled=Boolean(source);document.getElementById('fPvcPrinted').disabled=Boolean(source);
  document.getElementById('fEtqParBob').required=label;
  document.getElementById('fRibbonLength').required=ribbon;
  document.getElementById('fCardsPerPack').required=card;
  document.getElementById('fPlaque').required=label&&!traits.rfid;
  document.getElementById('fCardsPerPack').readOnly=Boolean(traits.packet)||Boolean(state.resumeId);
  if(traits.packet)document.getElementById('fCardsPerPack').value=traits.packet;
  document.getElementById('productionPlateLabel').textContent=traits.rfid?'Plaque de découpe — facultative (RFID : 1 bobine/drop)':'Plaque de découpe *';
  document.getElementById('productionProductFields').hidden=!label&&!ribbon&&!card;
  if(ribbon)document.getElementById('fCut').required=false;
  const info=document.getElementById('resumeIdentity');if(info&&!state.resumeId)info.textContent='OF, référence, catégorie et client';
}
function setProductionResumeLayout(resume){
  document.getElementById('productionIdentity').open=!resume;
  for(const id of ['fOF','fRef','fDes','fClient','fCut','fTarget','fEtqParBob','fRibbonLength','fCardsPerPack','fInlay','fRibbonWidth','fRibbonDrops'])document.getElementById(id).readOnly=resume;
  for(const id of ['fCat','fUni'])document.getElementById(id).disabled=resume;
  // A missing plate can be supplied on resume; an existing plate remains part of the production characteristics.
  document.getElementById('productionResumePreview').hidden=!resume;
  const admin=document.getElementById('resumeCorrectionDetails');if(admin)admin.open=false;
}
function setupProductionLayout(){
  const fields=document.getElementById('productionFields');if(!fields||document.getElementById('productionIdentity'))return;
  fields.className='production-workflow';
  const field=id=>{let n=document.getElementById(id);while(n.parentElement!==fields&&!['cuttingBox','resumeQuantityBox'].includes(n.parentElement?.id)){if(n.parentElement?.classList.contains('production-subgrid'))break;if(n.id==='fEtqParBob'||n.id==='fPlaque')return n.parentElement;n=n.parentElement;}return n;};
  // Capture original field containers before moving any of them.
  const original=Object.fromEntries(['fOF','fRef','fCat','fDes','fCut','fUni','fTarget','fQty','fDate','fClient','fInlay','fEtqParBob','fPlaque'].map(id=>[id,field(id)]));
  original.fCut.id='productionCutField';original.fEtqParBob.id='productionLabelCount';original.fPlaque.id='productionPlateField';
  const batches=document.getElementById('productBatchRows').parentElement,calc=document.getElementById('cuttingBox'),notice=document.getElementById('colisInfo'),ribbon=document.getElementById('ribbonDropFields'),resume=document.getElementById('resumeQuantityBox');
  const identity=document.createElement('details');identity.id='productionIdentity';identity.className='production-block';identity.open=true;
  identity.innerHTML='<summary><b>Commande & produit</b><span id="resumeIdentity">OF, référence, catégorie et client</span></summary><div class="production-subgrid" id="productionIdentityFields"></div>';
  const grid=identity.querySelector('.production-subgrid');for(const id of ['fOF','fRef','fCat','fDes','fUni','fClient'])grid.append(original[id]);
  const product=document.createElement('section');product.id='productionProductFields';product.className='production-block';product.innerHTML='<h4>Caractéristiques de fabrication</h4><div class="production-subgrid" id="productionDetailsGrid"></div>';
  const details=product.querySelector('.production-subgrid');details.append(original.fCut,original.fEtqParBob);
  const length=document.createElement('label');length.id='productionRibbonLength';length.className='lbl';length.innerHTML='Longueur du ruban (m) *<input id="fRibbonLength" class="inp" type="number" min="0.01" step="0.01" placeholder="Ex. : 300" oninput="recalcDropsAndLinear()">';details.append(length);
  const cards=document.createElement('label');cards.id='productionCards';cards.className='lbl';cards.innerHTML='Cartes par paquet *<input id="fCardsPerPack" class="inp" type="number" min="1" step="1" value="100">';details.append(cards);
  original.fPlaque.querySelector('label').innerHTML='<span id="productionPlateLabel">Plaque de découpe *</span>';
  original.fPlaque.insertAdjacentHTML('beforeend','<div class="production-plate-actions"><button type="button" id="productionNewPlaque" class="btn btn-secondary" onclick="createPlaqueFromProduction()">+ Nouvelle plaque</button><small id="productionPlateInfo"></small></div>');
  original.fPlaque.classList.add('production-wide');details.append(original.fPlaque);product.append(ribbon);
  const quantity=document.createElement('section');quantity.className='production-block production-quantity';quantity.innerHTML='<h4>Production à enregistrer</h4><div class="production-subgrid" id="productionQuantityFields"></div><div id="productionResumePreview" hidden><p id="resumeResult" class="production-result" aria-live="polite"></p><p id="resumeStockMessage" class="production-note"></p></div>';
  quantity.querySelector('.production-subgrid').append(original.fTarget,original.fQty,original.fDate);
  const previous=document.getElementById('fPreviousQty'),total=document.getElementById('fResumeTotal'),admin=document.getElementById('resumeAdminCorrection');
  resume.replaceChildren();resume.className='production-block hidden';resume.innerHTML='<h4>Avancement de la commande</h4><div class="production-metrics"><div><small>Commandé</small><b id="resumeOrdered"></b></div><label>Déjà produit</label><div><small>Expédié</small><b id="resumeSent"></b></div><div><small>Réservé</small><b id="resumePending"></b></div><div><small>Encore en stock</small><b id="resumeStock"></b></div></div>';resume.querySelector('label').append(previous);total.type='hidden';resume.append(total);
  const adminDetails=document.createElement('details');adminDetails.id='resumeCorrectionDetails';adminDetails.innerHTML='<summary>Correction d’un lot précédent — administrateur</summary>';adminDetails.append(...admin.childNodes);admin.replaceChildren(adminDetails);resume.append(admin);
  const pvc=document.createElement('fieldset');pvc.id='productionPVCOptions';pvc.className='production-wide pvc-production-options';pvc.innerHTML='<legend>Caractéristiques des cartes PVC</legend><label><input id="fPvcRfid" type="checkbox"> RFID</label><label><input id="fPvcPrinted" type="checkbox"> Imprimée</label><small>Sans case cochée : carte simple. Les deux options peuvent être cochées.</small>';original.fCat.append(pvc,original.fInlay);
  fields.replaceChildren(identity,resume,product,quantity,batches,notice,calc);
  for(const id of ['fPvcRfid','fPvcPrinted'])document.getElementById(id).addEventListener('change',()=>{syncProductionProductFields();renderReferenceBadges(document.getElementById('fInlayHint'),currentProductionTraits());});
  document.getElementById('fCut').addEventListener('change',()=>refreshProductionPlaques(''));
  document.getElementById('fPlqMaterial').addEventListener('change',()=>{document.getElementById('fPlqGapFront').value=defaultPlateRowGap(document.getElementById('fPlqMaterial').value);});
  syncProductionProductFields();
}

// Le numéro renseigne une année seulement : aucun jour/mois n’est inventé.
function plaqueManufacturingYear(code){const match=/^(\d{2})\d*(?=$|[\s(])/.exec(String(code??'').trim());return match?2000+Number(match[1]):null;}
function comparePlaques(a,b,field='number',direction='asc'){
 const number=(x,y)=>String(x??'').localeCompare(String(y??''),'fr',{numeric:true,sensitivity:'base'});
 let result=0;
 if(field==='size')result=(Number(a.largeur_etiquette)||0)-(Number(b.largeur_etiquette)||0)||(Number(a.hauteur_etiquette)||0)-(Number(b.hauteur_etiquette)||0);
 else if(field==='cylinder')result=(Number(String(a.developpement_z||'').replace(/^Z/i,''))||0)-(Number(String(b.developpement_z||'').replace(/^Z/i,''))||0);
 if(field==='supplier')result=number(plaqueIdentity(a).supplier,plaqueIdentity(b).supplier);
 return (result||number(plaqueIdentity(a).number,plaqueIdentity(b).number))*(direction==='desc'?-1:1);
}


const STOCK_LIST_GROUPS=[
 {id:'ETQ',label:'Étiquettes',icon:'fa-tags',color:'#0284c7'},
 {id:'RFID',label:'Étiquettes RFID',icon:'fa-tower-broadcast',color:'#e11d48'},
 {id:'RUBAN',label:'Rubans TTR',icon:'fa-scroll',color:'#d97706'},
 {id:'PVC',label:'Cartes PVC',icon:'fa-credit-card',color:'#7c3aed'},
 {id:'other',label:'Autres',icon:'fa-cubes',color:'#059669'}
];
function stockListCategory(item){const category=LTColis.categoryId(item.categorie)||LTColis.categoryId(item.type_produit);return ['ETQ','RFID','RUBAN','PVC'].includes(category)?category:'other';}
function stockListSections(items){return STOCK_LIST_GROUPS.map(group=>({...group,items:items.filter(item=>stockListCategory(item)===group.id)})).filter(group=>group.items.length);}
function stockListHeading(section){return '<tr class="stock-category-row" data-stock-group="'+section.id+'"><th colspan="10" style="--stock-group-color:'+section.color+'"><span class="stock-category-title"><i class="fa-solid '+section.icon+'" aria-hidden="true"></i>'+esc(section.label)+'</span><span class="stock-category-count">'+section.items.length+' référence'+(section.items.length>1?'s':'')+'</span></th></tr>';}

function setPlaqueSort(field){
 if(!['number','size','cylinder','supplier'].includes(field))return;
 const current=state.plaqueSort||'number',direction=state.plaqueSortDirection||'asc';
 state.plaqueSortDirection=current===field&&direction==='asc'?'desc':'asc';state.plaqueSort=field;renderPlaquesView();
}
function updatePlaqueSortHeadings(){
 for(const button of document.querySelectorAll('[data-plaque-sort]')){
  const active=button.dataset.plaqueSort===(state.plaqueSort||'number'),descending=(state.plaqueSortDirection||'asc')==='desc';
  button.closest('th').setAttribute('aria-sort',active?(descending?'descending':'ascending'):'none');
  button.classList.toggle('is-sorted',active);button.querySelector('[data-plaque-sort-icon]').textContent=active?(descending?'↓':'↑'):'↕';
  button.title=active?'Cliquer pour inverser le tri':'Cliquer pour trier cette colonne';
 }
}
