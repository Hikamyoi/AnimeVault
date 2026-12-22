# AnimeVault

Aplikasi web koleksi anime pribadi, tier list interaktif, review personal, dan arena kuis trivia dengan leaderboard real-time.

## Fitur Utama

- **Cari Anime & Jadwal Musiman** — Data otomatis dari MyAnimeList (Jikan), AniList, dan Kitsu dengan kategori *Populer*, *Sedang Tayang*, *Akan Datang*, *Jadwal Musiman*, *Top Rating*, dan filter genre (bebas konten 18+, GL & BL).
- **Detail Anime & Review Pribadi** — Poster, skor, jumlah episode, studio, trailer, karakter & staf, terjemahan sinopsis Indonesia/Inggris, serta tab **Review Saya**.
- **Koleksi Pribadi** — Simpan status *Sudah Ditonton*, *Sedang Ditonton*, atau *Wishlist* lengkap dengan progres episode dan filter (`localStorage`).
- **Tier List Interaktif (S–D)** — Susun ranking dengan *drag & drop* atau tombol cepat dan salin ringkasan teks.
- **Kuis Trivia & Leaderboard** — Kuis pilihan ganda (*Semua Anime* atau *Anime Spesifik*) dengan papan peringkat Firebase Firestore.
- **Statistik & Backup JSON** — Ringkasan koleksi serta ekspor/impor data lokal.
- **Tema Musiman 2026** — Latar belakang poster anime sesuai musim aktif (*Spring / Summer / Fall / Winter*).
- **Login, Daftar & Panel Admin** — Login Google (Firebase), daftar/login email, mode demo (*Admin / User / Guest*), kurasi pilihan admin, blokir judul, dan moderasi skor kuis.

## Menjalankan Secara Lokal

```bash
npm install
cp .env.example .env
# Isi GEMINI_API_KEY di dalam file .env
npm run dev
```

Buka `http://localhost:3000` di browser.

## Deploy ke Vercel

1. Hubungkan repository GitHub ke Vercel (otomatis terdeteksi sebagai **Vite** lewat `vercel.json`).
2. Tambahkan Environment Variable di **Vercel → Settings → Environment Variables**:
   - `GEMINI_API_KEY`: API key Gemini dari Google AI Studio.
3. Deploy proyek. Rute `/api/health`, `/api/translate-synopsis`, dan `/api/quiz/generate` otomatis berjalan sebagai **Vercel Serverless Functions**.
4. Tambahkan domain Vercel kamu (contoh: `nama-app.vercel.app`) ke **Firebase Console → Authentication → Settings → Authorized domains** agar Login Google berfungsi.

## Atribusi Data

Metadata anime disediakan oleh API publik [Jikan (MyAnimeList)](https://jikan.moe/), [AniList](https://anilist.co/), dan [Kitsu](https://kitsu.io/). Hak cipta seluruh judul dan poster dimiliki oleh studio/penerbit masing-masing.
