/* Diagnostic de démarrage lisible même sur un ancien moteur WebView. ES5. */
(function () {
  function show(text) {
    var node=document.getElementById('message');
    if(node)node.textContent=text;
  }
  window.addEventListener('error',function(event){
    if(event.target&&event.target.tagName==='SCRIPT'){
      show('Un composant de l’application ne se charge pas. Ouvrez Options → Diagnostic et transmettez le message affiché.');
    }else if(event.message){
      show('Erreur de l’application : '+String(event.message).substring(0,180)+' — Ouvrez Options → Diagnostic.');
    }
  },true);
  try{
    new Function('return ({a:1})?.a ?? 0;');
    if(typeof Object.fromEntries!=='function'||typeof HTMLDialogElement==='undefined'||!HTMLDialogElement.prototype.showModal)throw new Error('Moteur WebView ancien');
  }catch(error){
    show('Le moteur Android WebView est trop ancien pour cette version. Mettez à jour Android System WebView ou Chrome depuis le Play Store, puis relancez l’application. La version du moteur est indiquée dans Options → Diagnostic.');
    console.error('Moteur WebView incompatible avec les fonctions requises par LogiTrak Mobile.');
  }
})();

/* v0.7.0.6 — la molette ne modifie plus les champs numériques */
document.addEventListener('wheel',function(e){var t=document.activeElement;if(t&&t.tagName==='INPUT'&&t.type==='number'&&t===e.target)t.blur();},{passive:true});
