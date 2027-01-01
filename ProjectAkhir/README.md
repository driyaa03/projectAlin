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
1. Unggah isi folder ini ke repositori GitHub. `index.html` harus ada di folder paling luar.
2. Di Vercel, pilih **Add New**, lalu **Project**, lalu impor repositorinya.
3. Biarkan semua pengaturannya. `vercel.json` sudah mengatur situs ini supaya disajikan tanpa build dan tanpa install.
4. Tekan **Deploy**.
5. Salin alamat situsnya ke baris **Link situs** di atas.

Setelah itu, setiap push ke branch utama otomatis memperbarui situsnya.

## Susunan file
- `index.html`: kerangka halaman
- `js/mesin.js`: mesin hitung, ditulis sendiri tanpa library
- `js/app.js`: antarmuka dan animasi
- `css/`: warna, tata letak, dan komponen
- `assets/`: ikon, latar, dan font
- `tests/`: tes mesin hitung
- `vercel.json` dan `.vercelignore`: pengaturan deploy

Font Archivo dipakai dengan lisensi di `assets/fonts/LICENSE-Archivo.txt`.
