from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from refresh import CASES, MINUTES, ROOT, kp_intervals, trace, utc


class SourceTests(unittest.TestCase):
    def test_donki_utc_end_stamps_cannot_skip_an_interval(self):
        first = '2024-10-10T15:00Z'
        rows = [dict(source='NOAA', kpIndex=7.67, observedTime='2024-10-10T18:00Z'),
                dict(source='NOAA', kpIndex=8.33, observedTime='2024-10-10T21:00Z')]
        result = kp_intervals(reversed(rows), first)
        self.assertEqual(result[0], {'start': first, 'end': '2024-10-10T18:00Z', 'value': 7.67})
        for bad in [[], rows[1:], [rows[0], rows[0]], [dict(rows[0], kpIndex=True)],
                    [dict(rows[0], observedTime='2024-10-10T18:01Z')],
                    [dict(rows[0], observedTime='2024-10-10T14:00-04:00')]]:
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                kp_intervals(bad, first)

    def test_malformed_field_vectors_fail_before_averaging(self):
        stamp = '2024-10-10T12:00Z'
        for vector in [[True, 0, 0], [float('nan'), 0, 0], ['0', 0, 0], [123], None]:
            with self.subTest(vector=vector), self.assertRaisesRegex(ValueError, 'magnetic'):
                trace([[stamp, vector, 0]], 99999, datetime.fromisoformat(stamp))

    def test_each_night_matches_its_source_and_the_archive_total(self):
        directory = ROOT / 'web/data'
        archive = json.loads((directory / 'archive.json').read_text())
        self.assertEqual([row['file'] for row in archive['nights']], [case[2] for case in CASES])
        self.assertEqual(archive['count'], sum(row['count'] for row in archive['nights']))
        for (storm_id, title, filename, guide), entry in zip(CASES, archive['nights']):
            with self.subTest(storm_id=storm_id):
                data = json.loads((directory / filename).read_text())
                self.assertEqual(data['storm']['id'], storm_id)
                self.assertEqual(data['title'], title)
                self.assertEqual(data['source_guide'], guide)
                self.assertEqual(data['date'], entry['date'])
                self.assertEqual(data['retrieved'], archive['retrieved'])
                self.assertEqual(data['count'], entry['count'])
                self.assertEqual({s['code'] for s in data['stations']}, {'VIC', 'STJ'})
                self.assertEqual(data['count'], sum(sum(v is not None for v in s['delta_nT']) for s in data['stations']))
                self.assertTrue(all(len(s['delta_nT']) == data['bin_count'] for s in data['stations']))
                for key in ('cme', 'ips', 'mpc'):
                    ids = [record['id'] for record in data['storm'][key]]
                    self.assertEqual(len(ids), len(set(ids)))

    def test_single_fill_breaks_only_its_bin_for_either_date(self):
        for stamp in ('2024-05-10', '2024-10-10'):
            with self.subTest(stamp=stamp):
                start = datetime.fromisoformat(stamp).replace(hour=12, tzinfo=timezone.utc)
                rows = [[utc(start + timedelta(minutes=i)), [100 if i != 87 else 99999, 0, 0], 0]
                        for i in range(MINUTES)]
                baseline, values, valid = trace(rows, 99999, start)
                self.assertEqual(baseline, 100)
                self.assertEqual(valid, 503)
                self.assertEqual(values[16:19], [0, None, 0])
                with self.assertRaisesRegex(ValueError, 'baseline'):
                    trace(rows[1:], 99999, start)

    def test_record_windows_and_utc_alignment_for_published_logbook(self):
        # The radio log and the chart share these boundaries. Stop publication if
        # the upstream interval semantics change, even with unchanged row counts.
        for storm_id, _, filename, _ in CASES:
            with self.subTest(filename=filename):
                data = json.loads((ROOT / 'web/data' / filename).read_text())
                start = datetime.fromisoformat(data['start'])
                end = datetime.fromisoformat(data['end'])
                self.assertEqual(data['date'], storm_id[:10])
                self.assertEqual(data['start'], data['date'] + 'T12:00Z')
                self.assertEqual(end - start, timedelta(hours=42))
                self.assertEqual((data['step_minutes'], data['bin_count']), (5, 504))
                self.assertEqual(data['baseline_end'], utc(start + timedelta(hours=1)))
                self.assertEqual([s['code'] for s in data['stations']], ['VIC', 'STJ'])
                for station in data['stations']:
                    self.assertEqual(station['valid_bins'], sum(v is not None for v in station['delta_nT']))
                storm = data['storm']
                self.assertEqual(len(storm['kp']), {'storm.json': 13, 'october.json': 8}[filename])
                self.assertEqual(storm['time'], storm['kp'][0]['start'])
                prior = datetime.fromisoformat(storm['time'])
                for row in storm['kp']:
                    first, stop = (datetime.fromisoformat(row[key]) for key in ('start', 'end'))
                    self.assertTrue(row['start'].endswith('Z') and row['end'].endswith('Z'))
                    self.assertEqual(prior, first)
                    self.assertTrue(start <= first < stop <= end)
                    self.assertEqual(stop - first, timedelta(hours=3))
                    self.assertEqual((first.hour % 3, first.minute), (0, 0))
                    self.assertTrue(0 <= row['value'] <= 9)
                    prior = stop
                self.assertTrue(storm['cme'] and storm['ips'])
                for shock in storm['ips']:
                    self.assertTrue(start <= datetime.fromisoformat(shock['time']) < end)

    def test_source_rows_may_be_reordered_but_not_duplicated(self):
        start = datetime(2024, 5, 10, 12, tzinfo=timezone.utc)
        rows = [[utc(start + timedelta(minutes=i)), [100 + i, 0, 0], 0] for i in range(MINUTES)]
        baseline, means, count = trace(reversed(rows), 99999, start)
        self.assertEqual((baseline, means[0], means[1], count), (129.5, -27.5, -22.5, 504))
        with self.assertRaisesRegex(ValueError, 'duplicate minute'):
            trace(rows + rows[:1], 99999, start)
