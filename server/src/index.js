import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { db, tx } from './db.js';
import {
  points, predict, badges, totals, mountain, weekStreak, dayStreak,
  periodStart, weeklySeries, today, PEAKS,
} from './stats.js';

const app = express();
app.use(express.json({ limit: '5mb' }));

const COLORS = ['#e8590c', '#1c7ed6', '#2f9e44', '#c2255c', '#7048e8', '#f08c00', '#0c8599', '#e03131', '#5c940d', '#862e9c', '#1971c2', '#d6336c'];
const TYPES = ['run', 'trail', 'hike', 'walk', 'strength', 'swim', 'ride', 'other'];
const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,20}$/;

// ---------- helpers ----------
const hashPin = (pin) => {
  const salt = crypto.randomBytes(16).toString('hex');
  return salt + ':' + crypto.scryptSync(pin, salt, 32).toString('hex');
};
const checkPin = (pin, stored) => {
  const [salt, hash] = stored.split(':');
  const h = crypto.scryptSync(String(pin || ''), salt, 32);
  return crypto.timingSafeEqual(h, Buffer.from(hash, 'hex'));
};
const newSession = (userId) => {
  const token = crypto.randomBytes(24).toString('base64url');
  db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, userId);
  return token;
};
const publicUser = (u) => ({ id: u.id, username: u.username, display_name: u.display_name || u.username, color: u.color, has_pin: !!u.pin_hash });
const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });

function auth(req, res, next) {
  const token = req.get('x-user-token');
  const row = token && db.prepare('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?').get(token);
  if (!row) return bad(res, 'Sesi tidak valid, silakan masuk lagi', 401);
  req.user = row;
  next();
}
function optionalUser(req) {
  const token = req.get('x-user-token');
  return token ? db.prepare('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?').get(token) : null;
}

const actsOf = (userId) => db.prepare('SELECT * FROM activities WHERE user_id = ? ORDER BY date, start_time').all(userId);

function cleanActivity(input) {
  const a = {
    date: String(input.date || '').slice(0, 10),
    start_time: input.start_time ? String(input.start_time).slice(0, 5) : null,
    type: TYPES.includes(input.type) ? input.type : 'other',
    title: input.title ? String(input.title).slice(0, 120) : null,
    distance_km: Math.max(0, Number(input.distance_km) || 0),
    elevation_m: Math.max(0, Number(input.elevation_m) || 0),
    duration_s: Math.max(0, Math.round(Number(input.duration_s) || 0)),
    moving_s: input.moving_s ? Math.max(0, Math.round(Number(input.moving_s))) : null,
    avg_hr: input.avg_hr ? Math.round(Number(input.avg_hr)) || null : null,
    notes: input.notes ? String(input.notes).slice(0, 1000) : null,
    source: ['manual', 'garmin', 'strava', 'csv'].includes(input.source) ? input.source : 'manual',
    ext_key: input.ext_key ? String(input.ext_key).slice(0, 120) : null,
  };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a.date)) throw new Error('Tanggal tidak valid');
  if (a.start_time && !/^\d{2}:\d{2}$/.test(a.start_time)) a.start_time = null;
  if (a.moving_s && a.duration_s && a.moving_s > a.duration_s) a.moving_s = a.duration_s;
  return a;
}

function summary(u) {
  const acts = actsOf(u.id);
  const pred = predict(acts);
  const b = badges(acts, pred);
  const ws = periodStart('week');
  return {
    ...publicUser(u),
    totals: totals(acts),
    week: totals(acts.filter((a) => a.date >= ws)),
    program: totals(acts.filter((a) => a.date >= config.trainingStart)),
    week_streak: weekStreak(acts),
    day_streak: dayStreak(acts),
    badges_earned: b.filter((x) => x.earned).length,
    badges_total: b.length,
    prediction: pred,
    last_activity: acts.length ? acts[acts.length - 1].date : null,
  };
}

// ---------- public config ----------
app.get('/api/config', (req, res) => {
  res.json({ appName: config.appName, race: config.race, trainingStart: config.trainingStart, weeklyTarget: config.weeklyTarget, today: today(), tz: config.tz, peaks: PEAKS });
});

// ---------- accounts (username only, optional PIN) ----------
app.get('/api/username-available', (req, res) => {
  const u = String(req.query.u || '').trim();
  if (!USERNAME_RE.test(u)) return res.json({ available: false, reason: '3–20 karakter: huruf, angka, titik, minus, underscore' });
  const taken = db.prepare('SELECT 1 FROM users WHERE username = ?').get(u);
  res.json({ available: !taken, reason: taken ? 'Username sudah dipakai' : null });
});

