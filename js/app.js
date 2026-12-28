/* v0.7.2.1 : date du jour en heure d'Algérie (Africa/Algiers), jamais en UTC ni en heure de l'appareil */
function algiersToday() { return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Algiers', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
const THEME_KEY  = 'logitrak_theme';
const LOCAL_KEY  = 'eurequat_expeditions_v1';
const CFG_URL    = 'supabase_url';
const CFG_KEY    = 'supabase_key';

const state = {
  supabase:   null,
  session:    null,
  isOperator: false,
  isAdmin:    false,
  expeditions: [],
  filtered:   [],
  expanded:   new Set(),
  view:       'date',
};

let refMemory = {}; 


const $  = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k,v) => { try { localStorage.setItem(k,v); } catch {} };

function fmtDate(d) { if (!d) return '—'; const [y,m,day] = d.split('-'); return `${day}/${m}/${y}`; }
function dayName(d) { try { return new Date(d+'T00:00').toLocaleDateString('fr-FR',{weekday:'short'}); } catch { return ''; } }
function dayNumber(d) { try { const p = d.split('-'); return p[2]+'/'+p[1]; } catch { return d; } }
function fmtNum(n) { return String(n ?? '0').replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
function fmtKg(n) { return Number(n || 0).toLocaleString('fr-FR', { maximumFractionDigits: 3 }); }

// Nettoie et extrait le nombre d'une chaîne ("1 500" -> 1500)
function parseQty(val) {
  if (!val) return 0;
  return parseInt(String(val).replace(/[^0-9]/g, ''), 10) || 0;
}

// Le calcul des cartons est dans js/colisage-calc.js : une seule règle pour toutes les pages

function toast(msg, type='info') {
      if (window.LTNotify) { window.LTNotify.show(msg, type); return; }
  const cfg = {
    success: { bg:'rgba(16,185,129,.15)', bd:'rgba(16,185,129,.4)', cl:'#34d399', ic:'fa-circle-check' },
    error:   { bg:'rgba(244,63,94,.15)',  bd:'rgba(244,63,94,.4)',  cl:'#fb7185', ic:'fa-circle-exclamation' },
    warning: { bg:'rgba(245,158,11,.15)', bd:'rgba(245,158,11,.4)', cl:'#fbbf24', ic:'fa-triangle-exclamation' },
    info:    { bg:'rgba(99,102,241,.15)', bd:'rgba(99,102,241,.4)', cl:'#a5b4fc', ic:'fa-circle-info' },
  }[type] || {};
  const el = document.createElement('div');
  el.className = 'pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-2xl shadow-2xl text-xs font-semibold transition-all duration-300 translate-y-4 opacity-0';
  el.style.cssText += `background:${cfg.bg};border:1px solid ${cfg.bd};color:${cfg.cl};backdrop-filter:blur(12px)`;
  el.innerHTML = `<i class="fa-solid ${cfg.ic}"></i><span>${esc(msg)}</span>`;
  $('#toasts').appendChild(el);
  requestAnimationFrame(() => el.classList.remove('translate-y-4','opacity-0'));
  setTimeout(() => { el.classList.add('translate-y-4','opacity-0'); setTimeout(() => el.remove(), 300); }, 3500);
}

function updateEnvoisTabs(activeView) {
  const bList = document.getElementById('tabBtnList');
  const bNew = document.getElementById('tabBtnNew');
  if (!bList || !bNew) return;
  const isNew = activeView === 'new';
  bList.classList.toggle('selected-view', !isNew);
  bList.style.color = !isNew ? 'var(--text)' : 'var(--text-muted)';
  bNew.classList.toggle('selected-view', isNew);
  bNew.style.color = isNew ? 'var(--text)' : 'var(--text-muted)';
}

function openModal(id) {
  if (id === 'expeditionModal') {
    const list = document.getElementById('shipmentsListView');
    const editor = document.getElementById('shipmentEditorPage');
    if (list && editor) {
      list.classList.add('hidden');
      editor.classList.remove('hidden');
      updateEnvoisTabs('new');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setTimeout(() => editor.querySelector('input,button')?.focus(), 50);
      return;
    }
  }
  const m = document.getElementById(id); if (m) { m.classList.add('open'); setTimeout(() => m.querySelector('input,button')?.focus(), 50); }
}
function closeModal(id) {
  if (id === 'expeditionModal') {
    const list = document.getElementById('shipmentsListView');
    const editor = document.getElementById('shipmentEditorPage');
    if (list && editor) {
      editor.classList.add('hidden');
      list.classList.remove('hidden');
      updateEnvoisTabs('list');
      return;
    }
  }
  document.getElementById(id)?.classList.remove('open');
}
function confirmDialog(msg) {
  return new Promise(resolve => {
    const m = $('#confirmModal'); m.querySelector('[data-msg]').textContent = msg;
    const yes = m.querySelector('[data-yes]'), no = m.querySelector('[data-no]');
    const done = v => { yes.removeEventListener('click', onYes); no.removeEventListener('click', onNo); closeModal('confirmModal'); resolve(v); };
    const onYes = () => done(true), onNo = () => done(false);
    yes.addEventListener('click', onYes); no.addEventListener('click', onNo); openModal('confirmModal');
  });
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') $$('.modal-backdrop.open').forEach(m => m.classList.remove('open')); });
$$('.modal-backdrop').forEach(m => m.addEventListener('click', e => { if (e.target === m) m.classList.remove('open'); }));

function syncThemeIcon() { if ($('#themeIcon')) $('#themeIcon').remove(); }
function toggleTheme() {}

function initSupabase() {
  const url = lsGet(CFG_URL) || SUPABASE_URL, key = lsGet(CFG_KEY) || SUPABASE_ANON;
  if ($('#sbUrl')) $('#sbUrl').value = url;
  if ($('#sbKey')) $('#sbKey').value = key;
  try {
    if (!window.supabase) throw new Error('SDK non chargé');
    state.supabase = typeof getLogiTrakClient === 'function' ? getLogiTrakClient(url, key) : window.supabase.createClient(url, key);
  } catch (error) { state.supabase = null; console.warn(error); }
}

let authSync = Promise.resolve();
let authIdentity;
let authSubscription;

async function initAuth() {
  const client = state.supabase;
  if (!client) return fetchData();
  authSubscription?.unsubscribe();
  authIdentity = undefined;
  authSubscription = client.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') {
      setTimeout(() => { if (state.supabase === client) syncAuth(session).catch(console.warn); }, 0);
    }
  }).data.subscription;

  // Lecture immédiate du localStorage + timeout de sécurité 400ms pour éviter tout blocage navigator.locks
  let session = typeof getLogiTrakSession === 'function' ? getLogiTrakSession() : null;
  if (!session) {
    try {
      const res = await Promise.race([
        client.auth.getSession(),
        new Promise(r => setTimeout(() => r({ data: { session: null } }), 400))
      ]);
      session = res?.data?.session;
    } catch (e) { console.warn(e); }
  }
  return syncAuth(session || null);
}

function syncAuth(session) {
  const identity = session?.user?.id || null;
  if (authIdentity === identity) return authSync;
  authIdentity = identity;
  authSync = authSync.catch(console.warn).then(async () => {
    state.session = session;
    state.isViewer = false;
    state.isOperator = false;
    state.isAdmin = false;
    if (session?.user?.email) {
      try {
        const username = session.user.email.split('@')[0].toLowerCase();
        const { data, error } = await getLogiTrakProfile(state.supabase);
        if (error) throw error;
        state.isViewer = data?.role === 'visionnaire';
        state.isOperator = !!data && !state.isViewer;
        state.isAdmin = data?.role === 'admin';
      } catch (error) { console.warn(error); }
    }
    document.body.classList.toggle('is-operator', state.isOperator);
    document.body.classList.toggle('is-admin', state.isAdmin);
    if (window.Listes) Listes.init(state.supabase, state.isAdmin).catch(console.warn);
    await fetchData();
  });
  return authSync;
}

