// Clé anon : sans danger TANT QUE setup.sql est exécuté (RLS activée).
const SUPABASE_URL = "https://hswchbamojtmpystcuea.supabase.co";
const SUPABASE_ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imhzd2NoYmFtb2p0bXB5c3RjdWVhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI2MTc1MzIsImV4cCI6MjEwODE5MzUzMn0.6RUytS5zJEmlK9MBcJuHZ6G32RV63kShes2fNGf0_sU";

// Récupération instantanée et synchrone de la session locale (immunisée contre les blocages navigator.locks)
function getLogiTrakSession() {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (/^sb-.*-auth-token$/.test(k)) {
        const v = JSON.parse(localStorage.getItem(k));
        if (v && ((v.user && v.user.email) || (v.currentSession && v.currentSession.user && v.currentSession.user.email))) {
          return v.currentSession || v;
        }
      }
    }
  } catch (e) {}
  return null;
}
window.getLogiTrakSession = getLogiTrakSession;

// Client Supabase optimisé haute vitesse (singleton partagé pour éviter les GoTrueClient multiples)
let _sharedLogiTrakClient = null;
function getLogiTrakClient(url, key) {
  const u = url || localStorage.getItem('supabase_url') || SUPABASE_URL;
  const k = key || localStorage.getItem('supabase_key') || SUPABASE_ANON;
  if (!window.supabase) return null;
  if (_sharedLogiTrakClient && _sharedLogiTrakClient._lt_url === u && _sharedLogiTrakClient._lt_key === k) {
    return _sharedLogiTrakClient;
  }
  try {
    _sharedLogiTrakClient = window.supabase.createClient(u, k, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false
      }
    });
    _sharedLogiTrakClient._lt_url = u;
    _sharedLogiTrakClient._lt_key = k;
    return _sharedLogiTrakClient;
  } catch (e) {
    _sharedLogiTrakClient = window.supabase.createClient(u, k);
    _sharedLogiTrakClient._lt_url = u;
    _sharedLogiTrakClient._lt_key = k;
    return _sharedLogiTrakClient;
  }
}
window.getLogiTrakClient = getLogiTrakClient;

/* Saisie métier en majuscules ; les secrets, identifiants de connexion et URL conservent leur casse. */
function isLogiTrakUppercaseField(el){
 if(!el||!['INPUT','TEXTAREA'].includes(el.tagName))return false;
 if(el.tagName==='INPUT'&&!['text','search',''].includes(el.type||''))return false;
 const name=[el.id,el.name,el.getAttribute('name'),el.getAttribute('autocomplete')].join(' ');
 return !/password|passwd|username|identifiant|email|e-mail|mail|url|supabase|anon|token|key|secret|credential/i.test(name)&&el.getAttribute('data-preserve-case')!=='true';
}
function uppercaseLogiTrakField(el){
 if(!isLogiTrakUppercaseField(el))return;
 el.classList.add('lt-uppercase');if(el.readOnly||el.disabled)return;
 const value=el.value,next=value.toLocaleUpperCase('fr-FR');if(value===next)return;
 const start=el.selectionStart,end=el.selectionEnd;el.value=next;
 if(typeof start==='number'&&typeof el.setSelectionRange==='function')el.setSelectionRange(value.slice(0,start).toLocaleUpperCase('fr-FR').length,value.slice(0,end).toLocaleUpperCase('fr-FR').length);
}
if(typeof document!=='undefined'){
 const mark=root=>{if(isLogiTrakUppercaseField(root))root.classList.add('lt-uppercase');root.querySelectorAll?.('input,textarea').forEach(el=>{if(isLogiTrakUppercaseField(el))el.classList.add('lt-uppercase');});};
 const init=()=>{mark(document);if(typeof MutationObserver==='function')new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{if(node.nodeType===1)mark(node);}))).observe(document.body,{childList:true,subtree:true});};
 document.addEventListener('input',event=>{if(!event.isComposing)uppercaseLogiTrakField(event.target);},true);document.addEventListener('compositionend',event=>uppercaseLogiTrakField(event.target),true);
 document.addEventListener('submit',event=>event.target.querySelectorAll?.('input,textarea').forEach(uppercaseLogiTrakField),true);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
}
