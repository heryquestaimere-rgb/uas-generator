# UAS Generator Pro

Aplikasi Next.js untuk membuat modul ajar dan generate soal otomatis AI.

## Jalankan lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`

## Environment variable

Salin `.env.example` menjadi `.env.local`, lalu isi:

```env
OPENAI_API_KEY=isi_api_key_kamu
OPENAI_MODEL=gpt-4.1-mini
```

## Deploy ke Vercel

1. Upload project ini ke GitHub.
2. Import repository ke Vercel.
3. Tambahkan Environment Variables yang sama di Vercel.
4. Deploy.

## Catatan

- Login masih berbasis `localStorage`.
- Jika `OPENAI_API_KEY` belum diisi, generator akan memakai fallback lokal.
