import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  readingIndex,
  readingStamp,
  eveningStops,
  stationClocks,
  timeText,
  fieldText,
  indexAt,
  kpAt,
  linePath,
  timeAt,
} from "../web/model.mjs";
const edition = JSON.parse(
  readFileSync(new URL("../web/data/storm.json", import.meta.url)),
);
test("every five-minute reading has a unique UTC link within its storm", () => {
  for (let i = 0; i < edition.bin_count; i++)
    assert.equal(readingIndex(edition, readingStamp(edition, i)), i);
  for (const value of [null, "bad", "2024-05-11T00:01Z", "2024-05-11T00:00",
    "2024-10-10T23:25Z", "2024-05-12T06:00Z", "2024-15-11T00:00Z"])
    assert.equal(readingIndex(edition, value), null);
});
test("Kp values belong to the three hours before each DONKI observation", () => {
  const bins = edition.storm.kp;
  assert.equal(kpAt(bins, Date.parse("2024-05-10T20:59:00Z")).value, 8.67);
  assert.equal(kpAt(bins, Date.parse("2024-05-10T21:00:00Z")).value, 9);
  assert.equal(kpAt(bins, Date.parse(edition.start)), undefined);
});
test("both traces use the UTC interval containing the selected timestamp", () => {
  const index = indexAt(edition, "2024-05-10T16:36:00Z");
  assert.equal(
    new Date(timeAt(edition, index)).toISOString(),
    "2024-05-10T16:35:00.000Z",
  );
  assert.equal(indexAt(edition, edition.end), edition.bin_count - 1);
  assert.ok(
    edition.stations.every((s) => s.delta_nT.length === edition.bin_count),
  );
});
test("gaps break segments and print an explicit gap", () => {
  assert.equal(
    linePath(
      [1, null, 2, 3],
      (i) => i,
      (v) => v,
    ),
    "M0.00,1.00 M2.00,2.00 L3.00,3.00",
  );
  assert.equal(fieldText(null), "Gap");
  assert.equal(fieldText(-0.46), "−0.46 nT");
  assert.equal(fieldText(0.14), "+0.14 nT");
  assert.equal(fieldText(0), "0 nT");
});

test("October uses its own dates and time-zone-aware 9 p.m. jumps at both observatories", () => {
  const october = { ...edition, start: "2024-10-10T12:00Z" };
  const stops = eveningStops(october);
  assert.deepEqual(
    stops.map((s) => s.name),
    ["St. John’s", "Victoria", "St. John’s", "Victoria"],
  );
  assert.deepEqual(
    stops.slice(0, 2).map((s) => timeText(timeAt(october, s.index))),
    ["10 Oct 23:30", "11 Oct 04:00"],
  );
  assert.equal(
    stationClocks(Date.parse("2024-10-11T04:00Z"))[0].clock,
    "21:00",
  );
});

import { logDays, logReading, readingUrl, widestDifference } from "../web/model.mjs";
const october = JSON.parse(
  readFileSync(new URL("../web/data/october.json", import.meta.url)),
);
test("log minutes map only to their UTC storm and containing five-minute mean", () => {
  const days = logDays([edition.date, october.date], edition);
  assert.equal(days.size, 6);
  for (const data of [edition, october]) {
    for (let minute = 0; minute < 42 * 60; minute++) {
      const instant = new Date(Date.parse(data.start) + minute * 60_000).toISOString();
      const result = logReading(days, instant.slice(0, 10), instant.slice(11, 16), data.step_minutes);
      assert.equal(result.night, data.date);
      assert.equal(readingIndex(data,result.stamp), Math.floor(minute / 5));
    }
  }
  for (const [day, time] of [["2024-05-10", "11:59"],["2024-10-12","06:00"],
    ["2024-10-10","24:00"],["2024-10-11","00:60"],["2024-10-11",""],["2025-05-11","21:00"]])
    assert.equal(logReading(days, day, time, 5), null);
});
test("reading links discard unrelated URL parameters and include only the rounded time", () => {
  const days = logDays([edition.date, october.date], edition);
  const {night, stamp} = logReading(days, "2024-10-10","23:29",5);
  const link = readingUrl("https://example.org/auroratrace/?private=omit#test",night,stamp);
  assert.equal(link,"https://example.org/auroratrace/?night=2024-10-10&utc=2024-10-10T23%3A25Z#signals");
});
test("the highlighted coast-to-coast spread uses corresponding valid deltas", () => {
  for (const [data, stamp, spread] of [[edition,"2024-05-11T08:55Z",1510],[october,"2024-10-10T23:25Z",1174]]) {
    const {index,difference} = widestDifference(...data.stations.map(s=>s.delta_nT));
    assert.equal(readingStamp(data,index),stamp);
    assert.equal(Math.round(difference),spread);
  }
  assert.deepEqual(widestDifference([null, 4, 2, 1],[1000,-5,null,10]),{index:1,difference:9});
  assert.equal(widestDifference([null,1],[1,null]),null);
});
