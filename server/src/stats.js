import { config } from './config.js';

// ---------- date helpers (date-only strings, no timezone surprises) ----------
const toUTC = (d) => new Date(d + 'T00:00:00Z');
const fmt = (dt) => dt.toISOString().slice(0, 10);
export const addDays = (d, n) => { const x = toUTC(d); x.setUTCDate(x.getUTCDate() + n); return fmt(x); };
export const weekStart = (d) => { const x = toUTC(d); const dow = (x.getUTCDay() + 6) % 7; x.setUTCDate(x.getUTCDate() - dow); return fmt(x); };
export const daysBetween = (a, b) => Math.round((toUTC(b) - toUTC(a)) / 86400000);
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: config.tz }).format(new Date());

export const ON_FOOT = new Set(['run', 'trail', 'hike', 'walk']);

// ---------- points ----------
const KM_PTS = { run: 2, trail: 2.5, hike: 1, walk: 0.5, swim: 4, ride: 0.3 };

export function points(a) {
  const min = (a.duration_s || 0) / 60;
  if (a.type === 'strength') return 15 + (min >= 30 ? 5 : 0);
  let p = min >= 10 || a.distance_km > 0 ? 5 : 0;
  p += (KM_PTS[a.type] || 0) * (a.distance_km || 0);
  if (ON_FOOT.has(a.type)) p += (a.elevation_m || 0) / 10;
  if (a.type === 'other') p += Math.min(min / 10, 10);
  return Math.round(Math.min(p, 250));
}

// ---------- finish prediction ----------
// Uses "equivalent flat km" (100 m of climbing ~ 1 km) and Riegel's formula
// to scale a past effort to the race.
const eqKm = (km, gain) => km + gain / 100;

export function predict(acts) {
  const r = config.race;
  const raceEq = eqKm(r.distanceKm, r.gainM);
  const cot = r.cotHours * 3600;
  const ref = today();
  const candidates = acts
    .filter((a) => ['run', 'trail', 'hike'].includes(a.type) && a.distance_km >= 6 && a.elevation_m >= 250 && a.duration_s > 0)
    .map((a) => {
      const e = eqKm(a.distance_km, a.elevation_m);
      const scale = Math.pow(raceEq / e, 1.06);
      return {
        id: a.id, date: a.date, title: a.title, type: a.type,
        distance_km: a.distance_km, elevation_m: a.elevation_m, duration_s: a.duration_s, moving_s: a.moving_s,
        predicted_s: Math.round(a.duration_s * scale),
        moving_predicted_s: a.moving_s ? Math.round(a.moving_s * scale) : null,
        moving_ratio: a.moving_s ? a.moving_s / a.duration_s : null,
        age_days: daysBetween(a.date, ref),
      };
    });
  if (!candidates.length) return null;
  const recent = candidates.filter((c) => c.age_days <= 120);
  const pool = recent.length ? recent : candidates;
  const best = pool.reduce((m, c) => (c.predicted_s < m.predicted_s ? c : m));
  const buffer = cot - best.predicted_s;
  const status = buffer >= 3600 ? 'aman' : buffer >= 0 ? 'mepet' : 'bahaya';
  return { ...best, cot_s: cot, buffer_s: buffer, status, samples: candidates.length };
}

// ---------- mountains for the virtual climb ----------
export const PEAKS = [
  { name: 'Gunung Pancar', m: 800 },
  { name: 'Gunung Salak', m: 2211 },
  { name: 'Gunung Gede', m: 2958 },
  { name: 'Gunung Semeru', m: 3676 },
  { name: 'Gunung Rinjani', m: 3726 },
  { name: 'Gunung Kerinci', m: 3805 },
  { name: 'Puncak Jaya', m: 4884 },
  { name: 'Kilimanjaro', m: 5895 },
  { name: 'Everest', m: 8849 },
];

export function mountain(totalGain) {
  let lap = 0;
  let g = totalGain;
  const top = PEAKS[PEAKS.length - 1].m;
  while (g >= top) { g -= top; lap++; }
  const next = PEAKS.find((p) => p.m > g) || PEAKS[PEAKS.length - 1];
  const prevIdx = PEAKS.indexOf(next) - 1;
  const prev = prevIdx >= 0 ? PEAKS[prevIdx] : { name: 'Basecamp', m: 0 };
  return { total: Math.round(totalGain), lap, current: Math.round(g), reached: prev, next, pct: Math.min(100, (g / next.m) * 100) };
}

// ---------- streaks ----------
function weekCounts(acts) {
  const m = new Map();
  for (const a of acts) { const w = weekStart(a.date); m.set(w, (m.get(w) || 0) + 1); }
  return m;
}

export function weekStreak(acts) {
  const counts = weekCounts(acts);
  const target = config.weeklyTarget;
  let w = weekStart(today());
  let streak = 0;
  if ((counts.get(w) || 0) < target) w = addDays(w, -7); // current week still in progress
  while ((counts.get(w) || 0) >= target) { streak++; w = addDays(w, -7); }
  return streak;
}

