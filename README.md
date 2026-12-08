# Sentul Squad

Tracker latihan bareng buat **Lintas Sentul 2027 (15K, +900 m, COT 6 jam)**. Isinya kalender bersama, poin, streak, lencana, prediksi finish, sama import CSV dari Garmin, Strava, atau aplikasi lain.

**Stack:** React 18 + Mantine 7 (Vite) · Express · SQLite bawaan Node (`node:sqlite`, tanpa native build) · satu container Docker.

## Fitur

- **Akun cukup pakai username.** Username dicek unik tanpa beda huruf besar-kecil. PIN 4 angka opsional biar teman nggak iseng masuk pakai nama lo.
- **Kalender bersama.** Tiap orang punya warna sendiri, bisa difilter per orang, dan klik tanggal buat lihat detail aktivitas dan kasih "semangat" (kudos).
- **Catat manual.** Pilihannya trail, lari, hiking, jalan, strength (dengan checklist sirkuit), renang, sepeda.
- **Import CSV:**
  - Garmin Connect `Activities.csv`: format angka Indonesia (`20,72` / `1.255`) maupun Inggris terdeteksi otomatis.
  - Strava `activities.csv` dari *Request your archive*: jam UTC dikonversi ke jam lokal.
  - CSV lain (Coros, Suunto, spreadsheet): tinggal cocokkan kolomnya.
  - Ada preview dan bisa ganti jenis per baris. Aktivitas yang sudah pernah di-import otomatis dilewati.
- **Gamifikasi:**
  - Poin per aktivitas.
  - Papan skor (minggu ini, bulan ini, sejak program, semua) lengkap dengan podium.
  - Streak mingguan (target ≥3 sesi), streak harian, 12 lencana, dan pendakian virtual (Pancar → Gede → … → Everest).
- **Prediksi finish** per orang. Diambil dari hiking/trail terbaik dalam 120 hari, dihitung pakai jarak ekuivalen (100 m naik ≈ 1 km) dan rumus Riegel. Ada versi "gerak saja" dan meter waktu ngetem.

## Jalankan di exia

```bash
docker compose up -d --build
# app: http://localhost:3010
```

Ubah `HOST_PORT` kalau port 3010 sudah dipakai. Data SQLite tersimpan di volume `sentul-data`.

**Cloudflare Tunnel:** tambahkan public hostname, misalnya `sentul.hansprojects.com` → `http://localhost:3010`. Kalau `cloudflared` jalan di container, hapus binding `127.0.0.1:` dan masukkan service ini ke network yang sama, lalu arahkan ke `http://app:3000`.

**Backup data:**
```bash
docker compose stop app
docker run --rm -v sentul-squad_sentul-data:/d -v "$PWD":/b alpine cp /d/tracker.db /b/tracker-backup.db
docker compose start app
```

### Deploy otomatis (GitHub Actions)

`.github/workflows/deploy.yml` nge-build image di GitHub, push ke GHCR, lalu jalanin `docker compose up -d` di runner self-hosted berlabel `exia`. Push ke `main` langsung ter-deploy. Kalau repo-nya private, pastikan runner bisa pull dari GHCR (workflow sudah login pakai `GITHUB_TOKEN`).

## Ganti race / setelan

Semua diatur lewat environment di `docker-compose.yml`:

| Variabel | Default |
|---|---|
| `RACE_NAME`, `RACE_CATEGORY` | Lintas Sentul 2027, 15K |
| `RACE_DATE`, `RACE_START` | 2027-01-16, 05:30 |
| `RACE_DISTANCE_KM`, `RACE_GAIN_M`, `RACE_COT_HOURS` | 15, 900, 6 |
| `TRAINING_START` | 2026-12-07 (awal program; dipakai poin "sejak program" & pendakian virtual) |
| `WEEKLY_TARGET` | 3 sesi per minggu |
| `APP_TZ` | Asia/Jakarta |

## Development

```bash
cd server && npm install && npm run dev      # API di :3000 (DB di ./data)
cd web && npm install && npm run dev         # Vite di :5173, proxy /api -> :3000
```

## Aturan poin

5 poin tiap sesi · lari 2/km · trail 2,5/km · hiking 1/km · jalan 0,5/km · renang 4/km · sepeda 0,3/km · tiap 10 m naik +1 (aktivitas jalan kaki) · strength 15 (+5 kalau ≥30 menit) · maksimal 250 per aktivitas. Rumusnya ada di `server/src/stats.js`.

## Catatan keamanan

Login tanpa password memang disengaja buat grup teman. Tanpa PIN, siapa pun yang tahu username bisa masuk sebagai orang itu. Jangan dipakai buat data sensitif.
