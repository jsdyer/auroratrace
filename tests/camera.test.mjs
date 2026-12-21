import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sky,sites,clouds,nearest,oval,timing,ground,minute,validCapture,weatherURL} from '../web/camera/model.mjs';
const sample=JSON.parse(readFileSync(new URL('../web/camera/example.json',import.meta.url)));
const start=Date.parse('2026-12-21T04:00:00Z');
test('the dated example contains two distinct clocks, dark skies and heavy cloud',()=>{
  assert.ok(validCapture(sample));
  assert.equal(nearest(sample.weather[0],sample.start)[1],100);
  assert.equal(sky(0,sample.start).light,'Dark sky');
  assert.ok(sky(0,sample.start).moon>44);
  assert.ok(sky(1,sample.start).lit>85);
  assert.ok(sky(0,start+12*60*minute).sun>0);
  for(const [i,s] of sites.entries()){
    new Intl.DateTimeFormat('en-CA',{timeZone:s[3]}).format(start);
    assert.equal(new URL(weatherURL(i)).hostname,'api.open-meteo.com');
    assert.ok(Number.isFinite(sky(i,start).moon));
  }
  assert.ok(!validCapture({...sample,ids:[-1,0]}));
  assert.ok(!validCapture({...sample,weather:[[[start,'100']],[]]}));
});
test('nearest cloud stays missing outside 30 minutes, zero remains clear',()=>{
  const values=clouds({hourly:{time:[start/1000,start/1000+3600],cloud_cover:[0,null]}},start);
  assert.deepEqual(nearest(values,start+30*minute),[start,0]);
  assert.equal(nearest(values,start+31*minute),null);
  assert.deepEqual(clouds({},start),[]);
});
test('a strong model signal is independent of cloud cover, the target never moves',()=>{
  const raw={'Forecast Time':'2026-12-21T05:00Z','Observation Time':'2026-12-21T04:00Z',coordinates:[[296,45,97],[296,46,101],[237,49,0],[237,55,25]]};
  const model=oval(raw,[0,1]);
  assert.deepEqual(model.cells[0].slice(0,2),[97,null]);
  assert.equal(model.cells[1][0],0);
  assert.equal(model.cells[1][6],25);
  assert.match(timing(model,start),/60 min lead/);
  assert.match(timing(model,start+61*minute),/stale/);
  assert.equal(model.target,start+60*minute);
  assert.equal(oval({...raw,'Forecast Time':'2026-12-21T03:59Z'},[0,1]),null);
  assert.match(timing({...model,target:start},start+minute),/Zero lead time.*stale/);
  assert.match(timing(null,start),/unavailable/);
});
test('only the matching completed ground interval can be shown',()=>{
  const rows=[{time_tag:'2026-12-21T03:00:00',Kp:3.33},{time_tag:'2026-12-21T06:00:00',Kp:5}];
  assert.equal(ground(rows,start,start),null);
  assert.equal(ground(rows,start,start+120*minute).kp,3.33);
  assert.equal(ground(rows,start+120*minute,start+120*minute),null);
  assert.equal(ground(rows,start+120*minute,start+300*minute).kp,5);
  assert.equal(ground(null,start,start),null);
});