export function dayStreak(acts) {
  const days = new Set(acts.map((a) => a.date));
  let d = today();
  if (!days.has(d)) d = addDays(d, -1);
  let n = 0;
  while (days.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

// ---------- badges ----------
// Each badge: check(acts sorted ascending) -> date earned or null
const cumulative = (acts, field, target, filter = () => true) => {
  let s = 0;
  for (const a of acts) { if (!filter(a)) continue; s += a[field] || 0; if (s >= target) return a.date; }
  return null;
};
const countReach = (acts, n, filter) => {
  let c = 0;
  for (const a of acts) { if (filter(a) && ++c >= n) return a.date; }
  return null;
};
const first = (acts, filter) => acts.find(filter)?.date || null;

export const BADGES = [
  { id: 'first', name: 'Langkah Pertama', desc: 'Catat aktivitas pertama', icon: 'shoe', check: (a) => first(a, () => true) },
  { id: 'k1000', name: 'Seribu Meter', desc: 'Total elevasi 1.000 m', icon: 'trending', check: (a) => cumulative(a, 'elevation_m', 1000, (x) => ON_FOOT.has(x.type)) },
  { id: 'gede', name: 'Setinggi Gede', desc: 'Total elevasi 2.958 m', icon: 'mountain', check: (a) => cumulative(a, 'elevation_m', 2958, (x) => ON_FOOT.has(x.type)) },
  { id: 'everest', name: 'Everest', desc: 'Total elevasi 8.849 m', icon: 'flag', check: (a) => cumulative(a, 'elevation_m', 8849, (x) => ON_FOOT.has(x.type)) },
  { id: 'climb900', name: 'Gladiator Tanjakan', desc: '+900 m dalam satu aktivitas', icon: 'stairs', check: (a) => first(a, (x) => ON_FOOT.has(x.type) && x.elevation_m >= 900) },
  { id: 'long15', name: 'Jarak Race', desc: '15 km dalam satu aktivitas', icon: 'route', check: (a) => first(a, (x) => ON_FOOT.has(x.type) && x.distance_km >= 15) },
  { id: 'nongetem', name: 'Anti Ngetem', desc: '≥10 km dengan waktu bergerak ≥85%', icon: 'bolt', check: (a) => first(a, (x) => x.distance_km >= 10 && x.moving_s && x.duration_s && x.moving_s / x.duration_s >= 0.85) },
  { id: 'strength8', name: 'Kaki Baja', desc: '8 sesi strength', icon: 'barbell', check: (a) => countReach(a, 8, (x) => x.type === 'strength') },
  { id: 'dawn', name: 'Pejuang Subuh', desc: 'Mulai sebelum 05:30', icon: 'sunrise', check: (a) => first(a, (x) => x.start_time && x.start_time < '05:30') },
  { id: 'ten', name: 'Rajin Pangkal Finish', desc: '10 aktivitas sejak program mulai', icon: 'calendar', check: (a) => countReach(a, 10, (x) => x.date >= config.trainingStart) },
];

function streakBadge(acts) {
  // 4 consecutive weeks hitting the target, at any point in history
  const counts = weekCounts(acts);
  const weeks = [...counts.keys()].sort();
  if (!weeks.length) return null;
  let run = 0;
  for (let w = weeks[0]; w <= weeks[weeks.length - 1]; w = addDays(w, 7)) {
    run = (counts.get(w) || 0) >= config.weeklyTarget ? run + 1 : 0;
    if (run >= 4) return addDays(w, 6);
  }
  return null;
}

export function badges(acts, prediction) {
  const sorted = [...acts].sort((x, y) => (x.date + (x.start_time || '')).localeCompare(y.date + (y.start_time || '')));
  const list = BADGES.map((b) => ({ id: b.id, name: b.name, desc: b.desc, icon: b.icon, earned: b.check(sorted) }));
  list.push({ id: 'streak4', name: 'Konsisten', desc: `4 minggu beruntun ≥${config.weeklyTarget} sesi`, icon: 'flame', earned: streakBadge(sorted) });
  list.push({ id: 'ready', name: 'Siap Race', desc: 'Prediksi finish punya cadangan ≥1 jam', icon: 'medal', earned: prediction && prediction.status === 'aman' ? prediction.date : null });
  return list;
}

// ---------- summaries ----------
export function totals(acts) {
  const t = { sessions: acts.length, distance_km: 0, elevation_m: 0, duration_s: 0, strength: 0, points: 0 };
  for (const a of acts) {
    t.distance_km += a.distance_km || 0;
    if (ON_FOOT.has(a.type)) t.elevation_m += a.elevation_m || 0;
    t.duration_s += a.duration_s || 0;
    if (a.type === 'strength') t.strength++;
    t.points += points(a);
  }
  t.distance_km = Math.round(t.distance_km * 10) / 10;
  t.elevation_m = Math.round(t.elevation_m);
  return t;
}

export function periodStart(period) {
  const t = today();
  if (period === 'week') return weekStart(t);
  if (period === 'month') return t.slice(0, 8) + '01';
  if (period === 'program') return config.trainingStart;
  return '0000-00-00';
}

export function weeklySeries(acts, weeks = 8) {
  const out = [];
  let w = addDays(weekStart(today()), -7 * (weeks - 1));
  for (let i = 0; i < weeks; i++) {
    const end = addDays(w, 6);
    const inWeek = acts.filter((a) => a.date >= w && a.date <= end);
    const t = totals(inWeek);
    out.push({ week: w, points: t.points, elevation: t.elevation_m, distance: t.distance_km, sessions: t.sessions });
    w = addDays(w, 7);
  }
  return out;
}
