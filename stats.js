"use strict";
// Annual rates are calculated from additive age-specific numerators and exposures.
const AGE_BANDS=["15_19","20_24","25_29","30_34","35_39","40_44","45_49"];
const TOWNSHIP_FIELDS=["county","township","year","marriage_count","population",...AGE_BANDS.flatMap(a=>["births_"+a,"female_"+a])];
function fitPreTrend(rows) {
 const sample=rows.filter(r=>r.year>=2015&&r.year<=2019&&Number.isFinite(r.tfr));
 if(new Set(sample.map(r=>r.year)).size<3)return null;
 const n=sample.length, mx=sample.reduce((s,r)=>s+r.year-2015,0)/n, my=sample.reduce((s,r)=>s+r.tfr,0)/n;
 const denominator=sample.reduce((s,r)=>s+(r.year-2015-mx)**2,0);
 if(!denominator)return null;
 const b=sample.reduce((s,r)=>s+(r.year-2015-mx)*(r.tfr-my),0)/denominator,a=my-b*mx;
 return year=>{const value=a+b*(year-2015);return Number.isFinite(value)&&value>=0?value:null};
}
function addPredictions(rows){
 const groups=new Map(),methods=new Map();
 for(const row of rows){const key=row.county;if(!groups.has(key))groups.set(key,[]);groups.get(key).push({...row})}
 for(const [key,group] of groups){
  const external=group.some(r=>Number.isFinite(r.predicted_tfr));
  const fit=external||group.some(r=>r.varyingCoverage)?null:fitPreTrend(group);
  methods.set(key,external?"external":fit?"linear":"insufficient");
  if(!external)for(const r of group)r.predicted_tfr=r.year>=2020&&fit?fit(r.year):null;
 }
 return {rows:[...groups.values()].flat(),methods};
}
function aggregateTownships(rows){
 const counties=new Map(),national=new Map();
 function accumulate(map,key,county,row){
  if(!map.has(key))map.set(key,{county,year:row.year,marriage_count:0,population:0,births:AGE_BANDS.map(()=>0),female:AGE_BANDS.map(()=>0),townships:new Set(),counties:new Set()});
  const v=map.get(key);v.marriage_count+=row.marriage_count;v.population+=row.population;v.townships.add(row.county+"|"+row.township);v.counties.add(row.county);
  AGE_BANDS.forEach((a,i)=>{v.births[i]+=row["births_"+a];v.female[i]+=row["female_"+a]});
 }
 for(const r of rows){accumulate(counties,r.county+"|"+r.year,r.county,r);accumulate(national,r.year,"匯入範圍",r)}
 function rate(v){return {county:v.county,year:v.year,tfr:v.female.every(x=>x>0)?5*v.births.reduce((s,b,i)=>s+b/v.female[i],0):null,marriage_rate:v.population>0?1000*v.marriage_count/v.population:null,predicted_tfr:null,townCount:v.townships.size,countyCount:v.counties.size,coverage:[...v.townships].sort().join(";")}}
 const countyRows=[...counties.values()].map(rate);
 const nationalRows=[...national.values()].map(rate);
 // A single trend line must not confound changes in rates with changes in coverage.
 for(const group of [...new Set(countyRows.map(r=>r.county))].map(c=>countyRows.filter(r=>r.county===c)).concat([nationalRows])){
  if(new Set(group.map(r=>r.coverage)).size>1)for(const r of group)r.varyingCoverage=true;
 }
 return {countyRows,nationalRows};
}
