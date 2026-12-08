import Papa from 'papaparse';
import { pad } from './format.js';

// ---------- low-level parsing ----------
export function readCsv(text) {
  const res = Papa.parse(text.replace(/^﻿/, ''), { skipEmptyLines: 'greedy' });
  const [header = [], ...rows] = res.data;
  return { header: header.map((h) => String(h).trim()), rows };
}

export function detectFormat(header) {
  const h = header.map((x) => x.toLowerCase());
  if (h.includes('activity id') && h.includes('activity date') && h.includes('elapsed time')) return 'strava';
  if (h.includes('activity type') && h.includes('date') && (h.includes('ascent') || h.includes('total ascent') || h.includes('elapsed time'))) return 'garmin';
  return 'generic';
}

// Garmin exports follow the account locale: "20,72" + "1.255" (id-ID) or "20.72" + "1,255" (en)
export function detectDecimalComma(rows, idxs) {
  let comma = 0, dot = 0;
  for (const r of rows) for (const i of idxs) {
    const v = String(r[i] ?? '').trim();
    if (/^-?\d+,\d{1,2}$/.test(v)) comma++;
    else if (/^-?\d+\.\d{1,2}$/.test(v)) dot++;
  }
  return comma > dot;
}

export function num(v, decComma) {
  if (v === null || v === undefined) return null;
  let s = String(v).trim().replace(/^'/, '');
  if (!s || s === '--' || s === '-') return null;
  s = decComma ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  const n = parseFloat(s);
  return isNaN(n) ? null : n;
}

export function parseClock(v) {
  // "01:58:51", "00:08:02,9", "45:10" (mm:ss)
  if (!v) return null;
  const s = String(v).trim().replace(/[.,]\d+$/, '');
  const p = s.split(':').map(Number);
  if (p.some(isNaN) || !p.length) return null;
  if (p.length === 3) return p[0] * 3600 + p[1] * 60 + p[2];
  if (p.length === 2) return p[0] * 60 + p[1];
  return null;
}

export function mapType(raw) {
  const s = String(raw || '').toLowerCase();
  if (/trail/.test(s)) return 'trail';
  if (/run|lari|jog|treadmill/.test(s)) return 'run';
  if (/hik|trek|mendaki|mountaineer/.test(s)) return 'hike';
  if (/walk|jalan/.test(s)) return 'walk';
  if (/strength|weight|workout|hiit|cardio|yoga|pilates|crossfit|calisthenic|kekuatan|gym|stair/.test(s)) return 'strength';
  if (/swim|renang/.test(s)) return 'swim';
  if (/rid|cycl|bike|sepeda|gowes/.test(s)) return 'ride';
  return 'other';
}

const localParts = (d) => ({ date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time: `${pad(d.getHours())}:${pad(d.getMinutes())}` });

const idx = (header, ...names) => {
  const h = header.map((x) => x.toLowerCase());
  for (const n of names) { const i = h.indexOf(n.toLowerCase()); if (i >= 0) return i; }
  return -1;
};
const allIdx = (header, name) => header.reduce((acc, h, i) => (h.toLowerCase() === name.toLowerCase() ? [...acc, i] : acc), []);
const at = (r, i) => (i >= 0 ? r[i] : undefined);

// ---------- Garmin Connect "Activities.csv" ----------
export function parseGarmin({ header, rows }) {
  const c = {
    type: idx(header, 'Activity Type'), date: idx(header, 'Date'), title: idx(header, 'Title'),
    dist: idx(header, 'Distance'), ascent: idx(header, 'Ascent', 'Total Ascent'),
    time: idx(header, 'Time'), elapsed: idx(header, 'Elapsed Time'), moving: idx(header, 'Moving Time'),
    hr: idx(header, 'Avg HR'),
  };
  const decComma = detectDecimalComma(rows, [c.dist, c.ascent, idx(header, 'Aerobic TE'), idx(header, 'Avg Stride Length')].filter((i) => i >= 0));
  return rows.map((r) => {
    const rawType = at(r, c.type) || '';
    const type = mapType(rawType);
    const m = String(at(r, c.date) || '').match(/(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/);
    if (!m) return null;
    let distance = num(at(r, c.dist), decComma) || 0;
    if (/swim/i.test(rawType)) distance /= 1000; // Garmin swims are in metres
    const elapsed = parseClock(at(r, c.elapsed)) || parseClock(at(r, c.time)) || 0;
    return {
      date: m[1], start_time: m[2], type, rawType,
      title: at(r, c.title) || rawType,
      distance_km: Math.round(distance * 100) / 100,
      elevation_m: Math.max(0, num(at(r, c.ascent), decComma) || 0),
      duration_s: elapsed,
      moving_s: parseClock(at(r, c.moving)),
      avg_hr: num(at(r, c.hr), decComma),
      source: 'garmin',
      ext_key: `garmin:${m[1]}T${m[2]}:${rawType}`,
    };
  }).filter(Boolean);
}

// ---------- Strava bulk export "activities.csv" ----------
const MON = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11, mei: 4, agu: 7, okt: 9, des: 11 };
export function parseStravaDate(s) {
  s = String(s || '').trim();
  let m = s.match(/([A-Za-z]{3})[a-z]*\.? (\d{1,2}),? (\d{4}),? (\d{1,2}):(\d{2})(?::(\d{2}))? ?([AP]M)?/i);
  if (m) {
    let h = Number(m[4]);
    if (m[7]) { const pm = m[7].toUpperCase() === 'PM'; if (pm && h < 12) h += 12; if (!pm && h === 12) h = 0; }
    const mon = MON[m[1].toLowerCase()];
    if (mon === undefined) return null;
    return new Date(Date.UTC(Number(m[3]), mon, Number(m[2]), h, Number(m[5]), Number(m[6] || 0)));
  }
  m = s.match(/(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
  if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]));
  return null;
}

