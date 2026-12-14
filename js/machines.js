const machineForm = document.querySelector('#machineForm');
const machineStatus = document.querySelector('#machineMessage');
const machineList = document.querySelector('#machineList');
const escapeMachine = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
let machineDB, machineAdmin, editedMachine;
let machines = [];
const machineCategoryLabels={ETQ:'Étiquettes',RFID:'Étiquettes RFID',RUBAN:'Rubans TTR',PVC:'Cartes PVC',TAG:'Tags'};
function syncMachineCategories(){const postal=machineForm.elements.imprimante_ap.checked;document.getElementById('machineProductionCategories').hidden=postal;machineForm.querySelectorAll('[name=categories_production]').forEach(input=>{input.disabled=postal;});}
machineForm.elements.imprimante_ap.addEventListener('change',syncMachineCategories);


function toggleTheme() {
  // Le thème sombre est supprimé au profit d'un design clair moderne permanent.
}

function machineAge(start, today) {
  if (!start || start > today) return '—';
  const months = (Number(today.slice(0,4))-Number(start.slice(0,4)))*12
    + Number(today.slice(5,7))-Number(start.slice(5,7))-(today.slice(8)<start.slice(8)?1:0);
  return Math.floor(months/12)+' an(s) et '+months%12+' mois';
}

async function loadMachines(openId) {
  const [registry, interventions] = await Promise.all([
    readLogiTrakRows(machineDB,'machines_usine'), readLogiTrakRows(machineDB,'machines_interventions'),
  ]);
  machines = registry.sort((a,b)=>a.nom.localeCompare(b.nom));
  const today = logitrakToday();
  const count=document.getElementById('adminMachinesCount');if(count)count.textContent=machines.length;
  machineList.innerHTML = machines.map(machine=>{
    const e=escapeMachine, events=interventions.filter(event=>event.machine_id===machine.id)
      .sort((a,b)=>b.date_intervention.localeCompare(a.date_intervention));
    return '<details class="panel p-4" '+(openId===machine.id?'open':'')+'><summary class="cursor-pointer font-bold text-slate-800"><b>'+e(machine.nom)+'</b> · '+e(machine.etat)+
      (machine.imprimante_ap?' · <span class="badge" style="background:#ffedd5;color:#ea580c">Imprimante Algérie Poste</span>':' · <span class="machine-category-label">'+e((machine.categories_production||[]).map(c=>machineCategoryLabels[c]).filter(Boolean).join(' · ')||'Catégorie à définir')+'</span>')+(machineAdmin?' <button class="btn btn-secondary text-xs" type="button" data-edit="'+e(machine.id)+'">Modifier</button>':'')+'</summary><div class="mt-3 space-y-2 text-xs text-slate-600">'+
      '<p><span class="font-semibold text-slate-700">Modèle :</span> '+e(machine.marque)+' · '+e(machine.reference)+' · <span class="font-mono-code font-bold text-slate-800">Série '+e(machine.numero_serie)+'</span></p>'+
      '<p><span class="font-semibold text-slate-700">Mise en service :</span> '+e(machine.mise_en_service||'—')+' · Âge : '+machineAge(machine.mise_en_service,today)+'</p>'+
      '<p><span class="font-semibold text-slate-700">Prochain entretien préventif :</span> '+e(machine.prochain_preventif||'—')+(machine.prochain_preventif&&machine.prochain_preventif<today?' · <span class="text-rose-600 font-bold">En retard</span>':'')+'</p>'+
      (machine.notes?'<p class="italic text-slate-500">'+e(machine.notes)+'</p>':'')+
      '<h4 class="font-bold text-xs uppercase tracking-wider text-slate-700 pt-2">Historique des interventions</h4>'+
      (events.length?'<ul class="space-y-1">'+events.map(event=>'<li class="p-2 rounded bg-slate-50 border border-slate-200"><b>'+e(event.date_intervention)+'</b> · <span class="badge" style="background:#e0f2fe;color:#0284c7">'+e(event.type)+'</span> · '+e(event.description)+'</li>').join('')+'</ul>':'<p class="text-slate-400 italic">Aucune intervention enregistrée.</p>')+
      (machineAdmin?        '<form data-intervention="'+e(machine.id)+'" class="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-3 border-t border-slate-200"><label class="block text-xs font-semibold">Date<input class="inp mt-1" name="date_intervention" type="date" value="'+today+'" required></label>'+
        '<label class="block text-xs font-semibold">Type<select class="inp mt-1" name="type"><option>Préventif</option><option>Correctif</option><option>Contrôle</option></select></label>'+
        '<label class="block text-xs font-semibold sm:col-span-2">Description<input class="inp mt-1" name="description" placeholder="Détail de l\'opération..." required></label><button class="btn btn-primary self-end lg:col-span-4"><i class="fa-solid fa-wrench mr-1"></i>Ajouter une intervention</button></form>':'')+
      '</div></details>';
  }).join('') || '<p class="text-slate-500 italic p-4 text-center">Aucune machine enregistrée.</p>';
}

