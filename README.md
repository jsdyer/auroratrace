# Aurora Trace

[Open Aurora Trace](https://coolcode.ca/auroratrace/) to choose between two Canadian storm nights. The shared cursor compares five-minute ground measurements in Victoria, British Columbia, and St. John’s, Newfoundland and Labrador, with the NOAA planetary Kp interval covering the same time. The event log follows NASA’s recorded relationships from the solar eruptions to Earth.

<!-- coolcode:guide -->
Replay a storm or enter October 10, 2024 at 23:29 UTC in the radio logbook. The five-minute average starting at 23:25 puts Victoria 552 nT above its reference and St. John’s 622 nT below. The planetary Kp covers three hours. Neither reading establishes whether a radio path was open.
Compare the two local peaks in May. St. John’s reached its largest absolute change 6 h 10 min before Victoria. Narrow the window to 00:00–06:00 UTC on May 11 to see the order reverse. The separation alone cannot tell you how fast a disturbance travelled.
Taking a camera out tonight? Compare Halifax and Langley in the camera window, then save an hour. Check back tomorrow for the planetary ground reading at the forecast time. A high reading cannot tell you whether the sky was clear.
<!-- /coolcode:guide -->

## Camera window

[Compare two viewpoints](https://coolcode.ca/auroratrace/camera/) over an hour. The opening example was recorded at 04:22 UTC on December 21, 2026. Live requests only run on a button press. The browser fetches NOAA SWPC [OVATION](https://services.swpc.noaa.gov/json/ovation_aurora_latest.json), [recent ground Kp](https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json) on a separate check and two Open-Meteo hourly cloud predictions (CC BY 4.0). The target and observation timestamps come directly from NOAA. The time the browser captured the forecast is separate. Missing data stays missing and the model is only plotted for its target instant.

Location presets are in web/camera/model.mjs. Append a name, geographic coordinates and IANA time zone to sites, preserving earlier indices for stored views. The first release uses approximate Canadian viewpoints. Users can record their northern obstruction separately. The MIT-licensed Astronomy Engine v2.1.19 from Don Cross ships unchanged as vendor/astronomy.mjs with its licence. Sun and Moon heights use topocentric airless coordinates at sea level. Revisit with the same browser to replay the saved values and check the estimated Kp for the completed three-hour interval. Up to seven snapshots are stored locally, with entries older than seven days discarded on the next visit. No account or scheduled refresh is needed for this page. The camera window is copied with the main site by the ordinary build.

## Pick a night

| Night | Eruptions linked by NASA | Interplanetary shock near Earth | Peak Kp in DONKI |
| --- | --- | --- | --- |
| [May 10, 2024](https://coolcode.ca/auroratrace/?night=2024-05-10) | Five CMEs from May 8–9 | May 10 at 16:36 UTC | 9 |
| [October 10, 2024](https://coolcode.ca/auroratrace/?night=2024-10-10) | One CME on October 9 at 02:12 UTC | October 10 at 14:46 UTC | 8.67 |

The May edition opens by default. The selector changes the chart, measurements, reference fields, Kp intervals, event log and source links together. Use “Link to this five-minute reading” below the chart to share an exact instant, such as the [October coast-to-coast contrast](https://coolcode.ca/auroratrace/?night=2024-10-10&utc=2024-10-10T23%3A25Z#signals). Each storm opens at the largest difference between the two stations’ changes unless a valid five-minute UTC reading is supplied. An invalid reading displays a warning. Sharing drops unrelated URL parameters. The evening menu jumps to 9 p.m. at either observatory on either local date. Both station readouts always use the same UTC instant.

NASA supplies the event associations, which may be revised. Several eruptions can contribute to a storm. The May Gannon storm has thirteen NOAA Kp intervals. The October storm has eight and includes a modelled magnetopause crossing at 17:13 UTC on October 10. Each event links to its DONKI record.

Kp is a unitless planetary index from 0 to 9. DONKI dates each three-hour interval by its end. For example, the Kp 9 value timestamped May 11 at 00:00 UTC covers May 10 from 21:00 to midnight. Both storms’ catalogue start times mark the beginning of a Kp interval. Ground measurements or Kp alone cannot establish whether someone saw an aurora.

[May event overview](https://ccmc.gsfc.nasa.gov/storms/may2024/) · [May storm record](https://ccmc.gsfc.nasa.gov/DONKI/view/GST/30693/-1) · [October event overview](https://ccmc.gsfc.nasa.gov/CMR/TimeInterval/viewTI?id=2024-10-TP-01) · [October storm record](https://ccmc.gsfc.nasa.gov/DONKI/view/GST/33913/-1) · [NOAA interval example](https://ccmc.gsfc.nasa.gov/DONKI/view/Alert/30703/1)

## Replay and radio logbook

Select Replay storm to move through all 504 five-minute averages in about 50 seconds. Pause to inspect a reading or use the chart, arrow keys, jump controls and dated event log to move the cursor. The orange marker gives the actual time of the interplanetary shock. For example, the May shock occurred at 16:36 UTC within the 16:35–16:40 average. A shock timestamp and a storm interval boundary describe different events.

The [radio logbook](https://coolcode.ca/auroratrace/#radio) accepts a UTC minute inside either recording in HHMM or HH:MM format. It shows the first and last minutes included in the five-minute average. The first date begins at 12:00 UTC and the last ends at 05:59 UTC, inclusive. No callsign, location or contact details are requested. Switching storms by log time places the storm date and rounded five-minute UTC start in the URL, along with the one-hour view setting if selected.

Try the [one-hour view for 10 October at 2329 UTC](https://coolcode.ca/auroratrace/?night=2024-10-10&utc=2024-10-10T23%3A25Z&view=hour#signals). At 22:55 both stations were below their own references. By 23:25–23:29 Victoria was above and St. John’s was below, while both readings still belonged to the same three-hour planetary Kp interval. The close-up keeps the full chart’s vertical scale and spans 13 five-minute start times, from half an hour before to half an hour after the selected reading where possible. Tap or drag across the chart to inspect nearby readings. The slider and replay cover the full 42 hours. Sharing the close-up centres the chart on the selected reading.

The three example links send only 7.1, 14.2 or 28.4 MHz to Spectrum Explorer’s Canadian allocation lookup. A frequency example gives no operating authorization. Geomagnetic conditions can affect ionospheric propagation, but a magnetometer does not measure radio reception. See [NOAA HF radio communications](https://www.spaceweather.gov/impacts/hf-radio-communications) and [solar flare radio blackouts](https://www.spaceweather.gov/phenomena/solar-flares-radio-blackouts). The separate [aurora outlook](https://coolcode.ca/nasa/#aurora) uses forecast data.

## Local peaks

[Compare both coasts](https://coolcode.ca/auroratrace/?night=2024-05-10#peaks) over the full recording, a window of one or six hours around the shared cursor, or any pair of five-minute boundaries. A window near the start or end slides inward to keep its duration. Native date and time controls represent UTC regardless of browser timezone. The end is exclusive. The link to a comparison includes just the archive date and two UTC boundaries in the query, which the hosting server can see when someone opens it. Editing them runs locally.

Each station uses its original first-hour median throughout. We compare the magnitude of its unrounded saved changes, keep the sign, mark every equal maximum and use the earliest tied reading for the separation. Counts exclude that station’s gaps. Missing observations could conceal a larger departure. No separation is calculated when either station has no usable data. The aligned mini charts share the same field scale within the chosen range. Select **Show on chart** to inspect the exact five-minute bin alongside the other coast and planetary Kp.

On May 11, St. John’s reached −1,170.8 nT at 02:45 UTC while Victoria reached −1,914 nT at 08:55. In the [first six hours of May 11 UTC](https://coolcode.ca/auroratrace/?night=2024-05-10&from=2024-05-11T00%3A00Z&until=2024-05-11T06%3A00Z#peaks), Victoria’s largest change was +901.06 nT at 01:20 UTC, 85 minutes before St. John’s. These differences in bin start times describe two local extremes. They do not measure travel time, cause, visibility or radio reception.

## Ground measurements

The INTERMAGNET archive at the British Geological Survey supplies Natural Resources Canada’s definitive one-minute XYZF observations. The HAPI datasets are `vic/definitive/PT1M/xyzf` and `stj/definitive/PT1M/xyzf`. X measures the northward field in nanoteslas. The refresh checks the cadence, component order, units and missing-value code in the source metadata.

Each record spans 42 hours, beginning on the 10th at 12:00 UTC and ending on the 12th at 06:00 UTC, exclusive. Each station’s reference is its median X from 12:00 to 12:59 UTC on the first day of that record. Subtracting the reference from each subsequent five-minute mean puts the changes on a shared scale. A displayed time marks the beginning of its five-minute interval. If any constituent minute is missing, the station’s line breaks at that interval. The readout rounds to the nearest nanotesla. Small changes that would round to zero retain their sign and snapshot precision so you can see which side of the reference they fall on. The JSON retains two decimal places. Averaging smooths brief excursions.

Natural Resources Canada operates and supports both observatories. INTERMAGNET promotes observatory standards and distributes the data. The derived traces are provided under INTERMAGNET’s CC BY-NC 4.0 terms. Each public snapshot links the source observations and station metadata. The browser reads the archive from this site. The app does not use local storage. Shared URLs can appear in browser history.

[INTERMAGNET archive](https://imag-data.bgs.ac.uk/GIN_V1/hapi) · [Data conditions](https://intermagnet.org/data_conditions.html) · [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) · [May snapshot](https://coolcode.ca/auroratrace/data/storm.json) · [October snapshot](https://coolcode.ca/auroratrace/data/october.json)

## Build and refresh

The default build works offline with the checked-in editions. A monthly GitHub Actions job rechecks the historical events using NASA CCMC’s keyless service, with the NASA gateway’s public demonstration key as a fallback. It checks both INTERMAGNET records and publishes only after both editions validate. A failed refresh leaves the last published site in place. The retrieved date records the source check, separate from the 2024 observation dates. The [archive manifest](https://coolcode.ca/auroratrace/data/archive.json) reports the retrieval date, per-night counts and total.

The radio lookup and chart share the storm dates in `web/app.mjs`, and their UTC interval logic lives in `web/model.mjs`. For another storm, review its exact DONKI ID and associated events, add matching entries to `CASES` and `cases`, add the storm option to `web/index.html`, and extend the archive tests. Keep the noon UTC start and 42-hour duration or update both consumers.

Run `python3 scripts/refresh.py` to refresh, `node --test tests/*.test.mjs` and `python3 -m unittest discover -s tests -v` to test, then `python3 scripts/build.py` to build the static site in `dist/`. For browser tests, install the pinned dependency in `tests/browser-requirements.txt`, install Chromium with Playwright and run `python3 tests/browser_smoke.py`.

<!-- schedule-reliability -->
## Schedule reliability

GitHub Actions schedules refreshes through [refresh.yml](.github/workflows/refresh.yml). GitHub can disable public schedules after 60 days of inactivity. The weekly [schedule guard](.github/workflows/schedule-guard.yml) asks GitHub to keep the listed workflows and the guard itself enabled. It can restore workflows disabled for inactivity, respects manual disables and never collects data.

The [CoolCode VPS watchdog](https://github.com/jsdyer/jsdyer.github.io/tree/main/services/refresh-watchdog) checks the central registry every five minutes. With GitHub App access, it can request an overdue run through GitHub Actions after a grace period. A dispatch alone does not confirm publication. Compare the [run history](https://github.com/jsdyer/auroratrace/actions) with the [published freshness data](https://coolcode.ca/auroratrace/data/archive.json).
<!-- /schedule-reliability -->
