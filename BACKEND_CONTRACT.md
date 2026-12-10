# Backend Integration & API Contract Guide

Dokumen ini menjadi kontrak teknis antara **Frontend (`bcs-assessment-frontend`)** dan **Backend** agar saat soal asli (CFIT, TIU, TBC, PAPI, Kraepelin) dan sistem autentikasi/scoring siap, proses integrasi cukup dilakukan di satu titik: [`src/lib/services/assessmentApi.ts`](src/lib/services/assessmentApi.ts).

---

## 1. Prinsip Arsitektur Frontend → Backend

1. **Single Adapter Entry Point:** Seluruh halaman UI (`/login`, `/`, `/tes/*`) memanggil `assessmentApi` dari `src/lib/services/assessmentApi.ts`, tidak lagi membaca kunci jawaban secara langsung.
2. **Tanpa Kunci Jawaban di Client:** DTO yang diterima frontend (`CfitPackageDto`, `TiuPackageDto`, `TbcPackageDto`) **tidak memuat** `correctKey` / `correctKeys`. Seluruh perhitungan skor dilakukan di backend saat `submitTestResult` atau `finalizeAssessment`.
3. **Dukungan Media Soal Fleksibel (`VisualMedia`):** Komponen [`VisualStimulus.svelte`](src/lib/components/VisualStimulus.svelte) mendukung dua sumber media:
   ```ts
   interface VisualMedia {
     svg?: string;       // Inline SVG (otomatis disanitasi oleh SafeSvg / parseSafeSvg)
     imageUrl?: string;  // URL gambar PNG/WebP/SVG dari CDN / storage backend
     alt?: string;       // Deskripsi aksesibilitas
   }
   ```
   Jika HR mengunggah aset gambar soal resmi dalam format `.png` / `.webp` / `.svg` URL, backend cukup mengisi `imageUrl` tanpa perlu mengubah komponen UI CFIT maupun TIU.

---

## 2. Daftar Endpoint yang Disiapkan di `AssessmentApiClient`

| Method Frontend | Endpoint Backend yang Disarankan | Deskripsi |
| --- | --- | --- |
| `getCaptchaChallenge()` | `GET /api/auth/captcha` | Mengembalikan `{ challengeId, imageSvg \| imageUrl, expiresAt, mode }` untuk verifikasi captcha sisi server. |
| `getSession()` | `GET /api/auth/session` | Memvalidasi cookie sesi HTTP-only aktif; mengembalikan `ParticipantSessionDto` (`username`, `participantType`, `participantConfig`, `progress`, `submission`, `serverNow`) atau HTTP `401`. |
| `login(req)` | `POST /api/auth/login` | Verifikasi `username`, `password`, `captchaToken`, dan `captchaChallengeId`, mengembalikan `{ username, participantType, participantConfig, progress, submission, serverNow }`. |
| `logout()` | `POST /api/auth/logout` | Mencabut sesi/cookie HTTP-only aktif di server. |
| `updateProfile(type, profile)` | `PATCH /api/participant/profile` | Menyimpan koreksi data diri peserta sebelum finalisasi. |
| `getKraepelinBank()` | `GET /api/tests/kraepelin` | Mengirim konfigurasi grid angka `50 × 28` (`1..9`), `secondsPerCol`, dan batas waktu. |
| `getPapiPackage()` | `GET /api/tests/papi` | Mengirim 90 pasang pernyataan `PapiQuestion[]`. |
| `getCfitPackage()` | `GET /api/tests/cfit` | Mengirim konfigurasi 4 subtes, 4 contoh soal (`examples`), dan 50 soal (`items`) tanpa `correctKeys`. |
| `getTiuPackage()` | `GET /api/tests/tiu` | Mengirim `durationSeconds`, `example` pemanasan, dan 25 item soal (`items`) tanpa `correctKey`. |
| `getTbcPackage()` | `GET /api/tests/tbc` | Mengirim `durationSeconds` dan daftar soal pilihan ganda tanpa `correctKey`. |
| `submitTestResult(payload)` | `POST /api/tests/:testId/submit` | Mengirim seluruh jawaban mentah per modul (`answers`), jumlah terjawab, dan `completedAt` untuk scoring server-side. |
| `finalizeAssessment(payload)` | `POST /api/assessment/finalize` | Mengunci sesi asesmen peserta, melakukan final scoring, dan mengembalikan `SubmissionRecord` (`receiptId`, `submittedAt`, dll). |

