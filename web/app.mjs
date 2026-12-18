import { setupPeaks } from "./peaks.mjs";
import {
  chartRange,
  readingMinutes,
  logClock,
  logDays,
  logReading,
  readingUrl,
  readingStamp,
  readingIndex,
  widestDifference,
  eveningStops,
  fieldText,
  stationClocks,
  indexAt,
  kpAt,
  linePath,
  timeAt,
  timeText,
} from "./model.mjs";
const byId = (id) => document.getElementById(id);
const chart = byId("chart"),
  slider = byId("cursor");
const colors = { VIC: "var(--mint)", STJ: "var(--pink)" };
const cases = new Map([
  ["2024-05-10", "./data/storm.json"],
  ["2024-10-10", "./data/october.json"],
]);
const currentUrl = new URL(location.href);
const requested = currentUrl.searchParams.get("night");
const night = cases.has(requested) ? requested : "2024-05-10";
const dataPath = cases.get(night);
function caseUrl(value) {
  const url = new URL(location.href);
  url.search = new URLSearchParams({ night: value });
  url.hash = "";
  return url.href;
}
byId("night").value = night;
byId("case-link").href = caseUrl(night);
byId("data-download").href = dataPath;
byId("night").onchange = () => location.assign(caseUrl(byId("night").value));
// Back/forward navigation may restore a range input without dispatching an input event.
window.addEventListener("pageshow", () => {
  byId("night").value = night;
  if (plot) read(selected);
});
let edition,
  selected,
  plot,
  widest,
  peakIndex,
  shockIndex,
  hour = currentUrl.searchParams.get("view") === "hour",
  replayTimer = null,
  paused = false,
  updateLogbook;
const replay = byId("replay");

function stopReplay(canResume = false) {
  clearInterval(replayTimer);
  replayTimer = null;
  paused = canResume && selected < edition.bin_count - 1;
  updateLogbook(readingStamp(edition,selected));
  replay.classList.remove("playing");
  replay.textContent = paused ? "Resume" : "Replay storm";
  byId("kp-detail").setAttribute("aria-live", "polite");
}

function toggleReplay() {
  byId("request-note").hidden = true;
  if (replayTimer !== null) {
    stopReplay(true);
    return;
  }
  byId("kp-detail").setAttribute("aria-live", "off");
  if (hour) {
    hour = false;
    draw();
  }
  const restart = !paused;
  replay.classList.add("playing");
  replay.textContent = "Pause";
  replayTimer = setInterval(() => {
    read(selected + 1);
    if (selected === edition.bin_count - 1) stopReplay();
  }, 100);
  if (restart) read(0);
}

function seek(index) {
  stopReplay();
  byId("request-note").hidden = true;
  read(index);
}

function openAt(index) {
  seek(index);
  // Centre a new lookup even if it fell within the previous close-up.
  if (hour && chartRange(edition, selected, true).first !== plot.first) draw();
  byId("signals").scrollIntoView({block:"start"});
  slider.focus({preventScroll:true});
}

function setupLogbook() {
  const days = logDays(cases.keys(), edition);
  const date = byId("log-date"), clock = byId("log-time"), status = byId("log-status");
  const display = new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC", day: "numeric", month: "short", year: "numeric",
  });
  for (const key of days.keys())
    date.add(new Option(display.format(Date.parse(key + "T00:00Z")), key));

  function range() {
    const {first, last} = days.get(date.value);
    clock.removeAttribute("aria-invalid");
    status.textContent = "Available from " + first + " to " + last + " UTC on this date.";
  }
  let edited = false;
  date.onchange = clock.oninput = () => { edited = true; range(); };
  updateLogbook = (stamp) => {
    if (edited || replayTimer !== null || byId("logbook").contains(document.activeElement)) return;
    date.value = stamp.slice(0,10);
    clock.value = stamp.slice(11,16);
    range();
  };
  byId("lookup").disabled = false;
  byId("log-example").disabled = false;
  byId("log-example").onclick = () => {
    date.value = "2024-10-10";
    clock.value = "23:29";
    edited = true;
    hour = true;
    byId("logbook").requestSubmit();
  };
  byId("logbook").onsubmit = (event) => {
    event.preventDefault();
    const result = logReading(days, date.value, clock.value, edition.step_minutes);
    if (!result) {
      range();
      status.textContent = logClock(clock.value)
        ? "Outside this recording. " + status.textContent
        : "Use a 24-hour UTC time, such as 2329 or 23:29.";
      clock.setAttribute("aria-invalid", "true");
      clock.focus();
      return;
    }
    if (result.night !== night) {
      location.assign(readingUrl(location.href, result.night, result.stamp, hour));
      return;
    }
    clock.removeAttribute("aria-invalid");
    const index = readingIndex(edition, result.stamp);
    status.textContent = "Contact time falls in " + readingMinutes(edition,index) + ".";
    openAt(index);
  };
}

