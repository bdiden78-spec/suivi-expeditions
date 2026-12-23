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
 function mount(sb){
  const anchor=document.getElementById('newProductionPreparation');
  if(!anchor||document.getElementById('annualExport'))return;
  const button=document.createElement('button');
  button.id='annualExport';button.type='button';button.className='btn btn-secondary text-xs';
  button.textContent='Archives annuelles';
  anchor.before(button);
  button.onclick=async()=>{
   const year=Number(prompt('Année de production à télécharger (JSON)',today().slice(0,4)));
   if(!year)return;
   button.disabled=true;
   try{
    const rows=await read(sb,year);
    if(!rows.length)return alert('Aucune production accessible pour '+year);
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify({year,exportDate:today(),production:rows},null,2)],{type:'application/json'}));
    a.download='LogiTrak-production-'+year+'.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),60000);
   }catch(e){alert(e.message)}finally{button.disabled=false}
  };
 }
 return {today,read,mount};
})();
if(typeof module!=='undefined')module.exports=LTArchives;
