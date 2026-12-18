import { aroundCursor, linePath, peakWindow, peakUrl, readingStamp, timeAt, timeText } from "./model.mjs";

const $ = id => document.getElementById(id);
const fmt = (n) => (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n).toLocaleString("en-CA",{maximumFractionDigits:2}) + " nT";
function stamp(edition, index) {
  return timeText(timeAt(edition,index)) + " UTC";
}

function element(type, text, css) {
  const node = document.createElement(type);
  if (text !== undefined) node.textContent = text;
  if (css) node.className = css;
  return node;
}
function shape(type, attrs) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", type);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  return node;
}

// Equal vertical scales with zero in the middle. Each path covers exactly the
// chosen bins, with gaps preserved. The dots mark all ties, including zero.
function draw(chart, edition, result, station, scale) {
  const {first, end} = result;
  const values = edition.stations.find(s => s.code === station.code).delta_nT.slice(first, end);
  const w = chart.clientWidth, h = 82, dx = (w - 12) / values.length;
  const x = i => 6 + dx*(i + 0.5);
  const y = value => h/2 - (h/2-7)*value/scale;
  chart.setAttribute("viewBox", [0,0,w,h].join(" "));
  chart.replaceChildren(
    shape("line", {x1:0,y1:h/2,x2:w,y2:h/2,stroke:"#6a849f","stroke-dasharray":"4 3"}),
    shape("path", { d:linePath(values,x,y), stroke:"currentColor",fill:"none","stroke-width":1.5 }),
  );
  values.forEach((v,i)=>{
    if (Number.isFinite(v) && !Number.isFinite(values[i-1]) && !Number.isFinite(values[i+1]))
      chart.append(shape("circle",{cx:x(i),cy:y(v),r:1.6,fill:"currentColor"}));
  });
  for (const {index,value} of station.peaks) {
    const px=x(index-first);
    chart.append(
      shape("line",{x1:px,x2:px,y1:2,y2:h-2,stroke:"currentColor",opacity:.55}),
      shape("circle",{cx:px,cy:y(value),r:4.5,fill:"currentColor",stroke:"#0d2039","stroke-width":1.5}),
    );
  }
}

export function setupPeaks(edition, cursor, openAt) {
  const start = $("peak-from"), end = $("peak-until");
  const whole = edition.bin_count;
  const inputStamp = i => readingStamp(edition,i).slice(0,-1);
  start.min = inputStamp(0);
  start.max = inputStamp(whole-1);
  end.min = inputStamp(1);
  end.max = inputStamp(whole);
  start.step = end.step = String(edition.step_minutes*60);
  $("peak-range").textContent = "Available from " + stamp(edition,0) + " to " + stamp(edition,whole) +
    ". Use five-minute steps. The end time is excluded.";
  let plots = [];
  const watcher = new ResizeObserver(() => plots.forEach(redraw=>redraw()));
  watcher.observe($("peak-result"));

  function render() {
    const result = peakWindow(edition,start.value + "Z",end.value + "Z");
    $("peak-result").hidden = !result;
    $("peak-link").hidden = !result;
    $("peak-error").textContent = result ? "" :
      "Choose two times in the archive, with the end after the start. Minutes must be a multiple of five.";
    if (!result) return;
    const {first, end:limit, stations, minutes} = result;
    $("peak-link").href = peakUrl(location.href,edition,result);
    const count = limit - first;
    const [a,b] = stations;
    const cards = $("peak-cards");
    cards.replaceChildren();
    plots = [];
    const scale = Math.max(1,...stations.map(s=>Math.abs(s.peaks[0]?.value||0)));
    for (const station of stations) {
      const box = element("div",undefined,"local-peak "+station.code);
      const heading = element("h3",station.name);
      const coverage=element("small",station.count+" of "+count+" averages");
      const chart=shape("svg",{"aria-hidden":"true"});
      box.append(heading, coverage, chart);
      const axis=element("div",undefined,"peak-axis");
      axis.append(element("span",timeText(timeAt(edition,first))),element("span",timeText(timeAt(edition,limit))));
      box.append(axis);
      if (!station.count) box.append(element("p","No readings in this window."));
      else {
        const peak=station.peaks[0];
        const label=element("strong", fmt(peak.value));
        const when=element("span",stamp(edition,peak.index));
        const jump=element("button","Show on chart ↑");
        jump.type="button";
        jump.setAttribute("aria-label","Show "+station.name+" peak on chart");
        let active=peak;
        box.append(label,when);
        if(station.peaks.length>1) {
          const selector = element("select");
          selector.setAttribute("aria-label","Tied peaks for "+station.name);
          for(const {index,value} of station.peaks)
            selector.add(new Option(stamp(edition,index)+" · "+fmt(value),String(index)));
          selector.onchange = () => {
            active = station.peaks[selector.selectedIndex];
            label.textContent = fmt(active.value);
            when.textContent = stamp(edition,active.index);
          };
          box.append(element("small",station.peaks.length+" equal peaks"),selector);
        }
        jump.onclick=()=>openAt(active.index);
        box.append(jump);
      }
      cards.append(box);
      plots.push(()=>draw(chart,edition,result,station,scale));
    }
    plots.forEach(redraw=>redraw());
    const total=$("peak-total");
    const info=$("peak-info");
    if(minutes===null) {
      total.textContent="No comparison";
      info.textContent="Both stations need at least one reading in the window.";
    } else {
      total.textContent = minutes===0 ? "Same five minutes" :
        (minutes>=60 ? Math.floor(minutes/60)+" h " : "")+(minutes%60 ? minutes%60+" min " : "")+"apart";
      const leading = a.peaks[0].index < b.peaks[0].index ? a : b;
      info.textContent = (minutes ? leading.name+" peaked first. " : "") +
        "The comparison uses the start of each five-minute average." +
        (stations.some(s=>s.peaks.length>1) ? " The first of each tie sets the separation." : "") +
        (stations.some(s=>s.count<count) ? " Gaps could hide a larger change." : "");
    }
  }

  function preset(first, limit) {
    start.value=inputStamp(first); end.value=inputStamp(limit); render();
  }
  start.oninput = end.oninput = render;
  $("peak-all").onclick=()=>preset(0, whole);
  $("peak-hour").onclick=()=>preset(...aroundCursor(edition,cursor(),1));
  $("peak-six").onclick=()=>preset(...aroundCursor(edition,cursor(),6));
  $("peak-controls").hidden=false;
  const params=new URL(location.href).searchParams;
  const saved = peakWindow(edition,params.get("from"),params.get("until"));
  preset(saved?.first ?? 0,saved?.end ?? whole);
  if(!saved && (params.has("from") || params.has("until")))
    $("peak-error").textContent="This link has an invalid window. Comparing the entire storm instead.";
}