function authAction() {
  if (state.session) { 
    confirmDialog('Se déconnecter ?').then(async yes => { 
      if (!yes) return;
      // Déconnexion locale : fonctionne même si le réseau ou le serveur ne répond pas
      try { await state.supabase.auth.signOut({ scope: 'local' }); } catch (e) { console.warn(e); }
      // sécurité : on efface aussi la session gardée dans le navigateur
      try { Object.keys(localStorage).filter(k => /^sb-.*-auth-token/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (e) {}
      await syncAuth(null);
      toast('Vous êtes déconnecté.', 'info');
    }); 
  }
  else { $('#loginMsg').classList.add('hidden'); openModal('loginModal'); }
}
async function doLogin(e) {
  e.preventDefault();
  const msg = $('#loginMsg');
  const button = e.currentTarget?.querySelector('[type="submit"]');
  msg.classList.add('hidden');
  if (button) button.disabled = true;
  let loginSession;
  try {
    if (!state.supabase) throw new Error('Connexion à la base indisponible.');
    const username = $('#loginUsername').value.trim().toLowerCase();
    const { data, error } = await state.supabase.auth.signInWithPassword({
      email: username + '@logitrak.internal', password: $('#loginPassword').value
    });
    if (error || !data?.session) throw new Error(error?.status === 400 ? 'Pseudo ou mot de passe incorrect.' : 'Connexion impossible. Réessayez.');
    loginSession=data.session;
  } catch (error) {
    msg.textContent = error.message;
    msg.classList.remove('hidden');
    return;
  } finally {
    if (button) button.disabled = false;
  }

  $('#loginPassword').value = '';
  closeModal('loginModal');
  if (requestedShipment) {
    await syncAuth(loginSession);
    await openRequestedShipment();
    return;
  }
  await syncAuth(loginSession);
  await fetchData();
}

function requireOperator() {
  if(state.isViewer) { toast('Ce compte est en lecture seule.','info'); return false; }
  if (state.isOperator && state.supabase) return true;
  toast("Connectez-vous pour effectuer cette action.", "warning");
  $('#loginMsg').classList.add('hidden'); openModal('loginModal');
  return false;
}

function setEnvoisStatus(message) {
  const status = $('#envoisStatus');
  if (!status) return;
  status.textContent = message;
  status.classList.toggle('hidden', !message);
}

async function fetchData() {
  setEnvoisStatus('Chargement des envois…');
  const cacheKey = state.session?.user?.id ? LOCAL_KEY + ':' + state.session.user.id : null;
  let message = '';
  try {
    if (!state.supabase) throw new Error('Connexion à la base indisponible.');
    const [expeditions, lines] = await Promise.all([
      readLogiTrakRows(state.supabase, 'expeditions'),
      readLogiTrakRows(state.supabase, 'lignes_expedition'),
    ]);
    state.expeditions = attachLogiTrakItems(expeditions, lines);
    if (cacheKey) lsSet(cacheKey, JSON.stringify(state.expeditions));
  } catch (error) {
    console.warn('Chargement des envois', error);
    try { state.expeditions = cacheKey ? JSON.parse(lsGet(cacheKey) || '[]') : []; }
    catch { state.expeditions = []; }
    message = state.expeditions.length ? 'Copie locale affichée. La base est indisponible.' : 'Chargement des envois impossible. Réessayez avec le bouton Actualiser.';
  }
  const vBar = $('#visitorBar');
  if (vBar) vBar.classList.toggle('hidden', state.isOperator || state.expeditions.length > 0);
  setEnvoisStatus(message);
  fillFilters();
  applyFilters();

  refMemory = Object.create(null);
  const clients = new Set(['STOCK']);
  const carriers = new Set(['YAZID', 'YALIDINE', 'DJALAL', 'CLIENT', 'AUTRE']);
  for (const expedition of state.expeditions) {
    if (expedition.transporteur) carriers.add(expedition.transporteur.toUpperCase());
    for (const item of expedition.items) {
      const ref = item.reference?.toUpperCase(), des = item.designation?.toUpperCase();
      if (ref && des && !refMemory[ref]) refMemory[ref] = {
        designation: des, unite: item.unite?.toUpperCase() || 'UN', categorie: item.categorie?.toUpperCase() || '',
      };
      if (item.destinataire) clients.add(item.destinataire.toUpperCase());
    }
  }
  const clList = $('#clientsList');
  if (clList) clList.innerHTML = [...clients].map(c => '<option value="' + esc(c) + '">').join('');
  const crList = $('#carriersList');
  if (crList) crList.innerHTML = [...carriers].map(c => '<option value="' + esc(c) + '">').join('');
  fillReferenceOptions();
  if (state.isOperator) fillProductionReferences(state.supabase, refMemory).catch(console.warn);
}

async function fillProductionReferences(client, references) {
  const lots = await readLogiTrakRows(client, 'production', 'id,created_at,reference,designation,unite,categorie');
  if (references !== refMemory) return;
  const seen = new Set();
  lots.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
  for (const lot of lots) {
    const ref = lot.reference?.trim().toUpperCase();
    if (!ref || seen.has(ref)) continue;
    seen.add(ref);
    references[ref] = {
      designation: (lot.designation || references[ref]?.designation || '').toUpperCase(),
      unite: (lot.unite || references[ref]?.unite || 'UN').toUpperCase(),
      categorie: (lot.categorie || references[ref]?.categorie || '').toUpperCase(),
    };
  }
  fillReferenceOptions();
}

function fillReferenceOptions() {
  $('#productsList').innerHTML = Object.entries(refMemory).map(([ref, product]) =>
    '<option value="' + esc(ref) + '" label="' + esc(product.designation) + '">').join('');
}

function fillFilters() {
  const years = [...new Set(state.expeditions.map(e => (e.date_envoi||'').slice(0,4)).filter(Boolean))].sort().reverse();
  const dests = [...new Set(state.expeditions.flatMap(e => (e.items||[]).map(i => (i.destinataire||'').toUpperCase())))].filter(Boolean).sort();
  const carriers = [...new Set(state.expeditions.map(e => e.transporteur))].filter(Boolean).sort();
  
  const fill = (id, first, vals) => {
    const sel = document.getElementById(id); if (!sel) return; const cur = sel.value;
    sel.innerHTML = `<option value="all">${first}</option>` + vals.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join('');
    sel.value = vals.includes(cur) ? cur : 'all';
  };
  fill('filterYear', '🌐 Toutes années', years); 
  fill('filterDest', '🏢 Tous destinataires', dests);
  fill('filterCarrier', '🚛 Tous transporteurs', carriers);

  // Remplissage du sélecteur d'année des statistiques (du 1er janvier au 31 décembre)
  const currentYear = String(algiersToday().slice(0, 4));
  const statYears = [...new Set([currentYear, ...years])].sort().reverse();
  const sSel = document.getElementById('statsYear');
  if (sSel) {
    const prev = sSel.value;
    sSel.innerHTML = statYears.map(y => `<option value="${esc(y)}">📅 Année ${esc(y)}</option>`).join('');
    if (prev && statYears.includes(prev)) sSel.value = prev;
    else if (years.length && !years.includes(currentYear)) sSel.value = years[0];
    else sSel.value = currentYear;
  }
}

// --- RECHERCHE DYNAMIQUE ---
function applyFilters() {
  const q = ($('#searchInput').value || '').toLowerCase().trim();
  const year = $('#filterYear').value;
  if (year !== 'all' && $('#statsYear') && $('#statsYear').value !== year) {
    $('#statsYear').value = year;
  }
  const carr = $('#filterCarrier').value;
  const dest = $('#filterDest').value;
  const statusSel = $('#filterStatus');
  const status = statusSel ? statusSel.value : (state.onlyPending ? 'pending' : 'all');

  // Si aucun envoi en attente, ne pas rester bloqué sur "pending"
  if (state.onlyPending && pendingCount() === 0) {
    state.onlyPending = false;
    if (statusSel && statusSel.value === 'pending') statusSel.value = 'all';
  }

  state.filtered = state.expeditions.filter(e => {
    if (year !== 'all' && !(e.date_envoi||'').startsWith(year)) return false;
    if (status === 'valide' && !isValidated(e)) return false;
    if (status === 'pending' && isValidated(e)) return false;
    if (status === 'all' && state.onlyPending && isValidated(e)) return false;
    if (carr !== 'all' && e.transporteur !== carr) return false;
    if (dest !== 'all' && !(e.items||[]).some(it => (it.destinataire||'').toUpperCase().includes(dest))) return false;
    
    // Recherche textuelle
    if (q) {
      const inHead = [e.date_envoi, e.numero_bl, e.transporteur, e.observations].some(v => (v||'').toLowerCase().includes(q));
      if (inHead) return true;
      
      // Inclure la catégorie dans la recherche
      return (e.items||[]).some(it => 
        [it.reference, it.categorie, it.designation, it.destinataire].some(v => (v||'').toLowerCase().includes(q))
      );
    }
    return true;
  });
  
  syncShipmentExpansion(state.filtered);
  render();
}

// Each shipment stays open by default for seven days after its actual creation.
const shipmentExpansionStatus=new Map();
function shipmentStartsExpanded(shipment,now=Date.now()){
  const created=Date.parse(shipment.created_at);
  return Number.isFinite(created)&&now-created<7*24*3600000;
}
function syncShipmentExpansion(shipments,now=Date.now()){
  let changed=false;
  for(const shipment of shipments){const fresh=shipmentStartsExpanded(shipment,now),old=shipmentExpansionStatus.get(shipment.id);if(old===undefined||old!==fresh){if(fresh)state.expanded.add(shipment.id);else state.expanded.delete(shipment.id);changed=true;}shipmentExpansionStatus.set(shipment.id,fresh);}
  return changed;
}
if(typeof window.setInterval==='function')window.setInterval(()=>{if(!document.hidden&&syncShipmentExpansion(state.filtered))render();},60000);
// ----- Validation des envois par un administrateur -----
const isValidated = e => (e.validation || 'VALIDE') === 'VALIDE';
function shipmentDisplayItems(items) {
  const groups=new Map(), lots=new Map(), mixedAP=new Map(), visible=[];
  for(const item of items) {
    const detail=item.colisage_detail, packing=detail?.ap_pack;
    if(detail?.ap_stock_box_id){
      const key=JSON.stringify([detail.ap_stock_box_id,detail.ap_trace?.type,Number(detail.poids_bobine)]);
      if(!mixedAP.has(key)){const line={...item,quantite:'0',cartons:0,colisage_detail:{...detail,qte:0},boxRanges:[],_apOrders:[]};mixedAP.set(key,line);visible.push(line);}
      const line=mixedAP.get(key);line.quantite=String(Number(line.quantite)+Number(item.quantite));line.cartons+=Number(item.cartons)||0;line.colisage_detail.qte=Number(line.quantite);
      if(detail.ap_trace){line.boxRanges.push('De '+detail.ap_trace.first+' à '+detail.ap_trace.last);if(!line._apOrders.includes(detail.ap_trace.ap_numero))line._apOrders.push(detail.ap_trace.ap_numero);line.designation=[apProductSpec(detail.ap_trace.type)?.label,line._apOrders.join(' + '),'Carton mixte '+detail.carton_mixte].filter(Boolean).join(' · ');}
      continue;
    }
    if(!detail?.ap_production_id || !apProductSpec(packing?.type)) {
      if(detail?.ap_production_id||!item.reference) {visible.push(item);continue;}
      const normalize=value=>String(value||'').trim().toUpperCase();
      const key=JSON.stringify([normalize(item.reference),normalize(item.destinataire||'STOCK'),normalize(item.unite||'UN')]);
      if(!lots.has(key)) {
        const line={...item,quantite:'0',cartons:0,colisage_detail:null};
        lots.set(key,line);
        visible.push(line);
      }
      const line=lots.get(key);
      line.quantite=String(Number(line.quantite)+Number(digitsOnly(item.quantite)));
      line.cartons+=cartonsOfItem(item);
      continue;
    }
    if(detail?.ap_stock_box_id){visible.push(item);continue;}
    const spec=apProductSpec(packing.type), settings=apPackingSettings(packing.settings,spec);
    const key=JSON.stringify([packing.groupId||packing.orderId||packing.orderNumber||item.destinataire,item.destinataire,packing.type,settings,!!packing.settings?.regroupement_h2]);
    if(!groups.has(key)) {
      const group={item,spec,settings:packing.settings,order:packing.groupOrderNumbers||packing.orderNumber,quantity:0,ranges:[]};
      groups.set(key,group);
      visible.push(group);
    }
    const group=groups.get(key);
    group.quantity+=Number(item.quantite);
    const range=detail.ap_range;
    if(range && APcalc.numericRange(range.first,range.last)?.quantity===BigInt(item.quantite)) group.ranges.push(range);

  }
  const grouped=new Set(groups.values());
  return visible.flatMap(entry=>{
    if(!grouped.has(entry)) return [entry];
    const parts=apShipmentParts(entry.quantity,entry.spec,entry.settings);
    const ranges=entry.ranges.map(r=>[r.first,r.last].map(v=>BigInt(v.replace(/\s/g,'')))).sort((a,b)=>a[0]<b[0]?-1:1);
    let boxRanges=[];
    if(ranges.reduce((n,[a,b])=>n+b-a+1n,0n)===BigInt(entry.quantity)) {
      const segments=[];
      for(const range of ranges) {
        const last=segments.at(-1);
        if(last&&last[1]+1n===range[0]) last[1]=range[1];
        else segments.push(range);
      }
      const format=n=>String(n).padStart(8,'0').replace(/^(\d{2})(\d{3})(\d{3})$/,'$1 $2 $3');
      for(const part of parts) for(let i=0;i<part.nb;i++) {
        let rest=BigInt(part.qte);
        const spans=[];
        while(rest>0n) {
          const [start,end]=segments[0], size=end-start+1n, take=rest<size?rest:size;
          spans.push('De '+format(start)+' à '+format(start+take-1n));
          if(take===size) segments.shift(); else segments[0][0]+=take;
          rest-=take;
        }
        boxRanges.push(part.type+' '+(boxRanges.length+1)+' · '+spans.join(' / '));
      }
    }
    return [{...entry.item,boxRanges,designation:[entry.spec.label,entry.order,[...new Set(parts.map(part=>part.type))].join(' + ')].filter(Boolean).join(' · '),
      quantite:String(entry.quantity),cartons:parts.reduce((total,part)=>total+part.nb,0)}];
  });
}
function shipmentValidationLabel(shipment,isAdmin){if(!isAdmin)return 'Validé';if(shipment.valide_par==='Automatique (24 h)')return 'Validé (24h)';return 'Validé'+(shipment.valide_par&&shipment.valide_par!=='(historique)'?' par '+shipment.valide_par:'');}
function cartonsOfItem(it) { const n = parseInt(it?.cartons); return Number.isFinite(n) ? n : 1; }
function shipmentAutoValidationDate(expedition) {
 const created=Date.parse(expedition.created_at);return Number.isFinite(created)?new Date(created+24*3600000):null;
}
function shipmentAutoValidationLabel(expedition){const due=shipmentAutoValidationDate(expedition);return due?'Validation automatique prévue le '+due.toLocaleString('fr-FR',{timeZone:'Africa/Algiers',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}):'Heure de création indisponible';}
function pendingCount() { return state.expeditions.filter(e => !isValidated(e)).length; }

async function preflightShipment(id) {
 const {data,error}=await state.supabase.rpc('lt_check_shipment',{p_id:id});
 if(error){toast('Contrôle indisponible : '+error.message+'. Vérifiez la migration 5.8.1.','error');return false;}
 const errors=[...new Set(data?.errors||[])],warnings=[...new Set(data?.warnings||[])];
 if(errors.length){await confirmDialog('Validation impossible :\n'+errors.join('\n'),'Fermer','Retour');return false;}
 if(warnings.length&&!await confirmDialog('Points à vérifier avant le départ :\n'+warnings.join('\n')+'\nConfirmer la validation ?'))return false;
 return true;
}
async function validerEnvoi(id, ok = true) {
  if (!state.isAdmin) return toast('Seul un administrateur peut valider un envoi.', 'warning');
  if(ok&&!await preflightShipment(id))return;
  const { error } = await state.supabase.rpc('valider_expedition', { p_id: id, p_valide: ok });
  if (error) return toast('Échec : ' + (error.message || error), 'error');
  toast(ok ? 'Envoi validé.' : 'Validation annulée : l\'envoi est de nouveau à valider.', 'success');
  await fetchData();
}
async function validerTout() {
  if (!state.isAdmin) return;
  const n = pendingCount();
  if (!n) return toast('Aucun envoi à valider.', 'info');
  if (!await confirmDialog(`Valider les ${n} envoi(s) en attente ?`)) return;
  for(const shipment of state.expeditions.filter(e=>!isValidated(e)))if(!await preflightShipment(shipment.id))return;
  const { data, error } = await state.supabase.rpc('valider_toutes_expeditions');
  if (error) return toast('Échec : ' + (error.message || error), 'error');
  toast(`${data ?? n} envoi(s) validé(s).`, 'success');
  state.onlyPending = false;
  await fetchData();
}
function showPending(on) {
  state.onlyPending = Boolean(on);
  const statusSel = $('#filterStatus');
  if (statusSel) statusSel.value = on ? 'pending' : 'all';
  applyFilters();
}
function renderValidationBar() {
  const bar = $('#validationBar'); if (!bar) return;
  const n = pendingCount();
  if (window.LTNavRefreshPending) window.LTNavRefreshPending(state.isOperator ? n : 0);
  if (!state.isOperator || !n) {
    bar.classList.add('hidden');
    if (state.onlyPending) {
      state.onlyPending = false;
      const statusSel = $('#filterStatus');
      if (statusSel && statusSel.value === 'pending') statusSel.value = 'all';
    }
    return;
  }
  bar.classList.remove('hidden');
  bar.innerHTML = `<div class="flex items-center gap-3 min-w-0"><div class="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style="background:rgba(245,158,11,.18);color:#f59e0b"><i class="fa-solid fa-bell"></i></div>
      <div class="min-w-0"><div class="text-sm font-extrabold">${n} envoi(s) ${state.isAdmin ? 'à valider' : 'en attente de validation par un administrateur'}</div>
      <div class="text-[11px]" style="color:var(--text-muted)">Seuls les envois validés sont comptabilisés (statistiques, compteurs). Les quantités sont déjà réservées.</div></div></div>
    <div class="flex items-center gap-2 flex-wrap">
      <button type="button" class="btn btn-secondary" onclick="showPending(${state.onlyPending ? 'false' : 'true'})"><i class="fa-solid fa-filter text-xs"></i>${state.onlyPending ? 'Tout afficher' : 'Voir ces envois'}</button>
      ${state.isAdmin ? '<button type="button" class="btn btn-primary" onclick="validerTout()"><i class="fa-solid fa-check-double"></i>Tout valider</button>' : ''}
    </div>`;
}

function render() {
  // --- Mise à jour des KPIs ---
  let cartons = 0, items = 0; const carriers = {};
  const today = logitrakToday();
  const counted = state.filtered.filter(e => isValidated(e) && e.date_envoi && e.date_envoi <= today);
  counted.forEach(e => { carriers[e.transporteur] = (carriers[e.transporteur]||0) + 1; (e.items||[]).forEach(it => { items++; cartons += cartonsOfItem(it); }); });
  const top = Object.entries(carriers).sort((a,b) => b[1]-a[1])[0] || ['—', 0];
  $('#kpiDays').textContent = counted.length; $('#kpiItems').textContent = items; $('#kpiCartons').textContent = cartons;
  $('#kpiCarrier').textContent = top[0]; $('#kpiCarrierShare').textContent = `${top[1]} départ(s)`;
  const y = $('#filterYear').value; $('#kpiYear').textContent = y === 'all' ? 'Toutes années' : y;


  renderValidationBar();
  const box = $('#dateView');
  if (!state.filtered.length) {
    box.innerHTML = `<div class="panel p-12 text-center" style="color:var(--text-muted)"><i class="fa-regular fa-folder-open text-4xl mb-3 block" style="color:var(--text-dim)"></i><h4 class="text-base font-bold" style="color:var(--text)">Aucun départ trouvé</h4><p class="text-xs mt-1">Aucune expédition ne correspond à vos filtres.</p><button onclick="resetFilters()" class="btn btn-primary mt-4"><i class="fa-solid fa-rotate-left"></i>Réinitialiser</button></div>`;
    $('#tableBody').innerHTML = '<tr><td colspan="11" class="p-8 text-center">Aucun envoi à afficher.</td></tr>';
    return;
  }
  
  box.innerHTML = state.filtered.map(e => {
    const displayItems=shipmentDisplayItems(e.items||[]);
    const cartons = displayItems.reduce((s,it) => s + cartonsOfItem(it), 0);
    const count = displayItems.length, isExpanded = state.expanded.has(e.id);
    
    const isExpired = (new Date() - new Date(e.created_at)) >= 24 * 3600 * 1000;
    const validated = isValidated(e);
    const canEdit = state.isAdmin || (!isExpired && !validated);
    const lockMsg = validated ? 'Envoi validé : seul un administrateur peut le modifier.' : 'Délai de 24h dépassé. Seul un admin peut modifier.';
    const valBtn = state.isAdmin
      ? (validated
          ? `<button onclick="validerEnvoi('${esc(e.id)}', false)" class="btn-icon" title="Annuler la validation" aria-label="Annuler la validation"><i class="fa-solid fa-rotate-left text-slate-400"></i></button>`
          : `<button onclick="validerEnvoi('${esc(e.id)}', true)" class="btn btn-primary" style="padding:6px 12px" title="Valider cet envoi"><i class="fa-solid fa-check"></i><span class="hidden sm:inline">Valider</span></button>`)
      : '';
    const statusBadge = validated
      ? `<span class="badge" title="${esc(state.isAdmin && e.valide_at ? 'Validé le ' + new Date(e.valide_at).toLocaleString('fr-FR') : '')}" style="background:var(--success-bg);color:var(--success);border-color:var(--success)"><i class="fa-solid fa-circle-check"></i>${esc(shipmentValidationLabel(e,state.isAdmin))}</span>`
      : `<span class="badge shipment-in-progress"><i aria-hidden="true"></i>En cours</span>`;
    const editBtn = canEdit 
      ? `<button onclick="openExpeditionModal('${esc(e.id)}')" class="op-only btn-icon" title="Modifier"><i class="fa-solid fa-pen-to-square text-amber-400"></i></button>
         <button onclick="deleteExpedition('${esc(e.id)}')" class="op-only btn-icon" title="Supprimer"><i class="fa-regular fa-trash-can text-rose-400"></i></button>`
      : `<button onclick="toast('${esc(lockMsg)}','warning')" class="op-only btn-icon" title="${esc(lockMsg)}"><i class="fa-solid fa-lock text-slate-500"></i></button>`;

    return `
      <article class="panel overflow-hidden">
        <header class="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 cursor-pointer select-none" onclick="toggleAccordion('${esc(e.id)}')">
          <div class="flex items-center gap-4 min-w-0">
            <div class="w-12 h-12 rounded-lg shipment-date flex flex-col items-center justify-center flex-shrink-0">
              <span class="text-[9px] font-black uppercase leading-none">${esc(dayName(e.date_envoi))}</span><span class="text-sm font-black leading-none mt-1">${esc(dayNumber(e.date_envoi))}</span>
            </div>
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2"><h3 class="font-extrabold text-sm sm:text-base">${esc(fmtDate(e.date_envoi))}</h3><span class="badge font-mono-code" style="background:var(--info-bg);color:var(--info);border-color:var(--info)">${esc(e.numero_bl || 'SANS NUM')}</span>${statusBadge}</div>${!validated?`<p class="text-xs mt-1" style="color:var(--text-muted)">${esc(shipmentAutoValidationLabel(e))}</p>`:''}
              <div class="flex flex-wrap items-center gap-2 mt-1 text-xs" style="color:var(--text-muted)"><span class="inline-flex items-center gap-1 font-semibold" style="color:var(--text)"><i class="fa-solid fa-truck text-indigo-400 text-[11px]"></i>${esc(e.transporteur)}</span><span>•</span><span class="font-bold text-amber-400"><i class="fa-solid fa-box text-[11px]"></i> ${cartons} carton(s)</span><span>•</span><span>${count} article(s)</span></div>
            </div>
          </div>
          <div class="flex items-center gap-2" onclick="event.stopPropagation()">
            <a href="colisage.html?id=${encodeURIComponent(e.id)}" class="btn-icon" title="Fiche de colisage"><i class="fa-solid fa-boxes-packing text-amber-500"></i></a>
            <button onclick="printExpedition('${esc(e.id)}')" class="btn-icon" title="Imprimer BL"><i class="fa-solid fa-print text-indigo-400"></i></button>
            <button onclick="sendExpeditionByEmail('${esc(e.id)}')" class="btn-icon" title="Préparer le tableau pour e-mail" aria-label="Préparer le tableau pour e-mail"><i class="fa-solid fa-envelope text-sky-400"></i></button>
            <button onclick="sendExpeditionByWhatsApp('${esc(e.id)}')" class="btn-icon" title="Partager le tableau par WhatsApp" aria-label="Partager le tableau par WhatsApp"><i class="fa-brands fa-whatsapp text-emerald-400"></i></button>
            ${valBtn}
            ${editBtn}
            <div class="w-8 h-8 rounded-xl flex items-center justify-center" style="background:var(--bg-hover); color:var(--text-muted)"><i id="icon-${esc(e.id)}" class="fa-solid fa-chevron-down text-xs transition-transform ${isExpanded?'rotate-180':''}"></i></div>
          </div>
        </header>
        <div id="content-${esc(e.id)}" class="${isExpanded?'':'hidden'} border-t" style="border-color:var(--border)">
          ${e.observations ? `<div class="px-5 py-2.5 text-xs flex items-center gap-2" style="background:rgba(99,102,241,.08);border-bottom:1px solid rgba(99,102,241,.2);color:#a5b4fc"><i class="fa-solid fa-circle-info"></i><span>${esc(e.observations)}</span></div>` : ''}
          <div class="overflow-x-auto">
            <table class="w-full text-xs">
              <thead style="background:var(--bg-input)"><tr class="text-[10px] font-bold uppercase tracking-wider" style="color:var(--text-muted)"><th class="p-3 pl-5 text-left">Référence</th><th class="p-3 text-left">Catégorie</th><th class="p-3 text-left">Désignation</th><th class="p-3 text-left">Destinataire</th><th class="p-3 text-center">Unité</th><th class="p-3 text-right">Quantité</th><th class="p-3 text-center">Cartons</th></tr></thead>
              <tbody class="divide-y" style="border-color:var(--border)">
                ${displayItems.map(it => `<tr class="hover:bg-[var(--bg-hover)] transition"><td class="p-3 pl-5 font-mono-code font-bold text-indigo-400">${esc(it.reference || '-')}</td><td class="p-3 text-slate-400 font-semibold text-xs uppercase">${esc(it.categorie || '-')}</td><td class="p-3 font-semibold">${esc(it.designation || '-')}${(it.boxRanges||[]).map(range=>`<div class="text-xs font-mono-code">${esc(range)}</div>`).join('')}</td><td class="p-3"><span class="badge ${it.destinataire==='STOCK'?'badge-stock':'badge-client'}">${esc(it.destinataire || 'STOCK')}</span></td><td class="p-3 text-center font-mono-code" style="color:var(--text-muted)">${esc(it.unite || 'UN')}</td><td class="p-3 text-right font-mono-code font-bold">${fmtNum(it.quantite)}</td><td class="p-3 text-center font-bold text-amber-400">${(it.colisage_detail?.sans_carton?'Sans carton':it.colisage_detail && it.colisage_detail.mixte ? 'mixte' : esc(it.cartons ?? '1'))}</td></tr>`).join('') || '<tr><td colspan="7" class="p-4 text-center text-xs" style="color:var(--text-muted)">Aucun article</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      </article>`;
  }).join('');

  const body = $('#tableBody'); let html = '';
  state.filtered.forEach(e => shipmentDisplayItems(e.items||[]).forEach(it => {
    html += `<tr class="hover:bg-[var(--bg-hover)] transition"><td class="p-3 pl-5 font-bold whitespace-nowrap">${esc(fmtDate(e.date_envoi))}</td><td class="p-3 font-mono-code text-indigo-400">${esc(e.numero_bl || '-')}</td><td class="p-3 font-semibold">${esc(e.transporteur)}</td><td class="p-3 font-mono-code font-bold text-indigo-400">${esc(it.reference || '-')}</td><td class="p-3 font-semibold text-slate-400 text-xs uppercase">${esc(it.categorie || '-')}</td><td class="p-3">${esc(it.designation || '-')}</td><td class="p-3"><span class="badge ${it.destinataire==='STOCK'?'badge-stock':'badge-client'}">${esc(it.destinataire || 'STOCK')}</span></td><td class="p-3 text-center" style="color:var(--text-muted)">${esc(it.unite || 'UN')}</td><td class="p-3 text-right font-mono-code font-bold">${fmtNum(it.quantite)}</td><td class="p-3 text-center font-bold text-amber-400">${(it.colisage_detail && it.colisage_detail.mixte ? 'mixte' : esc(it.cartons ?? '1'))}</td><td class="p-3 text-xs truncate max-w-xs" style="color:var(--text-muted)">${esc(e.observations || '-')}</td></tr>`;
  }));
  body.innerHTML = html || `<tr><td colspan="11" class="p-8 text-center text-xs" style="color:var(--text-muted)">Aucune expédition</td></tr>`;
}

function toggleAccordion(id) {
  const content = document.getElementById('content-'+id), icon = document.getElementById('icon-'+id); if (!content) return;
  const isHidden = content.classList.toggle('hidden'); icon?.classList.toggle('rotate-180', !isHidden);
  if (isHidden) state.expanded.delete(id); else state.expanded.add(id);
}
function toggleAllAccordions() {
  if (state.expanded.size === state.filtered.length) state.expanded.clear(); else state.expanded = new Set(state.filtered.map(e => e.id));
  render(); toast(state.expanded.size ? 'Toutes les dates dépliées' : 'Toutes les dates repliées', 'info');
}
function switchView(v) {
  const dateBox = $('#dateView'), tableBox = $('#tableView'), bD = $('#viewBtnDate'), bT = $('#viewBtnTable');
  const active = 'px-3 py-1.5 rounded-lg text-xs font-bold transition selected-view', idle = 'px-3 py-1.5 rounded-lg text-xs font-semibold transition';
  if (v === 'date') { dateBox.classList.remove('hidden'); tableBox.classList.add('hidden'); bD.className = active; bT.className = idle; bT.style.color = 'var(--text-muted)'; }
  else { dateBox.classList.add('hidden'); tableBox.classList.remove('hidden'); bT.className = active; bT.style.color = ''; bD.className = idle; bD.style.color = 'var(--text-muted)'; }
}
function resetFilters() {
  state.onlyPending = false;
  const statusSel = $('#filterStatus');
  if (statusSel) statusSel.value = 'all';
  $('#searchInput').value = '';
  $('#filterYear').value = 'all';
  $('#filterCarrier').value = 'all';
  $('#filterDest').value = 'all';
  applyFilters();
}

let rowCounter = 0;

function nextNumEnvoi(dateStr) {
  let y = '', m = '';
  if (dateStr && dateStr.length >= 7) {
    y = dateStr.slice(2, 4);
    m = dateStr.slice(5, 7);
  } else {
    const dz = algiersToday();
    y = dz.slice(2, 4);
    m = dz.slice(5, 7);
  }
  const prefix = `ENV${y}${m}-`;
  const re = new RegExp('^' + prefix + '(\\d+)$');
  let max = 0;
  (state.expeditions || []).forEach(e => {
    const match = re.exec(e.numero_bl || '');
    if (match) max = Math.max(max, +match[1]);
  });
  return `${prefix}${String(max + 1).padStart(4, '0')}`;
}

function openExpeditionModal(id) {
  const packingEditor=document.getElementById('dispatchPackingEditor');if(packingEditor){packingEditor.dataset.signature='';packingEditor._currentRows=null;}
  if (!requireOperator()) return;
  const isEdit = !!id, exp = isEdit ? state.expeditions.find(e => e.id === id) : null;
  if (isEdit && !exp) return;
  
  if (isEdit) {
    const isExpired = (new Date() - new Date(exp.created_at)) >= 24 * 3600 * 1000;
    if (!state.isAdmin && (isExpired || isValidated(exp))) return toast('Cet envoi est verrouillé pour les opérateurs.', 'error');
  }

  $('#expId').value = isEdit ? exp.id : '';
  $('#expTitle').textContent = isEdit ? `Modifier l'envoi du ${fmtDate(exp.date_envoi)}` : 'Nouvel envoi';
  const today = algiersToday();
  $('#formDate').value = isEdit ? exp.date_envoi : today;
  $('#formBL').value = isEdit ? (exp.numero_bl || '') : nextNumEnvoi(today);
  // N° d'envoi verrouillé : seul l'administrateur peut le modifier
  $('#formBL').readOnly = !state.isAdmin;
  $('#formBL').classList.toggle('field-locked', !state.isAdmin);
  $('#formBL').title = state.isAdmin ? "N° d'envoi (modifiable par l'administrateur)" : "N° d'envoi verrouillé : seul l'administrateur peut le modifier";
  $('#blLock')?.classList.toggle('hidden', state.isAdmin);
  $('#formCarrier').value = isEdit ? exp.transporteur : 'YAZID';
  $('#formObs').value = isEdit ? (exp.observations || '') : '';
  
  $('#formDate').onchange = (e) => {
    if (!isEdit && e.target.value) {
      $('#formBL').value = nextNumEnvoi(e.target.value);
    }
  };

  $('#apOrderPicker').hidden=true;
  $('#itemsBody').innerHTML = ''; (isEdit ? exp.items : [{}]).forEach(it => addItemRow(it));
  updateModalTotals(); openModal('expeditionModal');
}
// Détail du colisage porté par une ligne (cartons utilisés, mandrin, matière…)
function getDetail(tr) { try { return tr.dataset.detail ? JSON.parse(tr.dataset.detail) : null; } catch (e) { return null; } }
function setDetail(tr, d) { tr.dataset.detail = d ? JSON.stringify(d) : ''; refreshProdTag(tr); }
// Cartons d'une quantité à partir du colisage figé de la ligne
function packingFromDetail(d, qty) {
  return window.LTColis.packing({
    quantite_produite: parseInt(qty, 10) || 0, qte_par_carton: d.qpc, type_carton: d.type_carton, reliquat_carton: d.reliquat_carton,
    poids_bobine: d.poids_bobine, poids_carton_vide: d.poids_carton_vide, poids_carton: d.poids_carton,
  }, parseInt(qty, 10) || 0);
}
function refreshProdTag(tr) {
  const tg = tr.querySelector('[data-prodtag]'); if (!tg) return;
  const d = getDetail(tr);
  if (d && d.reception_id) {
    tg.textContent = (d.type_entree === 'RETOUR' ? 'Retour SAV ' : 'Réception ') + (d.numero_reception || '') + (d.provenance ? ' • ' + d.provenance : '');
    tg.classList.remove('hidden');
    return;
  }
  if (!tr.dataset.prod) { tg.classList.add('hidden'); tg.textContent = ''; return; }
  let txt = 'OF ' + (tr.dataset.of || '');
  if (d && d.mixte) txt += ' • carton mixte' + (d.carton_mixte ? ' ' + d.carton_mixte : '') + (d.stock_box_id ? ' · ' + d.stock_box_id.slice(0, 8).toUpperCase() : '');
  else if (d && d.manual) txt += ' • cartons modifiés' + (window.LTColis.typesText(d) ? ' (' + window.LTColis.typesText(d) + ')' : '');
  else if(d?.sans_carton)txt+=' • Sans carton (vrac)';
  else if (d && d.parts && d.parts.length) txt += ' • ' + window.LTColis.text(d.parts);
  tg.textContent = txt; tg.classList.remove('hidden');
}

function addItemRow(item = {}) {
  const rowId = 'r' + (++rowCounter), tr = document.createElement('tr'); tr.dataset.rowId = rowId;
  tr.innerHTML = `
    <td class="p-2"><input class="inp font-mono-code input-uppercase" data-field="reference" list="productsList" value="${esc(item.reference||'')}" placeholder="📷 Réf" title="Toucher la case vide pour scanner un code-barres ou DataMatrix"><div data-prodtag class="text-[10px] mt-1 font-bold text-amber-500 hidden"></div></td>
    <td class="p-2"><input class="inp input-uppercase" data-field="categorie" list="categoriesList" value="${esc(item.categorie||'')}" placeholder="Catégorie"></td> <!-- NOUVEAU -->
    <td class="p-2"><input class="inp input-uppercase" data-field="designation" value="${esc(item.designation||'')}" placeholder="Désignation"></td>
    <td class="p-2"><input class="inp input-uppercase" data-field="destinataire" list="clientsList" value="${esc(item.destinataire||'STOCK')}"></td>
    <td class="p-2"><input class="inp text-center input-uppercase" data-field="unite" list="unitsList" value="${esc(item.unite||'UN')}"></td>
    <td class="p-2"><input class="inp text-right font-mono-code" data-field="quantite" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" maxlength="9" placeholder="0" title="Nombre entier uniquement (sans virgule)" value="${esc(digitsOnly(item.quantite))}"></td>
    <td class="p-2"><input class="inp text-center font-bold text-amber-400" data-field="cartons" type="number" min="${item.colisage_detail?.sans_carton?0:1}" ${item.colisage_detail?.sans_carton?'readonly':''} ${(item.colisage_detail && item.colisage_detail.mixte) ? 'disabled placeholder="mixte" value=""' : `value="${esc(item.cartons ?? '1')}"`}></td>
    <td class="p-2 text-center"><button type="button" class="btn-icon" data-remove aria-label="Supprimer"><i class="fa-solid fa-xmark text-rose-400 text-xs"></i></button></td>`;
  $('#itemsBody').appendChild(tr);
  // Données issues de la production et de son colisage (copie figée enregistrée avec la ligne)
  tr.dataset.prod = item.production_id || '';
  tr.dataset.of = item.of_numero || '';
  tr.dataset.linkRef = String(item.reference || '').toUpperCase();
  const det = item.colisage_detail && Object.keys(item.colisage_detail).length ? item.colisage_detail : null;
  tr.dataset.detail = det ? JSON.stringify(det) : '';
  if (det && det.reception_id) tr.dataset.reception = det.reception_id;
  if (det && det.mixte) tr.dataset.mixte = '1';
  if(det?.ap_stock_box_id)tr.dataset.apStockBox=det.ap_stock_box_id;
  if (det?.ap_production_id) {
    for (const field of ['reference','categorie','designation','destinataire','unite','cartons',...(!det.ap_pack?['quantite']:[])]) {
      tr.querySelector('[data-field="'+field+'"]').readOnly = true;
    }
  }
  if (det?.stock_box_id) {
    tr.dataset.stockBox = det.stock_box_id;
    tr.querySelector('[data-field="reference"]').readOnly = true;
    tr.querySelector('[data-field="quantite"]').readOnly = true;
    const client = tr.querySelector('[data-field="destinataire"]');
    client.addEventListener('input', () => {
      $$('#itemsBody tr').filter(row => row.dataset.stockBox === det.stock_box_id).forEach(row => {
        if (row !== tr) row.querySelector('[data-field="destinataire"]').value = client.value;
      });
    });
  }
  if (item.cartonsManual || (det && det.manual)) tr.dataset.cartonsManual = '1';
  refreshProdTag(tr);

  // Si l'opérateur change le nombre de cartons à la main, le colisage automatique est remplacé
  tr.querySelector('[data-field="cartons"]').addEventListener('input', (e) => {
    const cleanC = digitsOnly(e.target.value);
    e.target.value = getDetail(tr)?.sans_carton?'0':cleanC || '1';
    tr.dataset.cartonsManual = '1';
    const d = getDetail(tr); if (d && !d.mixte) { d.manual = true; d.parts = []; setDetail(tr, d); }
    updateModalTotals();
  });
  const qtyInput = tr.querySelector('[data-field="quantite"]');
  qtyInput.addEventListener('input', () => {
    const clean = digitsOnly(qtyInput.value);
    if (clean !== qtyInput.value) { qtyInput.value = clean; flashError(qtyInput); }
    qtyInput.classList.remove('inp-error');
    const d = getDetail(tr);
    if (d?.ap_pack && Number(clean)>0) {
      d.parts=apShipmentParts(Number(clean),apProductSpec(d.ap_pack.type),d.ap_pack.settings);
      setDetail(tr,d);
      tr.querySelector('[data-field="cartons"]').value=d.parts.reduce((sum,part)=>sum+part.nb,0);
    } else if (d && d.mixte) { d.qte = parseInt(clean, 10) || 0; setDetail(tr, d); }
    else if (d && d.qpc && tr.dataset.cartonsManual !== '1') {
      // ligne issue d'un colisage : les cartons se recalculent à partir de la quantité
      const pk = packingFromDetail(d, clean);
      if (pk) { d.parts = pk.parts; d.manual = false; setDetail(tr, d); tr.querySelector('[data-field="cartons"]').value = pk.total; }
    }
    updateModalTotals();
  });
  tr.querySelector('[data-remove]').addEventListener('click', () => {
    if(tr.dataset.apStockBox){$$('#itemsBody tr').filter(row=>row.dataset.apStockBox===tr.dataset.apStockBox).forEach(row=>row.remove());}
    else if (tr.dataset.stockBox) {
      $$('#itemsBody tr').filter(row => row.dataset.stockBox === tr.dataset.stockBox).forEach(row => row.remove());
    } else tr.remove();
    updateModalTotals();
  });

  const refInput = tr.querySelector('[data-field="reference"]');
  const catInput = tr.querySelector('[data-field="categorie"]');
  const desInput = tr.querySelector('[data-field="designation"]');
  const unitInput = tr.querySelector('[data-field="unite"]');

  // Si l'utilisateur change la référence d'une ligne importée, le lien avec la production / réception est coupé
  refInput.addEventListener('input', () => {
    if ((tr.dataset.prod || tr.dataset.reception) && refInput.value.trim().toUpperCase() !== tr.dataset.linkRef) {
      tr.dataset.prod = ''; tr.dataset.reception = ''; tr.dataset.of = ''; tr.dataset.detail = ''; tr.dataset.cartonsManual = ''; tr.dataset.mixte = '';
      const cin = tr.querySelector('[data-field="cartons"]'); cin.disabled = false; if (!cin.value) cin.value = '1';
      refreshProdTag(tr); updateModalTotals();
    }
  });
  // Auto-complétion : désignation, unité et catégorie seulement (le colisage vient de « Importer depuis la production »)
  refInput.addEventListener('change', (e) => {
    const ref = e.target.value.trim().toUpperCase();
    if (ref && refMemory[ref]) {
      desInput.value = refMemory[ref].designation;
      if (unitInput) unitInput.value = refMemory[ref].unite;
      if (catInput && refMemory[ref].categorie) catInput.value = refMemory[ref].categorie;
    }
  });

  updateModalTotals();
}
// Garde uniquement les chiffres (supprime virgules, points, espaces, lettres, signes) et les zéros en tête
function digitsOnly(v) {
  const d = String(v ?? '').replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '');
  return d;
}
function flashError(input) {
  input.classList.add('inp-error');
  setTimeout(() => input.classList.remove('inp-error'), 700);
}
// Renvoie le premier champ quantité invalide (vide ou 0) parmi les lignes remplies
function firstBadQuantity() {
  for (const tr of $$('#itemsBody tr')) {
    const val = f => tr.querySelector(`[data-field="${f}"]`).value.trim();
    if (!val('reference') && !val('designation')) continue;
    const q = tr.querySelector('[data-field="quantite"]');
    if (!/^[0-9]+$/.test(q.value) || parseInt(q.value, 10) < 1) return q;
  }
  return null;
}
function regroupAPCartons(rows) {
  const groups=new Map();
  for(const row of rows) {
    const detail=getDetail(row), packing=detail?.ap_pack;
    if(detail?.ap_stock_box_id || !packing?.orderId || !apProductSpec(packing.type)) continue;
    const key=JSON.stringify([packing.groupId||packing.orderId,packing.type,apPackingSettings(packing.settings,apProductSpec(packing.type))]);
    if(!groups.has(key)) groups.set(key,[]);
    groups.get(key).push({row,detail,packing});
  }
  for(const group of groups.values()) {
    const {packing}=group[0];
    const quantity=group.reduce((sum,{row})=>sum+Number(digitsOnly(row.querySelector('[data-field="quantite"]').value)),0);
    const parts=apShipmentParts(quantity,apProductSpec(packing.type),packing.settings);
    group.forEach(({row,detail},index)=>{
      row.hidden=true;
      detail.parts=index===0?parts:[];
      setDetail(row,detail);
      row.querySelector('[data-field="cartons"]').value=index===0?parts.reduce((sum,part)=>sum+part.nb,0):0;
    });
  }
}
function renderAPCartonSummary(rows) {
  const box=$('#apCartonSummary');
  const groups=new Map();
  for(const row of rows) {
    const packing=getDetail(row)?.ap_pack;
    if(!packing?.orderId) continue;
    const packingKey=packing.groupId||packing.orderId;
    if(!groups.has(packingKey)) groups.set(packingKey,[]);
    groups.get(packingKey).push(row);
  }
  box.replaceChildren();
  for(const group of groups.values()) {
    const packing=getDetail(group[0]).ap_pack;
    const cartons=group.reduce((sum,row)=>sum+Number(row.querySelector('[data-field="cartons"]').value),0);
    const quantity=group.reduce((sum,row)=>sum+Number(row.querySelector('[data-field="quantite"]').value),0);
    const div=document.createElement('div');
    div.className='panel-soft p-3 flex flex-wrap items-center justify-between gap-2';
    const label=document.createElement('span');
    label.textContent=[packing.groupOrderNumbers||packing.orderNumber,group[0].querySelector('[data-field="destinataire"]').value,fmtNum(quantity)+' ID',cartons+' carton(s)'].filter(Boolean).join(' · ');
    const remove=document.createElement('button');
    remove.type='button'; remove.className='btn btn-secondary'; remove.textContent='Retirer';
    remove.onclick=()=>{ group.forEach(row=>row.remove()); updateModalTotals(); };
    div.append(label,remove);
    box.append(div);
  }
}
function regroupReferenceCartons(rows) {
  const groups=new Map();
  for(const row of rows) {
    const detail=getDetail(row);
    if(!detail?.stock_par_reference||detail.dispatch_plan||detail.manual||!detail.qpc||!detail.type_carton) continue;
    const field=name=>row.querySelector('[data-field="'+name+'"]').value;
    if(!field('reference')) continue;
    const key=JSON.stringify([field('reference'),field('destinataire'),field('unite'),
      detail.type_carton,detail.qpc,detail.poids_bobine,detail.poids_carton,detail.poids_carton_vide]);
    if(!groups.has(key)) groups.set(key,[]);
    groups.get(key).push({row,detail,quantity:parseQty(field('quantite'))});
  }
  for(const group of groups.values()) {
    const d=group[0].detail, qty=group.reduce((sum,item)=>sum+item.quantity,0);
    const pack=packingFor({colisage_valide:true,type_carton:d.type_carton,qte_par_carton:d.qpc,
      poids_bobine:d.poids_bobine,poids_carton:d.poids_carton,poids_carton_vide:d.poids_carton_vide},qty);
    if(!pack) continue;
    group.forEach(({row,detail},index)=>{
      detail.parts=index?[]:pack.parts;
      setDetail(row,detail);
      row.querySelector('[data-field="cartons"]').value=index?0:pack.total;
    });
  }
}
function updateModalTotals() {
  const rows = $$('#itemsBody tr'); let total = 0;
  regroupAPCartons(rows);
  regroupReferenceCartons(rows);
  renderAPCartonSummary(rows);
  const mixed = new Set();
  rows.forEach(tr => {
    if (tr.dataset.mixte === '1') { mixed.add(tr.dataset.stockBox || tr.dataset.apStockBox || 'historique'); return; }
    total += cartonsOfItem({cartons:tr.querySelector('[data-field="cartons"]').value});
  });
  total += mixed.size;
  $('#modalTotal').textContent = `Total : ${total} carton(s)` + (mixed.size ? ` (dont ${mixed.size} mixte(s))` : '');
  $('#itemsCount').textContent = `${rows.length}`;
  if(typeof renderDispatchPacking==='function')renderDispatchPacking();
}
function collectItems() {
  const mixed = new Set();
  return $$('#itemsBody tr').map(tr => {
    const get = f => tr.querySelector(`[data-field="${f}"]`).value.trim().toUpperCase();
    const d = getDetail(tr), mixte = !!(d && d.mixte);
    let cartons = cartonsOfItem({cartons:get('cartons')});
    if (mixte) {
      const key = tr.dataset.stockBox || d.ap_stock_box_id || 'historique';
      cartons = mixed.has(key) ? 0 : 1;
      mixed.add(key);
      d.qte = parseInt(digitsOnly(get('quantite')), 10) || 0;
    }
    return { reference: get('reference'), categorie: get('categorie'), designation: get('designation'), destinataire: get('destinataire') || 'STOCK', unite: get('unite') || 'UN',
      quantite: String(parseInt(digitsOnly(get('quantite')), 10) || 0), cartons,
      production_id: tr.dataset.prod || '', type_carton: window.LTColis.typesText(d), poids_carton: 0, of_numero: tr.dataset.of || '', colisage_detail: d || {} };
  }).filter(it => it.reference || it.designation);
}
let savingShipment=false;
async function saveExpedition() {
  if(savingShipment)return;
  savingShipment=true;
  try { await saveExpeditionOnce(); } finally { savingShipment=false; }
}
async function saveExpeditionOnce() {
  if (!requireOperator()) return;
  const dateVal = $('#formDate').value; if (!dateVal) return toast("Date d'expédition requise.", "error");
  let items = collectItems();
  if(!items.length&&!$('#apOrderPicker').hidden){
    const selection=$('#apOrderPicker').querySelector('select');
    if(!selection?.value)return toast('Choisissez une commande Algérie Poste à importer.','warning');
    const button=$('#apOrderPicker').querySelector('button');
    if(button.disabled)return toast('Import en cours. Patientez avant d’enregistrer.','info');
    await button.onclick();
    items=collectItems();
    if(!items.length)return;
  }
  if (!items.length) return toast("Ajoutez un article ou importez une commande avant d’enregistrer.", "error");
  if(typeof validateDispatchPlans==='function'){const error=validateDispatchPlans(items);if(error)return toast(error,'warning');}
  const badQty = firstBadQuantity();
  if (badQty) { badQty.classList.add('inp-error'); badQty.focus(); return toast("Quantité invalide : saisissez un nombre entier supérieur à 0 (sans virgule).", "error"); }
  
  const limitErr = state.isAdmin ? null : await checkProductionLimits(items.filter(i => !i.colisage_detail?.stock_box_id));
  if (limitErr) return toast(limitErr, "error");
  const mixedGroups=new Map();
  for(const item of items){const d=item.colisage_detail;if(!d?.mixte||d.stock_box_id)continue;const key=d.ap_stock_box_id||'historique';if(!mixedGroups.has(key))mixedGroups.set(key,[]);mixedGroups.get(key).push(item);}
  for(const group of mixedGroups.values()){const type=group[0].colisage_detail.carton_mixte||'H2';const kg=LTColis.mixedWeight(group.map(item=>({qte:Number(item.quantite),poids_bobine:item.colisage_detail.poids_bobine})),type);if(kg>15&&!await confirmDialog('Un carton mixte pèse '+kg+' kg. Vérifier et confirmer ?'))return;}
  const payload = { 
    p_id: $('#expId').value || null, 
    p_date_envoi: dateVal, 
    p_numero_bl: ($('#formBL').value.trim() || null)?.toUpperCase(), 
    p_transporteur: $('#formCarrier').value.trim().toUpperCase(), 
    p_observations: $('#formObs').value.trim(), 
    p_items: items 
  };
  
  try {
    const { error } = await state.supabase.rpc('save_expedition', payload);
    if (error) throw error; toast(state.isAdmin ? 'Envoi enregistré.' : 'Envoi enregistré : en attente de validation par un administrateur.', 'success');
  } catch (e) { return toast('Échec : ' + (e.message || e), 'error'); }
  closeModal('expeditionModal'); await fetchData();
}
async function deleteExpedition(id) {
  if (!requireOperator()) return;
  if (!await confirmDialog('Supprimer cet envoi ?')) return;
  try { const { error } = await state.supabase.from('expeditions').delete().eq('id', id); if (error) throw error; toast('Envoi supprimé.', 'success'); }
  catch (e) { return toast('Suppression impossible : ' + (e.message || e), 'error'); }
  await fetchData();
}

function openAdmin() { openModal('adminModal'); }
function toggleKeyVis() { const i = $('#sbKey'); i.type = i.type === 'password' ? 'text' : 'password'; }
function saveSupabaseConfig() {
  if (!requireOperator()) return;
  const url = $('#sbUrl').value.trim(), key = $('#sbKey').value.trim(); if (!url || !key) return toast("URL et clé requises.", "error");
  lsSet(CFG_URL, url); lsSet(CFG_KEY, key); initSupabase(); initAuth().catch(console.warn); closeModal('adminModal'); toast('Configuration enregistrée.', 'success');
}

async function openOperators() { if (!state.isAdmin) return; openModal('opsModal'); await loadOperators(); }
async function loadOperators() {
  const box = $('#opsList'); const { data, error } = await state.supabase.from('operateurs').select('*').order('created_at');
  if (error) return box.innerHTML = `<p class="py-3 text-rose-400">${esc(error.message)}</p>`;
  const me = (state.session?.user?.email || '').split('@')[0];
  box.innerHTML = (data||[]).map(o => `
    <div class="py-2.5 flex items-center justify-between gap-2"><div class="min-w-0"><p class="font-semibold truncate">${esc(o.username)}</p><p class="text-[11px]" style="color:var(--text-muted)">${o.role === 'admin' ? 'Administrateur' : 'Opérateur'}</p></div>
    ${o.username === me ? '<span class="text-[11px]" style="color:var(--text-dim)">vous</span>' : `<button onclick="removeOperator('${esc(o.username)}')" class="btn btn-secondary"><i class="fa-solid fa-trash text-rose-400"></i>Supprimer</button>`}</div>`).join('') || '<p class="py-3 text-xs" style="color:var(--text-muted)">Aucun opérateur.</p>';
}

async function addOperator(e) {
  e.preventDefault();
  const username = $('#opUsername').value.trim().toLowerCase();
  const password = $('#opPassword').value;
  const role = $('#opRole').value;

  if (password.length < 6) return toast("Le mot de passe doit faire 6 caractères minimum.", "error");

  const { error } = await state.supabase.rpc('create_logitrak_account', {
    p_username: username,
    p_password: password,
    p_role: role, p_site: $('#opSite').value
  });

  if (error) return toast('Création impossible : ' + error.message, 'error');

  $('#opUsername').value = ''; 
  $('#opPassword').value = ''; 
  toast('Compte opérateur créé.', 'success'); 
  await loadOperators();
}

async function removeOperator(username) {
  if (!await confirmDialog(`Supprimer définitivement le compte ${username} ?`)) return;
  const { error } = await state.supabase.rpc('delete_logitrak_operator', {p_username:username});
  if (error) return toast('Retrait impossible : ' + error.message, 'error');
  toast('Compte supprimé.', 'success'); await loadOperators();
}

const SAMPLES = [
  { date_envoi: '2027-01-05', numero_bl: 'ENV2027001', transporteur: 'YAZID', observations: "Départ direct usine vers UPW Beni Abbes", items: [{ reference:'E02CL38B1', categorie:'ETIQUETTES', designation:'ETIQUETTE TT 105*148', destinataire:'UPW BENI ABBES', unite:'ID', quantite:'15000', cartons:1 }] },
  { date_envoi: '2027-01-07', numero_bl: 'ENV2027002', transporteur: 'YAZID', observations: "Livraison Smartware + retour atelier", items: [{ reference:'R2A045300BN', categorie:'RUBANS', designation:'RUBAN CIRE 45*300', destinataire:'SMARTWARE', unite:'UN', quantite:'644', cartons:11 }, { reference:'R2C110300BO', categorie:'RUBANS', designation:'RUBAN RESINE 110*300', destinataire:'STOCK', unite:'UN', quantite:'44', cartons:1 }, { reference:'PVC-100', categorie:'CARTES PVC', designation:'CARTE PVC BLANCHE 0.75mm', destinataire:'STOCK', unite:'UN', quantite:'47', cartons:2 }] },
];
async function loadSamples() {
  if (!requireOperator()) return;
  try {
    const bls = SAMPLES.map(s => s.numero_bl);
    const { data: existing } = await state.supabase.from('expeditions').select('numero_bl').in('numero_bl', bls);
    if (existing && existing.length) return toast('Les exemples existent déjà.', 'warning');
    for (const s of SAMPLES) {
      const { error } = await state.supabase.rpc('save_expedition', { p_id: null, p_date_envoi: s.date_envoi, p_numero_bl: s.numero_bl, p_transporteur: s.transporteur, p_observations: s.observations, p_items: s.items });
      if (error) throw error;
    }
    toast('Exemples ajoutés.', 'success'); closeModal('adminModal'); await fetchData();
  } catch (e) { toast('Échec : ' + e.message, 'error'); }
}

function financialRows(e) {
  return shipmentDisplayItems(e.items || []).map(it => ({
    reference: String(it.reference || '-').trim(),
    categorie:String(it.categorie||'-').trim(),destinataire:String(it.destinataire||'STOCK').trim(),cartons:cartonsOfItem(it),
    designation: String(it.designation || '-').trim(),
    unite: String(it.unite || 'UN').trim(),
    quantite: fmtNum(it.quantite || 0)
  }));
}
function buildFinancialListMessage(e) {
  const rows = financialRows(e);
  return [
    'LISTE DES ARTICLES À FACTURER POUR LE TRANSPORT',
    `Date d'envoi : ${fmtDate(e.date_envoi)}`,
    `N° d'envoi : ${e.numero_bl || 'Sans numéro'}`,
    `Transporteur : ${e.transporteur || 'Non renseigné'}`,
    '',
    'Référence | Catégorie | Désignation | Destinataire | Unité | Quantité | Cartons',
    ...rows.map(r => `${r.reference} | ${r.categorie} | ${r.designation} | ${r.destinataire} | ${r.unite} | ${r.quantite} | ${r.cartons===0?'—':r.cartons}`)
  ].join('\n');
}
function financialItemsTableMarkup(e) {
  const rows=financialRows(e),columns=[['reference','Référence'],['categorie','Catégorie'],['designation','Désignation'],['destinataire','Destinataire'],['unite','Unité'],['quantite','Quantité'],['cartons','Cartons']];
  const total=rows.reduce((n,row)=>n+row.cartons,0);
  return '<table id="financialItemsTable" cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;font-family:Arial,sans-serif;font-size:12px;color:#172033;border:1px solid #cbd5e1"><thead><tr>'+columns.map(([,label])=>'<th scope="col" style="padding:10px;border:1px solid #1e40af;background:#1d4ed8;color:white;text-align:left">'+esc(label)+'</th>').join('')+'</tr></thead><tbody>'+rows.map((row,index)=>'<tr style="background:'+(index%2?'#eff6ff':'white')+'">'+columns.map(([key])=>'<td style="padding:10px;border:1px solid #cbd5e1;'+(key==='quantite'||key==='cartons'?'text-align:right;font-weight:700':'')+'">'+esc(key==='cartons'&&row[key]===0?'—':row[key])+'</td>').join('')+'</tr>').join('')+'</tbody><tfoot><tr><th colspan="6" style="padding:10px;text-align:right;border:1px solid #cbd5e1">TOTAL CARTONS</th><td style="padding:10px;text-align:right;font-weight:800;border:1px solid #cbd5e1">'+esc(total)+'</td></tr></tfoot></table>';
}
function financialTableMarkup(e) {
  return '<div style="font-family:Arial,sans-serif;color:#172033"><h2 style="margin:0 0 12px;color:#102a43">Bordereau d’expédition</h2><p><b>'+esc(e.numero_bl||'Sans numéro')+'</b> · '+esc(fmtDate(e.date_envoi))+' · Transporteur : '+esc(e.transporteur||'Non renseigné')+'</p>'+financialItemsTableMarkup(e)+'</div>';
}
function openFinancialSharePreview(id, channel) {
  const e = state.expeditions.find(x => x.id === id);
  if (!e) return toast('Envoi introuvable.', 'error');
  if (!(e.items || []).length) return toast('Cet envoi ne contient aucun article.', 'warning');
  const popup = window.open('', '_blank');
  if (!popup) return toast('Ouverture bloquée. Autorisez les fenêtres contextuelles puis réessayez.', 'warning');
  const report = financialTableMarkup(e);
  const title = `Liste de facturation transport - ${e.numero_bl || fmtDate(e.date_envoi)}`;
  popup.document.open();
  popup.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title.replace(/&/g,'&amp;').replace(/</g,'&lt;')}</title><style>
    *{box-sizing:border-box}body{margin:0;background:#eef2f7;color:#172033;font-family:Arial,sans-serif;padding:24px}.wrap{max-width:1000px;margin:0 auto}.toolbar{display:flex;gap:10px;flex-wrap:wrap;margin:0 0 18px}.btn{border:0;border-radius:9px;padding:12px 16px;font-weight:700;cursor:pointer;color:white}.copy{background:#0f766e}.email{background:#2563eb}.wa{background:#059669}.print{background:#334155}.sheet{background:#fff;border-radius:12px;box-shadow:0 10px 30px #0f172a14;overflow:hidden;padding:20px}@media(max-width:600px){body{padding:10px}.sheet{padding:8px}.btn{flex:1}}
    @media print{body{background:white;padding:0}.toolbar{display:none!important}.sheet{box-shadow:none;padding:0}}
    </style></head><body><div class="wrap"><div class="toolbar"><button class="btn email" onclick="window.opener.sendFinancialEmailRich('${String(id).replace(/\\/g,'\\\\').replace(/'/g,"\\'")}')">✉ Préparer l’e-mail</button><button class="btn wa" onclick="window.opener.sendFinancialWhatsAppImage('${String(id).replace(/\\/g,'\\\\').replace(/'/g,"\\'")}')">◉ Partager sur WhatsApp</button><button class="btn print" onclick="window.print()">⎙ Imprimer / PDF</button></div><div class="sheet">${report}</div></div></body></html>`);
  popup.document.close();
}
async function sendFinancialEmailRich(id) {
  const e = state.expeditions.find(x => x.id === id);
  if (!e) return toast('Envoi introuvable.', 'error');
  const html = financialTableMarkup(e);
  const plain = buildFinancialListMessage(e);
  try {
    if (navigator.clipboard && window.ClipboardItem && window.isSecureContext) {
      await navigator.clipboard.write([new ClipboardItem({
        'text/html': new Blob([html], {type:'text/html'}),
        'text/plain': new Blob([plain], {type:'text/plain'})
      })]);
      toast('Tableau coloré copié. Collez-le dans le corps de votre e-mail.', 'success');
    } else {
      const blob = new Blob([`<!doctype html><meta charset="utf-8"><title>Liste de facturation</title>${html}`], {type:'text/html;charset=utf-8'});
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `Liste-facturation-${(e.numero_bl||'envoi').replace(/[^a-z0-9_-]/gi,'_')}.html`; a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),1000);
      toast('Tableau HTML téléchargé : ouvrez-le et copiez le tableau dans votre e-mail.', 'warning');
    }
  } catch (err) {
    toast('Copie du tableau impossible. Utilisez Imprimer / PDF ou le téléchargement HTML.', 'warning');
  }
  const subject = `Liste pour facturation transport - ${e.numero_bl || fmtDate(e.date_envoi)}`;
  const body = `Bonjour,\n\nVeuillez trouver la liste des articles à facturer pour le transport.\n\nDate : ${fmtDate(e.date_envoi)}\nN° d'envoi : ${e.numero_bl || 'Sans numéro'}\nTransporteur : ${e.transporteur || 'Non renseigné'}\n\nCordialement`;
  window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
