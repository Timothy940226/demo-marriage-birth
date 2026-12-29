/* v0.9 – research observations integrated into the original exploration workflow. */
const P_METRICS={
 annual_cmr:{key:"CMR",label:"年度粗結婚率 CMR",unit:"‰",kind:"annual"},
 fmr:{key:"Total_FMR",label:"總初婚率 FMR",unit:"‰",kind:"annual"},
 male_fmr:{key:"Male_FMR",label:"男性初婚率",unit:"‰",kind:"annual"},
 female_fmr:{key:"Female_FMR",label:"女性初婚率",unit:"‰",kind:"annual"},
 change_cmr:{key:"CMR",label:"粗結婚率變化率",unit:"%",kind:"change"},
 change_fmr:{key:"Total_FMR",label:"初婚率變化率",unit:"%",kind:"change"},
 change_gap:{key:"FMR_CMR_Gap",label:"FMR − CMR 變化差",unit:"pp",kind:"change"},
 density:{key:"Density_Group",label:"高密度鄉鎮比例",unit:"%",kind:"density"}
};
const P_PERIODS={"During–Pre":"疫情中 vs. 疫情前","Post–During":"疫情後 vs. 疫情中","Post–Pre":"疫情後 vs. 疫情前"};
const P_GROUPS={Low:"低密度",Medium:"中密度",High:"高密度"};
const P_YEARS=Array.from({length:10},(_,i)=>2016+i);
const P_LISA_COUNTS={"During–Pre":[32,2],"Post–During":[19,0],"Post–Pre":[23,0]};
let RESEARCH=null, researchYear=2025,researchTown=null,researchPeriod="Post–Pre",impactSelected=null;
let pCountyIndex=new Map(),pRanges=new Map(),pTownsByCode=new Map();
const isResearchMetric=m=>Object.hasOwn(P_METRICS,m);
const isAnnualMetric=m=>P_METRICS[m]?.kind==="annual";
const pTownLabel=t=>t.county+t.town;
const pTownValue=(t,m,y=researchYear,p=researchPeriod)=>P_METRICS[m].kind==="annual"?t.annual[P_METRICS[m].key][y-2016]:P_METRICS[m].kind==="change"?t.changes[p][P_METRICS[m].key]:t.density==="High"?100:0;
const pGroup=(county)=>county?pCountyIndex.get(county)||[]:RESEARCH.towns;
const pMean=(county,m,y=researchYear,p=researchPeriod)=>average(pGroup(county).map(t=>pTownValue(t,m,y,p)));
function initPopulation(data){
 RESEARCH=data; if(data.towns.length!==368||data.densityStats.length!==15||data.paired.length!==3)throw Error("研究資料筆數不符");
 data.towns.forEach(t=>{if(!pCountyIndex.has(t.county))pCountyIndex.set(t.county,[]);pCountyIndex.get(t.county).push(t);pTownsByCode.set(t.code,t)});
 for(const [m,d] of Object.entries(P_METRICS)){
  const vals=[...pCountyIndex.keys()].flatMap(c=>d.kind==="annual"?P_YEARS.map(y=>pMean(c,m,y)):d.kind==="change"?Object.keys(P_PERIODS).map(p=>pMean(c,m,2025,p)):[pMean(c,m)]);
  if(d.kind==="change"){const edge=Math.max(5,Math.ceil(Math.max(...vals.map(Math.abs))/5)*5);pRanges.set(m,[-edge,edge]);}
  else if(d.kind==="density")pRanges.set(m,[0,100]);
  else pRanges.set(m,[0,Math.ceil(Math.max(...vals)/5)*5]);
 }
}
function mapObservation(county,metric,year,period=researchPeriod){
 if(metric==="tfr")return {value:tfr(county,year),label:"總生育率 TFR",unit:"名子女／婦女",color:tfrColor(tfr(county,year))};
 if(metric==="cmr"){const value=cmrCountyYearMean(county,year);return {value,label:"縣內鄉鎮 CMR 月率平均",unit:"‰／月",color:cmrColor(value)}}
 const d=P_METRICS[metric],value=pMean(county,metric,year,period),[lo,hi]=pRanges.get(metric);
 const color=!Number.isFinite(value)?"#dbe3dc":d.kind==="change"?(value<0?colorMix([249,245,238],[165,49,44],clamp(-value/hi,0,1)):colorMix([249,245,238],[35,99,150],clamp(value/hi,0,1))):colorMix([230,240,229],[14,104,83],clamp((value-lo)/(hi-lo||1),0,1));
 return {value,label:d.label+"（縣內鄉鎮"+(d.kind==="density"?"比例":"未加權平均")+"）",unit:d.unit,color};
}
const pFmt=(v,unit)=>fmt(v,2)+" "+unit;
function pSelectTown(t,m= "fmr",y=researchYear,p=researchPeriod){
 selectedCounty=t.county;researchTown=t.code;researchYear=y;researchPeriod=p;
 $("overviewMetric").value=m;$("overviewPeriod").value=p;switchTab("overview");
}
function pLegend(metric){
 const d=P_METRICS[metric],[lo,hi]=pRanges.get(metric);
 $("legendTitle").textContent=d.kind==="density"?"高密度鄉鎮占比":"縣內鄉鎮平均";
 $("legendBar").style.background=d.kind==="change"?"linear-gradient(90deg,#a5312c,#f9f5ee,#236396)":"linear-gradient(90deg,#e6f0e5,#0e6853)";
 $("legendMin").textContent=lo;$("legendMid").textContent=(lo+hi)/2;$("legendMax").textContent=hi;$("legendUnit").textContent=d.unit;
}
function pRankList(rows,container,selected,choose,unit){
 container.replaceChildren();
 const max=Math.max(...rows.map(r=>Math.abs(r.value)),.001);
 rows.forEach((r,i)=>{
  const btn=document.createElement("button");btn.className="rank-row"+(selected===r.id?" active":"");
  const rank=document.createElement("span");rank.className="rank-no";rank.textContent=i+1;
  const name=document.createElement("span");name.className="rank-name";name.textContent=r.label;
  const tr=document.createElement("span");tr.className="bar-track";const f=document.createElement("span");f.className="bar-fill";f.style.width=Math.abs(r.value)/max*100+"%";f.style.background=r.value<0?"#b76558":"#3e8c75";tr.append(f);
  const val=document.createElement("span");val.className="rank-value";val.textContent=Number.isFinite(r.value)?fmt(r.value,1):"—";
  btn.setAttribute("aria-label",r.label+" "+pFmt(r.value,unit));btn.append(rank,name,tr,val);btn.addEventListener("click",()=>choose(r.id));container.append(btn);
 });
}
function syncOverviewSlider(y,min=2016){$("overviewYearSlider").min=String(min);$("overviewYearSlider").max="2025";$("overviewYearSlider").value=String(y);$("overviewYearDisplay").textContent=y}
function pOverview(){
 const m=$("overviewMetric").value,d=P_METRICS[m],annual=d.kind==="annual",change=d.kind==="change";
 const period=researchPeriod,year=researchYear,county=selectedCounty,ts=pGroup(county);
 if(!ts.some(t=>t.code===researchTown))researchTown=ts[0]?.code;
 const town=pTownsByCode.get(researchTown);
 $("overviewYearControl").hidden=!annual;$("overviewYearSliderControl").hidden=!annual;$("overviewPeriodControl").hidden=!change;$("overviewPlayControl").hidden=!annual;
 $("overviewCmrTownControl").hidden=true;$("cmrOverviewPanel").hidden=true;$("researchTownPanel").hidden=false;
 $("countySelect").value=county;
 if(annual){fillSelect($("overviewYear"),P_YEARS,year);syncOverviewSlider(year)}
 $("overviewPeriod").value=period;
 $("overviewMapHeading").textContent=d.label+"空間概況";
 $("overviewMapDescription").textContent=d.kind==="density"?"每個縣市內高密度組鄉鎮所占比例；此處不是縣市人口密度。":"以縣內鄉鎮"+(change?"期間相對變化率":"年度率")+"的未加權平均著色。點選縣市查看鄉鎮資料。";
 $("mapYearLabel").textContent=annual?year:change?P_PERIODS[period]:"研究分組";
 $("mainMap").setAttribute("aria-label",d.label+"縣市概況");
 pLegend(m);drawCountyMap("mainMap","mainInsets","mainRegions","mainLabels",year,county,[],chooseCounty,"mapTip",m,period);
 $("mapFooter").textContent=(d.kind==="density"?"低／中／高密度分組沿用研究輸出（原分組門檻須回查）。":"縣市地圖為鄉鎮未加權平均，不代表官方縣市率。")+ " 行政界線：原網站縣市圖資。";
 const value=pMean(county,m,year,period),national=pMean(null,m,year,period),base=annual?pMean(county,m,2019):null;
 $("kpiMetricTitle").textContent=d.kind==="density"?"縣內高密度比例":"縣內鄉鎮平均";
 $("kpiTfr").textContent=fmt(value,2);$("kpiCounty").textContent=county+" · "+d.unit;
 $("kpiChangeTitle").textContent=annual?"較 2019 年相對變化":d.kind==="density"?"高密度鄉鎮數":"所選鄉鎮變化";
 const diff=annual?(base?100*(value/base-1):null):change&&town?pTownValue(town,m,year,period):ts.filter(t=>t.density==="High").length;
 $("kpiChange").textContent=Number.isFinite(diff)?(annual?signed(diff,1)+"%":change?signed(diff,1)+" "+d.unit:diff+" 個"):"—";
 $("kpiChange").style.color=diff<0?"#ac563b":"#18725b";$("kpiChangeNote").textContent=annual?"以 2019 年為基準":change?town?.town||"":"共 "+ts.length+" 個鄉鎮";
 $("kpiThirdTitle").textContent=d.kind==="density"?"全臺高密度鄉鎮比例":"全臺鄉鎮平均";$("kpiNational").textContent=fmt(national,2);$("kpiGap").textContent=d.unit+"；368 鄉鎮等權";
 $("trendTitle").textContent=county+(annual?" · 年度趨勢":change?" · 三組期間變化":" · 密度組別分布");
 $("trendSubtitle").textContent=d.kind==="density"?"各組鄉鎮數":"縣內及全臺鄉鎮未加權平均";
 $("trendPeriod").textContent=annual?"2016–2025":change?"三組比較":"研究分類";
 $("trendLegendCounty").textContent="縣內鄉鎮平均";$("trendLegendNational").textContent="全臺鄉鎮平均";
 $("trendChartLegend").hidden=!annual;$("trendCovidLabel").textContent="疫情中 2020–2022";
 if(annual){
  const a=P_YEARS.map(y=>pMean(county,m,y)),b=P_YEARS.map(y=>pMean(null,m,y)),hi=Math.max(...a,...b)*1.15;
  drawLineChart($("trendChart"),[{name:county,color:"#1d725d",values:a,width:3},{name:"全臺鄉鎮平均",color:"#d28a4b",values:b,width:2.3,dash:"6 5"}],{years:P_YEARS,min:0,max:hi,height:245,shadeFrom:2020,shadeTo:2022,unit:d.unit});
 }else if(change){pBarChart($("trendChart"),Object.keys(P_PERIODS).map(p=>({label:P_PERIODS[p].replaceAll("疫情",""),value:pMean(county,m,year,p)})),d.unit)}
 else pBarChart($("trendChart"),Object.keys(P_GROUPS).map(g=>({label:P_GROUPS[g],value:ts.filter(t=>t.density===g).length})),"個");
 $("rankingSubtitle").textContent="依縣內鄉鎮"+(d.kind==="density"?"高密度組占比":"平均")+"由高至低排序";
 const ranked=COUNTIES.map(c=>({id:c,label:c,value:pMean(c,m,year,period)})).sort((a,b)=>b.value-a.value);
 pRankList(ranked,$("rankList"),county,chooseCounty,d.unit);
 const sel=$("researchTownSelect");sel.replaceChildren();ts.forEach(t=>{const o=document.createElement("option");o.value=t.code;o.textContent=t.town;sel.append(o)});sel.value=researchTown;
 $("researchTownHeading").textContent=county+" · "+(town?.town||"鄉鎮")+"觀測";
 $("researchTownSummary").textContent=town?(d.kind==="density"?P_GROUPS[town.density]:pFmt(pTownValue(town,m,year,period),d.unit))+" ｜ "+P_GROUPS[town.density]:"";
 if(town&&annual){
  drawSimpleLineChart($("researchTownChart"),P_YEARS,town.annual[d.key],{height:250,ariaLabel:pTownLabel(town)+d.label});
  $("researchTownNote").textContent=town.annual[d.key].some(v=>v===0)?"此序列含原始零值，須確認是否為零事件或特殊編碼。":"以年度資料呈現，與舊版月率平均不同。";
 }else if(town&&change){pBarChart($("researchTownChart"),Object.keys(P_PERIODS).map(p=>({label:P_PERIODS[p].replaceAll("疫情",""),value:pTownValue(town,m,year,p)})),d.unit);$("researchTownNote").textContent="相對變化率使用期間平均；FMR−CMR 的差值單位為 pp。"}
 else if(town){pBarChart($("researchTownChart"),Object.keys(P_GROUPS).map(g=>({label:P_GROUPS[g],value:ts.filter(t=>t.density===g).length})),"個");$("researchTownNote").textContent="密度組別為原分析分類，不推定精確門檻。"}
 const body=$("researchTownRows");body.replaceChildren();[...ts].sort((a,b)=>pTownValue(b,m,year,period)-pTownValue(a,m,year,period)).forEach(t=>{
  const tr=document.createElement("tr");if(t.code===researchTown)tr.className="picked-row";
  const td=document.createElement("td"),btn=document.createElement("button");btn.className="countylink";btn.textContent=t.town;btn.addEventListener("click",()=>{researchTown=t.code;renderOverview()});td.append(btn);tr.append(td);
  for(const text of [P_GROUPS[t.density],d.kind==="density"?P_GROUPS[t.density]:pFmt(pTownValue(t,m,year,period),d.unit)]){const cell=document.createElement("td");cell.textContent=text;tr.append(cell)}
  body.append(tr);
 });
}
function pBarChart(container,items,unit){
 const W=530,H=245,L=48,R=16,T=23,B=37,pw=W-L-R,ph=H-T-B;
 const vals=items.map(r=>r.value),lo=Math.min(0,...vals),hi=Math.max(0,...vals),pad=Math.max((hi-lo)*.12,.5),min=lo===0?0:lo-pad,max=hi===0?pad:hi+pad;
 const x=i=>L+(i+.5)*pw/items.length,y=v=>T+(max-v)/(max-min)*ph;
 const svg=svgEl("svg",{viewBox:"0 0 "+W+" "+H,role:"img","aria-label":items.map(r=>r.label+" "+pFmt(r.value,unit)).join("；")});
 for(let i=0;i<=4;i++){const v=min+(max-min)*i/4;append(svg,"line",{x1:L,x2:W-R,y1:y(v),y2:y(v),stroke:"#dce6df"});append(svg,"text",{x:L-8,y:y(v)+4,"text-anchor":"end",fill:"#60746b","font-size":10},fmt(v,1))}
 append(svg,"line",{x1:L,x2:W-R,y1:y(0),y2:y(0),stroke:"#7c9186"});
 items.forEach((r,i)=>{const w=Math.min(78,pw/items.length*.58);append(svg,"rect",{x:x(i)-w/2,y:Math.min(y(r.value),y(0)),width:w,height:Math.abs(y(r.value)-y(0)),fill:r.value<0?"#bc6b60":"#3b8c72",rx:3});append(svg,"text",{x:x(i),y:r.value>=0?y(r.value)-7:y(r.value)+14,"text-anchor":"middle",fill:"#33594a","font-size":12,"font-weight":700},fmt(r.value,2)+" "+unit);append(svg,"text",{x:x(i),y:H-12,"text-anchor":"middle",fill:"#60746b","font-size":10},r.label);});
 container.replaceChildren(svg);
}
/* Period explorer: accessible in the original pandemic page, no formal results dashboard. */
function pImpact(){
 const p=$("impactPeriod").value,c=$("impactCounty").value,g=$("impactDensity").value,r=RESEARCH.paired.find(a=>a.comparison===p);
 const rows=RESEARCH.towns.filter(t=>(!c||t.county===c)&&(!g||t.density===g));
 const all=!c&&!g,cmr=all?r.cmr:average(rows.map(t=>t.changes[p].CMR)),fmr=all?r.fmr:average(rows.map(t=>t.changes[p].Total_FMR)),gap=all?r.gap:average(rows.map(t=>t.changes[p].FMR_CMR_Gap));
 $("impactStats").replaceChildren();
 for(const [label,value,unit] of [["粗結婚率變化",cmr,"%"],["初婚率變化",fmr,"%"],["初婚率 − 粗結婚率",gap,"pp"]]){
  const box=document.createElement("div");box.className="explore-stat";const cap=document.createElement("span");cap.textContent=label;const num=document.createElement("strong");num.textContent=Number.isFinite(value)?signed(value,2)+" "+unit:"—";num.className=value<0?"neg":"pos";box.append(cap,num);$("impactStats").append(box);
 }
 $("impactInsight").textContent=rows.length?(all?"368 鄉鎮平均：":rows.length+" 鄉鎮的篩選平均：")+(gap<0?"初婚率的變化比粗結婚率低 ":"初婚率的變化比粗結婚率高 ")+fmt(Math.abs(gap),2)+" 個百分點。這是期間差異，不是疫情因果效果。":"沒有符合條件的鄉鎮。";
 $("impactInference").hidden=!all;$("impactInferenceText").textContent="全體鄉鎮配對差，縣市叢集穩健 95% CI ["+r.lower.toFixed(2)+", "+r.upper.toFixed(2)+"] pp，p < .001。篩選子集時不沿用這個檢定。";
 if(!rows.some(t=>t.code===impactSelected))impactSelected=rows[0]?.code;
 $("impactScatter").replaceChildren();$("impactRows").replaceChildren();
 if(rows.length){
  const vs=rows.flatMap(t=>[t.changes[p].CMR,t.changes[p].Total_FMR]),lo=Math.min(0,...vs),hi=Math.max(0,...vs);
  const step=[5,10,20,25,50,100,200].find(s=>(hi-lo)/s<=7)||200,min=Math.floor(lo/step)*step,max=Math.max(min+step,Math.ceil(hi/step)*step);
  const W=570,H=420,L=79,T=22,size=340,x=v=>L+(v-min)/(max-min)*size,y=v=>T+size-(v-min)/(max-min)*size;
  const svg=svgEl("svg",{viewBox:"0 0 "+W+" "+H,role:"img","aria-label":"各鄉鎮 CMR 與 FMR 相對變化率"});
  for(let v=min;v<=max;v+=step){append(svg,"line",{x1:x(v),x2:x(v),y1:T,y2:T+size,stroke:"#e0e8e2"});append(svg,"line",{x1:L,x2:L+size,y1:y(v),y2:y(v),stroke:"#e0e8e2"});append(svg,"text",{x:x(v),y:T+size+17,"text-anchor":"middle",fill:"#60746b","font-size":10},v);append(svg,"text",{x:L-8,y:y(v)+4,"text-anchor":"end",fill:"#60746b","font-size":10},v)}
  append(svg,"line",{x1:x(min),x2:x(max),y1:y(min),y2:y(max),stroke:"#879b8d","stroke-dasharray":"5 4"});append(svg,"text",{x:L+size/2,y:H-13,"text-anchor":"middle",fill:"#425b4f","font-size":12},"CMR 變化率 (%)");append(svg,"text",{x:22,y:T+size/2,"text-anchor":"middle",transform:"rotate(-90 22 "+(T+size/2)+")",fill:"#425b4f","font-size":12},"FMR 變化率 (%)");
  const color={Low:"#3b82a2",Medium:"#bd9a57",High:"#28765e"};
  const choose=t=>{impactSelected=t.code;pImpact()};
  [...rows].sort((a,b)=>(a.code===impactSelected?1:0)-(b.code===impactSelected?1:0)).forEach(t=>{
   const a=t.changes[p],on=t.code===impactSelected,dot=append(svg,"circle",{cx:x(a.CMR),cy:y(a.Total_FMR),r:on?6:3.8,fill:color[t.density],opacity:on?1:.75,stroke:on?"#173b32":"#fff","stroke-width":on?2:.6,tabindex:on?0:-1,role:"button","aria-label":pTownLabel(t)+" "+pFmt(a.CMR,"%")+" "+pFmt(a.Total_FMR,"%")});
   append(dot,"title",{},pTownLabel(t));dot.addEventListener("click",()=>choose(t));dot.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();choose(t)}})
  });$("impactScatter").append(svg);
  const t=pTownsByCode.get(impactSelected),a=t.changes[p];$("impactSelected").textContent=pTownLabel(t)+"｜CMR "+signed(a.CMR,2)+"% · FMR "+signed(a.Total_FMR,2)+"% · 差 "+signed(a.FMR_CMR_Gap,2)+" pp";
  $("impactTownOpen").disabled=false;
  const sort=$("impactSort").value;
  [...rows].sort((a,b)=>a.changes[p][sort]-b.changes[p][sort]).forEach(t=>{
   const tr=document.createElement("tr");if(t.code===impactSelected)tr.className="picked-row";const td=document.createElement("td"),btn=document.createElement("button");btn.className="countylink";btn.textContent=pTownLabel(t);btn.addEventListener("click",()=>choose(t));td.append(btn);tr.append(td);
   for(const m of ["CMR","Total_FMR","FMR_CMR_Gap"]){const cell=document.createElement("td");cell.textContent=signed(t.changes[p][m],2);tr.append(cell)}$("impactRows").append(tr);
  });
 }else{$("impactSelected").textContent="請調整篩選條件";$("impactTownOpen").disabled=true;}
 const densityMetric=$("impactDensityMetric").value,st=RESEARCH.densityStats.find(s=>s.Comparison===p&&s.Indicator===densityMetric),unit=densityMetric==="FMR_CMR_Gap"?"pp":"%";
 pBarChart($("impactDensityPlot"),[["Low","Low_Mean"],["Medium","Medium_Mean"],["High","High_Mean"]].map(([g,key])=>({label:P_GROUPS[g],value:st[key]})),unit);
 $("impactDensityNote").textContent="全體 368 鄉鎮（不受上方篩選影響）：高密度組 − 低密度組 "+signed(st.High_vs_Low,2)+" pp。校正後組間差異"+(st.Adjusted_p<.05?"顯著":"未達顯著")+"，不能直接推論密度造成差異。";
 $("impactLISACount").textContent=P_PERIODS[p]+"：未校正 "+P_LISA_COUNTS[p][0]+" 個，FDR 校正後 "+P_LISA_COUNTS[p][1]+" 個顯著鄉鎮（FMR − CMR 變化差，99,999 次排列）。";
}
function setupPopulationControls(){
 $("overviewPeriod").addEventListener("change",e=>{researchPeriod=e.target.value;renderOverview()});$("researchTownSelect").addEventListener("change",e=>{researchTown=e.target.value;renderOverview()});
 $("overviewYearSlider").addEventListener("input",e=>{const m=$("overviewMetric").value,y=+e.target.value;if(isAnnualMetric(m))researchYear=y;else if(m==="cmr")selectedCmrYear=y;else selectedYear=y;renderOverview()});
 const c=$("impactCounty");fillSelect(c,["",...COUNTIES],"");c.options[0].textContent="全部縣市";
 ["impactPeriod","impactCounty","impactDensity","impactSort","impactDensityMetric"].forEach(id=>$(id).addEventListener("change",pImpact));
 $("impactTownOpen").addEventListener("click",()=>{const t=pTownsByCode.get(impactSelected);if(t)pSelectTown(t,"change_gap",2025,$("impactPeriod").value)});
 $("impactMapView").addEventListener("change",e=>{const name=e.target.value;$("impactMapImg").src="./data/research/"+name+".webp";$("impactMapLink").href=$("impactMapImg").src;$("impactMapImg").alt=e.target.selectedOptions[0].textContent});
}
/* New game questions. All quantitative answer keys computed from real observations. */
function makeResearchMapQuestion(){
 const m=randomItem(["annual_cmr","fmr","male_fmr","female_fmr","change_cmr","change_fmr","change_gap"]),d=P_METRICS[m],year=randomItem(P_YEARS),p=randomItem(Object.keys(P_PERIODS));
 const pool=COUNTIES.map(county=>({county,label:county,value:pMean(county,m,year,p)})).sort((a,b)=>a.value-b.value),cs=[randomItem(pool.slice(0,5)),randomItem(pool.slice(5,10)),randomItem(pool.slice(10,14)),randomItem(pool.slice(-4))];
 const rank=[...cs].sort((a,b)=>b.value-a.value);
 return {type:"map",metric:m,metricLabel:d.label,unit:d.unit,year,period:p,candidates:shuffled(cs),correct:rank[0].county,low:rank.at(-1),county:rank[0].county,hint:rank.at(-1).county+" 是候選中最低值，可先排除。色階顏色越深的藍色或綠色代表較高值；紅色代表負變化。",key:"research-map-"+m+"-"+year+"-"+p+"-"+cs.map(t=>t.county).sort().join("|")};
}
function makeMarriageChangeQuestion(){
 const p=randomItem(Object.keys(P_PERIODS)),m=randomItem(["change_cmr","change_fmr","change_gap"]),d=P_METRICS[m],pool=shuffled(RESEARCH.towns),cs=[];
 for(const t of pool){const value=t.changes[p][d.key];if(!cs.some(a=>Math.abs(a.value-value)<.5))cs.push({id:t.code,county:t.county,label:pTownLabel(t),value});if(cs.length===4)break}
 const a=[...cs].sort((a,b)=>a.value-b.value),correct=a[0];
 return {type:"change",metric:m,metricLabel:d.label,unit:d.unit,period:p,county:correct.county,townCode:correct.id,candidates:cs,correct:correct.id,hint:"最低值不等於最小絕對值；"+a.at(-1).label+" 是四地中的最高值。",key:"change-"+p+"-"+m+"-"+cs.map(t=>t.id).sort().join("|")};
}
function makeDensityQuestion(){
 const st=randomItem(RESEARCH.densityStats),p=st.Comparison,m=st.Indicator,labels={CMR:"CMR 變化",Total_FMR:"FMR 變化",Male_FMR:"男性 FMR 變化",Female_FMR:"女性 FMR 變化",FMR_CMR_Gap:"FMR − CMR 變化差"},unit=m==="FMR_CMR_Gap"?"pp":"%";
 const cs=["Low","Medium","High"].map(g=>({id:g,label:P_GROUPS[g],value:st[g+"_Mean"]}));
 const rank=[...cs].sort((a,b)=>a.value-b.value);
 return {type:"density",metric:"density",metricLabel:labels[m],densityMetric:m,unit,period:p,candidates:shuffled(cs),correct:rank[0].id,hint:rank.at(-1).label+" 的平均變化值最高，可先排除。",key:"density-"+p+"-"+m};
}
function makeSpatialQuestion(){
 const p=randomItem(Object.keys(P_PERIODS)),counts=P_LISA_COUNTS[p],mode=Math.floor(Math.random()*3);
 if(mode===0){const n=counts[1];
 return {type:"spatial",metric:"spatial",metricLabel:"空間偵探",period:p,question:P_PERIODS[p]+"：哪一項解讀符合這個 LISA 結果？",description:"FMR − CMR 變化差：未校正 p < .05 時有 "+counts[0]+" 個顯著鄉鎮，BH-FDR 校正後剩 "+n+" 個。",candidates:shuffled([{id:"few",label:n?"只有少數鄉鎮仍顯著":"校正後未發現顯著聚落"},{id:"same",label:"所有鄉鎮的變化完全相同"},{id:"cause",label:"證明疫情造成全部變化"},{id:"more",label:"校正後顯著鄉鎮更多"}]),correct:"few",hint:"統計顯著性不是差異存在與否的絕對判斷，更不能直接建立因果關係。",explain:"原始 p < .05 有 "+counts[0]+" 個，BH-FDR 校正後 "+n+" 個。沒有顯著聚落不代表各地完全相同。",key:"spatial-count-"+p}}
 if(mode===1){const cs=[{id:"HH",label:"高－高（HH）"},{id:"LL",label:"低－低（LL）"},{id:"HL",label:"高－低（HL）"},{id:"LH",label:"低－高（LH）"}];return {type:"spatial",metric:"spatial",period:p,question:"若某鄉鎮的婚姻率高，周圍鄉鎮也普遍較高，屬於哪一種局部空間型態？",description:"假設已達統計顯著，先看本地數值，再看鄰地數值。",candidates:shuffled(cs),correct:"HH",hint:"第一個字母是本地，第二個字母是鄰近地區。",explain:"高－高（HH）代表高值與高值鄰地相鄰的型態。實際 LISA 還需要統計檢定，不能只看高低分類。",key:"spatial-hh"}}
 return {type:"spatial",metric:"spatial",period:p,question:"如果 Global Moran’s I 為正，這通常代表什麼？",description:"臺灣婚姻率年度研究的 Queen 和 KNN 空間權重分析皆呈正向 Moran’s I。",candidates:shuffled([{id:"same",label:"相近地區傾向相似"},{id:"equal",label:"各地的婚姻率完全相同"},{id:"cause",label:"疫情一定造成結婚率下降"},{id:"random",label:"必然完全隨機"}]),correct:"same",hint:"Moran’s I 檢視空間相依，而非因果關係。",explain:"正向 Moran’s I 代表鄰近地區的值傾向相似，不能說所有地方都相同，也不能推論疫情的因果效果。",key:"spatial-moran"};
}
function makeAnnualForecastQuestion(m){
 const d=P_METRICS[m],key=d.key,choices=RESEARCH.towns.filter(t=>t.annual[key].every(v=>Number.isFinite(v)&&v>0));
 const town=randomItem(choices),cutoff=randomItem([2019,2020,2021,2022,2023]),ys=P_YEARS.filter(y=>y<=cutoff).slice(-5);
 const history=ys.map(year=>({year,value:town.annual[key][year-2016]})),actual=[cutoff+1,cutoff+2].map(year=>({year,value:town.annual[key][year-2016]}));
 const last=history.at(-1).value,sliderMax=Math.ceil(Math.max(...RESEARCH.towns.flatMap(t=>t.annual[key]))/5)*5;
 return {type:"forecast",metric:m,metricLabel:d.label,unit:d.unit,county:town.county,townCode:town.code,label:pTownLabel(town),cutoff,history,actual,sliderMax,sliderStep:.1,hint:"最近一期為 "+fmt(last,2)+"‰。可觀察歷史起伏，但趨勢不是未來答案。",key:"annual-forecast-"+m+"-"+town.code+"-"+cutoff};
}
function researchQuestion(mode,metric){
 return mode==="map"?(isResearchMetric(metric)?makeResearchMapQuestion():makeMapQuestion()):mode==="duel"?makeDuelQuestion(metric):mode==="change"?makeMarriageChangeQuestion():mode==="density"?makeDensityQuestion():mode==="spatial"?makeSpatialQuestion():isAnnualMetric(metric)?makeAnnualForecastQuestion(metric):makeForecastQuestion(metric);
}
function pGameVisual(q){
 if(q.type==="change"){
  $("missionType").textContent="婚姻變遷";$("missionQuestion").textContent=P_PERIODS[q.period]+"，哪個鄉鎮的"+q.metricLabel+"最低？";$("missionDescription").textContent=q.metric==="change_gap"?"比較 FMR 變化率減 CMR 變化率，負值代表初婚率變化相對較低。按提示可查看數值線索。":"找出相對變化率最低的鄉鎮，負值代表下降。按提示可查看數值線索。";
 }else if(q.type==="density"){
  $("missionType").textContent="城鄉對決";$("missionQuestion").textContent=P_PERIODS[q.period]+"，哪組的"+q.metricLabel+"平均值最低？";$("missionDescription").textContent="比較研究中低、中、高三種人口密度組別的鄉鎮平均。按提示可查看比較圖表。";
 }else{
  $("missionType").textContent="空間偵探";$("missionQuestion").textContent=q.question;$("missionDescription").textContent=q.description;
  if(q.key==="spatial-hh"){const grid=document.createElement("div");grid.className="spatial-demo";for(let i=0;i<9;i++){const cell=document.createElement("span");cell.textContent=i===4?"本地：高":"高";if(i===4)cell.className="focus";grid.append(cell)}$("missionVisual").append(grid)}
 }
 if(!game.locked&&game.hint&&q.type==="change"){
  const yearsByPeriod={Pre:[2016,2017,2018,2019],During:[2020,2021,2022],Post:[2023,2024,2025]};
  const parts=q.period.split("–"),grid=document.createElement("div");grid.className="mission-reveal";
  for(const c of q.candidates){const t=pTownsByCode.get(c.id),cell=document.createElement("div"),title=document.createElement("b"),values=document.createElement("span");title.textContent=c.label;
   if(q.metric==="change_gap"){values.textContent="CMR "+signed(t.changes[q.period].CMR,2)+"% ｜ FMR "+signed(t.changes[q.period].Total_FMR,2)+"%"}
   else {const key=P_METRICS[q.metric].key,m0=average(yearsByPeriod[parts[1]].map(y=>t.annual[key][y-2016])),m1=average(yearsByPeriod[parts[0]].map(y=>t.annual[key][y-2016]));values.textContent="前一期 "+fmt(m0,4)+"‰ → 後一期 "+fmt(m1,4)+"‰"}
   cell.append(title,values);grid.append(cell)
  }$("missionVisual").append(grid);
  const clue=document.createElement("p");clue.className="forecast-slider-note";clue.textContent=q.metric==="change_gap"?"請將 FMR 變化率減去 CMR 變化率。":"變化率 =（後一期平均 − 前一期平均）÷ 前一期平均 × 100%。";$("missionVisual").append(clue);
 }else if(!game.locked&&game.hint&&q.type==="density"){pBarChart($("missionVisual"),[...q.candidates].sort((a,b)=>["Low","Medium","High"].indexOf(a.id)-["Low","Medium","High"].indexOf(b.id)).map(c=>({label:c.label,value:c.value})),q.unit)}
 if(game.locked&&q.type!=="spatial"){
  const grid=document.createElement("div");grid.className="mission-reveal";[...q.candidates].sort((a,b)=>a.value-b.value).forEach(c=>{const row=document.createElement("div");row.textContent=c.label+"："+signed(c.value,2)+" "+q.unit;if(c.id===q.correct)row.className="answer-mark";grid.append(row)});$("missionVisual").append(grid)
 }
 renderGameChoices(q);
}
function pGameExplanation(q){
 if(q.type==="spatial")return q.explain;
 const a=q.candidates.find(c=>c.id===q.correct);
 const v=q.candidates.map(c=>c.label+" "+signed(c.value,2)+" "+q.unit).join("；");
 return v+"。"+a.label+" 的值最低。"+(q.type==="density"?"這是分組平均的描述性差異，不能用來推斷人口密度造成婚姻變化。":"各鄉鎮的婚姻變遷幅度並不一致。");
}
function inspectPopulationQuestion(q){
 if(q.type==="spatial"||q.type==="density"){
  $("impactMetric").value="marriage";$("impactPeriod").value=q.period||"Post–Pre";$("impactCounty").value="";$("impactDensity").value="";
  if(q.densityMetric)$("impactDensityMetric").value=q.densityMetric;
  switchTab("impact");
  if(q.type==="spatial"){const fig=q.key==="spatial-moran"?"moran":q.key==="spatial-hh"?"lisaRate":"lisaGap";$("impactMapView").value=fig;$("impactMapImg").src="./data/research/"+fig+".webp";$("impactMapLink").href=$("impactMapImg").src;$("impactMapImg").alt="空間研究圖件"}
  const target=q.type==="spatial"?"impactSpatialCard":"impactDensityCard";$(target).scrollIntoView({behavior:"auto",block:"start"});return true;
 }
 if(q.type==="change"){
  const t=pTownsByCode.get(q.townCode);pSelectTown(t,q.metric,2025,q.period);return true;
 }
 if(isResearchMetric(q.metric)){
  if(q.townCode){pSelectTown(pTownsByCode.get(q.townCode),q.metric,q.cutoff+2);return true;}
  $("overviewMetric").value=q.metric;selectedCounty=q.correct;researchYear=q.year;researchPeriod=q.period||"Post–Pre";switchTab("overview");return true;
 }
 return false;
}