app.post('/api/register', (req, res) => {
  const username = String(req.body.username || '').trim();
  const display = String(req.body.display_name || '').trim().slice(0, 40) || null;
  const pin = req.body.pin ? String(req.body.pin) : '';
  if (!USERNAME_RE.test(username)) return bad(res, 'Username 3–20 karakter: huruf, angka, titik, minus, underscore');
  if (pin && !/^\d{4,6}$/.test(pin)) return bad(res, 'PIN harus 4–6 angka');
  if (db.prepare('SELECT 1 FROM users WHERE username = ?').get(username)) return bad(res, 'Username sudah dipakai', 409);
  const count = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
  const color = COLORS[count % COLORS.length];
  const info = db.prepare('INSERT INTO users (username, display_name, color, pin_hash) VALUES (?, ?, ?, ?)').run(username, display, color, pin ? hashPin(pin) : null);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  res.json({ token: newSession(user.id), user: publicUser(user) });
});

app.post('/api/login', (req, res) => {
  const username = String(req.body.username || '').trim();
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user) return bad(res, 'Username belum terdaftar', 404);
  if (user.pin_hash) {
    if (!req.body.pin) return res.status(401).json({ error: 'Akun ini pakai PIN', needs_pin: true });
    if (!checkPin(req.body.pin, user.pin_hash)) return res.status(401).json({ error: 'PIN salah', needs_pin: true });
  }
  res.json({ token: newSession(user.id), user: publicUser(user) });
});

app.post('/api/logout', auth, (req, res) => {
  db.prepare('DELETE FROM sessions WHERE token = ?').run(req.get('x-user-token'));
  res.json({ ok: true });
});

app.get('/api/me', auth, (req, res) => res.json(publicUser(req.user)));

app.patch('/api/me', auth, (req, res) => {
  const { display_name, color, pin } = req.body;
  if (color !== undefined) {
    if (!/^#[0-9a-fA-F]{6}$/.test(color)) return bad(res, 'Warna tidak valid');
    db.prepare('UPDATE users SET color = ? WHERE id = ?').run(color, req.user.id);
  }
  if (display_name !== undefined) db.prepare('UPDATE users SET display_name = ? WHERE id = ?').run(String(display_name).trim().slice(0, 40) || null, req.user.id);
  if (pin !== undefined) {
    if (pin && !/^\d{4,6}$/.test(String(pin))) return bad(res, 'PIN harus 4–6 angka');
    db.prepare('UPDATE users SET pin_hash = ? WHERE id = ?').run(pin ? hashPin(String(pin)) : null, req.user.id);
  }
  res.json(publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id)));
});

// ---------- squad overview ----------
app.get('/api/users', (req, res) => {
  const users = db.prepare('SELECT * FROM users ORDER BY username').all();
  const list = users.map(summary);
  const groupGain = list.reduce((s, u) => s + u.totals.elevation_m, 0);
  const programGain = list.reduce((s, u) => s + u.program.elevation_m, 0);
  res.json({ users: list, mountain: mountain(programGain), mountain_all: mountain(groupGain) });
});

app.get('/api/users/:username', (req, res) => {
  const u = db.prepare('SELECT * FROM users WHERE username = ?').get(req.params.username);
  if (!u) return bad(res, 'User tidak ditemukan', 404);
  const acts = actsOf(u.id);
  const pred = predict(acts);
  res.json({
    ...summary(u),
    badges: badges(acts, pred),
    weekly: weeklySeries(acts, 8),
    mountain: mountain(totals(acts.filter((a) => a.date >= config.trainingStart)).elevation_m),
    recent: acts.slice(-12).reverse().map((a) => ({ ...a, points: points(a) })),
  });
});

app.get('/api/leaderboard', (req, res) => {
  const period = ['week', 'month', 'program', 'all'].includes(req.query.period) ? req.query.period : 'week';
  const from = periodStart(period);
  const users = db.prepare('SELECT * FROM users').all();
  const rows = users.map((u) => {
    const acts = actsOf(u.id);
    const t = totals(acts.filter((a) => a.date >= from));
    return { ...publicUser(u), ...t, week_streak: weekStreak(acts) };
  }).sort((a, b) => b.points - a.points || b.elevation_m - a.elevation_m);
  res.json({ period, from, rows });
});

