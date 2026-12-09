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
| `login(req)` | `POST /api/auth/login` | Verifikasi `username`, `password`, captcha token (Turnstile/server challenge), mengembalikan `{ username, participantType, token }`, profil awal peserta, serta daftar modul tes yang di-assign. |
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

## 4. Checklist Transisi Frontend → Backend

- [ ] Implementasikan `httpAssessmentApi: AssessmentApiClient` di `src/lib/services/assessmentApi.ts` menggunakan `fetch` + `credentials: 'include'` (cookie sesi HTTP-only) dan ekspor menggantikan `mockAssessmentApi`.
- [ ] Pindahkan `correctKey` / `correctKeys`, norma scoring PAPI/Kraepelin/CFIT, serta validasi akun & daftar paket tes ke server.
- [ ] Sinkronkan `endsAt` (deadline timer ujian) dari timestamp server (`serverNow` / `expiresAt`) agar timer tetap otoritatif meskipun jam perangkat peserta diubah.
- [ ] Ganti captcha inline SVG di `/login` dengan validasi server-side atau Turnstile/reCAPTCHA.
- [ ] Sembunyikan tombol `Reset Simulasi` di Dashboard dengan flag `import.meta.env.DEV` saat rilis produksi.
