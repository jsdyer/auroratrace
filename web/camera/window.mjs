import {sky,sites,weatherURL,clouds,nearest,oval,timing,ground,validCapture,minute} from './model.mjs';
const $=id=>document.getElementById(id);
const places=[$('left'),$('right')];
const NOAA='https://services.swpc.noaa.gov/';
const key='coolcode:auroratrace:camera:1';
const utc=t=>new Date(t).toISOString().slice(0,16).replace('T',' ')+' UTC';
const local=(t,index,date=false)=>new Intl.DateTimeFormat('en-CA',{
  timeZone:sites[index][3],hourCycle:'h23',hour:'2-digit',minute:'2-digit',
  ...(date?{day:'numeric',month:'short',timeZoneName:'short'}:{})
}).format(t);
const deg=n=>n.toFixed(1)+'°';
const el=(parent,tag,text,cls)=>{
  const n=document.createElement(tag);
  if(cls)n.className=cls;
  n.textContent=text;parent.append(n);return n;
};
const masks=[[-1,'Unknown'],[0,'Open to the horizon'],[5,'Blocked below 5°'],[10,'Blocked below 10°'],[20,'Blocked below 20°'],[30,'Blocked below 30°']];
let current=null,kind='',offset=0,generation=0,archive=[];
for(const [i,menu] of places.entries()) {
  sites.forEach(([name],j)=>menu.add(new Option(name,j)));
  menu.value=i;
  menu.onchange=()=>{
    ++generation;current=null;
    $('report').hidden=true;
    $('feedback').textContent='Check the next hour to load this pair.';
    $('refresh').disabled=false;
  };
}
async function request(url) {
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),15000);
  try {
    const r=await fetch(url,{signal:controller.signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
    if(r.ok)return await r.json();
  } catch { /* Each panel handles missing inputs independently. */ }
  finally {clearTimeout(timer)}
  return null;
}
$('refresh').onclick=async()=>{
  const id=++generation, ids=places.map(m=>Number(m.value)),start=Date.now();
  $('feedback').textContent='Checking the oval and hourly cloud forecasts…';
  $('refresh').disabled=true;$('report').hidden=true;
  const first=request(weatherURL(ids[0]));
  const [raw,a,b]=await Promise.all([request(NOAA+'json/ovation_aurora_latest.json'),first,ids[0]===ids[1]?first:request(weatherURL(ids[1]))]);
  if(id!==generation)return;
  show({ids,start,model:oval(raw,ids),weather:[a,b].map(w=>clouds(w,start)),masks:[-1,-1]},'Current check');
};
async function demo(){
  const id=++generation, c=await request('./example.json');
  if(id!==generation)return;
  if(validCapture(c))show(c,'Recorded example');
  else {$('feedback').textContent='Example unavailable. Try checking the next hour.';$('refresh').disabled=false}
}
$('demo').onclick=demo;
function show(c,title){
  ++generation;current=structuredClone(c);kind=title;offset=0;
  $('refresh').disabled=false;
  $('save').disabled=kind!=='Current check';
  $('kp').disabled=!c.model;
  $('feedback').textContent='';
  $('ground').textContent=c.model?'Checks NOAA’s recent ground index when you ask.':'No forecast time to match.';
  $('mode').textContent=title;
  $('range').textContent=utc(c.start).slice(0,-4)+' – '+utc(c.start+60*minute).slice(utc(c.start).slice(0,10)===utc(c.start+60*minute).slice(0,10)?11:0);
  $('slots').replaceChildren();$('pair').replaceChildren();
  for(let m=0;m<=60;m+=10){
    const tick=el($('slots'),'button',m?'+'+m:'0′');
    tick.setAttribute('aria-label',m+' minutes from start');
    tick.onclick=()=>{offset=m;renderSky()};
  }
  c.ids.forEach((index,i)=>{
    places[i].value=index;
    const card=el($('pair'),'article','','site');
    const line=el(card,'div','','row');
    el(line,'h3',sites[index][0]);
    el(line,'div','','local').id='time'+i;
    el(card,'div','','values').id='values'+i;
    const band=el(card,'div','','band');
    el(band,'div','Cloud cover · start to +60 minutes','small');
    const bars=el(band,'div','','bars');
    for(let m=0;m<=60;m+=10){
      const t=c.start+m*minute, value=nearest(c.weather[i],t)?.[1];
      const b=el(bars,'button',value==null?'–':value+'%');
      b.setAttribute('aria-label',local(t,index)+' · '+(value==null?'unknown':value+'% cloud'));
      b.style.setProperty('--cloud',(value??0)+'%');
      b.onclick=()=>{offset=m;renderSky()};
    }
    const label=el(card,'label','Northern view ');
    const select=el(label,'select','');
    masks.forEach(([v,l])=>select.add(new Option(l,v)));
    select.value=c.masks[i];
    select.onchange=()=>{
      current.masks[i]=Number(select.value);
      if(kind==='Current check')$('save').disabled=false;
      renderSky();
    };
    el(card,'p','','hints').id='tips'+i;
  });
  $('report').hidden=false;renderSky();renderOval();updateClock();
}
function renderSky(){
  const {ids,start,weather,masks}=current, t=start+offset*minute;
  Array.from($('slots').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(offset===10*i)));
  $('clock').textContent='Both clocks · '+utc(t);
  const covers=weather.map(a=>nearest(a,t)?.[1]);
  const clearer=covers[0]<covers[1]?0:1;
  const phrase=covers.some(v=>v==null)?'Cloud comparison incomplete.':
    covers[0]===covers[1]?(covers[0]>=80?'Heavy cloud at both viewpoints.':'Both places show the same cloud cover.'):
    sites[ids[clearer]][0]+' has less predicted cloud by '+Math.abs(covers[1]-covers[0])+' percentage points.';
  const dark=ids.map(i=>sky(i,t).sun < -18);
  $('summary').textContent=phrase+' '+(dark.every(Boolean)?'Both skies are astronomically dark.':
    dark.some(Boolean)?'Only '+sites[ids[dark.indexOf(true)]][0]+' has reached astronomical darkness.':'Neither sky is astronomically dark.');
  document.querySelectorAll('.bars').forEach(row=>Array.from(row.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(offset===10*i))));
  ids.forEach((index,i)=>{
    $('time'+i).textContent=local(t,index,true);
    const {light,sun,moon,lit}=sky(index,t), cloud=nearest(weather[i],t);
    const pane=$('values'+i);pane.replaceChildren();
    const rows=[
      ['Sun',light,deg(sun)],
      ['Cloud',cloud?cloud[1]+'%':'Unknown',cloud?'forecast for '+local(cloud[0],index):'no hourly value'],
      ['Moon',deg(moon),lit+'% lit']
    ];
    for(const [title,value,note] of rows){
      const row=el(pane,'div','');
      el(row,'span',title);el(row,'strong',value);el(row,'span',note);
    }
    const notes=[];
    if(sun>=-18)notes.push('The sky is still lit by the Sun.');
    if(!cloud)notes.push('Check for cloud locally.');
    else if(cloud[1]>=80)notes.push('Heavy cloud may hide the display.');
    else if(cloud[1]<=20)notes.push('Little cloud in this forecast.');
    else notes.push('Look for breaks in the cloud.');
    if(moon>0&&lit>=60)notes.push('Bright Moon above the horizon.');
    else if(moon<=0)notes.push('Moon below the horizon.');
    if(masks[i]===-1)notes.push('Check the view north.');
    if(masks[i]>0)notes.push('The lowest '+masks[i]+'° of sky are hidden.');
    $('tips'+i).textContent=notes.join(' ');
  });
}
function renderOval(){
  const {ids,model,start}=current;
  $('tracks').replaceChildren();
  if(!model){$('times').textContent='Sky positions and any available cloud forecasts are shown separately.';return}
  const outside=model.target>start+60*minute||model.target<start;
  $('times').textContent='Observation · '+utc(model.observed)+'   /   Target · '+utc(model.target)+(outside?' · outside the selected hour':' · single forecast instant');
  model.cells.forEach((line,i)=>{
    const [name,lat,lon]=sites[ids[i]];
    const box=el($('tracks'),'div','');
    el(box,'h3',name);
    el(box,'p',local(model.target,ids[i],true)+' · '+Math.abs(Math.round(lon))+'° W','small');
    const grid=el(box,'div','','grid');
    line.forEach((v,j)=>{
      const cell=el(grid,'div','');
      el(cell,'span',Math.round(lat)+j+'°');
      const bar=el(cell,'span','','bar');
      bar.style.setProperty('--value',v===null?'0%':v+'%');
      el(cell,'b',v??'–');
    });
  });
}
function updateClock(){
  if(!current)return;
  const expired=Date.now()>current.start+60*minute;
  $('lead').textContent=timing(current.model,Date.now());
  if(kind==='Current check'&&expired)$('mode').textContent='Past hour · check again';
}
setInterval(updateClock,30000);
$('kp').onclick=async()=>{
  if(!current?.model)return;
  const snapshot=current, t=current.model.target;
  const end=(Math.floor(t/(180*minute))+1)*180*minute;
  if(Date.now()<end){
    $('ground').textContent='Interval still open. Check after '+utc(end)+' and allow for publication delay.';return;
  }
  $('ground').textContent='Checking the completed interval…';
  $('kp').disabled=true;
  const raw=await request(NOAA+'products/noaa-planetary-k-index.json');
  if(current!==snapshot)return;
  $('kp').disabled=false;
  const row=ground(raw,t,Date.now());
  $('ground').textContent=row?'Estimated Kp '+row.kp+' / 9 · '+utc(row.start)+' to '+utc(row.end)+'. Worldwide ground activity.':
    raw?'No matching interval in the recent feed. It may be delayed or too old.':'Ground index unavailable. Try again later.';
};
function list(){
  $('list').replaceChildren();$('saved').hidden=!archive.length;
  for(const saved of archive){
    const row=el($('list'),'div','','row');
    el(row,'span',utc(saved.start)+' · '+saved.ids.map(i=>sites[i][0]).join(' / '));
    el(row,'button','Replay').onclick=()=>{show(saved,'Saved forecast');$('report').scrollIntoView()};
    el(row,'button','Delete').onclick=()=>store(archive.filter(x=>x!==saved));
  }
}
function store(rows){
  try{
    if(rows.length)localStorage.setItem(key,JSON.stringify(rows));
    else localStorage.removeItem(key);
    archive=rows;list();return true;
  }catch{$('feedback').textContent='This browser blocked local saves. The check is still available in this tab.';return false}
}
$('save').onclick=()=>{
  if(!current||kind!=='Current check')return;
  if(store([structuredClone(current),...archive.filter(x=>x.start!==current.start)].slice(0,7))){
    $('save').disabled=true;$('ground').textContent='Saved on this device. Use Replay below to check it later.';
  }
};
try{
  const data=JSON.parse(localStorage.getItem(key));
  if(Array.isArray(data))store(data.filter(c=>validCapture(c)&&Date.now()-c.start<7*86400000).slice(0,7));
}catch{ /* Private browsing may restrict local storage. */ }
demo();
