// Run: node tests/logic.test.mjs   (copies src into a temp ESM folder so Node can import it)
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import assert from 'node:assert/strict';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rd-'));
fs.writeFileSync(path.join(tmp, 'package.json'), '{"type":"module"}');
for (const f of ['data.js', 'park-detect.js', 'i18n.js', 'i18n-extra.js', 'i18n-campaigns.js', 'i18n-build5.js']) fs.writeFileSync(path.join(tmp, f), fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8').replace(/from '\.\/(i18n-\w+)'/g, "from './$1.js'"));
const D = await import(path.join(tmp, 'data.js')); const P = await import(path.join(tmp, 'park-detect.js')); const I = await import(path.join(tmp, 'i18n.js'));
let n = 0; const ok = (name, fn) => { fn(); n++; };

const shj = { em: 'SHJ', code: '3', num: '12345' }, dxb = { em: 'DXB', code: 'A', num: '54321' }, auh = { em: 'AUH', code: '1', num: '777' };
ok('Dubai SMS, Dubai plate', () => assert.equal(D.buildSms('DXB', dxb, { zone: '335a', hours: 2 }), 'A54321 335A 2'));
ok('Dubai SMS, Sharjah plate', () => assert.equal(D.buildSms('DXB', shj, { zone: '335A', hours: 1 }), 'SHJ3 12345 335A 1'));
ok('Dubai SMS needs zone', () => assert.equal(D.buildSms('DXB', dxb, { zone: '', hours: 1 }), ''));
ok('Dubai bad zone', () => assert.equal(D.buildSms('DXB', dxb, { zone: '33 5A x', hours: 1 }), ''));
ok('Arabic digits in zone', () => assert.equal(D.buildSms('DXB', dxb, { zone: '٣٣٥A', hours: 1 }), 'A54321 335A 1'));
ok('Sharjah SMS', () => assert.equal(D.buildSms('SHJ', shj, { hours: 5 }), 'SHJ 12345 5'));
ok('Sharjah invalid hours → first allowed', () => assert.equal(D.buildSms('SHJ', shj, { hours: 4 }), 'SHJ 12345 1'));
ok('Abu Dhabi SMS', () => assert.equal(D.buildSms('AUH', auh, { type: 'P', hours: 2 }), 'AUH 1 777 P 2'));
ok('Ajman SMS', () => assert.equal(D.buildSms('AJM', shj, {}), 'SHJ 3 12345'));
ok('Fujairah has no SMS', () => assert.equal(D.buildSms('FUJ', shj, {}), null));
ok('No vehicle', () => assert.equal(D.buildSms('SHJ', undefined, {}), null));

const uae = (iso) => new Date(iso + '+04:00');
ok('Salik peak Mon 08:00', () => assert.equal(D.salikCharge(uae('2026-10-26T08:00:00')), 6.3));
ok('Salik off-peak Mon 12:00', () => assert.equal(D.salikCharge(uae('2026-10-26T12:00:00')), 4.2));
ok('Salik free 03:00', () => assert.equal(D.salikCharge(uae('2026-10-26T03:00:00')), 0));
ok('Salik Sunday peak hour = 4.20', () => assert.equal(D.salikCharge(uae('2026-10-25T08:00:00')), 4.2));
ok('Salik 00:30 off-peak', () => assert.equal(D.salikCharge(uae('2026-10-26T00:30:00')), 4.2));
const t0 = uae('2026-10-26T08:00:00');
ok('Pair rule: Safa N then S within 1h free', () => assert.equal(D.crossingCharge('safa-s', new Date(t0.getTime() + 20 * 60e3), [{ gate: 'safa-n', date: t0.toISOString(), charge: 6.3 }]), 0));
ok('Duplicate within 10 min ignored', () => assert.equal(D.crossingCharge('barsha', new Date(t0.getTime() + 5 * 60e3), [{ gate: 'barsha', date: t0.toISOString(), charge: 6.3 }]), null));
ok('Same gate after 9h charged (17:00 peak)', () => assert.equal(D.crossingCharge('barsha', new Date(t0.getTime() + 9 * 3600e3), [{ gate: 'barsha', date: t0.toISOString(), charge: 6.3 }]), 6.3));

ok('Paid parking Dubai Sun = free', () => assert.equal(D.isPaidTime('DXB', uae('2026-10-25T12:00:00')), false));
ok('Paid parking Dubai Mon noon', () => assert.equal(D.isPaidTime('DXB', uae('2026-10-26T12:00:00')), true));
ok('Sharjah Fri free', () => assert.equal(D.isPaidTime('SHJ', uae('2026-10-30T12:00:00')), false));
ok('Ajman afternoon break', () => assert.equal(D.isPaidTime('AJM', uae('2026-10-26T14:00:00')), false));
ok('No reminders in Fujairah', () => assert.equal(D.isPaidTime('FUJ', uae('2026-10-26T10:00:00')), false));
ok('No reminders in RAK', () => assert.equal(D.isPaidTime('RAK', uae('2026-10-26T10:00:00')), false));
ok('RAK has no SMS', () => assert.equal(D.buildSms('RAK', shj, { zone: '335A', hours: 1 }), null));
ok('Parking emirates', () => assert.deepEqual(D.PARKING_EMIRATES, ['DXB', 'SHJ', 'AUH', 'AJM']));

ok('Emirate: Kalba', () => assert.equal(D.emirateAt({ lat: 25.05, lng: 56.355 }), 'SHJ'));
ok('Emirate: Dubai Marina', () => assert.equal(D.emirateAt({ lat: 25.08, lng: 55.14 }), 'DXB'));
ok('Emirate: Abu Dhabi', () => assert.equal(D.emirateAt({ lat: 24.47, lng: 54.37 }), 'AUH'));
ok('Emirate: Ajman', () => assert.equal(D.emirateAt({ lat: 25.40, lng: 55.50 }), 'AJM'));
ok('Emirate: Fujairah city', () => assert.equal(D.emirateAt({ lat: 25.13, lng: 56.33 }), 'FUJ'));
ok('Emirate: outside UAE', () => assert.equal(D.emirateAt({ lat: 30, lng: 40 }), null));

const now = new Date('2026-10-27T10:00:00+04:00');
ok('Abu Dhabi 35% within 60 days', () => assert.equal(D.fineOffer({ iss: 'adp', date: '2026-10-01', amount: 400 }, now).pct, 35));
ok('Abu Dhabi 25% after 60 days', () => assert.equal(D.fineOffer({ iss: 'adp', date: '2026-06-01', amount: 400 }, now).pct, 25));
ok('Severe: no discount', () => assert.equal(D.fineOffer({ iss: 'shj', date: '2026-10-01', amount: 400, severe: true }, now), null));
ok('Dubai: none unless entered', () => assert.equal(D.fineOffer({ iss: 'dxb', date: '2026-10-01', amount: 400 }, now), null));
ok('Manual discount', () => assert.equal(D.fineOffer({ iss: 'dxb', date: '2026-10-01', amount: 400, manualPct: 25, manualUntil: '2026-11-30' }, now).pct, 25));
ok('Paid: none', () => assert.equal(D.fineOffer({ iss: 'adp', date: '2026-10-01', amount: 400, paid: true }, now), null));
ok('Discount math', () => assert.equal(D.discounted(600, 35), 390));

ok('Vehicle ok', () => assert.deepEqual(D.validateVehicle({ em: 'DXB', code: 'a', num: '١٢٣' }).vehicle.code + D.validateVehicle({ em: 'DXB', code: 'a', num: '١٢٣' }).vehicle.num, 'A123'));
ok('Vehicle no code', () => assert.equal(D.validateVehicle({ em: 'DXB', code: '', num: '123' }).error, 'errCode'));
ok('Vehicle bad num', () => assert.equal(D.validateVehicle({ em: 'DXB', code: 'A', num: '12a' }).error, 'errNum'));
ok('Vehicle injection', () => assert.equal(D.validateVehicle({ em: 'DXB', code: '<b>', num: '1' }).vehicle.code, 'B'));
ok('Vehicle duplicate', () => assert.equal(D.validateVehicle({ em: 'DXB', code: 'A', num: '1' }, [{ em: 'DXB', code: 'A', num: '1' }]).error, 'errDup'));
ok('Date parse', () => assert.equal(D.parseDate('2026-02-30'), null));
ok('Date parse ok', () => assert.ok(D.parseDate('2026-10-27')));

// Fine discount campaigns
const camp = { id: 'shj-50', iss: 'shj', pct: 50, start: '2026-11-01', end: '2026-11-30', url: 'https://www.shjpolice.gov.ae/x' };
ok('Campaign parse ok', () => assert.equal(D.parseCampaigns({ campaigns: [camp] }).length, 1));
ok('Campaign parse junk', () => assert.deepEqual(D.parseCampaigns(null), []));
ok('Campaign bad issuer', () => assert.equal(D.parseCampaigns({ campaigns: [{ ...camp, iss: 'xx' }] }).length, 0));
ok('Campaign bad pct', () => assert.equal(D.parseCampaigns({ campaigns: [{ ...camp, pct: 150 }] }).length, 0));
ok('Campaign http url', () => assert.equal(D.parseCampaigns({ campaigns: [{ ...camp, url: 'http://x.ae' }] }).length, 0));
ok('Campaign js url', () => assert.equal(D.parseCampaigns({ campaigns: [{ ...camp, payUrl: 'javascript:alert(1)' }] }).length, 0));
ok('Campaign end before start', () => assert.equal(D.parseCampaigns({ campaigns: [{ ...camp, end: '2026-10-01' }] }).length, 0));
ok('Campaign bad date', () => assert.equal(D.parseCampaigns({ campaigns: [{ ...camp, start: '1 Nov' }] }).length, 0));
ok('Campaign note kept', () => assert.equal(D.parseCampaigns({ campaigns: [{ ...camp, note: { en: 'Not for serious violations', ar: 1 } }] })[0].note.ar, undefined));
ok('Campaign upcoming', () => assert.equal(D.campaignStatus(camp, new Date(2026, 9, 31, 23)), 'upcoming'));
ok('Campaign active first day', () => assert.equal(D.campaignStatus(camp, new Date(2026, 10, 1, 0, 1)), 'active'));
ok('Campaign active last evening', () => assert.equal(D.campaignStatus(camp, new Date(2026, 10, 30, 23, 30)), 'active'));
ok('Campaign ended', () => assert.equal(D.campaignStatus(camp, new Date(2026, 11, 1, 0, 1)), 'ended'));
ok('Campaign reminders', () => assert.deepEqual(D.campaignReminders(camp, new Date(2026, 9, 1)).map((r) => r.kind + r.at.getDate()), ['start1', '3d27', 'last30']));
ok('Campaign reminders mid-way', () => assert.deepEqual(D.campaignReminders(camp, new Date(2026, 10, 28)).map((r) => r.kind), ['last']));
ok('Campaign one day', () => assert.deepEqual(D.campaignReminders({ ...camp, end: '2026-11-01' }, new Date(2026, 9, 1)).map((r) => r.kind), ['start']));
ok('Campaign order', () => assert.deepEqual(D.visibleCampaigns([camp, { ...camp, id: 'b', end: '2026-11-10' }, { ...camp, id: 'old', end: '2026-10-02', start: '2026-10-01' }, { ...camp, id: 'up', start: '2026-12-01', end: '2026-12-05' }], new Date(2026, 10, 5)).map((c) => c.id), ['b', 'shj-50', 'up']));
const shipped = JSON.parse(fs.readFileSync(new URL('../campaigns.json', import.meta.url), 'utf8'));
ok('campaigns.json is valid', () => assert.equal(D.parseCampaigns(shipped).length, shipped.campaigns.length));

ok('Every Salik gate has a name', () => D.GATES.forEach((g) => assert.ok(I.T.en['gate_' + g.id], g.id)));

// Parking detection on simulated trips (src/park-detect.js). Second by second: GPS updates every 30 m
// (or none when iOS holds them back), the ~100 m circle that wakes the app, the step counter, and the
// fallback reminder. Each trip returns when "Did you pay?" would appear.
function trip(steps, { gpsAfterStop = true, stepCounter = true, wait = 10 } = {}) {
  const start = Date.UTC(2026, 9, 29, 6, 0, 0); // 10:00 UAE, a Thursday
  let t = start, x = 0, speed = 0;             // metres east of a Kalba street
  const pos = (dx = 0) => ({ lat: 25.0742, lng: 56.3553 + (x + dx) / 100800 });
  let drive = {}, anchor = null, fireAt = null, lastGps = null, stoppedOnce = false;
  const stepTimes = []; const fired = [];
  // like stepsSince() in src/location.js: steps in the last RECENT_STEPS_S s, not before the car last moved
  const recentSteps = () => { const from = Math.max(drive.lastMoving ? new Date(drive.lastMoving).getTime() : 0, t - P.RECENT_STEPS_S * 1000); return stepTimes.filter((s) => s > from).length; };
  const apply = (r, kind) => {
    drive = r.drive;
    if (r.action === 'arm') { fireAt = t + wait * 60e3; const p = pos(); if (!anchor || D.distanceM(p, anchor) >= 50) anchor = p; }
    if (r.action === 'ask') { fired.push({ at: (t - start) / 1000, speed, kind, how: 'now' }); fireAt = null; }
  };
  const ev = (e) => apply(P.runDriveEvents(drive, [e], D.distanceM, { wait }), e.kind);
  for (const [kind, secs, kmh = 0] of steps) {
    for (let i = 0; i < secs; i++) {
      t += 1000; const walk = kind === 'walk' || kind === 'walkback';
      speed = walk ? 1.4 : kmh / 3.6;
      x += kind === 'walkback' ? -1.4 : speed;
      if (walk) { stepTimes.push(t); if (i % 5 === 0) stepTimes.push(t); } // ~1.2 steps a second
      if (kind !== 'drive') stoppedOnce = true;
      const steps = stepCounter ? recentSteps() : null; const p = pos();
      const gpsOn = gpsAfterStop || !stoppedOnce || kind === 'drive' && i > 30;
      if (kind === 'jitter' && i % 8 === 0) { // parked, GPS wobbling ±35 m at ±34-42 m accuracy, ~0 speed (log 3 Nov 16:07)
        const q = pos(((i * 37) % 70) - 35); ev({ type: 'loc', t, ...q, speed: i % 16 ? -1 : 0.55, accuracy: 34 + (i % 9), steps, kind });
      }
      if (kind === 'coarse' && i % 4 === 0) { // driving on after a light, iOS gives only Wi-Fi/cell positions (logs 18:24, 16:57)
        const accs = [52, 111, 69, 1414, 259, 281, 181, 142, 150, 185, 272, 94, 130, 700, 799]; const a = accs[(i / 4) % accs.length];
        const q = pos((((i * 53) % 200) - 100) / 100 * a * 0.7); ev({ type: 'loc', t, ...q, speed: -1, accuracy: a, steps, kind });
        if (anchor && D.distanceM(q, anchor) > P.ANCHOR_RADIUS) { anchor = null; ev({ type: 'exit', t, ...q, accuracy: a, steps, kind }); }
      }
      if (kind === 'drift' && i % 60 === 0) { // indoors: a jump of 150-400 m with unknown speed and poor accuracy every minute
        const q = pos(150 + (i % 250)); ev({ type: 'loc', t, ...q, speed: -1, accuracy: 120, steps, kind });
        if (anchor && D.distanceM(q, anchor) > P.ANCHOR_RADIUS) { anchor = null; ev({ type: 'exit', t, ...q, accuracy: 90, steps, kind }); }
      }
      if (gpsOn && !['drift', 'jitter', 'coarse'].includes(kind) && (!lastGps || D.distanceM(p, lastGps) >= 30)) { lastGps = p; ev({ type: 'loc', t, ...p, speed: walk ? 1.4 : speed, accuracy: 8, steps, kind }); }
      if (!['drift', 'jitter', 'coarse'].includes(kind) && anchor && D.distanceM(p, anchor) > P.ANCHOR_RADIUS) { anchor = null; ev({ type: 'exit', t, ...p, accuracy: 10, steps, kind }); }
      if (fireAt && t >= fireAt) { fired.push({ at: (t - start) / 1000, speed, kind, how: 'fallback' }); fireAt = null; drive = { ...drive }; }
    }
  }
  return fired;
}
const drivingWhen = (f) => f.filter((e) => e.speed > 2);
ok('Trip: red light 1 min then drive on, GPS normal → no question', () => assert.deepEqual(trip([['drive', 300, 60], ['stop', 60], ['drive', 600, 60]]), []));
ok('Trip: red light then drive on, iOS holds GPS back → circle wakes it, no question', () => assert.deepEqual(trip([['drive', 300, 60], ['stop', 60], ['drive', 600, 60]], { gpsAfterStop: false }), []));
ok('Trip: 117 km/h after a short stop never gets asked', () => assert.deepEqual(drivingWhen(trip([['drive', 120, 117], ['stop', 40], ['drive', 900, 117]], { gpsAfterStop: false })), []));
ok('Trip: crawling traffic 7 km/h for 12 min → no question', () => assert.deepEqual(trip([['drive', 200, 50], ['drive', 720, 7], ['drive', 200, 50]]), []));
ok('Trip: several lights in a row → no question', () => assert.deepEqual(trip([['drive', 120, 50], ['stop', 90], ['drive', 60, 40], ['stop', 120], ['drive', 60, 40], ['stop', 45], ['drive', 300, 60]], { gpsAfterStop: false }), []));
ok('Trip: park and walk away → asked within 30 s', () => { const f = trip([['drive', 300, 50], ['stop', 20], ['walk', 120]]); assert.equal(f.length, 1); assert.equal(f[0].how, 'now'); assert.ok(f[0].at - 320 <= 30, `asked after ${f[0].at - 320} s`); });
ok('Trip: park and walk away, GPS held back → circle + steps ask', () => { const f = trip([['drive', 300, 50], ['stop', 20], ['walk', 180]], { gpsAfterStop: false }); assert.equal(f.length, 1); assert.equal(f[0].how, 'now'); });
ok('Trip: park and stay in the car → asked after the in-car wait', () => { const f = trip([['drive', 300, 50], ['stop', 15 * 60]]); assert.equal(f.length, 1); assert.equal(f[0].how, 'fallback'); assert.ok(Math.abs(f[0].at - 300 - 600) < 30); });
ok('Trip: in-car wait 5 min setting', () => { const f = trip([['drive', 300, 50], ['stop', 15 * 60]], { wait: 5 }); assert.ok(Math.abs(f[0].at - 300 - 300) < 30); });
ok('Trip: asked only once per stop', () => assert.equal(trip([['drive', 300, 50], ['stop', 20], ['walk', 600]]).length, 1));
ok('Trip: no step counter (Android) walk away → asked by walking speed', () => { const f = trip([['drive', 300, 50], ['stop', 20], ['walk', 120]], { stepCounter: false }); assert.equal(f[0].how, 'now'); });
ok('Trip (build 5 bug): park, fallback asks, walk around 1 h, return, pull out slowly → no question while driving', () => {
  const f = trip([['drive', 300, 50], ['stop', 15 * 60], ['walk', 600], ['stop', 3600], ['walkback', 600], ['stop', 30], ['drive', 40, 6], ['drive', 600, 50]]);
  assert.deepEqual(f.filter((e) => e.kind === 'drive').map((e) => e.at), []); });
ok('Trip (build 5 bug): park, walk off (asked), come back after 2 h, drive off → asked once only', () => {
  const f = trip([['drive', 300, 50], ['stop', 20], ['walk', 300], ['stop', 7200], ['walkback', 300], ['stop', 30], ['drive', 40, 6], ['drive', 600, 50]]);
  assert.equal(f.length, 1); assert.equal(f[0].kind, 'walk'); });
ok('Trip (build 5 bug): parked indoors, GPS drifts every minute → still asked after the in-car wait', () => {
  const f = trip([['drive', 300, 50], ['stop', 20], ['drift', 30 * 60]], { gpsAfterStop: false });
  assert.equal(f.length, 1); assert.equal(f[0].how, 'fallback'); assert.ok(Math.abs(f[0].at - 300 - 600) < 30, `asked at ${f[0].at - 300} s`); });
ok('Trip: parked indoors with drift, then drive home → nothing while driving', () => {
  const f = trip([['drive', 300, 50], ['stop', 20], ['drift', 3600], ['drive', 40, 6], ['drive', 600, 50]], { gpsAfterStop: false });
  assert.deepEqual(f.filter((e) => e.kind === 'drive'), []); });
ok('Build 5 log: 40 "left circle" in a few seconds at the same stale spot → reminder pushed back once at most', () => {
  let d = { lastMoving: new Date(0).toISOString(), lastLat: 25.0742, lastLng: 56.3553, asked: false }; let arms = 0;
  for (let i = 0; i < 40; i++) { const r = P.onDriveEvent(d, { type: 'exit', t: 600000 + i * 150, lat: 25.0742, lng: 56.3553 + 0.002, accuracy: 10, steps: 0 }, D.distanceM); d = r.drive; if (r.action === 'arm') arms++; }
  assert.ok(arms <= 1, `${arms} arms`); });
ok('Log 3 Nov 16:07: paid, parked, GPS wobbling ±35 m with 0 steps → nothing re-arms (the paid ticket stays)', () => {
  const f = trip([['drive', 300, 50], ['stop', 20], ['jitter', 15 * 60]], { wait: 5 });
  assert.equal(f.length, 1); assert.equal(f[0].how, 'fallback'); assert.ok(Math.abs(f[0].at - 300 - 300) < 30, `asked at ${f[0].at - 300} s`); });
ok('Saif 3 Nov: two stops 1 km apart, GPS wobbling at the second → asked at both, once each', () => {
  const f = trip([['drive', 300, 50], ['stop', 6 * 60], ['walk', 60], ['walkback', 60], ['stop', 20], ['drive', 70, 50], ['stop', 20], ['jitter', 10 * 60]], { wait: 5 });
  assert.equal(f.length, 2, JSON.stringify(f)); });
ok('Getting out right after the fallback asked → not asked a second time', () => {
  const f = trip([['drive', 300, 50], ['stop', 6 * 60], ['walk', 120]], { wait: 5 });
  assert.equal(f.length, 1, JSON.stringify(f)); });
ok('Logs 18:24 and 16:57: stop at a light, then only coarse Wi-Fi/cell positions while driving on → no question while driving', () => {
  const f = trip([['drive', 300, 30], ['stop', 45], ['coarse', 12 * 60, 30]], { wait: 5, gpsAfterStop: false });
  assert.deepEqual(f.filter((e) => e.kind === 'coarse'), []); });
ok('Trip: unknown speed (-1) while driving still counts as driving', () => { let d = {}; for (let i = 0; i < 20; i++) d = P.onDriveEvent(d, { type: 'loc', t: i * 3000, lat: 25, lng: 56 + i * 0.0012, speed: i ? -1 : 15 }, D.distanceM).drive; assert.ok(new Date(d.lastMoving).getTime() >= 16 * 3000, 'still counted as driving every ~300 m'); });

ok('Sharjah paid until midnight (from 1 Jul 2026)', () => { assert.equal(D.isPaidTime('SHJ', uae('2026-10-29T23:30:00')), true); assert.equal(D.isPaidTime('SHJ', uae('2026-10-30T23:30:00')), false); });
ok('Price Sharjah 2 h = AED 5', () => assert.deepEqual(D.parkingPrice('SHJ', { hours: 2 }), { aed: 5 }));
ok('Price Abu Dhabi premium 2 h = AED 6', () => assert.deepEqual(D.parkingPrice('AUH', { hours: 2, type: 'P' }), { aed: 6 }));
ok('Price Dubai is a range', () => assert.deepEqual(D.parkingPrice('DXB', { hours: 1 }), { from: 2, to: 6 }));
ok('No price for Fujairah', () => assert.equal(D.parkingPrice('FUJ'), null));
ok("Fine dated today is fine in the morning", () => { const morning = new Date(2026, 9, 30, 9, 0); assert.equal(D.notFuture(D.parseDate('2026-10-30'), morning), true); assert.equal(D.notFuture(D.parseDate('2026-10-31'), morning), false); });
ok('Free days from campaigns.json', () => {
  const fd = D.parseFreeDays({ freeDays: [{ from: '2026-12-02', to: '2026-12-03', emirates: ['DXB', 'SHJ', 'XX'], name: { en: 'National Day', ar: 'عيد الاتحاد' } }, { from: 'bad' }] });
  assert.equal(fd.length, 1); assert.deepEqual(fd[0].emirates, ['DXB', 'SHJ']);
  assert.equal(D.freeDayOn('SHJ', uae('2026-12-03T23:30:00'), fd)?.name.en, 'National Day');
  assert.equal(D.freeDayOn('SHJ', uae('2026-12-04T00:30:00'), fd), null);
  assert.equal(D.freeDayOn('AUH', uae('2026-12-02T10:00:00'), fd), null); });
ok('Paid ticket: no "Did you pay?" near the paid spot while it runs (feedback 29)', () => {
  const now = new Date(Date.UTC(2026, 11, 8, 10, 0)); const p = { status: 'paid', until: new Date(now.getTime() + 30 * 60e3).toISOString(), lat: 25.0742, lng: 56.3553 };
  assert.equal(D.coveredByTicket(p, { lat: 25.0745, lng: 56.3556 }, now, D.distanceM), true);       // walked off, same spot
  assert.equal(D.coveredByTicket(p, { lat: 25.0900, lng: 56.3553 }, now, D.distanceM), false);      // ~1.7 km away: a new stop
  assert.equal(D.coveredByTicket(p, { lat: 25.0742, lng: 56.3553 }, new Date(now.getTime() + 31 * 60e3), D.distanceM), false); // ended
  assert.equal(D.coveredByTicket({ ...p, status: 'awaiting' }, { lat: 25.0742, lng: 56.3553 }, now, D.distanceM), false); });
ok('Update notice: version compare', () => { assert.equal(D.isNewerVersion('1.0.1', '1.0.0'), true); assert.equal(D.isNewerVersion('1.0.0', '1.0.0'), false); assert.equal(D.isNewerVersion('1.10.0', '1.9.9'), true); assert.equal(D.isNewerVersion('1.0', '1.0.1'), false); assert.equal(D.isNewerVersion('x', '1.0.0'), false); assert.equal(D.isNewerVersion('1.1.0', null), false); });
ok('campaigns.json latestVersion is a version', () => assert.match(shipped.latestVersion, /^\d+\.\d+\.\d+$/));

// 12-hour times (Saif): Arabic with full words
ok('12h English', () => { I.setLangCode('en'); assert.equal(I.hrsOf('DXB'), 'Mon–Sat 8:00 AM–10:00 PM'); assert.equal(I.clock(0, 5), '12:05 AM'); assert.equal(I.clock(12), '12:00 PM'); });
ok('12h Arabic full words', () => { I.setLangCode('ar'); assert.equal(I.clock(8), '8:00 صباحاً'); assert.equal(I.clock(22), '10:00 مساءً'); assert.equal(I.clock(12), '12:00 ظهراً'); assert.equal(I.clock(24), '12:00 منتصف الليل'); assert.ok(!/ص$|م$/.test(I.clock(17))); });
ok('12h AUH ends at midnight', () => { I.setLangCode('en'); assert.match(I.hrsOf('AUH'), /8:00 AM–12:00 AM/); });
ok('No 24-hour times left in paid hours', () => { for (const L of ['en', 'ar', 'hi', 'zh', 'ru']) { I.setLangCode(L); for (const e of ['DXB', 'SHJ', 'AUH', 'AJM']) assert.ok(!/\b(1[3-9]|2\d|0\d):\d{2}\b/.test(I.hrsOf(e)), L + e + ' ' + I.hrsOf(e)); } I.setLangCode('en'); });

// Translations: every language has every key, with the same {placeholders}
const keys = Object.keys(I.T.en);
for (const L of ['ar', 'hi', 'zh', 'ru']) for (const k of keys) {
  ok(`${L}.${k}`, () => {
    assert.ok(I.T[L][k], `missing ${L}.${k}`);
    const ph = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
    assert.equal(ph(I.T[L][k]), ph(I.T.en[k]), `placeholders differ in ${L}.${k}`);
  });
}
console.log(`All ${n} checks passed (${keys.length} strings × 5 languages).`);
