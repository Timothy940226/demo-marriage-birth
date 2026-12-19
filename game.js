"use strict";
(() => {
 const letters=["A","B","C","D"], totalRounds=5, storageKey="wenlab-atlas-passport-v2";
 const levels=[{min:0,name:"新手調查員"},{min:300,name:"地方觀察員"},{min:800,name:"空間分析師"},{min:1600,name:"資深地理學家"},{min:3000,name:"人口地理探險家"}];
 const modeNames={mixed:"混合探險",map:"地圖尋寶",duel:"時空對決",forecast:"時間預測"};
 const locs={"臺北市":[121.56,25.06],"新北市":[121.64,24.95],"基隆市":[121.74,25.14],"桃園市":[121.23,24.96],"新竹市":[120.96,24.80],"新竹縣":[121.09,24.66],"苗栗縣":[120.91,24.40],"臺中市":[120.91,24.19],"彰化縣":[120.43,23.99],"南投縣":[120.95,23.77],"雲林縣":[120.40,23.71],"嘉義市":[120.45,23.48],"嘉義縣":[120.66,23.44],"臺南市":[120.30,23.16],"高雄市":[120.62,23.02],"屏東縣":[120.74,22.39],"宜蘭縣":[121.63,24.58],"花蓮縣":[121.39,23.67],"臺東縣":[121.02,22.80]};
 const insetLocs={"連江縣":[61,245],"澎湖縣":[104,355],"金門縣":[64,450]};
 const game={mode:"mixed",round:0,score:0,streak:0,bestStreak:0,history:[],q:null,hint:false,locked:false,choice:null,correct:null,earned:0,guess:null,resultCounty:null,used:new Set()};
 let passport={xp:0,unlocked:[]}, toastTimer=null;
 const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
 const pick=a=>a[Math.floor(Math.random()*a.length)];
 const finite=Number.isFinite;
 const relativeError=(guess,actual)=>Math.abs(guess-actual)/Math.abs(actual);
 const setText=(id,t)=>{$(id).textContent=t};
 function getPassport(){if(!state.demo)return {xp:0,unlocked:[]};try{const p=JSON.parse(localStorage.getItem(storageKey)||"null");if(p&&finite(p.xp)&&p.xp>=0&&Array.isArray(p.unlocked))return {xp:Math.floor(p.xp),unlocked:[...new Set(p.unlocked.filter(x=>names.includes(x)))]}}catch{}return {xp:0,unlocked:[]}}
 function savePassport(){if(state.demo){try{localStorage.setItem(storageKey,JSON.stringify(passport))}catch{}}renderPassport()}
 function renderPassport(){let current=levels.filter(l=>l.min<=passport.xp).at(-1),next=levels.find(l=>l.min>passport.xp);setText("levelLabel",current.name);setText("totalXP",passport.xp.toLocaleString());setText("unlockedCount",passport.unlocked.length+" / "+names.length);$("xpBar").style.width=(next?Math.round(100*(passport.xp-current.min)/(next.min-current.min)):100)+"%";$("xpBar").title=next?"距離 "+next.name+" 還有 "+(next.min-passport.xp)+" XP":"已達最高等級";}
 function toast(msg){clearTimeout(toastTimer);setText("gameToast",msg);$("gameToast").hidden=false;toastTimer=setTimeout(()=>$("gameToast").hidden=true,2400)}
 function unlock(county,notify=true){if(!county||!names.includes(county)||passport.unlocked.includes(county))return;passport.unlocked.push(county);savePassport();if(notify)toast("探索印章："+county)}
 function passportGrid(){const p=$("passportGrid");p.replaceChildren();for(const c of names){const stamp=document.createElement("div"),symbol=document.createElement("span");stamp.className="stamp"+(passport.unlocked.includes(c)?" unlocked":"");symbol.textContent=passport.unlocked.includes(c)?"✦":"◇";stamp.append(symbol,document.createTextNode(c));p.append(stamp)}}
 function regionPoint(c){if(insetLocs[c])return insetLocs[c];if(locs[c]){let [lon,lat]=locs[c];return [190+(lon-119.96)*130,16+(25.4-lat)*143]}return [245,245]}
 function displayValue(v,m){return format(v,m,m==="shock")+(m==="marriage_rate"?"‰":"")}
 function changeValue(v,m){return (v>0?"+":"")+v.toFixed(2)+(m==="marriage_rate"?"‰":"")}
 function makeMapQuestion(){
  let entries=[];for(const y of yearList){for(const m of ["tfr","marriage_rate","shock"]){const rows=shuffle(names.map(c=>({county:c,value:val(rec(c,y),m)})).filter(x=>finite(x.value)));let seen=new Set(),distinct=rows.filter(x=>{const k=x.value.toFixed(2);if(seen.has(k))return false;seen.add(k);return true});if(distinct.length>=2)entries.push({year:y,metric:m,candidates:distinct.slice(0,4)})}}
  if(!entries.length)return null;
  let item=pick(entries),correct=[...item.candidates].sort((a,b)=>b.value-a.value)[0],low=[...item.candidates].sort((a,b)=>a.value-b.value)[0];return {type:"map",...item,correct:correct.county,low:low.county,hint:"已排除 "+low.county+"。"+item.year+" 年"+metadata[item.metric].name+"為 "+displayValue(low.value,item.metric)+"。",key:"map-"+item.year+"-"+item.metric+"-"+item.candidates.map(x=>x.county).sort().join("|")};
 }
 function makeDuelQuestion(){
  if(yearList.length<2)return null;
  const pairs=[];
  for(let i=0;i<yearList.length-1;i++)for(let j=i+1;j<yearList.length;j++){
   if(j-i>0){let y0=yearList[i],y1=yearList[j],both=names.filter(c=>rec(c,y0)&&rec(c,y1));if(both.length>=2)pairs.push({y0,y1,both})}}
  for(const {y0,y1,both} of shuffle(pairs)){
   const m=pick(["tfr","marriage_rate"]),rows=shuffle(both).map(c=>{const start=val(rec(c,y0),m),end=val(rec(c,y1),m);return {county:c,start,end,value:end-start}}).filter(x=>finite(x.start)&&finite(x.end));
   if(rows.length<2)continue;const a=rows[0],b=rows.slice(1).find(r=>Math.abs(r.value).toFixed(2)!==Math.abs(a.value).toFixed(2));if(!b)continue;
   const candidates=shuffle([a,b]),correct=candidates.reduce((w,r)=>Math.abs(w.value)>Math.abs(r.value)?w:r);
   return {type:"duel",metric:m,year:y1,y0,y1,candidates,correct:correct.county,hint:"已顯示兩個縣市的趨勢線（相同縱軸尺度）。比較前後差值的絕對值。",key:"duel-"+y0+"-"+y1+"-"+m+"-"+candidates.map(x=>x.county).sort().join("|")};
  }return null;
 }
 function makeForecastQuestion(){
  let entries=[];for(const c of names){let rows=data.filter(r=>r.county===c&&finite(r.tfr)).sort((a,b)=>a.year-b.year);for(let i=3;i<rows.length;i++){let hist=rows.slice(Math.max(0,i-5),i),actual=Number(rows[i].tfr.toFixed(2));if(actual>0)entries.push({county:c,year:rows[i].year,actual,hist})}}
  if(!entries.length)return null;
  const e=pick(entries),[lo,hi]=getDomain("tfr");let min=Math.max(0,Math.floor((lo-.1)*10)/10),max=Math.ceil((hi+.1)*10)/10,guess=Math.max(min,Math.min(max,Number(e.hist.at(-1).tfr.toFixed(2))));let avg=(e.hist.at(-1).tfr-e.hist[0].tfr)/(e.hist.at(-1).year-e.hist[0].year||1);
  return {type:"forecast",...e,metric:"tfr",candidates:[{county:e.county}],min,max,guess,tolerance:.10,hint:"最近一個已知年份是 "+e.hist.at(-1).year+" 年，總生育率 "+e.hist.at(-1).tfr.toFixed(2)+"。圖中的過去資料平均每年變化 "+(avg>=0?"+":"")+avg.toFixed(2)+"；可用作推測線索，但不是正式預測模型。",key:"forecast-"+e.county+"-"+e.year};
 }
 const makers={map:makeMapQuestion,duel:makeDuelQuestion,forecast:makeForecastQuestion};
 const mixOrder=["map","duel","forecast","map","duel"];
 function generateQuestion(){
  const wanted=game.mode==="mixed"?mixOrder[game.round%mixOrder.length]:game.mode;
  let q=null;for(const type of (game.mode==="mixed"?[wanted,...Object.keys(makers).filter(t=>t!==wanted)]:[wanted])){
   for(let attempt=0;attempt<8;attempt++){const test=makers[type]();if(!test)break;q=test;if(!game.used.has(test.key))break}
   if(q)break;
  }
  if(q)game.used.add(q.key);return q;
 }
 function startGame(mode=game.mode){Object.assign(game,{mode,round:0,score:0,streak:0,bestStreak:0,history:[],q:null,hint:false,locked:false,choice:null,correct:null,earned:0,guess:null,resultCounty:null,used:new Set()});document.querySelectorAll(".mode-card").forEach(b=>{let yes=b.dataset.mode===mode;b.classList.toggle("chosen",yes);b.setAttribute("aria-pressed",yes?"true":"false")});newQuestion()}
 function newQuestion(){game.q=generateQuestion();game.hint=false;game.locked=false;game.choice=null;game.correct=null;game.earned=0;game.resultCounty=null;game.guess=game.q?.guess??null;renderGame()}
 function renderGame(){
  renderPassport();setText("gameDataLabel",state.demo?"使用合成示範資料 · 非實證結果":"使用本次匯入的資料 · 未經驗證");
  $("roundLabel").textContent="第 "+Math.min(game.round+1,totalRounds)+" / "+totalRounds+" 回合";
  $("roundPips").replaceChildren();for(let i=0;i<totalRounds;i++){const pip=document.createElement("i");pip.className=game.history[i]===true?"correct":game.history[i]===false?"wrong":i===game.round?"current":"";$("roundPips").append(pip)}
  setText("runScore",game.score);$("streak").innerHTML=game.streak+" <i>✦</i>";
  const done=game.round>=totalRounds;$("playArea").hidden=done;$("endArea").hidden=!done;
  if(done){let correct=game.history.filter(Boolean).length;setText("endTitle",correct===5?"完美探索！":correct>=3?"優秀的空間觀察員":"每一輪都是新線索");setText("endMessage","你完成了 "+modeNames[game.mode]+"。再試一次，或切換到其他任務練習不同的讀圖能力。");setText("endScore",game.score);setText("endCorrect",correct+" / "+totalRounds);setText("endStreak",game.bestStreak);return}
  const q=game.q;$("playArea").dataset.type=q?.type??"none";$("missionVisual").replaceChildren();$("answerOptions").replaceChildren();$("missionFeedback").hidden=true;$("hintPanel").hidden=true;$("nextRound").hidden=true;$("inspectResult").hidden=true;$("hintBtn").disabled=false;$("hintBtn").hidden=false;
  if(!q){setText("missionType","缺少可用資料");setText("missionWorth","");setText("missionQuestion","目前無法產生讀圖任務");setText("missionDescription","此資料集未滿足所選任務的資料需求。試試其他任務模式，或匯入包含更多縣市與年份的 CSV 資料。");$("hintBtn").hidden=true;drawGameMap();return}
  setText("missionType",modeNames[q.type]);setText("missionWorth",game.hint?"+80 XP 起":"+100 XP 起");
  if(q.type==="map"){setText("missionQuestion",q.year+" 年，哪個縣市的"+metadata[q.metric].name+"最高？");setText("missionDescription","觀察任務地圖的色階，在標示的候選縣市中選出最高者。");renderChoices(q)}
  if(q.type==="duel"){setText("missionQuestion",q.y0+"–"+q.y1+" 年，哪個縣市的"+metadata[q.metric].name+"變動幅度更大？");setText("missionDescription",game.hint||game.locked?"比較兩條相同尺度的趨勢線，選出前後差值的絕對值較大者。":"先憑判斷選擇縣市；按下提示才會顯示趨勢線。");if(game.hint||game.locked)renderDuel(q);renderChoices(q)}
  if(q.type==="forecast"){setText("missionQuestion","你能猜中 "+q.county+" "+q.year+" 年的總生育率嗎？");setText("missionDescription","觀察已知年份的趨勢，再用滑桿推測隱藏年份；相對誤差不超過 10% 就算答對。");renderForecast(q)}
  if(game.hint){$("hintPanel").hidden=false;setText("hintPanel",q.hint);$("hintBtn").disabled=true}
  if(game.locked)showResult(q);
  drawGameMap();
 }
 function renderChoices(q){
  const box=$("answerOptions");
  q.candidates.forEach((c,i)=>{
   if(q.type==="map"&&game.hint&&!game.locked&&c.county===q.low)return;
   const b=document.createElement("button"),l=document.createElement("span"),n=document.createElement("span"),v=document.createElement("span");b.className="answer-btn";l.className="answer-letter";l.textContent=letters[i];n.className="answer-name";n.textContent=c.county;v.className="answer-value";
   if(game.locked){b.disabled=true;l.textContent=c.county===q.correct?"✓":c.county===game.choice?"×":letters[i];if(c.county===q.correct)b.classList.add("right");else if(c.county===game.choice)b.classList.add("incorrect");v.textContent=q.type==="duel"?changeValue(c.value,q.metric):displayValue(c.value,q.metric)}
   else b.onclick=()=>submitChoice(c.county);
   b.append(l,n,v);box.append(b);
  });
 }
 function submitChoice(c){if(game.locked||!game.q||game.q.type==="forecast"||(game.q.type==="map"&&game.hint&&game.q.low===c)||!game.q.candidates.some(x=>x.county===c))return;game.choice=c;game.resultCounty=game.q.correct;finishQuestion(c===game.q.correct)}
 function submitForecast(){if(game.locked||game.q?.type!=="forecast")return;game.resultCounty=game.q.county;let error=relativeError(game.guess,game.q.actual);finishQuestion(error<=game.q.tolerance+1e-8)}
 function finishQuestion(correct){game.locked=true;game.correct=correct;game.history.push(correct);game.streak=correct?game.streak+1:0;game.bestStreak=Math.max(game.streak,game.bestStreak);game.earned=correct?100-(game.hint?20:0)+Math.min(40,(game.streak-1)*10):0;game.score+=game.earned;passport.xp+=game.earned;if(correct)unlock(game.resultCounty);savePassport();renderGame();}
 function showResult(q){
  const res=$("missionFeedback");res.hidden=false;res.classList.toggle("miss",!game.correct);let message="";
  if(q.type==="map"){const a=q.candidates.find(x=>x.county===q.correct);message=q.correct+" 的"+metadata[q.metric].name+"是 "+displayValue(a.value,q.metric)+"，在候選縣市中最高。"}
  if(q.type==="duel"){let parts=q.candidates.map(c=>c.county+"："+changeValue(c.value,q.metric));message=q.correct+" 的絕對變動幅度較大。"+parts.join("；")+"。"}
  if(q.type==="forecast"){let e=(relativeError(game.guess,q.actual)*100).toFixed(2);message="你的推測："+game.guess.toFixed(2)+"；資料值："+q.actual.toFixed(2)+"；相對誤差："+e+"%（容許 10%）。"}
  let b=document.createElement("strong");b.textContent=game.correct?"答對了！ +"+game.earned+" XP":"再接再厲！";if(game.correct&&game.streak>1)b.textContent+=" · "+game.streak+" 連勝";res.replaceChildren(b,document.createTextNode(message));$("hintBtn").hidden=true;$("nextRound").hidden=false;setText("nextRound",game.round===totalRounds-1?"查看任務成果":"下一回合");$("inspectResult").hidden=false;
 }
 function renderDuel(q){
  const box=document.createElement("div");box.className="duel-visual";const histories=q.candidates.map(c=>yearList.filter(y=>y>=q.y0&&y<=q.y1).map(year=>({year,value:val(rec(c.county,year),q.metric)})));let vals=histories.flatMap(h=>h.map(r=>r.value)).filter(finite),lo=Math.min(...vals),hi=Math.max(...vals),pad=(hi-lo||.1)*.2;lo-=pad;hi+=pad;const py=v=>18+(hi-v)/(hi-lo)*65;
  q.candidates.forEach((c,i)=>{const cell=document.createElement("div");cell.className="duel-cell";let label=document.createElement("b");label.textContent=letters[i]+" · "+c.county;cell.append(label);const svg=svgEl("svg",{viewBox:"0 0 150 113",role:"img","aria-label":c.county+" 前後變化趨勢"});for(let t=0;t<=3;t++){let y=18+t*65/3;add(svg,"line",{x1:13,x2:137,y1:y,y2:y,class:"mini-grid"})}
   let d="",prior=false;for(const r of histories[i]){if(!finite(r.value)){prior=false;continue}const px=23+(r.year-q.y0)/(q.y1-q.y0)*104;d+=(prior?"L":"M")+px+" "+py(r.value)+" ";prior=true}add(svg,"path",{d,class:"mini-line",fill:"none"});for(const [x,v,yr] of [[23,c.start,q.y0],[127,c.end,q.y1]]){add(svg,"circle",{cx:x,cy:py(v),r:4,class:"mini-point"});add(svg,"text",{x,y:104,"text-anchor":"middle",class:"mini-text"},yr);if(game.locked)add(svg,"text",{x,y:py(v)-8,"text-anchor":"middle",class:"mini-text"},v.toFixed(2));}cell.append(svg);box.append(cell)})
  $("missionVisual").append(box);
 }
 function renderForecast(q){
  let box=document.createElement("div");box.className="trend-preview";let s=svgEl("svg",{viewBox:"0 0 320 143",role:"img","aria-label":"隱藏年份的總生育率時間序列"});let all=[...q.hist.map(r=>r.tfr),game.guess];if(game.locked)all.push(q.actual);let lo=Math.max(0,Math.min(...all)-.08),hi=Math.max(...all)+.08,first=q.hist[0].year,x=yr=>38+(yr-first)/(q.year-first||1)*263,y=v=>111-(v-lo)/(hi-lo||1)*91;
  for(let t=0;t<4;t++){let v=lo+(hi-lo)*t/3;add(s,"line",{x1:38,x2:301,y1:y(v),y2:y(v),class:"mini-grid"});add(s,"text",{x:31,y:y(v)+3,"text-anchor":"end",class:"mini-text"},v.toFixed(2))}
  let line=q.hist.map((r,i)=>(i?"L":"M")+x(r.year)+" "+y(r.tfr)).join(" ");add(s,"path",{d:line,fill:"none",stroke:"#a9e0b7","stroke-width":3,"stroke-linejoin":"round"});
  q.hist.forEach((r,i)=>{add(s,"circle",{cx:x(r.year),cy:y(r.tfr),r:3,fill:"#bde3bd"});if(i===0||i===q.hist.length-1||q.hist.length<=3)add(s,"text",{x:x(r.year),y:131,"text-anchor":"middle",class:"mini-text"},r.year)});
  let last=q.hist.at(-1);add(s,"line",{x1:x(last.year),x2:x(q.year),y1:y(last.tfr),y2:y(game.guess),stroke:"#f1c97e","stroke-width":2.5,"stroke-dasharray":"5 4"});add(s,"circle",{cx:x(q.year),cy:y(game.guess),r:5,fill:"#f1c97e",stroke:"#253f35","stroke-width":1});add(s,"text",{x:x(q.year),y:131,"text-anchor":"middle",class:"mini-text"},q.year);add(s,"text",{x:x(q.year)-7,y:y(game.guess)-9,"text-anchor":"end",fill:"#f1ce8b","font-size":11},"推測 "+game.guess.toFixed(2));
  if(game.locked){add(s,"line",{x1:x(last.year),x2:x(q.year),y1:y(last.tfr),y2:y(q.actual),stroke:"#a3dfb1","stroke-width":3});add(s,"circle",{cx:x(q.year),cy:y(q.actual),r:5,fill:"#a3dfb1",stroke:"#173a2a","stroke-width":1});add(s,"text",{x:x(q.year)-7,y:y(q.actual)+14,"text-anchor":"end",fill:"#a3dfb1","font-size":11},"資料 "+q.actual.toFixed(2))}
  box.append(s);$("missionVisual").replaceChildren(box);
  if(!$("answerOptions").querySelector(".forecast-controls")){let form=document.createElement("div");form.className="forecast-controls";let l=document.createElement("label");l.htmlFor="guessRange";let score=document.createElement("strong");score.id="guessNumber";score.textContent=game.guess.toFixed(2);l.append("我的預測",score);let slider=document.createElement("input");slider.id="guessRange";slider.type="range";slider.min=q.min;slider.max=q.max;slider.step=".01";slider.value=game.guess;slider.disabled=game.locked;slider.oninput=e=>{game.guess=Number(e.target.value);score.textContent=game.guess.toFixed(2);renderForecast(q)};let rng=document.createElement("div");rng.className="forecast-range";for(let v of [q.min,q.max]){let sp=document.createElement("span");sp.textContent=v.toFixed(2);rng.append(sp)}let submit=document.createElement("button");submit.className="game-primary";submit.textContent=game.locked?"預測已提交":"提交預測";submit.disabled=game.locked;submit.onclick=submitForecast;form.append(l,slider,rng,submit);$("answerOptions").append(form)}
 }
 function drawGameMap(){
  let q=game.q,regions=$("gameRegions"),markers=$("gameMarkers"),ins=$("gameMapInsets");regions.replaceChildren();markers.replaceChildren();ins.replaceChildren();
  for(const [x,y,w,h,l] of [[12,203,145,105,"連江"],[12,310,145,110,"澎湖"],[12,422,145,95,"金門"]]){add(ins,"rect",{x,y,width:w,height:h,rx:7,class:"game-inset"});add(ins,"text",{x:x+7,y:y+h-8,class:"game-inset-label"},l+"分圖")}
  if(!q){setText("gameMapTitle","待載入資料");setText("gameMapYear","—");setText("gameMapLegend","請匯入資料後開始探索。");return}
  setText("gameMapYear",q.type==="duel"?q.y0+"–"+q.y1:q.year);setText("gameMapTitle",q.type==="map"?metadata[q.metric].name+"地圖":q.type==="duel"?"對決區域":"預測區域");
  const selected=new Map(q.candidates.map((c,i)=>[c.county,{...c,i}]).filter(([c])=>!(q.type==="map"&&game.hint&&!game.locked&&c===q.low)));
  for(const f of geography){let candidate=selected.get(f.name);let cls="game-region"+(candidate?" candidate":"");if(game.locked&&q.type!=="forecast"){if(f.name===q.correct)cls+=" correct-region";else if(f.name===game.choice)cls+=" wrong-region";}
   const path=add(regions,"path",{d:f.path,class:cls,"data-county":f.name});
   if(candidate){path.style.fill=q.type==="map"?color(candidate.value,q.metric):q.type==="duel"?(candidate.i===0?"#84a96e":"#daac70"):"#86cda1";if(!game.locked&&q.type!=="forecast"){path.setAttribute("tabindex","0");path.setAttribute("role","button");path.setAttribute("aria-label",f.name);path.onclick=()=>submitChoice(f.name);path.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();submitChoice(f.name)}}}}
  }
  if(geography.length)for(const [c,option] of selected){const [x,y]=regionPoint(c),mark=add(markers,"g",{class:"map-marker"+(game.locked&&c===q.correct?" correct-mark":game.locked&&c===game.choice?" wrong-mark":""),transform:"translate("+x+" "+y+")"});add(mark,"circle",{r:11});add(mark,"text",{y:1},q.type==="forecast"?"✦":letters[option.i]);if(!game.locked&&q.type!=="forecast"){mark.addEventListener("click",()=>submitChoice(c));mark.setAttribute("aria-label",c);mark.setAttribute("role","button");mark.setAttribute("tabindex","0");mark.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();submitChoice(c)}}}}
  add(markers,"text",{x:466,y:28,"text-anchor":"middle",class:"game-inset-label"},"N");add(markers,"path",{d:"M466 34 L460 49 L466 45 L472 49Z",fill:"#b3c9b0"});
  const legend=$("gameMapLegend");legend.replaceChildren();if(q.type==="map"){let [lo,hi]=getDomain(q.metric),span=document.createElement("span"),bar=document.createElement("i"),end=document.createElement("span");span.textContent="低 "+lo.toFixed(1);end.textContent=hi.toFixed(1)+" 高";bar.className="map-gradient"+(q.metric==="shock"?" diverging":"");legend.append(span,bar,end)}else legend.textContent=q.type==="duel"?"A / B 為本回合比較縣市":"✦ 為本回合的預測地區";
 }
 $("hintBtn").onclick=()=>{if(game.locked||game.hint||!game.q)return;game.hint=true;renderGame()};
 $("nextRound").onclick=()=>{if(!game.locked)return;game.round++;if(game.round>=totalRounds)renderGame();else newQuestion()};
 $("restartGame").onclick=()=>startGame();
 $("replayGame").onclick=()=>startGame();
 $("inspectResult").onclick=()=>{if(!game.q||!game.locked)return;state.year=game.q.year;state.metric=game.q.metric;$("metric").value=state.metric;chooseCounty(game.resultCounty)};
 $("gotoResearch").onclick=()=>switchTab("overview");
 $("openData").onclick=()=>switchTab("data");
 $("passportOpen").onclick=()=>{passportGrid();$("passportDialog").showModal()};
 $("passportClose").onclick=()=>$("passportDialog").close();
 $("resetPassport").onclick=()=>{if(!confirm("清除目前累積 XP 及探索印章？"))return;passport={xp:0,unlocked:[]};savePassport();passportGrid();toast("探索護照已重設")};
 document.querySelectorAll(".mode-card").forEach(b=>b.onclick=()=>startGame(b.dataset.mode));
 // Keep the existing research tabs, data import and shared dataset intact.
 const originalSwitch=switchTab,originalDraw=drawMap,originalLoad=load,originalChoose=chooseCounty;
 switchTab=function(t){originalSwitch(t);if(t==="adventure")renderGame()};
 chooseCounty=function(c){unlock(c);originalChoose(c)};
 drawMap=function(){originalDraw();if(state.tab==="adventure")drawGameMap()};
 load=function(rows,demo){originalLoad(rows,demo);passport=getPassport();startGame(game.mode)};
 $("county").addEventListener("change",e=>unlock(e.target.value));
 document.querySelector(".brand").onclick=e=>{e.preventDefault();switchTab("adventure")};
 passport=getPassport();startGame("mixed");switchTab("adventure");
})();