async function sendFinancialWhatsAppImage(id) {
  const e = state.expeditions.find(x => x.id === id);
  if (!e) return toast('Envoi introuvable.', 'error');
  const rows = financialRows(e);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const scale = 2, pad = 36, widths = [230, 500, 140, 190], tableW = widths.reduce((a,b)=>a+b,0);
  ctx.font = '600 18px Arial';
  const wrap = (text, maxWidth) => {
    const words = String(text).split(/\s+/); const lines=[]; let line='';
    for (const word of words) { const test=line ? line+' '+word : word; if (ctx.measureText(test).width>maxWidth && line) { lines.push(line); line=word; } else line=test; }
    lines.push(line); return lines;
  };
  const prepared = rows.map(r => {
    const cells=[r.reference,r.designation,r.unite,r.quantite];
    const lines=cells.map((v,i)=>wrap(v,widths[i]-24));
    return {cells,lines,height:Math.max(58,Math.max(...lines.map(a=>a.length))*25+24)};
  });
  const titleH=112, metaH=92, headH=58;
  const height=pad*2+titleH+metaH+headH+prepared.reduce((n,r)=>n+r.height,0);
  canvas.width=(tableW+pad*2)*scale; canvas.height=height*scale; ctx.scale(scale,scale);
  ctx.fillStyle='#f1f5f9';ctx.fillRect(0,0,tableW+pad*2,height);
  ctx.fillStyle='#102a43';ctx.fillRect(pad,pad,tableW,titleH);
  ctx.fillStyle='#ffffff';ctx.font='bold 28px Arial';ctx.fillText('Liste des articles à facturer',pad+22,pad+48);
  ctx.fillStyle='#dbeafe';ctx.font='18px Arial';ctx.fillText(`Transport · ${fmtDate(e.date_envoi)}`,pad+22,pad+80);
  let y=pad+titleH;
  ctx.fillStyle='#eff6ff';ctx.fillRect(pad,y,tableW,metaH);
  ctx.fillStyle='#334155';ctx.font='bold 17px Arial';ctx.fillText(`N° d'envoi : ${e.numero_bl||'Sans numéro'}`,pad+18,y+32);
  ctx.fillText(`Transporteur : ${e.transporteur||'Non renseigné'}`,pad+18,y+66);
  y+=metaH;
  const headers=['Référence','Désignation','Unité','Quantité'];let x=pad;
  headers.forEach((h,i)=>{ctx.fillStyle='#2563eb';ctx.fillRect(x,y,widths[i],headH);ctx.strokeStyle='#1d4ed8';ctx.strokeRect(x,y,widths[i],headH);ctx.fillStyle='#fff';ctx.font='bold 17px Arial';ctx.textBaseline='middle';ctx.textAlign=i===2?'center':i===3?'right':'left';ctx.fillText(h,x+(i===2?widths[i]/2:i===3?widths[i]-14:12),y+headH/2);x+=widths[i];});
  y+=headH;
  prepared.forEach((r,ri)=>{x=pad;ctx.fillStyle=ri%2?'#eff6ff':'#ffffff';ctx.fillRect(pad,y,tableW,r.height);r.cells.forEach((v,i)=>{ctx.strokeStyle='#dbeafe';ctx.strokeRect(x,y,widths[i],r.height);ctx.fillStyle=i===0?'#1d4ed8':i===3?'#0f172a':'#334155';ctx.font=(i===0||i===3?'bold ':'')+'18px Arial';ctx.textBaseline='top';ctx.textAlign=i===2?'center':i===3?'right':'left';r.lines[i].forEach((line,j)=>ctx.fillText(line,x+(i===2?widths[i]/2:i===3?widths[i]-12:12),y+13+j*25));x+=widths[i];});y+=r.height;});
  // Tableau limité aux quatre colonnes demandées, sans ligne récapitulative.
  const caption=`Liste des articles à facturer pour le transport — ${e.numero_bl||fmtDate(e.date_envoi)} — ${e.transporteur||''}`;
  try {
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if (!blob) throw new Error('PNG indisponible');
    const file=new File([blob],`Liste-facturation-${(e.numero_bl||'envoi').replace(/[^a-z0-9_-]/gi,'_')}.png`,{type:'image/png'});
    if (navigator.canShare && navigator.canShare({files:[file]}) && navigator.share) {
      await navigator.share({files:[file],title:'Liste de facturation transport',text:caption});
    } else {
      const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
      window.open('https://wa.me/?text='+encodeURIComponent(caption+'\n\nJe joins le tableau détaillé en image.'),'_blank','noopener,noreferrer');
      toast('Image du tableau téléchargée. Joignez ce PNG dans WhatsApp pour conserver les couleurs.', 'warning');
    }
  } catch(err) {
    if (err && err.name==='AbortError') return;
    toast('Le partage direct n’est pas disponible. Utilisez Imprimer / PDF depuis l’aperçu.', 'warning');
  }
}
function sendExpeditionByWhatsApp(id) { openFinancialSharePreview(id, 'whatsapp'); }
function sendExpeditionByEmail(id) { openFinancialSharePreview(id, 'email'); }
function printExpedition(id) {
  const e = state.expeditions.find(x => x.id === id); if (!e) return;
  $('#printBL').textContent = e.numero_bl || 'SANS NUM'; $('#printDate').textContent = 'Date : ' + fmtDate(e.date_envoi);
  $('#printCarrier').textContent = 'Transporteur : ' + e.transporteur; $('#printObs').textContent = e.observations ? 'Note : ' + e.observations : '';
  let total = 0;
  $('#printBody').innerHTML = shipmentDisplayItems(e.items||[]).map(it => { total += cartonsOfItem(it); return `<tr><td style="font-family:monospace;font-weight:bold">${esc(it.reference||'-')}</td><td>${esc(it.categorie||'-')}</td><td>${esc(it.designation||'-')}</td><td style="font-weight:bold">${esc(it.destinataire||'STOCK')}</td><td style="text-align:center">${esc(it.unite||'UN')}</td><td style="text-align:right">${esc(it.quantite||'0')}</td><td style="text-align:center">${cartonsOfItem(it)===0?'—':esc(it.cartons ?? '1')}</td></tr>`; }).join('');
  $('#printTotal').textContent = total; printLogiTrakDocument($('#printArea'));
}
function exportCSV() {
  const sep = ';', rows = [['Date','N° d\'envoi','Transporteur','Référence','Catégorie','Désignation','Destinataire','Unité','Quantité','Cartons','Observations']];
  state.expeditions.forEach(e => (e.items||[]).forEach(it => { rows.push([e.date_envoi, e.numero_bl, e.transporteur, it.reference, it.categorie, it.designation, it.destinataire, it.unite, it.quantite, it.cartons, (e.observations||'').replace(/;/g, ',')]); }));
  const csv = '\uFEFF' + rows.map(r => r.map(v => `"${String(v??'').replace(/"/g,'""')}"`).join(sep)).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' }), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `Expeditions_${new Date().toISOString().slice(0,10)}.csv`; a.click(); URL.revokeObjectURL(a.href); toast('Export CSV téléchargé.', 'success');
}

