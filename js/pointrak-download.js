/* Distribution Pointrak Android — le fichier APK reste signé et inchangé. */
(()=>{const base=new URL('../',document.currentScript.src);let dialog;let library;
function ensureAppsStyles(){if(document.getElementById('appsDownloadStyles'))return;const link=document.createElement('link');link.id='appsDownloadStyles';link.rel='stylesheet';link.href=new URL('css/apps-download.css?v=5.6.0',base).href;document.head.append(link);}ensureAppsStyles();

function qrLibrary(){if(window.qrcode)return Promise.resolve();if(!library)library=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=new URL('js/vendor/qrcode.js',base).href;s.onload=resolve;s.onerror=()=>{library=null;reject(Error('Le générateur QR ne se charge pas.'));};document.head.append(s);});return library;}
async function openPointrak(){
 if(!dialog){dialog=document.createElement('dialog');dialog.className='pwa-dialog panel';dialog.setAttribute('aria-labelledby','pointrakInstallTitle');dialog.innerHTML='<header class="app-download-heading"><span class="app-logo app-logo-pointrak" aria-hidden="true"><img alt="" src="'+new URL('assets/pointrak-logo.png',base).href+'" ></span><h2 id="pointrakInstallTitle">PoinTrak</h2></header><div data-qr style="width:240px;max-width:100%;margin:16px auto;background:white;padding:12px;border-radius:12px"></div><p data-status role="status"></p><a data-download class="btn btn-primary">Télécharger sur cet appareil</a> <button type="button" class="btn btn-secondary">Fermer</button>';dialog.querySelector('button').onclick=()=>dialog.close();document.body.append(dialog);}
 const url=new URL('downloads/pointrak.apk',base);const download=dialog.querySelector('[data-download]');download.href=url.href;download.download='Pointrak.apk';dialog.showModal();
 if(!/^https?:$/.test(url.protocol)){dialog.querySelector('[data-status]').textContent='Le QR code sera disponible depuis la version publiée du site en HTTPS.';return;}
 try{await qrLibrary();const qr=qrcode(0,'M');qr.addData(url.href);qr.make();dialog.querySelector('[data-qr]').innerHTML=qr.createSvgTag({cellSize:6,margin:24,scalable:true});dialog.querySelector('[data-qr] svg').setAttribute('aria-label','QR code de téléchargement de Pointrak');dialog.querySelector('[data-status]').textContent='Après téléchargement, ouvrez le fichier APK pour installer l’application.';}
 catch(error){dialog.querySelector('[data-status]').textContent=error.message+' Le bouton de téléchargement reste disponible.';}
}
window.openPointrakDownload=openPointrak;
})();
