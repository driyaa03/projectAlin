(function () {
  'use strict';

  /* Mesin hitung matriks, tanpa library.
     Pecahan ditulis [pembilang, penyebut] dengan BigInt, jadi tidak ada galat pembulatan.
     Penyebut selalu positif dan pecahannya selalu paling sederhana. */

  /* ---------- Pecahan ---------- */
  function gcd(a, b) {
    a = a < 0n ? -a : a;
    b = b < 0n ? -b : b;
    while (b) {
      [a, b] = [b, a % b];
    }
    return a;
  }

  function buatPecahan(pembilang, penyebut = 1n) {
    if (penyebut < 0n) {
      pembilang = -pembilang;
      penyebut = -penyebut;
    }
    const pembagi = gcd(pembilang, penyebut) || 1n;
    return [pembilang / pembagi, penyebut / pembagi];
  }

  const add = (a, b) => buatPecahan(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
  const sub = (a, b) => buatPecahan(a[0] * b[1] - b[0] * a[1], a[1] * b[1]);
  const mul = (a, b) => buatPecahan(a[0] * b[0], a[1] * b[1]);
  const div = (a, b) => buatPecahan(a[0] * b[1], a[1] * b[0]);
  const negasi = a => [-a[0], a[1]];
  const isZero = a => a[0] === 0n;
  const ZERO = buatPecahan(0n);
  const ONE = buatPecahan(1n);

  const tulisPecahan = a => a[1] === 1n ? String(a[0]) : a[0] + '/' + a[1];

  // Mengubah "2", "-2,5", atau ".5" menjadi pecahan. null jika tidak valid.
  function bacaDesimal(teks) {
    const cocok = teks.trim().match(/^([+-]?)(\d*)(?:\.(\d*))?$/);
    if (!cocok || (cocok[2] === '' && !cocok[3])) return null;
    const angkaKoma = cocok[3] || '';
    const angka = BigInt((cocok[2] || '0') + angkaKoma);
    return buatPecahan(cocok[1] === '-' ? -angka : angka, 10n ** BigInt(angkaKoma.length));
  }

  // Mengubah teks "3", "-2,5", atau "3/4" menjadi pecahan. null jika tidak valid.
  function parseNum(input) {
    // \u2212 adalah tanda minus panjang yang dipakai di tampilan.
    const teks = input.trim().replace(/,/g, '.').replace(/\u2212/g, '-');
    if (teks === '') return ZERO;
    if (teks.length > 20) return null;
    const bagian = teks.split('/');
    if (bagian.length > 2) return null;
    const pembilang = bacaDesimal(bagian[0]);
    if (!pembilang) return null;
    if (bagian.length === 1) return pembilang;
    const penyebut = bacaDesimal(bagian[1]);
    if (!penyebut || isZero(penyebut)) return null;
    return div(pembilang, penyebut);
  }

  /* ---------- Langkah operasi baris ---------- */
  const copy = M => M.map(baris => baris.slice());
  const angkaBawah = i => String(i + 1).replace(/\d/g, d => '₀₁₂₃₄₅₆₇₈₉'[d]);
  const namaBaris = i => 'R' + angkaBawah(i);

  // Koefisien di depan nama baris: 1 -> "", -1 -> "−", 2 -> "2", 1/2 -> "(1/2)".
  function teksKoefisien(a) {
    if (a[1] !== 1n) {
      return a[0] < 0n ? `(−${tulisPecahan(negasi(a))})` : `(${tulisPecahan(a)})`;
    }
    if (a[0] === 1n) return '';
    if (a[0] === -1n) return '−';
    return tulisPecahan(a).replace('-', '−');
  }

  /* Setiap langkah: { type, row, from, k, op, M, pv }
     type 'swap'  : baris row bertukar dengan baris from
     type 'scale' : baris row dikali k
     type 'add'   : baris row ditambah k kali baris from
     op = teks siap tampil, M = matriks sesudah langkah, pv = [baris, kolom] pivot.
     Indeks dimulai dari 0. */
  const langkahTukar = (row, from, M, pv) => ({
    type: 'swap',
    row,
    from,
    k: null,
    op: `${namaBaris(row)} ↔ ${namaBaris(from)}`,
    M: copy(M),
    pv
  });

  const langkahKali = (row, k, M, pv) => ({
    type: 'scale',
    row,
    from: null,
    k,
    op: `${namaBaris(row)} ← ${teksKoefisien(k)}${namaBaris(row)}`,
    M: copy(M),
    pv
  });

  function langkahTambah(row, k, from, M, pv) {
    const minus = k[0] < 0n;
    const pengali = teksKoefisien(minus ? negasi(k) : k);
    const tujuan = namaBaris(row);
    return {
      type: 'add',
      row,
      from,
      k,
      op: `${tujuan} ← ${tujuan} ${minus ? '−' : '+'} ${pengali}${namaBaris(from)}`,
      M: copy(M),
      pv
    };
  }

  /* ---------- Reduksi ---------- */
  // Eliminasi Gauss-Jordan. banyakKolom = banyaknya kolom yang boleh menjadi pivot.
  function rref(input, banyakKolom = input[0].length) {
    const M = copy(input);
    const steps = [];
    const pivots = [];
    let r = 0;                                   // baris tempat pivot berikutnya
    for (let c = 0; c < banyakKolom && r < M.length; c++) {
      let calon = r;                             // baris pertama yang isinya bukan 0
      while (calon < M.length && isZero(M[calon][c])) calon++;
      if (calon === M.length) continue;          // kolom tanpa pivot
      if (calon !== r) {
        [M[calon], M[r]] = [M[r], M[calon]];
        steps.push(langkahTukar(r, calon, M, [r, c]));
      }
      // Pivot dijadikan 1.
      if (!(M[r][c][0] === 1n && M[r][c][1] === 1n)) {
        const pengali = div(ONE, M[r][c]);
        M[r] = M[r].map(v => mul(v, pengali));
        steps.push(langkahKali(r, pengali, M, [r, c]));
      }
      // Isi lain di kolom pivot dijadikan 0, di atas maupun di bawahnya.
      for (let i = 0; i < M.length; i++) {
        if (i === r || isZero(M[i][c])) continue;
        const faktor = M[i][c];
        M[i] = M[i].map((v, j) => sub(v, mul(faktor, M[r][j])));
        steps.push(langkahTambah(i, negasi(faktor), r, M, [r, c]));
      }
      pivots.push([r, c]);
      r++;
    }
    return { M, steps, pivots, rank: pivots.length };
  }

  /* Determinan lewat reduksi ke segitiga atas: hasil kali diagonal dikali sign.
     sign berbalik setiap ada pertukaran baris.
     zeroCol = kolom pertama yang tidak punya pivot, -1 kalau semua punya. */
  function determinant(input) {
    const M = copy(input);
    const n = M.length;
    const steps = [];
    let sign = 1n;
    for (let c = 0; c < n; c++) {
      let calon = c;
      while (calon < n && isZero(M[calon][c])) calon++;
      if (calon === n) return { det: ZERO, steps, M, sign, zeroCol: c };
      if (calon !== c) {
        [M[calon], M[c]] = [M[c], M[calon]];
        sign = -sign;
        steps.push(langkahTukar(c, calon, M, [c, c]));
      }
      for (let i = c + 1; i < n; i++) {
        if (isZero(M[i][c])) continue;
        const faktor = div(M[i][c], M[c][c]);
        M[i] = M[i].map((v, j) => sub(v, mul(faktor, M[c][j])));
        steps.push(langkahTambah(i, negasi(faktor), c, M, [c, c]));
      }
    }
    let det = buatPecahan(sign);
    for (let i = 0; i < n; i++) det = mul(det, M[i][i]);
    return { det, steps, M, sign, zeroCol: -1 };
  }

  // [A | I] direduksi menjadi [I | invers A]. inv = null jika A tidak punya invers.
  function inverse(A) {
    const n = A.length;
    const gabungan = A.map((baris, i) => baris.concat(baris.map((_, j) => i === j ? ONE : ZERO)));
    const hasil = rref(gabungan, n);
    return { ...hasil, inv: hasil.rank === n ? hasil.M.map(baris => baris.slice(n)) : null };
  }

  /* SPL Ax = b.
     type 'none' : tidak ada solusi, bad = baris yang berbunyi 0 = bukan nol
     type 'one'  : solusi tunggal, ada di particular
     type 'many' : free = kolom variabel bebas, particular = solusi saat semuanya 0 */
  function solve(A, b) {
    const n = A[0].length;
    const hasil = rref(A.map((baris, i) => baris.concat([b[i]])), n);
    const bad = hasil.M.findIndex((baris, i) => i >= hasil.rank && !isZero(baris[n]));
    if (bad >= 0) return { ...hasil, type: 'none', bad };
    const kolomPivot = hasil.pivots.map(pivot => pivot[1]);
    const free = [...Array(n).keys()].filter(j => !kolomPivot.includes(j));
    const particular = Array(n).fill(ZERO);
    hasil.pivots.forEach(([r, c]) => particular[c] = hasil.M[r][n]);
    return { ...hasil, type: free.length ? 'many' : 'one', free, particular };
  }

  // Dipakai js/app.js lewat window.Mesin, dan tests/ lewat require().
  const Mesin = {
    buatPecahan, add, sub, mul, div, isZero, ZERO, ONE,
    parseNum, tulisPecahan, rref, determinant, inverse, solve
  };
  if (typeof module !== 'undefined') module.exports = Mesin;
  else window.Mesin = Mesin;
})();