// ---------- activities ----------
app.get('/api/activities', (req, res) => {
  const me = optionalUser(req);
  const from = String(req.query.from || '0000-00-00');
  const to = String(req.query.to || '9999-12-31');
  const rows = db.prepare(`
    SELECT a.*, u.username, u.display_name, u.color,
      (SELECT COUNT(*) FROM kudos k WHERE k.activity_id = a.id) AS kudos,
      (SELECT GROUP_CONCAT(u2.username, ', ') FROM kudos k2 JOIN users u2 ON u2.id = k2.user_id WHERE k2.activity_id = a.id) AS kudos_by,
      EXISTS (SELECT 1 FROM kudos k3 WHERE k3.activity_id = a.id AND k3.user_id = ?) AS kudoed
    FROM activities a JOIN users u ON u.id = a.user_id
    WHERE a.date BETWEEN ? AND ?
    ORDER BY a.date, a.start_time`).all(me ? me.id : -1, from, to);
  res.json(rows.map((r) => ({ ...r, kudoed: !!r.kudoed, points: points(r) })));
});

app.post('/api/activities', auth, (req, res) => {
  try {
    const a = cleanActivity(req.body);
    const info = db.prepare(`INSERT INTO activities (user_id, date, start_time, type, title, distance_km, elevation_m, duration_s, moving_s, avg_hr, notes, source, ext_key)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(req.user.id, a.date, a.start_time, a.type, a.title, a.distance_km, a.elevation_m, a.duration_s, a.moving_s, a.avg_hr, a.notes, a.source, a.ext_key);
    res.json({ id: info.lastInsertRowid, points: points(a) });
  } catch (e) {
    bad(res, e.message.includes('UNIQUE') ? 'Aktivitas ini sudah ada' : e.message);
  }
});

app.post('/api/activities/bulk', auth, (req, res) => {
  const list = Array.isArray(req.body.activities) ? req.body.activities.slice(0, 2000) : [];
  const ins = db.prepare(`INSERT OR IGNORE INTO activities (user_id, date, start_time, type, title, distance_km, elevation_m, duration_s, moving_s, avg_hr, notes, source, ext_key)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  let inserted = 0, skipped = 0, invalid = 0;
  tx(() => {
    for (const raw of list) {
      let a;
      try { a = cleanActivity(raw); } catch { invalid++; continue; }
      const r = ins.run(req.user.id, a.date, a.start_time, a.type, a.title, a.distance_km, a.elevation_m, a.duration_s, a.moving_s, a.avg_hr, a.notes, a.source, a.ext_key);
      r.changes ? inserted++ : skipped++;
    }
  });
  res.json({ inserted, skipped, invalid });
});

app.patch('/api/activities/:id', auth, (req, res) => {
  const cur = db.prepare('SELECT * FROM activities WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!cur) return bad(res, 'Aktivitas tidak ditemukan', 404);
  try {
    const a = cleanActivity({ ...cur, ...req.body, source: cur.source, ext_key: cur.ext_key });
    db.prepare(`UPDATE activities SET date=?, start_time=?, type=?, title=?, distance_km=?, elevation_m=?, duration_s=?, moving_s=?, avg_hr=?, notes=? WHERE id=?`)
      .run(a.date, a.start_time, a.type, a.title, a.distance_km, a.elevation_m, a.duration_s, a.moving_s, a.avg_hr, a.notes, cur.id);
    res.json({ ok: true, points: points(a) });
  } catch (e) { bad(res, e.message); }
});

app.delete('/api/activities/:id', auth, (req, res) => {
  const r = db.prepare('DELETE FROM activities WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  if (!r.changes) return bad(res, 'Aktivitas tidak ditemukan', 404);
  res.json({ ok: true });
});

app.post('/api/activities/:id/kudos', auth, (req, res) => {
  const act = db.prepare('SELECT user_id FROM activities WHERE id = ?').get(req.params.id);
  if (!act) return bad(res, 'Aktivitas tidak ditemukan', 404);
  if (act.user_id === req.user.id) return bad(res, 'Nggak bisa kasih semangat ke diri sendiri 😄');
  const has = db.prepare('SELECT 1 FROM kudos WHERE activity_id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (has) db.prepare('DELETE FROM kudos WHERE activity_id = ? AND user_id = ?').run(req.params.id, req.user.id);
  else db.prepare('INSERT INTO kudos (activity_id, user_id) VALUES (?, ?)').run(req.params.id, req.user.id);
  res.json({ kudoed: !has });
});

app.use('/api', (req, res) => bad(res, 'Not found', 404));

// ---------- static frontend ----------
if (fs.existsSync(config.webDist)) {
  app.use(express.static(config.webDist, { index: false, maxAge: '1h' }));
  app.get('*', (req, res) => res.sendFile(path.join(config.webDist, 'index.html')));
}

app.listen(config.port, () => console.log(`${config.appName} listening on :${config.port} (db: ${config.dbPath})`));
