/* Distribution Pointrak Android — le fichier APK reste signé et inchangé. */
(()=>{const base=new URL('../',document.currentScript.src);let dialog;let library;
function ensureAppsStyles(){if(document.getElementById('appsDownloadStyles'))return;const link=document.createElement('link');link.id='appsDownloadStyles';link.rel='stylesheet';link.href=new URL('css/apps-download.css?v=7.0.0-apps-uniformes-1',base).href;document.head.append(link);}ensureAppsStyles();

function qrLibrary(){if(window.qrcode)return Promise.resolve();if(!library)library=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=new URL('js/vendor/qrcode.js',base).href;s.onload=resolve;s.onerror=()=>{library=null;reject(Error('Le générateur QR ne se charge pas.'));};document.head.append(s);});return library;}
async function openPointrak(){
 if(!dialog){dialog=document.createElement('dialog');dialog.className='pwa-dialog panel apps-dialog';dialog.setAttribute('aria-labelledby','pointrakInstallTitle');dialog.innerHTML='<header class="app-download-heading"><span class="app-logo app-logo-pointrak" aria-hidden="true"><img alt="" src="'+new URL('assets/pointrak-logo.png',base).href+'" ></span><h2 id="pointrakInstallTitle">PoinTrak</h2></header><p class="app-download-version">Version 1.4.9</p><p data-status class="app-download-status" role="status" aria-live="polite"></p><div data-qr class="app-download-qr"></div><div class="apps-download-actions"><a data-download class="btn btn-primary">Télécharger l’APK</a><button type="button" class="btn btn-secondary">Fermer</button></div>';dialog.querySelector('button').onclick=()=>dialog.close();document.body.append(dialog);}
 const url=new URL('downloads/pointrak-1.4.9.apk',base);const download=dialog.querySelector('[data-download]');download.href=url.href;download.download='PoinTrak-v1.4.9.apk';dialog.showModal();
 if(!/^https?:$/.test(url.protocol)){dialog.querySelector('[data-status]').textContent='Le QR code sera disponible depuis la version publiée du site en HTTPS.';return;}
 try{await qrLibrary();const qr=qrcode(0,'M');qr.addData(url.href);qr.make();dialog.querySelector('[data-qr]').innerHTML=qr.createSvgTag({cellSize:6,margin:24,scalable:true});dialog.querySelector('[data-qr] svg').setAttribute('role','img');dialog.querySelector('[data-qr] svg').setAttribute('aria-label','QR code de téléchargement de Pointrak');dialog.querySelector('[data-status]').textContent='Scannez le QR code avec votre téléphone ou utilisez le bouton de téléchargement.';}
 catch(error){dialog.querySelector('[data-status]').textContent=error.message+' Le bouton de téléchargement reste disponible.';}
}
window.openPointrakDownload=openPointrak;
})();
