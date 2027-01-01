// Jalankan dengan: node --test
const test = require('node:test');
const assert = require('node:assert');
const Mesin = require('../js/mesin.js');

const { add, mul, isZero, ZERO, tulisPecahan } = Mesin;
const pecahan = x => Mesin.buatPecahan(BigInt(x));
const matriks = A => A.map(baris => baris.map(pecahan));
const teksMatriks = M => M.map(baris => baris.map(tulisPecahan).join(' '));
const sama = (a, b) => a[0] === b[0] && a[1] === b[1];

test('SPL solusi tunggal', () => {
  const A = matriks([[2, 1, -1], [-3, -1, 2], [-2, 1, 2]]);
  const spl = Mesin.solve(A, [8, -11, -3].map(pecahan));
  assert.equal(spl.type, 'one');
  assert.deepEqual(spl.particular.map(tulisPecahan), ['2', '3', '-1']);
  assert.equal(spl.steps.length, 9);
  assert.equal(spl.steps[3].op, 'R₂ ← 2R₂');
  assert.equal(spl.steps[3].type, 'scale');
});

test('SPL 4 persamaan 5 variabel, tak hingga solusi', () => {
  const A = matriks([[1, 2, 0, 1, 1], [0, 1, 1, 0, 2], [1, 0, 1, 1, 0], [2, 1, 0, 0, 1]]);
  const spl = Mesin.solve(A, [6, 5, 4, 3].map(pecahan));
  assert.equal(spl.type, 'many');
  assert.deepEqual(spl.free, [4]);
  assert.deepEqual(teksMatriks(spl.M), [
    '1 0 0 0 0 1/3',
    '0 1 0 0 1 7/3',
    '0 0 1 0 1 8/3',
    '0 0 0 1 -1 1'
  ]);
});

test('SPL tanpa solusi menunjuk baris yang mustahil', () => {
  const A = matriks([[1, 1, 1], [2, 2, 2], [1, -1, 0]]);
  const spl = Mesin.solve(A, [3, 7, 1].map(pecahan));
  assert.equal(spl.type, 'none');
  assert.equal(spl.bad, 2);
});

test('Determinan dan invers', () => {
  const A = matriks([[2, 1, -1], [-3, -1, 2], [-2, 1, 2]]);
  assert.equal(tulisPecahan(Mesin.determinant(A).det), '-1');
  assert.deepEqual(teksMatriks(Mesin.inverse(A).inv), ['4 3 -1', '-2 -2 1', '5 4 -1']);

  const singular = matriks([[1, 2, 3], [4, 5, 6], [7, 8, 9]]);
  assert.equal(tulisPecahan(Mesin.determinant(singular).det), '0');
  assert.equal(Mesin.inverse(singular).inv, null);
});

test('Membaca input', () => {
  const baca = teks => {
    const hasil = Mesin.parseNum(teks);
    return hasil && tulisPecahan(hasil);
  };
  assert.deepEqual(
    ['3/4', '-2,5', '.5', '', '2/-4', '1/0', 'abc'].map(baca),
    ['3/4', '-5/2', '1/2', '0', '-1/2', null, null]
  );
});

/* ---------- Matriks acak ---------- */
const angkaAcak = () => pecahan(Math.floor(Math.random() * 7) - 3);

// Jumlah hasil kali dua daftar angka.
const kaliTitik = (a, b) => a.reduce((total, x, i) => add(total, mul(x, b[i])), ZERO);

// Semua permutasi 0..n-1 beserta tandanya: [[urutan, 1 atau -1], ...].
function permutasi(n) {
  if (n === 0) return [[[], 1]];
  return permutasi(n - 1).flatMap(([urutan, tanda]) =>
    Array.from({ length: n }, (_, k) => [
      [...urutan.slice(0, k), n - 1, ...urutan.slice(k)],
      (urutan.length - k) % 2 ? -tanda : tanda
    ])
  );
}

// Determinan dari definisinya (rumus Leibniz), sebagai pembanding hasil reduksi baris.
function determinanLeibniz(A) {
  let total = ZERO;
  for (const [urutan, tanda] of permutasi(A.length)) {
    let suku = pecahan(tanda);
    urutan.forEach((kolom, i) => {
      suku = mul(suku, A[i][kolom]);
    });
    total = add(total, suku);
  }
  return total;
}

// Menerapkan satu langkah ke M tanpa memakai M yang dicatat mesin.
function terapkan(M, langkah) {
  const { type, row, from, k } = langkah;
  const hasil = M.map(baris => baris.slice());
  if (type === 'swap') [hasil[row], hasil[from]] = [hasil[from], hasil[row]];
  if (type === 'scale') hasil[row] = hasil[row].map(v => mul(v, k));
  if (type === 'add') hasil[row] = hasil[row].map((v, j) => add(v, mul(k, hasil[from][j])));
  return hasil;
}

function cekLangkah(awal, steps) {
  let M = awal;
  steps.forEach(langkah => {
    M = terapkan(M, langkah);
    assert.deepEqual(teksMatriks(M), teksMatriks(langkah.M));
  });
}

test('3000 matriks acak: hasil dan setiap langkah benar', () => {
  for (let t = 0; t < 3000; t++) {
    // Ukurannya bergantian dari 1×1 sampai 4×5.
    const m = 1 + t % 4;
    const n = 1 + (t >> 2) % 5;
    const A = Array.from({ length: m }, () => Array.from({ length: n }, angkaAcak));
    const b = Array.from({ length: m }, angkaAcak);

    const spl = Mesin.solve(A, b);
    cekLangkah(A.map((baris, i) => [...baris, b[i]]), spl.steps);
    if (spl.type !== 'none') {
      A.forEach((baris, i) => assert.ok(sama(kaliTitik(baris, spl.particular), b[i])));
    }
    if (m !== n) continue;

    const hasil = Mesin.determinant(A);
    cekLangkah(A, hasil.steps);
    const pembanding = determinanLeibniz(A);
    assert.ok(sama(hasil.det, pembanding));

    // A dikali inversnya harus menjadi matriks identitas.
    const { inv } = Mesin.inverse(A);
    assert.equal(inv === null, isZero(pembanding));
    if (!inv) continue;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const kolomInvers = inv.map(baris => baris[j]);
        assert.ok(sama(kaliTitik(A[i], kolomInvers), pecahan(i === j ? 1 : 0)));
      }
    }
  }
});
