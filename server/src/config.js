// All race / app settings come from environment variables so the same image
// can be reused for another event later.
const num = (v, d) => (v === undefined || v === '' || isNaN(Number(v)) ? d : Number(v));

export const config = {
  port: num(process.env.PORT, 3000),
  dbPath: process.env.DB_PATH || './data/tracker.db',
  webDist: process.env.WEB_DIST || new URL('../../web/dist', import.meta.url).pathname,
  tz: process.env.APP_TZ || 'Asia/Jakarta',
  appName: process.env.APP_NAME || 'Sentul Squad',
  race: {
    name: process.env.RACE_NAME || 'Lintas Sentul 2027',
    category: process.env.RACE_CATEGORY || '15K',
    date: process.env.RACE_DATE || '2027-01-16',
    startTime: process.env.RACE_START || '05:30',
    distanceKm: num(process.env.RACE_DISTANCE_KM, 15),
    gainM: num(process.env.RACE_GAIN_M, 900),
    cotHours: num(process.env.RACE_COT_HOURS, 6),
  },
  trainingStart: process.env.TRAINING_START || '2026-12-07',
  weeklyTarget: num(process.env.WEEKLY_TARGET, 3),
};