function svg(tag, attributes, content) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, val] of Object.entries(attributes))
    node.setAttribute(key, val);
  if (content !== undefined) node.textContent = content;
  return node;
}

function make(tag, content, className) {
  const node = document.createElement(tag);
  if (content !== undefined) node.textContent = content;
  if (className) node.className = className;
  return node;
}

function link(text, url) {
  const anchor = make("a", text);
  anchor.href = url;
  return anchor;
}

function draw() {
  const { first, last } = chartRange(edition, selected, hour);
  byId("storm-view").setAttribute("aria-pressed", String(!hour));
  byId("hour-view").setAttribute("aria-pressed", String(hour));
  const width = chart.clientWidth,
    height = chart.clientHeight;
  const left = 40,
    top = 28,
    right = width - 6,
    bottom = height - 25;
  const all = edition.stations.flatMap((station) =>
    station.delta_nT.filter(Number.isFinite),
  );
  const step = 500,
    low = step * Math.floor(Math.min(...all) / step),
    high = step * Math.ceil(Math.max(...all) / step);
  const y = (value) => bottom - ((value - low) / (high - low)) * (bottom - top);
  const x = (index) =>
    left + ((right - left) * (index - first)) / (last - first);
  chart.setAttribute("viewBox", [0, 0, width, height].join(" "));
  chart.replaceChildren(
    svg(
      "title",
      { id: "chart-title" },
      "Northward field changes in Victoria and St. John’s, on one scale. The time cursor below reads both traces.",
    ),
  );
  for (let tick = low; tick <= high; tick += step) {
    chart.append(
      svg("line", {
        x1: left,
        x2: right,
        y1: y(tick),
        y2: y(tick),
        class: tick === 0 ? "grid zero" : "grid",
      }),
    );
    chart.append(
      svg(
        "text",
        {
          x: left - 5,
          y: y(tick) + 3,
          "text-anchor": "end",
          class: "chart-label",
        },
        tick,
      ),
    );
  }
  const tickSpacing = hour
    ? (width < 550 ? 4 : 2)
    : Math.round((width < 550 ? 720 : 360) / edition.step_minutes);
  const ticks = Array.from(
    { length: Math.floor((last - first) / tickSpacing) + 1 },
    (_, n) => first + n * tickSpacing,
  );
  if (width >= 550 && ticks.at(-1) < last) ticks.push(last);
  for (const index of ticks) {
    const end = index === last;
    const xx = x(index),
      timestamp = timeText(timeAt(edition, index));
    const label =
      !hour && timestamp.slice(7, 12) === "00:00"
        ? timestamp.slice(0, 6)
        : timestamp.slice(7, 12);
    chart.append(
      svg("line", { x1: xx, x2: xx, y1: top, y2: bottom, class: "grid" }),
    );
    chart.append(
      svg(
        "text",
        {
          x: xx,
          y: height - 6,
          "text-anchor": end ? "end" : index === first ? "start" : "middle",
          class: "chart-label",
        },
        label,
      ),
    );
  }
  const shock = edition.storm.ips[0];
  const shockX = x((Date.parse(shock.time) - Date.parse(edition.start)) / (edition.step_minutes * 60000));
  chart.append(svg("text",{ x:left-5,y:12,class:"chart-label","text-anchor":"end" },"nT"));
  if (shockX >= left && shockX <= right) chart.append(
    svg("line",{ x1:shockX, x2:shockX, y1:18, y2:bottom, class:"shock" }),
    svg("text",{ x:Math.max(left,Math.min(shockX-8,right-116)), y:12, class:"chart-label shock-label" },
      "Shock · " + timeText(shock.time).slice(7) + " UTC"),
  );
  edition.stations.forEach((station) =>
    chart.append(
      svg("path", {
        class: "line " + station.code,
        d: linePath(station.delta_nT.slice(first, last + 1), (i) => x(i + first), y),
      }),
    ),
  );
  const cursor = svg("g", {});
  chart.append(cursor);
  plot = { x, y, left, right, top, bottom, cursor, first, last, hour };
  read(selected);
}