export function parseStrava({ header, rows }) {
  const dists = allIdx(header, 'Distance');
  const elapsedAll = allIdx(header, 'Elapsed Time');
  const movingAll = allIdx(header, 'Moving Time');
  const c = {
    id: idx(header, 'Activity ID'), date: idx(header, 'Activity Date'), title: idx(header, 'Activity Name'),
    type: idx(header, 'Activity Type'), gain: idx(header, 'Elevation Gain'), hr: idx(header, 'Average Heart Rate'),
    elapsed: elapsedAll[0] ?? -1, moving: movingAll[0] ?? -1,
    distKm: dists[0] ?? -1, distM: dists[1] ?? -1,
  };
  const decComma = detectDecimalComma(rows, [c.distKm, c.gain].filter((i) => i >= 0));
  return rows.map((r) => {
    const d = parseStravaDate(at(r, c.date));
    if (!d || isNaN(d)) return null;
    const { date, time } = localParts(d); // Strava stores UTC; show in the viewer's timezone
    const rawType = at(r, c.type) || '';
    const metres = num(at(r, c.distM), decComma);
    const distance = metres !== null ? metres / 1000 : num(at(r, c.distKm), decComma) || 0;
    const seconds = (i) => { const v = num(at(r, i), decComma); return v !== null ? Math.round(v) : parseClock(at(r, i)); };
    return {
      date, start_time: time, type: mapType(rawType), rawType,
      title: at(r, c.title) || rawType,
      distance_km: Math.round(distance * 100) / 100,
      elevation_m: Math.max(0, num(at(r, c.gain), decComma) || 0),
      duration_s: seconds(c.elapsed) || 0,
      moving_s: seconds(c.moving),
      avg_hr: num(at(r, c.hr), decComma),
      source: 'strava',
      ext_key: `strava:${at(r, c.id) || date + 'T' + time}`,
    };
  }).filter(Boolean);
}

// ---------- any other CSV, with a column mapping ----------
export function guessMapping(header) {
  const find = (re) => { const i = header.findIndex((h) => re.test(h.toLowerCase())); return i >= 0 ? String(i) : null; };
  return {
    date: find(/date|tanggal|start|waktu mulai|time stamp|timestamp/),
    time: null,
    type: find(/type|jenis|sport|olahraga|tipe/),
    fallbackType: 'run',
    title: find(/name|title|judul|nama/),
    distance: find(/dist|jarak/),
    distanceUnit: 'km',
    elevation: find(/elev|ascent|gain|naik|climb/),
    elevationUnit: 'm',
    duration: find(/elapsed|duration|durasi|total time|^time$|waktu/),
    durationFormat: 'clock',
    moving: find(/moving/),
    hr: find(/avg.*h(eart )?r|average heart|hr rata|detak/),
    dateFormat: 'dmy',
  };
}

function parseAnyDate(s, fmt) {
  s = String(s || '').trim();
  let m = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/);
  if (m) return { date: `${m[1]}-${pad(m[2])}-${pad(m[3])}`, time: m[4] ? `${pad(m[4])}:${m[5]}` : null };
  m = s.match(/(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?:[ ,T]+(\d{1,2}):(\d{2}))?/);
  if (m) {
    const [d, mo] = fmt === 'mdy' ? [m[2], m[1]] : [m[1], m[2]];
    return { date: `${m[3]}-${pad(mo)}-${pad(d)}`, time: m[4] ? `${pad(m[4])}:${m[5]}` : null };
  }
  const d = new Date(s);
  if (!isNaN(d)) { const p = localParts(d); return { date: p.date, time: p.time }; }
  return null;
}

export function parseGeneric({ header, rows }, map) {
  const col = (k) => (map[k] === null || map[k] === undefined || map[k] === '' ? -1 : Number(map[k]));
  const decComma = detectDecimalComma(rows, [col('distance'), col('elevation')].filter((i) => i >= 0));
  const toSec = (v) => {
    if (map.durationFormat === 'seconds') return Math.round(num(v, decComma) || 0);
    if (map.durationFormat === 'minutes') return Math.round((num(v, decComma) || 0) * 60);
    return parseClock(v) || 0;
  };
  return rows.map((r) => {
    const d = parseAnyDate(at(r, col('date')), map.dateFormat);
    if (!d) return null;
    const time = col('time') >= 0 ? (String(at(r, col('time')) || '').match(/\d{1,2}:\d{2}/)?.[0] || d.time) : d.time;
    const rawType = col('type') >= 0 ? at(r, col('type')) || '' : '';
    const type = rawType ? mapType(rawType) : map.fallbackType;
    let dist = num(at(r, col('distance')), decComma) || 0;
    if (map.distanceUnit === 'm') dist /= 1000;
    if (map.distanceUnit === 'mi') dist *= 1.609344;
    let elev = num(at(r, col('elevation')), decComma) || 0;
    if (map.elevationUnit === 'ft') elev *= 0.3048;
    const startTime = time ? time.padStart(5, '0') : null;
    return {
      date: d.date, start_time: startTime, type, rawType: rawType || type,
      title: at(r, col('title')) || null,
      distance_km: Math.round(dist * 100) / 100,
      elevation_m: Math.max(0, Math.round(elev)),
      duration_s: col('duration') >= 0 ? toSec(at(r, col('duration'))) : 0,
      moving_s: col('moving') >= 0 ? toSec(at(r, col('moving'))) || null : null,
      avg_hr: num(at(r, col('hr')), decComma),
      source: 'csv',
      ext_key: `csv:${d.date}T${startTime || ''}:${type}:${Math.round(dist * 100)}`,
    };
  }).filter(Boolean);
}