async function syncData(button) {
  button.disabled = true;
  try { await fetchData(); } finally { button.disabled = false; }
}

function apShipmentParts(quantity, spec, settings) {
  return apCartons(quantity,spec,settings).map(group=>({type:group.carton,nb:group.count,qte:group.ids,poids:group.grossKg??group.netKg}));
}
/* v0.7.2.1 : petit dialogue à choix multiples (carton incomplet : fermer ou mixer) */
function askChoice(title, text, buttons) {
  return new Promise(resolve => {
    const dlg = document.createElement('dialog'); dlg.className = 'panel'; dlg.style.cssText = 'max-width:34rem;width:94vw;padding:1rem;border-radius:12px;max-height:90vh;overflow:auto';
    dlg.innerHTML = '<h3 style="font-weight:800;margin-bottom:.5rem"></h3><div data-t style="font-size:13px;white-space:pre-line;margin-bottom:.8rem"></div><div data-b style="display:grid;gap:.5rem"></div>';
    dlg.querySelector('h3').textContent = title; dlg.querySelector('[data-t]').textContent = text;
    const finish = v => { dlg.close(); dlg.remove(); resolve(v); };
    for (const [value, label] of buttons) { const b = document.createElement('button'); b.type = 'button'; b.className = value === 'cancel' ? 'btn btn-secondary' : 'btn btn-primary'; b.textContent = label; b.onclick = () => finish(value === 'cancel' ? null : value); dlg.querySelector('[data-b]').append(b); }
    dlg.addEventListener('cancel', e => { e.preventDefault(); finish(null); });
    document.body.append(dlg); dlg.showModal();
  });
}
function apFmt8(n) { return String(n).padStart(8, '0').replace(/^(\d{2})(\d{3})(\d{3})$/, '$1 $2 $3'); }
let apShipmentContext=null;
async function availableAPShipmentItems(orderId, includeDraft) {
  const [orders,runs]=await Promise.all([
    readLogiTrakRows(state.supabase,'ap_commandes','*'),
    readLogiTrakRows(state.supabase,'ap_productions'),
  ]);
  const byOrder=new Map(orders.map(order=>[order.id,order]));
  const packingGroups=await APGrouping.load(state.supabase);
  const {error:expiryError}=await state.supabase.rpc('lt_expire_stock_boxes');if(expiryError)throw expiryError;
  const boxed=await readLogiTrakRows(state.supabase,'lt_ap_stock_boxes');
  const wantedIds=orderId?APGrouping.members(orderId,packingGroups):null;
  if(orderId&&!apProductSpec(byOrder.get(orderId)?.type_produit)) throw new Error('Commande Algérie Poste introuvable ou type de produit manquant.');
  const reserved=new Map();
  const add=(id,qty)=>{ if(id) reserved.set(id,(reserved.get(id)||0)+Number(qty||0)); };
  const editingId=includeDraft?$('#expId').value:'';
  for(const expedition of state.expeditions) {
    if(expedition.id===editingId) continue;
    for(const item of expedition.items) add(item.colisage_detail?.ap_production_id,item.quantite);
  }
  for(const box of boxed.filter(box=>!box.expedition_id))for(const part of box.contenu)add(part.run_id,part.quantity);
  if(includeDraft) {
    for(const row of $$('#itemsBody tr')) add(getDetail(row)?.ap_production_id,row.querySelector('[data-field="quantite"]').value);
  }
  apShipmentContext={orders,runs,packingGroups,reserved};
  const items=[];
  for(const group of packingGroups){
    if(wantedIds&&!group.commande_ids.some(id=>wantedIds.includes(id)))continue;
    const availableIds=group.commande_ids.filter(id=>runs.some(run=>run.commande_id===id&&run.statut==='TERMINE'&&Number(run.quantite_imprimee)>(reserved.get(run.id)||0)));
    if(availableIds.length>1){const error=APGrouping.check(availableIds,orders,runs,reserved);if(error)throw new Error('Regroupement de fractions : '+error);}
  }
  for(const run of runs) {
    if(run.statut!=='TERMINE'||(wantedIds&&!wantedIds.includes(run.commande_id))) continue;
    const order=byOrder.get(run.commande_id);
    const spec=apProductSpec(order?.type_produit);
    const remaining=run.quantite_imprimee-(reserved.get(run.id)||0);
    if(!spec||remaining<=0) continue;
    const packingGroup=APGrouping.groupFor(order.id,packingGroups);
    const settings={regroupement_h2:packingGroup?false:order.regroupement_h2,type_carton_ap:run.type_carton_ap,paquets_par_carton_ap:run.paquets_par_carton_ap,poids_paquet_ap:run.poids_paquet_ap};
    const parts=apShipmentParts(remaining,spec,settings);
    items.push({
      reference:spec.reference,categorie:'ALGERIE POSTE',designation:spec.label+' · Tirage '+run.numero_debut+' → '+run.numero_fin,
      destinataire:order.client,unite:'ID',quantite:String(remaining),cartons:parts.reduce((sum,part)=>sum+part.nb,0),
      colisage_detail:{ap_production_id:run.id,ap_pack:{orderId:order.id,orderNumber:order.ap_numero,groupId:packingGroup?.id||null,groupOrderNumbers:packingGroup?packingGroup.commande_ids.map(id=>byOrder.get(id)?.ap_numero).filter(Boolean).join(' + '):null,type:order.type_produit,settings},ap_range:{first:/^\d{8}$/.test(APGrouping.number(run.numero_debut))?String(Number(APGrouping.number(run.numero_debut))+(reserved.get(run.id)||0)).padStart(8,'0').replace(/^(\d{2})(\d{3})(\d{3})$/,'$1 $2 $3'):run.numero_debut,last:run.numero_fin},parts},
    });
  }
  return items;
}
async function openAPShipment(orderId) {
 openExpeditionModal();
 await openAPShipmentPicker(orderId);
}
function compatibleShipmentFractions(seed, items, context) {
 if(!seed?.length||!context)return [];
 const {orders,runs,packingGroups,reserved}=context;
 let ids=[...new Set(seed.flatMap(item=>APGrouping.members(item.colisage_detail.ap_pack.orderId,packingGroups)))];
 const availableIds=[...new Set(items.map(item=>item.colisage_detail.ap_pack.orderId))];
 let changed=true;
 while(changed){changed=false;for(const id of availableIds){if(ids.includes(id))continue;const test=[...new Set([...ids,...APGrouping.members(id,packingGroups)])];if(!APGrouping.check(test,orders,runs,reserved)){ids=test;changed=true;}}}
 return ids;
}
async function openAPShipmentPicker(preselectedOrderId=null) {
  if (!requireOperator()) return;
  try {
    const items=await availableAPShipmentItems(null,true);
    const orders=new Map();
    for(const item of items) {
      const id=item.colisage_detail.ap_pack.groupId||item.colisage_detail.ap_pack.orderId;
      if(!orders.has(id)) orders.set(id,[]);
      orders.get(id).push(item);
    }
    if(!orders.size) return toast('Aucune commande Algérie Poste disponible en stock.','warning');
    const picker=$('#apOrderPicker');
    picker.hidden=false;
    picker.innerHTML='<label>Commande en stock<select class="inp"><option value="">Choisir une commande</option>'+
      [...orders].map(([id,lines])=>{
        const first=lines[0], total=lines.reduce((sum,item)=>sum+Number(item.quantite),0);
        return '<option value="'+esc(id)+'">'+esc((first.colisage_detail.ap_pack.groupOrderNumbers||first.colisage_detail.ap_pack.orderNumber||'')+' · '+first.destinataire)+' · '+fmtNum(total)+' ID</option>';
      }).join('')+'</select></label><button type="button" class="btn btn-primary">Importer la commande</button>';
    const select=picker.querySelector('select');
    const summary=document.createElement('div');summary.className='panel-soft p-3 mt-3';picker.append(summary);
    let plannedIds=[];
    function preview(){
      const seed=orders.get(select.value);plannedIds=compatibleShipmentFractions(seed,items,apShipmentContext);
      if(!seed){summary.textContent='Choisissez une commande.';return;}
      const seedIds=new Set(seed.map(item=>item.colisage_detail.ap_pack.orderId));
      const extra=plannedIds.filter(id=>!seedIds.has(id));
      const selectedItems=items.filter(item=>plannedIds.includes(item.colisage_detail.ap_pack.orderId));
      const quantity=selectedItems.reduce((n,item)=>n+Number(item.quantite),0);
      const packing=seed[0].colisage_detail.ap_pack;
      const cartons=apShipmentParts(quantity,apProductSpec(packing.type),{...packing.settings,regroupement_h2:extra.length?false:packing.settings.regroupement_h2}).reduce((n,part)=>n+part.nb,0);
      const names=[...new Set(selectedItems.map(item=>item.colisage_detail.ap_pack.orderNumber))];
      summary.innerHTML=(extra.length?'<label class="font-bold"><input type="checkbox" data-join checked> Réunir les fractions compatibles dans les mêmes cartons</label>':'<b>Colisage de la commande sélectionnée</b>')+'<p>'+names.map(esc).join(' + ')+'</p><p><b>'+fmtNum(quantity)+' ID · '+cartons+' carton(s)</b></p><p class="text-xs">Seuls les paquets validés disponibles sont comptés. Les APN°, plages, machines et opérateurs sont conservés.</p>';
      const checkbox=summary.querySelector('[data-join]');
      if(checkbox)checkbox.onchange=()=>{if(checkbox.checked){preview();}else{const qty=seed.reduce((n,item)=>n+Number(item.quantite),0);summary.querySelectorAll('p')[1].textContent=fmtNum(qty)+' ID · '+apShipmentParts(qty,apProductSpec(packing.type),packing.settings).reduce((n,part)=>n+part.nb,0)+' carton(s) — fraction sélectionnée seulement';}};
    }
    select.onchange=preview;
    if(preselectedOrderId){const entry=[...orders].find(([,lines])=>lines.some(item=>item.colisage_detail.ap_pack.orderId===preselectedOrderId));if(entry)select.value=entry[0];}
    preview();
    const importButton=picker.querySelector('button');
    importButton.onclick=async()=>{
      const seed=orders.get(select.value);if(!seed)return toast('Choisissez une commande.','warning');
      importButton.disabled=true;
      try{
        const join=summary.querySelector('[data-join]')?.checked;
        const seedId=seed[0].colisage_detail.ap_pack.orderId;
        if(join){
          const names=apShipmentContext.orders.filter(order=>plannedIds.includes(order.id)).map(order=>order.ap_numero).join(' + ');
          if(!await confirmDialog('Réunir '+names+' dans un colisage commun ? Les commandes restent distinctes pour la traçabilité.'))return;
          const {data:groupId,error}=await state.supabase.rpc('ap_regrouper_fractions_liste',{p_commandes:plannedIds});
          if(error)throw error;
          for(const row of $$('#itemsBody tr')){const detail=getDetail(row);if(detail?.ap_pack&&plannedIds.includes(detail.ap_pack.orderId)){detail.ap_pack.groupId=groupId;detail.ap_pack.groupOrderNumbers=names;detail.ap_pack.settings={...detail.ap_pack.settings,regroupement_h2:false};setDetail(row,detail);}}
          updateModalTotals();
        }
        const selected=await availableAPShipmentItems(seedId,true);
        if(!selected.length)throw Error('Ces paquets ne sont plus disponibles. Actualisez la liste.');
        for(const row of $$('#itemsBody tr'))if(!row.querySelector('[data-field="reference"]').value.trim()&&!row.querySelector('[data-field="designation"]').value.trim())row.remove();
        let toImport=selected, mixOrderId=null;
        const byOrder=new Map();selected.forEach(item=>{const pk=item.colisage_detail.ap_pack;if(pk.groupId)return;if(!byOrder.has(pk.orderId))byOrder.set(pk.orderId,[]);byOrder.get(pk.orderId).push(item);});
        const reliquats=[],pos=x=>APReliquat.num8(x)??APReliquat.digits(x);
        for(const [oid,items] of byOrder){
          const pk=items[0].colisage_detail.ap_pack,spec=apProductSpec(pk.type);if(!spec)continue;
          const cap=Math.round(apPackingSettings(pk.settings,spec).capacity*1000),q=items.reduce((n,i)=>n+Number(i.quantite),0),rem=cap>0?q%cap:0;if(rem<=0)continue;
          const sorted=[...items].sort((a,b)=>pos(a.colisage_detail.ap_range?.first)-pos(b.colisage_detail.ap_range?.first)),tail=[];let left=rem;
          for(let i=sorted.length-1;i>=0&&left>0;i--){const it=sorted[i],take=Math.min(Number(it.quantite),left),last=APReliquat.num8(it.colisage_detail.ap_range?.last);tail.push({item:it,take,first:last!==null?APReliquat.fmt8(last-take+1):'',last:last!==null?APReliquat.fmt8(last):''});left-=take;}
          reliquats.push({oid,pk,q,rem,tail:tail.reverse()});
        }
        if(reliquats.length){
          const lignes=reliquats.map(r=>'• APN° '+r.pk.orderNumber+' : '+fmtNum(r.q-r.rem)+' ID en cartons pleins + '+fmtNum(r.rem)+' ID de reliquat ('+Math.ceil(r.rem/1000)+' paquet(s))\n   Derniers paquets produits : '+r.tail.map(t=>t.first&&t.last?t.first+' → '+t.last:'(numéros non numériques)').join(' ; ')).join('\n');
          const choice=await askChoice('Carton incomplet','Cette commande ne remplit pas exactement ses cartons :\n'+lignes+'\n\nQue voulez-vous faire du reliquat ?',[['mix','Mixer le reliquat avec d’autres paquets'],['close','Fermer le carton incomplet tel quel'],['cancel','Annuler l’import']]);
          if(!choice)return;
          if(choice==='mix'){
            const removeBy=new Map();for(const r of reliquats)for(const x of r.tail)removeBy.set(x.item,(removeBy.get(x.item)||0)+x.take);
            toImport=[];
            for(const item of selected){const take=removeBy.get(item)||0;if(!take){toImport.push(item);continue;}
              const q=Number(item.quantite)-take;if(q<=0)continue;
              const pk=item.colisage_detail.ap_pack,spec=apProductSpec(pk.type),settings={...pk.settings,regroupement_h2:false},parts=apShipmentParts(q,spec,settings);
              item.quantite=String(q);item.cartons=parts.reduce((n,p)=>n+p.nb,0);pk.settings=settings;item.colisage_detail.parts=parts;
              const first=APReliquat.num8(item.colisage_detail.ap_range?.first);if(first!==null)item.colisage_detail.ap_range.last=APReliquat.fmt8(first+q-1);
              toImport.push(item);}
            mixOrderId=reliquats[0].oid;
          }
        }
        toImport.forEach(addItemRow);updateModalTotals();picker.hidden=true;
        if(mixOrderId){const o0=selected.find(i=>i.colisage_detail.ap_pack.orderId===mixOrderId);window.open('cartons-ap.html?client='+encodeURIComponent(o0.destinataire)+'&order='+encodeURIComponent(mixOrderId),'_blank');toast('Reliquat laissé en stock. Dans l’onglet ouvert, composez le carton mixte ; revenez ici puis utilisez « Importer un carton mixte AP ».','success');return;}
        toast('Fractions importées et cartons recalculés.','success');
      }catch(error){console.error(error);toast('Import Algérie Poste : '+error.message,'error');}
      finally{importButton.disabled=false;}
    };
    select.focus();
  } catch(error) { toast(error.message||'Impossible de charger les commandes.','error'); }
}

