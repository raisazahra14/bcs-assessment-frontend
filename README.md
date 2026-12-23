# BCS Assessment — Frontend Portal

Portal asesmen psikotes digital **PT Buana Centra Swakarsa (BCS)**

## Tech Stack

- **Framework:** SvelteKit 2 + Svelte 5 (Runes)
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`, Light & Dark Mode via `.dark`)
- **Typography & Icons:** Plus Jakarta Sans, Source Code Pro, Material Symbols Outlined
- **Language & Quality:** TypeScript (`strict: true`), `svelte-check`, Vitest, Playwright E2E
- **Build & Runtime:** Vite 8 + `@sveltejs/adapter-node`

## Daftar Route Utama

> **Alur Masuk Asesmen:** Saat membuka `http://localhost:5175/`, sistem otomatis mengarahkan peserta ke `/panduan` terlebih dahulu. Setelah membaca kedua tab panduan, mencentang persetujuan, dan klik **Setuju dan Lanjutkan**, peserta diarahkan ke halaman `/login`. Setelah berhasil login, peserta masuk ke **Dashboard / Beranda Asesmen** (`/`).

- `/` — **Dashboard Asesmen Peserta** (Step 1 Verifikasi Data Diri dengan validasi field, Step 2 Paket Soal dinamis sesuai akun login, Step 3 Pengiriman Hasil + modal bukti resi dengan tombol Salin; jika `hasSchedule === false`, tampil **empty state** berisi banner `scheduleMessage`, ringkasan identitas karyawan *read-only*, editor profil/modul tes/progress bar/finalisasi disembunyikan, tombol Logout tetap aktif, dan countdown timer 2 jam tidak dijalankan)
- `/panduan` — **Panduan & Persetujuan** (Tab Peringatan UU ITE & Hak Cipta, Tab Panduan Akun & Sistem dengan navigasi keyboard ARIA, keterangan akun Karyawan Presensi/BCS Academy vs Kandidat HR, serta persetujuan wajib)
- `/login` — **Login Peserta** (**Karyawan internal** masuk menggunakan email & password akun Presensi / BCS Academy; **Kandidat eksternal** menggunakan akun dari Tim HR; dilengkapi toggle visibility password, Captcha server/Turnstile 6-digit + refresh, kebijakan batas sesi 2 jam sejak login — Karyawan maks. 3 sesi & Kandidat maks. 1 sesi dengan validasi lockout/kuota diserahkan penuh ke `POST /api/auth/login` pada mode backend — tampilan notice `401 SESSION_EXPIRED` & `401 ACCOUNT_INACTIVE`, serta helper akun demo saat mode mock)
- `/tes/kraepelin` — **Performance / Tes Koran** (Antrean 3 kolom bergeser `Review - Aktif - Next`, 50×28 digit `1–9`, Keyboard + Numpad sticky + Fullscreen; timer berjalan tersembunyi di latar belakang dan tetap berlanjut akurat saat reload)
- `/tes/papi` — **Personality / PAPI Kostick** (90 pasang pernyataan forced-choice + drawer navigator 90 nomor + shortcut keyboard; tanpa batas waktu)
- `/tes/cfit` — **Cognitive / CFIT Skala 3A** (4 Subtes berurutan: Deret, Klasifikasi pilih-2, Matriks Pola, Topologi Titik — tahap Contoh & Latihan interaktif sebelum masing-masing subtes + 50 puzzle inti; perpindahan subtes otomatis di latar belakang)
- `/tes/tiu` — **Cognitive / TIU 5** (Tahap Contoh & Latihan interaktif sebelum tes inti + 30 soal analogi gambar + grid 30 nomor + dukungan `VisualStimulus` SVG/imageUrl; timer berjalan tersembunyi di latar belakang)
- `/tes/tbc` — **Tes Bidang & Kompetensi (TBC\*, kode T005 — Opsional/Tambahan)** (10 soal kompetensi operasional logistik, WMS, dan K3/HSE; timer berjalan tersembunyi di latar belakang)

## Arsitektur & Kesiapan Backend

