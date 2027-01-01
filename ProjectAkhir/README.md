# MatriksLab

Kalkulator matriks yang jalan langsung di browser, lengkap dengan langkah pengerjaannya.

**Link situs:** https://projectalin.vercel.app/

## Isi program
- **SPL**: solusi tunggal, tak hingga banyak solusi, atau tidak ada solusi
- **RREF**: eselon baris tereduksi dan rank
- **Determinan**: lewat reduksi ke segitiga atas
- **Invers**: lewat reduksi [A | I]
- **Semua**: keempatnya sekaligus dalam satu layar

Ukuran matriks 1×1 sampai 6×6. Angka boleh bulat, desimal (`2,5` atau `2.5`), atau pecahan (`3/4`). Matriks juga bisa ditempel langsung dari Excel. Perhitungannya memakai pecahan eksak, jadi tidak ada galat pembulatan.

Setiap operasi baris bisa diputar satu per satu dengan menggeser penggaris.

## Cara menjalankan
Klik dua kali `index.html`. Tidak perlu install apa pun.

Untuk menjalankan tes mesin hitung (butuh Node.js):

```
node --test
```

## Deploy ke Vercel
1. Hubungkan repository GitHub `driyaa03/projectAlin` ke Vercel.
2. Atur Root Directory menjadi `ProjectAkhir`.
3. Pilih Framework Preset `Other`.
4. Biarkan Build Command dan Install Command kosong.
5. Klik Deploy.

Setiap push ke branch `main` akan memicu deployment otomatis jika integrasi Git Vercel aktif.

## Susunan file
- `index.html`: kerangka halaman
- `js/mesin.js`: mesin hitung, ditulis sendiri tanpa library
- `js/app.js`: antarmuka dan animasi
- `css/`: warna, tata letak, dan komponen
- `assets/`: ikon, latar, dan font
- `tests/`: tes mesin hitung
- `vercel.json` dan `.vercelignore`: pengaturan deploy

Font Archivo dipakai dengan lisensi di `assets/fonts/LICENSE-Archivo.txt`.