let requestedShipment = null;
async function openRequestedShipment() {
  const request = requestedShipment;
  if (!request) return;
  requestedShipment = null;
  if (request.apBox) {openExpeditionModal();return importAPStockBox(request.apBox);}
  if (request.apOrder) return openAPShipment(request.apOrder);
  openExpeditionModal();
  if (request.lots) await importLotsByIds(request.lots.split(',').filter(Boolean));
  if (request.carton) await importStockCartonById(request.carton);
  if (request.reception) await importReceptionById(request.reception);
}

document.addEventListener('DOMContentLoaded', async () => {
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

  syncThemeIcon();
  if (window.Listes) { Listes.bind('#unitsList', 'unites'); Listes.bind('#categoriesList', 'categories'); }
  initSupabase();
  try { if (state.supabase) await initAuth(); else await fetchData(); } catch (e) { console.warn(e); }
  
  // Depuis l'accueil ou la production : envois.html?new=1 ouvre directement la page « Nouvel envoi »
  const q = new URLSearchParams(location.search);
  const isNew = q.get('new') === '1';
  const hasLots = q.has('lots') || q.has('carton') || q.has('reception') || q.has('commande-ap') || q.has('carton-ap');
  if (isNew || hasLots) {
    requestedShipment = { lots: q.get('lots'), carton: q.get('carton'), apOrder: q.get('commande-ap'), apBox:q.get('carton-ap'), reception: q.get('reception') };
    await openRequestedShipment();
  }
  if (q.has('new') || q.has('login') || q.has('admin') || hasLots) {
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
  }
  if (q.get('login') === '1') authAction();
  if (q.get('admin') === 'ops') openOperators();
  if (q.get('admin') === 'config') openAdmin();
});

