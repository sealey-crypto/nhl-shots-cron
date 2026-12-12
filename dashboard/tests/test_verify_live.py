import io
import json
import unittest
from datetime import datetime,timezone
from dashboard.verify_live import verify


class ReceiptTests(unittest.TestCase):
    def test_live_match_deadline_and_stale_site(self):
        source=dict(artifacts=[dict(id=1,name='nhl-registered-paper-selection-2026-12-12',created_at='2026-12-12T17:00:00Z')])
        current=dict(days=[dict(date='2026-12-12',lanes=dict(a=dict(status='qualified')))])
        def run(minute,body):
            verify(source,current,lambda *a,**kw:io.BytesIO(json.dumps(body).encode()),
                   lambda:datetime(2026,12,12,17,minute,tzinfo=timezone.utc),lambda _:None)
        run(5,current)
        with self.assertRaises(RuntimeError):
            run(6,current)
        with self.assertRaises(RuntimeError):
            run(1,{})
