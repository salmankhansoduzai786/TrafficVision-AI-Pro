"use strict";
const $ = (id)=>document.getElementById(id);
const fmt = n=>Number(n).toLocaleString("en-US");
const pct = n=>(n*100).toFixed(1)+"%";
const colors=["#08b99b","#f4a623","#eb527b"];
const sprites={};
for(const name of ["car","bus","motorcycle","truck"]){const img=new Image();img.src="/static/assets/"+name+".webp";sprites[name]=img;}
const css = n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim() || getComputedStyle(document.body).getPropertyValue(n).trim();
const c = n=>getComputedStyle(document.body).getPropertyValue(n).trim();
const esc = s=>String(s).replace(/[&<>"']/g,a=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[a]));
let info,stats,routeData,signalData,simBase=Date.now(),simOffset=0,simRate=1,paused=false,page="overview";
const aerial=new Image();aerial.src="/static/assets/intersection-aerial.webp";
const hoverHours={},history=[];let savedFilters={city:"All cities",day:"All days",weather:"All weather"};
const titles={overview:"Traffic command center",prediction:"AI traffic prediction",signals:"Smart signal control",routes:"Intelligent route planner",analytics:"Traffic analytics",ml:"Model performance",method:"AI methodology"};
async function api(url, data){
 const response=await fetch(url,data?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)}:{});
 if(!response.ok){const body=await response.json().catch(()=>({}));throw Error(typeof body.detail==="string"?body.detail:"Invalid request or server error.");}
 return response.json();
}
function setStatus(message,error=false){$("status").hidden=!message;$("status").textContent=message;$("status").classList.toggle("error",error);}
function options(id,values){$(id).innerHTML=values.map(v=>'<option>'+esc(v)+'</option>').join("");}
function kpi(label,value,note,icon){return '<div class="kpi"><div class="kpi-label">'+esc(label)+'</div><div class="kpi-value">'+esc(value)+'</div><small>'+esc(note)+'</small><div class="kpi-icon">'+icon+'</div></div>';}
function bar(label,value,max,detail,color){return '<div class="bar-row"><div class="bar-meta"><span>'+esc(label)+'</span><span>'+esc(detail)+'</span></div><div class="track"><div style="width:'+Math.min(100,Math.max(0,value/Math.max(max,1)*100))+'%;'+(color?'background:'+color:'')+'"></div></div></div>';}
function setupCanvas(id){
 const canvas=$(id),w=canvas.clientWidth; if(!w)return null;
 canvas.dataset.logicalHeight ||= canvas.getAttribute("height"); const h=id==="intersection"?w:Number(canvas.dataset.logicalHeight);
 const dpr=Math.min(devicePixelRatio||1,2);const dw=Math.round(w*dpr),dh=Math.round(h*dpr);
 if(canvas.width!==dw||canvas.height!==dh){canvas.width=dw;canvas.height=dh;canvas.style.height=h+"px";}
 const ctx=canvas.getContext("2d");ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);return {ctx,w,h};
}
const metricOptions={volume:{label:"Vehicle volume",unit:" vehicles",color:"#3979ff"},speed:{label:"Average speed",unit:" km/h",color:"#00adba"},congestion:{label:"High congestion",unit:"%",color:"#e95779"},day:{label:"Average vehicle volume",unit:" vehicles",color:"#3979ff"}};
function metricFor(id){return $(id==="hourly"?"overviewMetric":"analyticsMetric").value;}
function metricSeries(metric){
 if(metric==="day")return [{name:"Weekday",values:stats.hourly_day.Weekday,color:"#3979ff"},{name:"Weekend",values:stats.hourly_day.Weekend,color:"#00bfa6"}];
 return [{name:metricOptions[metric].label,values:stats.hourly_metrics[metric],color:metricOptions[metric].color}];
}
function lineChart(id="hourly"){
 const d=setupCanvas(id);if(!d||!stats)return;
 const {ctx,w,h}=d,metric=metricFor(id),meta=metricOptions[metric],series=metricSeries(metric),pad={l:45,t:23,r:17,b:31};
 const all=series.flatMap(s=>s.values).filter(v=>v!==null),peak=Math.max(...all,metric==="congestion"?100:10),max=metric==="congestion"?100:Math.ceil(peak/(metric==="speed"?10:100))*(metric==="speed"?10:100);
 const x=i=>pad.l+i/23*(w-pad.l-pad.r),y=v=>h-pad.b-v/max*(h-pad.t-pad.b);
 ctx.font="11px system-ui";ctx.fillStyle=c("--muted");ctx.strokeStyle=c("--line");ctx.lineWidth=1;ctx.setLineDash([4,4]);
 for(let j=0;j<=4;j++){let v=max*j/4,yy=y(v);ctx.beginPath();ctx.moveTo(pad.l,yy);ctx.lineTo(w-pad.r,yy);ctx.stroke();ctx.textAlign="right";ctx.fillText(Math.round(v)+(metric==="congestion"?"%":""),pad.l-7,yy+4);}ctx.setLineDash([]);
 ctx.textAlign="center";for(let i=0;i<24;i+=4)ctx.fillText(String(i).padStart(2,"0")+":00",x(i),h-9);
 for(const [index,s] of series.entries()){
  const vals=s.values;
  if(series.length===1){
   const grad=ctx.createLinearGradient(0,pad.t,0,h-pad.b);grad.addColorStop(0,s.color+"42");grad.addColorStop(1,s.color+"02");
   for(let i=0;i<vals.length;){if(vals[i]===null){i++;continue;}let l=i;while(i+1<vals.length&&vals[i+1]!==null)i++;const r=i;ctx.beginPath();ctx.moveTo(x(l),y(0));for(let k=l;k<=r;k++)ctx.lineTo(x(k),y(vals[k]));ctx.lineTo(x(r),y(0));ctx.closePath();ctx.fillStyle=grad;ctx.fill();i++;}
  }
  ctx.beginPath();let open=false;vals.forEach((v,i)=>{if(v===null){open=false;return;}if(open)ctx.lineTo(x(i),y(v));else ctx.moveTo(x(i),y(v));open=true;});ctx.strokeStyle=s.color;ctx.lineWidth=3;ctx.lineJoin="round";ctx.stroke();
  if(series.length===2){ctx.fillStyle=s.color;ctx.textAlign="left";ctx.font="bold 11px system-ui";ctx.fillText(s.name,pad.l+index*86,12);}
 }
 const i=hoverHours[id];const tooltip=$(id+"Tooltip");
 if(i!==undefined){ctx.strokeStyle=c("--muted");ctx.setLineDash([4,5]);ctx.beginPath();ctx.moveTo(x(i),pad.t);ctx.lineTo(x(i),h-pad.b);ctx.stroke();ctx.setLineDash([]);for(const s of series){if(s.values[i]===null)continue;ctx.fillStyle=s.color;ctx.beginPath();ctx.arc(x(i),y(s.values[i]),5,0,Math.PI*2);ctx.fill();ctx.strokeStyle=c("--surface");ctx.lineWidth=2;ctx.stroke();}
  tooltip.innerHTML='<strong>'+String(i).padStart(2,"0")+':00</strong>'+series.map(s=>'<div><i style="background:'+s.color+'"></i>'+esc(s.name)+': <b>'+(s.values[i]===null?'No samples':fmt(s.values[i])+meta.unit)+'</b></div>').join("");
  tooltip.hidden=false;tooltip.style.left=Math.min(w-155,Math.max(4,x(i)+9))+"px";tooltip.style.top="12px";
 }else tooltip.hidden=true;
 if(id==="hourly"){const valid=series.flatMap(s=>s.values).filter(v=>v!==null),avg=valid.length?valid.reduce((a,b)=>a+b,0)/valid.length:0;
 $("trendSummary").innerHTML='<strong>'+(valid.length?fmt(Math.round(avg*10)/10)+meta.unit:'No data')+'</strong><span>Mean of available hourly values</span><small>Move across the chart for details</small>';}
}
for(const id of ["hourly","analyticHourly"]){$(id).addEventListener("pointermove",e=>{const rect=$(id).getBoundingClientRect();hoverHours[id]=Math.max(0,Math.min(23,Math.round((e.clientX-rect.left-45)/(rect.width-62)*23)));lineChart(id);});$(id).addEventListener("pointerleave",()=>{delete hoverHours[id];lineChart(id);});}
$("overviewMetric").onchange=()=>lineChart();$("analyticsMetric").onchange=()=>lineChart("analyticHourly");
function donut(){
 const d=setupCanvas("donut");if(!d||!stats)return;const {ctx,w,h}=d;
 const labels=["Low","Medium","High"],values=labels.map(v=>stats.distribution[v]||0),total=values.reduce((a,b)=>a+b,0),r=Math.min(w,h)*.34;
 let angle=-Math.PI/2;values.forEach((v,i)=>{const a=2*Math.PI*v/Math.max(total,1);ctx.beginPath();ctx.arc(w/2,h/2,r,angle,angle+a);ctx.strokeStyle=colors[i];ctx.lineWidth=Math.min(25,r*.35);ctx.stroke();angle+=a;});
 ctx.textAlign="center";ctx.fillStyle=c("--ink");ctx.font="bold 27px system-ui";ctx.fillText(fmt(total),w/2,h/2+2);ctx.fillStyle=c("--muted");ctx.font="11px system-ui";ctx.fillText("OBSERVATIONS",w/2,h/2+23);
 $("donutLegend").innerHTML=labels.map((v,i)=>'<div><strong>'+pct(values[i]/Math.max(total,1))+'</strong><i style="background:'+colors[i]+'"></i>'+v+'</div>').join("");
 $("congestionNote").textContent=fmt(values[2])+" high-congestion observations in the selected scenario";
}
$("donut").addEventListener("pointermove",e=>{if(!stats)return;const rect=$("donut").getBoundingClientRect(),dx=e.clientX-rect.left-rect.width/2,dy=e.clientY-rect.top-rect.height/2,r=Math.min(rect.width,rect.height)*.34,dist=Math.hypot(dx,dy),tip=$("donutTooltip");if(Math.abs(dist-r)>18){tip.hidden=true;return;}const t=(Math.atan2(dy,dx)+Math.PI/2+2*Math.PI)%(2*Math.PI)/(2*Math.PI),labels=["Low","Medium","High"];let cum=0;for(const name of labels){cum+=stats.distribution[name]/stats.records;if(t<=cum){tip.innerHTML='<strong>'+name+' congestion</strong><div>'+fmt(stats.distribution[name])+' records · '+pct(stats.distribution[name]/stats.records)+'</div>';tip.hidden=false;tip.style.left=Math.max(4,Math.min(rect.width-150,e.clientX-rect.left+10))+"px";tip.style.top="3px";break;}}});
$("donut").addEventListener("pointerleave",()=>$("donutTooltip").hidden=true);
function mapChart(id,data,algorithm="A*"){
 const d=setupCanvas(id);if(!d||!data)return;const {ctx,w,h}=d;
 const map=data.nodes,margin=Math.max(39,Math.min(52,w*.10)),sx=v=>margin+(w-2*margin)*v/9,sy=v=>h-42-(h-84)*v/5;
 ctx.fillStyle=c("--bg");ctx.fillRect(0,0,w,h);
 // Subtle city-block background for a cartographic feel.
 ctx.strokeStyle=c("--line");ctx.lineWidth=1;
 for(let x=16;x<w;x+=29){for(let y=13;y<h;y+=29){roundedRect(ctx,x,y,20,20,3,c("--surface"));}}
 const p=data.routes[algorithm].path,edgeSet=new Set(p.slice(1).map((b,i)=>[p[i],b].sort().join("|")));
 for(const e of data.edges){const a=map[e.a],b=map[e.b];ctx.beginPath();ctx.moveTo(sx(a[0]),sy(a[1]));ctx.lineTo(sx(b[0]),sy(b[1]));ctx.strokeStyle=c("--line");ctx.lineWidth=14;ctx.lineCap="round";ctx.stroke();ctx.strokeStyle=c("--surface");ctx.lineWidth=10;ctx.stroke();}
 for(const e of data.edges){const a=map[e.a],b=map[e.b],active=edgeSet.has([e.a,e.b].sort().join("|"));ctx.beginPath();ctx.moveTo(sx(a[0]),sy(a[1]));ctx.lineTo(sx(b[0]),sy(b[1]));if(active){ctx.strokeStyle="#1c69f6";ctx.lineWidth=7;ctx.shadowColor="#2c73f57f";ctx.shadowBlur=5;}else{ctx.strokeStyle=e.factor>1.35?"#eca841":"#a6bed5";ctx.lineWidth=3;ctx.shadowBlur=0;}ctx.stroke();ctx.shadowBlur=0;}
 for(const [name,pos] of Object.entries(map)){const selected=p.includes(name),xx=sx(pos[0]),yy=sy(pos[1]);ctx.beginPath();ctx.arc(xx,yy,selected?8:6,0,2*Math.PI);ctx.fillStyle=selected?"#246bfa":c("--surface");ctx.fill();ctx.strokeStyle=selected?"#ecf8ff":"#7194ba";ctx.lineWidth=2;ctx.stroke();
 ctx.font="bold 10px system-ui";ctx.textAlign="center";const tw=ctx.measureText(name).width;const lx=Math.min(w-tw/2-5,Math.max(tw/2+5,xx));roundedRect(ctx,lx-tw/2-5,yy-29,tw+10,16,5,c("--surface"),c("--line"));ctx.fillStyle=c("--ink");ctx.fillText(name,lx,yy-17);}
}
function overview(){
 if(!stats)return;
 $("kpis").innerHTML=kpi("Vehicle observations",fmt(stats.vehicle_total),"Total counted vehicles","↗")+kpi("Average speed",(stats.mean_speed===null?"N/A":stats.mean_speed+" km/h"),"Across sample observations","◴")+kpi("High congestion",pct(stats.distribution.High/stats.records),"Share of traffic samples","◉")+kpi("Peak traffic hour",String(stats.peak_hour).padStart(2,"0")+":00","Highest mean vehicle demand","⌖");
 $("heroCoverage").textContent=info.cities.length+" cities";$("heroRecords").textContent=fmt(info.records)+" dataset observations";
 $("weatherBars").innerHTML=stats.weather_summary.length?stats.weather_summary.map(row=>bar(row.weather,row.high,100,row.high+"% · "+fmt(row.records)+" samples","#ee6b86")).join(""):"<p class=muted>No known weather values.</p>";
 $("cityIntel").innerHTML=info.eda.city_summary.slice(0,4).map((row,i)=>'<button class="city-row" data-city="'+esc(row.city)+'"><span class="rank">'+String(i+1).padStart(2,"0")+'</span><div><strong>'+esc(row.city)+'</strong><small>'+fmt(row.volume)+' mean vehicles</small></div><span class="city-risk">'+row.high+'% high</span><span>→</span></button>').join("");
 $("cityIntel").querySelectorAll("button").forEach(b=>b.onclick=()=>{$("city").value=b.dataset.city;reloadCity();});
 const vehicleNames={cars:["Cars","car"],bikes:["Motorcycles","motorcycle"],buses:["Buses","bus"],trucks:["Trucks","truck"]};
 $("vehicles").innerHTML=Object.entries(stats.vehicles).map(([k,v],i)=>'<div class="fleet-tile"><img src="/static/assets/'+vehicleNames[k][1]+'.webp" alt="'+vehicleNames[k][0]+'"><div><span class="fleet-label">'+vehicleNames[k][0]+'</span><strong>'+fmt(v)+'</strong><small>'+pct(v/stats.vehicle_total)+' of volume</small><div class="track"><div style="width:'+v/stats.vehicle_total*100+'%;background:'+["#376df1","#00b4d7","#855bf0","#f2a72d"][i]+'"></div></div></div></div>').join("");
 lineChart();donut();mapChart("miniMap",routeData);
}
function analytics(){
 if(!stats)return;
 $("analyticsKpis").innerHTML=kpi("Records",fmt(stats.records),"Selected observations","▦")+kpi("Missing fields",fmt(stats.missing),"Handled in preprocessing","✧")+kpi("Duplicate rows",fmt(stats.duplicates),"Checked before training","≋")+kpi("Mean speed",(stats.mean_speed===null?"N/A":stats.mean_speed+" km/h"),"Measured within simulation","◴");
 let grid='<div></div>'+Array.from({length:24},(_,i)=>'<span class="hour">'+i+'</span>').join("");
 const max=Math.max(...stats.heatmap.flat(),1);
 for(let i=0;i<2;i++){grid+='<small>'+["Weekday","Weekend"][i]+'</small>';for(let j=0;j<24;j++){let v=stats.heatmap[i][j],n=stats.heatmap_counts[i][j];grid+=n?'<span title="'+Math.round(v)+' vehicles · '+n+' samples" style="background:rgba(56,89,237,'+(.10+.89*v/max)+')"></span>':'<span title="No observations" class="heat-empty"></span>';}}
 $("heatmap").innerHTML=grid;lineChart("analyticHourly");
 $("cityBars").innerHTML=Object.entries(info.eda.city).map(([k,v])=>bar(k,v,Math.max(...Object.values(info.eda.city)),fmt(v),k===$("city").value?"#7758f4":null)).join("");
 const rows=stats.preview||[],keys=rows.length?Object.keys(rows[0]):[];
 $("dataTable").innerHTML='<table><thead><tr>'+keys.map(k=>'<th>'+esc(k)+'</th>').join("")+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+keys.map(k=>'<td>'+esc(row[k])+'</td>').join("")+'</tr>').join("")+'</tbody></table>';
}
function modelPage(){
 if(!info)return;
 const best=info.metrics[info.best];$("modelKpis").innerHTML=kpi("Selected model",info.best==="Logistic Regression"?"Logistic":info.best,"Best 3-fold CV macro F1","◈")+kpi("Test accuracy",pct(best.accuracy),"Held-out dataset","✓")+kpi("Training rows",fmt(info.train),"80% stratified split","▦")+kpi("Test rows",fmt(info.test),"20% unseen data","◉");
 $("modelTable").innerHTML='<table><thead><tr><th>Algorithm</th><th>Accuracy</th><th>Precision</th><th>Recall</th><th>F1</th><th>CV F1</th></tr></thead><tbody>'+Object.entries(info.metrics).map(([name,m])=>'<tr><td>'+esc(name)+(name===info.best?" ★":"")+'</td>'+["accuracy","precision","recall","f1"].map(k=>'<td>'+pct(m[k])+'</td>').join("")+'<td>'+pct(info.validation[name])+'</td></tr>').join("")+'</tbody></table>';
 modelBars();
 matrix();
}
function modelBars(){if(!info)return;const key=$("compareMetric").value;$("modelBars").innerHTML=Object.entries(info.metrics).map(([name,m])=>bar(name,m[key],1,pct(m[key]))).join("");}
$("compareMetric").onchange=modelBars;
function matrix(){
 if(!info)return;const m=info.metrics[$("modelSelect").value].matrix,labels=["Low","Medium","High"],max=Math.max(...m.flat(),1);
 $("matrix").innerHTML='<div class="matrix"><small>Actual / Pred.</small>'+labels.map(v=>'<span class="matrix-label">'+v+'</span>').join("")+m.map((r,i)=>'<span class="matrix-label">'+labels[i]+'</span>'+r.map(v=>'<span style="background:rgba(56,89,237,'+(.10+.88*v/max)+');color:'+(v/max>.52?"white":"var(--ink)")+'">'+v+'</span>').join("")).join("")+'</div>';
}
const stages=[
 ["Data Gathering","Builds a reproducible 4,800-row traffic scenario dataset for 12 cities.","data_gathering.py"],
 ["Data Loading","Loads the local CSV and checks its required columns.","data_loading.py"],
 ["Data Analysis (EDA)","Calculates traffic patterns, class distribution, city totals and missing fields.","data_analysis.py"],
 ["Data Pre-Processing","Removes duplicates; defines median imputation, one-hot encoding and scaling.","data_preprocessing.py"],
 ["Data Splitting","Uses a stratified 80/20 train-test split with a fixed seed.","data_splitting.py"],
 ["Model Training","Trains Random Forest, Decision Tree and Logistic Regression; selects by training cross-validation.","model_training.py"],
 ["Model Evaluation","Measures accuracy, macro precision, recall, F1 and confusion matrices on unseen test rows.","model_evaluation.py"],
 ["Application Phase","Serves a working web dashboard with predictions, signals, routes and analytics.","app.py"]];
