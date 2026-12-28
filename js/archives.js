const LTArchives=(()=>{
 function today(date=new Date()){
  return new Intl.DateTimeFormat('sv-SE',{timeZone:'Africa/Algiers',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
 }
 async function read(sb,y){
  if(!Number.isInteger(y)||y<1900||y>9998)throw Error('Année invalide');
  const rows=[];
  for(;;){
   const {data,error,count}=await sb.from('production').select('*',{count:'exact'})
    .gte('date_production',y+'-01-01').lt('date_production',(y+1)+'-01-01')
    .order('date_production').order('id').range(rows.length,rows.length+499);
   if(error)throw error;
   rows.push(...data);
   if(rows.length===count)return rows;
   if(!data.length||rows.length>count)throw Error('Lecture incomplète, veuillez réessayer.');
  }
 }
 function mount(){/* v0.7.2.1 : bouton « Archives annuelles » retiré de l'interface ; read() et l'export restent disponibles. */}
 return {today,read,mount};
})();
if(typeof module!=='undefined')module.exports=LTArchives;