/* ==========================================================
   IMPORT DEPUIS LA PRODUCTION & RÉCEPTIONS (v21 & v4027)
   - seuls les lots dont le colisage est rempli ET dont le reliquat est décidé peuvent partir
   - cartons calculés avec js/colisage-calc.js (cartons pleins + carton du reliquat choisi par l'opérateur)
   - reliquat « en stock » : il part dans un CARTON MIXTE (plusieurs références dans un seul carton)
   - réceptions externes & retours : partent depuis l'usine avec traçabilité complète
   ========================================================== */
state.production = [];
state.stockCartons = [];
state.receptions = [];

function shippedReception(recId) {
  const editing = $('#expId')?.value;
  let sum = 0;
  state.expeditions.forEach(e => {
    if (editing && e.id === editing) return;
    (e.items || []).forEach(it => {
      const itRecId = it.reception_id || (it.colisage_detail && it.colisage_detail.reception_id);
      if (itRecId === recId) {
        sum += parseQty(it.quantite);
      }
    });
  });
  return sum;
}

function reservedStockFor(lotId) {
  const available = state.stockCartons.reduce((sum, box) => sum + (+box.contenu[lotId] || 0), 0);
  return available + $$('#itemsBody tr').filter(row => row.dataset.prod === lotId && row.dataset.stockBox &&
    !state.stockCartons.some(box => box.id === row.dataset.stockBox)).reduce((sum, row) => sum + parseQty(row.querySelector('[data-field="quantite"]').value), 0);
}

