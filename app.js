"use strict";

const $ = (id) => document.getElementById(id);
const SVG_NS = "http://www.w3.org/2000/svg";
const LETTERS = ["A", "B", "C", "D"];
const COLORS = ["#1d725d", "#d28a4b", "#6485a3", "#9a78a8"];
const COUNTY_LABELS = [
  ["新北",121.68,24.92],["桃園",121.21,24.95],["新竹",121.08,24.69],
  ["苗栗",120.94,24.42],["臺中",121.01,24.18],["彰化",120.45,23.99],
  ["南投",120.96,23.77],["雲林",120.37,23.72],["嘉義",120.69,23.44],
  ["臺南",120.30,23.15],["高雄",120.61,22.99],["屏東",120.73,22.35],
  ["宜蘭",121.62,24.55],["花蓮",121.42,23.68],["臺東",121.01,22.83]
];
const INSETS = [[12,203,145,105,"連江分圖"],[12,310,145,110,"澎湖分圖"],[12,422,145,95,"金門分圖"]];
const COUNTY_COORDS = {
  "臺北市":[121.56,25.06],"新北市":[121.64,24.95],"基隆市":[121.74,25.14],"桃園市":[121.23,24.96],
  "新竹市":[120.96,24.80],"新竹縣":[121.09,24.66],"苗栗縣":[120.91,24.40],"臺中市":[120.91,24.19],
  "彰化縣":[120.43,23.99],"南投縣":[120.95,23.77],"雲林縣":[120.40,23.71],"嘉義市":[120.45,23.48],
  "嘉義縣":[120.66,23.44],"臺南市":[120.30,23.16],"高雄市":[120.62,23.02],"屏東縣":[120.74,22.39],
  "宜蘭縣":[121.63,24.58],"花蓮縣":[121.39,23.67],"臺東縣":[121.02,22.80]
};
const INSET_COORDS = {"連江縣":[61,245],"澎湖縣":[104,355],"金門縣":[64,450]};
const LEVELS = [
  {min:0,name:"新手調查員"},{min:300,name:"地方觀察員"},{min:800,name:"空間分析師"},
  {min:1600,name:"資深地理學家"},{min:3000,name:"人口地理探險家"}
];
const STORAGE_KEY = "wenlab-realdata-passport-v05";

let DATA = null;
let CMR_DATA = null;
let CMR_TOWNSHIPS = [];
let CMR_MONTHS = [];
let CMR_YEARS = [];
let CMR_BY_CODE = new Map();
let selectedCmrCounty = "臺北市";
let selectedCmrTownCode = null;
let selectedCmrYear = 2025;
let selectedOverviewCmrTownCode = null;
let compareCmrCounty = "臺北市";
let compareTownCodes = new Set();
let MAP_FEATURES = [];
let COUNTIES = [];
let YEARS = [];
let RECORDS = new Map();
let NATIONAL = new Map();
let selectedTab = "adventure";
let selectedCounty = "臺北市";
let selectedYear = 2025;
let compareCounties = new Set(["臺北市","新竹市","雲林縣","臺東縣"]);
let playTimer = null;
let passport = {xp:0,unlocked:[]};
let toastTimer = null;

const game = {
  mode:"mixed", round:0, totalRounds:5, score:0, streak:0, bestStreak:0,
  history:[], q:null, hint:false, locked:false, choice:null, earned:0, guess1:null, guess2:null, used:new Set()
};

const fmt = (v, digits=3) => Number.isFinite(v) ? v.toFixed(digits) : "—";
const signed = (v, digits=3) => Number.isFinite(v) ? `${v>0?"+":""}${v.toFixed(digits)}` : "—";
const clamp = (v,lo,hi) => Math.max(lo,Math.min(hi,v));
const randomItem = (items) => items[Math.floor(Math.random()*items.length)];
const shuffled = (items) => {
  const out=[...items];
  for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}
  return out;
};
const record = (county,year) => RECORDS.get(`${county}|${year}`) || null;
const tfr = (county,year) => record(county,year)?.tfr ?? null;
const nationalTfr = (year) => NATIONAL.get(year)?.tfr ?? null;
const cmrTown = (code) => CMR_BY_CODE.get(String(code)) || null;
const cmrMonthValue = (code, month) => {
  const town = cmrTown(code);
  const index = CMR_MONTHS.indexOf(month);
  return town && index >= 0 ? town.values[index] : null;
};
const cmrYearValues = (code, year) => {
  const town = cmrTown(code);
  if (!town) return [];
  const start = CMR_MONTHS.indexOf(`${year}-01`);
  return start < 0 ? [] : town.values.slice(start, start + 12);
};
const cmrYearMean = (code, year) => average(cmrYearValues(code, year));
const cmrCountyYearMean = (county, year) => average(
  CMR_TOWNSHIPS.filter(town => town.county === county).map(town => cmrYearMean(town.code, year))
);
const cmrTaiwanYearMean = (year) => average(CMR_TOWNSHIPS.map(town => cmrYearMean(town.code, year)));
const average = (values) => {
  const valid=values.filter(Number.isFinite);
  return valid.length ? valid.reduce((s,v)=>s+v,0)/valid.length : null;
};

function svgEl(tag, attrs={}, text) {
  const node=document.createElementNS(SVG_NS,tag);
  for(const [key,value] of Object.entries(attrs)) node.setAttribute(key,String(value));
  if(text!==undefined) node.textContent=text;
  return node;
}
function append(parent,tag,attrs={},text){const node=svgEl(tag,attrs,text);parent.append(node);return node;}
function colorMix(a,b,t){return "#"+a.map((v,i)=>Math.round(v+(b[i]-v)*t).toString(16).padStart(2,"0")).join("");}
function tfrColor(value){
  if(!Number.isFinite(value)) return "#dbe3dc";
  const t=clamp((value-.4)/(1.9-.4),0,1);
  return colorMix([230,240,229],[14,104,83],t);
}
function cmrColor(value){
  if(!Number.isFinite(value)) return "#dbe3dc";
  // Fixed range across all years so the CMR choropleth remains temporally comparable.
  const t=clamp((value-.25)/(.60-.25),0,1);
  return colorMix([230,240,229],[14,104,83],t);
}
function showToast(message){
  clearTimeout(toastTimer);
  $("gameToast").textContent=message;
  $("gameToast").hidden=false;
  toastTimer=setTimeout(()=>{$("gameToast").hidden=true;},2400);
}

async function init(){
  try{
    const [dataResponse,mapResponse,cmrResponse,researchResponse]=await Promise.all([
      fetch("./data/tfr.json"),fetch("./map.json"),fetch("./data/cmr_monthly_township.json"),fetch("./data/research/research.json")
    ]);
    if(!dataResponse.ok) throw new Error("找不到 data/tfr.json");
    if(!mapResponse.ok) throw new Error("找不到 map.json");
    if(!cmrResponse.ok) throw new Error("找不到 data/cmr_monthly_township.json");
    DATA=await dataResponse.json();
    MAP_FEATURES=await mapResponse.json();
    CMR_DATA=await cmrResponse.json();
    if(!researchResponse.ok)throw Error("找不到研究資料");
    initPopulation(await researchResponse.json());
    COUNTIES=DATA.meta.counties;
    YEARS=DATA.meta.years;
    CMR_TOWNSHIPS=CMR_DATA.townships;
    CMR_MONTHS=CMR_DATA.meta.months;
    CMR_YEARS=CMR_DATA.meta.years;
    CMR_TOWNSHIPS.forEach(town=>CMR_BY_CODE.set(String(town.code),town));
    DATA.countyData.forEach(row=>RECORDS.set(`${row.county}|${row.year}`,row));
    DATA.national.forEach(row=>NATIONAL.set(row.year,row));
    if(DATA.countyData.length!==242 || COUNTIES.length!==22) throw new Error("TFR 資料筆數或縣市數與預期不符");
    if(CMR_TOWNSHIPS.length!==368 || CMR_MONTHS.length!==120 || CMR_DATA.meta.observationCount!==44160) throw new Error("CMR 資料筆數或月份與預期不符");
    setupControls();
    setupPopulationControls();
    setupNavigation();
    setupDownloads();
    renderDataTab();
    renderOverview();
    renderCompare();
    renderImpact();
    drawCountyMap("mainMap","mainInsets","mainRegions","mainLabels",selectedYear,selectedCounty,[],chooseCounty,"mapTip");
    passport=loadPassport();
    renderPassport();
    startGame("mixed");
    $("dataStatus").textContent="真實資料 · TFR / CMR / FMR";
  }catch(error){
    console.error(error);
    $("dataStatus").textContent="資料載入失敗";
    $("dataStatus").style.background="#fff0ed";
    $("dataStatus").style.color="#a34030";
    const note=document.createElement("div");
    note.className="notice";
    note.textContent=`網站資料載入失敗：${error.message}。請使用本機伺服器或 GitHub Pages 開啟，不要直接以 file:// 開啟。`;
    document.querySelector(".workspace").prepend(note);
  }
}

