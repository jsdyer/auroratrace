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