// Quantités déjà expédiées d'un lot par les AUTRES envois (celui qu'on modifie est exclu) : cartons / carton mixte
function shippedSplit(lotId) {
  const editing = $('#expId').value; let n = 0, m = 0;
  state.expeditions.forEach(e => {
    if (e.id === editing) return;
    (e.items || []).forEach(it => {
      if (it.production_id !== lotId) return;
      if (it.colisage_detail && it.colisage_detail.mixte) m += parseQty(it.quantite); else n += parseQty(it.quantite);
    });
  });
  return { n, m };
}
// Quantités du lot déjà utilisées dans les lignes du formulaire en cours
function qtyInFormSplit(lotId) {
  let n = 0, m = 0;
  $$('#itemsBody tr').forEach(tr => {
    if (tr.dataset.prod !== lotId || tr.dataset.stockBox) return;
    const q = parseQty(tr.querySelector('[data-field="quantite"]').value);
    if (tr.dataset.mixte === '1') m += q; else n += q;
  });
  return { n, m };
}
function lotAvail(lot) {
  const s = shippedSplit(lot.id), f = qtyInFormSplit(lot.id);
  const reserved = reservedStockFor(lot.id);
  const total = Math.max(0, lot.quantite_produite - s.n - s.m - f.n - f.m - reserved);
  return {normal:total,mixte:0,blocked:false};
}
// Contrôles avant enregistrement : colisage validé, reliquat décidé, quantités <= reste, carton mixte <= 15 kg
async function checkProductionLimits(items) {
  const ids = [...new Set(items.map(i => i.production_id).filter(Boolean))];
  if (state.supabase && ids.length) {
    await loadAvailableStock();
    const { data, error } = await state.supabase.from('production').select('*').in('id', ids);
    if (!error && data) {
      for (const raw of data) {
        const lot = { ...raw, quantite_produite: +raw.quantite_produite, qte_par_carton: +raw.qte_par_carton || 1 };
        const label = `Lot ${lot.of_numero} (${lot.reference})`;

        const reserved=shippedSplit(lot.id);
        const remaining=lot.quantite_produite-reserved.n-reserved.m-reservedStockFor(lot.id);
        const requested=items.filter(item=>item.production_id===lot.id).reduce((sum,item)=>sum+parseQty(item.quantite),0);
        if(requested>remaining) return label+' : quantité supérieure au stock disponible.';
      }
    }
  }
  // Contrôle des réceptions externes & retours
  for (const item of items) {
    const recId = item.reception_id || item.colisage_detail?.reception_id;
    if (recId) {
      const rec = (state.receptions || []).find(r => r.id === recId);
      if (rec) {
        const remaining = rec.quantite_recue - shippedReception(recId);
        const requested = items.filter(it => (it.reception_id === recId || it.colisage_detail?.reception_id === recId)).reduce((sum, it) => sum + parseQty(it.quantite), 0);
        if (requested > remaining) {
          return `Entrée ${rec.numero_reception} (${rec.reference || rec.designation}) : quantité saisie (${requested}) supérieure au stock restant (${remaining}).`;
        }
      }
    }
  }
  return null;
}

/* ----- Fenêtre « Importer depuis la production » ----- */
async function loadAvailableStock() {
  try {
    const { data, error } = await state.supabase.from('cartons_stock').select('*').is('expedition_id', null).order('created_at');
    state.stockCartons = (!error && data) ? data : [];
  } catch (e) {
    state.stockCartons = [];
  }
}

async function loadProductionLots() {
  await loadAvailableStock();
  const prodRes = await state.supabase.from('production').select('*')
    .order('date_production', { ascending: false }).order('created_at', { ascending: false });
  if (prodRes.error) throw prodRes.error;

  let recData = [];
  try {
    const recRes = await state.supabase.from('receptions_externes').select('*')
      .order('date_reception', { ascending: false }).order('created_at', { ascending: false });
    if (!recRes.error && recRes.data) recData = recRes.data;
  } catch (e) {
    recData = [];
  }

  // v0.7.2.1 : le colisage d'expédition vient de la FICHE de colisage actuelle de la référence (le lot garde sa copie historique).
  const ficheByRef = new Map();
  try {
    const fr = await state.supabase.from('colisage_ref').select('reference,type_carton,qte_par_carton,poids_bobine,poids_carton_vide').limit(5000);
    if (!fr.error) (fr.data || []).forEach(f => { if (+f.qte_par_carton > 0) ficheByRef.set(String(f.reference || '').trim().toUpperCase(), f); });
  } catch (e) { /* sans fiches : on garde la copie du lot */ }
  state.production = (prodRes.data || []).filter(l=>LTColis.categoryId(l.categorie)!=='AP').map(l => {
    const fiche = ficheByRef.get(String(l.reference || '').trim().toUpperCase());
    const base = { ...l, quantite_produite: +l.quantite_produite || 0, qte_par_carton: +l.qte_par_carton || 0, poids_carton: +l.poids_carton || 0,
      poids_bobine: +l.poids_bobine || 0, poids_carton_vide: +l.poids_carton_vide || 0, qte_reliquat: +l.qte_reliquat || 0 };
    if (!fiche) return base;
    return { ...base, colisage_fiche: true, qte_par_carton: +fiche.qte_par_carton, type_carton: fiche.type_carton || base.type_carton,
      poids_bobine: +fiche.poids_bobine || base.poids_bobine, poids_carton_vide: +fiche.poids_carton_vide || base.poids_carton_vide };
  });
  state.receptions = recData.map(r => ({
    ...r, quantite_recue: +r.quantite_recue || 0, cartons: +r.cartons || 1
  }));
}

function previewMixedWeight() {
  const existing=$$('#itemsBody tr').map(getDetail).find(d=>d?.mixte&&!d.stock_box_id);
  const type=$('#ppMixedType');
  if(existing) type.value=existing.carton_mixte||'H2';
  type.disabled=!!existing;
  const contents=$('#ppList .pp-mix').filter(row=>row.querySelector('.pp-check').checked).map(row=>{
    const lot=state.production.find(l=>l.id===row.dataset.id);
    return {qte:parseQty(row.querySelector('.pp-qty').value),poids_bobine:LTColis.unitWeight(lot)};
  });
  $('#ppMixedWeight').textContent=contents.length?'Poids estimé '+fmtKg(LTColis.mixedWeight(contents,type.value))+' kg':'';
}
async function openProdPicker() {
  if (!requireOperator()) return;
  $('#ppSearch').value = '';
  $('#ppDest').value = '';
  $('#ppList').innerHTML = '<div class="p-8 text-center text-xs" style="color:var(--text-muted)">Chargement…</div>';
  openModal('prodPickerModal');
  try {
    await loadProductionLots();
  } catch (e) {
    console.error('Erreur chargement production:', e);
    $('#ppList').innerHTML = `<div class="p-8 text-center text-xs" style="color:var(--text-muted)"><i class="fa-solid fa-database text-amber-500 text-2xl mb-2 block"></i>Le module Production n'est pas à jour dans la base.<br>Exécutez <b>sql/v500-correctifs-envois-et-cartons.sql</b> dans Supabase (SQL Editor).<br><span class="text-rose-500 mt-2 block font-mono text-[11px]">${esc(e.message || e)}</span></div>`;
    return;
  }
  renderProdPicker();
  previewMixedWeight();
}

function packingFor(lot, qty) {
  lot={...lot,reliquat_mode:'CARTON',reliquat_carton:lot.type_carton};
  return window.LTColis.packing({ ...lot, reliquat_carton: lot.reliquat_carton || lot.type_carton }, qty);
}

function renderProdPicker() {
  const items = state.production.map(lot => ({ lot, av: lotAvail(lot) })).filter(x => x.av.blocked || x.av.normal > 0 || x.av.mixte > 0 || (!state.isAdmin && !x.lot.colisage_valide));
  const open = items.filter(x => (x.lot.quantite_produite - (shippedSplit(x.lot.id).n + shippedSplit(x.lot.id).m)) > 0);
  const boxes = state.stockCartons.filter(box => !$$('#itemsBody tr').some(row => row.dataset.stockBox === box.id));
  const availableRecs = (state.receptions || []).filter(r => (r.quantite_recue - shippedReception(r.id)) > 0);

  if (!open.length && !boxes.length && !availableRecs.length) {
    $('#ppList').innerHTML = '<div class="p-8 text-center text-xs" style="color:var(--text-muted)"><i class="fa-regular fa-folder-open text-3xl mb-2 block" style="color:var(--text-dim)"></i>Aucun lot ni produit à expédier.<br>Saisissez la production ou une réception externe pour constituer du stock.</div>';
    return;
  }
  const headOf = (lot, extra = '') => {
    const specs = [];
    if (lot.matiere) specs.push(lot.matiere);
    if (lot.gabarit || lot.dim_produit) specs.push(lot.gabarit || lot.dim_produit);
    if (lot.mandrin) specs.push('Mandrin ' + lot.mandrin);
    if (lot.etq_par_bobine > 0) specs.push(`${fmtNum(lot.etq_par_bobine)} étq/bob`);
    if (lot.type_produit === 'CARTE_PVC' && lot.cartes_par_paquet) specs.push(`Paquet de ${lot.cartes_par_paquet}`);
    return `<div class="flex-1 min-w-[200px]">
        <div class="flex items-center gap-2 flex-wrap"><span class="text-[11px] font-mono-code font-bold text-amber-500">OF ${esc(lot.of_numero)}</span>
          ${specs.length ? `<span class="text-[10px] px-2 py-0.5 rounded-full" style="background:var(--bg-input);color:var(--text-muted)">${esc(specs.join(' • '))}</span>` : ''}${extra}</div>
        <div class="text-xs mt-0.5"><span class="font-mono-code font-bold text-indigo-400">${esc(lot.reference || '-')}</span> <span class="font-semibold">${esc(lot.designation || '')}</span></div>`;
  };

  let normalHtml = '', mixteHtml = '';
  const byReference=new Map();
  open.forEach(({ lot, av }) => {
    const search = [lot.of_numero, lot.reference, lot.designation, lot.categorie, lot.type_carton, lot.matiere].join(' ').toLowerCase();
    const tot = (lot.quantite_produite - (shippedSplit(lot.id).n + shippedSplit(lot.id).m));
    if (av.normal > 0) {
      const ref=lot.reference||lot.designation||lot.of_numero;
      if(!byReference.has(ref)) byReference.set(ref,{rows:[],clients:new Set(),totals:new Map()});
      const group=byReference.get(ref);
      group.clients.add(lot.client||'STOCK');
      group.totals.set(lot.unite,(group.totals.get(lot.unite)||0)+av.normal);
      const pk = packingFor(lot, av.normal);
      group.rows.push(`<div class="pp-row panel-soft p-3 flex flex-wrap items-center gap-3" data-id="${esc(lot.id)}" data-search="${esc(search)}">
        <input type="checkbox" class="pp-check w-5 h-5 accent-indigo-500" aria-label="Sélectionner">
        ${headOf(lot)}
          <div class="text-[11px]" style="color:var(--text-muted)">Client d’origine : <b>${esc(lot.client||'STOCK')}</b> · Dispo : <b>${fmtNum(av.normal)}</b> ${esc(lot.unite)} • ${lot.qte_par_carton ? esc(lot.type_carton) + ' = ' + lot.qte_par_carton + ' par carton' + (lot.qte_par_carton === 1 && av.normal > 1 ? ' <b style="color:#f59e0b">⚠ 1 par carton : vérifiez la fiche de colisage</b>' : '') : '<b style="color:#f59e0b">colisage non renseigné</b>'}${lot.reliquat_mode === 'STOCK' && window.LTColis.remainderOf(lot) ? ' • reliquat en stock' : ''}</div>
          <div class="text-[11px] font-bold text-amber-400 mt-0.5 pp-smart-detail">${pk && pk.missing ? '⚠ Colisage manquant : complétez la fiche de cette référence dans le module Colisage' : (pk ? esc(window.LTColis.text(pk.parts)) : '')}</div>
        </div>
        <div class="w-32"><label class="block text-[10px] font-bold mb-1" style="color:var(--text-muted)">Qté (${esc(lot.unite)})</label>
          <input class="inp text-right font-mono-code font-bold pp-qty" inputmode="numeric" pattern="[0-9]*" maxlength="9" value="${av.normal}" data-avail="${av.normal}"></div>
        <div class="w-24"><label class="block text-[10px] font-bold mb-1" style="color:var(--text-muted)">Cartons</label>
          <input type="number" min="1" step="1" class="inp text-center font-bold text-amber-400 pp-cartons" value="${pk && !pk.missing ? pk.total : ''}"${pk && pk.missing ? ' disabled' : ''}></div>
      </div>`);
    }
    if (av.mixte > 0) {
      mixteHtml += `<div class="pp-row pp-mix panel-soft p-3 flex flex-wrap items-center gap-3" data-id="${esc(lot.id)}" data-search="${esc(search)}">
        <input type="checkbox" class="pp-check w-5 h-5 accent-indigo-500" aria-label="Sélectionner">
        ${headOf(lot)}<div class="text-[11px]" style="color:var(--text-muted)">En stock : <b>${fmtNum(av.mixte)}</b> ${esc(lot.unite)}${lot.poids_bobine ? ' • ' + fmtKg(lot.poids_bobine) + ' kg l\'unité' : ''}</div></div>
        <div class="w-32"><label class="block text-[10px] font-bold mb-1" style="color:var(--text-muted)">Qté en carton mixte</label>
          <input class="inp text-right font-mono-code font-bold pp-qty" inputmode="numeric" pattern="[0-9]*" maxlength="9" value="${av.mixte}" data-avail="${av.mixte}"></div>
      </div>`;
    }
  });

  normalHtml+=[...byReference].map(([reference,group])=>`<section class="panel p-3 space-y-2" data-stock-reference><b>${esc(reference)} · ${[...group.totals].map(([unit,qty])=>esc(fmtNum(qty)+' '+unit)).join(' / ')}</b><p class="text-xs">Clients d’origine : ${esc([...group.clients].join(', '))}${group.clients.size>1?' · Cochez les lots des clients à expédier.':''}</p>${group.rows.join('')}</section>`).join('');
  const boxHtml = boxes.map(box => {
    const content = Object.entries(box.contenu).map(([id, qty]) => {
      const lot = state.production.find(l => l.id === id);
      return (lot?.reference || lot?.of_numero || id) + ' × ' + qty;
    }).join(' · ');
    const label = 'Carton ' + box.type_carton + ' · ' + box.id.slice(0, 8).toUpperCase() + ' · ' + content;
    return '<label class="pp-row panel-soft p-3 flex gap-3 text-sm" data-stock-box="' + esc(box.id) + '" data-search="' + esc(label.toLowerCase()) + '"><input type="checkbox" class="pp-check"> ' + esc(label) + '</label>';
  }).join('');

  let recHtml = '';
  if (availableRecs.length) {
    recHtml = availableRecs.map(r => {
      const rest = r.quantite_recue - shippedReception(r.id);
      const search = [r.numero_reception, r.provenance, r.reference, r.designation, r.categorie, r.client_destinataire].join(' ').toLowerCase();
      const isRet = r.type_entree === 'RETOUR';
      const badgeType = isRet
        ? '<span class="badge st-part"><i class="fa-solid fa-rotate-left mr-1"></i>Retour SAV</span>'
        : '<span class="badge st-new"><i class="fa-solid fa-truck mr-1"></i>Réception Externe</span>';
      return `<div class="pp-row panel-soft p-3 flex flex-wrap items-center gap-3" data-reception="${esc(r.id)}" data-search="${esc(search)}">
        <input type="checkbox" class="pp-check w-5 h-5 accent-indigo-500" aria-label="Sélectionner">
        <div class="flex-1 min-w-[200px]">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="text-[11px] font-mono-code font-bold text-amber-500">${esc(r.numero_reception)}</span>
            ${badgeType}
            <span class="text-[10px] px-2 py-0.5 rounded-full" style="background:var(--bg-input);color:var(--text-muted)">Provenance : ${esc(r.provenance || '—')}</span>
          </div>
          <div class="text-xs mt-0.5"><span class="font-mono-code font-bold text-indigo-400">${esc(r.reference || '-')}</span> <span class="font-semibold">${esc(r.designation || '')}</span></div>
          <div class="text-[11px]" style="color:var(--text-muted)">Client prévu : <b>${esc(r.client_destinataire || 'STOCK')}</b> · Dispo : <b>${fmtNum(rest)}</b> ${esc(r.unite)} • ${esc(r.type_carton || 'H2')}</div>
        </div>
        <div class="w-32"><label class="block text-[10px] font-bold mb-1" style="color:var(--text-muted)">Qté (${esc(r.unite)})</label>
          <input class="inp text-right font-mono-code font-bold pp-qty" inputmode="numeric" pattern="[0-9]*" maxlength="9" value="${rest}" data-avail="${rest}"></div>
        <div class="w-24"><label class="block text-[10px] font-bold mb-1" style="color:var(--text-muted)">Cartons</label>
          <input type="number" min="1" step="1" class="inp text-center font-bold text-amber-400 pp-cartons" value="${r.cartons || 1}"></div>
      </div>`;
    }).join('');
  }

  $('#ppList').innerHTML =
    (boxHtml ? '<h4 class="text-xs font-bold">Cartons déjà composés en stock</h4>' + boxHtml : '') +
    (normalHtml ? `<div class="text-[11px] font-extrabold uppercase tracking-wider mb-2" style="color:var(--text-muted)"><i class="fa-solid fa-box mr-1.5"></i>Lots à expédier en cartons</div><div class="space-y-2">${normalHtml}</div>` : '') +
    (recHtml ? `<div class="text-[11px] font-extrabold uppercase tracking-wider mt-5 mb-2" style="color:var(--text-muted)"><i class="fa-solid fa-truck-ramp-box mr-1.5"></i>Produits Reçus d’Ailleurs &amp; Retours Clients</div><div class="space-y-2">${recHtml}</div>` : '') +
    (mixteHtml ? `<div class="text-[11px] font-extrabold uppercase tracking-wider mt-5 mb-1" style="color:var(--text-muted)"><i class="fa-solid fa-warehouse mr-1.5"></i>Reliquats en stock — CARTON MIXTE</div>
       <p class="text-[11px] mb-2" style="color:var(--text-dim)">Les reliquats cochés ci-dessous partent ensemble dans <b>un carton mixte du type choisi</b>. Pour choisir le type ou préparer plusieurs cartons, utilisez <b>Cartons en stock</b> dans Production. Limite de référence : ${window.LTColis.MAX_CARTON_KG} kg.</p><div class="space-y-2">${mixteHtml}</div>` : '') ||
    '<div class="p-8 text-center text-xs" style="color:var(--text-muted)">Rien à expédier pour le moment.</div>';
}

