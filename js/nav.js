/* ==========================================================
   LogiTrak — Barre d'onglets, identité visuelle et contrôles
   Palette officielle Eurequat Algérie (Bleu marine, Cyan & Orange vif)
   Version v0.7.1.4 — Thème Clair Dynamique & Personnalisation
   ========================================================== */
(function () {
  'use strict';

  const APP_VERSION = 'v0.7.1.4';

  /* ---------- Identité Visuelle Immuable Eurequat Algérie ---------- */
  const BRAND_LOGO = 'assets/logitrak-eurequat.jpg';
  const BRAND_SLOGAN = "Usine Tlemcen • Suivi d'expéditions";
  const BRAND_NAME = 'LogiTrak';

  // Purge de tout ancien branding personnalisé en cache local
  try { localStorage.removeItem('logitrak_branding'); } catch (e) {}

  function getBranding() {
    return {
      logo_url: BRAND_LOGO,
      slogan: window.logitrakProfile?.site==='ALGER'?"Siège d’Alger • Suivi d'expéditions":BRAND_SLOGAN,
      app_name: BRAND_NAME
    };
  }

  function applyBranding() {
    const logos = document.querySelectorAll('#appBrandLogo, .app-brand img, .print-brand img');
    logos.forEach(img => {
      if(img.classList.contains("brand-hover"))return;
      if (!img.src.endsWith(BRAND_LOGO) && img.src !== BRAND_LOGO) {
        img.src = BRAND_LOGO;
      }
    });

    const slogans = document.querySelectorAll('.site-label');
    slogans.forEach(el => {
      el.innerHTML = '<i class="fa-solid fa-location-dot text-sky-500 text-[10px] mr-1"></i>' + getBranding().slogan;
    });

    document.querySelectorAll('.app-title-name').forEach(el => { el.textContent = BRAND_NAME; });
  }

  window.applyLogiTrakBranding = applyBranding;
  window.getLogiTrakBranding = getBranding;
  window.LOGITRAK_BRAND_DEFAULTS = getBranding();
  window.syncThemeIcon = function () {};
  window.toggleTheme = function () {};

  /* ---------- Contrôle d'Accès Strict & Gatekeeper Anti-Visionnage ---------- */
  const DEFAULT_SUPABASE_URL = "https://hswchbamojtmpystcuea.supabase.co";
  const DEFAULT_SUPABASE_ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imhzd2NoYmFtb2p0bXB5c3RjdWVhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI2MTc1MzIsImV4cCI6MjEwODE5MzUzMn0.6RUytS5zJEmlK9MBcJuHZ6G32RV63kShes2fNGf0_sU";

  function readUser() {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (/^sb-.*-auth-token$/.test(k)) {
          const v = JSON.parse(localStorage.getItem(k));
          const email = (v && v.user && v.user.email) || (v && v.currentSession && v.currentSession.user && v.currentSession.user.email);
          if (email) return email.split('@')[0];
        }
      }
    } catch (e) {}
    return '';
  }
  window.readLogiTrakUser = readUser;
  window.isLogiTrakAuth = () => Boolean(readUser());

  function checkAuthAccess() {
    const user = readUser();
    if (!user) {
      const cur = (location.pathname.replace(/\/+$/,'').split('/').pop() || 'index.html').replace(/\.html$/i, '') + '.html';
      if (cur !== 'login.html') {
        const from = encodeURIComponent(cur + (location.search || ''));
        location.replace('login.html?from=' + from);
      }
      return false;
    }
    return true;
  }

  // Vérification immédiate du verrouillage d'accès
  checkAuthAccess();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', checkAuthAccess);
  }

  // Appliquer immédiatement et au chargement
  applyBranding();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applyBranding);
  }

  /* ---------- Onglets & Navigation ---------- */
  const TABS = [
    { id: 'index',         href: 'index.html',         icon: 'fa-house',              label: 'Accueil',       c1: '#0284c7', c2: '#38bdf8' },
    { id: 'machines', href: 'machines.html', icon: 'fa-gears', label: 'Administration', c1: '#059669', c2: '#0284c7' },
    { group: 'Fabrication' },
    { id: 'ordres-fabrication', href: 'ordres-fabrication.html', icon: 'fa-file-lines', label: 'Ordres de fabrication', c1: '#0284c7', c2: '#0891b2' },
    { id: 'production',    href: 'production.html',    icon: 'fa-industry',           label: 'Production',    c1: '#0ea5e9', c2: '#22d3ee' },
    { id: 'plaques',       href: 'production.html?tab=plaques', icon: 'fa-clone',     label: 'Plaques de découpe', c1: '#7c3aed', c2: '#a78bfa' },
    { group: '' },
    { id: 'algerie-poste', href: 'algerie-poste.html', icon: 'fa-envelope-open-text', label: 'Algérie Poste', c1: '#f97316', c2: '#fbbf24' },
    { group: 'Stock' },
    { id: 'stock',         href: 'production.html?tab=stock', icon: 'fa-warehouse',    label: 'Stock',   c1: '#00d2ff', c2: '#0284c7' },
    { id: 'recept',        href: 'production.html?tab=recept', icon: 'fa-dolly',       label: 'Réception et retours', c1: '#ea580c', c2: '#f59e0b' },
    { group: 'Expédition' },
    { id: 'colisage',      href: 'colisage.html',      icon: 'fa-boxes-packing',      label: 'Colisage',      c1: '#f59e0b', c2: '#fbbf24' },
    { id: 'envois',        href: 'envois.html',        icon: 'fa-truck-fast',         label: 'Expéditions',        c1: '#0284c7', c2: '#06b6d4' },
    { group: 'Suivi' },
    { id: 'preparation', href: 'preparation.html?view=trace', icon: 'fa-barcode', label: 'Traçabilité', c1: '#0891b2', c2: '#14b8a6' },
    { id: 'statistiques',  href: 'statistiques.html',  icon: 'fa-chart-pie',          label: 'Statistiques',  c1: '#1d4ed8', c2: '#0ea5e9' },
    { id: 'pointage',      href: 'pointage.html',      icon: 'fa-fingerprint',        label: 'Pointage',      c1: '#0891b2', c2: '#38bdf8' },
    { id: 'gestion',       href: 'https://www.gestion.eurequat-algerie.com/', external: true, icon: 'fa-briefcase', label: 'Gestion', c1: '#0284c7', c2: '#38bdf8' },
    { id: 'webmail',       href: 'https://srv29.novihost.net:2096/',         external: true, icon: 'fa-envelope',  label: 'Webmail', c1: '#ea580c', c2: '#f97316' },
  ];

  const file = (location.pathname.replace(/\/+$/,'').split('/').pop() || 'index').replace(/\.html$/i, '') || 'index';
  const tabParam = new URLSearchParams(location.search).get('tab');
  let current = file;
  if (file === 'production') {
    if (['stock','cartons'].includes(tabParam)) current = 'stock';
    else if (['recept','plaques','bobines'].includes(tabParam)) current = tabParam;
  }
  if (!TABS.some(t => t.id === current)) current = 'index';
  function applyModuleTheme(section) {
    const productionModules={fab:'production',stock:'stock',cartons:'stock',recept:'recept',plaques:'plaques',bobines:'bobines'};
    document.body.dataset.module=file==='production'?(productionModules[section||tabParam]||'production'):
      file==='envois'&&new URLSearchParams(location.search).get('new')==='1'?'new':
      file==='cartons-ap'?'algerie-poste':file;
  }
  applyModuleTheme();
  window.addEventListener('logitrak-production-tab',event=>applyModuleTheme(event.detail));


  /* ---------- Styles Dynamiques de Navigation ---------- */
  const css = `
    body.has-nav > header{position:relative !important;z-index:45 !important}
    .nav-bar{position:sticky;top:0;z-index:40;background:rgba(255,255,255,0.94);backdrop-filter:blur(16px) saturate(180%);-webkit-backdrop-filter:blur(16px) saturate(180%);border-bottom:1px solid var(--border);box-shadow:0 4px 16px -2px rgba(15,23,42,0.06);transition:background-color .3s,border-color .3s}
    .nav-inner{max-width:85rem;margin:auto;padding:6px clamp(10px,2vw,24px);display:flex;align-items:center;justify-content:center;gap:8px}
    .nav-tabs{display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;-ms-overflow-style:none;flex:1;min-width:0;padding:3px 2px}
    .nav-tabs::-webkit-scrollbar{display:none}
    .nav-group{flex-shrink:0;padding:8px 6px 1px;font-size:10px;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:var(--text-muted);opacity:.8;white-space:nowrap;pointer-events:none}.nav-group-sep{padding:0;margin:4px 0;border-top:1px solid var(--border);align-self:stretch;min-height:1px}
    .nav-tab{position:relative;display:inline-flex;align-items:center;gap:6px;isolation:isolate;flex-shrink:0;
      min-height:33px;padding:5px clamp(9px,0.9vw,13px);transform:skewX(-14deg);border-radius:6px;border:1px solid var(--border);
      font-size:11.5px;font-weight:700;color:var(--text-muted);text-decoration:none;white-space:nowrap;background:var(--bg-card);
      box-shadow:0 1px 2px rgba(15,23,42,0.04);transition:all .2s cubic-bezier(0.16,1,0.3,1)}
    .nav-tab > *{transform:skewX(14deg);display:inline-flex;align-items:center}
    .nav-tab i{font-size:12px;transition:transform .2s cubic-bezier(0.16,1,0.3,1)}
    .nav-tab:hover{color:var(--tc1,var(--accent));background:color-mix(in srgb,var(--tc1,var(--accent)) 8%,var(--bg-card));border-color:var(--tc1,var(--accent));transform:skewX(-14deg) translateY(-2px);box-shadow:0 4px 14px color-mix(in srgb,var(--tc1,var(--accent)) 25%,transparent)}
    .nav-tab:hover i{transform:scale(1.18);color:var(--tc1,var(--accent))}
    .nav-tab.active{color:#fff !important;background:linear-gradient(135deg,var(--tc1,#0284c7) 0%,var(--tc2,#38bdf8) 50%,var(--tc1,#0284c7) 100%) !important;background-size:220% 220% !important;animation:navGradShift 5s ease-in-out infinite !important;border-color:transparent !important;box-shadow:0 4px 16px color-mix(in srgb,var(--tc1,#0284c7) 50%,transparent) !important}
    .nav-tab.active i{color:#fff !important}
    .nav-tab.active::after{display:none}
    .nav-tab.nav-action{background:linear-gradient(135deg,rgba(234,88,12,0.14) 0%,rgba(2,132,199,0.14) 50%,rgba(234,88,12,0.14) 100%);background-size:200% 200%;animation:navGradShift 4s ease infinite;border:1px solid color-mix(in srgb,var(--primary) 40%,var(--border));color:var(--text);cursor:pointer;font-family:inherit}
    .nav-tab.nav-action:hover{background:linear-gradient(135deg,rgba(234,88,12,0.25),rgba(2,132,199,0.25));border-color:var(--primary);color:var(--primary);box-shadow:0 4px 16px rgba(234,88,12,0.3)}
    @keyframes navGradShift{0%,100%{background-position:0% 50%}50%{background-position:100% 50%}}
    .nav-btn{display:inline-flex;align-items:center;gap:7px;min-height:33px;padding:5px 12px;transform:skewX(-14deg);border-radius:6px;
      font-size:11.5px;font-weight:700;cursor:pointer;background:var(--bg-card);border:1px solid var(--border-strong);color:var(--text);
      box-shadow:0 1px 2px rgba(15,23,42,0.04);transition:all .2s cubic-bezier(0.16,1,0.3,1)}
    .nav-btn > *{transform:skewX(14deg);display:inline-flex;align-items:center}
    .nav-btn:hover{background:var(--bg-hover);border-color:var(--accent);color:var(--accent);transform:skewX(-14deg) translateY(-2px);box-shadow:0 4px 14px color-mix(in srgb,var(--accent) 30%,transparent)}
    .nav-btn i{color:var(--accent);transition:transform .2s ease}
    .nav-btn:hover i{transform:scale(1.15)}
    .nav-right{flex-shrink:0}
    .header-admin-btns{display:inline-flex;align-items:center;gap:6px}
    @media(max-width:970px){.nav-tab{font-size:11px;padding:4px 8px}}
    @media(max-width:600px){.nav-inner{padding:6px 8px}}
    #appFooter{position:relative;z-index:10;text-align:center;padding:26px 16px 30px;margin-top:20px;border-top:1px solid var(--border);font-size:11.5px;color:var(--text-dim);background:var(--bg-soft)}
    #appFooter p + p{margin-top:6px;font-weight:750;color:var(--text)}
    .sig-badge{display:inline-flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:6px;color:var(--text-muted)}
    .sig-name,.sig-ver{font-weight:800;color:var(--accent)}
    .dz-dots{display:inline-flex;align-items:center;gap:5px;vertical-align:middle;margin:0 .5em}
    .dz-dots i{display:inline-block;width:15px;height:10px;box-sizing:border-box;transform:skewX(-14deg);border-radius:2.5px;border:1px solid #38bdf8;background:var(--dot);box-shadow:0 1px 3px rgba(56,189,248,.25);transition:transform .25s,box-shadow .25s;animation:dzDotBreath 4s ease-in-out infinite}
    .dz-dots i:nth-child(1){background:#006233;animation-delay:0s}
    .dz-dots i:nth-child(2){background:#d21034;animation-delay:.35s}
    .dz-dots i:nth-child(3){background:#fff;animation-delay:.7s}
    @keyframes dzDotBreath{0%,100%{transform:skewX(-14deg) scale(1)}50%{transform:skewX(-14deg) scale(1.18) translateY(-1px);filter:brightness(1.15)}}
    .sig-badge:hover .dz-dots i{transform:skewX(-14deg) scale(1.22) translateY(-2px)}
    .sig-badge:hover .dz-dots i{border-color:#38bdf8;box-shadow:0 0 6px rgba(56,189,248,.4)}
    @media print{.nav-bar,#appFooter{display:none !important}}

    /* Dropdown Profil Opérateur */
    .user-menu-wrapper{position:relative;display:inline-block}
    .user-dropdown{position:absolute;top:calc(100% + 8px);right:0;width:240px;background:var(--bg-card);border:1px solid var(--border-strong);border-radius:14px;box-shadow:0 12px 30px -4px rgba(15,23,42,0.18),0 4px 12px -2px rgba(15,23,42,0.08);padding:6px;z-index:100;transform-origin:top right;animation:dropdownEnter .18s cubic-bezier(0.16,1,0.3,1);display:none}
    .user-dropdown.open{display:block}
    @keyframes dropdownEnter{from{opacity:0;transform:translateY(-8px) scale(0.96)}to{opacity:1;transform:translateY(0) scale(1)}}
    .user-dropdown-header{padding:10px 12px;border-bottom:1px solid var(--border);margin-bottom:4px}
    .user-dropdown-name{font-weight:800;font-size:13px;color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .user-dropdown-role{font-size:10px;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:.04em;margin-top:2px}
    .user-dropdown-item{display:flex;align-items:center;gap:9px;width:100%;padding:8px 12px;border-radius:8px;font-size:12px;font-weight:700;color:var(--text);background:transparent;border:0;cursor:pointer;text-align:left;transition:background-color .15s,color .15s;text-decoration:none}
    .user-dropdown-item:hover{background:var(--bg-hover);color:var(--accent)}
    .user-dropdown-item i{font-size:13px;width:16px;text-align:center}
    .user-dropdown-divider{height:1px;background:var(--border);margin:4px 0}
    body:not(.is-admin) #btnDropdownSettings { display: none !important; }
    body:not(.is-admin) #navTab_machines{display:none!important}.header-tools{display:flex;align-items:center;gap:7px}.header-tools-menu{position:relative}.header-tools-menu summary{list-style:none}.header-tools-menu summary::-webkit-details-marker{display:none}.header-tools-options{position:absolute;right:0;top:calc(100% + 8px);min-width:190px;padding:6px;border:1px solid var(--border);border-radius:12px;background:var(--bg-card);box-shadow:0 10px 25px #13233922;z-index:105}.header-tools-menu:not([open]) .header-tools-options{display:none}
    .dz-dots { cursor: pointer; padding: 2px 4px; border-radius: 4px; transition: transform .2s, background-color .2s; }
    .dz-dots:hover { background: rgba(2, 132, 199, 0.12); }
  `;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  const nav = document.createElement('nav');
  nav.className = 'nav-bar no-print';
  nav.id = 'appNav';
  nav.setAttribute('aria-label', 'Navigation principale');
  nav.innerHTML = `
    <div class="nav-inner">
      <div class="nav-tabs">
        ${TABS.filter(t => !['pointage', 'gestion', 'webmail'].includes(t.id)).map((t, i) => t.group !== undefined ? (t.group ? `<div class="nav-group" role="presentation">${t.group}</div>` : '<div class="nav-group nav-group-sep" role="presentation"></div>') : t.action ? `
          <button type="button" class="nav-tab nav-action" data-module="new" id="navNewExpedition" style="--tc1:${t.c1};--tc2:${t.c2};--i:${i}" title="Créer un nouvel envoi"><i class="fa-solid ${t.icon}"></i><span>${t.label}</span></button>` : `
          <a href="${t.href}" id="navTab_${t.id}" data-module="${t.id}" class="nav-tab${t.id === current ? ' active' : ''}" style="--tc1:${t.c1};--tc2:${t.c2};--i:${i}"${t.id === current ? ' aria-current="page"' : ''}${t.external ? ' target="_blank" rel="noopener noreferrer" title="S\'ouvre dans un nouvel onglet"' : ''}>
            <i class="fa-solid ${t.icon}"></i><span>${t.label}</span>${t.external ? '<i class="fa-solid fa-arrow-up-right-from-square" style="font-size:9px;opacity:.6;margin-left:-2px"></i>' : ''}
          </a>`).join('')}
      </div>
      <div class="nav-right">
        <div class="user-menu-wrapper" id="navUserWrapper">
          <button type="button" class="nav-btn" id="navUser" title="Espace opérateur">
            <i class="fa-solid fa-user-lock"></i><span id="navUserText">Connexion</span>
          </button>
          <div id="navUserDropdown" class="user-dropdown">
            <div class="user-dropdown-header">
              <div class="user-dropdown-name" id="dropdownUserName">Opérateur</div>
              <div class="user-dropdown-role" id="dropdownUserRole">Rôle : Opérateur</div>
            </div>
            <button type="button" id="btnDropdownChangePassword" class="user-dropdown-item">
              <i class="fa-solid fa-key text-amber-500"></i><span>Changer le mot de passe</span>
            </button>
            <a href="machines.html" id="btnDropdownSettings" class="user-dropdown-item hidden">
              <i class="fa-solid fa-gears text-emerald-500"></i><span>Administration</span>
            </a>
            <div class="user-dropdown-divider"></div>
            <button type="button" id="btnDropdownLogout" class="user-dropdown-item text-rose-500">
              <i class="fa-solid fa-arrow-right-from-bracket"></i><span>Déconnexion</span>
            </button>
          </div>
        </div>
      </div>
    </div>`;

  const header = document.querySelector('body > header');
  if (header) header.after(nav); else document.body.prepend(nav);
  document.body.classList.add('has-nav');


  const layoutStyle=document.createElement('style');
  layoutStyle.textContent=`
    @media screen {
      body.has-nav{--lt-header-height:88px;--lt-sidebar-width:210px;padding-top:var(--lt-header-height);padding-left:var(--lt-sidebar-width)}
      body.has-nav>header{position:fixed!important;top:0;left:0;right:0;z-index:70}
      body.has-nav #appNav{position:fixed;top:var(--lt-header-height);bottom:0;left:0;width:var(--lt-sidebar-width);height:auto;overflow-y:auto;z-index:60;border-right:1px solid var(--border)}
      #appNav .nav-inner{display:block;padding:18px 16px;max-width:none}
      #appNav .nav-tabs{display:flex;flex-direction:column;align-items:stretch;gap:12px;overflow:visible;padding:4px 8px}
      #appNav .nav-tab{width:100%;min-height:42px;justify-content:flex-start;flex-shrink:0}
      body.has-nav>main{width:100%;min-width:0}
      body.has-nav #appFooter{margin-left:0}
      @media(max-width:760px){
        body.has-nav{--lt-sidebar-width:68px}
        #appNav .nav-inner{padding:14px 7px}
        #appNav .nav-tabs{padding:3px;gap:10px}
        #appNav .nav-tab{justify-content:center;padding:8px 4px}
        #appNav .nav-tab>span{display:none}
        #appNav .nav-tab i{margin:0}
        body.has-nav>header .site-label{display:none}
      }
    }
    @media print{body.has-nav{padding:0!important}}
  `;
  document.head.appendChild(layoutStyle);
  if(header){
    const updateHeaderHeight=()=>document.body.style.setProperty('--lt-header-height',Math.ceil(header.getBoundingClientRect().height)+'px');
    updateHeaderHeight();
    new ResizeObserver(updateHeaderHeight).observe(header);
  }
  nav.querySelectorAll('.nav-tab').forEach(link=>{
    if(!link.title) link.title=link.textContent.trim();
  });
  // Les actions liées à un lot conservent leur contexte de travail.
  document.querySelectorAll('main .page-heading a[href]').forEach(link=>{
    const target=new URL(link.href,location.href);
    if(target.origin!==location.origin||target.search||target.hash) return;
    if(TABS.some(tab=>tab.href&&new URL(tab.href,location.href).pathname===target.pathname)) link.remove();
  });

  const headerActions = document.getElementById('headerActions');
  if (headerActions) {
    const tools = document.createElement('div');
    tools.className = 'header-tools';
    tools.setAttribute('aria-label', 'Raccourcis et compte utilisateur');
    const shortcuts=TABS.filter(t=>['pointage','gestion','webmail'].includes(t.id));
    tools.innerHTML='<details class="header-tools-menu"><summary class="nav-btn"><i class="fa-solid fa-toolbox"></i><span>Outils</span></summary><div class="header-tools-options">'+shortcuts.map(t=>'<a class="user-dropdown-item" data-module="'+t.id+'" href="'+t.href+'"'+(t.external?' target="_blank" rel="noopener noreferrer"':'')+'><i class="fa-solid '+t.icon+'"></i>'+t.label+'</a>').join('')+'</div></details>';
    tools.appendChild(nav.querySelector('#navUserWrapper') || nav.querySelector('#navUser'));

    // Retirer tout ancien bouton de thème s'il subsiste
    const themeBtn = headerActions.querySelector('[onclick*="toggleTheme"], #themeIcon');
    if (themeBtn) {
      const parentBtn = themeBtn.closest('button');
      if (parentBtn) parentBtn.remove();
    }
    headerActions.appendChild(tools);
    nav.querySelector('.nav-right')?.remove();
  }

  function injectHeaderAdminBtns() {
    // Identité visuelle officielle et logo verrouillés de manière permanente
  }

  const newExpBtn = nav.querySelector('#navNewExpedition');
  if (newExpBtn) {
    newExpBtn.addEventListener('click', () => {
      if (file === 'envois' && typeof window.openExpeditionModal === 'function') window.openExpeditionModal();
      else location.href = 'envois.html?new=1';
    });
  }

  if (!document.getElementById('appFooter')) {
    const ft = document.createElement('footer');
    ft.id = 'appFooter'; ft.className = 'no-print';
    ft.innerHTML = '<p style="font-weight:700;letter-spacing:.03em;text-transform:uppercase;color:var(--text-muted)">LogiTrak • Eurequat Algérie • Usine Tlemcen</p>' +
      '<p><span class="sig-badge"><span>Designed by</span> <span class="sig-name">Boumediene</span> <span>© 2026</span> <span aria-hidden="true">|</span> <span class="sig-ver">' + APP_VERSION + '</span><span class="dz-dots" id="sigDzDots" role="button" tabindex="0" title="Cliquer pour afficher les coordonnées du propriétaire" aria-label="Informations propriétaire Boumediene"><i style="--dot:#006233"></i><i style="--dot:#d21034"></i><i style="--dot:#fff"></i></span><span>Tous droits réservés</span></span></p>';
    document.body.appendChild(ft);
  }

  /* Dialogue Coordonnées Propriétaire Application */
  function injectAuthorModal() {
    if (document.getElementById('authorContactModal')) return;
    const m = document.createElement('div');
    m.id = 'authorContactModal';
    m.className = 'modal-backdrop';
    m.setAttribute('role', 'dialog');
    m.setAttribute('aria-modal', 'true');
    m.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.65);backdrop-filter:blur(6px);z-index:99999;display:none;align-items:center;justify-content:center;padding:16px';
    m.innerHTML = `
      <div class="modal-content w-full max-w-sm p-6 text-center space-y-4 rounded-2xl border shadow-2xl" style="background:var(--bg-card);border:2px solid var(--border-strong)">
        <div class="w-13 h-13 w-12 h-12 rounded-2xl mx-auto flex items-center justify-center text-xl shadow-md" style="background:linear-gradient(135deg,rgba(2,132,199,0.15),rgba(234,88,12,0.15));color:#0284c7;border:1.5px solid rgba(2,132,199,0.3)">
          <img src="assets/favicon.ico" alt="LogiTrak" width="44" height="44" style="width:44px;height:44px;object-fit:contain">
        </div>
        <div class="space-y-2">
          <h3 class="text-base font-extrabold text-slate-900">LogiTrak <span class="text-sky-600">v0.7.1.4</span></h3>
          <div class="p-3.5 rounded-xl border space-y-2" style="background:var(--bg-soft);border-color:var(--border)">
            <p class="text-xs text-slate-700 font-bold">
              Contacter le propriétaire sur :
            </p>
            <a href="mailto:logitrakapp@gmail.com" class="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-mono font-extrabold text-sky-700 bg-white border border-sky-300 hover:border-sky-500 hover:bg-sky-50 transition shadow-sm">
              <i class="fa-solid fa-envelope text-sky-600"></i> logitrakapp@gmail.com
            </a>
          </div>
        </div>
        <div class="pt-1">
          <button type="button" class="btn btn-primary w-full justify-center text-xs font-bold" id="closeAuthorModalBtn">
            <i class="fa-solid fa-check mr-1.5"></i>Fermer
          </button>
        </div>
      </div>`;
    document.body.appendChild(m);
    const close = () => { m.style.display = 'none'; m.classList.remove('open'); };
    m.querySelector('#closeAuthorModalBtn')?.addEventListener('click', close);
    m.addEventListener('click', e => { if (e.target === m) close(); });
  }

  function openAuthorModal() {
    injectAuthorModal();
    const m = document.getElementById('authorContactModal');
    if (m) {
      m.style.display = 'flex';
      m.classList.add('open');
    }
  }

  document.addEventListener('click', e => {
    if (e.target.closest('.dz-dots, #sigDzDots')) {
      e.preventDefault();
      e.stopPropagation();
      openAuthorModal();
    }
  });

  // Badge rouge : nombre d'envois à valider (visible seulement par les inscrits)
  const pendingCss = document.createElement('style');
  pendingCss.textContent = '.nav-badge{display:inline-flex;align-items:center;justify-content:center;min-width:18px;height:18px;padding:0 5px;margin-left:4px;border-radius:9999px;background:linear-gradient(135deg,#ef4444,#dc2626);color:#fff;font-size:10px;font-weight:800;line-height:1;box-shadow:0 0 10px rgba(239,68,68,0.5),0 0 0 2px var(--bg-card);transform:skewX(14deg);animation:navPulse 2s cubic-bezier(0.16,1,0.3,1) infinite}@keyframes navPulse{0%,100%{transform:skewX(14deg) scale(1)}50%{transform:skewX(14deg) scale(1.18)}}@media (prefers-reduced-motion:reduce){.nav-badge{animation:none}}';
  document.head.appendChild(pendingCss);
  let pendingClient = null;
  async function refreshPending() {
    const tab = document.getElementById('navTab_envois'); if (!tab) return;
    let n = (typeof window.LT_PENDING === 'number') ? window.LT_PENDING : null;
    if (n === null && readUser() && window.supabase && typeof SUPABASE_URL !== 'undefined') {
      try {
        pendingClient = pendingClient || (typeof getLogiTrakClient === 'function' ? getLogiTrakClient() : window.supabase.createClient(localStorage.getItem('supabase_url') || SUPABASE_URL, localStorage.getItem('supabase_key') || SUPABASE_ANON));
        const r = await pendingClient.from('expeditions').select('id', { count: 'exact', head: true }).eq('validation', 'A_VALIDER');
        n = r.error ? 0 : (r.count || 0);
      } catch (e) { n = 0; }
    }
    const old = tab.querySelector('.nav-badge'); if (old) old.remove();
    if (n > 0 && readUser()) {
      const b = document.createElement('span'); b.className = 'nav-badge'; b.textContent = n > 99 ? '99+' : String(n);
      b.title = n + ' envoi(s) à valider'; tab.appendChild(b);
    }
  }
  window.LTNavRefreshPending = n => { window.LT_PENDING = n; refreshPending(); };

  const userBtn = document.getElementById('navUser'), userText = document.getElementById('navUserText');
  const userDropdown = document.getElementById('navUserDropdown');
  const dropdownName = document.getElementById('dropdownUserName');
  const dropdownRole = document.getElementById('dropdownUserRole');
  const btnSettings = document.getElementById('btnDropdownSettings');
  const btnLogout = document.getElementById('btnDropdownLogout');
  const btnChangePass = document.getElementById('btnDropdownChangePassword');

  function injectPasswordModal() {
    if (document.getElementById('changePasswordModal')) return;
    const m = document.createElement('div');
    m.id = 'changePasswordModal';
    m.className = 'modal-backdrop';
    m.setAttribute('role', 'dialog');
    m.setAttribute('aria-modal', 'true');
    m.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.6);backdrop-filter:blur(6px);z-index:9999;display:none;align-items:center;justify-content:center;padding:16px';
    m.innerHTML = `
      <div class="modal-content w-full max-w-sm p-6 space-y-4 rounded-2xl border shadow-2xl" style="background:var(--bg-card);border-color:var(--border)">
        <div class="flex items-center justify-between pb-3 border-b" style="border-color:var(--border)">
          <div class="flex items-center gap-2">
            <div class="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-500 flex items-center justify-center text-sm"><i class="fa-solid fa-key"></i></div>
            <h3 class="text-base font-extrabold" style="color:var(--text)">Changer mot de passe</h3>
          </div>
          <button type="button" id="closeChangePassBtn" class="btn-icon" aria-label="Fermer"><i class="fa-solid fa-xmark"></i></button>
        </div>
        <form id="changePasswordForm" class="space-y-3">
          <div>
            <label for="newPassInput" class="block text-xs font-bold mb-1" style="color:var(--text-muted)">Nouveau mot de passe (min 6 car.)</label>
            <input type="password" id="newPassInput" class="inp" minlength="6" required placeholder="••••••••" autocomplete="new-password">
          </div>
          <div>
            <label for="confirmPassInput" class="block text-xs font-bold mb-1" style="color:var(--text-muted)">Confirmer le mot de passe</label>
            <input type="password" id="confirmPassInput" class="inp" minlength="6" required placeholder="••••••••" autocomplete="new-password">
          </div>
          <p id="changePassMsg" class="text-xs text-rose-500 hidden"></p>
          <div class="flex items-center justify-end gap-2 pt-2">
            <button type="button" id="cancelChangePassBtn" class="btn btn-secondary text-xs">Annuler</button>
            <button type="submit" id="submitChangePassBtn" class="btn btn-primary font-bold text-xs"><i class="fa-solid fa-check mr-1.5"></i>Valider</button>
          </div>
        </form>
      </div>`;
    document.body.appendChild(m);

    const close = () => { m.style.display = 'none'; m.classList.remove('open'); };
    m.querySelector('#closeChangePassBtn')?.addEventListener('click', close);
    m.querySelector('#cancelChangePassBtn')?.addEventListener('click', close);
    m.addEventListener('click', e => { if (e.target === m) close(); });

    const form = m.querySelector('#changePasswordForm');
    form?.addEventListener('submit', async e => {
      e.preventDefault();
      const p1 = m.querySelector('#newPassInput').value;
      const p2 = m.querySelector('#confirmPassInput').value;
      const msg = m.querySelector('#changePassMsg');
      const submitBtn = m.querySelector('#submitChangePassBtn');
      msg.classList.add('hidden');
      if (p1.length < 6) { msg.textContent = 'Le mot de passe doit faire au moins 6 caractères.'; msg.classList.remove('hidden'); return; }
      if (p1 !== p2) { msg.textContent = 'Les deux mots de passe ne correspondent pas.'; msg.classList.remove('hidden'); return; }

      if (submitBtn) submitBtn.disabled = true;
      try {
        if (!window.supabase || typeof SUPABASE_URL === 'undefined') throw new Error('Connexion base de données indisponible.');
        const url = localStorage.getItem('supabase_url') || SUPABASE_URL;
        const key = localStorage.getItem('supabase_key') || SUPABASE_ANON;
        const client = window.supabase.createClient(url, key);
        const { error } = await client.auth.updateUser({ password: p1 });
        if (error) throw error;
        if (typeof window.toast === 'function') window.toast('Mot de passe mis à jour avec succès.', 'success');
        else alert('Mot de passe mis à jour avec succès.');
        close();
        form.reset();
      } catch (err) {
        msg.textContent = err.message || 'Échec de la modification du mot de passe.';
        msg.classList.remove('hidden');
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }

  function openPasswordModal() {
    injectPasswordModal();
    const m = document.getElementById('changePasswordModal');
    if (m) {
      m.style.display = 'flex';
      m.classList.add('open');
      setTimeout(() => m.querySelector('#newPassInput')?.focus(), 50);
    }
  }

  function refreshUser() {
    checkAuthAccess();
    const u = readUser();
    if (userText) userText.textContent = u || 'Connexion';
    if (userBtn) userBtn.title = u ? 'Compte : ' + u + ' (Cliquer pour ouvrir le menu)' : 'Espace opérateur';
    if (dropdownName) dropdownName.textContent = u ? u.toUpperCase() : 'Non connecté';

    const isAdmin = document.body.classList.contains('is-admin');
    if (dropdownRole) {
      dropdownRole.textContent = isAdmin ? 'Rôle : Administrateur' : window.logitrakProfile?.role==='visionnaire'?'Consultation seule':'Rôle : Opérateur';
    }
    if (btnSettings) {
      btnSettings.classList.toggle('hidden', !isAdmin);
      btnSettings.style.display = isAdmin ? 'flex' : 'none';
    }
    injectHeaderAdminBtns();
  }

  function clearTokens() {
    try { Object.keys(localStorage).filter(k => /^sb-.*-auth-token/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (e) {}
  }
  async function logout() {
    const yes = typeof window.confirmDialog === 'function' ? await window.confirmDialog('Se déconnecter ?') : window.confirm('Se déconnecter ?');
    if (!yes) return;
    try {
      if (window.supabase && typeof SUPABASE_URL !== 'undefined') {
        const url = localStorage.getItem('supabase_url') || SUPABASE_URL, key = localStorage.getItem('supabase_key') || SUPABASE_ANON;
        await window.supabase.createClient(url, key).auth.signOut({ scope: 'local' });
      }
    } catch (e) {}
    clearTokens();
    location.replace('login.html');
  }

  if (userBtn) {
    userBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const u = readUser();
      if (!u) {
        checkAuthAccess();
        return;
      }
      refreshUser();
      userDropdown?.classList.toggle('open');
    });
  }

  btnLogout?.addEventListener('click', () => {
    userDropdown?.classList.remove('open');
    logout();
  });

  btnChangePass?.addEventListener('click', () => {
    userDropdown?.classList.remove('open');
    openPasswordModal();
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('#navUserWrapper')) {
      userDropdown?.classList.remove('open');
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') userDropdown?.classList.remove('open');
  });

  refreshUser();
  async function showSettingsForAdmin() {
    const u = readUser();
    if (!u) {
      document.body.classList.remove('is-admin');
      if (btnSettings) { btnSettings.classList.add('hidden'); btnSettings.style.display = 'none'; }
      return;
    }
    if (!window.supabase) return;
    try {
      const url = localStorage.getItem('supabase_url') || (typeof SUPABASE_URL !== 'undefined' ? SUPABASE_URL : DEFAULT_SUPABASE_URL);
      const key = localStorage.getItem('supabase_key') || (typeof SUPABASE_ANON !== 'undefined' ? SUPABASE_ANON : DEFAULT_SUPABASE_ANON);
      const client = typeof getLogiTrakClient === 'function' ? getLogiTrakClient(url, key) : window.supabase.createClient(url, key);
      const { data, error } = await client.rpc('is_admin');
      if (!error && data === true) {
        document.body.classList.add('is-admin');
        if (btnSettings) { btnSettings.classList.remove('hidden'); btnSettings.style.display = 'flex'; }
        if (dropdownRole) dropdownRole.textContent = 'Rôle : Administrateur';
      } else {
        document.body.classList.remove('is-admin');
        if (btnSettings) { btnSettings.classList.add('hidden'); btnSettings.style.display = 'none'; }
        if (dropdownRole) dropdownRole.textContent = window.logitrakProfile?.role==='visionnaire'?'Consultation seule':'Rôle : Opérateur';
      }
    } catch(error) {
      console.warn(error);
      document.body.classList.remove('is-admin');
      if (btnSettings) { btnSettings.classList.add('hidden'); btnSettings.style.display = 'none'; }
    }
  }
  showSettingsForAdmin();
  setTimeout(refreshPending, 900);
  window.addEventListener('storage', refreshUser);
  new MutationObserver(refreshUser).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  setTimeout(refreshUser, 1500);

  function go(url) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { location.href = url; return; }
    document.body.classList.add('nav-leaving');
    setTimeout(() => { location.href = url; }, 190);
  }
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.target && a.target !== '_self') return;
    const href = a.getAttribute('href') || '';
    if (!/^[\w\-./]+\.html(\?[\w\-=&%.]*)?$/i.test(href)) return;
    const destination=new URL(href,location.href),canonical=path=>path.replace(/\/+$/,'').replace(/\.html$/i,'').replace(/\/index$/,'')||'/';if(destination.origin===location.origin&&canonical(destination.pathname)===canonical(location.pathname)&&destination.search===location.search&&destination.hash===location.hash){e.preventDefault();return;}
    e.preventDefault(); go(href);
  });
  /* Redressement automatique du texte des boutons inclinés à -14deg */
  function normalizeButtonTexts(root = document) {
    if (!root || !root.querySelectorAll) return;
    const targets = root.querySelectorAll('button:not(.btn-unstyled):not(.user-dropdown-item), .btn, .seg, .type-pill, #tabBtnList, #tabBtnNew, #viewBtnDate, #viewBtnTable');
    targets.forEach(btn => {
      btn.childNodes.forEach(node => {
        if (node.nodeType === 3 && node.textContent.trim()) {
          const span = document.createElement('span');
          span.textContent = node.textContent;
          node.replaceWith(span);
        }
      });
    });
  }

  normalizeButtonTexts();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => normalizeButtonTexts());
  }
  try {
    const observer = new MutationObserver(mutations => {
      for (const m of mutations) {
        if (m.addedNodes && m.addedNodes.length) {
          m.addedNodes.forEach(node => {
            if (node.nodeType === 1) normalizeButtonTexts(node);
          });
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  } catch (e) {}

  window.addEventListener('pageshow', () => document.body.classList.remove('nav-leaving'));
})();
(()=>{
function addSectionMenu(parentId,label){const parent=document.getElementById(parentId);if(!parent)return null;const box=document.createElement('div');box.className='section-submenu';box.setAttribute('role','group');box.setAttribute('aria-label',label);parent.after(box);return box;}
function addSectionLink(box,href,label,icon,active=false){const link=document.createElement('a');link.className='seg section-submenu-button'+(active?' active':'');link.href=href;if(href.includes('new=1')){link.classList.add('op-only');link.id='navNewExpedition';}link.innerHTML='<i class="fa-solid '+icon+'" aria-hidden="true"></i><span>'+label+'</span>';if(active)link.setAttribute('aria-current','page');box.append(link);return link;}
function moveSubmenu(){
 const page=(location.pathname.replace(/\/+$/,'').split('/').pop()||'index.html').replace(/\.html$/,'');
 if(page==='production'){
  const stock=addSectionMenu('navTab_stock','Stock');
  const buttons=[...document.querySelectorAll('[id^="tabBtn_"]')],containers=new Set(buttons.map(button=>button.parentElement));
  for(const button of buttons){const tab=button.id.replace('tabBtn_','');if(['stock','cartons'].includes(tab)&&stock){button.classList.add('section-submenu-button');stock.append(button);}else{button.hidden=true;button.style.display='none';}}
  for(const container of containers)if(![...container.children].some(child=>!child.hidden&&child.style.display!=='none'))container.hidden=true;
  const top=tab=>['stock','cartons'].includes(tab)?'stock':['recept','plaques','bobines'].includes(tab)?tab:'production';
  const update=tab=>{const active=top(tab);if(stock)stock.hidden=active!=='stock';for(const id of ['production','bobines','plaques','stock','recept'])document.getElementById('navTab_'+id)?.classList.toggle('active',id===active);};
  update(new URLSearchParams(location.search).get('tab'));window.addEventListener('logitrak-production-tab',event=>update(event.detail));
 }else if(page==='algerie-poste'){
  const box=addSectionMenu('navTab_algerie-poste','Algérie Poste'),buttons=[...document.querySelectorAll('button[data-ap-tab]')],parents=new Set(buttons.map(button=>button.parentElement));if(box){for(const button of buttons){button.classList.add('section-submenu-button');box.append(button);}for(const parent of parents)if(!parent.children.length)parent.remove();}
 }else if(page==='envois'){
  const box=addSectionMenu('navTab_envois','Expéditions');if(box){addSectionLink(box,'envois.html','Liste des envois','fa-list',true);addSectionLink(box,'envois.html?new=1','Nouvel envoi','fa-plus');}
 }else if(page==='colisage'){
  const box=addSectionMenu('navTab_colisage','Colisage');if(box)for(const button of document.querySelectorAll('#tabRef,#tabLot,#tabExp')){button.classList.add('section-submenu-button');box.append(button);}
 }else if(page==='machines'){
  const box=addSectionMenu('navTab_machines','Administration');if(box){box.classList.add('admin-submenu');for(const button of document.querySelectorAll('[data-admin-tab]')){button.classList.add('section-submenu-button');box.append(button);}document.getElementById('adminTabs')?.remove();}
 }
 if(window.logitrakProfile)window.dispatchEvent(new CustomEvent('logitrak-profile-ready'));
}
const style=document.createElement('style');style.textContent='#appNav .section-submenu{display:flex;flex-direction:column;gap:7px;margin:-4px 0 5px 12px;padding:6px 0 6px 9px;border-left:2px solid var(--border-strong)}#appNav .section-submenu[hidden],body:not(.is-admin) .admin-submenu{display:none!important}#appNav .section-submenu-button{width:100%;min-height:36px;white-space:normal;text-align:left;display:flex;align-items:center;gap:6px;padding:7px 9px;font-size:11px;line-height:1.35;transform:skewX(-8deg);text-decoration:none}@media(max-width:760px){body.has-nav{--lt-sidebar-width:156px}#appNav .nav-tab>span{display:inline}#appNav .nav-tab{justify-content:flex-start;font-size:11px}#appNav .section-submenu{margin-left:5px;padding-left:6px}}';document.head.append(style);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',moveSubmenu);else moveSubmenu();
})();
(() => {
  const style = document.createElement('style');
  style.textContent = [
    '@media screen {',
    'body.has-nav>header>div:first-child{max-width:none!important;margin-left:0!important;margin-right:0!important;padding-left:32px!important;padding-right:24px!important}',
    'body.has-nav>header .app-brand{width:340px!important;height:108px!important;flex-shrink:0}',
    'body.has-nav>header .app-brand img{width:100%!important;height:100%!important;object-fit:contain}',
    '@media(max-width:760px){body.has-nav>header>div:first-child{padding-left:16px!important;padding-right:16px!important;flex-wrap:wrap}body.has-nav>header .app-brand{width:min(290px,calc(100vw - 32px))!important;height:92px!important}}',
    '}'
  ].join('');
  document.head.appendChild(style);
})();
(() => {
  const style = document.createElement('style');
  style.textContent = [
    '#appNav #badgeCartonsCount{display:inline-flex!important;align-items:center;justify-content:center;flex:0 0 auto;min-width:26px;height:26px;padding:0 7px;margin-left:auto;border-radius:50%!important;background:#f3efff!important;color:#6d28d9!important;font-size:11px;font-weight:800;font-style:normal;line-height:1}',
    'html:not(.light) #appNav #badgeCartonsCount{background:#f3efff!important;color:#6d28d9!important}'
  ].join('');
  document.head.appendChild(style);
})();
(() => {
  const style=document.createElement('style');
  style.textContent='.modal-backdrop{z-index:1000!important}';
  document.head.appendChild(style);
  function positionDialogs() {
    document.querySelectorAll('.modal-backdrop').forEach(dialog=>{
      if(dialog.parentElement!==document.body) document.body.appendChild(dialog);
    });
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',positionDialogs);
  else positionDialogs();
})();

(()=>{const add=()=>{const h=document.getElementById('headerActions');if(h&&!document.getElementById('operationsLink')){const a=document.createElement('a');a.id='operationsLink';a.href='operations.html';a.className='nav-btn';a.innerHTML='<i class="fa-solid fa-bell"></i><span>Suivi & alertes</span>';h.append(a);}};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',add);else add();})();




(()=>{const src=new URL('nos-apps.js?v=0.7.1.4',document.currentScript.src);const script=document.createElement('script');script.src=src.href;document.head.append(script);})();

(()=>{if(window.logitrakProfile)window.dispatchEvent(new CustomEvent("logitrak-profile-ready"));})();

(()=>{const header=document.getElementById('headerActions');if(!header)return;const organize=()=>{const nodes=[header.querySelector('.header-tools'),document.getElementById('nosAppsDownload'),document.getElementById('operationsLink'),document.getElementById('navUserWrapper')].filter(Boolean),current=[...header.children].filter(node=>nodes.includes(node));if(nodes.some((node,index)=>node!==current[index]))nodes.forEach(node=>header.append(node));};organize();if(typeof MutationObserver==='function')new MutationObserver(organize).observe(header,{childList:true});})();

/* ===== LogiTrak : notifications en petite fenêtre au centre de la page ===== */
(function () {
  if (window.LTNotify) return;
  const KINDS = {
    success: ['fa-circle-check', '#059669', '#d1fae5', 'Opération réussie'],
    error: ['fa-circle-exclamation', '#dc2626', '#fee2e2', 'Erreur'],
    warning: ['fa-triangle-exclamation', '#d97706', '#fef3c7', 'Attention'],
    info: ['fa-circle-info', '#2563eb', '#dbeafe', 'Information'],
  };
  const style = document.createElement('style');
  style.textContent = '.lt-notify{position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(15,23,42,.4);animation:lt-notify-in .15s ease-out}' +
    '.lt-notify.lt-soft{background:transparent;pointer-events:none}' +
    '.lt-notify-card{pointer-events:auto;width:min(420px,100%);background:#fff;color:#172b43;border-radius:18px;box-shadow:0 24px 60px rgba(15,23,42,.35);padding:22px 22px 18px;text-align:center;border-top:5px solid var(--lt-n)}' +
    '.lt-notify-icon{width:52px;height:52px;border-radius:50%;margin:0 auto 10px;display:flex;align-items:center;justify-content:center;font-size:24px;color:var(--lt-n);background:var(--lt-nb)}' +
    '.lt-notify-title{font-weight:800;font-size:15px;margin-bottom:6px}' +
    '.lt-notify-msg{font-size:13px;line-height:1.5;white-space:pre-line;overflow-wrap:anywhere;color:#334155}' +
    '.lt-notify-ok{margin-top:16px;min-width:110px;padding:9px 18px;border-radius:10px;border:0;background:var(--lt-n);color:#fff;font-weight:800;cursor:pointer}' +
    '@keyframes lt-notify-in{from{opacity:0;transform:scale(.97)}to{opacity:1;transform:none}}';
  document.head.appendChild(style);
  const queue = []; let overlay = null, timer = null;
  function close() { clearTimeout(timer); if (overlay) overlay.remove(); overlay = null; setTimeout(next, 60); }
  function next() {
    if (overlay) return;
    const item = queue.shift(); if (!item) return;
    const kind = KINDS[item.type] || KINDS.info, soft = item.type === 'success' || item.type === 'info';
    overlay = document.createElement('div');
    overlay.className = 'lt-notify' + (soft ? ' lt-soft' : '');
    overlay.setAttribute('role', soft ? 'status' : 'alertdialog');
    overlay.setAttribute('aria-live', soft ? 'polite' : 'assertive');
    overlay.style.setProperty('--lt-n', kind[1]); overlay.style.setProperty('--lt-nb', kind[2]);
    const card = document.createElement('div'); card.className = 'lt-notify-card';
    const icon = document.createElement('div'); icon.className = 'lt-notify-icon'; icon.innerHTML = '<i class="fa-solid ' + kind[0] + '"></i>';
    const title = document.createElement('div'); title.className = 'lt-notify-title'; title.textContent = kind[3];
    const msg = document.createElement('div'); msg.className = 'lt-notify-msg'; msg.textContent = String(item.msg ?? '');
    const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'lt-notify-ok'; ok.textContent = 'OK'; ok.onclick = close;
    card.append(icon, title, msg); if (!soft) card.append(ok);
    overlay.append(card); (document.querySelector('dialog:modal') || document.body).appendChild(overlay);
    if (soft) { card.onclick = close; timer = setTimeout(close, 2600); } else { overlay.addEventListener('click', e => { if (e.target === overlay) close(); }); ok.focus(); }
  }
  document.addEventListener('keydown', e => { if (overlay && (e.key === 'Escape' || e.key === 'Enter')) { e.preventDefault(); close(); } });
  window.LTNotify = { show(msg, type) { const last = queue[queue.length - 1]; if (!last || last.msg !== msg || last.type !== type) queue.push({ msg, type: type || 'info' }); next(); } };
})();

/* ===== LogiTrak : masquer les titres de groupe dont tous les liens sont cachés (ex. site Alger) ===== */
(function () {
  let pending = null;
  function shown(el) { return el && !el.hidden && getComputedStyle(el).display !== 'none'; }
  function tidy() {
    const tabs = document.querySelector('.nav-tabs'); if (!tabs) return;
    let group = null, any = false;
    const flush = () => { if (group) { const hide = !any; if (group.hidden !== hide) group.hidden = hide; } };
    for (const el of tabs.children) {
      if (el.classList.contains('nav-group')) { flush(); group = el; any = false; continue; }
      if (el.matches('a[id^="navTab_"]') && shown(el)) any = true;
    }
    flush();
  }
  function schedule() { clearTimeout(pending); pending = setTimeout(tidy, 40); }
  function start() {
    schedule();
    const tabs = document.querySelector('.nav-tabs');
    if (tabs) new MutationObserver(schedule).observe(tabs, { subtree: true, attributes: true, attributeFilter: ['hidden', 'style', 'class'] });
    window.addEventListener('logitrak-profile', schedule);
    setTimeout(schedule, 800); setTimeout(schedule, 2500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

/* v0.7.1.4 — la molette ne modifie plus les champs numériques */
document.addEventListener('wheel',function(e){var t=document.activeElement;if(t&&t.tagName==='INPUT'&&t.type==='number'&&t===e.target)t.blur();},{passive:true});