$("methodCards").innerHTML=stages.map(([title,desc,file],i)=>'<div class="method"><b>'+(i+1)+'</b><div><h3>'+title+'</h3><p>'+desc+'</p><code>'+file+'</code></div></div>').join("");
function showPage(name){
 page=name;if(name==="analytics")$("analyticsFilterSlot").appendChild($("dashboardFilters"));else $("overview").insertBefore($("dashboardFilters"),$("kpis"));$("city").hidden=!["overview","analytics","prediction"].includes(name);document.querySelectorAll(".page").forEach(el=>el.hidden=el.id!==name);
 document.querySelectorAll("#nav button").forEach(b=>b.classList.toggle("active",b.dataset.page===name));
 $("pageTitle").textContent=titles[name];$("crumb").textContent=document.querySelector('[data-page="'+name+'"]').textContent.trim().replace(/^\S+\s/,"");
 if(name==="prediction"&&$("city").value!=="All cities")$("predictCity").value=$("city").value;
 if(info){if(name==="overview")overview();if(name==="analytics")analytics();if(name==="ml")modelPage();if(name==="routes")renderRoutes();if(name==="signals")drawIntersection();}
 window.scrollTo({top:0,behavior:"smooth"});
}
document.querySelectorAll("[data-page]").forEach(b=>b.addEventListener("click",()=>showPage(b.dataset.page)));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>showPage(b.dataset.go)));
$("theme").addEventListener("change",()=>{document.body.dataset.theme=$("theme").value;try{localStorage.setItem("tv-theme",$("theme").value)}catch{};redraw();});
try{const t=localStorage.getItem("tv-theme");if(["light","gradient","dark"].includes(t)){$("theme").value=t;document.body.dataset.theme=t;}}catch{}
function redraw(){if(page==="overview")overview();if(page==="routes")renderRoutes();if(page==="signals")drawIntersection();if(page==="analytics")analytics();if(page==="ml")matrix();}
let reqId=0;
function filters(){return {city:$("city").value,day:$("dayFilter").value,weather:$("weatherFilter").value};}
function filterSummary(){const f=filters();$("scenarioSummary").textContent=f.city+" · "+f.day+" · "+f.weather;$("filteredDownload").href="/api/download/filtered?"+new URLSearchParams(f);}
async function reloadCity(){const id=++reqId,f=filters();try{const result=await api("/api/analytics?"+new URLSearchParams(f));if(id!==reqId)return;stats=result;savedFilters=f;filterSummary();if(page==="overview")overview();if(page==="analytics")analytics();if(page==="prediction"&&f.city!=="All cities")$("predictCity").value=f.city;setStatus("");}catch(e){if(id!==reqId)return;$("city").value=savedFilters.city;$("dayFilter").value=savedFilters.day;$("weatherFilter").value=savedFilters.weather;filterSummary();setStatus(e.message,true);}}
for(const id of ["city","dayFilter","weatherFilter"])$(id).addEventListener("change",reloadCity);
$("weatherFilter").value="All weather";$("resetFilters").onclick=()=>{$("city").value="All cities";$("dayFilter").value="All days";$("weatherFilter").value="All weather";reloadCity();};
function numericForm(form,strings=[]){return Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,strings.includes(k)?v:Number(v)]));}
function busy(form,value){form.querySelector('button[type="submit"]').disabled=value;}
$("predictForm").addEventListener("submit",async e=>{
 e.preventDefault();busy(e.target,true);$("predictionResult").className="empty";$("predictionResult").textContent="Predicting…";
 try{const inputs=numericForm(e.target,["city","weather","day"]);const r=await api("/api/predict",inputs);history.unshift({...inputs,result:r.congestion,confidence:r.confidence});history.splice(8);renderHistory();const color=colors[["Low","Medium","High"].indexOf(r.congestion)];
 $("predictionResult").className="has-result";$("predictionResult").innerHTML='<div class="result-summary"><small>Predicted congestion</small><div class="result-level" style="color:'+color+'">'+r.congestion+'</div><div class="probability">'+pct(r.confidence)+' model probability</div><p>'+esc(r.model)+' · synthetic dataset</p></div>'+Object.entries(r.probabilities).map(([k,v])=>bar(k,v,1,pct(v),colors[["Low","Medium","High"].indexOf(k)])).join("");}
 catch(err){$("predictionResult").textContent=err.message;}finally{busy(e.target,false);}
});
const presets={clear:{hour:11,day:"Weekend",weather:"Clear",cars:95,bikes:52,buses:12,trucks:18,capacity:850,speed:65,incident:0},peak:{hour:17,day:"Weekday",weather:"Clear",cars:590,bikes:240,buses:65,trucks:80,capacity:1000,speed:22,incident:0},rain:{hour:18,day:"Weekday",weather:"Rain",cars:640,bikes:190,buses:70,trucks:60,capacity:800,speed:12,incident:1}};
document.querySelectorAll("[data-preset]").forEach(b=>b.onclick=()=>{for(const [key,value] of Object.entries(presets[b.dataset.preset]))$("predictForm").elements.namedItem(key).value=value;});
function renderHistory(){$("predictionHistory").innerHTML=history.length?'<table><thead><tr><th>City</th><th>Hour</th><th>Weather</th><th>Speed</th><th>Prediction</th><th>Model probability</th></tr></thead><tbody>'+history.map(r=>'<tr><td>'+esc(r.city)+'</td><td>'+String(r.hour).padStart(2,"0")+':00</td><td>'+esc(r.weather)+'</td><td>'+r.speed+' km/h</td><td><b style="color:'+colors[["Low","Medium","High"].indexOf(r.result)]+'">'+esc(r.result)+'</b></td><td>'+pct(r.confidence)+'</td></tr>').join("")+'</tbody></table>':'<p class="muted">No predictions yet.</p>';}
$("clearHistory").onclick=()=>{history.length=0;renderHistory();};
function simulationTime(){return simOffset+(paused?0:(Date.now()-simBase)/1000*simRate);}
function freezeClock(){simOffset=simulationTime();simBase=Date.now();}
$("signalForm").addEventListener("submit",async e=>{
 e.preventDefault();busy(e.target,true);try{signalData=await api("/api/signal",numericForm(e.target));simBase=Date.now();simOffset=0;paused=false;$("pauseSignal").textContent="Pause";$("signalTiming").innerHTML='<p><strong>Priority: '+signalData.priority+'</strong> · '+signalData.cycle+'s cycle</p>'+signalData.phases.map(p=>bar(p.direction,p.green,signalData.cycle,p.green+"s green + "+p.clearance+"s clearance","#13b9a6")).join("");renderTimeline();drawIntersection();}catch(err){$("signalTiming").textContent=err.message;}finally{busy(e.target,false);}
});
function renderTimeline(){if(!signalData)return;const el=$("signalTimeline");el.hidden=false;const cols=["#2968ef","#04accc","#8959e8","#ebaa39"],total=signalData.phases.reduce((a,p)=>a+p.queue,0),green=signalData.phases.reduce((a,p)=>a+p.green,0);
 el.innerHTML='<div class="signal-mini-kpis"><div><small>Total queue</small><strong>'+fmt(total)+'</strong></div><div><small>Green time</small><strong>'+green+'s</strong></div><div><small>Clearance</small><strong>'+(signalData.cycle-green)+'s</strong></div></div><h3>Cycle phase timeline</h3><p class="muted">Allocated timing for one full '+signalData.cycle+'-second cycle</p><div class="cycle-timeline">'+signalData.phases.map((p,i)=>'<div style="flex:'+p.green+';background:'+cols[i]+'" title="'+p.direction+' · '+p.green+'s green">'+p.direction[0]+' '+p.green+'s</div><div style="flex:'+p.clearance+';background:#94a3b8" title="'+p.clearance+'s clearance"></div>').join("")+'</div><div class="timeline-scale"><span>0s</span><span>'+signalData.cycle+'s</span></div><div class="timeline-key">'+signalData.phases.map((p,i)=>'<span><i style="background:'+cols[i]+'"></i>'+p.direction+'</span>').join("")+'<span><i style="background:#94a3b8"></i>Clearance</span></div>';}