function setupControls(){
  fillSelect($("overviewYear"),YEARS,selectedYear);
  fillSelect($("countySelect"),COUNTIES,selectedCounty);
  fillSelect($("compareYear"),YEARS,selectedYear);
  fillSelect($("compareCmrCounty"),COUNTIES,compareCmrCounty);
  const initialOverviewTown=CMR_TOWNSHIPS.find(t=>t.county===selectedCounty);
  selectedOverviewCmrTownCode=initialOverviewTown?.code??CMR_TOWNSHIPS[0]?.code??null;
  const initialCompareTowns=CMR_TOWNSHIPS.filter(t=>t.county===compareCmrCounty).slice(0,4);
  compareTownCodes=new Set(initialCompareTowns.map(t=>String(t.code)));
  fillSelect($("overviewCmrTownSelect"),CMR_TOWNSHIPS.filter(t=>t.county===selectedCounty).map(t=>t.code),selectedOverviewCmrTownCode);
  Array.from($("overviewCmrTownSelect").options).forEach(option=>{
    const town=cmrTown(option.value);if(town)option.textContent=town.town;
  });

  $("overviewMetric").addEventListener("change",()=>{
    stopYearPlayback();
    if(isResearchMetric($("overviewMetric").value)){renderOverview();return;}
    if($("overviewMetric").value==="cmr"){
      selectedCmrCounty=selectedCounty;
      selectedCmrYear=CMR_YEARS.includes(selectedCmrYear)?selectedCmrYear:CMR_YEARS.at(-1);
      fillSelect($("overviewYear"),CMR_YEARS,selectedCmrYear);
      updateOverviewCmrTownOptions();
    }else{
      fillSelect($("overviewYear"),YEARS,selectedYear);
    }
    renderOverview();
  });
  $("overviewYear").addEventListener("change",e=>{
    if(isAnnualMetric($("overviewMetric").value))researchYear=Number(e.target.value);
    else if($("overviewMetric").value==="cmr")selectedCmrYear=Number(e.target.value);
    else selectedYear=Number(e.target.value);
    renderOverview();
  });
  $("countySelect").addEventListener("change",e=>{
    selectedCounty=e.target.value;
    if($("overviewMetric").value==="cmr"){
      selectedCmrCounty=selectedCounty;
      updateOverviewCmrTownOptions();
    }
    renderOverview();
  });
  $("overviewCmrTownSelect").addEventListener("change",e=>{
    selectedOverviewCmrTownCode=e.target.value;
    renderOverview();
  });
  $("playYears").addEventListener("click",toggleYearPlayback);

  $("compareMetric").addEventListener("change",configureCompareMode);
  $("compareCmrCounty").addEventListener("change",e=>{
    compareCmrCounty=e.target.value;
    compareTownCodes=new Set(CMR_TOWNSHIPS.filter(t=>t.county===compareCmrCounty).slice(0,4).map(t=>String(t.code)));
    renderCompare();
  });
  $("compareYear").addEventListener("change",renderCompareTable);
  $("countyChecks").addEventListener("change",onCompareCheckChange);
  $("townChecks").addEventListener("change",onCompareCheckChange);
  $("impactMetric").addEventListener("change",renderImpact);

  configureCompareMode();
}
function updateOverviewCmrTownOptions(){
  const select=$("overviewCmrTownSelect");
  if(!select)return;
  const towns=CMR_TOWNSHIPS.filter(t=>t.county===selectedCounty);
  if(!towns.some(t=>String(t.code)===String(selectedOverviewCmrTownCode))){
    selectedOverviewCmrTownCode=towns[0]?.code??null;
  }
  select.replaceChildren();
  towns.forEach(town=>{
    const option=document.createElement("option");
    option.value=town.code;option.textContent=town.town;select.append(option);
  });
  select.value=String(selectedOverviewCmrTownCode??"");
}
function configureCompareMode(){
  const metric=$("compareMetric").value;
  const annual=isAnnualMetric(metric),isCmr=metric==="cmr"||annual;
  $("countyChecks").hidden=isCmr;
  $("townChecks").hidden=!isCmr;
  $("compareCmrCountyControl").hidden=!isCmr;
  $("compareHeading").textContent=annual?"鄉鎮"+P_METRICS[metric].label+"時間軌跡比較":isCmr?"鄉鎮粗結婚率時間軌跡比較":"縣市總生育率時間軌跡比較";
  $("compareDescription").textContent=annual?"選擇同一縣市最多四個鄉鎮，觀察年度婚姻率。零值保留原研究資料，須核對其統計口徑。":isCmr
    ?"選擇同一縣市最多四個鄉鎮，比較年度平均月粗結婚率（由12個月月率算術平均）。"
    :"選擇最多四個縣市，觀察總生育率的年度變化。";
  fillSelect($("compareYear"),isCmr?CMR_YEARS:YEARS,isCmr?selectedCmrYear:selectedYear);
  renderCompare();
}
function fillSelect(select,values,selected){
  select.replaceChildren();
  values.forEach(value=>{const option=document.createElement("option");option.value=value;option.textContent=value;select.append(option);});
  select.value=String(selected);
}
function setupNavigation(){
  document.querySelectorAll(".nav[data-tab]").forEach(button=>button.addEventListener("click",()=>switchTab(button.dataset.tab)));
  $("brandHome").addEventListener("click",e=>{e.preventDefault();switchTab("adventure");});
  $("gotoResearch").addEventListener("click",()=>switchTab("overview"));
  $("openData").addEventListener("click",()=>switchTab("data"));
  $("moreCompare")?.addEventListener("click",()=>switchTab("compare"));
}
function switchTab(tab){
  stopYearPlayback();
  selectedTab=tab;
  document.querySelectorAll(".tab").forEach(section=>section.hidden=section.id!==tab);
  document.querySelectorAll(".nav[data-tab]").forEach(button=>{
    button.classList.toggle("active",button.dataset.tab===tab);
    if(button.dataset.tab===tab) $("crumb").textContent=button.textContent.trim();
  });
  if(tab==="overview") renderOverview();
  if(tab==="compare") renderCompare();
  if(tab==="impact") renderImpact();
  if(tab==="data") renderDataTab();
  window.scrollTo({top:0,behavior:"auto"});
}
function toggleYearPlayback(){
  if(playTimer){stopYearPlayback();return;}
  $("playYears").textContent="Ⅱ 暫停播放";
  playTimer=setInterval(()=>{
    const metric=$("overviewMetric").value,isCmr=metric==="cmr",isAnnual=isAnnualMetric(metric);
    const years=isAnnual?P_YEARS:isCmr?CMR_YEARS:YEARS;
    const current=isAnnual?researchYear:isCmr?selectedCmrYear:selectedYear;
    const index=years.indexOf(current);
    const next=years[(index+1)%years.length];
    if(isAnnual)researchYear=next;else if(isCmr)selectedCmrYear=next;else selectedYear=next;
    $("overviewYear").value=String(next);
    renderOverview();
  },1100);
}
function stopYearPlayback(){
  if(playTimer){clearInterval(playTimer);playTimer=null;}
  const button=$("playYears");
  if(button) button.textContent="▶ 播放年度變化";
}

function drawCountyMap(svgId,insetId,regionId,labelId,year,selected,candidates=[],onSelect=null,tooltipId=null,metric="tfr",period=researchPeriod){
  const svg=$(svgId),insets=$(insetId),regions=$(regionId),labels=$(labelId);
  if(!svg||!regions||!insets||!labels) return;
  insets.replaceChildren();regions.replaceChildren();labels.replaceChildren();
  INSETS.forEach(([x,y,w,h,label])=>{
    append(insets,"rect",{x,y,width:w,height:h,rx:7,class:"insetbox"});
    append(insets,"text",{x:x+6,y:y+h-8,class:"insettext"},label);
  });
  const candidateSet=new Set(candidates);
  const isCmr=metric==="cmr";
  MAP_FEATURES.forEach(feature=>{
    const obs=mapObservation(feature.name,metric,year,period);
    const {value,label,color,unit}=obs;
    const path=append(regions,"path",{d:feature.path,class:"region"+(feature.name===selected?" selected":"")+(candidateSet.has(feature.name)?" candidate":""),tabindex:0,role:"button","aria-label":`${feature.name}，${P_METRICS[metric]?.kind==="change"?P_PERIODS[period]:P_METRICS[metric]?.kind==="density"?"研究分組":year+" 年"} ${label} ${fmt(value)} ${unit}`,"data-county":feature.name,fill:color});
    path.style.fill=color;
    if(onSelect){
      path.addEventListener("click",()=>onSelect(feature.name));
      path.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();onSelect(feature.name);}});
    }
    if(tooltipId){
      const tip=$(tooltipId);
      path.addEventListener("pointermove",event=>{
        if(!tip)return;
        const row=metric==="tfr"?record(feature.name,year):null;
        tip.textContent=`${feature.name}｜${isResearchMetric(metric)&&P_METRICS[metric].kind==="change"?P_PERIODS[period]:isResearchMetric(metric)&&P_METRICS[metric].kind==="density"?"研究分組":year+" 年"} ${label}：${fmt(value,metric==="tfr"||metric==="cmr"?3:2)} ${unit}${row?.quality_flag?"｜有資料檢核提示":""}`;
        tip.hidden=false;
        const bounds=svg.getBoundingClientRect();
        tip.style.left=`${clamp(event.clientX-bounds.left+10,4,bounds.width-205)}px`;
        tip.style.top=`${clamp(event.clientY-bounds.top-38,4,bounds.height-55)}px`;
      });
      path.addEventListener("pointerleave",()=>{if(tip)tip.hidden=true;});
    }
  });
  COUNTY_LABELS.forEach(([label,lon,lat])=>append(labels,"text",{x:190+(lon-119.96)*130,y:16+(25.4-lat)*143,"text-anchor":"middle",class:"svglabel"},label));
  append(labels,"text",{x:465,y:27,"text-anchor":"middle",class:"insettext"},"N");
  append(labels,"path",{d:"M465 34 L460 47 L465 44 L470 47Z",fill:"#6b8174"});
}

function chooseCounty(county){
  if(!COUNTIES.includes(county))return;
  selectedCounty=county;
  if($("countySelect"))$("countySelect").value=county;
  if($("overviewMetric")?.value==="cmr"){
    selectedCmrCounty=county;
    updateOverviewCmrTownOptions();
  }
  renderOverview();
}

