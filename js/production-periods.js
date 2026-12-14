/* Anneaux de production annuelle et cumulée. Même palette et mêmes lots que la vue mensuelle. */
const productionPeriodCharts={annual:null,all:null};
function aggregateProductionPeriod(rows,scope,year,today,cards,categoryOf){
 const known=new Map(cards.map(card=>[card.id,card])),groups=new Map();let start=null,total=0;
 for(const row of rows){const date=String(row.date_production||'').slice(0,10),quantity=Number(row.quantite_produite);if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date>today||!Number.isFinite(quantity)||quantity<=0||scope==='annual'&&!date.startsWith(String(year)+'-'))continue;
 const id=categoryOf(row);if(id==='AP')continue;const card=known.get(id),label=card?.label||String(row.categorie||'Sans catégorie').trim()||'Sans catégorie',key=id||label;
 if(!groups.has(key))groups.set(key,{label,color:card?.c1||'#737b86',quantity:0});groups.get(key).quantity+=quantity;total+=quantity;if(!start||date<start)start=date;}
 return {total,start,end:scope==='annual'&&String(year)<today.slice(0,4)?String(year)+'-12-31':today,entries:[...groups.values()].sort((a,b)=>a.label.localeCompare(b.label,'fr'))};
}
function renderProductionPeriodRing(id,kind,data){
 if(productionPeriodCharts[kind]){productionPeriodCharts[kind].destroy();productionPeriodCharts[kind]=null;}
 const panel=document.getElementById(id),fmt=n=>Number(n).toLocaleString('fr-FR'),title=kind==='annual'?'Production de l’année':'Production cumulée';
 panel.innerHTML='<div class="period-ring"><canvas aria-label="'+title+' par catégorie" role="img"></canvas><div class="period-ring-total"><strong>'+fmt(data.total)+'</strong><span>unités déclarées</span></div></div><ul class="period-ring-legend">'+data.entries.map(entry=>'<li><span class="period-ring-dot" style="background:'+entry.color+'"></span><span>'+esc(entry.label)+'</span><b>'+fmt(entry.quantity)+'</b><small>'+Number((entry.quantity/data.total*100).toFixed(1)).toLocaleString('fr-FR')+' %</small></li>').join('')+'</ul>'+(!data.total?'<p class="period-empty">Aucune production enregistrée sur cette période.</p>':'');
 if(!data.total)return;
 if(typeof Chart!=='function'){panel.insertAdjacentHTML('beforeend','<p>Le diagramme ne peut pas être chargé. Les quantités restent affichées ci-dessus.</p>');return;}
 productionPeriodCharts[kind]=new Chart(panel.querySelector('canvas'),{type:'doughnut',data:{labels:data.entries.map(e=>e.label),datasets:[{data:data.entries.map(e=>e.quantity),backgroundColor:data.entries.map(e=>e.color),borderWidth:0,hoverOffset:8}]},options:{responsive:true,maintainAspectRatio:false,cutout:'72%',layout:{padding:10},animation:typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches?false:{duration:450},plugins:{legend:{display:false},tooltip:{callbacks:{label:item=>item.label+' · '+fmt(item.raw)+' ('+Number((100*Number(item.raw)/data.total).toFixed(1)).toLocaleString('fr-FR')+' %)'}}}}});
}
function renderProductionPeriodCards(rows){
 const select=document.getElementById('productionAnnualYear');if(!select)return;
 const today=logitrakToday(),current=today.slice(0,4),years=[...new Set([current,...rows.filter(r=>r.date_production&&r.date_production<=today).map(r=>String(r.date_production).slice(0,4))])].sort().reverse(),previous=select.value;
 select.replaceChildren(...years.map(year=>new Option(year,year)));select.value=years.includes(previous)?previous:current;select.onchange=()=>renderProductionPeriodCards(rows);
 const cards=allCards(),category=row=>resolveLineCategory(row,row),annual=aggregateProductionPeriod(rows,'annual',select.value,today,cards,category),all=aggregateProductionPeriod(rows,'all',null,today,cards,category);
 renderProductionPeriodRing('chartProductionAnnual','annual',annual);renderProductionPeriodRing('chartProductionAll','all',all);
 const date=s=>s?s.split('-').reverse().join('/'):'—';document.getElementById('productionAnnualNote').textContent='Du 01/01/'+select.value+' au '+date(annual.end)+' · selon la date de fabrication';document.getElementById('productionAllNote').textContent=all.start?'Depuis le premier produit enregistré le '+date(all.start)+' jusqu’au '+date(today):'Depuis la première production enregistrée.';
}
