/* Même formulaire pour préparer, puis valider explicitement la fabrication. */
(()=>{'use strict';
 const by=id=>document.getElementById(id),ids=['fOF','fRef','fCat','fDes','fCut','fUni','fTarget','fQty','fDate','fClient','fInlay','fEtqParBob','fPlaque','fRibbonLength','fCardsPerPack','fRibbonWidth','fRibbonCutWidth','fRibbonDiameter','enteredRibbonKind','enteredJumboState','fPvcRfid','fPvcPrinted','preparationBoxType','preparationBoxCapacity','preparationMixedBoxes','fOrderDate','fStartingLot','fFinishedWeight','fEmptyBoxWeight','fMachineFab'];
 let pvcPreparation=null;let preparedWorkOrders=[],workOrderStates=new Map(),availabilityReady=false,linkedWorkOrder=null;let active=null,sources=[],preparations=[],suppliers=[],traceMachines=[],traceOperators=[],supplierEditId=null,busy=false,validationToken=null;
 const oldReset=resetForm,oldEdit=editLot,oldDeleteLot=deleteLot,oldSave=saveLot,oldLoad=loadData,oldRender=render,oldRef=onRefChange,oldBadges=productionPVCBadges,oldResume=resumeOF,oldPlaqueRender=renderPlaquesView;
 const expandedPlates=new Set();let wizardStep=1;
 const authorized=p=>state.isAdmin||p.created_by===state.username;
 const statusLabel=p=>p.status==='PARTIELLE'?'Production partielle':p.status==='TERMINEE'?'Production terminée':'Non validée';
 const category=()=>{if(LTColis.categoryId(by('fCat').value)==='TAG')return 'TAG';const traits=currentProductionTraits(),t=typeFromCat(by('fCat').value);return t==='CARTE_PVC'?'PVC':t==='RUBAN'?'RUBAN':traits.rfid?'RFID':'ETQ';};
 const legacy=()=>Boolean(state.editId||state.resumeId);
 function capture(){return Object.fromEntries(ids.map(id=>[id,by(id)?.type==='checkbox'?by(id).checked:by(id)?.value||'']));}
 function ensureLayout(){
  if(!by('preparationValidationMode')){
   const widthField=document.createElement('label');widthField.className='lbl';widthField.innerHTML='Laize du ruban (mm)<input id="fRibbonCutWidth" class="inp" type="number" min="0.01" step="0.01">';by('ribbonDropFields').append(widthField);
   const label=document.createElement('label');label.id='preparationValidationMode';label.className='lbl';label.innerHTML='Validation<select id="fValidationMode" class="inp"><option value="">— Choisir —</option><option value="PARTIELLE">Production partielle</option><option value="TOTALE">Production totale</option></select>';by('productionQuantityFields').append(label);const machineLabel=document.createElement('label');machineLabel.id='preparationMachine';machineLabel.className='lbl';machineLabel.innerHTML='Machine de fabrication<select id="fMachineFab" class="inp"><option value="">— Choisir —</option></select>';by('productionQuantityFields').append(machineLabel);
   const remove=document.createElement('button');remove.id='btnDeletePreparation';remove.type='button';remove.className='btn btn-secondary';remove.textContent='Annuler';remove.onclick=()=>run(()=>deletePreparation(active));by('btnSave').insertAdjacentElement('afterend',remove);
   const b=document.createElement('button');b.id='btnValidatePreparation';b.type='button';b.className='btn btn-primary';b.textContent='Valider et confirmer';b.onclick=()=>run(()=>savePreparation(true));by('btnSave').insertAdjacentElement('afterend',b);
   const section=document.createElement('section');section.id='preparationMothers';section.className='production-block';section.innerHTML='<h4>Matière première</h4><label class="lbl mt-3">N° de départ du lot<div class="flex items-center gap-2"><span id="startingLotPrefix" class="font-bold"></span><input id="fStartingLot" class="inp" style="max-width:160px" inputmode="numeric" maxlength="4" pattern="[0-9]{4}" aria-label="Numéro de départ du lot"></div></label><div class="production-subgrid mt-3"><label class="lbl">N° bobine / matière<input id="enteredMotherNumber" class="inp" maxlength="100"></label><label class="lbl">Fournisseur (facultatif)<select id="enteredMotherSupplier" class="inp"><option value="">— Choisir —</option></select></label><label class="lbl">Laize (mm)<input id="enteredMotherWidth" class="inp" type="number" min="0.01" step="0.01"></label><label class="lbl">Longueur déclarée par bobine (m)<input id="enteredMotherLength" class="inp" type="number" min="0.000001" step="0.000001"></label><label class="lbl">Quantité restante (m) — vide si bobine neuve<input id="enteredMotherRemaining" class="inp" type="number" min="0" step="0.000001"></label><label class="lbl">Nombre de bobines mères<input id="enteredMotherCount" class="inp" type="number" min="1" max="500" step="1" value="1"></label></div><div class="flex flex-wrap items-center gap-2 mt-3"><button type="button" id="addEnteredMothers" class="btn btn-primary">Ajouter</button><button type="button" id="sortPreparationMothers" class="btn btn-secondary">Petits métrages d’abord</button></div><details id="supplierAdministration" class="mt-3" hidden><summary class="font-bold cursor-pointer">Gérer les fournisseurs</summary><div class="flex flex-wrap items-end gap-2 mt-3"><label class="lbl flex-1">Nom du fournisseur<input id="supplierAdminName" class="inp" maxlength="150"></label><button type="button" id="saveSupplier" class="btn btn-secondary">Enregistrer</button><button type="button" id="cancelSupplierEdit" class="btn btn-secondary">Annuler</button></div><div id="supplierAdminRows" style="overflow:auto"></div></details><details class="mt-3"><summary class="cursor-pointer">Utiliser une bobine mère déjà enregistrée</summary><div class="flex flex-wrap items-end gap-2 mt-3"><label class="lbl flex-1">Bobine mère<select id="preparationMotherSelect" class="inp"></select></label><button type="button" id="addPreparationMother" class="btn btn-secondary">Ajouter la sélection</button></div></details><div style="overflow:auto"><table class="w-full text-xs mt-3"><thead><tr><th>N° de lot</th><th>Référence Eurequat</th><th>Référence plaque de découpe</th><th>Fournisseur matière</th><th>Désignation matière utilisée</th><th>N° lot matière fournisseur</th><th>Laize bobine mère</th><th>Étiquettes / m²</th><th>Nombre de bobines fabriquées</th><th>Client</th><th></th></tr></thead><tbody id="preparationMotherRows"></tbody></table></div><p id="preparationCalculation" class="text-xs mt-2" role="status"></p><div class="production-subgrid mt-3"><label class="lbl">Type de carton<input id="preparationBoxType" class="inp"></label><label class="lbl">Bobines par carton<input id="preparationBoxCapacity" class="inp" type="number" min="1" step="1"></label><label hidden style="display:none"><input id="preparationMixedBoxes" type="checkbox" checked></label></div><button type="button" id="calculatePreparationPacking" class="btn btn-secondary mt-3">Calculer lots et cartons</button><div id="preparationPackingResult" class="mt-3"></div>';
   by('productionFields').append(section);section.open=true;
   by('addPreparationMother').onclick=addSelectedMother;
   by('addEnteredMothers').onclick=addEnteredMothers;by('fStartingLot').addEventListener('change',()=>{assignAutomaticLots(true);renderSources();});by('calculatePreparationPacking').onclick=showCalculation;for(const id of ['preparationBoxType','preparationBoxCapacity','preparationMixedBoxes'])by(id).addEventListener('input',showCalculation);by('saveSupplier').onclick=()=>run(saveSupplier);by('cancelSupplierEdit').onclick=()=>{supplierEditId=null;by('supplierAdminName').value='';};
   by('supplierAdminRows').addEventListener('click',ev=>{const b=ev.target.closest('[data-supplier-action]');if(!b)return;const item=suppliers.find(s=>s.id===b.dataset.id);if(!item)return;if(b.dataset.supplierAction==='edit'){supplierEditId=item.id;by('supplierAdminName').value=item.name;by('supplierAdminName').focus();}else run(()=>saveSupplier(item));});

   by('sortPreparationMothers').onclick=()=>{sources.sort((a,b)=>remaining(a.id)-remaining(b.id));renderSources();};
   by('preparationMotherRows').addEventListener('change',ev=>{if(ev.target.dataset.traceField){const i=Number(ev.target.dataset.sourceIndex);sources[i].trace=sources[i].trace||{};sources[i].trace[ev.target.dataset.traceField]=ev.target.value.toUpperCase();}});
   by('preparationMotherRows').addEventListener('input',ev=>{if(ev.target.dataset.prepLot!==undefined){ev.target.value=ev.target.value.toUpperCase();const index=Number(ev.target.dataset.prepLot);sources[index].lot=ev.target.value;const match=/^(.*-)([0-9]{4})$/.exec(ev.target.value);if(match){for(let j=index+1;j<sources.length;j++){const n=Number(match[2])+j-index;if(n>9999)break;if(!sources[j].lot){sources[j].lot=match[1]+String(n).padStart(4,'0');by('preparationMotherRows').querySelector('[data-prep-lot="'+j+'"]').value=sources[j].lot;}}}showCalculation();}});
   by('preparationMotherRows').addEventListener('click',ev=>{const b=ev.target.closest('[data-prep-action]');if(!b)return;const i=Number(b.dataset.index);if(b.dataset.prepAction==='remove')sources.splice(i,1);if(b.dataset.prepAction==='up'&&i>0)[sources[i-1],sources[i]]=[sources[i],sources[i-1]];if(b.dataset.prepAction==='down'&&i<sources.length-1)[sources[i+1],sources[i]]=[sources[i],sources[i+1]];renderSources();});
   const list=document.createElement('section');list.id='productionPreparations';list.className='panel p-4 space-y-3';list.innerHTML='<div class="flex items-center justify-between gap-2"><h3 class="font-extrabold">Préparations de production</h3></div><div id="productionPreparationRows" style="overflow:auto"></div>';by('productionCreateEditor').closest('section').insertAdjacentElement('beforebegin',list);
   by('newProductionPreparation').onclick=startNewProduction;
   list.addEventListener('click',ev=>{const remove=ev.target.closest('[data-delete-preparation]');if(remove){run(()=>deletePreparation(preparations.find(p=>p.id===remove.dataset.deletePreparation)));return;}const b=ev.target.closest('[data-open-preparation]');if(b)openPreparation(b.dataset.openPreparation);});
   for(const id of ['fTarget','fQty','fPlaque','fEtqParBob','fRibbonLength','fRibbonCutWidth','fCat','fClient','fDate','fPvcRfid','fPvcPrinted'])by(id)?.addEventListener('change',()=>{sync();renderSources();});
   by('fRef').addEventListener('change',()=>{onRefChange();renderSources();});
   by('productBatchRows').parentElement.addEventListener('input',showCalculation);by('productBatchRows').parentElement.addEventListener('click',()=>queueMicrotask(showCalculation));
   const product=by('productionProductFields');
   const details=document.createElement('section');details.id='preparationTechnicalDetails';product.before(details);details.append(product);
   const planned=document.createElement('section');planned.id='preparationPlannedQuantity';planned.className='production-block';planned.innerHTML='<h4>Quantité à produire</h4><div class="production-subgrid" id="preparationPlannedGrid"></div>';
   const target=by('fTarget').parentElement;by('lblTarget').textContent='Quantité à produire';planned.querySelector('div').append(target);
   const orderDate=document.createElement('label');orderDate.className='lbl';orderDate.innerHTML='Date de commande<input id="fOrderDate" type="date" class="inp">';planned.querySelector('div').append(orderDate);
   const traceButton=document.createElement('button');traceButton.id='toggleProductionTrace';traceButton.type='button';traceButton.className='btn btn-secondary';traceButton.textContent='Traçabilité';traceButton.setAttribute('aria-expanded','false');traceButton.setAttribute('aria-controls','productionTracePanel');
   const panel=document.createElement('section');panel.id='productionTracePanel';panel.hidden=true;panel.append(section,by('productBatchRows').parentElement);
   traceButton.onclick=()=>{panel.hidden=!panel.hidden;traceButton.setAttribute('aria-expanded',String(!panel.hidden));if(!panel.hidden){renderSources();panel.scrollIntoView({block:'start',behavior:'smooth'});}};
   const validation=by('productionQuantityFields').parentElement,validationDetails=document.createElement('details');validationDetails.id='productionValidationDetails';validationDetails.className='production-block';validationDetails.innerHTML='<summary class="font-bold cursor-pointer">Validation de la production</summary>';validation.before(validationDetails);validationDetails.append(validation);
   by('productionFields').insertBefore(planned,validationDetails);planned.append(traceButton);planned.after(panel);
   by('fQty').parentElement.id='preparationActualQuantityField';
   setupWizard();
   by('productionFields').querySelectorAll('input[placeholder]').forEach(el=>el.removeAttribute('placeholder'));
   by('cuttingBox').hidden=true;
  }
 }
 async function refreshWorkOrderStates(){const result=await state.sb.rpc('lt_work_order_availability');if(result.error){availabilityReady=false;workOrderStates.clear();throw result.error;}availabilityReady=Array.isArray(result.data);workOrderStates=new Map((result.data||[]).map(row=>[row.id,row.state]));fillPreparedMoChoices();}
 function fillPreparedMoChoices(){const list=by('preparedMoNumbers');if(list)list.innerHTML=preparedWorkOrders.filter(order=>availabilityReady&&['AVAILABLE','STANDARD'].includes(workOrderStates.get(order.id))).map(order=>'<option value="'+esc(order.mo||order.provisional_number)+'">'+esc(order.data.reference)+'</option>').join('');}
 const productionCategories=[['ETIQUETTES','Étiquettes'],['ETIQUETTES RFID','Étiquettes RFID'],['RUBAN TTR','Rubans TTR'],['CARTE PVC','Cartes PVC'],['TAG','Tags']];
 function startNewProduction(){
  ensureLayout();let dialog=by('productionCategoryChoice');if(!dialog){dialog=document.createElement('dialog');dialog.id='productionCategoryChoice';dialog.className='production-category-choice';dialog.setAttribute('aria-labelledby','productionCategoryTitle');dialog.innerHTML='<div class="category-choice-heading"><h2 id="productionCategoryTitle">Nouvelle production</h2><button type="button" data-close-category aria-label="Fermer">×</button></div><p>Choisissez la catégorie du produit</p><div class="category-choice-grid">'+productionCategories.map(([value,label])=>'<button type="button" data-production-category="'+value+'">'+label+'</button>').join('')+'</div><div class="production-subgrid mt-3"><label class="lbl">MO préparé<input id="preparedMoNumber" class="inp" list="preparedMoNumbers"><datalist id="preparedMoNumbers"></datalist></label><button type="button" id="usePreparedMo" class="btn btn-secondary">Charger le MO</button></div>';document.body.append(dialog);by('usePreparedMo').onclick=()=>loadWorkOrder(by('preparedMoNumber').value);dialog.querySelector('[data-close-category]').onclick=()=>dialog.close();dialog.addEventListener('click',ev=>{const button=ev.target.closest('[data-production-category]');if(!button)return;resetForm();Listes.setValue('#fCat',button.dataset.productionCategory);applyCategoryUI(true);sync();renderSources();by('formTitle').textContent='Préparer la production — '+button.textContent;dialog.close();by('productionCreateEditor').open=true;by('productionCreateEditor').scrollIntoView({block:'start',behavior:'smooth'});by('fOF').focus();});}fillPreparedMoChoices();if(!dialog.open)dialog.showModal();
 }

 const workOrderFields=['fOF','fRef','fCat','fDes','fClient','fTarget','fOrderDate','fCut','fEtqParBob','fPlaque','fUni','fRibbonLength','fRibbonCutWidth','fCardsPerPack','preparationBoxType','preparationBoxCapacity','fFinishedWeight'];
 function lockWorkOrderFields(){const locked=Boolean(linkedWorkOrder);for(const id of workOrderFields){const el=by(id);if(!el)continue;if(el.tagName==='SELECT')el.disabled=locked&&(id!=='fPlaque'||Boolean(linkedWorkOrder.data.plate)||active?.status==='PARTIELLE');else el.readOnly=locked;}if(by('enteredMotherMaterial'))by('enteredMotherMaterial').readOnly=false;if(by('enteredMotherWidth'))by('enteredMotherWidth').readOnly=false;if(locked){const d=linkedWorkOrder.data;if(d.material&&!by('enteredMotherMaterial').value.trim())by('enteredMotherMaterial').value=d.material;if(d.material_width&&!by('enteredMotherWidth').value)by('enteredMotherWidth').value=d.material_width;let info=by('workOrderTechnicalInfo');if(!info){info=document.createElement('span');info.id='workOrderTechnicalInfo';info.style.display='block';by('linkedWorkOrderInfo').append(info);}info.textContent=[d.material?'Matière prévue : '+d.material:'',d.material_width?'Laize prévue : '+d.material_width+' mm':'',d.core?'Mandrin : '+d.core:'',d.core_width?'Laize mandrin : '+d.core_width+' mm':'',d.requester?'Demandeur : '+d.requester:''].filter(Boolean).join(' · ');}}
 function chooseWorkOrderPlate(order,candidates,acknowledgedPartner){let dialog=by('workOrderPlateChoice');if(!dialog){dialog=document.createElement('dialog');dialog.id='workOrderPlateChoice';dialog.className='production-category-choice';dialog.setAttribute('aria-labelledby','workOrderPlateChoiceTitle');dialog.innerHTML='<div class="category-choice-heading"><h2 id="workOrderPlateChoiceTitle">Choisir la plaque de découpe</h2><button type="button" id="cancelWorkOrderPlate" aria-label="Fermer">×</button></div><p>Plusieurs plaques correspondent au gabarit.</p><label class="lbl">Plaque correspondante<select class="inp" id="workOrderPlateSelect"></select></label><button type="button" class="btn btn-primary mt-3" id="confirmWorkOrderPlate" disabled>Choisir cette plaque</button>';document.body.append(dialog);by('cancelWorkOrderPlate').onclick=()=>dialog.close();by('workOrderPlateSelect').onchange=()=>by('confirmWorkOrderPlate').disabled=!by('workOrderPlateSelect').value;}by('workOrderPlateSelect').innerHTML='<option value="">— Choisir —</option>'+candidates.map(p=>'<option value="'+esc(p.id)+'">'+esc(plateDescription(p))+'</option>').join('');by('confirmWorkOrderPlate').disabled=true;by('confirmWorkOrderPlate').onclick=()=>{const id=by('workOrderPlateSelect').value;if(!id)return;dialog.close();loadWorkOrder(order.mo||order.provisional_number,id,acknowledgedPartner);};if(!dialog.open)dialog.showModal();}
 async function acknowledgeAssociatedOrder(order,acknowledgedPartner){let links;try{links=await readLogiTrakRows(state.sb,'lt_work_order_links');}catch(error){toast('Impossible de vérifier les MO associés. Actualisez après installation de la migration 0.7.2.0.','error');return false;}const pair=links.find(pair=>pair.order_a===order.id||pair.order_b===order.id);if(!pair)return '';const partner=preparedWorkOrders.find(row=>row.id===(pair.order_a===order.id?pair.order_b:pair.order_a));if(!partner){toast('Le MO associé doit être actualisé avant chargement.','warning');return false;}if(acknowledgedPartner===partner.id)return partner.id;let dialog=by('associatedMoNotice');if(!dialog){dialog=document.createElement('dialog');dialog.id='associatedMoNotice';dialog.className='production-category-choice';dialog.setAttribute('aria-labelledby','associatedMoNoticeTitle');dialog.innerHTML='<h2 id="associatedMoNoticeTitle">MO associé</h2><p></p><form method="dialog" class="associated-mo-actions"><button value="continue" class="btn btn-primary">Continuer avec ce MO</button><button value="cancel" class="btn btn-secondary">Retour</button></form>';document.body.append(dialog);}dialog.querySelector('p').textContent=(order.mo||order.provisional_number)+' est associé à '+partner.mo+' · '+partner.data.reference+'. Chaque MO conserve sa production et ses lots.';dialog.returnValue='';return new Promise(resolve=>{dialog.addEventListener('close',()=>resolve(dialog.returnValue==='continue'?partner.id:false),{once:true});dialog.showModal();});}
  
 const panel=document.createElement('details');
 panel.id='mixTTR';
 panel.innerHTML=`<summary>Préparer une production TTR · 1 à 4 références et cartons mixtes</summary>
 <style>#mixTTR{background:white;color:#19374a;padding:18px;margin-bottom:18px;border:1px solid #cbdce2;border-radius:12px}#mixTTR summary{font-weight:bold;cursor:pointer}#mixTTR button{padding:9px;background:#075b65;color:white;border:none;border-radius:6px;cursor:pointer;margin:4px}#mixTTR input,#mixTTR select{border:1px solid #aac1ce;border-radius:5px;padding:7px;width:auto;max-width:100%}#mixTTR label{display:inline-grid;gap:4px;font-size:13px}#mixTTR article{display:flex;align-items:end;gap:7px;flex-wrap:wrap;border-bottom:1px solid #dee7ec;padding:10px 0}#mixTTR button:disabled{opacity:.45}#mixTTR p{margin:10px 0}</style>
 <button id="mxnew">Nouvelle préparation</button><button id="mxload">Actualiser</button><select id="mxplans"></select>
 <div id="mxedit"></div><div id="mxmsg" role="status"></div><div id="mxresult"></div>
 <h3>Traçabilité des cartons incomplets et mixtes</h3><input id="mxfilter" placeholder="Carton, lot, référence ou MO"><div id="mxhistory"></div>`;
 document.querySelector('main.mfg-main')?.prepend(panel);
 const mx=id=>panel.querySelector('#mx'+id);
 let current=null,boxes=[],plans=[],busyMix=false,readyMix=false;
 async function mixRun(fn){
 if(busyMix)return;
 busyMix=true;panel.inert=true;
 try{if(!state.sb)throw Error('Connexion en cours. Réessayez dans quelques instants.');await fn()}
 catch(e){mx('msg').textContent=e.message;alert(e.message)}
 finally{busyMix=false;panel.inert=false}
 }
 async function mixRpc(fn,params={}){const {data,error}=await state.sb.rpc(fn,params);if(error)throw error;return data||[]}
 const mixInfo=box=>box.contenu.map(c=>esc(c.ref)+' · '+esc(c.mo)+' · lot '+esc(c.lot)+' × '+c.qty).join('<br>');
 function mixHistory(){
 mx('history').innerHTML=boxes.filter(x=>JSON.stringify(x).toUpperCase().includes(mx('filter').value.toUpperCase())).map(x=>'<article><b>'+esc(x.code)+(x.closed?' · fermé':' · ouvert')+'</b><div>'+mixInfo(x)+'</div><button data-print="'+esc(x.code)+'">Étiquette</button></article>').join('')||'Aucun carton trouvé.';
 }
 mx('filter').oninput=mixHistory;
 mx('history').onclick=e=>{const box=boxes.find(x=>x.code===e.target.dataset.print);if(box)mixPrint([box])};
 async function mixRefresh(){
 boxes=await mixRpc('lt_cartons');mixHistory();
 plans=await mixRpc('lt_ttr');
 mx('plans').innerHTML='<option value="">Reprendre un brouillon…</option>'+plans.map((r,i)=>'<option value="'+i+'">'+esc(r.recipe.lines.map(x=>x.ref+' / '+x.mo).join(', '))+' · '+esc(r.matrix[0].lot)+'</option>').join('');
 readyMix=true;
 }
 panel.ontoggle=()=>{if(panel.open&&!readyMix)mixRun(mixRefresh)};
 mx('load').onclick=()=>mixRun(mixRefresh);
 mx('plans').onchange=e=>{if(e.target.value!=='')mixEdit(plans[e.target.value]);e.target.value=''};
 mx('new').onclick=()=>mixEdit(null);
 function mixed(order){
 const d=order.data||{},mo=order.mo||order.provisional_number;
 panel.open=true;panel.scrollIntoView();
 mixEdit(null,[{mo,reference:d.reference||order.reference},...(d.additional_mos||[])].slice(0,4).map(x=>({mo:x.mo||mo,ref:x.reference,width:x.width||d.ribbon_width,length:x.length||d.ribbon_length,cap:d.capacity,weight:d.weight,box:d.box_type,client:d.client,lanes:''})));
 }
 function mixEdit(plan,initial){
 current=plan;mx('result').replaceChildren();mx('msg').textContent='';
 const recipe=plan?.recipe||{lines:initial||[{}],mothers:[{}]};
 mx('edit').innerHTML='<h3>Références par descente</h3><div id="mxlines"></div><button id="mxplus">+ Référence</button><h3>Bobines mères</h3><p>Réserve de 100 m par mère et chute minimale de 20 mm. Corrigez le métrage directement sur la ligne. Les numéros des bobines mères seront demandés à la validation.</p><div id="mxmothers"></div><button id="mxadd">+ Mère</button><button id="mxsave">Enregistrer et recalculer</button>';
 function renumber(list){list.querySelectorAll('.mxno').forEach((x,i)=>{x.textContent='Mère '+(i+1)+' :'})}
 function dirty(){mx('result').replaceChildren();mx('msg').textContent='Recalculez avant impression. Remplacez les étiquettes concernées.'}
 function add(group,obj){
 const list=mx(group),item=document.createElement('article'),isRef=group==='lines';
 if(isRef&&list.children.length>=4)return;
 const fields=isRef?{mo:'MO ou PROV',ref:'Référence',lanes:'Bobines filles / drop',width:'Largeur mm',length:'Longueur m',cap:'Qté / carton',box:'Type carton',weight:'Poids carton kg',client:'Client'}:{width:'Largeur mm',length:'Métrage m'};
 item.innerHTML=(isRef?'':'<strong class="mxno"></strong> ')+Object.entries(fields).map(([key,label])=>{
 const num=['width','length','cap','lanes','weight'].includes(key);
 return '<label>'+label+'<input name="'+key+'" style="width:'+(num?95:155)+'px" '+(num?'type="number" min="0" step="any"':'')+' value="'+esc(String(obj[key]??''))+'"></label>'
 }).join('')+'<button>Retirer</button>';
 item.querySelector('button').onclick=()=>{if(list.children.length>1){item.remove();renumber(list);dirty()}};
 list.append(item);renumber(list);
 }
 for(const k of ['lines','mothers'])recipe[k].forEach(x=>add(k,x));
 mx('plus').onclick=()=>{add('lines',{});dirty()};
 mx('add').onclick=()=>{add('mothers',{});dirty()};
 mx('edit').oninput=dirty;
 mx('save').onclick=()=>mixRun(async()=>{
 const settings={};
 for(const k of ['lines','mothers'])settings[k]=Array.from(mx(k).children,row=>Object.fromEntries(Array.from(row.querySelectorAll('input'),x=>[x.name,x.name==='mo'?x.value.trim().toUpperCase():x.value.trim()])));
 const prev=current;
 current=await mixRpc('lt_ttr',{pid:prev?.id||null,version_no:prev?.rev||0,settings});
 mixResults();
 mx('msg').textContent=prev?'Réimprimez les étiquettes modifiées et celles des cartons associés. Lots modifiés ou retirés : '+prev.matrix.filter((c,i)=>JSON.stringify(c)!==JSON.stringify(current.matrix[i])).map(c=>c.lot).join(', '):'Brouillon enregistré. Aucune entrée en stock.';
 await mixRefresh()
 });
 if(plan)mixResults();
 }
 mixEdit(null);

 function mixPrint(labels){
 const win=window.open('','_blank');
 if(!win)return alert('Autorisez les fenêtres d’impression.');
 win.document.write('<!doctype html><meta charset="utf-8"><title>Étiquettes TTR</title><style>@page{margin:4mm}body{margin:0;font:14px Arial}section{break-after:page;overflow-wrap:anywhere}section:last-child{break-after:auto}b{font-size:19px}</style>'+labels.map(b=>'<section><b>'+esc(b.code)+'</b><p>'+mixInfo(b)+'</p>'+(b.closed?'':'Carton ouvert · Actualiser après ajout')+'</section>').join(''));
 win.document.close();win.focus();win.print();
 }
 function mixResults(){
 const cells=current.matrix;
 const motherNos=[...new Set(cells.map(c=>c.mother_no).filter(Boolean))].sort((a,b)=>a-b),savedNumbers=current.recipe?.mother_numbers||[];
 const motherHtml=motherNos.length?'<h3>Matières premières utilisées</h3><p>Saisissez le numéro réel de chaque bobine mère utilisée ; laissé vide, LogiTrak attribue automatiquement un numéro (non modifiable ensuite sauf par un administrateur).</p>'+motherNos.map(no=>{const sv=savedNumbers[no-1]||{},m=cells.find(c=>c.mother_no===no).mother;return '<div class="mxmother" data-no="'+no+'"><strong>Mère '+no+'</strong> · '+Number(m.width)+' mm × '+Number(m.length)+' m <label>N° de bobine (vide = automatique)<input name="number" value="'+esc(sv.number||'')+'"></label><label>Lot fournisseur<input name="supplier_lot" value="'+esc(sv.supplier_lot||'')+'"></label><label>Matière<input name="material" value="'+esc(sv.material||'')+'"></label><label>Reste du jumbo<select name="end_loss"><option value="">Disponible</option><option value="1">Déclaré en pertes</option></select></label><label>Pertes (m, facultatif)<input name="loss_m" type="number" min="0"></label></div>'}).join(''):'';
 mx('result').innerHTML='<h3>Lots et colisage</h3><p>Indiquez les quantités à valider. Un carton ouvert pourra recevoir d’autres lots. Seule la validation clôture la préparation et ajoute les quantités saisies au stock.</p>'+cells.map(c=>'<article><div><strong>'+esc(c.line.ref)+' · '+esc(c.lot)+'</strong><br>'+esc(c.line.mo)+' · mère '+esc(c.mother_no||c.mother.lot||'')+' · prévu '+c.q+'</div><label>À valider<input type="number" min="0" max="'+c.q+'" value="'+c.q+'"></label><div class="pack"></div></article>').join('')+motherHtml+'<div id="mxpreview"></div><button id="mxprint">Imprimer les étiquettes cartons</button><button id="mxcommit">Valider et clôturer</button>';
 const items=[...mx('result').querySelectorAll('article')];
 function compute(){
 const actual=[],packs=[],labels=[],changed=new Map(),available=new Map(boxes.filter(b=>!b.closed).map(b=>[b.code,structuredClone(b)]));
 let valid=true;
 items.forEach((row,i)=>{
 const {lot,line}=cells[i],input=row.querySelector('input'),area=row.querySelector('.pack'),q=input.valueAsNumber,cap=+line.cap;
 const entry={lot,ref:line.ref,mo:line.mo,cap};
 actual.push(q);packs.push({});
 if(!input.checkValidity()||!Number.isInteger(q)){valid=false;area.textContent='Quantité invalide';return}
 const full=Math.floor(q/cap),rest=q%cap;
 for(let j=1;j<=full;j++)labels.push({code:lot+' / '+j+' sur '+full,closed:true,contenu:[{...entry,qty:cap}]});
 const own='C-'+lot,selected=area.querySelector('select')?.value,close=area.querySelector('input')?.checked;
 area.innerHTML=full+' plein(s)';
 if(!rest)return;
 const fits=b=>b.contenu.reduce((s,v)=>s+v.qty/v.cap,0)+rest/cap<=1+1e-12;
 area.innerHTML+=' · '+rest+' restant(s) <select><option value="">Choisir…</option><option value="single">Fermer un carton incomplet</option><option value="later">Ouvrir '+esc(own)+' pour mélange</option>'+[...available.values()].filter(b=>!b.closed&&fits(b)).map(b=>'<option value="'+esc(b.code)+'">Ajouter à '+esc(b.code)+' · '+esc(b.contenu.map(x=>x.ref+' '+x.lot).join(', '))+'</option>').join('')+'</select>';
 const sel=area.querySelector('select');sel.value=selected||'';
 if(!sel.value){sel.selectedIndex=0;valid=false;return}
 const create=['single','later'].includes(selected),code=create?own:selected;
 const box=create?{code,contenu:[],closed:false}:available.get(code);
 if(!create){area.insertAdjacentHTML('beforeend','<label>Fermer après ajout<input type="checkbox"></label>');area.querySelector('input').checked=!!close}
 box.contenu.push({...entry,qty:rest});
 box.closed=selected==='single'||(!create&&!!close)||box.contenu.reduce((s,v)=>s+v.qty/v.cap,0)>=1-1e-12;
 packs[i]={code,closed:box.closed};
 changed.set(code,box);available.set(code,box);
 });
 const motherNumbers=[];
 mx('result').querySelectorAll('.mxmother').forEach(d=>{const no=+d.dataset.no,val=n=>d.querySelector('[name='+n+']').value.trim(),used=cells.some((c,i)=>c.mother_no===no&&actual[i]>0);motherNumbers[no-1]={no,number:val('number'),supplier_lot:val('supplier_lot'),material:val('material'),end_loss:val('end_loss')==='1',loss_m:val('loss_m')};});
 const dupNumbers=motherNumbers.filter(x=>x&&x.number).map(x=>x.number.toUpperCase());
 if(new Set(dupNumbers).size!==dupNumbers.length){valid=false;mx('msg').textContent='Deux bobines mères ne peuvent pas porter le même numéro dans une même production.'}else if(mx('msg').textContent.startsWith('Deux bobines'))mx('msg').textContent='';
 labels.push(...changed.values());
 mx('preview').innerHTML=[...changed.values()].map(x=>'<p><b>'+esc(x.code)+(x.closed?' · fermé':' · ouvert')+'</b><br>'+mixInfo(x)+'</p>').join('')+(valid?'':'Vérifiez les quantités et choisissez un carton pour chaque reliquat.');
 mx('print').disabled=mx('commit').disabled=!valid||!labels.length;
 mx('print').onclick=()=>mixPrint(labels);
 mx('commit').onclick=()=>mixRun(async()=>{
 if(!valid||!confirm('Ajouter '+actual.reduce((a,b)=>a+b,0)+' bobines au stock et clôturer cette préparation ? Les quantités écartées resteront hors stock.'))return;
 await (async()=>{for(const mn of motherNumbers){if(!mn||mn.number)continue;if(cells.some((c,i)=>c.mother_no===mn.no&&actual[i]>0)){mn.number=await autoMaterialNumber();mn.auto=true}}})().then(()=>mixRpc('lt_ttr',{pid:current.id,version_no:current.rev,actual,settings:{packs,mother_numbers:motherNumbers}}));
 mixEdit(null);mx('msg').textContent='Production validée et enregistrée en stock.';
 await mixRefresh();
 });
 }
 mx('result').oninput=compute;
 compute();
 }

 async function loadWorkOrder(number,choiceId=null,acknowledgedPartner){const wantedMo=String(number).trim().toUpperCase(),sameMo=preparedWorkOrders.filter(o=>(o.mo||o.provisional_number)===wantedMo);let order=sameMo[0];if(sameMo.length>1){const pick=await askDialog('OF partagé','Le MO '+wantedMo+' est partagé par plusieurs ordres (clients ou stock). Choisissez la partie à produire maintenant.',[{name:'id',label:'Ordre à préparer',type:'select',options:sameMo.map(o=>[o.id,(o.data.client||'—')+' · '+(o.data.target||'?')+' u.']),value:sameMo[0].id,required:true}],'Préparer cet ordre');if(!pick)return;order=sameMo.find(o=>o.id===pick.id)||sameMo[0];}if(!order){toast('MO préparé introuvable.','warning');return;}try{await refreshWorkOrderStates();}catch(error){toast('Impossible de vérifier la disponibilité du MO. Appliquez la migration de suivi des MO puis actualisez.','error');return;}const lifecycle=workOrderStates.get(order.id);if(lifecycle==='PRODUCED'){toast('Ce MO a déjà été produit et est archivé.','warning');return;}if(lifecycle==='IN_PROGRESS'){toast('Ce MO est déjà en cours de production. Ouvrez sa préparation existante.','warning');return;}if(!['AVAILABLE','STANDARD'].includes(lifecycle)){toast('Ce MO n’est pas disponible.','warning');return;}const approvedPartner=await acknowledgeAssociatedOrder(order,acknowledgedPartner);if(approvedPartner===false)return;if(order.data.additional_mos?.length){mixed(order);return;}const ready=order.data;if((ready.category!=='CARTE PVC'&&(!ready.material||!(Number(ready.material_width)>0)))||!ready.requester||!ready.request_channel||!ready.request_date||!ready.unit||!ready.box_type||!(Number(ready.capacity)>0)){toast('Cet ordre doit être complété et validé par l’administrateur avant de préparer la production.','warning');return;}let chosenPlate=null;if(ready.category==='ETIQUETTES'){const fixed=ready.plate?state.plaques.find(p=>String(p.id).toUpperCase()===String(ready.plate).toUpperCase()&&(!p.statut||p.statut==='EN_SERVICE')):null,cut=parseCut(ready.cut)||(fixed?{width:Number(fixed.largeur_etiquette),height:Number(fixed.hauteur_etiquette)}:null),candidates=productionPlateMatches(state.plaques,ready.reference,cut);if(ready.plate){if(!fixed||!candidates.some(p=>p.id===fixed.id)){toast('La plaque fixée dans cet ordre doit être vérifiée par l’administrateur.','warning');return;}chosenPlate=fixed;}else{if(!candidates.length){toast('Aucune plaque ne correspond au gabarit : l’administrateur doit créer ou associer une plaque.','warning');return;}chosenPlate=choiceId?candidates.find(p=>p.id===choiceId):candidates.length===1?candidates[0]:null;if(!chosenPlate){chooseWorkOrderPlate(order,candidates,approvedPartner);return;}}}resetForm();linkedWorkOrder=order;const d=order.data;Listes.setValue('#fCat',d.category);applyCategoryUI(true);const values={fOF:order.mo||order.provisional_number,fRef:d.reference,fDes:d.designation,fClient:d.client,fTarget:d.target,fOrderDate:d.order_date,fCut:d.cut||(chosenPlate?chosenPlate.largeur_etiquette+'X'+chosenPlate.hauteur_etiquette:''),fEtqParBob:d.labels,fRibbonLength:d.ribbon_length,fRibbonCutWidth:d.ribbon_width,fCardsPerPack:d.cards_per_pack,preparationBoxType:d.box_type,preparationBoxCapacity:d.capacity,fFinishedWeight:d.weight,fRibbonDiameter:d.diameter||d.diametre_bobine,enteredMotherMaterial:d.material,enteredMotherWidth:d.material_width};for(const [id,v]of Object.entries(values))if(by(id))by(id).value=v??'';if(d.unit)Listes.setValue('#fUni',d.unit);const plateId=chosenPlate?.id||state.plaques.find(p=>String(p.id).toUpperCase()===String(d.plate||'').toUpperCase())?.id||d.plate;refreshProductionPlaques(plateId,true);if(plateId)by('fPlaque').value=plateId;sync();for(const [id,v]of Object.entries(values))if(by(id))by(id).value=v??'';if(d.category==='CARTE PVC'){by('fPvcRfid').checked=Boolean(d.pvc?.rfid);by('fPvcPrinted').checked=Boolean(d.pvc?.printed);pvcPreparation.set(d.pvc);pvcPreparation.lock(true);sync();}by('workOrderClientType').textContent=d.client_type==='REVENDEUR'?'Revendeur':'Client final';by('linkedWorkOrderInfo').hidden=false;by('linkedWorkOrderInfo').querySelector('strong').textContent=(order.mo||order.provisional_number)+(order.mo?'':' — PROVISOIRE');lockWorkOrderFields();by('productionCategoryChoice')?.close();wizardStep=['ETQ','RUBAN'].includes(category())?2:1;applyWizardStep();renderSources();by('productionCreateEditor').open=true;by('productionCreateEditor').scrollIntoView({block:'start',behavior:'smooth'});}
 window.startNewProduction=startNewProduction;
 document.addEventListener('click',ev=>{const link=ev.target.closest('a[href="#productionCreateEditor"]');if(link){ev.preventDefault();ev.stopImmediatePropagation();startNewProduction();}},true);
 document.addEventListener('click',ev=>{const summary=ev.target.closest('#productionCreateEditor>summary');if(summary&&!by('fCat').value&&!by('productionCreateEditor').open){ev.preventDefault();startNewProduction();}},true);

 function materialRecords(){const records=new Map();const add=(orderId,mo,cat,source,lots=[],status='Préparation')=>{const entry=source.entered||{},number=entry.number||'',designation=entry.material||'',width=Number(entry.width)||0,length=Number(entry.length)||0;if(!number&&!designation)return;const key=JSON.stringify([orderId,source.id,number,designation,width,length]);if(!records.has(key))records.set(key,{number,designation,width,length,mos:new Set(),lots:new Set(),categories:new Set(),status});const row=records.get(key);if(mo)row.mos.add(mo);for(const lot of lots)if(lot)row.lots.add(lot);row.categories.add(['ETQ','RFID','RUBAN','PVC','TAG'].includes(cat)?cat:LTColis.categoryId(cat)||'other');if(status==='Validée')row.status=status;};
 for(const p of preparations){const d=p.details.form_recipe,all=(d.packing_plan?.lots||p.plan?.lots||[]).map(x=>x.lot);for(const source of d.sources||[])add(p.id,p.of_numero,p.category,source.entered?source:traceSource(source,p.id),source.lot?[source.lot]:all);for(const [i,l]of(d.core?.pvc?.layers||[]).entries())add(p.id,p.of_numero,'PVC',{id:'layer-'+i,entered:{number:l.number,material:l.material}},all);}
 for(const lot of state.lots){const snap=lot.manufacturing_trace;if(!snap?.details?.form_recipe)continue;const d=snap.details.form_recipe,all=(lot.lots_tracabilite||[]).map(x=>x.numero);for(const source of d.sources||[]){if(['ETQ','RUBAN'].includes(snap.category)&&!(snap.plan?.material||[]).some(x=>x.id===source.id&&x.consumed>0))continue;add(lot.manufacturing_order_id,lot.of_numero,lot.categorie,source,source.lot?[source.lot]:all,'Validée');}for(const[i,l]of(d.core?.pvc?.layers||[]).entries())add(lot.manufacturing_order_id,lot.of_numero,'PVC',{id:'layer-'+i,entered:{number:l.number,material:l.material}},all,'Validée');}return [...records.values()];}
 function useMaterialNumber(){by('enteredMotherMaterial').readOnly=false;by('enteredMotherWidth').readOnly=false;}
 renderBobinesView=function(){const body=by('bobineRows');if(!body)return;const view=by('view_bobines');view.querySelector('h3+p').textContent='Historique des matières déclarées par production';view.querySelector('button[onclick="openBobineModal()"]').hidden=true;by('kBobTotal').closest('section').hidden=true;by('fltBobStat_dispo').parentElement.hidden=true;by('searchBobine').placeholder='Rechercher un numéro, une désignation, un MO ou un lot';const table=body.closest('table');table.style.minWidth='700px';table.querySelector('thead').innerHTML='<tr><th>N° bobine / matière</th><th>Matière utilisée</th><th>Laize (mm)</th><th>Longueur déclarée (m)</th><th>MO</th><th>Lots fabriqués</th></tr>';const q=by('searchBobine').value.toUpperCase();const records=materialRecords().flatMap(m=>[...(m.categories.size?m.categories:new Set(['other']))].map(c=>({...m,categorie:LTColis.CATEGORIES.find(x=>x.id===c)?.label||'Autres'}))).filter(m=>[m.number,m.designation,...m.mos,...m.lots].join(' ').toUpperCase().includes(q)).sort((a,b)=>a.number.localeCompare(b.number,'fr',{numeric:true}));const groups=LTColis.referenceSections(records);body.innerHTML=groups.map(g=>'<tr class="category-section" data-material-category="'+g.id+'"><th colspan="6" style="--category-color:'+g.color+'"><i class="fa-solid '+g.icon+'"></i>'+esc(g.label)+' · '+g.items.length+'</th></tr>'+g.items.map(m=>'<tr><td class="p-3 font-bold">'+esc(m.number)+'<small style="display:block">'+esc(m.status)+'</small></td><td class="p-3">'+esc(m.designation)+'</td><td class="p-3">'+(m.width||'—')+'</td><td class="p-3">'+(m.length||'—')+'</td><td class="p-3">'+esc([...m.mos].join(' · ')||'—')+'</td><td class="p-3">'+esc([...m.lots].join(' · ')||'—')+'</td></tr>').join('')).join('')||'<tr><td colspan="6" class="p-4">Aucune matière correspondante.</td></tr>';if(by('btnNewBobineQuick'))by('btnNewBobineQuick').hidden=true;};
 function setupWizard(){
  const fields=by('productionFields');
  const nav=document.createElement('nav');nav.id='preparationWizardNav';nav.className='prep-stepper';nav.setAttribute('aria-label','Préparation de production');nav.innerHTML=['Production','Matière','Répartition'].map((name,i)=>'<button type="button" data-wizard-step="'+(i+1)+'"><span>'+(i+1)+'</span><b>'+name+'</b></button>').join('');fields.prepend(nav);
  const production=document.createElement('section');production.dataset.wizardStage='1';production.id='wizardProduction';fields.append(production);production.append(by('productionIdentity'),by('preparationTechnicalDetails'),by('preparationPlannedQuantity'));
  const info=document.createElement('p');info.id='linkedWorkOrderInfo';info.hidden=true;info.className='production-block';info.innerHTML='MO préparé : <strong></strong> · <span id="workOrderClientType"></span>';fields.insertBefore(info,nav);const identity=by('productionIdentity');identity.open=true;identity.querySelector('summary').hidden=true;
  const pvcBlock=document.createElement('section');pvcBlock.id='preparationPVCBlock';pvcBlock.className='production-block';pvcBlock.innerHTML='<h4>Composition des cartes PVC</h4><div id="preparationPVCComposition"></div>';pvcBlock.dataset.wizardStage='2';fields.append(pvcBlock);pvcPreparation=LTManufacturing.pvcEditor(by('preparationPVCComposition'));
  const material=by('productionTracePanel');material.dataset.wizardStage='2';material.hidden=true;fields.append(material);by('toggleProductionTrace').hidden=true;
  const allocation=document.createElement('section');allocation.id='wizardAllocation';allocation.dataset.wizardStage='3';allocation.className='production-block';allocation.hidden=true;fields.append(allocation);allocation.innerHTML='<h4>Répartition des lots et cartons</h4><div id="wizardMetrics" class="prep-metrics"></div>';
  allocation.append(by('fStartingLot').closest('label'),by('preparationMotherRows').closest('div[style]'),by('preparationCalculation'),by('preparationBoxType').closest('.production-subgrid'),by('calculatePreparationPacking'),by('preparationPackingResult'),by('productBatchRows').parentElement);
  const weight=document.createElement('label');weight.className='lbl';weight.innerHTML='Poids d’une bobine finie (kg)<input id="fFinishedWeight" class="inp" type="number" min="0" step="0.001">';by('preparationBoxType').closest('.production-subgrid').append(weight);
  const ribbonDiameter=document.createElement('label');ribbonDiameter.id='productionRibbonDiameter';ribbonDiameter.className='lbl';ribbonDiameter.innerHTML='Diamètre de la bobine (mm)<input id="fRibbonDiameter" class="inp" type="number" min="0.01" step="0.01">';by('productionDetailsGrid').append(ribbonDiameter);
  by('fRibbonCutWidth').closest('label').id='productionRibbonCutWidth';by('productionDetailsGrid').append(by('fRibbonCutWidth').closest('label'));
  const perDrop=by('fRibbonDrops');perDrop.type='number';perDrop.min=1;perDrop.readOnly=false;perDrop.removeAttribute('oninput');perDrop.closest('label').firstChild.textContent='Nombre de bobines filles par drop';perDrop.closest('label').id='productionRibbonPerDrop';by('productionDetailsGrid').prepend(perDrop.closest('label'));
  by('fRibbonWidth').closest('label').hidden=true;by('ribbonDropFields').hidden=true;
  by('productionDetailsGrid').append(by('productionRibbonLength'),by('productionRibbonCutWidth'),ribbonDiameter,weight);
  const tare=document.createElement('label');tare.className='lbl';tare.innerHTML='Poids du carton vide (kg, facultatif)<input id="fEmptyBoxWeight" class="inp" type="number" min="0" step="0.001">';weight.after(tare);for(const id of ['fFinishedWeight','fEmptyBoxWeight'])by(id).addEventListener('input',showCalculation);
  const materialField=document.createElement('label');materialField.className='lbl';materialField.innerHTML='Matière<input id="enteredMotherMaterial" class="inp" list="knownPreparationMaterials"><datalist id="knownPreparationMaterials"></datalist>';by('enteredMotherNumber').closest('.production-subgrid').prepend(materialField);
  const rawGrid=by('enteredMotherNumber').closest('.production-subgrid');
  const ribbonKind=document.createElement('label');ribbonKind.id='enteredRibbonKindField';ribbonKind.className='lbl';ribbonKind.innerHTML='Matière<select id="enteredRibbonKind" class="inp"><option value="">— Choisir —</option><option value="CIRE">CIRE</option><option value="CIRE RESINE">CIRE RÉSINE</option><option value="RESINE">RÉSINE</option></select>';rawGrid.prepend(ribbonKind);
  const jumboState=document.createElement('label');jumboState.id='enteredJumboStateField';jumboState.className='lbl';jumboState.innerHTML='Jumbo<select id="enteredJumboState" class="inp"><option value="NEUF">NEUF</option><option value="ENTAME">ENTAMÉ</option></select>';rawGrid.append(jumboState);
  by('enteredMotherNumber').placeholder='Facultatif : demandé à la validation';by('enteredMotherMaterial').addEventListener('input',()=>{renderEntames()});by('enteredMotherMaterial').addEventListener('change',()=>{renderEntames()});setTimeout(()=>{renderEntames()},1500);by('enteredMotherNumber').addEventListener('input',useMaterialNumber);by('enteredMotherNumber').addEventListener('change',useMaterialNumber);by('enteredMotherNumber').setAttribute('list','knownMaterialNumbers');const numbers=document.createElement('datalist');numbers.id='knownMaterialNumbers';by('enteredMotherNumber').after(numbers);by('preparationMotherSelect').closest('details').hidden=true;const balance=document.createElement('div');balance.id='preparationMaterialBalance';balance.className='prep-balance';balance.setAttribute('role','status');by('preparationMothers').prepend(balance);for(const id of ['enteredMotherLength','enteredMotherWidth'])by(id).addEventListener('input',()=>{sync();updateMaterialBalance();});
  const summary=document.createElement('div');summary.id='wizardMotherSummary';summary.className='prep-mother-summary';by('preparationMothers').append(summary);
  const saved=by('supplierAdministration'),savedPicker=by('preparationMotherSelect').closest('details');for(const block of [saved,savedPicker]){if(!block)continue;const button=block.querySelector('summary');if(button){const label=document.createElement('h4');label.textContent=button.textContent;button.replaceWith(label);}block.open=true;const flat=document.createElement('section');flat.id=block.id;flat.className=block.className;flat.hidden=block.hidden;flat.append(...block.childNodes);block.replaceWith(flat);}
  const validation=by('productionValidationDetails');validation.querySelector('summary').hidden=true;validation.hidden=true;fields.append(validation);
  const footer=document.createElement('div');footer.id='wizardFooter';footer.className='prep-footer';footer.innerHTML='<button type="button" id="wizardBack" class="btn btn-secondary">Retour</button><button type="button" id="wizardNext" class="btn btn-primary">Suivant</button><button type="button" id="saveAndPrintPreparation" class="btn btn-primary">Enregistrer et imprimer</button>';fields.append(footer);footer.append(by('btnSave'),by('btnValidatePreparation'),by('btnDeletePreparation'));
  by('wizardBack').onclick=()=>goWizardStep(wizardStep-1);by('wizardNext').onclick=()=>goWizardStep(wizardStep+1);nav.onclick=ev=>{const button=ev.target.closest('[data-wizard-step]');if(button)goWizardStep(Number(button.dataset.wizardStep));};
  by('saveAndPrintPreparation').onclick=()=>{if(busy)return;if(!by('preparationPackingResult').querySelector('.carton-range-table')){toast('Complétez la répartition avant de l’imprimer.','warning');return;}const popup=window.open('','_blank');run(async()=>{try{const saved=await savePreparation(false);if(saved)printPreparationCartons(popup);else popup?.close();}catch(error){popup?.close();throw error;}});};
  by('btnValidatePreparation').onclick=()=>run(()=>savePreparation(true));by('calculatePreparationPacking').hidden=true;
 }
 function goWizardStep(step){
  
  if(step>wizardStep&&wizardStep===1){for(const id of ['fOF','fRef','fCat','fTarget'])if(!by(id).value.trim()){toast('Complétez les informations de production.','warning');by(id).focus();return;}}
  if(step>wizardStep&&wizardStep===1&&category()==='ETQ'&&!by('fPlaque').value){toast('Choisissez une plaque parmi celles correspondant au gabarit.','warning');by('fPlaque').focus();return;}
  
  if(step>wizardStep&&step===3&&category()!=='PVC'&&!sources.length){toast('Ajoutez la matière première.','warning');return;}
  if(step===3&&['ETQ','RUBAN'].includes(category())){const result=updateMaterialBalance();if(!result?.enough){toast('Matière insuffisante : complétez la matière avant de continuer.','warning');return;}}
  wizardStep=Math.max(1,Math.min(3,step));applyWizardStep();if(wizardStep===3)renderSources();by('preparationWizardNav').scrollIntoView({block:'start',behavior:'smooth'});
 }
 function applyWizardStep(){
  document.querySelectorAll('[data-wizard-stage]').forEach(stage=>stage.hidden=Number(stage.dataset.wizardStage)!==wizardStep);
  by('preparationWizardNav').querySelectorAll('[data-wizard-step]').forEach(button=>{const n=Number(button.dataset.wizardStep);button.classList.toggle('active',n===wizardStep);button.classList.toggle('complete',n<wizardStep);button.setAttribute('aria-current',n===wizardStep?'step':'false');});
  by('preparationPVCBlock').hidden=category()!=='PVC'||wizardStep!==2;by('productionTracePanel').hidden=category()==='PVC'||wizardStep!==2;
  by('wizardBack').hidden=wizardStep===1;by('wizardNext').hidden=wizardStep===3;by('btnSave').hidden=true;for(const id of ['saveAndPrintPreparation','btnValidatePreparation'])by(id).hidden=wizardStep!==3;by('productionValidationDetails').hidden=wizardStep!==3;by('productionValidationDetails').open=wizardStep===3;
 }
 function refreshMotherSummary(){const target=by('wizardMotherSummary');if(!target)return;target.innerHTML=sources.length?'<h4>'+sources.length+' bobine(s) mère(s)</h4>'+sources.map(s=>{const b=motherOf(s.id);return '<div><b>'+esc(b.numero_bobine)+'</b><span>'+esc(b.matiere||'')+' · '+Number(b.laize_mm)+' mm · '+remaining(s.id).toLocaleString('fr-FR')+' m</span></div>';}).join(''):'<p>Aucune matière ajoutée.</p>';by('knownPreparationMaterials').innerHTML=[...new Set(materialRecords().map(b=>b.designation).filter(Boolean))].sort().map(n=>'<option value="'+esc(n)+'"></option>').join('');}
 function updateWizardMetrics(plan,d){by('wizardMetrics').dataset.produced=plan.produced;const boxes=d.packing.capacity>0?LTManufacturing.cartons(plan.lots,d.packing.capacity,true):[];by('wizardMetrics').innerHTML=[[category()==='PVC'?'Unités fabriquées':'Bobines finies',plan.produced],['Lots',plan.lots.length],['Cartons',boxes.length||'—'],['Poids net',d.packing.unit_weight>0?(Math.round(plan.produced*d.packing.unit_weight*1000)/1000).toLocaleString('fr-FR')+' kg':'—']].map(([label,value])=>'<div><small>'+label+'</small><b>'+value+'</b></div>').join('');}
 function pendingMaterialTarget(){const previous=active?state.lots.filter(l=>l.manufacturing_order_id===active.id).reduce((n,l)=>n+Number(l.quantite_produite),0):0;return Math.max(0,Number(by('fTarget').value)-previous);}
 function assessMaterial(){const data=recipe(),target=pendingMaterialTarget();if(!['ETQ','RUBAN'].includes(data.category)||target<1)return null;return LTManufacturing.assess({...data.config,target},sources.filter(s=>remaining(s.id)>0).map(s=>{const b=motherOf(s.id);return {...s,number:b.numero_bobine,width:b.laize_mm,available:remaining(s.id)};}));}
 function updateMaterialBalance(){const box=by('preparationMaterialBalance');if(!box)return null;try{const result=assessMaterial();if(!result){box.textContent='';return null;}const fmt=n=>Number(n).toLocaleString('fr-FR',{maximumFractionDigits:3});box.dataset.enough=String(result.enough);box.dataset.missingMetres=result.missingMetres??'';box.classList.toggle('is-ready',result.enough);box.classList.toggle('is-missing',!result.enough);box.innerHTML='<div><small>Besoin théorique</small><b>'+(result.requiredMetres!==null?fmt(result.requiredMetres)+' m':'Drops complets')+'</b></div><div><small>Matière ajoutée</small><b>'+fmt(result.availableMetres)+' m</b></div><div><small>'+ (result.enough?'Matière suffisante':'Reste à ajouter')+'</small><b>'+(result.enough?'Prête':result.missingMetres!==null?fmt(result.missingMetres)+' m':fmt(result.missingUnits)+' rubans')+'</b></div>';
  if(!result.enough&&result.missingMetres!==null&&Number(by('enteredMotherLength').value)>0)box.innerHTML+='<p>'+Math.ceil(result.missingMetres/Number(by('enteredMotherLength').value))+' bobine(s) supplémentaire(s) de '+fmt(by('enteredMotherLength').value)+' m.</p>';return result;
 }catch(error){box.className='prep-balance is-missing';box.textContent=error.message;return {enough:false,error:error.message};}}
 function removeUnusedMothers(){try{const result=assessMaterial();if(!result?.enough||!result.unusedIds.length)return 0;const unused=new Set(result.unusedIds);sources=sources.filter(s=>!unused.has(s.id));toast(result.unusedIds.length+' bobine(s) mère(s) superflue(s) exclue(s) de la préparation.','warning');return result.unusedIds.length;}catch(error){return 0;}}
 function consumedHere(id,orderId=active?.id){if(!orderId)return 0;return state.lots.filter(l=>l.manufacturing_order_id===orderId).reduce((n,l)=>n+(l.manufacturing_trace?.plan?.material||[]).filter(m=>m.id===id).reduce((q,m)=>q+Number(m.consumed||0),0),0);}
 function traceSource(source,orderId=active?.id){if(source.entered)return structuredClone(source);const b=state.bobines.find(b=>b.id===source.id);if(!b)return {...source};return {...source,entered:{number:b.numero_bobine||'',material:b.matiere||'',supplier:b.fournisseur||'',width:Number(b.laize_mm),length:Math.max(0,...state.lots.filter(l=>l.manufacturing_order_id===orderId).flatMap(l=>(l.manufacturing_trace?.plan?.material||[]).filter(m=>m.id===source.id).map(m=>Number(m.available)||0)))||Number(b.lineaire_restant_m)+consumedHere(source.id,orderId)}};}
 function motherOf(id){const entry=sources.find(s=>s.id===id)?.entered;return entry?{id,numero_bobine:(entry.number&&!/^A-DECLARER-/.test(entry.number)?entry.number:'À déclarer'),fournisseur:entry.supplier,matiere:entry.material||'',laize_mm:entry.width,lineaire_restant_m:entry.length}:state.bobines.find(b=>b.id===id)||null;}
 function remaining(id){const entry=sources.find(s=>s.id===id)?.entered;return entry?Math.max(0,Number(entry.length)-consumedHere(id)):Number(motherOf(id)?.lineaire_restant_m||0);}
 function addSelectedMother(){
  const select=by('preparationMotherSelect'),id=select.value;
  if(!id){const message=select.options.length>1?'Choisissez une bobine mère dans la liste avant de cliquer sur Ajouter.':'Aucune bobine mère disponible. Enregistrez-la avec Nouvelle bobine mère.';by('preparationCalculation').textContent=message;toast(message,'warning');select.focus();return;}
  const index=sources.findIndex(s=>s.id===id);
  if(index>=0){const message='Cette bobine mère est déjà ajoutée.';by('preparationCalculation').textContent=message;toast(message,'warning');by('preparationMotherRows').querySelector('[data-prep-lot="'+index+'"]').focus();return;}
  const mother=state.bobines.find(b=>b.id===id);
  if(!mother||remaining(id)<=0){toast('Bobine mère indisponible. Actualisez les données.','warning');return;}
  let lot='';const previous=sources.at(-1)?.lot,match=/^(.*-)([0-9]{4})$/.exec(previous||'');
  if(match&&Number(match[2])<9999)lot=match[1]+String(Number(match[2])+1).padStart(4,'0');
  sources.push(traceSource({id,lot}));sources.sort((a,b)=>remaining(a.id)-remaining(b.id));renderSources();
  by('preparationMothers').open=true;const added=sources.findIndex(s=>s.id===id);if(added<0)return;by('preparationMotherRows').querySelector('[data-prep-lot="'+added+'"]').focus();
  toast('Bobine mère ajoutée : '+mother.numero_bobine+'.','success');
 }
 function renderSuppliers(){
  const select=by('enteredMotherSupplier');if(!select)return;const current=select.value;
  select.innerHTML='<option value="">— Choisir —</option>'+suppliers.filter(s=>s.active).sort((a,b)=>a.name.localeCompare(b.name,'fr')).map(s=>'<option value="'+esc(s.name)+'">'+esc(s.name)+'</option>').join('');select.value=current;
  by('supplierAdministration').hidden=!state.isAdmin;
  by('supplierAdminRows').innerHTML='<table class="w-full text-xs mt-2"><tbody>'+suppliers.slice().sort((a,b)=>a.name.localeCompare(b.name,'fr')).map(s=>'<tr><td class="p-2">'+esc(s.name)+'</td><td>'+ (s.active?'Actif':'Inactif')+'</td><td><button type="button" class="btn btn-secondary" data-supplier-action="edit" data-id="'+esc(s.id)+'">Renommer</button><button type="button" class="btn btn-secondary" data-supplier-action="toggle" data-id="'+esc(s.id)+'">'+(s.active?'Désactiver':'Activer')+'</button></td></tr>').join('')+'</tbody></table>';
 }
 async function saveSupplier(toggle=null){
  if(!state.isAdmin)throw Error('Gestion réservée à l’administrateur.');
  const name=toggle?toggle.name:by('supplierAdminName').value.trim().toUpperCase();if(!name)throw Error('Nom du fournisseur obligatoire.');
  const existing=suppliers.find(s=>s.id===supplierEditId),result=await state.sb.rpc('lt_mfg_save_supplier',{p_id:toggle?.id||supplierEditId,p_name:name,p_active:toggle?!toggle.active:existing?.active??true});if(result.error)throw result.error;
  supplierEditId=null;by('supplierAdminName').value='';suppliers=await readLogiTrakRows(state.sb,'lt_mfg_suppliers');renderSuppliers();toast('Fournisseur enregistré.','success');
 }
 function addEnteredMothers(){
  const supplier=by('enteredMotherSupplier').value,number=by('enteredMotherNumber').value.trim().toUpperCase(),width=Number(by('enteredMotherWidth').value),length=Number(by('enteredMotherLength').value),count=Number(by('enteredMotherCount').value);
  const fail=message=>{by('preparationCalculation').textContent=message;toast(message,'warning');};

  if(!Number.isFinite(width)||width<=0||!Number.isFinite(length)||length<=0)return fail('Saisissez la laize et la longueur de matière par bobine.');
  const restRaw=by('enteredMotherRemaining')?by('enteredMotherRemaining').value:'',rest=restRaw===''?null:Number(restRaw);
  if(rest!==null&&(!Number.isFinite(rest)||rest<=0||rest>length))return fail('La quantité restante doit être supérieure à 0 et ne pas dépasser la longueur totale.');
  const avail=rest===null?length:rest;
  if(!Number.isSafeInteger(count)||count<1||count+sources.length>500)return fail('Nombre entier de bobines requis, dans la limite de 500.');
  if(!by('enteredMotherMaterial').value.trim())return fail('Saisissez la matière utilisée (le numéro de bobine sera demandé à la validation).');
  if(category()==='RUBAN'&&!by('enteredRibbonKind').value)return fail('Choisissez la matière du ruban.');
  const createdIds=[];for(let i=0;i<count;i++){let lot='';const previous=sources.at(-1)?.lot,match=/^(.*-)([0-9]{4})$/.exec(previous||'');if(match&&Number(match[2])<9999)lot=match[1]+String(Number(match[2])+1).padStart(4,'0');const id=crypto.randomUUID();createdIds.push(id);sources.push({id,lot,trace:{supplier_lot:''},entered:{number:number||('A-DECLARER-'+id.replace(/-/g,'').slice(0,8).toUpperCase()),supplier,width,length:avail,initial_length:length,...(category()==='RUBAN'?{material_type:by('enteredRibbonKind').value,jumbo_state:by('enteredJumboState').value}:{}),material:by('enteredMotherMaterial').value.trim().toUpperCase()}});}
  sources.sort((a,b)=>remaining(a.id)-remaining(b.id));renderSources();by('enteredMotherNumber').value='';if(by('enteredMotherRemaining'))by('enteredMotherRemaining').value='';const kept=createdIds.filter(id=>sources.some(s=>s.id===id)).length;if(kept)toast(kept+' bobine(s) mère(s) ajoutée(s) à la préparation.','success');
 }
 const productionMachines=()=>traceMachines.filter(m=>m.etat==='En service'&&!m.imprimante_ap&&Array.isArray(m.categories_production)&&m.categories_production.includes(category()));
 function fillMachines(){const select=by('fMachineFab');if(!select)return;const current=select.value,names=[...new Set(productionMachines().map(m=>m.nom))];select.innerHTML='<option value="">'+(names.length?'— Choisir —':'Aucune machine compatible : à définir par l’administrateur')+'</option>'+names.map(n=>'<option value="'+esc(n)+'">'+esc(n)+'</option>').join('');select.value=names.includes(current)?current:'';}

 function fillMothers(){if(by('knownMaterialNumbers'))by('knownMaterialNumbers').innerHTML=[...new Set(materialRecords().map(m=>m.number))].map(n=>'<option value="'+esc(n)+'"></option>').join('');const select=by('preparationMotherSelect');if(!select)return;const selected=select.value,ref=ficheOf(by('fRef').value),material=String(ref?.matiere||'').toUpperCase(),ribbon=category()==='RUBAN';let candidates=state.bobines.filter(b=>remaining(b.id)>0&&!['REBUT','EPUISEE'].includes(b.statut));const matching=candidates.filter(b=>(!b.famille||(ribbon?/TTR|RUBAN/i.test(b.famille):!/TTR|RUBAN/i.test(b.famille)))&&(!material||String(b.matiere||'').toUpperCase().includes(material)));if(matching.length)candidates=matching;candidates.sort((a,b)=>remaining(a.id)-remaining(b.id));select.innerHTML='<option value="">— Choisir —</option>'+candidates.map(b=>'<option value="'+esc(b.id)+'">'+esc(b.numero_bobine)+' · '+esc(b.matiere)+' · '+Number(b.laize_mm)+' mm · '+remaining(b.id).toLocaleString('fr-FR')+' m</option>').join('');select.value=selected;}
 function assignAutomaticLots(restart=false){
  if(!['ETQ','RUBAN'].includes(category()))return;const raw=by('fStartingLot').value.trim(),prefix=productBatchPrefix();by('startingLotPrefix').textContent=prefix;
  if(!prefix||!/^[0-9]{4}$/.test(raw)||Number(raw)<1){return;}
  if(active?.status==='PARTIELLE'&&restart){toast('Numéros conservés après une validation partielle.','warning');return;}
  let next=Number(raw);if(!restart){next=Math.max(next,...sources.filter(s=>s.lot?.startsWith(prefix)).map(s=>Number(s.lot.slice(-4))+1));}
  for(const source of sources){if(!restart&&source.lot)continue;if(next>9999){toast('La numérotation dépasse 9999.','warning');break;}source.lot=prefix+String(next++).padStart(4,'0');}
 }
 function traceSelect(list,current,field,index,label){const values=[...new Set([current,...list].filter(Boolean))];return '<select class="inp" style="min-width:130px" aria-label="'+label+'" data-trace-field="'+field+'" data-source-index="'+index+'"><option value="">— Choisir —</option>'+values.map(v=>'<option value="'+esc(v)+'" '+(v===current?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select>';}
 function renderSources(){
  if(by('fRibbonDiameter'))sync();
  removeUnusedMothers();assignAutomaticLots();
  const automatic=['ETQ','RUBAN'].includes(category()),table=by('preparationMotherRows').closest('table');by('fStartingLot').closest('label').hidden=!automatic;table.querySelector('thead').innerHTML=category()==='RUBAN'?'<tr><th>N° lot</th><th>Référence</th><th>Matière</th><th>Désignation</th><th>Fournisseur</th><th>Lot matière</th><th>Laize jumbo (mm)</th><th>Bobines fabriquées</th><th></th></tr>':automatic?'<tr><th>N° lot</th><th>Référence</th><th>Plaque</th><th>Fournisseur</th><th>Matière</th><th>Lot matière</th><th>Laize (mm)</th><th>Étiquettes / m²</th><th>Bobines fabriquées</th><th>Client</th><th></th></tr>':'<tr><th>N° bobine / matière</th><th>Matière utilisée</th><th>Laize (mm)</th><th>Longueur déclarée (m)</th><th>Lot matière</th><th></th></tr>';
  const plate=state.plaques.find(p=>p.id===by('fPlaque').value),reference=by('fRef').value,client=by('fClient').value,fiche=ficheOf(reference);
  by('preparationMotherRows').innerHTML=sources.map((source,i)=>{
   const b=motherOf(source.id),t=source.trace||{},field=(key,value)=>'<input class="inp" style="min-width:140px" aria-label="'+key+'" '+(key==='material'&&source.entered?'readonly ':'')+'data-trace-field="'+key+'" data-source-index="'+i+'" value="'+esc(value)+'">';
   if(category()==='RUBAN')return '<tr><td class="p-2"><input class="inp" style="min-width:130px" aria-label="Lot de production" readonly data-prep-lot="'+i+'" value="'+esc(source.lot)+'"></td><td>'+esc(reference)+'</td><td>'+esc(source.entered?.material_type||'—')+'</td><td>'+esc(b?.matiere||'')+'</td><td>'+esc(b?.fournisseur||'—')+'</td><td>'+field('supplier_lot',t.supplier_lot||'')+'</td><td>'+Number(b?.laize_mm||0)+'</td><td class="font-bold" data-finished-quantity="'+i+'">—</td><td class="p-2 whitespace-nowrap">'+['up','down','remove'].map((a,j)=>'<button type="button" class="btn btn-secondary" data-prep-action="'+a+'" data-index="'+i+'">'+['↑','↓','Retirer'][j]+'</button>').join('')+'</td></tr>';
   if(!automatic)return '<tr><td>'+esc(b?.numero_bobine)+'</td><td>'+esc(b?.matiere)+'</td><td>'+Number(b?.laize_mm||0)+'</td><td>'+Number(source.entered?.length||0)+'</td><td>'+field('supplier_lot',t.supplier_lot||'')+'</td><td><button type="button" class="btn btn-secondary" data-prep-action="remove" data-index="'+i+'">Retirer</button></td></tr>';
   return '<tr><td class="p-2"><input class="inp" style="min-width:140px" aria-label="Lot de production" readonly data-prep-lot="'+i+'" value="'+esc(source.lot)+'"></td><td>'+esc(reference)+'</td><td>'+esc(plate?.code_plaque||'')+'</td><td>'+esc(b?.fournisseur||'')+'</td><td>'+field('material',t.material||b?.matiere||fiche?.matiere||'')+'</td><td>'+field('supplier_lot',t.supplier_lot||'')+'</td><td>'+Number(b?.laize_mm||0)+'</td><td>'+(()=>{const result=LTManufacturing.labelYield(plate,b?.laize_mm);return result&&result.valid?result.perM2:'—';})()+'</td><td class="font-bold" data-finished-quantity="'+i+'">—</td><td>'+esc(client)+'</td><td class="p-2 whitespace-nowrap">'+['up','down','remove'].map((a,j)=>'<button type="button" class="btn btn-secondary" data-prep-action="'+a+'" data-index="'+i+'">'+['↑','↓','Retirer'][j]+'</button>').join('')+'</td></tr>';
  }).join('');refreshMotherSummary();showCalculation();updateMaterialBalance();
 }
 function recipe(){
  const cat=category(),plate=state.plaques.find(p=>p.id===by('fPlaque').value),cut=parseCut(by('fCut').value),fiche=ficheOf(by('fRef').value)||{},num=id=>Number(by(id)?.value)||0;
  const core={matiere:[...new Set(sources.map(s=>s.entered?.material).filter(Boolean))].join(' · '),laize_matiere_mm:sources.length&&new Set(sources.map(s=>Number(s.entered?.width))).size===1?Number(sources[0].entered?.width):null,mandrin:linkedWorkOrder?.data.core||active?.details?.form_recipe?.core?.mandrin||'',laize_mandrin_mm:linkedWorkOrder?.data.core_width||active?.details?.form_recipe?.core?.laize_mandrin_mm||null,demandeur:linkedWorkOrder?.data.requester||active?.details?.form_recipe?.core?.demandeur||'',mode_demande:linkedWorkOrder?.data.request_channel||active?.details?.form_recipe?.core?.mode_demande||'',date_demande:linkedWorkOrder?.data.request_date||active?.details?.form_recipe?.core?.date_demande||null,client_type:linkedWorkOrder?.data.client_type||active?.details?.form_recipe?.core?.client_type||null,poids_bobine:num('fFinishedWeight'),diametre_bobine:cat==='RUBAN'?num('fRibbonDiameter'):null,poids_carton_vide:num('fEmptyBoxWeight'),of_numero:by('fOF').value.trim().toUpperCase(),reference:by('fRef').value.trim().toUpperCase(),client:(by('fClient').value.trim()||'STOCK').toUpperCase(),categorie:by('fCat').value,designation:by('fDes').value.trim().toUpperCase(),type_produit:cat==='PVC'?'CARTE_PVC':cat==='RUBAN'?'RUBAN':'ETIQUETTE',unite:by('fUni').value||'BOBINE',gabarit:by('fCut').value.trim().toUpperCase(),etq_par_bobine:num('fEtqParBob'),plaque_id:by('fPlaque').value||null,lineaire_par_bobine_m:num('fRibbonLength'),cartes_par_paquet:num('fCardsPerPack')||100,pvc_rfid:by('fPvcRfid').checked,pvc_imprime:by('fPvcPrinted').checked,inlay:by('fInlay').value.trim().toUpperCase()};
  if(cat==='PVC'){core.pvc=pvcPreparation.get();core.pvc_rfid=core.pvc.rfid;core.pvc_imprime=core.pvc.printed;}
  const data={material_mode:'TRACE',work_order_id:linkedWorkOrder?.id||active?.details?.form_recipe?.work_order_id||null,category:cat,target:num('fTarget'),production_date:by('fDate').value,order_date:by('fOrderDate').value||active?.order_date||by('fDate').value,core,config:{category:cat,target:num('fTarget'),width:cat==='ETQ'?Number(plate?.largeur_etiquette||cut?.width):num('fRibbonCutWidth'),height:Number(plate?.hauteur_etiquette||cut?.height),gap:Number(plate?.entre_pose_avance??by('fCalcGap').value),labels:num('fEtqParBob'),lanes:cat==='RUBAN'?num('fRibbonDrops'):Number(plate?.nb_poses_front||by('fCalcPoses').value),edge:Number(plate?plateRowGap(plate):4),row_gap:Number(plate?plateRowGap(plate):4),side_margin:2,length:num('fRibbonLength')},packing:{unit_weight:num('fFinishedWeight'),tare:by('fEmptyBoxWeight').value.trim()===''?null:num('fEmptyBoxWeight'),type:by('preparationBoxType').value.trim().toUpperCase(),capacity:num('preparationBoxCapacity'),mixed:true},sources:sources.map(s=>({...s})),form_values:capture(),manual_batches:[...document.querySelectorAll('#productBatchRows > div')].map(row=>({number:row.querySelector('[data-batch="number"]')?.value||'',quantity:row.querySelector('[data-batch="quantity"]')?.value||''})),reference_parameters:fiche};
  data.packing_plan=active?.status==='PARTIELLE'?active.details.form_recipe.packing_plan:null;
  if(!data.packing_plan&&data.target>0&&['ETQ','RUBAN'].includes(cat)&&sources.length){try{const plan=LTManufacturing.calculate(data.config,sources.filter(s=>remaining(s.id)>0).map(s=>{const b=motherOf(s.id);return {...s,number:b.numero_bobine,width:b.laize_mm,available:remaining(s.id)};}));data.packing_plan={produced:plan.produced,lots:plan.lots,boxes:data.packing.capacity>0?LTManufacturing.cartons(plan.lots,data.packing.capacity,true):[],box_type:data.packing.type,unit_weight:data.packing.unit_weight,tare:data.packing.tare};}catch(error){/* Une préparation incomplète peut être enregistrée. */}}
  if(!data.packing_plan&&data.target>0&&['RFID','PVC','TAG'].includes(cat)){try{const plan=manualPreparationPlan(data.target);data.packing_plan={produced:plan.produced,lots:plan.lots,boxes:data.packing.capacity>0?LTManufacturing.cartons(plan.lots,data.packing.capacity,true):[],box_type:data.packing.type,unit_weight:data.packing.unit_weight,tare:data.packing.tare};}catch(error){/* Les lots manuels peuvent être complétés plus tard. */}}
  return data;
 }
 function manualPreparationPlan(target){const batches=readProductBatches(target),total=batches.reduce((sum,b)=>sum+(b.quantite||0),0);if(!batches.length||batches.some(b=>!b.quantite)||total!==target)throw Error('Affectez la quantité prévue aux lots pour afficher le colisage.');return {produced:total,lots:batches.map(b=>({lot:b.numero,quantity:b.quantite})),material:[],surplus:0};}
 function showCalculation(){
  const el=by('preparationCalculation'),result=by('preparationPackingResult');if(!el)return;result.innerHTML='';
  const automatic=['ETQ','RUBAN'].includes(category());if(category()!=='PVC'&&!sources.length){el.textContent='';return;}
  try{
   const d=recipe(),target=Number(by('fQty').value)||d.target;if(automatic&&sources.some(s=>!s.lot)){el.textContent='Saisissez le numéro de départ pour calculer les lots.';return;}
   if(!target||!by('fRef').value.trim()){el.textContent='Choisissez la référence et la quantité commandée pour calculer les lots et les cartons.';return;}
   const plan=automatic?LTManufacturing.calculate({...d.config,target},sources.filter(s=>remaining(s.id)>0).map(s=>{const b=motherOf(s.id);return {...s,number:b.numero_bobine,width:b.laize_mm,available:remaining(s.id)};})):manualPreparationPlan(target);
   for(let i=0;i<sources.length;i++){const source=sources[i],quantity=plan.lots.find(l=>l.lot===source.lot)?.quantity||0,cell=by('preparationMotherRows').querySelector('[data-finished-quantity="'+i+'"]'),status=by('preparationMotherRows').querySelector('[data-source-status="'+i+'"]');if(cell)cell.textContent=quantity;const done=state.lots.filter(l=>l.manufacturing_order_id===active?.id).flatMap(l=>l.lots_tracabilite||[]).filter(l=>l.numero===source.lot).reduce((n,l)=>n+Number(l.quantite||0),0);if(status)status.textContent=done>0?(done>=quantity?'Achevé':'En cours'):'Prévu';}
   updateWizardMetrics(plan,d);
   el.textContent=plan.produced.toLocaleString('fr-FR')+(['PVC','TAG'].includes(category())?' unités fabriquées · ':' bobines finies · ')+plan.lots.length+' lot(s)'+(plan.surplus?' · surplus : '+plan.surplus:'');
   result.innerHTML='';
   if(d.packing.capacity>0){const boxes=LTManufacturing.cartons(plan.lots,d.packing.capacity,true);result.innerHTML+='<section class="prep-cartons"><h4>Cartons prévus : '+boxes.length+'</h4><div style="overflow:auto">'+LTManufacturing.cartonTable(boxes,{unitWeight:d.packing.unit_weight,tare:d.packing.tare})+'</div></section>';}
   else result.innerHTML+='<p class="text-xs mt-2">Renseignez les bobines par carton si la fiche de référence ne les indique pas.</p>';
  }catch(error){el.textContent=error.message;}
 }
 function printPreparationCartons(existingPopup=null){
  const table=by('preparationPackingResult').querySelector('.carton-range-table');if(!table)return;
  const popup=existingPopup||window.open('','_blank');if(!popup){toast('Autorisez l’ouverture de la liste à imprimer.','warning');return;}
  popup.document.write('<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Liste des cartons</title><style>body{font:12px Arial;margin:24px;color:#172b43}table{border-collapse:collapse;width:100%}th,td{border:1px solid #b8c8d8;padding:8px;text-align:left}th{background:#e8f3fa}th,td{print-color-adjust:exact;-webkit-print-color-adjust:exact}tr{break-inside:avoid}h1{font-size:20px}</style></head><body><h1>Liste des cartons</h1><p>'+esc(by('fOF').value)+' · '+esc(by('fRef').value)+' · '+esc(by('fClient').value)+(Number(by('fFinishedWeight').value)>0?' · Poids net total : '+Number((Number(by('wizardMetrics').dataset.produced)||Number(by('fTarget').value))*Number(by('fFinishedWeight').value)).toLocaleString('fr-FR',{maximumFractionDigits:3})+' kg':'')+'</p>'+table.outerHTML+'</body></html>');popup.document.close();popup.focus();popup.print();
 }
 function sync(){
  ensureLayout();const isLegacy=legacy(),validationVisible=!by('productionValidationDetails').hidden;by('btnValidatePreparation').hidden=isLegacy;by('preparationValidationMode').hidden=isLegacy;by('btnCancelEdit').hidden=!isLegacy;by('preparationMothers').hidden=isLegacy||(Boolean(by('fCat').value)&&category()==='PVC');by('supplierAdministration').hidden=!state.isAdmin;by('cuttingBox').hidden=!isLegacy;
  by('btnDeletePreparation').hidden=isLegacy||Boolean(active&&(active.status!=='PREPARATION'||!authorized(active)));by('btnDeletePreparation').textContent=active?'Supprimer la préparation':'Annuler';
  by('productionValidationDetails').open=isLegacy;by('productionValidationDetails').hidden=!isLegacy;by('preparationWizardNav').hidden=isLegacy;if(isLegacy){document.querySelectorAll('[data-wizard-stage]').forEach(x=>x.hidden=false);by('btnSave').hidden=false;by('wizardNext').hidden=true;by('wizardBack').hidden=true;by('saveAndPrintPreparation').hidden=true;}else applyWizardStep();by('toggleProductionTrace').hidden=true;if(isLegacy)by('productionTracePanel').hidden=false;if(!isLegacy&&validationVisible&&wizardStep===3){by('productionValidationDetails').hidden=false;by('productionValidationDetails').open=true;}
  if(!isLegacy){by('formTitle').textContent='Préparer la production';by('btnSave').textContent='Enregistrer la préparation';by('lblQty').textContent='Quantité fabriquée';by('fQty').required=false;by('productionQuantityFields').parentElement.querySelector('h4').textContent='Quantités et validation';}
  by('fFinishedWeight').closest('label').firstChild.textContent=category()==='PVC'?'Poids unitaire (kg)':'Poids d’une bobine finie (kg)';by('preparationBoxCapacity').closest('label').firstChild.textContent=category()==='PVC'?'Unités par carton':'Bobines par carton';
  by('productBatchRows').parentElement.hidden=!isLegacy&&['ETQ','RUBAN'].includes(category());
  by('productionFields').querySelectorAll('input[placeholder]').forEach(el=>el.removeAttribute('placeholder'));
  const f=ficheOf(by('fRef').value);if(f&&by('preparationBoxCapacity').dataset.reference!==by('fRef').value){by('preparationBoxCapacity').value=f.qte_par_carton||'';by('preparationBoxType').value=f.type_carton||'';by('preparationBoxCapacity').dataset.reference=by('fRef').value;if(f.poids_bobine)by('fFinishedWeight').value=f.poids_bobine;if(f.poids_carton_vide!==null&&f.poids_carton_vide!==undefined)by('fEmptyBoxWeight').value=f.poids_carton_vide;if(f.matiere)by('enteredMotherMaterial').value=f.matiere;}
  by('preparationPVCBlock').hidden=category()!=='PVC'||wizardStep!==2;if(category()==='PVC'){pvcPreparation.reference(by('fRef').value);by('fPvcRfid').disabled=Boolean(linkedWorkOrder);by('fPvcPrinted').disabled=Boolean(linkedWorkOrder);pvcPreparation.flags(by('fPvcRfid').checked,by('fPvcPrinted').checked);pvcPreparation.lock(Boolean(linkedWorkOrder));by('fInlayField').hidden=true;by('fInlay').required=false;}
  const ribbon=category()==='RUBAN';by('enteredRibbonKindField').hidden=!ribbon;by('enteredJumboStateField').hidden=!ribbon;
  by('enteredMotherMaterial').closest('label').firstChild.textContent=ribbon?'Désignation':'Matière';by('enteredMotherWidth').closest('label').firstChild.textContent=ribbon?'Laize du jumbo (mm)':'Laize (mm)';by('enteredMotherLength').closest('label').firstChild.textContent=ribbon?'Longueur du jumbo (m)':'Longueur déclarée par bobine (m)';by('enteredMotherCount').closest('label').firstChild.textContent=ribbon?'Nombre de jumbos':'Nombre de bobines mères';
for(const id of ['productionRibbonPerDrop','productionRibbonCutWidth','productionRibbonDiameter'])by(id).hidden=!ribbon;
  by('ribbonDropFields').hidden=!isLegacy;
  const packingGrid=by('preparationBoxType').closest('.production-subgrid'),weightField=by('fFinishedWeight').closest('label');(ribbon?by('productionDetailsGrid'):packingGrid).append(weightField);

  by('startingLotPrefix').textContent=productBatchPrefix();fillMothers();fillMachines();
 }
 function renderPreparations(){if(!by('productionPreparationRows'))return;const q=String(by('search')?.value||'').toUpperCase(),list=preparations.filter(p=>p.status!=='TERMINEE'&&[p.of_numero,p.reference,p.client].join(' ').includes(q));by('productionPreparationRows').innerHTML=list.length?'<table class="w-full text-xs"><thead><tr><th class="p-2">OF</th><th>Référence</th><th>Client</th><th>Commandé</th><th>Validé</th><th>État</th><th></th></tr></thead><tbody>'+list.map(p=>'<tr><td class="p-2">'+esc(p.of_numero)+'</td><td>'+esc(p.reference)+'</td><td>'+esc(p.client)+'</td><td>'+p.target+'</td><td>'+state.lots.filter(l=>l.manufacturing_order_id===p.id).reduce((s,l)=>s+Number(l.quantite_produite),0)+'</td><td><span class="badge">'+statusLabel(p)+'</span></td><td>'+(p.status!=='TERMINEE'&&authorized(p)?'<button type="button" class="btn btn-secondary" data-open-preparation="'+esc(p.id)+'">Ouvrir</button>'+(p.status==='PREPARATION'?'<button type="button" class="btn btn-secondary" data-delete-preparation="'+esc(p.id)+'">Supprimer</button>':''):'')+'</td></tr>').join('')+'</tbody></table>':'<p class="text-xs">Aucune préparation.</p>';}
 function openPreparation(id){const p=preparations.find(p=>p.id===id);if(!p||!authorized(p))return;resetForm();active=p;linkedWorkOrder=preparedWorkOrders.find(w=>w.id===p.details.form_recipe.work_order_id)||p.details.form_recipe.work_order_snapshot||null;sources=(p.details.form_recipe.sources||[]).map(s=>traceSource(s,p.id));const values=p.details.form_recipe.form_values||{};for(const [id,v] of Object.entries(values)){const el=by(id);if(!el||id==='fQty')continue;if(el.type==='checkbox')el.checked=Boolean(v);else if(el.tagName==='SELECT'&&['fCat','fUni'].includes(id))Listes.setValue('#'+id,v);else el.value=v??'';}
  applyCategoryUI(false);fillMachines();refreshProductionPlaques(values.fPlaque,true);for(const [id,v] of Object.entries(values))if(by(id)&&!['fQty','fCat','fUni'].includes(id)){if(by(id).type==='checkbox')by(id).checked=Boolean(v);else by(id).value=v??'';}
  by('fQty').value='';setProductBatches(null);for(const b of p.details.form_recipe.manual_batches||[]){const row=document.querySelector('#productBatchRows > div:last-child');if(row&&!row.querySelector('[data-batch="number"]').value){row.querySelector('[data-batch="number"]').value=b.number;row.querySelector('[data-batch="quantity"]').value=b.quantity;}else addProductBatch({numero:b.number,quantite:b.quantity});}
  if(!by('fStartingLot').value&&sources.some(s=>s.lot))by('fStartingLot').value=String(Math.min(...sources.filter(s=>s.lot).map(s=>Number(s.lot.slice(-4))))).padStart(4,'0');by('fStartingLot').readOnly=p.status==='PARTIELLE';
  if(p.status==='PARTIELLE')for(const id of ['fOF','fRef','fTarget','fClient'])by(id).readOnly=true;
  if(p.category==='PVC')pvcPreparation.set(p.details.form_recipe.core?.pvc);wizardStep=3;sync();lockWorkOrderFields();renderSources();by('productionCreateEditor').open=true;by('productionCreateEditor').scrollIntoView({behavior:'smooth',block:'start'});
 }
 async function deletePreparation(item){
  if(!item){resetForm();return;}
  if(item.status!=='PREPARATION'||!authorized(item))throw Error('Seul le créateur ou un administrateur peut supprimer une préparation non validée.');
  if(!window.confirm('Supprimer cette préparation non validée ?'))return;
  const result=await state.sb.rpc('lt_mfg_delete_preparation',{p_id:item.id,p_revision:item.revision});if(result.error)throw result.error;
  if(active?.id===item.id)resetForm();await loadData();render();toast('Préparation supprimée.','success');
 }
 async function run(fn){if(busy)return;busy=true;by('saveAndPrintPreparation').disabled=true;by('btnSave').disabled=true;by('btnValidatePreparation').disabled=true;try{await fn();}catch(error){toast(error.message||String(error),'error');}finally{busy=false;by('saveAndPrintPreparation').disabled=false;by('btnSave').disabled=false;by('btnValidatePreparation').disabled=false;}}
 /* ===== v0.7.2.0 : colisage et plaque de découpe OBLIGATOIRES avant validation ===== */
 function askDialog(title,intro,fields,submitLabel){
  return new Promise(resolve=>{
   const dlg=document.createElement('dialog');dlg.className='panel';dlg.style.cssText='max-width:32rem;width:94vw;padding:1rem;border-radius:12px;max-height:90vh;overflow:auto';
   dlg.innerHTML='<form method="dialog"><h3 style="font-weight:800;margin-bottom:.4rem" data-t></h3><p style="font-size:12px;margin-bottom:.6rem" data-i></p><div data-f style="display:grid;gap:.5rem"></div><p data-e style="color:#ef4444;font-size:12px;margin-top:.4rem"></p><div style="display:flex;gap:.5rem;justify-content:flex-end;margin-top:.7rem"><button type="button" class="btn" data-c>Annuler</button><button type="submit" class="btn btn-primary" data-s></button></div></form>';
   dlg.querySelector('[data-t]').textContent=title;dlg.querySelector('[data-i]').textContent=intro;dlg.querySelector('[data-s]').textContent=submitLabel;
   const box=dlg.querySelector('[data-f]');
   for(const f of fields){
    const label=document.createElement('label');label.style.cssText='font-size:11px;font-weight:700;display:block';label.append(f.label+(f.required?' *':''));
    let el;if(f.type==='select'){el=document.createElement('select');for(const [v,l] of f.options){const o=document.createElement('option');o.value=v;o.textContent=l;el.append(o)}}else{el=document.createElement('input');el.type=f.type||'text';if(f.type==='number'){el.step='any';el.inputMode='decimal'}}
    el.className='inp';el.name=f.name;el.value=f.value??'';label.append(el);box.append(label);
   }
   const finish=v=>{dlg.close();dlg.remove();resolve(v)};
   dlg.querySelector('[data-c]').onclick=()=>finish(null);
   dlg.addEventListener('cancel',e=>{e.preventDefault();finish(null)});
   dlg.querySelector('form').onsubmit=e=>{e.preventDefault();const v={};for(const f of fields){const el=dlg.querySelector('[name="'+f.name+'"]');v[f.name]=el.value.trim();if(f.required&&!v[f.name]&&!(f.requiredUnless&&dlg.querySelector('[name="'+f.requiredUnless+'"]').value)){dlg.querySelector('[data-e]').textContent='Renseignez : '+f.label;el.focus();return}}finish(v)};
   document.body.append(dlg);dlg.showModal();
  });
 }
 const likeEscape=v=>String(v).replace(/[\\%_]/g,'\\$&');
 async function colisageRow(reference){const r=await state.sb.from('colisage_ref').select('*').ilike('reference',likeEscape(reference)).limit(1);if(r.error)throw r.error;return r.data?.[0]||null}
 const colisageOk=row=>!!row&&Number(row.qte_par_carton)>0&&!!String(row.type_carton||'').trim();
 const needsPlate=d=>['ETQ','RFID','TAG'].includes(d.category)&&Number(d.config?.width)>0&&Number(d.config?.height)>0;
 async function plateFor(d){const ref=String(d.core.reference||'').trim().toUpperCase();const r=await state.sb.from('plaques_decoupe').select('id,code_plaque,largeur_etiquette,hauteur_etiquette,references_liees,statut').or('statut.is.null,statut.eq.EN_SERVICE').limit(1000);if(r.error)throw r.error;const w=Number(d.config.width),h=Number(d.config.height);const plates=r.data||[];const ok=plates.find(p=>(p.references_liees||[]).some(x=>String(x).trim().toUpperCase()===ref)||(Math.abs(Number(p.largeur_etiquette)-w)<0.01&&Math.abs(Number(p.hauteur_etiquette)-h)<0.01));return{ok,plates}}
 async function missingInfo(d){const out=[];try{if(!colisageOk(await colisageRow(d.core.reference)))out.push('fiche de colisage');if(needsPlate(d)&&!(await plateFor(d)).ok)out.push('plaque de découpe')}catch(e){}return out}
 async function ensureColisage(d){
  const ref=String(d.core.reference||'').trim();const row=await colisageRow(ref);if(colisageOk(row))return;
  const v=await askDialog('Colisage obligatoire','La référence '+ref+' n’a pas de fiche de colisage complète. Complétez-la : vos autres saisies sont conservées et la validation reprendra ensuite.',[
   {name:'type_carton',label:'Type de carton',type:'select',options:[['H1','H1'],['H2','H2']],value:row?.type_carton||'H2',required:true},
   {name:'qte_par_carton',label:'Quantité par carton ('+(d.core.unite||'unités')+')',type:'number',value:Number(row?.qte_par_carton)>0&&Number(row.qte_par_carton)!==1?row.qte_par_carton:'',required:true},
   {name:'poids_bobine',label:'Poids d’une unité/bobine (kg, facultatif)',type:'number',value:row?.poids_bobine||''},
   {name:'poids_carton_vide',label:'Poids du carton vide (kg, facultatif)',type:'number',value:row?.poids_carton_vide||''}],'Enregistrer le colisage et continuer');
  if(!v)throw Error('Validation annulée : la fiche de colisage de '+ref+' est obligatoire.');
  const qpc=Math.floor(Number(v.qte_par_carton));if(!Number.isSafeInteger(qpc)||qpc<1)throw Error('La quantité par carton doit être un nombre entier supérieur à 0.');
  const body={type_carton:v.type_carton,qte_par_carton:qpc,poids_bobine:Number(v.poids_bobine)||0,poids_carton_vide:Number(v.poids_carton_vide)||0};
  let res=row?await state.sb.from('colisage_ref').update(body).eq('id',row.id):await state.sb.from('colisage_ref').insert({reference:ref,designation:d.core.designation||'',categorie:by('fCat').value||'',...body});
  if(res.error&&res.error.code==='23505'){const again=await colisageRow(ref);if(again)res=await state.sb.from('colisage_ref').update(body).eq('id',again.id)}
  if(res.error)throw res.error;toast('Fiche de colisage de '+ref+' enregistrée.','success');
 }
 async function ensurePlate(d){
  if(!needsPlate(d))return;const ref=String(d.core.reference||'').trim().toUpperCase();const {ok,plates}=await plateFor(d);if(ok)return;
  const options=[['','— Créer une nouvelle plaque —'],...plates.map(p=>[p.id,p.code_plaque+' ('+Number(p.largeur_etiquette)+'×'+Number(p.hauteur_etiquette)+' mm)'])];
  const v=await askDialog('Plaque de découpe obligatoire','Aucune plaque compatible n’est liée à la référence '+ref+'. Choisissez une plaque existante ou créez-en une. La liaison sera enregistrée.',[
   {name:'plate',label:'Plaque existante',type:'select',options,value:''},
   {name:'code_plaque',label:'Nouveau : numéro de plaque',requiredUnless:'plate',required:true},
   {name:'largeur_etiquette',label:'Nouveau : largeur étiquette (mm)',type:'number',value:d.config.width,requiredUnless:'plate',required:true},
   {name:'hauteur_etiquette',label:'Nouveau : hauteur étiquette (mm)',type:'number',value:d.config.height,requiredUnless:'plate',required:true},
   {name:'nb_poses_front',label:'Nouveau : nombre de rangées',type:'number',value:d.config.lanes||1},
   {name:'entre_pose_frontale',label:'Nouveau : gap entre rangées (mm)',type:'number',value:3},
   {name:'entre_pose_avance',label:'Nouveau : gap d’avancement (mm)',type:'number',value:d.config.gap||3},
   {name:'developpement_z',label:'Nouveau : cylindre (Z)',type:'number',value:''}],'Enregistrer la plaque et continuer');
  if(!v)throw Error('Validation annulée : une plaque de découpe liée à '+ref+' est obligatoire.');
  let res;if(v.plate){const p=plates.find(x=>x.id===v.plate);res=await state.sb.from('plaques_decoupe').update({references_liees:[...new Set([...(p.references_liees||[]),ref])]}).eq('id',v.plate)}
  else res=await state.sb.from('plaques_decoupe').insert({code_plaque:v.code_plaque,largeur_etiquette:Number(v.largeur_etiquette),hauteur_etiquette:Number(v.hauteur_etiquette),nb_poses_front:Math.max(1,Math.floor(Number(v.nb_poses_front))||1),entre_pose_frontale:Number(v.entre_pose_frontale)||3,entre_pose_avance:Number(v.entre_pose_avance)||3,developpement_z:Math.floor(Number(v.developpement_z))||0,references_liees:[ref]});
  if(res.error)throw res.error;toast('Plaque liée à '+ref+'.','success');
 }
 /* ===== v0.7.2.0 : numéros des bobines mères déclarés à la VALIDATION (production normale) ===== */
 async function autoMaterialNumber(){const r=await state.sb.rpc('lt_next_material_number',{p_prefix:'BOB'});if(r.error)throw r.error;return r.data}
 async function declareMotherNumbers(d){
  const pending=sources.filter(s=>s.entered&&/^A-DECLARER-/.test(s.entered.number||''));if(!pending.length)return;
  let ids=null;
  if(['ETQ','RUBAN'].includes(d.category)){try{ids=new Set(LTManufacturing.calculate({...d.config,target:Number(by('fQty').value)},d.sources.filter(s=>remaining(s.id)>0).map(s=>{const b=motherOf(s.id);return {...s,width:b.laize_mm,available:remaining(s.id)}})).material.filter(m=>m.consumed>0).map(m=>m.id))}catch(e){ids=null}}
  const list=pending.filter(s=>!ids||ids.has(s.id));if(!list.length)return;
  const fields=[{name:'same',label:'Même numéro pour toutes les bobines ci-dessous (facultatif)'},...list.map((s,i)=>({name:'n'+i,label:'Bobine mère '+(i+1)+' · '+Number(s.entered.width)+' mm × '+Number(s.entered.length)+' m'+(s.lot?' · lot '+s.lot:'')+' (vide = numéro automatique)',}))];
  const v=await askDialog('Numéros des matières utilisées','Saisissez le numéro réel de chaque bobine mère utilisée. Si vous laissez un champ vide, LogiTrak attribue automatiquement un numéro (BOB26-000001…), non modifiable ensuite sauf par un administrateur. Un même numéro peut avoir déjà servi à une autre production.',fields,'Enregistrer les numéros et continuer');
  if(!v)throw Error('Validation annulée : les numéros des bobines mères sont obligatoires.');
  for(const [i,s] of list.entries()){let num=String(v['n'+i]||v.same||'').trim().toUpperCase(),auto=false;if(!num){num=await autoMaterialNumber();auto=true}if(/^A-DECLARER-/.test(num)||num.length>100)throw Error('Numéro invalide pour la bobine mère '+(i+1)+'.');s.entered.number=num;s.entered.auto=auto;const copy=d.sources.find(x=>x.id===s.id);if(copy&&copy.entered&&copy.entered!==s.entered)copy.entered={...copy.entered,number:num,auto};}
  renderSources();
 }
 /* ===== v0.7.2.0 : régularisation obligatoire d'un OF provisoire à la validation ===== */
 async function regularizeProvisional(d){
  const prov=String(d.core.of_numero||'').trim().toUpperCase();if(!/^PROV/.test(prov))return;
  const order=preparedWorkOrders.find(o=>String(o.provisional_number||'').toUpperCase()===prov);if(order&&(order.mo||order.final_mo))return;
  const v=await askDialog('N° d’OF définitif obligatoire','L’ordre '+prov+' est provisoire. Saisissez le numéro d’OF définitif (format MO0000-0000) pour rattacher cette production et ses quantités. Le numéro provisoire reste conservé dans l’historique.',[{name:'mo',label:'N° d’OF définitif',required:true,value:''}],'Rattacher et continuer');
  if(!v)throw Error('Validation annulée : le numéro d’OF définitif est obligatoire.');
  const mo=String(v.mo||'').toUpperCase().trim();if(!/^MO\d{4}-\d{4}$/.test(mo))throw Error('Format attendu : MO0000-0000.');
  const r=await state.sb.rpc('lt_regularize_prov',{p_prov:prov,p_mo:mo});if(r.error)throw r.error;
  toast('Ordre '+prov+' rattaché à '+mo+'.','success');
 }
 /* ===== v0.7.2.0 : jumbo arrêté avant la fin -> le reste est déclaré en PERTES (étiquettes, rubans) ===== */
 async function declareEndLoss(d){
  if(!['ETQ','RUBAN'].includes(d.category))return [];
  let plan;try{plan=LTManufacturing.calculate({...d.config,target:Number(by('fQty').value)},d.sources.filter(s=>remaining(s.id)>0).map(s=>{const b=motherOf(s.id);return {...s,width:b.laize_mm,available:remaining(s.id)}}))}catch(e){return []}
  const unit=Number(plan.length)||0;
  const rows=plan.material.filter(m=>m.consumed>0).map(m=>({m,rest:remaining(m.id)-m.consumed})).filter(x=>x.rest>=Math.max(unit,1));
  if(!rows.length)return [];
  const fields=rows.map((x,i)=>{const s=d.sources.find(y=>y.id===x.m.id);return {name:'e'+i,label:'Bobine mère '+(s&&s.lot?s.lot:x.m.id)+' · reste '+Math.round(x.rest)+' m après cette production',type:'select',options:[['','Non — le reste du jumbo reste disponible'],['1','Oui — arrêt anticipé : le reste est déclaré en pertes']],value:''}});
  const v=await askDialog('Fin de jumbo / pertes','Si le jumbo a été arrêté avant la fin (qualité du film insuffisante), déclarez le reste en pertes : il ne sera plus proposé. Les lots et la numérotation des bobines filles sont calculés sur la quantité réellement fabriquée.',fields,'Continuer');
  if(!v)throw Error('Validation annulée.');
  return rows.map((x,i)=>v['e'+i]==='1'?{id:x.m.id,end_loss:true}:null).filter(Boolean);
 }
 /* ===== v0.7.2.0 : entames — restes proposés en priorité (les plus anciens d'abord) ===== */
 let entamesCache=null,entamesAt=0;
 async function renderEntames(){
  const addBtn=by('addEnteredMothers');if(!addBtn)return;
  let host=by('entamesPanel');if(!host){host=document.createElement('div');host.id='entamesPanel';host.className='mt-3';host.hidden=true;addBtn.parentElement.after(host);}
  const material=(by('enteredMotherMaterial')?.value||'').trim().toUpperCase();
  if(!material){host.hidden=true;return;}
  try{if(!entamesCache||Date.now()-entamesAt>60000){entamesCache=await readLogiTrakRows(state.sb,'bobines_meres');entamesAt=Date.now();}}catch(e){host.hidden=true;return;}
  const latest=new Map();for(const b of entamesCache){const k=String(b.numero_bobine||'').toUpperCase();if(!k||/^A-DECLARER-/.test(k))continue;const p=latest.get(k);if(!p||String(b.updated_at)>String(p.updated_at))latest.set(k,b);}
  const inUse=new Set(sources.map(x=>String(x.entered?.number||'').toUpperCase()));
  const list=[...latest.values()].filter(b=>b.statut==='EN_COURS'&&Number(b.lineaire_restant_m)>0&&String(b.matiere||'').trim().toUpperCase()===material&&!inUse.has(String(b.numero_bobine).toUpperCase())).sort((a,b)=>String(a.updated_at).localeCompare(String(b.updated_at))).slice(0,8);
  host.hidden=!list.length;
  host.innerHTML=list.length?'<h5 style="font-weight:800;margin-bottom:.3rem">Restes / entames disponibles pour cette matière (les plus anciens d’abord)</h5>'+list.map(b=>'<div style="display:flex;gap:.6rem;align-items:center;flex-wrap:wrap;margin:.25rem 0"><b>'+esc(b.numero_bobine)+'</b><span>'+Number(b.laize_mm)+' mm · reste '+Math.round(Number(b.lineaire_restant_m))+' m</span><button type="button" class="btn btn-secondary" data-entame="'+esc(b.id)+'">Utiliser en priorité</button></div>').join('')+'<p style="font-size:12px">Complétez ensuite avec d’autres bobines si le besoin de la commande n’est pas couvert.</p>':'';
  host.querySelectorAll('[data-entame]').forEach(btn=>{btn.onclick=()=>{const b=list.find(x=>x.id===btn.dataset.entame);if(!b)return;by('enteredMotherNumber').value=b.numero_bobine;by('enteredMotherWidth').value=Number(b.laize_mm);by('enteredMotherLength').value=Number(b.lineaire_restant_m);if(by('enteredMotherRemaining'))by('enteredMotherRemaining').value='';by('enteredMotherCount').value=1;by('enteredMotherMaterial').value=b.matiere;const sel=by('enteredMotherSupplier'),opt=b.fournisseur&&[...sel.options].find(o=>o.value.toUpperCase()===String(b.fournisseur).toUpperCase());if(opt)sel.value=opt.value;addBtn.click();};});
 }
 async function savePreparation(validate){
  if(!state.isOperator)throw Error('Connexion opérateur requise.');if(legacy()){await oldSave();return;}
  removeUnusedMothers();const d=recipe();if(d.category==='PVC'){const error=LTManufacturing.pvcError(d.core.pvc,validate);if(error)throw Error(error);}if(!d.core.of_numero||!d.core.reference||!by('fCat').value||!Number.isSafeInteger(d.target)||d.target<1||!d.production_date)throw Error('Complétez OF, référence, catégorie, quantité commandée et date.');
  if(!validate){const res=await state.sb.rpc(d.material_mode==='TRACE'?'lt_mfg_save_trace_draft':'lt_mfg_save_production_draft',{p_id:active?.id||null,p_revision:active?.revision||0,p_data:d});if(res.error)throw res.error;active=res.data;validationToken=null;sync();await loadData();render();window.refreshProvisionalProductionAlerts?.();toast('Préparation enregistrée — non validée, aucun ajout au stock.','success');missingInfo(d).then(m=>{if(m.length)toast('À compléter avant validation : '+m.join(' et ')+'.','warning')});return active;}
  if(!productionMachines().some(machine=>machine.nom===by('fMachineFab').value)){by('productionValidationDetails').open=true;by('productionValidationDetails').hidden=false;by('fMachineFab').focus();throw Error(productionMachines().length?'Choisissez une machine compatible avec ce produit.':'Aucune machine compatible en service : l’administrateur doit affecter les catégories aux machines.');}
  const quantity=Number(by('fQty').value),mode=by('fValidationMode').value;if(!Number.isSafeInteger(quantity)||quantity<1){by('productionValidationDetails').open=true;by('productionValidationDetails').hidden=false;by('fQty').focus();throw Error('Saisissez la quantité fabriquée.');}if(!mode){by('productionValidationDetails').open=true;by('productionValidationDetails').hidden=false;by('fValidationMode').focus();throw Error('Choisissez Production partielle ou Production totale.');}
  if(['RFID','TAG'].includes(d.category)&&d.sources.some(s=>!s.trace?.supplier_lot?.trim()))throw Error('Complétez le lot matière de chaque bobine utilisée.');
  let batches=[];if(['RFID','PVC','TAG'].includes(d.category))batches=readProductBatches(quantity);
  if(d.category!=='PVC'&&!sources.length){wizardStep=2;applyWizardStep();by('productionTracePanel').hidden=false;by('toggleProductionTrace').setAttribute('aria-expanded','true');by('preparationMothers').open=true;throw Error('Ajoutez les matières à l’étape Matière.');}
  if(['ETQ','RUBAN'].includes(d.category)){let used;try{used=LTManufacturing.calculate({...d.config,target:quantity},d.sources.filter(s=>remaining(s.id)>0).map(s=>{const b=motherOf(s.id);return {...s,width:b.laize_mm,available:remaining(s.id)};})).material.filter(s=>s.consumed>0);}catch(error){throw Error(error.message);}const missing=used.filter(m=>!d.sources.find(s=>s.id===m.id)?.trace?.supplier_lot?.trim());if(missing.length){wizardStep=3;applyWizardStep();const index=sources.findIndex(s=>s.id===missing[0].id);by('preparationMotherRows').querySelector('[data-trace-field="supplier_lot"][data-source-index="'+index+'"]')?.focus();throw Error('Saisissez le lot matière de chaque bobine mère utilisée avant validation.');}}
  await ensureColisage(d);await ensurePlate(d);await declareMotherNumbers(d);await regularizeProvisional(d);{const lossFlags=await declareEndLoss(d);if(lossFlags.length)batches=lossFlags;}
  // Enregistrer la recette avant la validation explicite ; une erreur de validation laisse le brouillon intact.
  if(!validationToken){const res=await state.sb.rpc(d.material_mode==='TRACE'?'lt_mfg_save_trace_draft':'lt_mfg_save_production_draft',{p_id:active?.id||null,p_revision:active?.revision||0,p_data:d});if(res.error)throw res.error;active=res.data;validationToken=crypto.randomUUID();}
  const result=await state.sb.rpc(d.material_mode==='TRACE'?'lt_mfg_validate_trace_draft':'lt_mfg_validate_production_draft',{p_id:active.id,p_revision:active.revision,p_token:validationToken,p_date:by('fDate').value,p_quantity:quantity,p_mode:mode,p_batches:batches});
  if(result.error){validationToken=null;throw result.error;}const count=result.data.quantity||quantity;/* v0.7.2.0 : excédent de production -> réparti entre le client et le STOCK */let splitDone=0;{const evId=validationToken,evQty=Number(result.data.quantity||quantity),over=Number(result.data.total)-Number(d.target),surplus=Math.min(evQty,over);if(d.material_mode!=='TRACE'&&evId&&Number.isFinite(surplus)&&surplus>=1&&surplus<evQty){try{const v=await askDialog('Excédent de production','La commande est de '+d.target+' mais '+evQty+' ont été fabriqués dans cette validation : '+surplus+' en trop. Que faire de ces '+surplus+' ?',[{name:'a',label:'Destination de l’excédent',type:'select',options:[['stock','Affecter les '+surplus+' au STOCK, le reste au client'],['client','Tout laisser affecté au client']],value:'stock',required:true}],'Valider ce choix');if(v&&v.a==='stock'){const sp=await state.sb.rpc('lt_split_to_stock',{p_event:evId,p_stock_qty:surplus});if(sp.error)toast('Production validée, mais la répartition stock a échoué : '+sp.error.message,'error');else splitDone=surplus;}}catch(error){toast('Production validée. Répartition stock non effectuée : '+error.message,'warning');}}}resetForm();await loadData();fillLists();render();window.refreshProvisionalProductionAlerts?.();toast((mode==='PARTIELLE'?'Production partielle':'Production totale')+' validée : '+count+' en stock'+(splitDone?' (dont '+splitDone+' affectés au STOCK)':'')+'.','success');
 }
 renderPlaquesView=function(){
  oldPlaqueRender();const body=by('plaqueRows');if(!body)return;const table=body.closest('table');
  table.style.minWidth='640px';
  table.querySelector('thead').innerHTML='<tr>'+[['number','Numéro de plaque'],['supplier','Fournisseur'],['size','Gabarit (mm)'],['cylinder','Cylindre']].map(([key,label])=>'<th class="p-3 text-left" aria-sort="none"><button type="button" class="plaque-sort-heading" data-plaque-sort="'+key+'" onclick="setPlaqueSort(\''+key+'\')">'+label+' <span data-plaque-sort-icon aria-hidden="true">↕</span></button></th>').join('')+'</tr>';
  for(const original of [...body.querySelectorAll('tr[data-plaque-id]')]){
   const id=original.dataset.plaqueId,cells=[...original.cells],labels=['Numéro de plaque','Fournisseur','Année de fabrication','Matière ciblée','Gabarit','Nombre de rangées','Gap','Cylindre','Références liées','Actions'];
   const row=document.createElement('tr');row.className='plaque-summary-row';row.dataset.plaqueSummary=id;row.style.cursor='pointer';
   row.innerHTML='<td class="p-3"><button type="button" class="font-bold font-mono-code" aria-expanded="false" aria-controls="plate-details-'+esc(id)+'"><span data-plate-arrow>▸</span> '+cells[0].innerHTML+'</button></td><td class="p-3">'+cells[1].innerHTML+'</td><td class="p-3">'+cells[4].innerHTML+'</td><td class="p-3">'+cells[7].innerHTML+'</td>';
   const detail=document.createElement('tr');detail.id='plate-details-'+id;detail.dataset.plaqueDetails=id;detail.innerHTML='<td colspan="4" class="p-4"><div class="production-subgrid">'+cells.map((cell,i)=>'<div><strong class="block text-xs mb-1">'+labels[i]+'</strong>'+cell.innerHTML+'</div>').join('')+'</div></td>';
   const button=row.querySelector('button'),apply=()=>{const open=expandedPlates.has(id);detail.hidden=!open;detail.style.display=open?'':'none';button.setAttribute('aria-expanded',String(open));row.querySelector('[data-plate-arrow]').textContent=open?'▾':'▸';};
   const toggle=()=>{if(expandedPlates.has(id))expandedPlates.delete(id);else expandedPlates.add(id);apply();};button.onclick=ev=>{ev.stopPropagation();toggle();};row.onclick=toggle;apply();original.replaceWith(row,detail);
  }
  const empty=body.querySelector('td[colspan="10"]');if(empty)empty.colSpan=4;updatePlaqueSortHeadings();
 };
 resetForm=function(){linkedWorkOrder=null;lockWorkOrderFields();by('linkedWorkOrderInfo')&&(by('linkedWorkOrderInfo').hidden=true);active=null;by('enteredMotherMaterial')&&(by('enteredMotherMaterial').readOnly=false);sources=[];validationToken=null;if(pvcPreparation)pvcPreparation.set(null);oldReset();ensureLayout();for(const id of ['enteredMotherNumber','enteredMotherWidth','enteredMotherLength','enteredMotherSupplier'])by(id).value='';by('enteredMotherCount').value='1';by('preparationBoxType').value='';by('preparationBoxCapacity').value='';delete by('preparationBoxCapacity').dataset.reference;by('preparationMixedBoxes').checked=true;by('fStartingLot').value='';by('fStartingLot').readOnly=false;by('preparationPackingResult').innerHTML='';by('preparationMothers').open=true;by('productionTracePanel').hidden=true;by('toggleProductionTrace').setAttribute('aria-expanded','false');by('productionValidationDetails').open=false;by('productionValidationDetails').hidden=true;wizardStep=1;by('fFinishedWeight').value='';by('fEmptyBoxWeight').value='';by('fRibbonDiameter').value='';by('enteredRibbonKind').value='';by('enteredJumboState').value='NEUF';by('enteredMotherMaterial').value='';by('fOrderDate').value=by('fDate').value;by('fValidationMode').value='';by('fMachineFab').value='';sync();renderSources();};
 async function reopenForCorrection(prep){
  return run(async()=>{
   const events=(await readLogiTrakRows(state.sb,'lt_manufacturing_events')).filter(ev=>ev.order_id===prep.id&&!ev.cancelled_at);
   const siblings=state.lots.filter(l=>l.manufacturing_order_id===prep.id),shipped=siblings.reduce((n,l)=>n+(Number(shippedOf(l))||0),0);
   if(shipped>0)throw Error('Correction impossible : '+shipped+' unité(s) de cette production sont déjà rattachées à des envois. Supprimez ou modifiez d’abord ces envois.');
   if(!await confirmDialog('Corriger la production OF '+prep.of_numero+' ('+(prep.reference||'')+') ? Sa validation sera annulée (lots retirés du stock, matière rétablie), puis la préparation sera rouverte pour modification. Il faudra la valider de nouveau.','Corriger'))return;
   const reason=(window.prompt('Motif de la correction (obligatoire) :')||'').trim();
   if(!reason){toast('Motif obligatoire : correction annulée.','warning');return;}
   for(const ev of events){const result=await state.sb.rpc('lt_mfg_cancel_validation',{p_event:ev.id,p_reason:reason.toUpperCase()});if(result.error)throw Error('Annulation de la validation refusée : '+(result.error.message||result.error));}
   await loadData();render();
   toast('Validation annulée : vous pouvez maintenant corriger la production.','success');
   openPreparation(prep.id);
  });
 }
 editLot=function(id,resume=false){const lot=state.lots.find(l=>l.id===id),p=preparations.find(p=>p.id===lot?.manufacturing_order_id);if(p?.details.form_recipe){if(p.status==='TERMINEE'){if(!state.isAdmin){toast('Production terminée : seul un administrateur peut la corriger.','warning');return;}return reopenForCorrection(p);}openPreparation(p.id);return;}oldEdit(id,resume);sync();};
 /* Suppression d'un lot issu d'une préparation (administrateur) : annulation des validations, puis suppression de la préparation. */
 deleteLot=function(id){
  const lot=state.lots.find(l=>l.id===id),prep=preparations.find(p=>p.id===lot?.manufacturing_order_id);
  if(!lot||!prep)return oldDeleteLot(id);
  if(!state.isAdmin){toast('Ce lot vient d’une préparation : seul un administrateur peut le supprimer.','error');return;}
  return run(async()=>{
   const events=(await readLogiTrakRows(state.sb,'lt_manufacturing_events')).filter(ev=>ev.order_id===prep.id&&!ev.cancelled_at);
   const siblings=state.lots.filter(l=>l.manufacturing_order_id===prep.id),shipped=siblings.reduce((n,l)=>n+(Number(shippedOf(l))||0),0);
   if(shipped>0)throw Error('Suppression impossible : '+shipped+' unité(s) de cette préparation sont déjà rattachées à des envois. Supprimez ou modifiez d’abord ces envois.');
   const message='Supprimer définitivement la préparation OF '+prep.of_numero+' ('+(prep.reference||lot.reference||'')+') ? '+events.length+' validation(s) de production seront annulées, '+siblings.length+' lot(s) retiré(s) du stock, puis la préparation sera supprimée.';
   if(!await confirmDialog(message,'Supprimer'))return;
   const reason=(window.prompt('Motif de la suppression (obligatoire) :')||'').trim();
   if(!reason){toast('Motif obligatoire : suppression annulée.','warning');return;}
   for(const ev of events){const result=await state.sb.rpc('lt_mfg_cancel_validation',{p_event:ev.id,p_reason:reason.toUpperCase()});if(result.error)throw Error('Annulation de la validation refusée : '+(result.error.message||result.error));}
   const current=(await readLogiTrakRows(state.sb,'lt_manufacturing_orders')).find(o=>o.id===prep.id);
   if(current&&current.status!=='PREPARATION'){await loadData();render();throw Error('Validations annulées, mais la préparation est restée à l’état « '+current.status+' » : suppression impossible.');}
   if(current){const result=await state.sb.rpc('lt_mfg_delete_preparation',{p_id:current.id,p_revision:current.revision});if(result.error)throw Error('Suppression de la préparation refusée : '+(result.error.message||result.error));}
   if(active?.id===prep.id)resetForm();
   await loadData();render();
   toast(state.lots.some(l=>l.id===id)?'Préparation supprimée, mais le lot est encore présent : vérifiez la liste.':'Préparation et lots supprimés.',state.lots.some(l=>l.id===id)?'warning':'success');
  });
 };
 resumeOF=function(id){const lot=state.lots.find(l=>l.id===id),p=preparations.find(p=>p.id===lot?.manufacturing_order_id);if(p?.details.form_recipe){openPreparation(p.id);return;}oldResume(id);};
 saveLot=function(){if(legacy())return oldSave();return run(()=>savePreparation(false));};
 onRefChange=function(){const chosen=by('fCat').value,known=ficheOf(by('fRef').value)||state.lots.find(l=>l.reference===by('fRef').value.toUpperCase());if(!legacy()&&chosen&&known?.categorie&&LTColis.categoryId(known.categorie)!==LTColis.categoryId(chosen)){by('fRef').value='';toast('Cette référence appartient à une autre catégorie.','warning');return;}oldRef();const f=ficheOf(by('fRef').value)||{},p=state.lots.find(l=>l.reference===by('fRef').value.toUpperCase());if(!legacy()){if(f.gabarit||p?.gabarit||p?.dim_produit)by('fCut').value=f.gabarit||p.gabarit||p.dim_produit;if(p?.lineaire_par_bobine_m)by('fRibbonLength').value=p.lineaire_par_bobine_m;if(f.diametre_bobine||p?.diametre_bobine)by('fRibbonDiameter').value=f.diametre_bobine||p.diametre_bobine;if(category()==='RUBAN'){const cut=parseCut(f.gabarit||p?.gabarit||p?.dim_produit||'');if(cut)by('fRibbonCutWidth').value=cut.width;}if(category()==='PVC')pvcPreparation.set(p?.pvc||p?.manufacturing_trace?.details?.form_recipe?.core?.pvc||LTManufacturing.pvcDefaults('FIVE',by('fPvcRfid').checked));if(f.cartes_par_paquet||p?.cartes_par_paquet)by('fCardsPerPack').value=f.cartes_par_paquet||p.cartes_par_paquet;}sync();};
 loadData=async function(){const ok=await oldLoad();if(!ok)return ok;try{const loaded=await Promise.all([readLogiTrakRows(state.sb,'lt_manufacturing_orders'),readLogiTrakRows(state.sb,'lt_mfg_suppliers')]);preparations=loaded[0].filter(p=>p.details?.form_recipe&&!p.details.deleted_at);suppliers=loaded[1];state.preparations=preparations;const choices=await Promise.allSettled([state.sb.from('operateurs').select('username').order('username'),state.sb.from('machines_usine').select('id,nom,etat,imprimante_ap,categories_production').order('nom')]);traceOperators=choices[0].status==='fulfilled'&&!choices[0].value.error?(choices[0].value.data||[]).map(o=>o.username.toUpperCase()):[];traceMachines=choices[1].status==='fulfilled'&&!choices[1].value.error?choices[1].value.data||[]:[];}catch(error){toast('Préparations indisponibles : '+error.message,'warning');}try{preparedWorkOrders=(await readLogiTrakRows(state.sb,'lt_work_orders')).filter(w=>!w.deleted_at);await refreshWorkOrderStates();}catch(error){console.warn('Registre / MO : migration nécessaire',error.message);}ensureLayout();fillMachines();fillMothers();renderSuppliers();renderPreparations();renderBobinesView();return ok;};
 render=function(){oldRender();ensureLayout();renderPreparations();};
 productionPVCBadges=function(lot){const p=preparations.find(p=>p.id===lot.manufacturing_order_id);return oldBadges(lot)+(p?.status==='PARTIELLE'?'<div class="mt-1"><span class="badge st-part">Production partielle validée</span></div>':'');};
 function openRequested(){const query=new URLSearchParams(location.search);if(query.get('preparation'))openPreparation(query.get('preparation'));else if(query.get('work_order')){loadWorkOrder(query.get('work_order'));}else if(query.get('prepare')){startNewProduction();}}
 window.addEventListener('logitrak-production-ready',openRequested);
 ensureLayout();sync();
 if(window.ltProductionReady){loadData().then(()=>{renderPreparations();openRequested();});}
})();