function renderOverview(){
  if(!DATA)return;
  if(isResearchMetric($("overviewMetric").value)){pOverview();return;}
  $("overviewYearControl").hidden=false;$("overviewPlayControl").hidden=false;$("overviewYearSliderControl").hidden=false;$("overviewPeriodControl").hidden=true;$("researchTownPanel").hidden=true;$("trendChartLegend").hidden=false;$("trendCovidLabel").textContent="2020 年起";
  const isCmr=$("overviewMetric").value==="cmr";
  const year=isCmr?selectedCmrYear:selectedYear;
  syncOverviewSlider(year,isCmr?2016:2015);
  const metricLabel=isCmr?"粗結婚率 CMR":"總生育率 TFR";
  $("overviewCmrTownControl").hidden=!isCmr;
  document.querySelector("#overview .overview-grid").hidden=false;
  $("cmrOverviewPanel").hidden=!isCmr;
  $("overviewMapHeading").textContent=isCmr?"縣市鄉鎮粗結婚率空間概況":"縣市總生育率空間分布";
  $("overviewMapDescription").textContent=isCmr
    ?"切換至粗結婚率後，地圖同步以各縣市所轄鄉鎮年度平均月粗結婚率的未加權平均呈現；點選縣市可查看鄉鎮明細。"
    :"地圖呈現各縣市總生育率；點選縣市可查看歷年趨勢。";
  $("mapYearLabel").textContent=`${isCmr?"CMR":"TFR"} ${year}`;
  $("mainMap").setAttribute("aria-label",`臺灣22縣市${metricLabel}分布地圖`);
  $("legendTitle").textContent=isCmr?"縣內鄉鎮 CMR 平均":"縣市 TFR";
  $("legendMin").textContent=isCmr?"0.25":"0.40";
  $("legendMid").textContent=isCmr?"0.43":"1.15";
  $("legendMax").textContent=isCmr?"0.60":"1.90";
  $("legendUnit").textContent=isCmr?"‰／月（未加權平均）":"名子女／婦女";
  $("legendBar").style.background="linear-gradient(90deg,#e6f0e5,#0e6853)";
  $("mapFooter").textContent=isCmr
    ?"CMR 地圖以各縣市所轄鄉鎮的年度平均月粗結婚率取未加權平均，作為縣內鄉鎮率概況；不等同以結婚對數與人口分母計算的縣市官方 CMR。下方保留鄉鎮原始資料明細。行政界線：內政部國土測繪中心 2025。"
    :"TFR 為縣市年度資料；行政界線：內政部國土測繪中心 2025。點選縣市可查看歷年變化。";
  drawCountyMap("mainMap","mainInsets","mainRegions","mainLabels",year,selectedCounty,[],chooseCounty,"mapTip",isCmr?"cmr":"tfr");
  renderTrendChart(isCmr);
  renderRanking(isCmr);
  if(isCmr){
    renderCmrOverview();
    return;
  }
  fillSelect($("overviewYear"),YEARS,selectedYear);
  $("overviewYear").value=String(selectedYear);
  $("countySelect").value=selectedCounty;
  $("kpiMetricTitle").textContent="縣市總生育率";
  $("kpiChangeTitle").textContent="相較 2019 年變化";
  $("kpiChangeNote").textContent="同一縣市的相對變化";
  $("kpiThirdTitle").textContent="全臺總生育率";
  const selected=tfr(selectedCounty,selectedYear);
  const baseline=tfr(selectedCounty,2019);
  const national=nationalTfr(selectedYear);
  const change=Number.isFinite(selected)&&Number.isFinite(baseline)&&baseline!==0?(selected-baseline)/baseline*100:null;
  $("kpiTfr").textContent=fmt(selected);
  $("kpiCounty").textContent=`${selectedCounty} · ${selectedYear} 年（名子女／婦女）`;
  $("kpiChange").textContent=Number.isFinite(change)?`${change>0?"+":""}${change.toFixed(1)}%`:"—";
  $("kpiChange").style.color=Number.isFinite(change)?(change<0?"#ac563b":"#18725b"):"var(--ink)";
  $("kpiNational").textContent=fmt(national);
  $("kpiGap").textContent=Number.isFinite(selected)&&Number.isFinite(national)?`縣市較全臺 ${signed(selected-national)} 名子女／婦女`:"—";
}
function renderCmrOverview(){
  selectedCmrCounty=selectedCounty;
  selectedCmrTownCode=selectedOverviewCmrTownCode;
  fillSelect($("overviewYear"),CMR_YEARS,selectedCmrYear);
  $("overviewYear").value=String(selectedCmrYear);
  $("countySelect").value=selectedCounty;
  updateOverviewCmrTownOptions();
  const town=cmrTown(selectedOverviewCmrTownCode);
  if(!town)return;
  const countyMean=cmrCountyYearMean(selectedCounty,selectedCmrYear);
  const countyBaseline=cmrCountyYearMean(selectedCounty,2019);
  const nationalMean=cmrTaiwanYearMean(selectedCmrYear);
  const change=Number.isFinite(countyMean)&&Number.isFinite(countyBaseline)&&countyBaseline!==0?(countyMean-countyBaseline)/countyBaseline*100:null;
  const monthValues=cmrYearValues(town.code,selectedCmrYear);
  const maxValue=Math.max(...monthValues),maxIndex=monthValues.indexOf(maxValue);
  $("kpiMetricTitle").textContent="縣內鄉鎮 CMR 平均";
  $("kpiTfr").textContent=fmt(countyMean);
  $("kpiCounty").textContent=`${selectedCounty} · ${selectedCmrYear} 年（‰／月，鄉鎮未加權平均）`;
  $("kpiChangeTitle").textContent="相較 2019 年變化";
  $("kpiChangeNote").textContent="同一縣市內鄉鎮年度平均月率的未加權平均";
  $("kpiChange").textContent=Number.isFinite(change)?`${change>0?"+":""}${change.toFixed(1)}%`:"—";
  $("kpiChange").style.color=Number.isFinite(change)?(change<0?"#ac563b":"#18725b"):"var(--ink)";
  $("kpiThirdTitle").textContent="全臺鄉鎮 CMR 平均";
  $("kpiNational").textContent=fmt(nationalMean);
  $("kpiGap").textContent=Number.isFinite(countyMean)&&Number.isFinite(nationalMean)?`縣內平均較全臺 ${signed(countyMean-nationalMean)}‰／月`:"—";
  $("overviewCmrTitle").textContent=`${selectedCounty} · 鄉鎮粗結婚率明細`;
  $("overviewCmrTrendTitle").textContent=`${town.town} · 2016–2025 年變化`;
  $("overviewCmrMonthTitle").textContent=`${town.town} · ${selectedCmrYear} 年月變化`;
  drawSimpleLineChart($("overviewCmrTrendChart"),CMR_YEARS,CMR_YEARS.map(y=>cmrYearMean(town.code,y)),{height:250,ariaLabel:`${town.county}${town.town}年度平均月粗結婚率`});
  drawSimpleLineChart($("overviewCmrMonthChart"),Array.from({length:12},(_,i)=>`${i+1}月`),monthValues,{height:250,ariaLabel:`${town.county}${town.town}${selectedCmrYear}年月粗結婚率`});
  const ranking=CMR_TOWNSHIPS.filter(t=>t.county===selectedCounty)
    .map(t=>({town:t,mean:cmrYearMean(t.code,selectedCmrYear)}))
    .filter(row=>Number.isFinite(row.mean)).sort((a,b)=>b.mean-a.mean);
  const box=$("overviewCmrRanking");box.replaceChildren();
  const maxMean=Math.max(...ranking.map(row=>row.mean),.001);
  ranking.forEach((row,index)=>{
    const button=document.createElement("button");button.className="cmr-rank-row"+(String(row.town.code)===String(town.code)?" active":"");
    const rank=document.createElement("span");rank.className="cmr-rank-no";rank.textContent=String(index+1).padStart(2,"0");
    const name=document.createElement("span");name.className="cmr-rank-name";name.textContent=row.town.town;
    const track=document.createElement("span");track.className="bar-track";
    const fill=document.createElement("span");fill.className="bar-fill";fill.style.width=`${Math.max(3,row.mean/maxMean*100)}%`;fill.style.background="#477a9d";track.append(fill);
    const value=document.createElement("span");value.className="rank-value";value.textContent=fmt(row.mean,3);
    button.append(rank,name,track,value);
    button.addEventListener("click",()=>{selectedOverviewCmrTownCode=row.town.code;renderOverview();});
    box.append(button);
  });
}

function renderTrendChart(isCmr=false){
  if(isCmr){
    $("trendTitle").textContent=`${selectedCounty} · 鄉鎮 CMR 平均歷年趨勢`;
    $("trendSubtitle").textContent="縣內鄉鎮年度平均月粗結婚率的未加權平均；全臺線為鄉鎮未加權平均";
    $("trendPeriod").textContent="2016–2025";
    $("trendLegendCounty").textContent="縣內鄉鎮平均";
    $("trendLegendNational").textContent="全臺鄉鎮平均";
    drawLineChart($("trendChart"),[
      {name:selectedCounty,color:"#1d725d",values:CMR_YEARS.map(y=>cmrCountyYearMean(selectedCounty,y)),width:3},
      {name:"全臺鄉鎮平均",color:"#d28a4b",values:CMR_YEARS.map(y=>cmrTaiwanYearMean(y)),width:2.3,dash:"6 5"}
    ],{years:CMR_YEARS,min:.2,max:.65,height:245,shadeFrom:2020,unit:"‰／月"});
    return;
  }
  $("trendTitle").textContent=`${selectedCounty} · 歷年總生育率`;
  $("trendSubtitle").textContent="縣市與全臺總生育率比較";
  $("trendPeriod").textContent="2015–2025";
  $("trendLegendCounty").textContent="選取縣市";
  $("trendLegendNational").textContent="全臺";
  const series=[
    {name:selectedCounty,color:"#1d725d",values:YEARS.map(y=>tfr(selectedCounty,y)),width:3},
    {name:"全臺",color:"#d28a4b",values:YEARS.map(y=>nationalTfr(y)),width:2.3,dash:"6 5"}
  ];
  drawLineChart($("trendChart"),series,{years:YEARS,min:.4,max:1.9,height:245,shadeFrom:2020,unit:"名子女／婦女"});
}
function drawLineChart(container,series,options={}){
  container.replaceChildren();
  const axisYears=options.years||YEARS;
  const W=760,H=options.height||280,L=55,R=22,T=20,B=42,min=options.min??.4,max=options.max??1.8;
  const x=i=>L+i*(W-L-R)/Math.max(1,axisYears.length-1);
  const y=v=>T+(max-v)*(H-T-B)/(max-min);
  const svg=svgEl("svg",{viewBox:`0 0 ${W} ${H}`,role:"img","aria-label":`${options.unit||"人口指標"}時間序列圖`});
  if(options.shadeFrom){const index=axisYears.indexOf(options.shadeFrom);if(index>=0){const step=(W-L-R)/Math.max(1,axisYears.length-1),sx=x(index)-step/2,ex=options.shadeTo?x(axisYears.indexOf(options.shadeTo))+step/2:W-R;append(svg,"rect",{x:sx,y:T,width:Math.min(W-R,ex)-sx,height:H-T-B,fill:"#eaf2eb"});}}
  for(let i=0;i<=4;i++){
    const value=min+(max-min)*i/4,yy=y(value);
    append(svg,"line",{x1:L,x2:W-R,y1:yy,y2:yy,class:"plot-grid"});
    append(svg,"text",{x:L-9,y:yy+4,"text-anchor":"end",class:"plot-text"},value.toFixed(2));
  }
  axisYears.forEach((year,i)=>append(svg,"text",{x:x(i),y:H-15,"text-anchor":"middle",class:"plot-text"},String(year)));
  series.forEach(s=>{
    const points=s.values.map((v,i)=>Number.isFinite(v)?`${x(i)},${y(v)}`:null).filter(Boolean);
    if(points.length>1){
      const path=append(svg,"polyline",{points:points.join(" "),fill:"none",stroke:s.color,"stroke-width":s.width||2.5,"stroke-linecap":"round","stroke-linejoin":"round"});
      if(s.dash) path.setAttribute("stroke-dasharray",s.dash);
    }
    s.values.forEach((v,i)=>{
      if(!Number.isFinite(v))return;
      const c=append(svg,"circle",{cx:x(i),cy:y(v),r:3.8,fill:s.color,stroke:"#fff","stroke-width":1.2});
      append(c,"title",{},`${s.name}｜${axisYears[i]}：${fmt(v)}`);
    });
  });
  container.append(svg);
}
function renderRanking(isCmr=false){
  const rows=COUNTIES.map(county=>({county,value:isCmr?cmrCountyYearMean(county,selectedCmrYear):tfr(county,selectedYear)})).filter(x=>Number.isFinite(x.value)).sort((a,b)=>b.value-a.value);
  const max=Math.max(...rows.map(x=>x.value),.001);
  $("rankingSubtitle").textContent=isCmr
    ?`${selectedCmrYear} 年 · 依縣內鄉鎮 CMR 未加權平均排序`
    :`${selectedYear} 年 · 共 ${rows.length} 個縣市`;
  const box=$("rankList");box.replaceChildren();
  rows.forEach((row,index)=>{
    const button=document.createElement("button");button.className="rank-row"+(row.county===selectedCounty?" active":"");
    const no=document.createElement("span");no.className="rank-no";no.textContent=String(index+1).padStart(2,"0");
    const name=document.createElement("span");name.className="rank-name";name.textContent=row.county;
    const track=document.createElement("span");track.className="bar-track";
    const fill=document.createElement("span");fill.className="bar-fill";fill.style.width=`${Math.max(4,row.value/max*100)}%`;fill.style.background=isCmr?cmrColor(row.value):tfrColor(row.value);track.append(fill);
    const value=document.createElement("span");value.className="rank-value";value.textContent=fmt(row.value);
    button.append(no,name,track,value);button.addEventListener("click",()=>chooseCounty(row.county));box.append(button);
  });
}

