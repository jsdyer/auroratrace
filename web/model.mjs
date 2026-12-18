export function timeAt(data, index) {
  return Date.parse(data.start) + index * data.step_minutes * 60000;
}

export function indexAt(data, stamp) {
  const elapsed = Date.parse(stamp) - Date.parse(data.start);
  return Math.max(
    0,
    Math.min(
      data.bin_count - 1,
      Math.floor(elapsed / (data.step_minutes * 60000)),
    ),
  );
}

export function readingStamp(data, index) {
  return new Date(timeAt(data, index)).toISOString().slice(0, 16) + "Z";
}

export function readingIndex(data, stamp) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z$/.test(stamp)) return null;
  const index = indexAt(data, stamp);
  return Number.isInteger(index) && readingStamp(data, index) === stamp
    ? index
    : null;
}

export function kpAt(intervals, time) {
  return intervals.find(
    (bin) => Date.parse(bin.start) <= time && time < Date.parse(bin.end),
  );
}

export function linePath(values, x, y) {
  let connected = false;
  const parts = [];
  values.forEach((value, index) => {
    if (value === null) {
      connected = false;
      return;
    }
    parts.push(
      (connected ? "L" : "M") + x(index).toFixed(2) + "," + y(value).toFixed(2),
    );
    connected = true;
  });
  return parts.join(" ");
}

const monthName = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  month: "short",
});
export function timeText(value) {
  const instant = new Date(value);
  const stamp = instant.toISOString();
  return (
    stamp.slice(8, 10) +
    " " +
    monthName.format(instant) +
    " " +
    stamp.slice(11, 16)
  );
}

const locations = [
  ["Victoria", "America/Vancouver"],
  ["St. John’s", "America/St_Johns"],
].map(([name, timeZone]) => ({
  name,
  clock: new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
  }),
  date: new Intl.DateTimeFormat("en-GB", {
    timeZone,
    day: "numeric",
    month: "short",
  }),
}));

export function stationClocks(instant) {
  return locations.map(({ name, clock, date }) => ({
    name,
    clock: clock.format(instant),
    date: date.format(instant),
  }));
}

export function eveningStops(edition) {
  const stops = [];
  for (let index = 0; index < edition.bin_count; index += 1) {
    for (const station of stationClocks(timeAt(edition, index))) {
      if (station.clock === "21:00") stops.push({ index, ...station });
    }
  }
  return stops;
}

export function fieldText(value) {
  if (value === null) return "Gap";
  // Preserve the side of the baseline when whole nanoteslas would show zero.
  const rounded = Math.round(value) || value;
  const sign = rounded > 0 ? "+" : rounded < 0 ? "−" : "";
  return sign + Math.abs(rounded) + " nT";
}

export function widestDifference(first, second) {
  let widest = null;
  for (let index = 0; index < first.length; index++) {
    if (!Number.isFinite(first[index]) || !Number.isFinite(second[index])) continue;
    const difference = Math.abs(first[index] - second[index]);
    if (!widest || difference > widest.difference) widest = { index, difference };
  }
  return widest;
}

// Both archive cuts run from noon UTC on the storm date for 42 hours.
// Use UTC arithmetic exclusively, even if a visitor is in a fractional zone.
export function logDays(nights, edition) {
  const days = new Map();
  const length = edition.step_minutes * edition.bin_count * 60_000;
  for (const night of nights) {
    const start = Date.parse(night + "T" + edition.start.slice(11));
    const end = start + length;
    for (let i = Date.parse(night + "T00:00Z"); i < end; i += 86_400_000) {
      const day = new Date(i).toISOString().slice(0, 10);
      const clock = (t) => new Date(t).toISOString().slice(11, 16);
      days.set(day, {
        night,
        first: clock(Math.max(start, i)),
        last: clock(Math.min(end, i + 86_400_000) - 60_000),
      });
    }
  }
  return days;
}

export function logClock(value) {
  const match = /^([01]\d|2[0-3]):?([0-5]\d)$/.exec(value.trim());
  return match ? match[1] + ":" + match[2] : null;
}

export function logReading(days, day, value, step) {
  const bounds = days.get(day);
  const clock = logClock(value);
  if (!bounds || !clock || clock < bounds.first || clock > bounds.last) return null;
  const instant = Date.parse(day + "T" + clock + "Z");
  const start = instant - instant % (step * 60_000);
  return { night: bounds.night, stamp: new Date(start).toISOString().slice(0, 16) + "Z" };
}

// The first and last reading starts in a close-up are one hour apart.
// Near an archive edge slide the window inwards, keeping all 13 points.
export function chartRange(data, index, hour) {
  const last = data.bin_count - 1;
  if (!hour) return { first: 0, last };
  const span = Math.min(last, 60 / data.step_minutes);
  const first = Math.max(0, Math.min(last - span, index - Math.floor(span / 2)));
  return { first, last: first + span };
}

export function readingMinutes(data, index) {
  const start = timeAt(data, index);
  const lastMinute = start + (data.step_minutes - 1) * 60_000;
  return timeText(start) + "–" + timeText(lastMinute).slice(7) + " UTC";
}

export function readingUrl(base, night, stamp, hour = false) {
  const url = new URL(base);
  url.search = new URLSearchParams({ night, utc: stamp });
  if (hour) url.searchParams.set("view", "hour");
  url.hash = "signals";
  return url.href;
}

// Both endpoints must sit on the archive grid. End is exclusive, including at
// the end of the recording, so adjacent windows never double count a bin.
export function peakWindow(edition, from, until) {
  const first = readingIndex(edition, from);
  const end = until === readingStamp(edition, edition.bin_count)
    ? edition.bin_count : readingIndex(edition, until);
  if (first === null || end === null || first >= end) return null;
  const stations = edition.stations.map(({code, name, delta_nT}) => {
    let count = 0, max = -1, peaks = [];
    for (let index = first; index < end; index++) {
      const value = delta_nT[index];
      if (!Number.isFinite(value)) continue;
      count++;
      const size = Math.abs(value);
      if (size > max) {
        max = size;
        peaks = [];
      }
      if (size === max) peaks.push({ index, value });
    }
    return { code, name, count, peaks };
  });
  const [a, b] = stations.map(s => s.peaks[0]?.index);
  const minutes = a == null || b == null ? null : Math.abs(a - b) * edition.step_minutes;
  return { first, end, stations, minutes };
}

export function peakUrl(base, edition, window) {
  const url = new URL(base);
  url.search = new URLSearchParams({
    night: edition.start.slice(0, 10),
    from: readingStamp(edition, window.first),
    until: readingStamp(edition, window.end),
  });
  url.hash = "peaks";
  return url.href;
}

export function aroundCursor(edition, index, hours) {
  const size = Math.min(edition.bin_count, Math.round(60 * hours / edition.step_minutes));
  const first = Math.max(0, Math.min(index - Math.floor(size / 2), edition.bin_count - size));
  return [first, first + size];
}