function read(index) {
  selected = Math.max(0, Math.min(edition.bin_count - 1, index));
  if (plot.hour !== hour || selected < plot.first || selected > plot.last) return draw();
  slider.value = selected;
  updateLogbook(readingStamp(edition, selected));
  byId("reading-link").href = readingUrl(location.href, night, readingStamp(edition, selected), hour);
  byId("reading-link").hidden = false;
  const time = timeAt(edition, selected),
    bin = kpAt(edition.storm.kp, time);
  const label = timeText(time) + " UTC";
  const minutes = readingMinutes(edition, selected);
  slider.setAttribute("aria-valuetext", minutes);
  byId("minutes").textContent = minutes;
  byId("selected").textContent = label;
  const evening = byId("evening");
  evening.value = [...evening.options].some(
    (option) => option.value === String(selected),
  )
    ? String(selected)
    : "";
  const clocks = stationClocks(time);
  for (const [index, code] of ["vic","stj"].entries()) {
    byId(code+"-clock").textContent = clocks[index].date+" · "+clocks[index].clock+" local";
  }
  byId("kp-clock").textContent = bin
    ? bin.start.slice(11,16) + "–" + bin.end.slice(11,16) + " UTC"
    : "No interval listed";
  for (const [key,target] of [["contrast",widest?.index],["shock",shockIndex],["peak",peakIndex]]) {
    byId(key).setAttribute("aria-pressed", String(selected === target));
  }
  byId("local-times").textContent =
    clocks
      .map((station) => station.name + " " + station.date + " " + station.clock)
      .join(" · ") + " local time.";
  byId("kp-value").textContent = bin ? String(bin.value) : "—";
  byId("back").disabled = selected === 0;
  byId("next").disabled = selected === edition.bin_count - 1;
  const { x, y, top, bottom, cursor } = plot;
  const xx = x(selected);
  const shock = edition.storm.ips[0];
  cursor.replaceChildren(
    svg("line", { x1: xx, x2: xx, y1: top, y2: bottom, class: "cursor-line" }),
    svg("path", { d:"M"+(xx-5)+" "+(top-6)+"h10l-5 6z", fill:"#fff" }),
  );
  for (const station of edition.stations) {
    const value = station.delta_nT[selected];
    byId(station.code.toLowerCase() + "-value").textContent = fieldText(value);
    if (value !== null) {
      const point = station.code === "VIC"
        ? svg("circle", { cx:xx, cy:y(value), r:5 })
        : svg("rect", { x:xx - 4, y:y(value) - 4, width:8, height:8 });
      point.setAttribute("fill",colors[station.code]);
      point.setAttribute("class","point");
      cursor.append(point);
    }
  }
  const binText = bin
    ? timeText(bin.start) +
      " to " +
      timeText(bin.end) +
      " UTC · Kp " +
      bin.value
    : "This time falls outside the Kp intervals listed in the storm record.";
  byId("kp-detail").textContent = binText;
  const values = edition.stations.map(station => station.delta_nT[selected]);
  const note = byId("selection-note");
  if (values.every(Number.isFinite)) {
    const relation = values.every(value => value > 0) ? "Both stations were above their own reference levels."
      : values.every(value => value < 0) ? "Both stations were below their own reference levels."
      : values[0] * values[1] < 0 ? "One station was above its own reference level and the other was below."
      : "At least one field was at its reference level.";
    const difference = Math.abs(values[0] - values[1]);
    const size = difference < 1 ? +difference.toFixed(2) : Math.round(difference);
    const title = selected === widest?.index ? "Biggest difference" : "Difference";
    note.replaceChildren(make("strong", title + " · " + size.toLocaleString("en-CA") + " nT"), " · " + relation);
  } else {
    note.textContent = "At least one minute is missing. A comparison is unavailable for this time.";
  }
  if (selected === shockIndex) {
    note.append(" NASA recorded the interplanetary shock at " + timeText(shock.time) + " UTC, inside these five minutes.");
  } else if (selected === peakIndex) {
    note.append(" This is the first three-hour interval at the storm’s highest recorded Kp.");
  }
  if (!bin) note.append(" No Kp value is listed for this time.");
  const bars = byId("bars");
  for (const button of bars.children) {
    const active = button.dataset.start === bin?.start;
    button.setAttribute("aria-pressed", String(active));
    if (active) {
      const bounds = bars.getBoundingClientRect();
      const bar = button.getBoundingClientRect();
      if (bar.left < bounds.left || bar.right > bounds.right)
        bars.scrollLeft += bar.left - bounds.left - (bars.clientWidth - bar.width) / 2;
    }
  }
  byId("bar-hint").hidden = bars.scrollWidth <= bars.clientWidth;
}