function onCompareCheckChange(event){
  const input=event.target;
  if(!input.matches("input[type=checkbox]"))return;
  if(input.closest("#townChecks")){
    const code=String(input.value);
    if(input.checked){
      if(compareTownCodes.size>=4){input.checked=false;showToast("最多同時比較四個鄉鎮");return;}
      compareTownCodes.add(code);
    }else compareTownCodes.delete(code);
  }else{
    const county=input.value;
    if(input.checked){
      if(compareCounties.size>=4){input.checked=false;showToast("最多同時比較四個縣市");return;}
      compareCounties.add(county);
    }else compareCounties.delete(county);
  }
  renderCompare();
}
function renderCompare(){
  if(!DATA)return;
  const metric=$("compareMetric").value,annual=isAnnualMetric(metric),isCmr=metric==="cmr"||annual;
  const legend=$("compareLegend");legend.replaceChildren();
  if(!isCmr){
    $("countyChecks").hidden=false;$("townChecks").hidden=true;$("compareCmrCountyControl").hidden=true;
    const currentYear=Number($("compareYear").value);
    fillSelect($("compareYear"),YEARS,YEARS.includes(currentYear)?currentYear:selectedYear);
    const box=$("countyChecks");box.replaceChildren();
    COUNTIES.forEach(county=>{
      const label=document.createElement("label");
      const input=document.createElement("input");input.type="checkbox";input.value=county;input.checked=compareCounties.has(county);
      const text=document.createElement("span");text.textContent=county;
      label.append(input,text);box.append(label);
    });
    const series=[...compareCounties].map((county,i)=>({name:county,color:COLORS[i%COLORS.length],values:YEARS.map(y=>tfr(county,y)),width:2.7}));
    if(series.length) drawMultiYearLineChart($("compareChart"),YEARS,series,{min:.4,max:1.9,height:330,shadeFrom:2020,unit:"名子女／婦女"});
    else $("compareChart").innerHTML='<div class="empty">請至少選擇一個縣市。</div>';
    series.forEach(s=>appendCompareLegend(legend,s));
    $("compareTableDescription").textContent="依選取年份排序；點選縣市可回到 TFR 空間總覽。";
  }else{
    $("countyChecks").hidden=true;$("townChecks").hidden=false;$("compareCmrCountyControl").hidden=false;
    $("compareCmrCounty").value=compareCmrCounty;
    const currentYear=Number($("compareYear").value);
    fillSelect($("compareYear"),CMR_YEARS,CMR_YEARS.includes(currentYear)?currentYear:selectedCmrYear);
    const towns=CMR_TOWNSHIPS.filter(t=>t.county===compareCmrCounty);
    const validCodes=new Set(towns.map(t=>String(t.code)));
    compareTownCodes=new Set([...compareTownCodes].filter(code=>validCodes.has(String(code))));
    if(!compareTownCodes.size)compareTownCodes=new Set(towns.slice(0,Math.min(4,towns.length)).map(t=>String(t.code)));
    const box=$("townChecks");box.replaceChildren();
    towns.forEach(town=>{
      const label=document.createElement("label");
      const input=document.createElement("input");input.type="checkbox";input.value=String(town.code);input.checked=compareTownCodes.has(String(town.code));
      const text=document.createElement("span");text.textContent=town.town;
      label.append(input,text);box.append(label);
    });
    const series=[...compareTownCodes].map((code,i)=>{
      const town=cmrTown(code);
      return {name:town?.town||code,color:COLORS[i%COLORS.length],values:CMR_YEARS.map(y=>annual?pTownsByCode.get(code)?.annual[P_METRICS[metric].key][y-2016]:cmrYearMean(code,y)),width:2.7};
    }).filter(s=>s.values.some(Number.isFinite));
    if(series.length)drawMultiYearLineChart($("compareChart"),CMR_YEARS,series,{height:330,shadeFrom:2020,shadeTo:annual?2022:null,unit:annual?"‰（年度率）":"‰／月（年度平均月率）"});
    else $("compareChart").innerHTML='<div class="empty">請至少選擇一個鄉鎮。</div>';
    series.forEach(s=>appendCompareLegend(legend,s));
    $("compareTableDescription").textContent=annual?compareCmrCounty+" 各鄉鎮依年度 "+P_METRICS[metric].label+" 排序；點選可查看歷年趨勢。":`${compareCmrCounty} 各鄉鎮依選取年度的年度平均月粗結婚率排序；點選鄉鎮可查看月資料。`;
  }
  renderCompareTable();
}
function appendCompareLegend(container,series){
  const span=document.createElement("span");const dot=document.createElement("i");
  dot.className="legend-dot";dot.style.background=series.color;
  span.append(dot,document.createTextNode(series.name));container.append(span);
}
function drawMultiYearLineChart(container,years,series,options={}){
  container.replaceChildren();
  const values=series.flatMap(s=>s.values.filter(Number.isFinite));
  if(!values.length){container.textContent="目前沒有可比較的有效資料。";return;}
  let min=options.min??Math.min(...values),max=options.max??Math.max(...values);
  if(min===max){min-=.05;max+=.05;}
  const W=760,H=options.height||300,L=58,R=22,T=20,B=42;
  const x=i=>L+i*(W-L-R)/Math.max(1,years.length-1);
  const y=v=>T+(max-v)*(H-T-B)/(max-min);
  const svg=svgEl("svg",{viewBox:`0 0 ${W} ${H}`,role:"img","aria-label":`多地區${options.unit||"指標"}時間軌跡比較圖`});
  if(options.shadeFrom){
    const index=years.indexOf(options.shadeFrom);
    if(index>=0){const step=(W-L-R)/Math.max(1,years.length-1),sx=x(index)-step/2,ex=options.shadeTo?x(years.indexOf(options.shadeTo))+step/2:W-R;append(svg,"rect",{x:sx,y:T,width:Math.min(W-R,ex)-sx,height:H-T-B,fill:"#eaf2eb"});}
  }
  for(let i=0;i<=4;i++){
    const value=min+(max-min)*i/4,yy=y(value);
    append(svg,"line",{x1:L,x2:W-R,y1:yy,y2:yy,class:"plot-grid"});
    append(svg,"text",{x:L-9,y:yy+4,"text-anchor":"end",class:"plot-text"},value.toFixed(2));
  }
  years.forEach((year,i)=>append(svg,"text",{x:x(i),y:H-15,"text-anchor":"middle",class:"plot-text"},String(year)));
  series.forEach(s=>{
    const points=s.values.map((v,i)=>Number.isFinite(v)?`${x(i)},${y(v)}`:null).filter(Boolean);
    if(points.length>1)append(svg,"polyline",{points:points.join(" "),fill:"none",stroke:s.color,"stroke-width":s.width||2.5,"stroke-linecap":"round","stroke-linejoin":"round"});
    s.values.forEach((v,i)=>{
      if(!Number.isFinite(v))return;
      const c=append(svg,"circle",{cx:x(i),cy:y(v),r:3.6,fill:s.color,stroke:"#fff","stroke-width":1.1});
      append(c,"title",{},`${s.name}｜${years[i]}：${fmt(v)}`);
    });
  });
  container.append(svg);
}
function renderCompareTable(){
  if(!DATA)return;
  const metric=$("compareMetric").value,annual=isAnnualMetric(metric),isCmr=metric==="cmr"||annual;
  const year=Number($("compareYear").value||(isCmr?selectedCmrYear:selectedYear));
  const thead=$("compareTableHead");thead.replaceChildren();
  const tbody=$("compareTable");tbody.replaceChildren();
  const headers=isCmr?["排名","鄉鎮市區",annual?P_METRICS[metric].label+"（‰）":"年度平均月粗結婚率（‰／月）","較前一年變化"]:["排名","縣市","總生育率","較前一年變化"];
  const headRow=document.createElement("tr");headers.forEach(label=>{const th=document.createElement("th");th.textContent=label;headRow.append(th);});thead.append(headRow);
  if(isCmr){
    $("compareTableTitle").textContent=annual?compareCmrCounty+" · "+year+" 年鄉鎮"+P_METRICS[metric].label+"排名":`${compareCmrCounty} · ${year} 年鄉鎮粗結婚率排名`;
    const rows=CMR_TOWNSHIPS.filter(t=>t.county===compareCmrCounty).map(t=>({town:t,value:annual?pTownsByCode.get(String(t.code))?.annual[P_METRICS[metric].key][year-2016]:cmrYearMean(t.code,year),previous:annual?pTownsByCode.get(String(t.code))?.annual[P_METRICS[metric].key][year-2017]:cmrYearMean(t.code,year-1)})).sort((a,b)=>(b.value??-Infinity)-(a.value??-Infinity));
    rows.forEach((row,index)=>{
      const tr=document.createElement("tr");
      const rank=document.createElement("td");rank.textContent=String(index+1);
      const name=document.createElement("td");const button=document.createElement("button");button.className="countylink";button.textContent=row.town.town;
      button.addEventListener("click",()=>{if(annual){pSelectTown(pTownsByCode.get(String(row.town.code)),metric,year);return;}selectedCounty=compareCmrCounty;selectedCmrCounty=compareCmrCounty;selectedOverviewCmrTownCode=row.town.code;selectedCmrYear=year;$("overviewMetric").value="cmr";switchTab("overview");});name.append(button);
      const value=document.createElement("td");value.textContent=fmt(row.value);
      const delta=document.createElement("td");delta.textContent=Number.isFinite(row.value)&&Number.isFinite(row.previous)?signed(row.value-row.previous):"—";
      tr.append(rank,name,value,delta);tbody.append(tr);
    });
  }else{
    $("compareTableTitle").textContent=`${year} 年縣市總生育率排名`;
    const rows=COUNTIES.map(county=>({county,value:tfr(county,year),previous:tfr(county,year-1)})).sort((a,b)=>(b.value??-Infinity)-(a.value??-Infinity));
    rows.forEach((row,index)=>{
      const tr=document.createElement("tr");
      const rank=document.createElement("td");rank.textContent=String(index+1);
      const countyCell=document.createElement("td");const button=document.createElement("button");button.className="countylink";button.textContent=row.county;button.addEventListener("click",()=>{selectedYear=year;$("overviewMetric").value="tfr";switchTab("overview");chooseCounty(row.county);});countyCell.append(button);
      const value=document.createElement("td");value.textContent=fmt(row.value);
      const delta=document.createElement("td");delta.textContent=Number.isFinite(row.value)&&Number.isFinite(row.previous)?signed(row.value-row.previous):"—";
      tr.append(rank,countyCell,value,delta);tbody.append(tr);
    });
  }
}
function periodMeans(county){
  const pre=average(YEARS.filter(y=>y>=2015&&y<=2019).map(y=>tfr(county,y)));
  const post=average(YEARS.filter(y=>y>=2020&&y<=2025).map(y=>tfr(county,y)));
  return {county,pre,post,delta:Number.isFinite(pre)&&Number.isFinite(post)?post-pre:null};
}
function renderTfrImpact(){
  if(!DATA)return;
  const rows=COUNTIES.map(periodMeans).filter(r=>Number.isFinite(r.pre)&&Number.isFinite(r.post));
  const W=850,H=440,L=75,R=35,T=25,B=65,min=.4,max=1.9;
  const x=v=>L+(v-min)/(max-min)*(W-L-R),y=v=>H-B-(v-min)/(max-min)*(H-T-B);
  const svg=svgEl("svg",{viewBox:`0 0 ${W} ${H}`,role:"img","aria-label":"疫情前後期間平均總生育率比較圖"});
  for(let i=0;i<=4;i++){
    const v=min+(max-min)*i/4;
    append(svg,"line",{x1:x(v),x2:x(v),y1:T,y2:H-B,class:"plot-grid"});
    append(svg,"line",{x1:L,x2:W-R,y1:y(v),y2:y(v),class:"plot-grid"});
    append(svg,"text",{x:x(v),y:H-B+22,"text-anchor":"middle",class:"plot-text"},v.toFixed(2));
    append(svg,"text",{x:L-10,y:y(v)+4,"text-anchor":"end",class:"plot-text"},v.toFixed(2));
  }
  append(svg,"line",{x1:x(min),y1:y(min),x2:x(max),y2:y(max),stroke:"#a5b9aa","stroke-width":1.8,"stroke-dasharray":"6 5"});
  append(svg,"text",{x:(L+W-R)/2,y:H-15,"text-anchor":"middle",class:"axis-title"},"疫情前期間平均 TFR（2015–2019）");
  append(svg,"text",{x:17,y:(T+H-B)/2,transform:`rotate(-90 17 ${(T+H-B)/2})`,"text-anchor":"middle",class:"axis-title"},"疫情後期間平均 TFR（2020–2025）");
  rows.forEach(row=>{
    const positive=row.delta>=0;
    const circle=append(svg,"circle",{cx:x(row.pre),cy:y(row.post),r:row.county===selectedCounty?8:6.3,fill:positive?"#25836b":"#c77855",opacity:.9,class:"impact-point",tabindex:0,role:"button","aria-label":`${row.county}，疫情前 ${fmt(row.pre)}，疫情後 ${fmt(row.post)}`});
    append(circle,"title",{},`${row.county}\n2015–2019：${fmt(row.pre)}\n2020–2025：${fmt(row.post)}\n差值：${signed(row.delta)}`);
    circle.addEventListener("click",()=>{$("overviewMetric").value="tfr";switchTab("overview");chooseCounty(row.county);});
    circle.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();$("overviewMetric").value="tfr";switchTab("overview");chooseCounty(row.county);}});
    if(row.county===selectedCounty) append(svg,"text",{x:x(row.pre)+10,y:y(row.post)-10,class:"plot-text"},row.county);
  });
  $("impactPlot").replaceChildren(svg);
  const tbody=$("impactTable");tbody.replaceChildren();
  rows.sort((a,b)=>b.delta-a.delta).forEach(row=>{
    const tr=document.createElement("tr");
    const name=document.createElement("td");const button=document.createElement("button");button.className="countylink";button.textContent=row.county;button.addEventListener("click",()=>{$("overviewMetric").value="tfr";switchTab("overview");chooseCounty(row.county);});name.append(button);
    const pre=document.createElement("td");pre.textContent=fmt(row.pre);
    const post=document.createElement("td");post.textContent=fmt(row.post);
    const delta=document.createElement("td");delta.textContent=signed(row.delta);delta.style.color=row.delta<0?"#ac563b":"#18725b";
    tr.append(name,pre,post,delta);tbody.append(tr);
  });
}


