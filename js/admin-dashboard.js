let adminAccounts=[];
function activateAdminPanel(name){
 if(!document.body.classList.contains('is-admin'))return;
 if(!['users','machines','settings','monitor'].includes(name))name='users';
 for(const panel of document.querySelectorAll('[data-admin-panel]'))panel.hidden=panel.dataset.adminPanel!==name;
 for(const button of document.querySelectorAll('[data-admin-tab]')){const active=button.dataset.adminTab===name;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));}
 const url=new URL(location.href);url.searchParams.set('panel',name);history.replaceState(null,'',url.href);
}
function escapeAdmin(value){return String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));}
function renderAdminAccounts(rows){adminAccounts=rows;document.getElementById('adminUsersCount').textContent=rows.length;filterAdminAccounts();}
function filterAdminAccounts(){
 const search=(document.getElementById('adminAccountSearch').value||'').toLocaleLowerCase('fr-FR'),roles={admin:'Administrateur',operateur:'Opérateur',visionnaire:'Consultation seule'};
 const rows=adminAccounts.filter(row=>[row.username,roles[row.role]||row.role,row.site==='ALGER'?'Siège Alger':'Usine Tlemcen'].join(' ').toLocaleLowerCase('fr-FR').includes(search));
 const e=escapeAdmin;document.getElementById('adminAccountRows').innerHTML=rows.map(row=>'<tr><td><b>'+e(row.username)+'</b></td><td>'+e(roles[row.role]||row.role)+'</td><td>'+e(row.site==='ALGER'?'Siège d’Alger':'Usine Tlemcen')+'</td><td><button type="button" class="btn btn-secondary" data-admin-edit="'+e(row.username)+'">Modifier</button> <button type="button" class="btn btn-secondary" data-admin-delete="'+e(row.username)+'">Supprimer</button></td></tr>').join('')||'<tr><td colspan="4">Aucun utilisateur ne correspond.</td></tr>';
}
async function loadAdminStations(){
 const host=document.getElementById('adminStations');try{
 const {data,error}=await machineDB.from('ap_reservations_postes').select('poste,operateur').order('poste');if(error)throw error;
 document.getElementById('adminStationsCount').textContent=data.length;host.replaceChildren();
 for(const station of ['Poste01','Poste02']){const reservation=data.find(row=>row.poste===station),card=document.createElement('div');card.className='admin-station';const label=document.createElement('b');label.textContent=station;const owner=document.createElement('p');owner.textContent=reservation?'Réservé par '+reservation.operateur:'Disponible';card.append(label,owner);
 if(reservation){const release=document.createElement('button');release.type='button';release.className='btn btn-secondary';release.textContent='Libérer le poste';release.onclick=()=>machineAction(release,async()=>{if(!window.confirm('Libérer '+station+' réservé par '+reservation.operateur+' ?'))return;const {error}=await machineDB.rpc('ap_reserver_poste',{p_poste:station,p_liberer:true});if(error)throw error;await loadAdminStations();});card.append(release);}host.append(card);}
 }catch(error){host.textContent='Les postes ne peuvent pas être chargés : '+error.message;}
}
async function loadAdminValidationStatus(){
 const host=document.getElementById('adminValidationStatus'),errors=document.getElementById('adminValidationErrors');host.textContent='Vérification en cours…';errors.replaceChildren();
 try{const {data,error}=await machineDB.rpc('lt_admin_validation_status');if(error)throw error;
 document.getElementById('adminDueCount').textContent=data.due_count;const job=data.jobs?.[0],configured=!!(job?.active&&job.schedule==='* * * * *'&&data.creation_clock&&data.shipment_guard&&data.auto_function),active=configured&&!data.errors?.length&&data.last_run?.status!=='failed';
 host.innerHTML='<div class="admin-health '+(active?'is-ok':'is-warning')+'"><b>'+(active?'Validation automatique active':configured?'Validation programmée — erreurs à traiter':'Validation automatique à vérifier')+'</b><p>Tâche : '+escapeAdmin(job?.active?'active':'absente ou inactive')+' · Contrôle chaque minute · Heure de création '+(data.creation_clock?'protégée':'à vérifier')+'</p><p>'+escapeAdmin(data.due_count)+' envoi(s) ayant dépassé 24 h et encore en attente.</p><p>Contrôles de stock : '+(data.shipment_guard?'actifs':'à vérifier')+'</p>'+(data.last_run?'<p>Dernière exécution : '+escapeAdmin(data.last_run.status)+' · '+escapeAdmin(data.last_run.end_time||data.last_run.start_time||'')+'</p>':'')+'</div>';
 const messages=data.errors||[];errors.innerHTML=messages.length?'<h3>Échecs à traiter</h3><ul>'+messages.map(row=>'<li><b>'+escapeAdmin(row.numero_bl||row.expedition_id)+'</b> · '+escapeAdmin(row.last_error)+'<small>Dernière tentative : '+escapeAdmin(row.last_attempt)+'</small></li>').join('')+'</ul>':'<p class="admin-empty">Aucune erreur de validation enregistrée.</p>';
 }catch(error){host.textContent='Contrôle indisponible. Installez la mise à jour 5.8.1 de la base puis réessayez. '+error.message;}
}
async function initializeAdminDashboard(){
 if(!machineAdmin)return;document.getElementById('adminOverview').hidden=false;
 if(window.Listes)await Listes.init(machineDB,true);
 activateAdminPanel(new URL(location.href).searchParams.get('panel')||'users');await Promise.all([loadAdminStations(),loadAdminValidationStatus()]);
}
for(const button of document.querySelectorAll('[data-admin-tab]'))button.onclick=()=>activateAdminPanel(button.dataset.adminTab);
for(const button of document.querySelectorAll('[data-manage-list]'))button.onclick=()=>{if(machineAdmin)Listes.manage(button.dataset.manageList);};
document.getElementById('adminAccountSearch').oninput=filterAdminAccounts;
document.getElementById('adminStationsRefresh').onclick=()=>{if(machineAdmin)loadAdminStations();};
document.getElementById('adminValidationRefresh').onclick=()=>{if(machineAdmin)loadAdminValidationStatus();};
document.getElementById('adminAccountRows').onclick=event=>{
 if(!machineAdmin)return;const edit=event.target.closest('[data-admin-edit]'),remove=event.target.closest('[data-admin-delete]');
 if(edit){const form=document.getElementById('accountEdit');form.elements.current.value=edit.dataset.adminEdit;form.elements.current.onchange();form.scrollIntoView({behavior:'smooth',block:'center'});form.elements.username.focus();}
 if(remove)return machineAction(remove,async()=>{const username=remove.dataset.adminDelete;if(!window.confirm('Supprimer définitivement le compte '+username+' ? Les productions restent conservées.'))return;const {error}=await machineDB.rpc('delete_logitrak_operator',{p_username:username});if(error)throw error;await loadAccountSettings();});
};
