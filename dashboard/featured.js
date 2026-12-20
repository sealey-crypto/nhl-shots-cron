(() => {
  'use strict';

  const root = document.getElementById('featured-strategies');
  if (!root) return;
  const panel = root.querySelector('[data-featured-content]');
  const notice = root.querySelector('[data-featured-notice]');
  const strategies = {
    'CS70-2': {name: 'C/Spline 70% · two legs', rule: '2+ shots on both legs'},
    'CSS60-3': {name: 'C/Spline 60% · three legs', rule: '2+ shots on every leg · stable shooting'}
  };
  const stateText = {
    no_qualifier: 'No qualifying parlay for this slate.',
    missing_prices: 'FanDuel prices were missing or ineligible at the decision cutoff.',
    missing_stability: 'The verified shooting-stability input was unavailable.',
    no_games: 'No eligible NHL games on this slate.',
    forecast_late: 'GitHub saved the forecast after the eligibility window closed.',
    odds_late: 'The FanDuel delivery arrived too late for this slate.',
    odds_missing: 'No FanDuel delivery was available at cutoff.',
    odds_missing_and_forecast_missing: 'Both the forecast and FanDuel delivery were missing at cutoff.',
    odds_missing_and_forecast_late: 'FanDuel delivery was missing and the forecast arrived late.',
    odds_late_and_forecast_missing: 'FanDuel delivery was late and the forecast was missing.',
    odds_late_and_forecast_late: 'Both inputs arrived too late for this slate.',
    forecast_missing: 'The original forecast was missing at the decision cutoff.',
    delivery_missing: 'No verified selection record is available for this slate.',
    partial_forecast: 'Forecast coverage was incomplete at cutoff. A full-slate qualifier decision is unavailable.',
    delivery_failed: 'Model D could not verify the forecast or price delivery.',
    awaiting_forecast: 'Awaiting the original pregame forecast.',
    awaiting_cutoff: 'Awaiting the common slate T−60 decision.',
    awaiting_official_record: 'Awaiting Model D’s official slate record.',
    schedule_missing: 'The official slate schedule is unavailable.',
    not_started: 'Prospective paper testing has not started.'
  };
  const cad = new Intl.NumberFormat('en-CA', {style: 'currency', currency: 'CAD'});
  const dayFormat = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit'});
  const timeFormat = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Toronto', hour: 'numeric', minute: '2-digit'});
  const percent = n => Number.isFinite(n) ? (100 * n).toFixed(1) + '%' : '—';
  const units = n => Number.isFinite(n) ? n.toFixed(2) + ' u' : '—';
  const odds = n => Number.isFinite(n) ? n.toFixed(2) : '—';
  const money = (n, unit) => Number.isFinite(n) ? cad.format(n * unit) : '—';
  const marketName = {indicative: 'Indicative leg-price product', verified: 'Verified combined FanDuel offer'};
  const safe = s => String(s ?? '—').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
  const status = s => ['pending', 'won', 'lost', 'void'].includes(s) ? s : 'pending';
  const today = () => {
    const pieces = Object.fromEntries(dayFormat.formatToParts(new Date()).map(({type,value}) => [type,value]));
    return [pieces.year, pieces.month, pieces.day].join('-');
  };

  function table(caption, headers, rows) {
    return '<div class="fs-scroll" tabindex="0" aria-label="' + safe(caption) + '"><table><caption>' + safe(caption) +
      '</caption><thead><tr>' + headers.map(h => '<th scope="col">' + safe(h) + '</th>').join('') +
      '</tr></thead><tbody>' + rows.map(row => '<tr>' + row.map(v => '<td>' + safe(v) + '</td>').join('') + '</tr>').join('') +
      '</tbody></table></div>';
  }

  function payout(prices, stake, unit) {
    return Object.entries(marketName).map(([mode, label]) => {
      const item = prices[mode];
      if (item.odds == null) return '<p class="small">' + label + ' unavailable.</p>';
      return '<p class="small"><strong>' + label + ' · ' + odds(item.odds) + '</strong><br>Potential total payout ' +
        money(item.payout, unit) + ' · Potential net profit ' + money(item.payout - stake, unit) + '</p>';
    }).join('');
  }

  function ticket(row, unit) {
    const rows = row.legs.map(leg => {
      const start = Number.isFinite(Date.parse(leg.game_time)) ? timeFormat.format(new Date(leg.game_time)) + ' ET' : '—';
      const grade = leg.shots == null ? status(leg.status) : leg.shots + ' SOG · ' + status(leg.status);
      return [leg.player, leg.team + ' vs ' + leg.opponent + ' · ' + start, percent(leg.probability), odds(leg.odds), grade];
    });
    const settled = Object.entries(row.prices).filter(([, item]) => Number.isFinite(item.net))
      .map(([mode, item]) => safe(marketName[mode]) + ' settled net ' + units(item.net) + ' (' + money(item.net, unit) + ')');
    return '<div class="fs-ticket"><div class="fs-ticket-head"><strong>Paper ticket</strong><span class="fs-status fs-' +
      status(row.status) + '">' + status(row.status) + '</span></div><p class="small">Stake ' + units(row.stake) + ' (' +
      money(row.stake, unit) + ') · Estimated joint probability ' + percent(row.joint_probability) +
      ' <span class="muted">(model probability product)</span></p>' +
      table('FanDuel 2+ shots legs', ['Player', 'Matchup', 'Model probability', 'FanDuel odds', 'Result'], rows) +
      payout(row.prices, row.stake, unit) +
      (settled.length ? '<p class="small">' + settled.join('<br>') + '</p>' : '') +
      (Number.isFinite(row.singles_net) ? '<p class="small">Matched singles net ' + units(row.singles_net) + ' (' +
        money(row.singles_net, unit) + ')</p>' : '') + '</div>';
  }

  function chart(points) {
    if (!points.length) return '<p class="muted">The chart starts with the first settled ticket for this price basis.</p>';
    const values = [0, ...points.map(p => p.net)];
    const lo = Math.min(0, ...values), hi = Math.max(0, ...values);
    const x = i => 12 + i / Math.max(1, values.length - 1) * 440;
    const y = n => 112 - (n - lo) / (hi - lo || 1) * 92;
    const path = values.map((v, i) => x(i).toFixed(2) + ',' + y(v).toFixed(2)).join(' ');
    return '<figure class="fs-chart"><svg viewBox="0 0 464 125" role="img" aria-label="Cumulative net profit, final balance ' +
      safe(units(values.at(-1))) + '"><line x1="12" x2="452" y1="' + y(0) + '" y2="' + y(0) +
      '" stroke="#57738b" stroke-dasharray="4 5"/><polyline points="' + path +
      '" fill="none" stroke="#7de3b7" stroke-width="3" vector-effect="non-scaling-stroke"/></svg><figcaption>From zero to ' +
      safe(units(values.at(-1))) + ' · ' + safe(points[0].date) + ' to ' + safe(points.at(-1).date) + '</figcaption></figure>';
  }

  function periods(label, items, unit) {
    const rows = Object.entries(items).sort(([a], [b]) => b.localeCompare(a));
    return rows.length ? table(label, ['Period', 'Slates', 'Units wagered', 'Net', 'ROI'], rows.map(([k, p]) =>
      [k, p.slates, units(p.staked), units(p.net) + ' (' + money(p.net, unit) + ')', percent(p.roi)])) : '';
  }

  function metrics(summary, unit, combined) {
    const overview = [
      ['Total tickets', summary.tickets],
      ['Win–loss', summary.wins + '–' + summary.losses],
      ['Hit rate', percent(summary.hit_rate)],
      ['Pending / void', summary.pending + ' / ' + summary.void],
      ['Total paper stake', units(summary.total_stake)],
      ['Current / longest losing streak', summary.losing_tickets + ' / ' + summary.longest_losing_tickets]
    ];
    const bases = Object.entries(marketName).map(([mode, label]) => {
      const s = summary.performance[mode];
      return '<details class="fs-detail"' + (mode === 'indicative' ? ' open' : '') + '><summary>' + label + '</summary>' +
        '<dl class="fs-metrics">' + [
          ['Settled exposure', units(s.staked)], ['Net', units(s.net) + ' (' + money(s.net, unit) + ')'],
          ['ROI', percent(s.roi)], ['Max drawdown', units(s.drawdown)], ['Priced win–loss', s.wins + '–' + s.losses],
          ['Losing slates · current / longest', s.losing_slates + ' / ' + s.longest_losing_slates]
        ].map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + safe(v) + '</dd></div>').join('') + '</dl>' +
        '<h4>Cumulative net profit</h4>' + chart(s.chart) +
        periods('Weekly performance', s.weekly, unit) + periods('Monthly performance', s.monthly, unit) + '</details>';
    });
    return '<dl class="fs-metrics">' + overview.map(([k,v]) => '<div><dt>' + k + '</dt><dd>' + safe(v) + '</dd></div>').join('') +
      '</dl>' + (combined ? '<p class="small">Combined results use up to two paper units per slate, one per qualifying strategy.</p>' : '') + bases.join('');
  }

  function modelE(feed, daily, date) {
    const start = '2026-12-21';
    const history = feed.days.filter(d => d.date >= start && d.model_e?.version === 'E1').reverse();
    const resultText = {won:'Won', lost:'Lost', pending:'Pending', short:'No ticket', void:'Void'};
    const summary = key => {
      const n = state => history.filter(d => d.model_e[key] === state).length;
      const wins = n('won'), decided = wins + n('lost');
      return (decided ? wins + '/' + decided + ' · ' + percent(wins / decided) : 'No settled tickets') +
        ' · ' + n('pending') + ' pending · ' + n('void') + ' void';
    };
    const outcome = key => {
      const value = daily?.model_e?.[key];
      if (value === 'short') return 'No ticket · only ' + safe(daily.model_e.available) + ' eligible after caps';
      return resultText[value] || 'No ticket yet';
    };
    const details = e => !e.legs.length ? '' : table(
      e.legs.length === 8 ? 'The first two players form the pair. All eight form the second ticket.' : 'Two-leg ticket',
      ['Player', 'SOG', 'Game · ET', 'Last 40', 'Last 10', 'Role · PP rank', 'FanDuel', 'Result'],
      e.legs.map((l,i) => [(i+1) + '. ' + l.player, l.threshold + '+',
        l.team + ' vs ' + l.opponent + ' · ' + timeFormat.format(new Date(l.game_time)),
        percent(l.l40), percent(l.l10), l.position + ' · #' + l.pp,
        (l.american > 0 ? '+' : '') + l.american, (l.shots == null ? '' : l.shots + ' SOG · ') + resultText[l.status]]));
    const shared = daily?.lanes?.['CS70-2']?.status;
    const message = date < start ? 'Live tracking starts December 21, 2026.' +
      (date === '2026-12-20' ? ' No forecast was available at the December 20 cutoff.' : '') :
      daily?.model_e ? '' : !daily ? 'Waiting for today’s slate record.' :
      (['qualified','no_qualifier','missing_stability'].includes(shared) ? 'Model E selection unavailable.' :
      stateText[shared] || 'Waiting for a verified selection.');
    const card = (key, heading) => '<div class="fs-card"><div class="label">' + heading +
      '</div><h4>' + outcome(key) + '</h4><p class="small">Live record · ' + summary(key) + '</p></div>';
    return '<article class="panel fs-card selected" id="model-e" style="margin-bottom:16px">' +
      '<div class="fs-heading"><h3>Model E · Shot consistency</h3><span class="tag">Paper tracking · ' + safe(date) + '</span></div>' +
      (message ? '<p>' + safe(message) + '</p>' : '') +
      '<div class="fs-grid">' + card('pair','Two legs') + card('eight','Eight legs') + '</div>' +
      (daily?.model_e ? details(daily.model_e) : '') +
      '<details class="fs-detail"><summary>Selection rules</summary><p class="small">Projected top five forwards or top two defencemen by ice time, plus top five on the team for power-play minutes. At least 70% for the selected 2+ or 3+ line over both the last 10 and 40 appearances. FanDuel −650 or better.</p>' +
      '<p class="small">Ranked by last 40, then last 10, then lower threshold and player name. One line per player, two players at most per game. No payout weighting. A missing final shot count voids the affected paper ticket. Same-game availability and combined prices are unverified.</p></details>' +
      '<details class="fs-detail"><summary>Live ticket history · ' + history.length + ' slates</summary>' +
      (history.map(d => '<details class="fs-detail"><summary>' + safe(d.date) + ' · Pair ' + safe(resultText[d.model_e.pair]) +
        ' · Eight ' + safe(resultText[d.model_e.eight]) + '</summary>' + details(d.model_e) + '</details>').join('') ||
        '<p class="small">No live selections recorded yet.</p>') + '</details>' +
      '<details class="fs-detail"><summary>Historical replay · Dec 13–19, 2026</summary>' +
      '<p class="small">The rules were chosen after reviewing these games. Replay results are excluded from the live record.</p>' +
      table('Seven slates · pairs 5/7 · eight-leg tickets 1/5', ['December', 'Pair', 'Eight legs'], [["13", "won", "lost"], ["14", "lost", "No ticket"], ["15", "won", "won"], ["16", "lost", "No ticket"], ["17", "won", "lost"], ["18", "won", "lost"], ["19", "won", "lost"]]) +
      '</details></article>';
  }

  function display(feed) {
    const date = today();
    const daily = feed.days.find(day => day.date === date);
    const old = (Date.now() - Date.parse(feed.as_of)) / 3600000 > 4;
    notice.textContent = feed.initializing ? 'Awaiting the first Model D feed.' : old ? 'Model D feed is stale. Showing its last published performance.' :
      'Model D ledger · updated ' + timeFormat.format(new Date(feed.as_of)) + ' ET';
    const unit = feed.unit_cad;
    const cards = Object.entries(strategies).map(([id, info]) => {
      const lane = daily?.lanes[id];
      const ledger = feed.days.slice().reverse().filter(day => day.lanes[id].tickets.length).map(day =>
        '<details class="fs-detail"><summary>' + safe(day.date) + ' · ' +
        safe(day.lanes[id].tickets.map(t => status(t.status)).join(', ')) + '</summary>' +
        day.lanes[id].tickets.map(t => ticket(t, unit)).join('') + '</details>');
      return '<article class="panel fs-card"><h3>' + info.name + '</h3><p class="small">' + info.rule +
        '</p><h4>Today’s paper ticket</h4>' +
        (lane?.tickets.length ? lane.tickets.map(t => ticket(t, unit)).join('') :
          '<div class="empty">' + safe(lane ? stateText[lane.status] || 'Strategy status unavailable.' :
            'No Model D record has been delivered for today’s slate yet.') + '</div>') +
        '<h4>Prospective performance</h4>' + metrics(feed.summaries[id], unit, false) +
        '<h4>Ticket ledger</h4>' + (ledger.length ? ledger.join('') : '<p class="muted">No paper tickets recorded yet.</p>') + '</article>';
    });
    panel.innerHTML = modelE(feed, daily, date) + '<div class="fs-grid">' + cards.join('') + '</div><article class="panel fs-combined"><h3>Combined C/Spline performance</h3>' +
      metrics(feed.summaries.combined, unit, true) + '</article>';
  }

  let previous;
  let currentDate;
  async function refresh() {
    try {
      const response = await fetch('./featured-strategies.json', {cache: 'no-cache'});
      if (!response.ok) throw new Error('feed unavailable');
      const feed = await response.json();
      if (feed.schema !== 1 || feed.unit_cad !== 10 || !Array.isArray(feed.days) ||
          !Number.isFinite(Date.parse(feed.as_of))) throw new Error('invalid featured feed');
      if (feed.as_of !== previous || today() !== currentDate || notice.dataset.failed) display(feed);
      delete notice.dataset.failed;
      previous = feed.as_of;
      currentDate = today();
    } catch {
      notice.textContent = previous ? 'Model D feed unavailable. Showing the last verified results.' :
        'Model D featured feed unavailable. Today’s qualifying status is unknown.';
      notice.dataset.failed = '1';
    }
  }
  const lunch = root.querySelector('[data-lunch-content]');
  const lunchNotice = root.querySelector('[data-lunch-notice]');
  let lunchVersion;
  const clock = stamp => Number.isFinite(Date.parse(stamp)) ?
    timeFormat.format(new Date(stamp)) + ' ET' : 'Unavailable';

  async function refreshLunch() {
    if (!lunch) return;
    try {
      const response = await fetch('./lunch-preview.json', {cache: 'no-cache'});
      if (!response.ok) throw new Error('Lunch preview unavailable');
      const feed = await response.json();
      if (feed.schema !== 1 || feed.unit_cad !== 10 || !Array.isArray(feed.days))
        throw new Error('Invalid lunch data');
      const current = feed.days.find(row => row.date === today());
      const version = feed.as_of + today();
      if (version === lunchVersion && !lunchNotice.dataset.failed) return;
      const copy = {
        missing_prices: 'No verified FanDuel lunch prices were available.',
        missing_forecast_and_prices: 'No original Model D forecast and verified FanDuel prices were available together before lunch.',
        missing_stability: 'Verified shooting-stability data was unavailable.',
        no_qualifier: 'No lunchtime parlay met the frozen criteria.'
      };
      lunchNotice.textContent = current ? 'Checked ' + clock(feed.as_of) :
        'Awaiting today’s lunchtime preview check.';
      lunch.innerHTML = Object.entries(strategies).map(([id, info]) => {
        const lane = current?.lanes[id];
        const history = feed.days.slice().reverse().filter(day => day.lanes[id].tickets.length);
        return '<div class="fs-card"><h4>' + info.name + '</h4>' +
          '<p class="small">Model D forecast: ' + safe(clock(current?.forecast_at)) +
          ' · FanDuel capture: ' + safe(clock(current?.quote_at)) + '</p>' +
          (lane?.tickets.length ? lane.tickets.map(row => ticket(row, feed.unit_cad)).join('') :
            '<div class="empty">' + safe(copy[lane?.status] || 'Today’s preview has no published status yet.') + '</div>') +
          (history.length ? '<details class="fs-detail"><summary>Lunchtime performance and history</summary>' +
            metrics(feed.summaries[id], feed.unit_cad, false) +
            history.map(day => '<details class="fs-detail"><summary>' + safe(day.date) + '</summary><p class="small">Forecast ' +
              safe(clock(day.forecast_at)) + ' · FanDuel capture ' + safe(clock(day.quote_at)) + '</p>' +
              day.lanes[id].tickets.map(row => ticket(row, feed.unit_cad)).join('') + '</details>').join('') + '</details>' : '') +
          '</div>';
      }).join('');
      lunchVersion = version;
      delete lunchNotice.dataset.failed;
    } catch {
      lunchNotice.textContent = 'The lunchtime preview feed is unavailable.';
      lunchNotice.dataset.failed = '1';
    }
  }
  refresh();
  refreshLunch();
  setInterval(refresh, 300000);
  setInterval(refreshLunch, 300000);
})();