function cmrPeriodMean(code,startYear,endYear){
  const values=[];
  for(const year of CMR_YEARS){
    if(year<startYear||year>endYear)continue;
    values.push(...cmrYearValues(code,year));
  }
  return average(values);
}
function renderImpact(){
  if(!DATA)return;
  const marriage=$("impactMetric").value==="marriage";$("legacyImpact").hidden=marriage;$("newImpact").hidden=!marriage;
  if(marriage){pImpact();return;}
  $("legacyImpactHint").textContent=$("impactMetric").value==="cmr"?"每點代表一個鄉鎮市區。點選可查看鄉鎮的年度月率。":"每點代表一個縣市；點選可檢視年度總生育率。";
  if($("impactMetric").value==="cmr"){
    renderCmrImpact();
    return;
  }
  $("impactHeading").textContent="疫情前後的總生育率差異";
  $("impactDescription").textContent="比較各縣市 2015–2019 與 2020–2025 年的 TFR 期間平均。";
  $("impactTableTitle").textContent="各縣市 TFR 期間平均差異";
  $("impactTableDescription").textContent="後期平均減去前期平均，單位為名子女／婦女。";
  $("impactTableHead").innerHTML="<tr><th>縣市</th><th>2015–2019 平均</th><th>2020–2025 平均</th><th>差值</th></tr>";
  renderTfrImpact();
}
function renderCmrImpact(){
  $("impactHeading").textContent="疫情前後的鄉鎮粗結婚率差異";
  $("impactDescription").textContent="比較各鄉鎮 2016–2019 與 2020–2025 年的期間平均月粗結婚率；此為描述性差異。";
  $("impactTableTitle").textContent="各鄉鎮 CMR 期間平均差異";
  $("impactTableDescription").textContent="後期平均減去前期平均，單位為每月粗結婚率（‰／月）。";
  $("impactTableHead").innerHTML="<tr><th>縣市</th><th>鄉鎮市區</th><th>2016–2019 平均月率</th><th>2020–2025 平均月率</th><th>差值</th></tr>";
  const rows=CMR_TOWNSHIPS.map(town=>{
    const pre=cmrPeriodMean(town.code,2016,2019);
    const post=cmrPeriodMean(town.code,2020,2025);
    return {town,pre,post,delta:Number.isFinite(pre)&&Number.isFinite(post)?post-pre:null};
  }).filter(row=>Number.isFinite(row.pre)&&Number.isFinite(row.post));
  const values=rows.flatMap(row=>[row.pre,row.post]);
  const min=Math.min(...values),max=Math.max(...values);
  const pad=(max-min)*.08||.03,lo=Math.max(0,min-pad),hi=max+pad;
  const W=850,H=440,L=75,R=35,T=25,B=65;
  const x=v=>L+(v-lo)/(hi-lo||1)*(W-L-R),y=v=>H-B-(v-lo)/(hi-lo||1)*(H-T-B);
  const svg=svgEl("svg",{viewBox:`0 0 ${W} ${H}`,role:"img","aria-label":"疫情前後鄉鎮平均月粗結婚率比較圖"});
  for(let i=0;i<=4;i++){
    const v=lo+(hi-lo)*i/4;
    append(svg,"line",{x1:x(v),x2:x(v),y1:T,y2:H-B,class:"plot-grid"});
    append(svg,"line",{x1:L,x2:W-R,y1:y(v),y2:y(v),class:"plot-grid"});
    append(svg,"text",{x:x(v),y:H-B+22,"text-anchor":"middle",class:"plot-text"},v.toFixed(2));
    append(svg,"text",{x:L-10,y:y(v)+4,"text-anchor":"end",class:"plot-text"},v.toFixed(2));
  }
  append(svg,"line",{x1:x(lo),y1:y(lo),x2:x(hi),y2:y(hi),stroke:"#a5b9aa","stroke-width":1.8,"stroke-dasharray":"6 5"});
  append(svg,"text",{x:(L+W-R)/2,y:H-15,"text-anchor":"middle",class:"axis-title"},"疫情前期間平均月率（2016–2019）");
  append(svg,"text",{x:17,y:(T+H-B)/2,transform:`rotate(-90 17 ${(T+H-B)/2})`,"text-anchor":"middle",class:"axis-title"},"疫情後期間平均月率（2020–2025）");
  rows.forEach(row=>{
    const selected=String(row.town.code)===String(selectedOverviewCmrTownCode);
    const circle=append(svg,"circle",{cx:x(row.pre),cy:y(row.post),r:selected?8:4.8,fill:row.delta>=0?"#25836b":"#c77855",opacity:.82,class:"impact-point",tabindex:0,role:"button","aria-label":`${row.town.county}${row.town.town}，疫情前 ${fmt(row.pre)}，疫情後 ${fmt(row.post)}`});
    append(circle,"title",{},`${row.town.county}${row.town.town}\n2016–2019：${fmt(row.pre)}‰／月\n2020–2025：${fmt(row.post)}‰／月\n差值：${signed(row.delta)}‰／月`);
    const selectTown=()=>{
      selectedCounty=row.town.county;
      selectedCmrCounty=row.town.county;
      selectedOverviewCmrTownCode=row.town.code;
      selectedCmrYear=2025;
      $("overviewMetric").value="cmr";
      switchTab("overview");
    };
    circle.addEventListener("click",selectTown);
    circle.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();selectTown();}});
  });
  $("impactPlot").replaceChildren(svg);
  const tbody=$("impactTable");tbody.replaceChildren();
  rows.sort((a,b)=>b.delta-a.delta).forEach(row=>{
    const tr=document.createElement("tr");
    [row.town.county,row.town.town,fmt(row.pre),fmt(row.post),signed(row.delta)].forEach((value,index)=>{
      const td=document.createElement("td");
      if(index===1){
        const button=document.createElement("button");button.className="countylink";button.textContent=value;
        button.addEventListener("click",()=>{selectedCounty=row.town.county;selectedCmrCounty=row.town.county;selectedOverviewCmrTownCode=row.town.code;selectedCmrYear=2025;$("overviewMetric").value="cmr";switchTab("overview");});
        td.append(button);
      }else td.textContent=value;
      if(index===4)td.style.color=row.delta<0?"#ac563b":"#18725b";
      tr.append(td);
    });
    tbody.append(tr);
  });
}

function drawSimpleLineChart(container,labels,values,options={}){
  if(!container)return;
  container.replaceChildren();
  const valid=values.filter(Number.isFinite);
  if(!valid.length){container.textContent="目前沒有可顯示的資料。";return;}
  const min=options.min??Math.min(...valid);
  const max=options.max??Math.max(...valid);
  const pad=(max-min)*.12||.05;
  const lo=Math.max(0,min-pad),hi=max+pad;
  const W=options.width||760,H=options.height||260,L=58,R=20,T=20,B=42;
  const x=i=>L+i*(W-L-R)/Math.max(1,labels.length-1);
  const y=v=>T+(hi-v)*(H-T-B)/(hi-lo||1);
  const svg=svgEl("svg",{viewBox:`0 0 ${W} ${H}`,role:"img","aria-label":options.ariaLabel||"粗結婚率時間序列圖"});
  for(let i=0;i<=4;i++){
    const value=lo+(hi-lo)*i/4,yy=y(value);
    append(svg,"line",{x1:L,x2:W-R,y1:yy,y2:yy,class:"plot-grid"});
    append(svg,"text",{x:L-9,y:yy+4,"text-anchor":"end",class:"plot-text"},value.toFixed(2));
  }
  labels.forEach((label,i)=>{
    if(labels.length<=12||i%Math.ceil(labels.length/10)===0||i===labels.length-1){
      append(svg,"text",{x:x(i),y:H-14,"text-anchor":"middle",class:"plot-text"},String(label));
    }
  });
  const points=values.map((value,i)=>Number.isFinite(value)?`${x(i)},${y(value)}`:null).filter(Boolean);
  if(points.length>1)append(svg,"polyline",{points:points.join(" "),fill:"none",stroke:options.color||"#1d725d","stroke-width":3,"stroke-linecap":"round","stroke-linejoin":"round"});
  values.forEach((value,i)=>{
    if(!Number.isFinite(value))return;
    const circle=append(svg,"circle",{cx:x(i),cy:y(value),r:3.8,fill:options.color||"#1d725d",stroke:"#fff","stroke-width":1.2});
    append(circle,"title",{},`${labels[i]}：${fmt(value,3)}‰`);
  });
  container.append(svg);
}
function renderDataTab(){
  if(!DATA)return;
  const summary=$("dataSummary");summary.replaceChildren();
  [["22","縣市"],["11 年","TFR 2015–2025"],["242","TFR 縣市年度觀測"],["368","CMR 鄉鎮市區"],["44,160","CMR 月觀測"],["3,680","鄉鎮年度婚姻觀測"]].forEach(([value,label])=>{
    const chip=document.createElement("div");chip.className="summary-chip";const strong=document.createElement("strong");strong.textContent=value;chip.append(strong,document.createTextNode(label));summary.append(chip);
  });
  const sourceBox=$("sourceList");sourceBox.replaceChildren();
  DATA.sources.forEach(source=>{
    const item=document.createElement("div");item.className="source-item";
    const years=document.createElement("div");years.className="source-years";years.textContent=source.years;
    const details=document.createElement("div");const title=document.createElement("strong");title.textContent=source.title;
    const table=document.createElement("small");table.textContent=source.table;
    const link=document.createElement("a");link.href=source.url;link.target="_blank";link.rel="noopener";link.textContent="開啟官方來源";
    details.append(title,table,link);item.append(years,details);sourceBox.append(item);
  });
  const notes=$("qualityNotes");notes.replaceChildren();
  DATA.qualityNotes.forEach(note=>{const div=document.createElement("div");div.className="quality-note";div.textContent=note;notes.append(div);});
  const flagged=DATA.countyData.filter(row=>row.quality_flag);
  const tbody=$("qualityTable");tbody.replaceChildren();
  flagged.forEach(row=>{
    const tr=document.createElement("tr");
    [row.county,String(row.year),fmt(row.tfr),row.quality_flag].forEach(text=>{const td=document.createElement("td");td.textContent=text;tr.append(td);});tbody.append(tr);
  });
  if(!flagged.length){const tr=document.createElement("tr");const td=document.createElement("td");td.colSpan=4;td.textContent="目前沒有標記資料。";tr.append(td);tbody.append(tr);}
  const cmrNote=document.createElement("div");
  cmrNote.className="quality-note";
  cmrNote.textContent=`CMR：${CMR_TOWNSHIPS.length} 個鄉鎮市區 × ${CMR_MONTHS.length} 個月份，共 ${CMR_DATA.meta.observationCount.toLocaleString()} 筆月資料。年度平均月粗結婚率僅為12個月月率的平均，不是標準年度粗結婚率；本檔缺少人口分母與結婚對數，因此不計算縣市彙總率。`;
  notes.append(cmrNote);
}