function currentPhase(){
 if(!signalData)return {direction:"",green:false,remain:0,elapsed:0};
 let elapsed=simulationTime()%signalData.cycle, remaining=elapsed;
 for(const phase of signalData.phases){if(remaining<phase.green+phase.clearance)return {direction:phase.direction,green:remaining<phase.green,remain:Math.ceil((remaining<phase.green?phase.green:phase.green+phase.clearance)-remaining),elapsed,local:remaining};remaining-=phase.green+phase.clearance;}
 return {direction:"",green:false,remain:0,elapsed};
}
function roundedRect(ctx,x,y,w,h,r,fill,stroke){
 ctx.beginPath();ctx.roundRect(x,y,w,h,r);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke();}
}
function drawVehicle(ctx,name,x,y,rotation,len){
 const img=sprites[name];if(!img||!img.complete||!img.naturalWidth)return;
 const width=len*img.naturalWidth/img.naturalHeight;ctx.save();ctx.translate(x,y);ctx.rotate(rotation);ctx.shadowColor="#0009";ctx.shadowBlur=4;ctx.shadowOffsetY=2;
 ctx.drawImage(img,-width/2,-len/2,width,len);ctx.restore();
}
function drawIntersection(){
 const d=setupCanvas("intersection");if(!d)return;const {ctx,w,h}=d,phase=currentPhase(),sz=Math.min(w,h),sx=v=>w*v,sy=v=>h*v;
 ctx.fillStyle="#243444";ctx.fillRect(0,0,w,h);
 if(aerial.complete&&aerial.naturalWidth)ctx.drawImage(aerial,0,0,w,h);else{ctx.fillStyle="#fff";ctx.font="13px system-ui";ctx.fillText("Loading aerial scene…",15,30);return;}
 // Left-hand driving lanes; positions calibrated to the original orthographic image.
 const dirs=[
 {name:"North",x:.535,y:.215,dx:0,dy:1,rot:Math.PI,kind:"car"},
 {name:"East",x:.785,y:.535,dx:-1,dy:0,rot:-Math.PI/2,kind:"truck"},
 {name:"South",x:.465,y:.785,dx:0,dy:-1,rot:0,kind:"bus"},
 {name:"West",x:.215,y:.465,dx:1,dy:0,rot:Math.PI/2,kind:"car"}];
 const size=sz*.060,order=["car","motorcycle","car","bus","truck"];
 for(const dir of dirs){
   const pd=signalData?.phases.find(v=>v.direction===dir.name);
   const queue=pd?Math.min(6,Math.max(0,Math.ceil(pd.queue/15))):2;
   const moving=phase.direction===dir.name&&phase.green&&queue>0;
   for(let i=moving?1:0;i<queue;i++){
      const kind=i===0?dir.kind:order[i%order.length],len=kind==="bus"||kind==="truck"?size*1.55:kind==="motorcycle"?size*.68:size;
      const lane=i%2,along=Math.floor(i/2)*.092;
      const side=lane?0.07:0;
      const x=dir.x-dir.dx*along+dir.dy*side, y=dir.y-dir.dy*along-dir.dx*side;
      drawVehicle(ctx,kind,sx(x),sy(y),dir.rot,len);
   }
   if(moving){const t=(phase.local%5)/5,travel=t*.91;const len=dir.kind==="bus"||dir.kind==="truck"?size*1.55:size;drawVehicle(ctx,dir.kind,sx(dir.x+dir.dx*travel),sy(dir.y+dir.dy*travel),dir.rot,len);}
 }
 const loc={North:[.676,.255],East:[.745,.686],South:[.326,.745],West:[.255,.316]};
 for(const [name,pos] of Object.entries(loc)){
 const x=sx(pos[0]),y=sy(pos[1]),scale=Math.max(.8,sz/500),active=name===phase.direction?(phase.green?2:1):0;
 roundedRect(ctx,x-10*scale,y-21*scale,20*scale,42*scale,5,"#152537","#eaf2fa");
 ["#ff405f","#ffbb2f","#19eeaf"].forEach((color,i)=>{ctx.save();if(i===active){ctx.shadowBlur=12;ctx.shadowColor=color;}ctx.beginPath();ctx.arc(x,y+(-13+i*13)*scale,5*scale,0,2*Math.PI);ctx.fillStyle=i===active?color:"#455164";ctx.fill();ctx.restore();});}
 ctx.font="bold 11px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";
 for(const [name,x,y] of [["N",.5,.025],["E",.975,.5],["S",.5,.975],["W",.025,.5]]){roundedRect(ctx,sx(x)-10,sy(y)-10,20,20,5,"#102643e3");ctx.fillStyle="#fff";ctx.fillText(name,sx(x),sy(y));}
 $("signalState").textContent=signalData?phase.direction+" · "+(phase.green?"Green phase":"Clearance")+" · "+phase.remain+"s remaining":"Calculate a signal cycle to begin.";
 if(signalData){const indicator=$("phaseIndicator"),color=phase.green?"#10c99b":"#efaa2a",key=phase.direction+phase.green+phase.remain+signalData.priority;if(indicator.dataset.phase!==key){indicator.dataset.phase=key;indicator.innerHTML='<span class="phase-dot" style="background:'+color+';box-shadow:0 0 0 5px '+color+'25"></span><div><strong>'+phase.direction+' · '+(phase.green?'Green signal':'Clearance phase')+'</strong><small>'+signalData.priority+' has highest queue priority</small></div><b style="color:'+color+'">'+phase.remain+'s</b>';}}
}
$("pauseSignal").onclick=()=>{if(!signalData)return;freezeClock();paused=!paused;simBase=Date.now();$("pauseSignal").textContent=paused?"Resume":"Pause";drawIntersection();};
$("simRate").onchange=()=>{freezeClock();simRate=Number($("simRate").value);};
$("resetSignal").onclick=()=>{if(!signalData)return;simOffset=0;simBase=Date.now();paused=false;$("pauseSignal").textContent="Pause";drawIntersection();};
setInterval(()=>{if(page==="signals"&&!paused)drawIntersection();},50);
function renderRoutes(){
 if(!routeData)return;mapChart("routeMap",routeData,$("routeAlgo").value);
 $("routeResults").className="";
 $("routeResults").innerHTML=Object.entries(routeData.routes).map(([name,r])=>'<div class="route-result '+(name===$("routeAlgo").value?"selected":"")+'"><strong>'+name+'</strong><p>Cost '+r.cost+' · Distance '+r.distance+' · '+r.hops+' hops</p><small>'+r.path.map(esc).join(" → ")+'</small></div>').join("")+'<p class="muted">BFS minimizes hops; DFS explores depth-first; A* minimizes congestion-adjusted cost.</p>';
 $("routeCosts").innerHTML='<h3>Route cost comparison</h3><p class="muted">Congestion-adjusted cost in illustrative units · lower is better</p>'+Object.entries(routeData.routes).map(([name,r])=>bar(name,r.cost,Math.max(...Object.values(routeData.routes).map(v=>v.cost)),r.cost.toFixed(2),name===$("routeAlgo").value?"#246bfa":"#6fbbd3")).join("");
}
$("routeForm").addEventListener("submit",async e=>{e.preventDefault();busy(e.target,true);try{routeData=await api("/api/routes?"+new URLSearchParams(new FormData(e.target)));renderRoutes();}catch(err){$("routeResults").textContent=err.message;}finally{busy(e.target,false);}});
$("routeAlgo").onchange=renderRoutes;$("trafficSlider").oninput=()=>$("trafficValue").textContent=$("trafficSlider").value+"×";$("modelSelect").onchange=matrix;
window.addEventListener("resize",()=>requestAnimationFrame(redraw));
async function init(){
 try{info=await api("/api/info");options("city",["All cities",...info.cities]);options("predictCity",info.cities);options("start",info.nodes);options("end",info.nodes);$("end").value="Airport";options("modelSelect",Object.keys(info.metrics));$("modelSelect").value=info.best;
 [stats,routeData]=await Promise.all([api("/api/analytics"),api("/api/routes")]);filterSummary();setStatus("");redraw();if(page==="analytics")analytics();if(page==="ml")modelPage();
 }catch(e){setStatus("Could not load the backend: "+e.message+". Restart python app.py and refresh.",true);}
}
init();
