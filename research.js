/* WENLAB v0.8: read-only interactive views of the supplied research outputs. */
(() => {
  "use strict";
  const $=id=>document.getElementById(id), panels=[...document.querySelectorAll(".research-panel")];
  const M={CMR:"粗結婚率 CMR",Total_FMR:"總初婚率 FMR",Male_FMR:"男性初婚率",Female_FMR:"女性初婚率",FMR_CMR_Gap:"FMR − CMR"};
  const P={"During–Pre":"疫情中 vs. 疫情前","Post–During":"疫情後 vs. 疫情中","Post–Pre":"疫情後 vs. 疫情前"};
  const G={Low:"低密度",Medium:"中密度",High:"高密度"}, C={Low:"#3b82a2",Medium:"#bd9a57",High:"#28765e"};
  const years=Array.from({length:10},(_,i)=>2016+i);
  const f=(x,n=2)=>Number.isFinite(x)?x.toFixed(n):"—";
  const sign=(x,n=2)=>Number.isFinite(x)?(x>0?"+":"")+x.toFixed(n):"—";
  const pv=x=>Number.isFinite(x)?(x<.001?"< .001":x.toFixed(3)):"—";
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
  let data,towns,selected;
  function kpi(label,value,unit,note="",cls=""){return '<div><span>'+label+'</span><strong class="'+cls+'">'+esc(value)+' <small style="display:inline;font-size:12px">'+unit+'</small></strong><small>'+note+'</small></div>'}
  function options(el,values,all=false){el.replaceChildren();if(all)el.add(new Option("全部縣市",""));values.forEach(v=>el.add(new Option(typeof v==="string"?v:v.label,typeof v==="string"?v:v.value)))}
  function subsection(name){
    panels.forEach(p=>p.hidden=p.dataset.panel!==name);
    document.querySelectorAll(".research-sub").forEach(b=>{const on=b.dataset.research===name;b.classList.toggle("active",on);b.setAttribute("aria-selected",String(on))});
  }
  const chart=(label,w,h,body)=>'<svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+esc(label)+'">'+body+'</svg>';
  const line=(x1,y1,x2,y2,color="#dce6df",width=1,dash="")=>'<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="'+color+'" stroke-width="'+width+'" '+(dash?'stroke-dasharray="'+dash+'"':"")+'/>';
  const txt=(x,y,t,anchor="middle",extra="")=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" font-size="11" fill="#60746b" '+extra+'>'+esc(t)+'</text>';
  function renderPaired(){
    const p=$("rPeriod").value, r=data.paired.find(x=>x.comparison===p);
    $("rPairedKpis").innerHTML=kpi("粗結婚率變化",sign(r.cmr),"%","368 鄉鎮平均","negative")+kpi("總初婚率變化",sign(r.fmr),"%","368 鄉鎮平均","negative")+kpi("FMR − CMR",sign(r.gap),"pp","95% CI ["+f(r.lower)+", "+f(r.upper)+"]","negative");
    $("rPairedNote").textContent=P[p]+"：FMR 相對 CMR 多下降 "+f(-r.gap)+" 個百分點。配對差異 95% CI 不包含 0，p < .001；不是疫情因果效果。";
    $("rPairedTable").innerHTML=data.paired.map(a=>'<tr class="'+(a.comparison===p?"selected":"")+'"><td>'+P[a.comparison]+'</td><td>'+sign(a.cmr)+'</td><td>'+sign(a.fmr)+'</td><td>'+sign(a.gap)+'</td><td>['+f(a.lower)+', '+f(a.upper)+']</td><td>'+f(a.t)+'</td><td>&lt; .001</td><td>'+f(a.dz)+'</td></tr>').join("");
    renderScatter();
  }
  function filtered(){return towns.filter(t=>(!$("rCounty").value||t.county===$("rCounty").value)&&(!$("rGroup").value||t.density===$("rGroup").value))}
  function choose(t,shouldScroll=false){selected=t;renderScatter();if(shouldScroll){const r=$("rTownRows").querySelector('tr[data-code="'+t.code+'"]');r?.scrollIntoView({block:"nearest",behavior:"auto"})}}
  function renderScatter(){
    const p=$("rPeriod").value,rows=filtered(),sort=$("rSort").value;
    if(!rows.some(t=>t.code===selected?.code))selected=rows[0];
    const W=620,H=455,L=58,R=20,T=22,B=53, pw=W-L-R,ph=H-T-B;
    if(!rows.length){$("rScatter").textContent="沒有符合篩選條件的鄉鎮。";$("rSelectedTown").textContent="";$("rTownRows").textContent="";$("rCount").textContent="0 個鄉鎮";$("rGoAnnual").disabled=true;return}
    $("rGoAnnual").disabled=false;
    // Both axes have identical domains, and the plot is square, so the diagonal is y=x.
    const a=rows.flatMap(t=>[t.changes[p].CMR,t.changes[p].Total_FMR]),lo=Math.min(...a,0),hi=Math.max(...a,0);
    const step=[5,10,20,25,50,100,200].find(s=>(hi-lo)/s<=7)||200, min=Math.floor(lo/step)*step,max=Math.max(min+step,Math.ceil(hi/step)*step);
    const size=Math.min(pw,ph), x0=L+(pw-size)/2, y0=T, x=v=>x0+(v-min)/(max-min)*size,y=v=>y0+size-(v-min)/(max-min)*size;
    let b='<rect x="'+x0+'" y="'+y0+'" width="'+size+'" height="'+size+'" fill="#fafcfa" stroke="#d9e4dd"/>';
    for(let tick=min;tick<=max;tick+=step){b+=line(x(tick),y0,x(tick),y0+size)+line(x0,y(tick),x0+size,y(tick))+txt(x(tick),y0+size+18,tick)+txt(x0-9,y(tick)+4,tick,"end")}
    b+=line(x(min),y(min),x(max),y(max),"#778b82",1.7,"5 4")+line(x(0),y0,x(0),y0+size,"#a1b3a9",1.1)+line(x0,y(0),x0+size,y(0),"#a1b3a9",1.1);
    b+=txt(x0+size/2,H-9,"CMR 相對變化率 (%)")+txt(x0-48,y0+size/2,"FMR 相對變化率 (%)","middle",'transform="rotate(-90 '+(x0-48)+' '+(y0+size/2)+')"');
    const plotRows=[...rows].sort((a,b)=>(a.code===selected?.code?1:0)-(b.code===selected?.code?1:0));
    b+=plotRows.map(t=>{const d=t.changes[p],on=t.code===selected?.code;return '<circle class="r-point" tabindex="'+(on?"0":"-1")+'" role="button" aria-label="'+esc(t.county+t.town)+'" data-code="'+t.code+'" cx="'+x(d.CMR)+'" cy="'+y(d.Total_FMR)+'" r="'+(on?6:3.6)+'" fill="'+C[t.density]+'" opacity="'+(on?1:.72)+'" stroke="'+(on?"#162f26":"white")+'" stroke-width="'+(on?2:0.65)+'"><title>'+esc(t.county+t.town+"｜CMR "+sign(d.CMR)+"%｜FMR "+sign(d.Total_FMR)+"%")+'</title></circle>'}).join("");
    $("rScatter").innerHTML=chart("鄉鎮 CMR 與 FMR 相對變化散點圖",W,H,b);
    $("rScatter").querySelectorAll("[data-code]").forEach(el=>{const t=towns.find(t=>t.code===el.dataset.code);el.addEventListener("click",()=>choose(t,true));el.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();choose(t,true)}})});
    const d=selected.changes[p];
    $("rSelectedTown").innerHTML="<strong>"+esc(selected.county+" "+selected.town)+"</strong> · "+G[selected.density]+"<br>CMR "+sign(d.CMR)+"% ｜ FMR "+sign(d.Total_FMR)+"% ｜ 差 "+sign(d.FMR_CMR_Gap)+" pp";
    $("rTownRows").innerHTML=[...rows].sort((a,b)=>a.changes[p][sort]-b.changes[p][sort]).map(t=>{const d=t.changes[p];return '<tr data-code="'+t.code+'" class="'+(t.code===selected.code?"selected":"")+'"><td><button class="r-town-select" data-code="'+t.code+'">'+esc(t.county+t.town)+'</button></td><td>'+sign(d.CMR)+'</td><td>'+sign(d.Total_FMR)+'</td><td>'+sign(d.FMR_CMR_Gap)+'</td></tr>'}).join("");
    $("rTownRows").querySelectorAll("button").forEach(el=>el.addEventListener("click",()=>choose(towns.find(t=>t.code===el.dataset.code),true)));
    $("rCount").textContent=rows.length+" 個鄉鎮 · 使用研究輸出中的期間相對變化率";
  }
  function populateAnnualTown(code){
    const county=$("rAnnualCounty").value,ts=towns.filter(t=>t.county===county);
    options($("rAnnualTown"),ts.map(t=>({value:t.code,label:t.town})));
    if(ts.some(t=>t.code===code))$("rAnnualTown").value=code;
  }
  function renderAnnual(){
    const t=towns.find(t=>t.code===$("rAnnualTown").value);if(!t)return;
    const m=$("rAnnualMetric").value,year=+$("rAnnualYear").value,i=year-2016,vals=t.annual[m],avgs=years.map((_,i)=>mean(towns.map(t=>t.annual[m][i])));
    $("rYearLabel").textContent=year;
    $("rAnnualKpis").innerHTML=kpi(t.town+"｜"+M[m],f(vals[i]),"‰",year+" 年")+kpi("較 2019 年相對變化",vals[3]===0?"—":sign((vals[i]/vals[3]-1)*100),"%","2019 基準") +kpi("368 鄉鎮平均",f(avgs[i]),"‰","未加權平均");
    $("rAnnualWarning").hidden=!vals.some(v=>v===0);
    $("rAnnualWarning").textContent="此鄉鎮所選指標有零值，依研究原檔保留。請核對零事件與缺值編碼後再解讀。";
    const W=730,H=340,L=60,R=24,T=24,B=42,pw=W-L-R,ph=H-T-B,h=Math.max(...vals,...avgs,1),step=[1,2,5,10,20,50].find(s=>h/s<=6)||100,top=Math.ceil(h/step)*step;
    const x=j=>L+j*pw/9,y=v=>T+ph-v/top*ph;
    let b='<rect x="'+(x(4)-pw/18)+'" y="'+T+'" width="'+(3*pw/9)+'" height="'+ph+'" fill="#f2e7d2"/>';
    for(let j=0;j<=top;j+=step){b+=line(L,y(j),W-R,y(j))+txt(L-10,y(j)+4,j,"end")}
    years.forEach((yy,j)=>b+=txt(x(j),H-15,yy));b+=txt(L-26,T+4,"‰","end")+line(x(i),T,x(i),T+ph,"#6e9785",1.2,"4 3");
    for(const [v,c] of [[avgs,"#9a7146"],[vals,"#28765e"]]){
      b+='<polyline points="'+v.map((d,j)=>x(j)+","+y(d)).join(" ")+'" fill="none" stroke="'+c+'" stroke-width="2.6" stroke-linejoin="round"/>';
      b+=v.map((d,j)=>'<circle cx="'+x(j)+'" cy="'+y(d)+'" r="'+(j===i?5:3.5)+'" fill="'+c+'" stroke="white" stroke-width="1.2"><title>'+years[j]+": "+f(d)+"‰</title></circle>").join("");
    }
    $("rAnnualPlot").innerHTML=chart(t.county+t.town+" "+M[m]+"歷年趨勢",W,H,b);
    $("rAnnualTable").innerHTML=years.map((yy,j)=>'<tr class="'+(yy===year?"selected":"")+'"><td>'+yy+'</td>'+["CMR","Total_FMR","Male_FMR","Female_FMR"].map(m=>"<td>"+f(t.annual[m][j])+"</td>").join("")+"</tr>").join("");
  }
  function renderDensity(){
    const p=$("rDensityPeriod").value,m=$("rDensityMetric").value,r=data.densityStats.find(r=>r.Comparison===p&&r.Indicator===m),unit=m==="FMR_CMR_Gap"?"pp":"%";
    const vals=[r.Low_Mean,r.Medium_Mean,r.High_Mean],W=640,H=265,L=55,R=22,T=32,B=47,ph=H-T-B,pw=W-L-R;
    const lo=Math.min(...vals,0),hi=Math.max(...vals,0),step=[.5,1,2,5,10].find(s=>(hi-lo)/s<=5)||20,min=Math.floor(lo/step)*step,max=Math.max(min+step,Math.ceil(hi/step)*step);
    const y=v=>T+(max-v)/(max-min)*ph,x=i=>L+(i+.5)*pw/3;
    let b="";
    for(let t=min;t<=max+.0001;t+=step)b+=line(L,y(t),W-R,y(t))+txt(L-8,y(t)+4,t,"end");
    b+=line(L,y(0),W-R,y(0),"#81958b",1.5);
    vals.forEach((v,i)=>{const k=["Low","Medium","High"][i],bar=Math.min(95,pw/5);b+='<rect x="'+(x(i)-bar/2)+'" y="'+Math.min(y(v),y(0))+'" width="'+bar+'" height="'+Math.abs(y(v)-y(0))+'" fill="'+C[k]+'" rx="4"/>'+txt(x(i),v>=0?y(v)-9:y(v)+15,sign(v)+" "+unit,"middle",'font-weight="700"')+txt(x(i),H-15,G[k])});
    $("rDensityPlot").innerHTML=chart(P[p]+"各密度組平均 "+M[m],W,H,b);
    $("rDensityKpis").innerHTML=kpi("高密度 − 低密度",sign(r.High_vs_Low),"pp","高低組平均之差")+kpi("校正後 p",pv(r.Adjusted_p),"","原始 p "+pv(r.p))+kpi("整體校正 p",pv(r.Omnibus_Adjusted_p),"","整體組間差異");
    $("rDensityNote").textContent=P[p]+"，"+M[m]+"：高−低差值 "+sign(r.High_vs_Low)+" pp（原始 95% CI ["+f(r.CI_Lower)+", "+f(r.CI_Upper)+"]）。高−低比較在多重校正後"+(r.Adjusted_p<.05?"仍達顯著":"未達顯著")+"；整體檢定"+(r.Omnibus_Adjusted_p<.05?"仍達顯著":"未達顯著")+"。";
    $("rDensityTable").innerHTML=data.densityStats.map(a=>'<tr class="'+(a.Comparison===p&&a.Indicator===m?"selected":"")+'"><td>'+P[a.Comparison]+'</td><td>'+M[a.Indicator]+'</td><td>'+sign(a.Low_Mean)+'</td><td>'+sign(a.Medium_Mean)+'</td><td>'+sign(a.High_Mean)+'</td><td>'+sign(a.High_vs_Low)+'</td><td>['+f(a.CI_Lower)+', '+f(a.CI_Upper)+']</td><td>'+esc(pv(a.p))+'</td><td class="'+(a.Adjusted_p<.05?"r-sig":"r-ns")+'">'+esc(pv(a.Adjusted_p))+'</td><td class="'+(a.Omnibus_Adjusted_p<.05?"r-sig":"r-ns")+'">'+esc(pv(a.Omnibus_Adjusted_p))+'</td></tr>').join("");
  }
  function renderSpatial(){
    const k=$("rSpatialFig").value,url="./data/research/"+k+".webp";
    $("rSpatialImage").src=url;$("rSpatialImage").alt=$("rSpatialFig").selectedOptions[0].textContent;$("rSpatialLink").href=url;
    const notes={lisaGap:'<div class="research-kpis">'+kpi("疫情中 vs. 前","2","個","未校正 32 個")+kpi("疫情後 vs. 中","0","個","未校正 19 個")+kpi("疫情後 vs. 前","0","個","未校正 23 個")+'</div><div class="r-callout">變化差的 LISA：Queen、99,999 次排列、BH-FDR 校正後 p &lt; .05。只在中 vs. 前保留 2 個顯著鄉鎮，不能推論完全沒有空間差異。</div>',
    lisaRate:'<div class="r-callout">使用各期間婚姻率平均值為觀測量，而非率的變化差。原圖總 FMR 顯著鄉鎮數由疫情前 21 個降至疫情中 2 個，疫情後為 8 個。這不等同於變化差的 LISA。</div>',
    lisaDistribution:'<div class="r-callout">依原圖比較各期間的 LISA 類型分布，留意顯著聚落數不同於全域 Moran’s I。</div>',
    transition:'<div class="r-callout">比較研究圖中的聚落類型跨期轉移，作為空間格局變遷的描述。</div>',
    rank:'<div class="r-callout">比較不同期間地區排名的持續性；排名相關不等同於地理鄰接聚落。</div>'};
    $("rSpatialSummary").innerHTML=notes[k];
  }
  async function initResearch(){
    try {
      const res=await fetch("./data/research/research.json");if(!res.ok)throw Error("研究資料載入失敗");
      data=await res.json();towns=data.towns;
      if(towns.length!==368||data.densityStats.length!==15)throw Error("研究資料數量不符");
      selected=towns.find(t=>t.county==="臺北市"&&t.town==="大安區")||towns[0];
      const counties=[...new Set(towns.map(t=>t.county))].sort((a,b)=>a.localeCompare(b,"zh-Hant"));
      options($("rCounty"),counties,true);options($("rAnnualCounty"),counties);
      $("rAnnualCounty").value=selected.county;populateAnnualTown(selected.code);
      document.querySelectorAll(".research-sub").forEach(b=>b.addEventListener("click",()=>subsection(b.dataset.research)));
      $("rPeriod").addEventListener("change",renderPaired);["rCounty","rGroup","rSort"].forEach(id=>$(id).addEventListener("change",renderScatter));
      $("rGoAnnual").addEventListener("click",()=>{if(!selected)return;$("rAnnualCounty").value=selected.county;populateAnnualTown(selected.code);renderAnnual();subsection("annual")});
      $("rAnnualCounty").addEventListener("change",()=>{populateAnnualTown();renderAnnual()});
      ["rAnnualTown","rAnnualMetric"].forEach(id=>$(id).addEventListener("change",renderAnnual));$("rAnnualYear").addEventListener("input",renderAnnual);
      ["rDensityPeriod","rDensityMetric"].forEach(id=>$(id).addEventListener("change",renderDensity));$("rSpatialFig").addEventListener("change",renderSpatial);
      renderPaired();renderAnnual();renderDensity();renderSpatial();
      $("researchStatus").hidden=true;
    } catch(error){console.error(error);$("researchStatus").textContent="研究資料載入失敗。請確認 data/research/ 完整，並使用 HTTP 伺服器開啟網站。"}
  }
  initResearch();
})();