- **Service Adapter:** Seluruh panggilan auth, pengambilan paket soal (tanpa kunci jawaban), dan pengiriman jawaban terpusat di [`src/lib/services/assessmentApi.ts`](./src/lib/services/assessmentApi.ts).
- **Komponen Stimulus Fleksibel:** [`src/lib/components/VisualStimulus.svelte`](./src/lib/components/VisualStimulus.svelte) mendukung baik inline SVG tersanitasi (`SafeSvg`) maupun `imageUrl` dari server/CDN backend.
- **Aset Vektor SVG:** Seluruh **363 file SVG** soal inti & latihan (CFIT 3A & TIU 5) di-publish pada [`static/images/`](./static/images/), sedangkan folder sumber PNG mentah tetap disimpan lokal (di-ignore Git).
- **Kontrak Integrasi Backend:** Spesifikasi awal didokumentasikan pada [GitHub Issues Frontend](https://github.com/raisazahra14/bcs-assessment-frontend/issues), dan pelacakan bug/penyesuaian integrasi FE ↔ BE terpusat di [GitHub Issues Backend](https://github.com/it-bcs-tech/bcs-assessment-backend/issues).
- **Dokumentasi Penyelarasan Desain:** Lihat [`DESIGN_ALIGNMENT.md`](./DESIGN_ALIGNMENT.md).

### Kontrak Integrasi FE ↔ BE (Terbaru)

- **Endpoint Aktif:**
  - Auth & Sesi: `GET /api/auth/captcha`, `POST /api/auth/login`, `GET /api/auth/session`, `POST /api/auth/logout`
  - Profil & Finalisasi: `PATCH /api/participant/profile`, `POST /api/assessment/finalize`
  - Modul Tes: `GET /api/tests/:slug`, `POST /api/tests/:slug/start` (dipakai CFIT per subtes & TIU untuk sinkronisasi timer server), `POST /api/tests/:slug/submit`
  - Media Terproteksi: URL `/api/media/*` dinormalisasi ke path relatif saat berjalan di mode same-origin proxy (`VITE_API_BASE_URL` kosong) agar diteruskan oleh `src/hooks.server.ts` ke `BACKEND_API_URL`.
- **Field Jadwal pada `POST /api/auth/login` & `GET /api/auth/session`:**
  - `hasSchedule: boolean` (`true` untuk peserta terjadwal, `false` untuk karyawan aktif tanpa jadwal asesmen)
  - `scheduleMessage: string | null` (fallback UI: `"Anda tidak memiliki jadwal assessment/psikolog."`)
  - Saat `hasSchedule === false`: backend mengirim `participantConfig.tests: []` dan **tidak mengirim** `sessionExpiresAt` sehingga kuota/timer sesi 2 jam tidak berjalan di frontend.
- **Kode Error yang Ditangani Frontend:**
  - `401 SESSION_EXPIRED` — menghapus sesi lokal/cookie, mengarahkan ke `/login`, dan menampilkan notice sisa kesempatan login ulang / status lockout (termasuk saat hard reload SSR melalui flash cookie).
  - `401 ACCOUNT_INACTIVE` — dikembalikan jika akun Presensi (`is_active = false`) atau karyawan (`aktif <> 'Y'`) tidak aktif; pesan `message` dari backend ditampilkan di `/login` (baik saat login, request aktif, maupun SSR reload).
  - `403 NO_ASSESSMENT_SCHEDULE` — dikembalikan jika akun tanpa jadwal mengakses `/api/tests/*`, `PATCH /api/participant/profile`, atau `POST /api/assessment/finalize`; frontend mengarahkan kembali ke `/` dan menampilkan `message` dari backend (guard SSR & client juga memblokir akses langsung ke `/tes/*`).

## Menjalankan di VS Code

1. Buka folder `D:\Frontend assesment` di **VS Code** (`File -> Open Folder...` atau `code .`).
2. Install ekstensi yang direkomendasikan di `.vscode/extensions.json`:
   - **Svelte for VS Code** (`svelte.svelte-vscode`)
   - **Tailwind CSS IntelliSense** (`bradlc.vscode-tailwindcss`)
3. Buka terminal VS Code dan jalankan:

```bash
# Install dependencies (jika belum)
npm install

# Jalankan server pengembangan (port 5175)
npm run dev

# Cek tipe TypeScript & Svelte
npm run check

# Jalankan unit test
npm test

# Jalankan E2E test Playwright (membutuhkan server frontend & backend aktif)
npm run test:e2e

# Build produksi
npm run build
```

## Beralih ke Backend Produksi

Saat backend produksi sudah siap, **tidak ada komponen UI maupun routing frontend yang perlu diubah**. Cukup atur environment variable berikut:

1. **Build-time (`VITE_*`)** — dibaca saat `npm run build` (atau `ARG` di [`Dockerfile`](./Dockerfile)):
   - `VITE_USE_MOCK_API=false` — menonaktifkan mock API lokal dan menghapus data demo dari bundle produksi.
   - `VITE_API_BASE_URL=<URL backend produksi>` — diisi jika browser mengakses backend secara langsung; **kosongkan** jika seluruh panggilan `/api/*` diproxy melalui server SvelteKit.
   - `VITE_CAPTCHA_PROVIDER=server` (atau `turnstile` disertai `VITE_TURNSTILE_SITE_KEY`).
2. **Runtime (`adapter-node` / `src/hooks.server.ts`)** — dibaca saat server Node berjalan:
   - `BACKEND_API_URL=<URL backend produksi>` — target proxy `/api/*` dan validasi sesi SSR (`/api/auth/session`) ketika `VITE_API_BASE_URL` dikosongkan.
   - `SESSION_COOKIE_NAME=bcs_session` — nama cookie sesi HTTP-only dari backend.
   - `ORIGIN` *(opsional)* — URL origin publik bila berjalan di balik reverse proxy/load balancer.