function filterProdPicker() {
  const q = $('#ppSearch').value.trim().toLowerCase();
  $$('#ppList .pp-row').forEach(r => { r.style.display = (!q || r.dataset.search.includes(q)) ? '' : 'none'; });
}
function toggleAllProdPicker() {
  const vis = $$('#ppList .pp-row').filter(r => r.style.display !== 'none' && !r.dataset.nocol);
  const allOn = vis.length && vis.every(r => r.querySelector('.pp-check').checked);
  vis.forEach(r => { r.querySelector('.pp-check').checked = !allOn; });
}

// Saisie dans la liste : entiers seulement, plafonnés au reste, cartons recalculés
document.addEventListener('input', e => {
  const row = e.target.closest && e.target.closest('#ppList .pp-row'); if (!row || row.dataset.nocol) return;
  const check = row.querySelector('.pp-check');
  if (e.target.classList.contains('pp-qty')) {
    const inp = e.target, avail = +inp.dataset.avail;
    let d = digitsOnly(inp.value);
    if (d !== inp.value) { inp.value = d; flashError(inp); }
    if ((+d || 0) > avail) { inp.value = String(avail); flashError(inp); d = String(avail); }
    if (!row.classList.contains('pp-mix') && !row.dataset.reception) {
      const lot = state.production.find(l => l.id === row.dataset.id);
      const pk = lot && packingFor(lot, d);
      const c = row.querySelector('.pp-cartons');
      if (c && c.dataset.manual !== '1' && pk) c.value = pk.total;
      const det = row.querySelector('.pp-smart-detail');
      if (det) det.textContent = pk ? window.LTColis.text(pk.parts) : '';
    }
    check.checked = true;
  } else if (e.target.classList.contains('pp-cartons')) {
    e.target.value = digitsOnly(e.target.value) || '1';
    e.target.dataset.manual = '1'; check.checked = true;
  }
});
// Copie FIGÉE du colisage du lot : elle reste telle quelle dans l'envoi même si le lot est modifié plus tard
function lotDetail(lot) {
  return {
    produit: lot.type_produit || '', unite: lot.unite, etq_par_bobine: lot.etq_par_bobine || 0,
    cartes_par_paquet: lot.type_produit === 'CARTE_PVC' ? (lot.cartes_par_paquet || 0) : 0,
    mandrin: lot.mandrin || '', matiere: lot.matiere || '', gabarit: lot.gabarit || lot.dim_produit || '',
    poids_bobine: lot.poids_bobine || 0, poids_carton_vide: lot.poids_carton_vide || 0, poids_carton: lot.poids_carton || 0,
    type_carton: lot.type_carton, qpc: lot.qte_par_carton, reliquat_carton: lot.reliquat_carton || lot.type_carton,
  };
}

// Ajoute les lignes d'envoi pour des lots choisis. picked = [{lot, qty, cartons, manual, mixte}]
function addLotRows(picked, dest) {
  // on retire la ligne vide du départ
  $$('#itemsBody tr').forEach(tr => {
    const v = f => tr.querySelector(`[data-field="${f}"]`).value.trim();
    if (!v('reference') && !v('designation') && !parseQty(v('quantite')) && !tr.dataset.prod && !tr.dataset.reception) tr.remove();
  });
  picked.forEach(p => {
    if (p.isReception) {
      const r = p.reception;
      const detail = {
        reception_id: r.id,
        numero_reception: r.numero_reception,
        type_entree: r.type_entree,
        provenance: r.provenance,
        type_carton: r.type_carton || 'H2',
        unite: r.unite,
        manual: true
      };
      addItemRow({
        reference: r.reference, categorie: r.categorie, designation: r.designation,
        destinataire: dest || r.client_destinataire || 'STOCK', unite: r.unite, quantite: String(p.qty), cartons: p.cartons, cartonsManual: true,
        production_id: '', of_numero: r.numero_reception, colisage_detail: detail,
      });
      return;
    }
    const base = lotDetail(p.lot);
    let detail, cartons;
    if (p.mixte) {
      detail = { ...base, mixte: true, qte: p.qty, carton_mixte:p.mixedType, poids_bobine:LTColis.unitWeight(p.lot) };
      if (p.box) Object.assign(detail, { stock_box_id: p.box.id, carton_mixte: p.box.type_carton, poids_bobine: LTColis.unitWeight(p.lot) });
      cartons = 0;
    } else {
      const pk = packingFor(p.lot, p.qty);
      detail = { ...base, stock_par_reference:true, parts: p.manual || !pk ? [] : pk.parts, manual: p.manual || !pk };
      cartons = p.manual || !pk ? p.cartons : pk.total;
    }
    addItemRow({
      reference: p.lot.reference, categorie: p.lot.categorie, designation: p.lot.designation,
      destinataire: dest || (p.box ? p.boxClient : p.lot.client) || 'STOCK', unite: p.lot.unite, quantite: String(p.qty), cartons, cartonsManual: !!detail.manual,
      production_id: p.lot.id, of_numero: p.lot.of_numero, colisage_detail: detail,
    });
  });
  updateModalTotals();
}

$('#prodPickerModal')?.addEventListener('input', previewMixedWeight);
$('#prodPickerModal')?.addEventListener('click', () => queueMicrotask(previewMixedWeight));
async function importFromProduction() {
  const dest = $('#ppDest').value.trim().toUpperCase();
  const picked = [];
  const missingColisage = [];
  $$('#ppList .pp-row').forEach(row => {
    if (row.dataset.nocol || !row.querySelector('.pp-check').checked) return;
    if (row.dataset.stockBox) {
      const box = state.stockCartons.find(b => b.id === row.dataset.stockBox);
      if (box) picked.push(...stockBoxLines(box));
      return;
    }
    if (row.dataset.reception) {
      const rec = (state.receptions || []).find(r => r.id === row.dataset.reception);
      if (rec) {
        const qty = parseQty(row.querySelector('.pp-qty').value);
        const cInp = row.querySelector('.pp-cartons');
        if (qty > 0) {
          picked.push({
            isReception: true,
            reception: rec,
            qty,
            cartons: Math.max(1, parseInt(cInp.value) || 1),
            manual: cInp.dataset.manual === '1'
          });
        }
      }
      return;
    }
    const lot = state.production.find(l => l.id === row.dataset.id); if (!lot) return;
    const qty = parseQty(row.querySelector('.pp-qty').value);
    if (qty < 1) return;
    if (!row.classList.contains('pp-mix') && !(+lot.qte_par_carton > 0)) { missingColisage.push(lot.reference); return; }
    if (row.classList.contains('pp-mix')) { const existing=$$('#itemsBody tr').map(getDetail).find(d=>d?.mixte&&!d.stock_box_id); picked.push({ lot, qty, mixte: true, mixedType:existing?.carton_mixte||$('#ppMixedType').value }); return; }
    const cInp = row.querySelector('.pp-cartons');
    picked.push({ lot, qty, cartons: Math.max(1, parseInt(cInp.value) || 1), manual: cInp.dataset.manual === '1', mixte: false });
  });
  if (missingColisage.length) return toast('Colisage manquant pour : ' + [...new Set(missingColisage)].join(', ') + '. Complétez la fiche dans le module Colisage (quantité par carton, type de carton) avant d’importer.', 'error');
  if (!picked.length) return toast('Cochez au moins un lot ou produit avec une quantité.', 'warning');
  // v0.7.2.1 : un carton incomplet n'est jamais fermé automatiquement : l'opérateur choisit.
  const incompletes = picked.filter(p => !p.box && !p.isReception && !p.mixte && p.lot && +p.lot.qte_par_carton > 0 && p.qty % (+p.lot.qte_par_carton) > 0).map(p => ({ p, rem: p.qty % (+p.lot.qte_par_carton) }));
  if (incompletes.length) {
    const lignes = incompletes.map(({ p, rem }) => '• ' + p.lot.of_numero + ' · ' + p.lot.reference + ' : ' + fmtNum(p.qty - rem) + ' ' + p.lot.unite + ' en cartons pleins + ' + fmtNum(rem) + ' de reliquat').join('\n');
    const choice = await askChoice('Carton incomplet', 'Ces lots ne remplissent pas exactement leurs cartons :\n' + lignes + '\n\nQue voulez-vous faire du reliquat ?', [['keep', 'Garder le reliquat en stock (importer seulement les cartons pleins)'], ['close', 'Fermer le carton incomplet tel quel'], ['cancel', 'Annuler l’import']]);
    if (!choice) return;
    if (choice === 'keep') {
      for (const { p, rem } of incompletes) { p.qty -= rem; if (p.qty <= 0) { picked.splice(picked.indexOf(p), 1); continue; } const pkg = packingFor(p.lot, p.qty); p.cartons = pkg && !pkg.missing ? pkg.total : p.cartons; p.manual = false; }
      if (!picked.length) return toast('Rien à importer : seuls des reliquats étaient sélectionnés. Ils restent en stock pour un carton mixte ou un complément ultérieur.', 'info');
      toast('Reliquats laissés en stock (disponibles pour un prochain envoi ou un carton mixte).', 'success');
    }
  }
  const selectedOFs=new Set(picked.filter(line=>!line.box && !line.isReception).map(({lot})=>JSON.stringify([lot.of_numero,lot.reference,lot.client])));
  const loose=state.production.filter(lot=>lotAvail(lot).mixte>0&&
    selectedOFs.has(JSON.stringify([lot.of_numero,lot.reference,lot.client]))&&
    !picked.some(line=>line.mixte&&line.lot.id===lot.id));
  if(loose.length) {
    const labels=[...new Set(loose.map(lot=>lot.of_numero+' · '+lot.reference))].join(', ');
    const proceed=await confirmDialog('Reliquats en vrac pour '+labels+'. Vous pouvez les cocher et choisir un carton H1 ou H2. Ajouter les lignes sélectionnées sans ces reliquats ?');
    if(!proceed) return;
  }
  const clients=[...new Set(picked.filter(line=>!line.box).map(line=>line.isReception ? (line.reception.client_destinataire||'STOCK') : (line.lot.client||'STOCK')))];
  if(dest&&clients.length>1&&!await confirmDialog('Clients d’origine : '+clients.join(', ')+'. Remplacer ces destinataires par '+dest+' ?')) return;
  addLotRows(picked, dest);
  updateModalTotals();
  closeModal('prodPickerModal');
  const nm = picked.filter(p => p.mixte).length;
  toast(`${picked.length} ligne(s) ajoutée(s) à l'envoi${nm ? ` (dont ${nm} en carton mixte)` : ''}.`, 'success');
  if (!dest && picked.some(p => p.box && p.boxClient === 'STOCK')) toast('Vérifiez le destinataire des cartons mixtes.', 'info');
}

async function importReceptionById(id) {
  try { await loadProductionLots(); } catch (e) { return toast('Données indisponibles.', 'error'); }
  const rec = (state.receptions || []).find(r => r.id === id);
  if (!rec) return toast('Entrée externe ou retour introuvable.', 'warning');
  const rest = rec.quantite_recue - shippedReception(rec.id);
  if (rest <= 0) return toast('Ce produit a déjà été intégralement expédié.', 'warning');
  addLotRows([{ isReception: true, reception: rec, qty: rest, cartons: rec.cartons || 1, manual: false }], '');
  toast(`Produit ${rec.reference || rec.designation} (${rec.numero_reception}) ajouté à l'envoi.`, 'success');
}

// Depuis la page Production : les lots cochés arrivent directement dans « Nouvel envoi » (quantité disponible en cartons)
function stockBoxLines(box) {
  const lines = Object.entries(box.contenu || {}).map(([id, qty]) => {
    let lot = state.production.find(l => l.id === id);
    if (!lot) {
      lot = { id, of_numero: 'LOT', reference: 'RELIQUAT', designation: 'Reliquat ' + id.slice(0, 8), unite: 'UN', client: 'STOCK', colisage_valide: true, quantite_produite: qty, qte_par_carton: qty };
    }
    return { lot, qty, mixte: true, box };
  });
  const clients = new Set(lines.map(line => line.lot.client || 'STOCK'));
  const boxClient = clients.size === 1 ? [...clients][0] : 'STOCK';
  return lines.map(line => ({ ...line, boxClient }));
}

async function importStockCartonById(id) {
  try { await loadProductionLots(); } catch (error) { return toast(error.message, 'error'); }
  let box = state.stockCartons.find(b => b.id === id);
  if (!box && state.supabase) {
    try {
      const { data: bData } = await state.supabase.from('cartons_stock').select('*').eq('id', id).maybeSingle();
      if (bData) {
        box = bData;
        state.stockCartons.push(box);
      }
    } catch (e) { console.warn('Recherche directe carton_stock:', e); }
  }
  const lines = box ? stockBoxLines(box) : [];
  if (!lines.length) return toast('Carton indisponible. Rechargez le stock de production.', 'warning');
  addLotRows(lines, '');
  if (lines[0]?.boxClient === 'STOCK') toast('Vérifiez le destinataire du carton.', 'info');
}

async function importLotsByIds(ids) {
  try { await loadProductionLots(); } catch (e) { return toast('Production indisponible : exécutez sql/v21-colisage-reference.sql.', 'error'); }
  const picked = [], skipped = [];
  ids.forEach(id => {
    const lot = state.production.find(l => l.id === id); if (!lot) return;
    if (!lot.colisage_valide && !state.isAdmin) return skipped.push(`${lot.reference} (colisage à remplir)`);
    const av = lotAvail(lot);
    if (av.blocked) return skipped.push(`${lot.reference} (reliquat à décider)`);
    let qty = av.normal;
    if (qty < 1) return skipped.push(`${lot.reference} (rien à expédier)`);
    picked.push({ lot, qty, cartons: 1, manual: false, mixte: false });
  });
  if (picked.length) { addLotRows(picked, ''); toast(`${picked.length} lot(s) ajouté(s) à l'envoi. Choisissez le destinataire de chaque ligne.`, 'success'); }
  if (skipped.length) toast('Non ajoutés : ' + skipped.join(', '), 'warning');
}

(()=>{function sync(){const site=document.getElementById('opSite'),role=document.getElementById('opRole');if(site?.value==='ALGER'&&role&&role.value!=='admin')role.value='visionnaire';}function bind(){for(const id of ['opSite','opRole'])document.getElementById(id)?.addEventListener('change',sync);}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind);else bind();})();
