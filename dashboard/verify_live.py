"""Measure from the original GitHub server receipt to the public JSON read."""
from datetime import datetime, timezone
import json
from pathlib import Path
import sys
import os
from time import sleep
from urllib.request import urlopen

SITE = 'https://nhl-parlay-command-centre.onrender.com/featured-strategies.json'


def verify(source, expected, fetch=urlopen, now=lambda: datetime.now(timezone.utc), pause=sleep, *, replay=False):
    item, = [a for a in source['artifacts'] if a['name'].startswith(
        ('nhl-registered-paper-selection-', 'nhl-registered-paper-results-'))]
    saved = datetime.fromisoformat(item['created_at'])
    started = now() if replay else saved
    if replay:
        print(f"REPLAY of artifact {item['id']} saved {saved.isoformat()}. Original delivery time excluded.")
    day = item['name'][-10:]
    row, = [d for d in expected['days'] if d['date']==day]
    if '-results-' in item['name']:
        if not row['finalized']:
            raise ValueError('Settlement missing from projection')
    elif not all(lane['status'] in ('qualified','no_qualifier','partial_forecast','missing_prices','missing_stability')
                 for lane in row['lanes'].values()):
        raise ValueError('Selection missing from projection')
    for attempt in range(20):
        try:
            with fetch(SITE+'?receipt='+str(item['id'])+'-'+str(attempt)+'-'+str(started.timestamp()),timeout=5) as response:
                live=json.loads(response.read(8*1024**2))
        except (OSError,ValueError):
            live=None
        at=now()
        lag=(at-started).total_seconds()
        if live==expected:
            print(f"Artifact {item['id']} saved {saved.isoformat()} matched {SITE} at {at.isoformat()} ({lag:.1f}s since {started.isoformat()})")
            if 0<=lag<=300:
                return
            raise RuntimeError('Live match outside the five-minute window')
        if lag>=300:
            break
        pause(5)
    raise RuntimeError('No verified public match within bounded observation period')


if __name__=='__main__':
    verify(*(json.loads(Path(p).read_bytes()) for p in sys.argv[1:]),
           replay=os.environ.get("FEATURED_REPLAY") == "true")