function populate() {
  const { storm } = edition;
  const [west, east] = edition.stations;
  widest = widestDifference(west.delta_nT, east.delta_nT);
  const requestedTime = currentUrl.searchParams.get("utc");
  const linked = readingIndex(edition,requestedTime);
  selected = linked ?? widest?.index ?? 0;
  if ((requested !== null && !cases.has(requested)) || (requestedTime !== null && linked === null)) {
    const notice = byId("request-note");
    notice.hidden = false;
    notice.textContent = "That link does not match a saved reading. Showing " + timeText(timeAt(edition,selected)) + " UTC.";
  }
  setupLogbook();
  setupPeaks(edition, () => selected, openAt);
  byId("contrast").disabled = !widest;
  if (widest) {
    const {index, difference} = widest;
    byId("contrast-summary").textContent =
      "The largest difference between the stations’ changes was " +
      Math.round(difference).toLocaleString("en-CA") + " nT at " +
      timeText(timeAt(edition, index)) + " UTC. " + west.name + " read " +
      fieldText(west.delta_nT[index]) + " and " + east.name + " read " +
      fieldText(east.delta_nT[index]) + " relative to their own reference hours.";
    byId("contrast").onclick = () => seek(index);
  }
  const civilDay = new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const startDate = new Date(edition.start);
  byId("plot-period").textContent = civilDay.formatRange(
    startDate,
    new Date(Date.parse(edition.end) - 1),
  );
  byId("event-intro").textContent =
    `NASA’s DONKI catalogue associates ${storm.cme.length === 1 ? "one coronal mass ejection" : storm.cme.length + " coronal mass ejections"} with the ${civilDay.format(startDate)} storm. The log follows the linked events in UTC.`;
  byId("event-intro").textContent += " The storm start marks a three-hour Kp boundary. NASA reports the shock near Earth separately.";
  const guide = byId("storm-guide");
  guide.href = edition.source_guide || storm.link;
  guide.textContent =
    "NASA record · " + (edition.title || civilDay.format(startDate));
  byId("baseline-method").textContent =
    "Each point is a five-minute average of definitive one-minute X measurements. Each station’s reference is the median X over the hour beginning " +
    timeText(edition.start) +
    " UTC and ending just before " +
    timeText(edition.baseline_end) +
    " UTC. Negative values indicate a decrease from that local reference. A missing minute leaves a gap for that station.";
  for (const stop of eveningStops(edition)) {
    byId("evening").add(
      new Option(stop.name + " · " + stop.date + " at 21:00", stop.index),
    );
  }
  byId("evening").onchange = () => {
    if (byId("evening").value !== "") seek(Number(byId("evening").value));
  };
  for (const interval of storm.kp) {
    const button = make("button", interval.value);
    button.type = "button";
    button.dataset.start = interval.start;
    const start = timeText(interval.start);
    const caption = make("small",start.slice(7, 12));
    caption.append(make("span",start.slice(0, 6)));
    button.append(caption);
    button.style.height = interval.value * 15 + "px";
    button.title =
      timeText(interval.start) +
      " to " +
      timeText(interval.end) +
      " UTC · Kp " +
      interval.value;
    button.setAttribute("aria-label", button.title);
    button.addEventListener("click", () =>
      seek(indexAt(edition, interval.start)),
    );
    byId("bars").append(button);
  }
  const events = [
    ...storm.cme.map((row) => ({ ...row, name: "Coronal mass ejection" })),
    { ...storm, name: "Storm interval begins" },
    ...(storm.mpc || []).map((row) => ({
      ...row,
      name: "Modelled magnetopause crossing (NASA SWMF)",
    })),
    ...storm.ips.map((row) => ({
      ...row,
      name: "Interplanetary shock near Earth",
    })),
  ];
  for (const event of events.sort((a, b) => a.time.localeCompare(b.time))) {
    const row = make("li"),
      timing = make("time", timeText(event.time) + " UTC", "event-time");
    timing.dateTime = event.time;
    const description = make("span", event.name);
    if (event.region) description.append(make("small", "AR " + event.region));
    const anchor = link("NASA record ↗", event.link);
    anchor.setAttribute(
      "aria-label",
      event.name + " at " + timeText(event.time) + ", NASA record",
    );
    if (Date.parse(event.time) >= Date.parse(edition.start) && Date.parse(event.time) < Date.parse(edition.end)) {
      const jump = make("button", "Show on chart ↑", "event-jump");
      jump.type = "button";
      jump.setAttribute("aria-label","Show " + event.name + " on chart");
      jump.onclick = () => openAt(indexAt(edition,event.time));
      description.append(jump);
    }
    row.append(timing, description, anchor);
    byId("event-list").append(row);
  }
  byId("baselines").textContent =
    "Reference values: " +
    edition.stations
      .map(
        (station) =>
          station.name +
          " " +
          station.baseline_nT.toLocaleString("en-CA", {
            maximumFractionDigits: 2,
          }) +
          " nT",
      )
      .join(" · ") +
    ".";
  for (const station of edition.stations) {
    const item = make("li");
    item.append(
      link(station.name + " definitive measurements", station.data_url),
      " · ",
      link("Station metadata", station.info_url),
    );
    byId("source-links").append(item);
  }
  byId("edition").textContent =
    "Sources retrieved " +
    edition.retrieved +
    " · " +
    edition.count.toLocaleString("en-CA") +
    " five-minute station means · Monthly archive check.";
  slider.max = edition.bin_count - 1;
  slider.disabled = false;
  for (const [name, closeUp] of [["storm-view", false], ["hour-view", true]]) {
    byId(name).disabled = false;
    byId(name).onclick = () => {
      stopReplay();
      hour = closeUp;
      draw();
    };
  }
  slider.addEventListener("input", () => seek(Number(slider.value)));
  byId("back").onclick = () => seek(selected - 1);
  byId("next").onclick = () => seek(selected + 1);
  shockIndex = indexAt(edition, storm.ips[0].time);
  byId("shock").disabled = false;
  byId("shock").onclick = () => seek(shockIndex);
  const peak = Math.max(...storm.kp.map((bin) => bin.value));
  peakIndex = indexAt(edition,storm.kp.find((bin) => bin.value === peak).start);
  byId("peak").textContent = "First Kp " + peak + " interval";
  byId("peak").disabled = false;
  byId("peak").onclick = () => seek(peakIndex);
  replay.disabled = false;
  replay.onclick = toggleReplay;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && replayTimer !== null) stopReplay(true);
  });
  function pick(event) {
    const rect = chart.getBoundingClientRect();
    const fraction = (event.clientX - rect.left - plot.left) / (plot.right - plot.left);
    seek(plot.first + Math.round(Math.max(0, Math.min(1, fraction)) * (plot.last - plot.first)));
  }
  chart.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    chart.setPointerCapture(event.pointerId);
    pick(event);
  });
  chart.addEventListener("pointermove", (event) => {
    if (event.isPrimary && chart.hasPointerCapture(event.pointerId)) pick(event);
  });
  draw();
  new ResizeObserver(draw).observe(chart);
}

try {
  const response = await fetch(dataPath);
  if (!response.ok) throw Error("Snapshot unavailable");
  edition = await response.json();
  populate();
} catch {
  for (const element of document.querySelectorAll("#signals button, #signals input, #evening, #radio :is(button,input,select)"))
    element.disabled = true;
  byId("selected").textContent = "Data unavailable";
  byId("edition").textContent = "No source snapshot loaded.";
  byId("selection-note").textContent =
    "The storm snapshot could not load. Reload the page or use the NASA and INTERMAGNET links below.";
}