function setupDownloads(){
  $("downloadCsv").addEventListener("click",downloadCountyCsv);
  $("downloadCounty").addEventListener("click",downloadCountyCsv);
  $("downloadNational").addEventListener("click",downloadNationalCsv);
  $("downloadJson").addEventListener("click",()=>downloadText("wenlab_tfr_2015_2025.json",JSON.stringify(DATA,null,2),"application/json;charset=utf-8"));
  $("downloadCmrCsv").addEventListener("click",downloadCmrCsv);
  $("downloadCmrJson").addEventListener("click",()=>downloadText("wenlab_cmr_monthly_township_2016_2025.json",JSON.stringify(CMR_DATA),"application/json;charset=utf-8"));
}
function csvCell(value){const text=String(value??"");return `"${text.replaceAll('"','""')}"`;}
function downloadText(filename,text,type="text/plain;charset=utf-8"){
  const blob=new Blob(["\ufeff",text],{type});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
function downloadCountyCsv(){
  const columns=["county","year","tfr","tfr_permille","quality_flag","source_yearbook","source_table","source_url"];
  const lines=[columns.join(","),...DATA.countyData.map(row=>columns.map(key=>csvCell(row[key])).join(","))];
  downloadText("taiwan_county_tfr_2015_2025.csv",lines.join("\r\n"),"text/csv;charset=utf-8");
}
function downloadNationalCsv(){
  const columns=["region","year","tfr","tfr_permille","source_yearbook","source_table","source_url"];
  const lines=[columns.join(","),...DATA.national.map(row=>columns.map(key=>csvCell(key==="region"?"全臺":row[key])).join(","))];
  downloadText("taiwan_national_tfr_2015_2025.csv",lines.join("\r\n"),"text/csv;charset=utf-8");
}
function downloadCmrCsv(){
  const headers=["TOWNCODE","site_id","county","town",...CMR_MONTHS];
  const lines=[headers.join(","),...CMR_TOWNSHIPS.map(town=>[
    town.code,town.site_id,town.county,town.town,...town.values
  ].map(csvCell).join(","))];
  downloadText("taiwan_township_monthly_CMR_2016_2025.csv",lines.join("\r\n"),"text/csv;charset=utf-8");
}

// Game mechanics: every answer is drawn from the loaded official observations.
function loadPassport(){
  try{
    const value=JSON.parse(localStorage.getItem(STORAGE_KEY)||"null");
    if(value&&Number.isFinite(value.xp)&&Array.isArray(value.unlocked)) return {xp:Math.max(0,Math.floor(value.xp)),unlocked:[...new Set(value.unlocked.filter(c=>COUNTIES.includes(c)))]};
  }catch(error){console.warn("Passport storage unavailable",error);}
  return {xp:0,unlocked:[]};
}
function savePassport(){
  try{localStorage.setItem(STORAGE_KEY,JSON.stringify(passport));}catch(error){console.warn("Could not save passport",error);}
  renderPassport();
}
function renderPassport(){
  const current=LEVELS.filter(level=>level.min<=passport.xp).at(-1)||LEVELS[0];
  const next=LEVELS.find(level=>level.min>passport.xp);
  $("levelLabel").textContent=current.name;
  $("totalXP").textContent=passport.xp.toLocaleString();
  $("unlockedCount").textContent=`${passport.unlocked.length} / ${COUNTIES.length}`;
  $("xpBar").style.width=`${next?clamp((passport.xp-current.min)/(next.min-current.min)*100,0,100):100}%`;
}
function unlockCounty(county){
  if(county&&!passport.unlocked.includes(county)){passport.unlocked.push(county);savePassport();showToast(`探索印章：${county}`);}
}
function openPassport(){
  const grid=$("passportGrid");grid.replaceChildren();
  COUNTIES.forEach(county=>{
    const stamp=document.createElement("div");stamp.className="stamp"+(passport.unlocked.includes(county)?" unlocked":"");
    const symbol=document.createElement("span");symbol.textContent=passport.unlocked.includes(county)?"✦":"◇";
    stamp.append(symbol,document.createTextNode(county));grid.append(stamp);
  });
  $("passportDialog").showModal();
}
function setupGameEvents(){
  document.querySelectorAll(".mode-card").forEach(button=>button.addEventListener("click",()=>startGame(button.dataset.mode)));
  $("restartGame").addEventListener("click",()=>startGame(game.mode));
  $("replayGame").addEventListener("click",()=>startGame(game.mode));
  $("hintBtn").addEventListener("click",()=>{if(game.locked||game.hint||!game.q)return;game.hint=true;renderGame();});
  $("nextRound").addEventListener("click",()=>{game.round++;if(game.round>=game.totalRounds){renderGame();return;}newGameQuestion();});
  $("inspectResult").addEventListener("click",()=>{
    if(!game.q)return;
    if(inspectPopulationQuestion(game.q))return;
    if(game.q.metric==="cmr"){
      selectedCounty=game.q.county;
      selectedCmrCounty=game.q.county;
      selectedOverviewCmrTownCode=game.q.townCode??game.q.correct;
      selectedCmrYear=game.q.year??game.q.y1??game.q.cutoff??2025;
      $("overviewMetric").value="cmr";
      switchTab("overview");
      return;
    }
    const county=game.q.correct||game.q.county;
    selectedCounty=county;
    selectedYear=game.q.year??game.q.y1??game.q.cutoff??2025;
    switchTab("overview");
  });
  $("passportOpen").addEventListener("click",openPassport);
  $("passportClose").addEventListener("click",()=>$("passportDialog").close());
  $("resetPassport").addEventListener("click",()=>{
    if(!confirm("確定清除目前瀏覽器中的 XP 與探索印章？"))return;
    passport={xp:0,unlocked:[]};savePassport();openPassport();showToast("探索進度已清除");
  });
}
function startGame(mode="mixed"){
  game.mode=mode;game.round=0;game.score=0;game.streak=0;game.bestStreak=0;game.history=[];game.used=new Set();
  document.querySelectorAll(".mode-card").forEach(button=>button.classList.toggle("chosen",button.dataset.mode===mode));
  setupGameEventsOnce();
  newGameQuestion();
}
let gameEventsReady=false;
function setupGameEventsOnce(){if(gameEventsReady)return;gameEventsReady=true;setupGameEvents();}
function newGameQuestion(){
  game.hint=false;game.locked=false;game.choice=null;game.earned=0;game.guess1=null;game.guess2=null;game.forecastResult=null;
  let mode,metric;
  if(game.mode==="mixed"){
    const schedule=[{mode:"map",metric:"tfr"},{mode:"forecast",metric:randomItem(["annual_cmr","fmr"])},{mode:"change"},{mode:"density"},{mode:"spatial"}];
    ({mode,metric}=schedule[game.round%schedule.length]);
  }else{
    mode=game.mode;
    metric=mode==="map"?(game.round%2===0?"tfr":"fmr"):
      mode==="duel"?(game.round%2===0?"tfr":"cmr"):
      mode==="forecast"?["tfr","cmr","annual_cmr","fmr","male_fmr"][game.round%5]:"research";
  }
  let candidate=null;
  for(let attempt=0;attempt<40;attempt++){
    candidate=researchQuestion(mode,metric);
    if(candidate&&!game.used.has(candidate.key))break;
  }
  game.q=candidate||makeMapQuestion();
  if(game.q?.key)game.used.add(game.q.key);
  renderGame();
}
function makeMapQuestion(){
  for(let attempt=0;attempt<80;attempt++){
    const year=randomItem(YEARS);
    const pool=shuffled(COUNTIES.map(county=>({county,label:county,value:tfr(county,year)})).filter(x=>Number.isFinite(x.value)));
    const candidates=[];
    for(const row of pool){if(!candidates.some(x=>x.value===row.value))candidates.push(row);if(candidates.length===4)break;}
    if(candidates.length<4)continue;
    const sorted=[...candidates].sort((a,b)=>b.value-a.value);
    return {type:"map",metric:"tfr",metricLabel:"總生育率",unit:"名子女／婦女",year,candidates:shuffled(candidates),correct:sorted[0].county,high:sorted[0],low:sorted.at(-1),hint:`${sorted.at(-1).county} 在候選地區中最低，${year} 年 TFR 為 ${fmt(sorted.at(-1).value)}。`,key:`map-${year}-${candidates.map(x=>x.county).sort().join("|")}`};
  }
  return null;
}
function makeDuelQuestion(metric="tfr"){
  if(metric==="cmr"){
    for(let attempt=0;attempt<140;attempt++){
      const y0=randomItem(CMR_YEARS.slice(0,-3));
      const later=CMR_YEARS.filter(y=>y>=y0+2&&y<=y0+6);
      if(!later.length)continue;
      const y1=randomItem(later);
      const pool=shuffled(CMR_TOWNSHIPS).map(town=>{
        const start=cmrYearMean(town.code,y0),end=cmrYearMean(town.code,y1);
        return {id:town.code,code:town.code,county:town.county,town:town.town,label:`${town.county}${town.town}`,start,end,delta:end-start,abs:Math.abs(end-start)};
      }).filter(row=>Number.isFinite(row.start)&&Number.isFinite(row.end));
      if(pool.length<2)continue;
      const first=pool[0],second=pool.find(row=>Math.abs(row.abs-first.abs)>=.015);
      if(!second)continue;
      const candidates=shuffled([first,second]);
      const correct=[...candidates].sort((a,b)=>b.abs-a.abs)[0].id;
      return {type:"duel",metric:"cmr",metricLabel:"年度平均月粗結婚率",unit:"‰／月",placeLabel:"鄉鎮市區",y0,y1,candidates,correct,county:candidates.find(c=>c.id===correct).county,townCode:correct,hint:"提示已開啟：比較兩個鄉鎮在所選期間的趨勢線，判斷哪一條的整體變動幅度較大。",key:`cmr-duel-${y0}-${y1}-${candidates.map(x=>x.id).sort().join("|")}`};
    }
    return null;
  }
  for(let attempt=0;attempt<120;attempt++){
    const y0=randomItem(YEARS.slice(0,-3));
    const later=YEARS.filter(y=>y>=y0+2&&y<=y0+6);
    if(!later.length)continue;
    const y1=randomItem(later);
    const pool=shuffled(COUNTIES).map(county=>{
      const start=tfr(county,y0),end=tfr(county,y1);
      return {county,label:county,start,end,delta:end-start,abs:Math.abs(end-start)};
    }).filter(row=>Number.isFinite(row.start)&&Number.isFinite(row.end));
    if(pool.length<2)continue;
    const first=pool[0],second=pool.find(row=>Math.abs(row.abs-first.abs)>=.025);
    if(!second)continue;
    const candidates=shuffled([first,second]);
    const correct=[...candidates].sort((a,b)=>b.abs-a.abs)[0].county;
    return {type:"duel",metric:"tfr",metricLabel:"總生育率",unit:"名子女／婦女",placeLabel:"縣市",y0,y1,candidates,correct,hint:"提示已開啟：比較兩個縣市在所選期間的趨勢線，判斷哪一條的整體變動幅度較大。",key:`tfr-duel-${y0}-${y1}-${candidates.map(x=>x.county).sort().join("|")}`};
  }
  return null;
}
function makeForecastQuestion(metric="tfr"){
  if(metric==="cmr"){
    const options=[];
    for(const town of CMR_TOWNSHIPS){
      for(const cutoff of CMR_YEARS.filter(y=>y>=2019&&y<=2023)){
        const historyYears=CMR_YEARS.filter(y=>y<=cutoff).slice(-5);
        const futureYears=[cutoff+1,cutoff+2];
        const history=historyYears.map(year=>({year,value:cmrYearMean(town.code,year)}));
        const actual=futureYears.map(year=>({year,value:cmrYearMean(town.code,year)}));
        if(history.length<4||history.some(x=>!Number.isFinite(x.value))||actual.some(x=>!Number.isFinite(x.value)||x.value<=0.01))continue;
        options.push({county:town.county,town:town.town,townCode:town.code,label:`${town.county}${town.town}`,cutoff,history,actual});
      }
    }
    if(!options.length)return null;
    const selected=randomItem(options);
    const last=selected.history.at(-1).value,first=selected.history[0].value;
    const slope=(last-first)/(selected.history.length-1);
    return {...selected,type:"forecast",metric:"cmr",metricLabel:"年度平均月粗結婚率",unit:"‰／月",slope,hint:`截至 ${selected.cutoff} 年，${selected.label} 最近一期年度平均月粗結婚率為 ${fmt(last)}‰／月；近 ${selected.history.length} 年平均變化約 ${signed(slope)}‰／月。這是趨勢線索，不是預測答案。`,key:`cmr-forecast-${selected.townCode}-${selected.cutoff}`};
  }
  const options=[];
  for(const county of COUNTIES){
    for(const cutoff of YEARS.filter(y=>y>=2019&&y<=2023)){
      const historyYears=YEARS.filter(y=>y<=cutoff).slice(-5);
      const futureYears=[cutoff+1,cutoff+2];
      const history=historyYears.map(year=>({year,value:tfr(county,year)}));
      const future=futureYears.map(year=>record(county,year));
      if(history.length<4||history.some(x=>!Number.isFinite(x.value))||future.some(x=>!x||!Number.isFinite(x.tfr)||x.quality_flag))continue;
      options.push({county,label:county,cutoff,history,actual:future.map(row=>({year:row.year,value:row.tfr}))});
    }
  }
  if(!options.length)return null;
  const selected=randomItem(options);
  const last=selected.history.at(-1).value;
  const first=selected.history[0].value;
  const slope=(last-first)/(selected.history.length-1);
  return {...selected,type:"forecast",metric:"tfr",metricLabel:"總生育率",unit:"名子女／婦女",slope,hint:`截至 ${selected.cutoff} 年，${selected.county} 的最近一期 TFR 為 ${fmt(last)}；近 ${selected.history.length} 個觀測點的平均年度變化約 ${signed(slope)}。這是趨勢線索，不是預測答案。`,key:`tfr-forecast-${selected.county}-${selected.cutoff}`};
}
function renderGame(){
  renderPassport();
  $("roundLabel").textContent=`第 ${Math.min(game.round+1,game.totalRounds)} / ${game.totalRounds} 回合`;
  $("roundPips").replaceChildren();
  for(let i=0;i<game.totalRounds;i++){const pip=document.createElement("i");pip.className=game.history[i]===true?"correct":game.history[i]===false?"wrong":i===game.round?"current":"";$("roundPips").append(pip);}
  $("runScore").textContent=String(game.score);
  $("streak").textContent=`${game.streak} ✦`;
  const done=game.round>=game.totalRounds;
  $("playArea").hidden=done;$("endArea").hidden=!done;
  if(done){renderGameEnd();return;}
  const q=game.q;
  if(!q){$("missionQuestion").textContent="目前沒有足夠資料產生題目";return;}
  const isCmr=q.metric==="cmr",newType=["change","density","spatial"].includes(q.type);
  const withMap=q.type==="map"||(q.type==="forecast"&&q.metric==="tfr");
  $("playArea").classList.toggle("cmr-mode",!withMap);
  $("gameMapPanel").hidden=!withMap;
  if(withMap){
    const mapYear=q.year??q.y1??q.cutoff;
    $("gameMapTitle").textContent=q.metricLabel+"分布";
    const isChange=P_METRICS[q.metric]?.kind==="change";
    $("gameMapYear").textContent=isChange?P_PERIODS[q.period]:mapYear+" 年";
    drawCountyMap("gameMap","gameMapInsets","gameRegions","gameMarkers",mapYear,null,q.candidates?.map(x=>x.county)||[],null,null,q.metric,q.period);
    $("gameMapLegend").innerHTML=isChange?'<span>負變化</span><i style="background:linear-gradient(90deg,#a5312c,#f9f5ee,#236396)"></i><span>正變化</span>':'<span>低</span><i></i><span>高</span>';
  }
  $("missionType").textContent=q.type==="map"?"地圖尋寶":q.type==="duel"?"時空對決":"歷史預測";
  $("missionWorth").textContent=q.type==="forecast"?"最高 100 XP":"+100 XP 起";
  $("missionVisual").replaceChildren();$("answerOptions").replaceChildren();
  $("missionFeedback").hidden=true;$("missionFeedback").classList.remove("miss");
  $("hintPanel").hidden=!game.hint;$("hintPanel").textContent=game.hint?q.hint:"";
  $("hintBtn").hidden=game.locked||q.type==="forecast"&&game.hint;$("hintBtn").disabled=game.hint;
  $("nextRound").hidden=!game.locked;$("inspectResult").hidden=!game.locked;
  if(newType){pGameVisual(q);}
  else if(q.type==="map"){
    const periodLabel=P_METRICS[q.metric]?.kind==="change"?P_PERIODS[q.period]:q.year+" 年";
    const label=isResearchMetric(q.metric)?"縣內鄉鎮"+q.metricLabel+"平均":q.metricLabel;
    $("missionQuestion").textContent=periodLabel+"，哪個候選縣市的"+label+"最高？";
    $("missionDescription").textContent=isResearchMetric(q.metric)?"地圖呈現縣內鄉鎮的未加權平均，而非官方縣市率。觀察色階後作答。":"觀察地圖色階，在四個候選縣市中選出總生育率最高者。";
    renderGameChoices(q);
  }else if(q.type==="duel"){
    const placeLabel=q.placeLabel||"縣市";
    $("missionQuestion").textContent=`${q.y0}–${q.y1} 年，哪個${placeLabel}的${q.metricLabel}變動幅度較大？`;
    $("missionDescription").textContent=isCmr
      ?"比較兩個鄉鎮的年度平均月粗結婚率變化。按下提示才會顯示趨勢線。"
      :"比較兩個縣市在這段期間的總生育率變化。按下提示才會顯示趨勢線。";
    renderDuelVisual(q);renderGameChoices(q);
  }else{
    const place=q.label||q.county;
    $("missionQuestion").textContent=`回到 ${q.cutoff} 年，你能預測 ${place} 接下來兩年的${q.metricLabel}嗎？`;
    $("missionDescription").textContent=`只顯示截止年份以前的真實資料。拖曳下方滑桿，預測接下來兩年的數值（${q.unit}）；這是歷史回溯挑戰，不是預測未來。`;
    renderForecastVisual(q);
  }
  if(game.locked) showGameResult(q);
}
function renderGameChoices(q){
  q.candidates.forEach((candidate,index)=>{
    const candidateKey=candidate.id||candidate.county;
    const candidateLabel=candidate.label||candidate.county;
    const button=document.createElement("button");button.className="answer-btn";
    const letter=document.createElement("span");letter.className="answer-letter";letter.textContent=LETTERS[index];
    const name=document.createElement("span");name.className="answer-name";name.textContent=candidateLabel;
    const value=document.createElement("span");value.className="answer-value";
    if(game.locked){
      button.disabled=true;
      if(candidateKey===q.correct){button.classList.add("right");letter.textContent="✓";}
      else if(candidateKey===game.choice){button.classList.add("incorrect");letter.textContent="×";}
      value.textContent=["map","change","density"].includes(q.type)?fmt(candidate.value,2)+" "+q.unit:"";
    }else{
      button.addEventListener("click",()=>submitGameChoice(candidateKey));
      if(game.hint&&q.type==="map"&&candidate.county===q.low.county){button.disabled=true;button.style.opacity=".35";}
    }
    button.append(letter,name,value);$("answerOptions").append(button);
  });
}
function renderDuelVisual(q){
  const grid=document.createElement("div");grid.className="duel-grid";
  q.candidates.forEach((candidate,index)=>{
    const cell=document.createElement("div");cell.className="duel-cell";
    const label=document.createElement("b");label.textContent=`${LETTERS[index]} · ${candidate.label||candidate.county}`;cell.append(label);
    if(game.hint){
      const svg=drawMiniSeries(candidate,q.y0,q.y1,q.metric);
      cell.append(svg);
    }
    grid.append(cell);
  });
  $("missionVisual").append(grid);
}
function drawMiniSeries(candidate,startYear,endYear,metric="tfr"){
  const W=220,H=105,L=10,R=9,T=12,B=20;
  const years=(metric==="cmr"?CMR_YEARS:YEARS).filter(y=>y>=startYear&&y<=endYear);
  const values=years.map(y=>metric==="cmr"?cmrYearMean(candidate.code||candidate.id,y):tfr(candidate.county||candidate.label,y));
  const min=Math.min(...values)-.04,max=Math.max(...values)+.04;
  const x=i=>L+i*(W-L-R)/Math.max(1,values.length-1),y=v=>T+(max-v)*(H-T-B)/(max-min||1);
  const svg=svgEl("svg",{viewBox:`0 0 ${W} ${H}`,class:"mini-chart",role:"img","aria-label":`${candidate.label||candidate.county} ${startYear} 至 ${endYear} 年趨勢`});
  for(let i=0;i<3;i++){const yy=T+i*(H-T-B)/2;append(svg,"line",{x1:L,x2:W-R,y1:yy,y2:yy,stroke:"#45675a","stroke-width":1});}
  append(svg,"polyline",{points:values.map((v,i)=>`${x(i)},${y(v)}`).join(" "),fill:"none",stroke:metric==="cmr"?"#8db7d0":COLORS[0],"stroke-width":2.6,"stroke-linecap":"round","stroke-linejoin":"round"});
  values.forEach((v,i)=>{const c=append(svg,"circle",{cx:x(i),cy:y(v),r:3.2,fill:"#e7c27e"});append(c,"title",{},`${years[i]}：${fmt(v,3)}`);});
  append(svg,"text",{x:L,y:H-5,fill:"#b9cec1","font-size":9},String(startYear));
  append(svg,"text",{x:W-R,y:H-5,fill:"#b9cec1","font-size":9,"text-anchor":"end"},String(endYear));
  return svg;
}
function renderForecastVisual(q){
  const svg=drawForecastChart(q);$("missionVisual").append(svg);
  const form=document.createElement("div");form.className="forecast-form";
  const sliderMax=q.sliderMax??(q.metric==="cmr"?1.2:2.0);
  const lastValue=q.history.at(-1).value;
  if(game.guess1===null)game.guess1=lastValue;
  if(game.guess2===null)game.guess2=lastValue;
  [q.actual[0].year,q.actual[1].year].forEach((year,index)=>{
    const valueId=index===0?"guess1":"guess2";
    const outputId=index===0?"guessValue1":"guessValue2";
    const group=document.createElement("div");group.className="forecast-control";
    const heading=document.createElement("div");heading.className="forecast-control-head";
    const label=document.createElement("label");label.htmlFor=valueId;label.textContent=`${year} 年預測值`;
    const output=document.createElement("output");output.id=outputId;output.className="forecast-value";output.textContent=fmt(index===0?game.guess1:game.guess2);
    heading.append(label,output);
    const slider=document.createElement("input");slider.type="range";slider.className="forecast-slider";slider.id=valueId;slider.min="0";slider.max=String(sliderMax);slider.step=String(q.sliderStep??.001);slider.value=String(index===0?game.guess1:game.guess2);slider.disabled=game.locked;
    slider.setAttribute("aria-label",`${year} 年${q.metricLabel}預測值`);
    slider.addEventListener("input",()=>{
      const next=Number(slider.value);
      if(index===0)game.guess1=next;else game.guess2=next;
      output.textContent=fmt(next);
    });
    const scale=document.createElement("div");scale.className="forecast-scale";
    const min=document.createElement("span");min.textContent="0";
    const max=document.createElement("span");max.textContent=`${sliderMax.toFixed(1)} ${q.unit}`;
    scale.append(min,max);
    group.append(heading,slider,scale);form.append(group);
  });
  const submit=document.createElement("button");submit.className="forecast-submit";submit.id="submitForecast";submit.textContent=game.locked?"已提交預測":"確認預測";submit.disabled=game.locked;submit.addEventListener("click",submitForecast);form.append(submit);
  const note=document.createElement("p");note.className="forecast-slider-note";note.textContent=`拖曳滑桿調整兩個年份的估計值，數值單位為 ${q.unit}。滑桿起始位置以最近一期觀測值作為參考。`;
  form.append(note);
  $("missionVisual").append(form);
}

function drawForecastChart(q){
  const W=540,H=175,L=38,R=12,T=12,B=28;
  const hist=q.history,allYears=[...hist.map(x=>x.year),...q.actual.map(x=>x.year)];
  const vals=[...hist.map(x=>x.value),...(game.locked?q.actual.map(x=>x.value):[])];const pad=Math.max((Math.max(...vals)-Math.min(...vals))*.15,.12);const min=Math.max(0,Math.min(...vals)-pad),max=Math.max(...vals)+pad;
  const x=i=>L+i*(W-L-R)/Math.max(1,allYears.length-1),y=v=>T+(max-v)*(H-T-B)/(max-min||1);
  const svg=svgEl("svg",{viewBox:`0 0 ${W} ${H}`,class:"mini-chart",role:"img","aria-label":"歷史預測題的已知資料趨勢"});
  for(let i=0;i<=3;i++){const v=min+(max-min)*i/3,yy=y(v);append(svg,"line",{x1:L,x2:W-R,y1:yy,y2:yy,stroke:"#45675a","stroke-width":1});append(svg,"text",{x:L-6,y:yy+3,"text-anchor":"end",fill:"#b9cec1","font-size":9},v.toFixed(2));}
  const historyPoints=hist.map((row,i)=>`${x(i)},${y(row.value)}`).join(" ");
  append(svg,"polyline",{points:historyPoints,fill:"none",stroke:"#e7c27e","stroke-width":2.7,"stroke-linecap":"round","stroke-linejoin":"round"});
  hist.forEach((row,i)=>{const c=append(svg,"circle",{cx:x(i),cy:y(row.value),r:3.3,fill:"#e7c27e"});append(c,"title",{},`${row.year}：${fmt(row.value)}`);append(svg,"text",{x:x(i),y:H-8,"text-anchor":"middle",fill:"#b9cec1","font-size":9},String(row.year));});
  const last=hist.length-1;
  append(svg,"line",{x1:x(last),x2:x(last+2),y1:y(hist.at(-1).value),y2:y(hist.at(-1).value),stroke:"#d28a4b","stroke-width":2,"stroke-dasharray":"5 5"});
  q.actual.forEach((row,i)=>{const py=game.locked?y(row.value):y(hist.at(-1).value);append(svg,"circle",{cx:x(last+i+1),cy:py,r:7,fill:game.locked?"#d28a4b":"#18382f",stroke:"#d28a4b","stroke-width":2});append(svg,"text",{x:x(last+i+1),y:H-8,"text-anchor":"middle",fill:"#e9c18a","font-size":9},String(row.year));append(svg,"text",{x:x(last+i+1),y:game.locked?Math.max(10,py-12):(T+H-B)/2,"text-anchor":"middle",fill:"#e9c18a","font-size":game.locked?11:18,"font-weight":700},game.locked?fmt(row.value,2):"?");});
  return svg;
}
function submitGameChoice(choiceKey){
  if(game.locked||!game.q||game.q.type==="forecast")return;
  game.choice=choiceKey;
  const unlockRegion=["density","spatial"].includes(game.q.type)?null:(game.q.county||game.q.correct);
  finishGameQuestion(choiceKey===game.q.correct,unlockRegion);
}
function submitForecast(){
  if(game.locked||game.q?.type!=="forecast")return;
  const first=Number($("guess1").value),second=Number($("guess2").value);
  if(![first,second].every(Number.isFinite)){showToast("請先使用滑桿選擇兩個預測值");return;}
  game.guess1=first;game.guess2=second;
  const actual=game.q.actual.map(x=>x.value),guesses=[first,second];
  const playerError=average(actual.map((value,i)=>Math.abs(guesses[i]-value)/Math.max(Math.abs(value),0.01)));
  const last=game.q.history.at(-1).value;
  const baselineError=average(actual.map(value=>Math.abs(last-value)/Math.max(Math.abs(value),0.01)));
  const accuracy=100*clamp(1-playerError/.35,0,1);
  let directionCorrect=0;
  guesses.forEach((guess,i)=>{
    const previousGuess=i===0?last:guesses[i-1];
    const previousActual=i===0?last:actual[i-1];
    const guessDirection=Math.abs(guess-previousGuess)<.008?0:guess>previousGuess?1:-1;
    const actualDirection=Math.abs(actual[i]-previousActual)<.008?0:actual[i]>previousActual?1:-1;
    if(guessDirection===actualDirection)directionCorrect++;
  });
  const directionScore=directionCorrect/2*100;
  const skill=baselineError>.000001?clamp((baselineError-playerError)/baselineError,-1,1):0;
  const skillScore=Math.max(0,skill)*100;
  const rawScore=Math.round(accuracy*.65+directionScore*.15+skillScore*.20);
  const score=Math.max(0,rawScore-(game.hint?20:0));
  game.forecastResult={playerError,baselineError,score,rawScore,actual,guesses};
  finishGameQuestion(score>=60,game.q.county,score);
}

function finishGameQuestion(correct,county,customScore=null){
  game.locked=true;
  game.history.push(Boolean(correct));
  game.streak=correct?game.streak+1:0;
  game.bestStreak=Math.max(game.bestStreak,game.streak);
  if(customScore!==null){game.earned=customScore;}
  else{game.earned=correct?100-(game.hint?20:0)+Math.min(40,(game.streak-1)*10):0;}
  game.score+=game.earned;passport.xp+=game.earned;
  if(correct&&COUNTIES.includes(county))unlockCounty(county);
  savePassport();
  renderGame();
}
function showGameResult(q){
  const box=$("missionFeedback");box.hidden=false;box.classList.toggle("miss",!game.history.at(-1));
  const title=document.createElement("strong");
  const correct=game.history.at(-1);
  title.textContent=correct?`答對了！ +${game.earned} XP`:"再接再厲！";
  const text=document.createElement("span");
  if(["change","density","spatial"].includes(q.type)){text.textContent=pGameExplanation(q);}
  else if(q.type==="map"){
    const answer=q.candidates.find(x=>x.county===q.correct);
    text.textContent=q.correct+" 的"+(isResearchMetric(q.metric)?"縣內鄉鎮":"")+q.metricLabel+(isResearchMetric(q.metric)?"平均":"")+"為 "+fmt(answer.value,2)+" "+q.unit+"，在候選縣市中最高。";
  }else if(q.type==="duel"){
    const unit=q.metric==="cmr"?"‰／月":"名子女／婦女";
    const details=q.candidates.map(c=>`${c.label||c.county}：${signed(c.delta)} ${unit}（絕對變動 ${fmt(c.abs)}）`).join("；");
    const answer=q.candidates.find(c=>(c.id||c.county)===q.correct);
    text.textContent=`${details}。${answer?.label||answer?.county} 的絕對變動幅度較大。`;
  }else{
    const result=game.forecastResult;
    text.textContent=`你的預測：${q.actual.map((r,i)=>`${r.year} 年 ${fmt(result.guesses[i])}`).join("、")}；實際值：${q.actual.map(r=>`${r.year} 年 ${fmt(r.value)}`).join("、")}；平均相對誤差 ${fmt(result.playerError*100,1)}%，前一年延續法誤差 ${fmt(result.baselineError*100,1)}%。本題得分 ${result.score}/100。`;
  }
  box.replaceChildren(title,text);
  $("hintBtn").hidden=true;
  $("nextRound").hidden=false;
  $("nextRound").textContent=game.round===game.totalRounds-1?"查看任務成果":"下一回合";
  $("inspectResult").hidden=false;
}
function renderGameEnd(){
  const correct=game.history.filter(Boolean).length;
  $("endTitle").textContent=correct===5?"完美探索！":correct>=3?"優秀的空間觀察員":"每一輪都是新線索";
  const names={mixed:"混合探險",map:"地圖尋寶",duel:"時空對決",forecast:"歷史預測",change:"婚姻變遷",density:"城鄉對決",spatial:"空間偵探"};
  $("endMessage").textContent="你完成了"+names[game.mode]+"。觀察真實人口資料，並從不同地區理解婚育變遷。";
  $("endScore").textContent=String(game.score);
  $("endCorrect").textContent=`${correct} / ${game.totalRounds}`;
  $("endStreak").textContent=String(game.bestStreak);
}

// Start the interactive site only after the real data and map have loaded.
init().then(()=>{if(DATA)setupGameEventsOnce();});
