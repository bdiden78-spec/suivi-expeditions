/* LogiTrak 0.7.2.1 — code-barres Code 128 (jeu B) en SVG, sans bibliothèque externe, utilisable hors ligne. */
(function(){
 const P="212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232".split(' ');
 const STOP='2331112';
 function clean(text){return String(text??'').replace(/[^\x20-\x7e]/g,'').trim();}
 function modules(text){
  const t=clean(text);if(!t)return null;
  const codes=[104];for(const ch of t)codes.push(ch.charCodeAt(0)-32);
  let sum=codes[0];for(let i=1;i<codes.length;i++)sum+=codes[i]*i;codes.push(sum%103);
  return codes.map(c=>P[c]).join('')+STOP;
 }
 /* Retourne le SVG (barres noires + zone de silence de 10 modules) ou '' si le texte est vide. */
 function svg(text,opts){
  const o=Object.assign({moduleMm:0.28,heightMm:11},opts||{});const m=modules(text);if(!m)return '';
  let x=10,out='',bar=true;for(const w of m){const n=Number(w);if(bar)out+='<rect x="'+x+'" y="0" width="'+n+'" height="1"/>';x+=n;bar=!bar;}
  const total=x+10;
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+total+' 1" preserveAspectRatio="none" shape-rendering="crispEdges" style="width:'+(total*o.moduleMm).toFixed(1)+'mm;height:'+o.heightMm+'mm" role="img" aria-label="Code-barres '+clean(text).replace(/[<>&"]/g,'')+'"><rect x="0" y="0" width="'+total+'" height="1" fill="#fff"/><g fill="#000">'+out+'</g></svg>';
 }
 const api={svg,modules,clean};
 if(typeof module!=='undefined')module.exports=api;else window.LTBarcode128=api;
})();