async function machineAction(button, action) {
  if (button) button.disabled = true;
  try {
    await action();
    if (machineStatus) {
      machineStatus.textContent = 'Enregistré avec succès.';
      machineStatus.className = 'text-sm font-semibold text-emerald-600';
      setTimeout(() => { if (machineStatus) machineStatus.textContent = ''; }, 4000);
    }
  } catch(error) {
    if (machineStatus) {
      machineStatus.textContent = 'Erreur : ' + error.message;
      machineStatus.className = 'text-sm font-semibold text-rose-600';
    }
  } finally {
    if (button) button.disabled = false;
  }
}

document.querySelector('#machineReset').onclick = () => {
  editedMachine = null;
  machineForm.reset();
  machineForm.elements.nom.readOnly = false;
  document.getElementById('machineFormTitle').textContent = 'Fiche machine';
  machineForm.querySelector('[type=submit]').innerHTML = '<i class="fa-solid fa-floppy-disk mr-1"></i>Enregistrer la machine';
  syncMachineCategories();
};

machineForm.onsubmit = event => {
  event.preventDefault();
  if (!machineAdmin) return;
  const payload = Object.fromEntries(new FormData(machineForm));
  payload.nom = payload.nom.trim().toUpperCase();
  payload.imprimante_ap = machineForm.elements.imprimante_ap.checked;
  payload.categories_production = payload.imprimante_ap ? [] : new FormData(machineForm).getAll('categories_production').filter(value=>Object.hasOwn(machineCategoryLabels,value));
  if(!payload.imprimante_ap && !payload.categories_production.length){machineStatus.textContent='Choisissez au moins une catégorie de production.';machineStatus.className='text-sm font-semibold text-rose-600';document.getElementById('machineProductionCategories').scrollIntoView({block:'center'});return;}
  for (const key of ['mise_en_service','prochain_preventif']) payload[key] ||= null;
  return machineAction(event.submitter, async () => {
    const query = editedMachine ? machineDB.from('machines_usine').update(payload).eq('id', editedMachine) : machineDB.from('machines_usine').insert(payload);
    const { data, error } = await query.select('id').single();
    if (error) {if(/categories_production|schema cache/i.test(error.message||''))throw new Error('Appliquez la migration des catégories de machines avant d’enregistrer.');throw error;}
    document.querySelector('#machineReset').click();
    await loadMachines(data.id);
  });
};

machineList.onclick = event => {
  const button = event.target.closest('[data-edit]');
  if (!button || !machineAdmin) return;
  event.preventDefault();
  const machine = machines.find(row => row.id === button.dataset.edit);
  if (!machine) return;
  editedMachine = machine.id;
  machineForm.reset();
  for (const field of machineForm.elements) {
    if (!Object.hasOwn(machine, field.name)) continue;
    if (field.name === 'categories_production') field.checked = (machine.categories_production||[]).includes(field.value);
    else if (field.type === 'checkbox') field.checked = machine[field.name];
    else field.value = machine[field.name] ?? '';
  }
  syncMachineCategories();
  machineForm.elements.nom.readOnly = false;
  document.getElementById('machineFormTitle').textContent = 'Modifier la machine';
  machineForm.querySelector('[type=submit]').innerHTML = '<i class="fa-solid fa-floppy-disk mr-1"></i>Enregistrer les modifications';
  machineStatus.textContent = '';
  machineForm.hidden = false;
  machineForm.scrollIntoView({ block: 'start', behavior: 'smooth' });
  machineForm.elements.nom.focus({preventScroll:true});
};

machineList.onsubmit = event => {
  event.preventDefault();
  if (!machineAdmin || !event.target.dataset.intervention) return;
  const payload = { ...Object.fromEntries(new FormData(event.target)), machine_id: event.target.dataset.intervention };
  return machineAction(event.submitter, async () => {
    const { error } = await machineDB.from('machines_interventions').insert(payload);
    if (error) throw error;
    await loadMachines(payload.machine_id);
  });
};