---

## 3. Contoh Payload Pengiriman Jawaban (`TestSubmissionPayload`)

```json
{
  "testId": "cfit",
  "participantType": "kandidat-magang",
  "username": "nadia.putri@kampus.ac.id",
  "answeredCount": 50,
  "totalCount": 50,
  "completedAt": "2026-12-09T09:30:00.000Z",
  "summary": "50/50 soal (4 subtes)",
  "answers": {
    "0-0": ["C"],
    "1-0": ["A", "E"],
    "2-0": ["B"],
    "3-0": ["D"]
  }
}
```

Format `answers` per modul:
- **Kraepelin (`kraepelin`)**: `Record<"${colIdx}-${rowIdx}", "0".."9">`
- **PAPI Kostick (`papi`)**: `Record<questionNum, "A" | "B">`
- **CFIT (`cfit`)**: `Record<"${subtestId}-${qIdx}", string[]>` (Test 2 berisi 2 elemen, mis. `["B", "D"]`)
- **TIU (`tiu`)**: `Record<questionIndex, "A" | "B" | "C" | "D" | "E">`
- **TBC (`tbc`)**: `Record<questionId, "A" | "B" | "C" | "D">`

---

## 3A. Kontrak Sinkronisasi Timer Otoritatif Server

Paket tes (`getKraepelinBank`, `getCfitPackage`, `getTiuPackage`, `getTbcPackage`) dan endpoint sesi (`getSession`, `login`) mendukung field opsional berikut agar timer tetap otoritatif meskipun jam perangkat peserta diubah:

- `serverNow?: string` (ISO-8601) — digunakan frontend untuk menghitung offset jam server (`serverNow - clientNow`).
- `expiresAt?: string` (ISO-8601) — batas waktu absolut dari server; jika tersedia, selalu menimpa deadline lokal.
- `subtestExpiresAt?: (string | null)[]` (khusus CFIT) — batas waktu absolut per subtes dari server.

---

## 4. Checklist Transisi Frontend → Backend

- [x] Implementasikan `httpAssessmentApi: AssessmentApiClient` di [`src/lib/services/httpAssessmentApi.ts`](src/lib/services/httpAssessmentApi.ts) menggunakan `fetch` + `credentials: 'include'` (cookie sesi HTTP-only), dengan facade di [`src/lib/services/assessmentApi.ts`](src/lib/services/assessmentApi.ts) yang men-tree-shake mock data dari bundle produksi.
- [x] Putuskan ketergantungan statis pada `PARTICIPANT_CONFIGS` dan bank soal lokal di UI (`/login`, `/tes/*`, `AssessmentStore`), sehingga profil, modul ter-assign, dan status progres sepenuhnya dinamis dari respons sesi/API.
- [x] Sinkronkan `expiresAt` & `serverNow` (deadline timer ujian otoritatif) melalui utilitas [`src/lib/utils/exam.ts`](src/lib/utils/exam.ts).
- [x] Ganti captcha inline SVG client-side di `/login` dengan alur verifikasi server-side (`GET /api/auth/captcha` + Turnstile opsional), tambahkan server-side route protection (`src/hooks.server.ts`), serta sembunyikan helper demo & tombol `Reset Simulasi` dengan guard `ENABLE_DEV_HELPERS`.
- [ ] Pastikan backend produksi mengimplementasikan seluruh endpoint kontrak di atas dan menghapus file bank soal mock jika seluruh pengujian tidak lagi membutuhkannya.
