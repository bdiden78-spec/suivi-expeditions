/* Distribution Android LogiTrak Mobile. Réutilise le favicon et le générateur QR de LogiTrak. */
(()=>{'use strict';
const base=new URL('../',document.currentScript.src);let dialog,library;
function ensureAppsStyles(){if(document.getElementById('appsDownloadStyles'))return;const link=document.createElement('link');link.id='appsDownloadStyles';link.rel='stylesheet';link.href=new URL('css/apps-download.css?v=7.0.0-apps-uniformes-1',base).href;document.head.append(link);}ensureAppsStyles();
const manifestURL=new URL('downloads/logitrak-mobile-version.json',base),fixedURL=new URL('downloads/logitrak-mobile.apk',base);
function releaseInfo(data){
 if(data?.available!==true)return {ready:false,message:'LogiTrak Mobile sera disponible après publication de son fichier APK.'};
 if(!Number.isSafeInteger(data.versionCode)||data.versionCode<1||typeof data.versionName!=='string'||!data.versionName.trim()||typeof data.packageName!=='string'||!/^\w+(?:\.\w+)+$/.test(data.packageName)||typeof data.apk!=='string'||!/^logitrak-mobile(?:-[A-Za-z0-9._-]+)?\.apk$/.test(data.apk))throw Error('Les informations de version de LogiTrak Mobile sont incomplètes.');
 return {ready:true,versionName:data.versionName,versionCode:data.versionCode,packageName:data.packageName,notes:String(data.notes||''),url:new URL('downloads/'+data.apk,base)};
}
async function apkExists(url){const response=await fetch(url,{method:'HEAD',cache:'no-store'});if(!response.ok||/text\/html|application\/json/i.test(response.headers.get('content-type')||''))throw Error('Le fichier APK de LogiTrak Mobile n’est pas encore disponible.');}
async function latest(){
 if(!/^https?:$/.test(base.protocol))return {ready:false,message:'La vérification et le QR code seront disponibles depuis le site publié en HTTPS.'};
 const response=await fetch(manifestURL,{cache:'no-store'});if(!response.ok)throw Error('Les informations de LogiTrak Mobile ne sont pas accessibles.');const info=releaseInfo(await response.json());
 if(info.ready){await apkExists(info.url);if(info.url.href!==fixedURL.href)await apkExists(fixedURL);}return info;
}
function qrLibrary(){if(window.qrcode)return Promise.resolve();if(!library)library=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=new URL('js/vendor/qrcode.js',base).href;script.onload=resolve;script.onerror=()=>{library=null;reject(Error('QR code indisponible. Utilisez le bouton de téléchargement.'));};document.head.append(script);});return library;}
function makePanel(){const panel=document.createElement('section');panel.className='logitrak-mobile-content';
 panel.innerHTML='<header class="app-download-heading"><span class="app-logo app-logo-logitrak" aria-hidden="true"><img alt=""></span><h2>LogiTrak Mobile</h2></header><p data-mobile-version class="app-download-version" hidden></p><p data-mobile-status class="app-download-status" role="status" aria-live="polite">Vérification de la disponibilité…</p><div data-mobile-qr class="app-download-qr" hidden></div><div class="apps-download-actions"><a data-mobile-download class="btn btn-primary" hidden>Télécharger l’APK</a></div>';
 panel.querySelector('img').src=new URL('assets/logitrak-mobile-icon.png',base).href;return panel;}
async function refresh(panel){
 const status=panel.querySelector('[data-mobile-status]'),download=panel.querySelector('[data-mobile-download]'),qrBox=panel.querySelector('[data-mobile-qr]'),version=panel.querySelector('[data-mobile-version]');
 download.hidden=true;download.removeAttribute('href');qrBox.hidden=true;qrBox.replaceChildren();version.hidden=true;status.textContent='Vérification de la disponibilité…';
 try{const info=await latest();if(!info.ready){status.textContent=info.message;return;}
 download.href=info.url.href;download.download='LogiTrak-Mobile-'+info.versionName.replace(/[^a-zA-Z0-9._-]/g,'_')+'.apk';download.hidden=false;version.textContent='Version '+info.versionName;version.hidden=false;status.textContent='Scannez le QR code avec votre téléphone ou utilisez le bouton de téléchargement.';
 try{await qrLibrary();const qr=qrcode(0,'M');qr.addData(fixedURL.href);qr.make();qrBox.innerHTML=qr.createSvgTag({cellSize:6,margin:24,scalable:true});const svg=qrBox.querySelector('svg');svg.setAttribute('role','img');svg.setAttribute('aria-label','Télécharger LogiTrak Mobile pour Android');qrBox.hidden=false;}catch(error){status.textContent=error.message;}
 }catch(error){status.textContent=error.message||'Téléchargement temporairement indisponible.';}
}
function open(){if(!dialog){dialog=document.createElement('dialog');dialog.className='pwa-dialog panel apps-dialog';dialog.setAttribute('aria-label','Télécharger LogiTrak Mobile');dialog.append(makePanel());const close=document.createElement('button');close.type='button';close.className='btn btn-secondary';close.textContent='Fermer';close.onclick=()=>dialog.close();dialog.querySelector('.apps-download-actions').append(close);document.body.append(dialog);}if(!dialog.open)dialog.showModal();refresh(dialog);}
function add(){
 const host=document.querySelector('[data-logitrak-mobile-panel]');if(host){const panel=makePanel();host.append(panel);refresh(panel);}
}
window.openLogiTrakMobileDownload=open;
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',add);else add();
})();
