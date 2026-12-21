import {Observer, Equator, Horizon, Illumination} from './vendor/astronomy.mjs';

export const sites = [
  ['Halifax, NS', 44.65,-63.57,'America/Halifax'],
  ['Langley, BC',49.10,-122.66,'America/Vancouver'],
  ['Lawrencetown Beach, NS',44.65,-63.34,'America/Halifax'],
  ['Peggy’s Cove, NS',44.49,-63.92,'America/Halifax'],
  ['Wolfville, NS',45.09,-64.36,'America/Halifax'],
  ['Boundary Bay, BC',49.01,-123.04,'America/Vancouver'],
  ['Pitt Lake, BC',49.35,-122.62,'America/Vancouver'],
  ['Vancouver, BC',49.28,-123.12,'America/Vancouver'],
  ['Victoria, BC',48.43,-123.37,'America/Vancouver'],
  ['Prince George, BC',53.92,-122.75,'America/Vancouver'],
  ['Whitehorse, YT',60.72,-135.06,'America/Whitehorse'],
  ['Yellowknife, NT',62.45,-114.37,'America/Yellowknife'],
  ['Iqaluit, NU',63.75,-68.52,'America/Iqaluit'],
  ['Edmonton, AB',53.55,-113.49,'America/Edmonton'],
  ['Calgary, AB',51.05,-114.07,'America/Edmonton'],
  ['Saskatoon, SK',52.13,-106.67,'America/Regina'],
  ['Winnipeg, MB',49.9,-97.14,'America/Winnipeg'],
  ['Churchill, MB',58.77,-94.17,'America/Winnipeg'],
  ['Thunder Bay, ON',48.38,-89.25,'America/Toronto'],
  ['Toronto, ON',43.65,-79.38,'America/Toronto'],
  ['Ottawa, ON',45.42,-75.7,'America/Toronto'],
  ['Montréal, QC',45.5,-73.57,'America/Toronto'],
  ['Québec, QC',46.81,-71.21,'America/Toronto'],
  ['Fredericton, NB',45.96,-66.64,'America/Moncton'],
  ['Charlottetown, PE',46.24,-63.13,'America/Halifax'],
  ['St. John’s, NL',47.56,-52.71,'America/St_Johns']
];

export const minute = 60000;
const valid = n => Number.isFinite(n) && n>=0 && n<=100;
export function sky(site,t) {
  const [,lat,lon] = sites[site], here = new Observer(lat,lon,0), d = new Date(t);
  const altitude = name => {
    const pos=Equator(name,d,here,true,true);
    return Horizon(d,here,pos.ra,pos.dec).altitude;
  };
  const sun = altitude('Sun'), moon = altitude('Moon');
  const light = sun < -18 ? 'Dark sky' : sun < -12 ? 'Astronomical twilight'
    : sun < -6 ? 'Nautical twilight' : sun < 0 ? 'Civil twilight' : 'Daylight';
  return {sun,moon,light,lit:Math.round(Illumination('Moon',d).phase_fraction*100)};
}

export function weatherURL(site) {
  const [,lat,lon]=sites[site];
  return 'https://api.open-meteo.com/v1/forecast?'+new URLSearchParams({
    latitude:lat,longitude:lon,hourly:'cloud_cover',timezone:'GMT',timeformat:'unixtime',forecast_days:2
  });
}

export function clouds(raw,start) {
  const data = raw?.hourly;
  if(!Array.isArray(data?.time)||!Array.isArray(data.cloud_cover))return [];
  return data.time.flatMap((seconds,i)=>{
    const t=seconds*1000, cover=data.cloud_cover[i];
    return Number.isSafeInteger(seconds) && valid(cover) && t>=start-30*minute && t<=start+90*minute ? [[t,cover]] : [];
  });
}
export function nearest(rows,t) {
  const near=rows.slice().sort((a,b)=>Math.abs(a[0]-t)-Math.abs(b[0]-t))[0];
  return near && Math.abs(near[0]-t)<=30*minute ? near : null;
}

// Extract only the two meridians. Never extrapolate the single forecast in time.
export function oval(raw,picks) {
  const observed=Date.parse(raw?.['Observation Time']), target=Date.parse(raw?.['Forecast Time']);
  if(!Number.isFinite(observed)||!Number.isFinite(target)||target<observed||!Array.isArray(raw.coordinates))return null;
  const cells=picks.map(index=>{
    const [,lat,lon]=sites[index], first=Math.round(lat), meridian=(Math.round(lon)+360)%360;
    const values=Array(9).fill(null);
    for(const row of raw.coordinates) {
      if(!Array.isArray(row))continue;
      const [x,y,v]=row;
      if(x===meridian&&Number.isInteger(y)&&y>=first&&y<first+9&&valid(v))values[y-first]=v;
    }
    return values;
  });
  return cells.some(line=>line.some(valid))?{observed,target,cells}:null;
}
export function timing(model,now) {
  if(!model)return 'NOAA feed unavailable';
  const diff=Math.round((model.target-model.observed)/minute), age=now-model.observed;
  const label=diff>0 ? diff+' min lead' : 'Zero lead time';
  if(age < -5*minute)return label+' · check device clock';
  if(now>model.target||age>100*minute)return label+' · stale forecast';
  return label+' · '+Math.ceil((model.target-now)/minute)+' min until target';
}
export function ground(raw,t,now) {
  if(!Array.isArray(raw))return null;
  for(const item of raw) {
    if(typeof item?.time_tag!=='string'||!Number.isFinite(item.Kp)||item.Kp<0||item.Kp>9)continue;
    const start=Date.parse(item.time_tag.replace(/Z?$/,'Z')), end=start+180*minute;
    if(start<=t&&t<end&&end<=now)return {start,end,kp:item.Kp};
  }
  return null;
}

export function validCapture(c) {
  return Number.isSafeInteger(c?.start)&&c.start>0&&c.start<4102444800000&&
    [c.ids,c.masks,c.weather].every(a=>Array.isArray(a)&&a.length===2)&&
    c.ids.every(i=>Number.isInteger(i)&&sites[i])&&c.masks.every(i=>[0,5,10,20,30,-1].includes(i))&&
    c.weather.every(a=>Array.isArray(a)&&a.length<=4&&a.every(p=>Array.isArray(p)&&Number.isSafeInteger(p[0])&&Math.abs(p[0]-c.start)<=90*minute&&valid(p[1])))&&
    (c.model===null||([c.model.observed,c.model.target].every(x=>Number.isSafeInteger(x)&&x>0&&x<4102444800000)&&
       c.model.observed<=c.model.target&&Array.isArray(c.model.cells)&&c.model.cells.length===2&&
       c.model.cells.every(a=>Array.isArray(a)&&a.length===9&&a.every(v=>v===null||valid(v)))));
}