async function startMachines() {
  const isAuth = (() => {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        if (/^sb-.*-auth-token$/.test(localStorage.key(i))) {
          const v = JSON.parse(localStorage.getItem(localStorage.key(i)));
          return !!((v && v.user && v.user.email) || (v && v.currentSession && v.currentSession.user && v.currentSession.user.email));
        }
      }
    } catch (e) {}
    return false;
  })();
  if (!isAuth) return;

  try {
    const get = key => { try { return localStorage.getItem(key); } catch { return null; } };
    const u = get('supabase_url') || SUPABASE_URL, k = get('supabase_key') || SUPABASE_ANON;
    machineDB = typeof getLogiTrakClient === 'function' ? getLogiTrakClient(u, k) : window.supabase.createClient(u, k);
    let session = typeof getLogiTrakSession === 'function' ? getLogiTrakSession() : null;
    if (!session && machineDB) {
      const res = await Promise.race([
        machineDB.auth.getSession().catch(() => ({ data: { session: null } })),
        new Promise(r => setTimeout(() => r({ data: { session: null } }), 400))
      ]);
      session = res?.data?.session;
    }
    const username = session?.user?.email?.split('@')[0];
    if (!username) {
      machineStatus.textContent = 'Connectez-vous depuis l’accueil pour accéder aux paramètres.';
      machineStatus.className = 'text-sm font-semibold text-amber-600';
      return;
    }
    const role = await getLogiTrakProfile(machineDB);
    if (role.error) throw role.error;
    if (!role.data) {
      machineStatus.textContent = 'Compte opérateur requis.';
      machineStatus.className = 'text-sm font-semibold text-rose-600';
      return;
    }
    machineAdmin = role.data.role === 'admin';
    document.body.classList.toggle('is-admin', machineAdmin);
    document.body.classList.add('is-operator');
    if (!machineAdmin) {
      location.replace('index.html');
      return;
    }
    machineForm.hidden = false;
    document.querySelector('#accountSettings').hidden = false;
    const sections=await Promise.allSettled([loadAccountSettings(), loadMachines()]);
    const failures=sections.filter(result=>result.status==='rejected');if(failures.length)machineStatus.textContent=failures.map(result=>result.reason.message).join(' · ');
    await initializeAdminDashboard();
  } catch(error) {
    machineStatus.textContent = error.message;
    machineStatus.className = 'text-sm font-semibold text-rose-600';
  }
}

/* ---------- Gestion des Comptes Utilisateurs ---------- */
async function loadAccountSettings() {
  const form = document.querySelector('#accountEdit');
  const { data, error } = await machineDB.from('operateurs').select('username,role,site').order('username');
  if (error) throw error;
  if(typeof renderAdminAccounts==='function')renderAdminAccounts(data);
  form.elements.current.replaceChildren(...data.map(row => new Option(row.username+' · '+(row.site==='ALGER'?'Siège d’Alger':'Usine Tlemcen'), row.username)));
  const sync = () => { const row=data.find(r=>r.username===form.elements.current.value);form.elements.username.value = form.elements.current.value; form.elements.password.value = '';form.elements.role.value=row?.role||'operateur';form.elements.site.value=row?.site||'TLEMCEN';syncAccountSite(form); };
  form.elements.current.onchange = sync;
  sync();
  form.onsubmit = event => {
    event.preventDefault();
    const fields = form.elements;
    return machineAction(event.submitter, async () => {
      const { error } = await machineDB.rpc('save_logitrak_account', {
        p_current: fields.current.value, p_username: fields.username.value.trim().toLowerCase(), p_password: fields.password.value,p_role:fields.role.value,p_site:fields.site.value,
      });
      fields.password.value = '';
      if (error) throw error;
      await loadAccountSettings();
    });
  };
}

document.querySelector('#accountCreate').onsubmit = event => {
  event.preventDefault();
  if (!machineAdmin) return;
  const form = event.currentTarget, fields = form.elements;
  return machineAction(event.submitter, async () => {
    const { error } = await machineDB.rpc('create_logitrak_account', {
      p_username: fields.username.value.trim().toLowerCase(), p_password: fields.password.value, p_role: fields.role.value,p_site:fields.site.value,
    });
    fields.password.value = '';
    if (error) throw error;
    form.reset();syncAccountSite(form);
    await loadAccountSettings();
  });
};

function syncAccountSite(form){const fields=form.elements;const reader=fields.site.value==='ALGER'&&fields.role.value!=='admin';if(reader)fields.role.value='visionnaire';const hint=form.querySelector('[data-access-hint]');if(hint)hint.textContent=fields.role.value==='admin'?'Administrateur : accès complet, quel que soit le site.':reader?'Siège d’Alger : consultation des envois, stock, statistiques, colisage et réceptions/retours. Production/Fabrication et Algérie Poste masquées.':'Usine Tlemcen : droits selon le rôle choisi.';}
for(const id of ['accountCreate','accountEdit']){const form=document.getElementById(id);form.elements.site.onchange=()=>syncAccountSite(form);form.elements.role.onchange=()=>syncAccountSite(form);syncAccountSite(form);}
syncMachineCategories();
startMachines();
