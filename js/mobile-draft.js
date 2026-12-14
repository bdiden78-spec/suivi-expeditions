/* Reprise explicite du brouillon mobile dans le circuit habituel LogiTrak. */
document.addEventListener('DOMContentLoaded',()=>{
  if(new URLSearchParams(location.search).get('mobile-draft')!=='1')return;
  const style=document.createElement('style');style.textContent='.nav-bar{display:none!important}';document.head.appendChild(style);
  const banner=document.createElement('div');banner.style.cssText='padding:18px;background:#e0f2fe;color:#0f172a;border:2px solid #0284c7;position:relative;z-index:30';
  const text=document.createElement('p');text.textContent='Préparation LogiTrak Mobile : reprendre les articles, puis vérifier le destinataire et le colisage avant enregistrement.';
  const back=document.createElement('a');back.href='mobile.html';back.textContent='← Retour à LogiTrak Mobile';banner.append(back);
  const button=document.createElement('button');button.className='btn btn-primary';button.textContent='Reprendre la préparation mobile';banner.append(text,button);document.body.prepend(banner);
  button.onclick=async()=>{button.disabled=true;try{
    await authSync;
    if(!state.session||!state.isOperator)throw Error('Connectez-vous avec un compte opérateur, puis réessayez.');
    const draft=JSON.parse(sessionStorage.getItem('logitrak_mobile_draft')||'null');
    if(!draft||draft.userId!==state.session.user.id||Date.now()-draft.createdAt>3600000||!Array.isArray(draft.items)||(!draft.items.length&&!draft.targetId))throw Error('Préparation absente ou expirée. Retournez dans LogiTrak Mobile.');
    if(document.getElementById('shipmentEditorPage')&&!document.getElementById('shipmentEditorPage').classList.contains('hidden'))throw Error('Fermez la saisie en cours avant de reprendre la préparation mobile.');
    await loadProductionLots();
    const [freshExpeditions,freshLines,freshBoxes]=await Promise.all(['expeditions','lignes_expedition','cartons_stock'].map(t=>readLogiTrakRows(state.supabase,t)));
    state.expeditions=attachLogiTrakItems(freshExpeditions,freshLines);state.stockCartons=freshBoxes.filter(b=>!b.expedition_id);
    if(draft.targetId){const target=state.expeditions.find(e=>e.id===draft.targetId);if(!target)throw Error('Envoi introuvable.');if(!state.isAdmin&&(isValidated(target)||!Number.isFinite(new Date(target.created_at).getTime())||Date.now()-new Date(target.created_at).getTime()>=86400000))throw Error('Cet envoi est verrouillé.');}
    const unique=new Set();
    const picked=draft.items.map(item=>{if(unique.has(item.id))throw Error('Lot présent plusieurs fois.');unique.add(item.id);const lot=state.production.find(l=>l.id===item.id);if(!lot||!Number.isSafeInteger(item.qty)||item.qty<1)throw Error('Article indisponible ou quantité invalide.');

      // On recalcule sans exclure un éventuel envoi ouvert dans la page.
      const used=state.expeditions.reduce((sum,e)=>sum+(e.items||[]).filter(l=>l.production_id===lot.id).reduce((n,l)=>n+parseQty(l.quantite),0),0);
      const reserved=state.stockCartons.reduce((sum,b)=>sum+Number(b.contenu?.[lot.id]||0),0);
      if(item.qty>Math.max(0,lot.quantite_produite-used-reserved))throw Error('Stock modifié pour '+lot.reference+'. Recommencez la sélection.');
      return {lot,qty:item.qty,cartons:1,manual:false,mixte:false};});
    openExpeditionModal(draft.targetId||undefined);if(picked.length)addLotRows(picked,'');sessionStorage.removeItem('logitrak_mobile_draft');text.textContent='Préparation reprise. Les lignes existantes sont conservées. Vérifiez chaque destinataire, le transporteur et le colisage, puis utilisez Enregistrer dans LogiTrak.';button.remove();
  }catch(e){text.textContent=e.message;}finally{button.disabled=false;}};
});
