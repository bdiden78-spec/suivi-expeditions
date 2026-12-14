/* LogiTrak — Administration : gestion des fournisseurs de matière première (réservée à l'administrateur). */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let client = null, rows = [], editId = null, busy = false;

  function getClient() {
    if (client) return client;
    const url = localStorage.getItem('supabase_url') || (typeof SUPABASE_URL !== 'undefined' ? SUPABASE_URL : '');
    const key = localStorage.getItem('supabase_key') || (typeof SUPABASE_ANON !== 'undefined' ? SUPABASE_ANON : '');
    client = typeof getLogiTrakClient === 'function' ? getLogiTrakClient(url, key) : window.supabase.createClient(url, key);
    return client;
  }
  function say(message, error) {
    const box = $('supplierStatus');
    if (!box) return;
    box.textContent = message || '';
    box.style.color = error ? '#b91c1c' : '#166534';
  }
  function render() {
    const table = $('supplierRows');
    if (!table) return;
    const sorted = rows.slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'fr'));
    table.innerHTML = sorted.length
      ? '<table class="w-full text-xs"><thead><tr><th class="p-2 text-left">Fournisseur</th><th class="text-left">État</th><th></th></tr></thead><tbody>' +
        sorted.map(s => '<tr><td class="p-2"><b>' + esc(s.name) + '</b></td><td>' + (s.active ? 'Actif' : 'Inactif') +
          '</td><td style="text-align:right"><button type="button" class="btn btn-secondary" data-supplier-edit="' + esc(s.id) + '">Renommer</button> ' +
          '<button type="button" class="btn btn-secondary" data-supplier-toggle="' + esc(s.id) + '">' + (s.active ? 'Désactiver' : 'Activer') + '</button></td></tr>').join('') +
        '</tbody></table>'
      : '<p class="text-xs">Aucun fournisseur enregistré.</p>';
  }
  async function load() {
    say('Chargement…');
    try {
      rows = await readLogiTrakRows(getClient(), 'lt_mfg_suppliers');
      render();
      say('');
    } catch (error) { say('Chargement impossible : ' + (error.message || error), true); }
  }
  async function save(id, name, active) {
    if (busy) return;
    busy = true;
    try {
      const { error } = await getClient().rpc('lt_mfg_save_supplier', { p_id: id || null, p_name: name, p_active: active });
      if (error) throw error;
      editId = null;
      $('supplierName').value = '';
      $('supplierSave').textContent = 'Ajouter';
      $('supplierCancel').hidden = true;
      await load();
      say('Fournisseur enregistré.');
    } catch (error) { say('Enregistrement refusé : ' + (error.message || error), true); }
    finally { busy = false; }
  }
  function init() {
    const open = document.querySelector('[data-manage-suppliers]');
    if (!open || !$('adminSuppliers')) return;
    open.addEventListener('click', () => {
      const panel = $('adminSuppliers');
      panel.hidden = !panel.hidden;
      if (!panel.hidden) { load(); panel.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    });
    $('supplierForm').addEventListener('submit', event => {
      event.preventDefault();
      const name = $('supplierName').value.trim().toUpperCase();
      if (!name) { say('Nom du fournisseur obligatoire.', true); return; }
      const current = rows.find(s => s.id === editId);
      save(editId, name, current ? current.active : true);
    });
    $('supplierCancel').addEventListener('click', () => {
      editId = null; $('supplierName').value = ''; $('supplierSave').textContent = 'Ajouter'; $('supplierCancel').hidden = true; say('');
    });
    $('supplierRows').addEventListener('click', event => {
      const edit = event.target.closest('[data-supplier-edit]'), toggle = event.target.closest('[data-supplier-toggle]');
      if (edit) {
        const s = rows.find(x => x.id === edit.dataset.supplierEdit); if (!s) return;
        editId = s.id; $('supplierName').value = s.name; $('supplierSave').textContent = 'Enregistrer'; $('supplierCancel').hidden = false; $('supplierName').focus();
      } else if (toggle) {
        const s = rows.find(x => x.id === toggle.dataset.supplierToggle); if (s) save(s.id, s.name, !s.active);
      }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
