import {
  IconRun, IconMountain, IconTrekking, IconWalk, IconBarbell, IconSwimming, IconBike, IconActivity,
  IconShoe, IconTrendingUp, IconFlag, IconStairsUp, IconRoute, IconBolt, IconSunrise, IconCalendarCheck,
  IconFlame, IconMedal,
} from '@tabler/icons-react';

export const TYPES = {
  trail: { label: 'Trail run', icon: IconMountain, color: 'lime' },
  run: { label: 'Lari', icon: IconRun, color: 'blue' },
  hike: { label: 'Hiking', icon: IconTrekking, color: 'teal' },
  walk: { label: 'Jalan', icon: IconWalk, color: 'cyan' },
  strength: { label: 'Strength', icon: IconBarbell, color: 'orange' },
  swim: { label: 'Renang', icon: IconSwimming, color: 'indigo' },
  ride: { label: 'Sepeda', icon: IconBike, color: 'grape' },
  other: { label: 'Lainnya', icon: IconActivity, color: 'gray' },
};
export const TYPE_OPTIONS = Object.entries(TYPES).map(([value, t]) => ({ value, label: t.label }));
export const ON_FOOT = new Set(['run', 'trail', 'hike', 'walk']);

export const BADGE_ICONS = {
  shoe: IconShoe, trending: IconTrendingUp, mountain: IconMountain, flag: IconFlag, stairs: IconStairsUp,
  route: IconRoute, bolt: IconBolt, barbell: IconBarbell, sunrise: IconSunrise, calendar: IconCalendarCheck,
  flame: IconFlame, medal: IconMedal,
};

// The strength circuit from the training plan, used as a checklist
export const STRENGTH_EXERCISES = [
  'Bulgarian split squat', 'Step-up pelan', 'Squat turun lambat', 'Reverse lunge',
  'Single-leg glute bridge', 'Calf raise satu kaki', 'Plank', 'Side plank', 'Dead bug', 'Berdiri satu kaki (merem)',
  'Jump squat / split jump', 'Naik-turun tangga',
];

const nf1 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });
const nf0 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
export const km = (v) => nf1.format(v || 0);
export const int = (v) => nf0.format(Math.round(v || 0));

export function dur(s, { short = false } = {}) {
  if (!s && s !== 0) return '–';
  s = Math.round(s);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (short) return h ? `${h}j ${String(m).padStart(2, '0')}m` : `${m}m`;
  return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function parseDurInput(v) {
  if (v === null || v === undefined) return 0;
  const s = String(v).trim();
  if (!s) return 0;
  const parts = s.split(':').map((x) => Number(x));
  if (parts.some(isNaN)) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 3600 + parts[1] * 60; // h:mm
  return Math.round(parts[0] * 60); // minutes
}
export const durInput = (s) => (s ? dur(s) : '');

// Local-date helpers (never toISOString for "today")
export const pad = (n) => String(n).padStart(2, '0');
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const daysUntil = (from, to) => Math.round((parseYmd(to) - parseYmd(from)) / 86400000);

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const MONTHS_S = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const monthName = (m) => MONTHS[m];
export const dateLong = (s) => { const d = parseYmd(s); return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };
export const dateShort = (s) => { const d = parseYmd(s); return `${d.getDate()} ${MONTHS_S[d.getMonth()]}`; };

export const initials = (name) => (name || '?').replace(/[^a-zA-Z0-9 ]/g, ' ').trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || '?';

export const STATUS = {
  aman: { color: 'green', label: 'Aman' },
  mepet: { color: 'yellow', label: 'Mepet' },
  bahaya: { color: 'red', label: 'Lewat COT' },
};

// Same formula as the server (server is the source of truth)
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
