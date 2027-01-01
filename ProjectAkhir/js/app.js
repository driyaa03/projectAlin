(function () {
  'use strict';

  /* Antarmuka MatriksLab. Semua hitungan ada di js/mesin.js. */

  const {
    ZERO, ONE, add, mul, isZero, parseNum, tulisPecahan,
    rref, solve, determinant, inverse
  } = window.Mesin;

  const MAKS = 6;                                       // baris dan kolom terbanyak
  const PARAMETER = ['r', 's', 't', 'u', 'v', 'w'];     // nama variabel bebas
  const URUTAN = ['pertama', 'kedua', 'ketiga', 'keempat', 'kelima', 'keenam'];
  const CONTOH = [
    {
      nama: 'Solusi tunggal',
      A: [[2, 1, -1], [-3, -1, 2], [-2, 1, 2]],
      b: [8, -11, -3]
    },
    {
      nama: '4 persamaan 5 variabel',
      A: [[1, 2, 0, 1, 1], [0, 1, 1, 0, 2], [1, 0, 1, 1, 0], [2, 1, 0, 0, 1]],
      b: [6, 5, 4, 3]
    },
    {
      nama: 'Tidak ada solusi',
      A: [[1, 1, 1], [2, 2, 2], [1, -1, 0]],
      b: [3, 7, 1]
    },
    {
      nama: 'Tidak punya invers',
      A: [[1, 2, 3], [4, 5, 6], [7, 8, 9]],
      b: [6, 15, 24]
    }
  ];

  const el = id => document.getElementById(id);
  const layarSempit = window.matchMedia('(max-width:859px)');
  const jajaran = (n, isi) => Array.from({ length: n }, (_, i) => isi(i));

  /* ---------- Keadaan ---------- */
  const keadaan = {
    tab: 'semua',
    baris: 3,
    kolom: 3,
    // Teks persis seperti yang diketik. Selalu 6×6 supaya angka tidak hilang saat ukuran diubah.
    A: jajaran(MAKS, () => Array(MAKS).fill('')),
    b: Array(MAKS).fill(''),
    desimal: false,
    hasil: null,     // isi hitungTab(), null kalau belum dihitung atau angkanya sudah berubah
    langkah: 0       // posisi penunjuk penggaris, 0 = matriks awal
  };

  // Tab Semua dan SPL memakai kolom b, tab lain hanya matriks A.
  const adaB = () => keadaan.tab === 'semua' || keadaan.tab === 'spl';
  const kolomInput = () => keadaan.kolom + (adaB() ? 1 : 0);
  const modeAkhir = () => document.body.classList.contains('mode-akhir');

  /* ---------- Menulis angka ---------- */
  const DIGIT_DESIMAL = 4;

  // Pecahan [p, q] menjadi desimal berkoma. Dihitung dengan BigInt supaya pembulatannya tepat.
  function keDesimal([p, q]) {
    const skala = 10n ** BigInt(DIGIT_DESIMAL);
    const mutlak = p < 0n ? -p : p;
    const bulat = (mutlak * skala * 2n + q) / (2n * q);
    if (bulat === 0n && p !== 0n) return null;          // terlalu kecil, jangan ditulis 0
    const ekor = String(bulat % skala).padStart(DIGIT_DESIMAL, '0').replace(/0+$/, '');
    return (p < 0n ? '-' : '') + bulat / skala + (ekor ? ',' + ekor : '');
  }

  const terbulatkan = ([, q]) => (10n ** BigInt(DIGIT_DESIMAL)) % q !== 0n;

  const PECAHAN_KECIL = { '1/2': '½', '1/4': '¼', '3/4': '¾' };

  function tulis(a) {
    const teks = (keadaan.desimal && keDesimal(a)) || tulisPecahan(a);
    const minus = teks.startsWith('-');
    const angka = minus ? teks.slice(1) : teks;
    return (minus ? '−' : '') + (PECAHAN_KECIL[angka] || angka);
  }

  const variabel = j => `<i>x</i><sub>${j + 1}</sub>`;
  const namaKolom = j => adaB() ? variabel(j) : `K<sub>${j + 1}</sub>`;
  const mutlak = ([p, q]) => [p < 0n ? -p : p, q];

  // Pengali di label: 1 tidak ditulis di depan nama baris, dan pecahan diberi kurung.
  function tulisKoefisien(a, depanBaris) {
    const teks = tulis(a);
    if (!depanBaris) return teks;
    return teks === '1' ? '' : teks.includes('/') ? `(${teks})` : teks;
  }

  // "R₂ ← R₂ − (1/2)R₁" dari mesin menjadi HTML dengan <sub> dan ½.
  function tulisOperasi(op) {
    return op
      .replace(/\((−?)(1\/2|1\/4|3\/4)\)/g, (_, minus, pecahan) => minus + PECAHAN_KECIL[pecahan])
      .replace(/[←↔]/, panah => `<span class="panah">${panah}</span>`)
      .replace(/[₀-₉]+/g, angka =>
        '<sub>' + angka.replace(/./g, d => '₀₁₂₃₄₅₆₇₈₉'.indexOf(d)) + '</sub>');
  }

  const awaliBesar = kalimat => kalimat[0].toUpperCase() + kalimat.slice(1);

  // Kalimat penjelasan untuk langkah ke-n.
  function jelaskan(langkah, n) {
    const baris = langkah.row + 1;
    const kolom = langkah.pv[1] + 1;
    if (langkah.type === 'swap') {
      const alasan = keadaan.tab === 'determinan'
        ? 'supaya pivotnya bukan 0. Tanda determinan berbalik.'
        : 'supaya pivotnya bukan 0.';
      return `Baris ${baris} ditukar dengan baris ${langkah.from + 1} ${alasan}`;
    }

    let kalimat;
    if (langkah.type === 'scale') {
      kalimat = `dikali ${tulis(langkah.k)} supaya pivotnya jadi 1.`;
    } else {
      const kerja = langkah.k[0] < 0n ? 'dikurangi' : 'ditambah';
      const besar = tulis(mutlak(langkah.k));
      const kali = besar === '1' ? '' : besar + ' kali ';
      kalimat = `${kerja} ${kali}baris ${langkah.from + 1} supaya kolom ${kolom} jadi 0.`;
    }

    // Di bilah besar disebutkan juga isi baris sebelum langkah ini, asal tidak terlalu panjang.
    const isiLama = matriksLangkah(n - 1)[langkah.row].map(tulis);
    const tadinya = isiLama.join(keadaan.desimal ? '; ' : ', ');
    if (keadaan.tab !== 'semua' && !layarSempit.matches && tadinya.length <= 34) {
      return `Tadinya ${tadinya}. ${awaliBesar(kalimat)}`;
    }
    return `Baris ${baris} ${kalimat}`;
  }

  // M menjadi tabel berkurung. batas = kolom yang diberi garis pemisah.
  function tabelMatriks(M, batas = -1) {
    const sel = (a, j) => `<td${j === batas ? ' class="batas"' : ''}>${tulis(a)}</td>`;
    const isi = M.map(baris => '<tr>' + baris.map(sel).join('') + '</tr>').join('');
    return `<div class="kurung"><table>${isi}</table></div>`;
  }

  /* ---------- Bilah input ---------- */
  const kotakInput = (i, j) =>
    el('bilahArea').querySelector(`input[data-baris="${i}"][data-kolom="${j}"]`);
  const namaKotak = (i, j) => `Baris ${i + 1} kolom ${j === keadaan.kolom ? 'b' : j + 1}`;
  const ambilTeks = (i, j) => j === keadaan.kolom ? keadaan.b[i] : keadaan.A[i][j];

  function simpanTeks(i, j, teks) {
    if (j === keadaan.kolom) keadaan.b[i] = teks;
    else keadaan.A[i][j] = teks;
  }

  function gambarBilah() {
    const { baris, kolom } = keadaan;
    let html = '<div class="nama-kolom" aria-hidden="true"><span></span>';
    for (let j = 0; j < kolom; j++) html += `<span>${namaKolom(j)}</span>`;
    html += (adaB() ? '<span><i>b</i></span>' : '') + '</div>';
    for (let i = 0; i < baris; i++) {
      html += `<div class="bilah akrilik" role="group" aria-label="Baris ${i + 1}">
        <span class="bilah-nama" aria-hidden="true">R<sub>${i + 1}</sub></span>`;
      for (let j = 0; j < kolomInput(); j++) {
        html += `<span class="kotak${j === kolom ? ' b batas' : ''}">
          <input type="text" data-baris="${i}" data-kolom="${j}" aria-label="${namaKotak(i, j)}"
            placeholder="0" maxlength="20" autocomplete="off" autocapitalize="off"
            spellcheck="false">
        </span>`;
      }
      html += '</div>';
    }
    el('bilahArea').innerHTML = html;
    for (let i = 0; i < baris; i++) {
      for (let j = 0; j < kolomInput(); j++) kotakInput(i, j).value = ambilTeks(i, j);
    }

    el('barisAngka').value = baris;
    el('kolomAngka').value = kolom;
    el('barisKurang').disabled = baris === 1;
    el('barisTambah').disabled = baris === MAKS;
    el('kolomKurang').disabled = kolom === 1;
    el('kolomTambah').disabled = kolom === MAKS;
    aturUkuranBilah();
  }

  // Makin besar matriksnya, makin kecil bilah dan angkanya.
  function aturUkuranBilah() {
    const area = el('bilahArea');
    const sempit = layarSempit.matches;
    const { baris, kolom } = keadaan;
    const tinggi = (sempit ? [60, 60, 60, 56, 52, 48] : [76, 76, 76, 66, 58, 52])[baris - 1];
    const jarak = baris <= 3 && !sempit ? 12 : baris <= 5 ? 10 : 8;
    const hurufBaris = (sempit ? [28, 28, 28, 27, 25, 24] : [38, 38, 38, 31, 28, 26])[baris - 1];
    const hurufKolom = (sempit ? [28, 28, 28, 24, 20, 18] : [38, 38, 38, 34, 31, 27])[kolom - 1];
    area.style.setProperty('--kolom', kolomInput());
    area.style.setProperty('--tinggi', tinggi + 'px');
    area.style.setProperty('--jarak', jarak + 'px');
    area.style.setProperty('--huruf', Math.min(hurufBaris, hurufKolom) + 'px');
    area.classList.toggle('geser', sempit && window.innerWidth < 480 && kolomInput() >= 7);
    el('utama').classList.toggle('lebar', kolomInput() >= 6);
    area.querySelectorAll('input').forEach(muatkanInput);
  }

  // Mengecilkan angka yang terlalu panjang untuk kotaknya, paling kecil 15px.
  function muatkanInput(input) {
    if (!input.clientWidth) return;                     // sedang tersembunyi, belum bisa diukur
    input.style.fontSize = '';
    const huruf = parseFloat(getComputedStyle(input).fontSize);
    const perlu = input.value.length * huruf * .6;      // lebar satu angka kira-kira .6 huruf
    const muat = input.clientWidth - 6;
    if (perlu > muat) input.style.fontSize = Math.max(15, huruf * muat / perlu) + 'px';
  }

  /* ---------- Menghitung ---------- */
  // Membaca semua kotak. salah = daftar [baris, kolom] yang tidak terbaca.
  function bacaInput() {
    const salah = [];
    const baca = (i, j) => {
      const a = parseNum(ambilTeks(i, j));
      if (!a) salah.push([i, j]);
      return a;
    };
    const A = jajaran(keadaan.baris, i => jajaran(keadaan.kolom, j => baca(i, j)));
    const b = adaB() ? jajaran(keadaan.baris, i => baca(i, keadaan.kolom)) : null;
    salah.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    return { A, b, salah };
  }

  // Memasukkan x ke semua persamaan dan membandingkannya dengan b.
  function cocok(A, b, x) {
    return A.every((baris, i) => {
      const jumlah = baris.reduce((total, a, j) => add(total, mul(a, x[j])), ZERO);
      return jumlah[0] === b[i][0] && jumlah[1] === b[i][1];
    });
  }

  /* Menjalankan mesin sesuai tab. Yang dipakai pemutar di semua tab:
     langkah = daftar langkah reduksi
     awal    = matriks sebelum direduksi, null kalau fitur ini tidak berlaku untuk ukurannya
     batas   = kolom pertama sesudah garis pemisah, -1 kalau tidak ada
     pivots  = letak semua pivot */
  function hitungTab(A, b) {
    const { tab, baris, kolom } = keadaan;
    const persegi = baris === kolom;
    if (tab === 'rref') {
      const r = rref(A);
      return {
        langkah: r.steps,
        awal: A,
        batas: -1,
        pivots: r.pivots,
        akhir: r.M,
        rank: r.rank
      };
    }
    if (tab === 'determinan' || tab === 'invers') {
      if (!persegi) return { langkah: [], awal: null };
      if (tab === 'determinan') {
        const d = determinant(A);
        const banyakPivot = d.zeroCol < 0 ? kolom : d.zeroCol;
        return {
          langkah: d.steps,
          awal: A,
          batas: -1,
          pivots: jajaran(banyakPivot, i => [i, i]),
          akhir: d.M,
          det: d.det,
          sign: d.sign,
          zeroCol: d.zeroCol
        };
      }
      const r = inverse(A);
      const identitas = A.map((_, i) => A.map((_, j) => i === j ? ONE : ZERO));
      return {
        A,
        langkah: r.steps,
        awal: A.map((isi, i) => isi.concat(identitas[i])),
        batas: kolom,
        pivots: r.pivots,
        inv: r.inv
      };
    }
    const spl = solve(A, b);
    return {
      spl,
      langkah: spl.steps,
      awal: A.map((isi, i) => isi.concat([b[i]])),
      batas: kolom,
      pivots: spl.pivots,
      det: persegi ? determinant(A).det : null,
      inv: persegi ? inverse(A).inv : null,
      terbukti: spl.type === 'one' && cocok(A, b, spl.particular)
    };
  }

  function hitung() {
    jeda();
    const { A, b, salah } = bacaInput();
    el('bilahArea').querySelectorAll('.salah').forEach(kotak => {
      tandaiSalah(kotak.querySelector('input'), false);
    });
    if (salah.length) {
      keadaan.hasil = null;
      aturMode(0);
      salah.forEach(([i, j]) => tandaiSalah(kotakInput(i, j), true));
      const [i, j] = salah[0];
      const lain = salah.length > 1 ? ` Ada ${salah.length - 1} kotak lain yang juga salah.` : '';
      tampilkanPesan(
        `${namaKotak(i, j)} belum benar`,
        `“${ambilTeks(i, j)}” bukan angka yang bisa dihitung.${lain}`
          + ' Tulis seperti 3, −2,5, atau 3/4.'
      );
      kotakInput(i, j).focus();
      return;
    }
    keadaan.hasil = hitungTab(A, b);
    keadaan.langkah = 0;
    aturMode(0);
    gambarHasil();
    siapkanPemutar();
    const judul = el('hasil').querySelector('h2')?.textContent || '';
    el('kabar').textContent = 'Selesai dihitung. ' + judul;
  }

  function tandaiSalah(input, salah) {
    input.parentElement.classList.toggle('salah', salah);
    if (salah) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }

  // Dipanggil setiap angka atau ukuran berubah: hasil lama tidak boleh tertinggal di layar.
  function sembunyikanHasil() {
    keadaan.hasil = null;
    jeda();
    aturMode(0);
    if (!el('bilahArea').querySelector('.salah')) {
      tampilkanPesan('', 'Tekan Hitung untuk melihat hasilnya.');
    }
  }

  // Memakai textContent karena isinya bisa memuat teks yang diketik pengguna.
  function tampilkanPesan(judul, isi) {
    const kotak = document.createElement('div');
    kotak.className = 'pesan';
    if (judul) {
      const b = document.createElement('b');
      b.textContent = judul;
      kotak.append(b);
    }
    const p = document.createElement('p');
    p.textContent = isi;
    kotak.append(p);
    el('hasil').replaceChildren(kotak);
    lepasLetak();
    el('pemutar').hidden = true;
    el('kabar').textContent = (judul ? judul + '. ' : '') + isi;
  }

  /* ---------- Hasil ---------- */
  // Variabel ke-j sebagai "7/3 − r" untuk SPL dengan banyak solusi.
  function tulisSolusiUmum(spl, j) {
    const bebas = spl.free.indexOf(j);
    if (bebas >= 0) return `<i>${PARAMETER[bebas]}</i>`;
    const [baris] = spl.pivots.find(pivot => pivot[1] === j);
    let teks = isZero(spl.particular[j]) ? '' : tulis(spl.particular[j]);
    spl.free.forEach((kolom, n) => {
      const koefisien = spl.M[baris][kolom];
      if (isZero(koefisien)) return;
      // Pindah ruas: koefisien di matriks tereduksi berganti tanda.
      const minus = koefisien[0] > 0n;
      const tanda = teks ? (minus ? ' − ' : ' + ') : (minus ? '−' : '');
      teks += `${tanda}${tulisKoefisien(mutlak(koefisien), true)}<i>${PARAMETER[n]}</i>`;
    });
    return teks || '0';
  }

  function kartuSolusi() {
    const { spl, terbukti } = keadaan.hasil;
    const kolom = keadaan.kolom;
    if (spl.type === 'none') {
      const sisa = tulis(spl.M[spl.bad][kolom]);
      const kalimat = `baris ${URUTAN[spl.bad]} berbunyi 0 = ${sisa}. `
        + 'Itu mustahil, jadi persamaannya saling bertentangan.';
      return kartuKalimat(
        'Tidak ada solusi',
        modeAkhir() ? awaliBesar(kalimat) : 'Setelah direduksi, ' + kalimat
      );
    }

    const catatan = catatanBulat(spl.type === 'one' ? spl.particular : spl.M.flat());
    if (spl.type === 'one') {
      const nilai = spl.particular.map(tulis);
      const angka = nilai.map((x, j) =>
        `<div><span class="nama redup">${variabel(j)}</span><b>${x}</b></div>`).join('');
      return kartuBesar(
        'Solusi tunggal',
        `<div class="solusi-besar${kolom < 3 ? ' sedikit' : ''}" id="solusiBesar">${angka}</div>
        ${daftarSolusi(nilai, 'solusiDaftar')}${catatan}`,
        terbukti ? 'Sudah dicek, cocok' : ''
      );
    }

    const bebas = spl.free.map((_, n) => `<i>${PARAMETER[n]}</i>`);
    const sebutan = bebas.length > 1
      ? bebas.slice(0, -1).join(', ') + ' dan ' + bebas[bebas.length - 1]
      : bebas[0];
    return kartuBesar(
      'Tak hingga banyak solusi',
      `${daftarSolusi(jajaran(kolom, j => tulisSolusiUmum(spl, j)))}
      <p class="solusi-catatan redup">${sebutan} boleh bilangan real apa saja.</p>${catatan}`
    );
  }

  function daftarSolusi(nilai, id) {
    const isi = nilai.map((x, j) => {
      const panjang = x.replace(/<[^>]+>/g, '').length > 18;
      // <wbr>: pecahan yang terlalu panjang boleh pindah baris sesudah garis miring.
      const bolehPatah = x.replace(/(\d)\/(?=\d)/g, '$1/<wbr>');
      return `<div>
        <dt class="redup">${variabel(j)}</dt>
        <dd${panjang ? ' class="panjang"' : ''}>${bolehPatah}</dd>
      </div>`;
    }).join('');
    return `<dl class="solusi-daftar"${id ? ` id="${id}" hidden` : ''}>${isi}</dl>`;
  }

  function kartuKecil() {
    const { spl, det, inv } = keadaan.hasil;
    const { baris, kolom } = keadaan;
    const penuh = Math.min(baris, kolom);
    const dari = spl.rank < penuh ? `<span class="dari">dari ${penuh}</span>` : '';
    const kartuRank = `<section class="kartu akrilik">
        <h3>Rank</h3>
        <div class="angka">${spl.rank}${dari}</div>
      </section>`;
    if (!det) {
      const kalimat = `Hanya untuk matriks persegi, sedangkan ini ${baris}×${kolom}.`;
      return `<div class="kartu-baris bukan-persegi">
        ${kartuRank}
        <section class="kartu akrilik">
          <h3>Determinan dan invers</h3>
          <p class="kalimat">${kalimat}</p>
        </section>
      </div>`;
    }

    const kartuInversKecil = inv
      ? `<section class="kartu kartu-invers akrilik">
          <h3>Invers</h3>
          <div class="angka ada">Ada</div>
          <div class="gulir">${tabelMatriks(inv)}</div>
        </section>`
      : `<section class="kartu kartu-invers ganjil akrilik">
          <h3>Invers</h3>
          <p class="kalimat">
            <b>Tidak punya${modeAkhir() ? ' invers' : ''}</b>
            Determinannya 0${modeAkhir() ? ', jadi matriks ini tidak bisa dibalik' : ''}.
          </p>
        </section>`;
    return `<div class="kartu-baris${inv ? '' : ' tanpa-invers'}" id="kartuBaris">
        <section class="kartu akrilik">
          <h3>Determinan</h3>
          <div class="angka" id="angkaDet">${tulis(det)}</div>
        </section>
        ${kartuRank}
        ${kartuInversKecil}
      </div>`;
  }

  /* ---------- Kartu hasil tiap tab ---------- */
  const kartuBesar = (judul, isi, kanan = '') => `<section class="solusi akrilik susu">
      <div class="solusi-kepala">
        <h2>${judul}</h2>
        ${kanan ? `<span class="redup">${kanan}</span>` : ''}
      </div>
      ${isi}
      ${tombolUbah()}
    </section>`;

  const kartuKalimat = (judul, kalimat) => `<section class="solusi akrilik susu">
      <h2 class="solusi-judul">${judul}</h2>
      <p class="redup">${kalimat}</p>
      ${tombolUbah()}
    </section>`;

  // Kontrol tidak terlihat saat bilah besar tampil, jadi kartu akhir memberi jalan kembali.
  const tombolUbah = () => modeAkhir()
    ? '<button type="button" class="tombol-ubah" id="ubahAngka">Ubah angka</button>'
    : '';

  function catatanBulat(daftar) {
    if (!keadaan.desimal || !daftar.some(terbulatkan)) return '';
    const kalimat = `Desimal dibulatkan ${DIGIT_DESIMAL} angka di belakang koma.`;
    return `<p class="solusi-catatan redup">${kalimat}</p>`;
  }

  function kartuRref() {
    const { rank, akhir } = keadaan.hasil;
    const { baris, kolom } = keadaan;
    const penuh = Math.min(baris, kolom);
    const besar = kolom <= 4 && baris <= 3 ? ' besar' : '';
    // Di akhir langkah, matriksnya sudah tampil sebagai bilah besar.
    const matriks = modeAkhir() ? '' : `<div class="gulir${besar}">${tabelMatriks(akhir)}</div>`;
    const kalimat = rank
      ? `Ada ${rank} baris yang punya pivot.`
      : 'Tidak ada baris yang punya pivot.';
    return kartuBesar(
      'Eselon baris tereduksi',
      `${matriks}
      <div class="solusi-besar sedikit hasil-rank" id="solusiBesar">
        <div>
          <span class="nama redup">Rank</span>
          <b>${rank}</b>
          ${rank < penuh ? `<span class="nama redup">dari ${penuh}</span>` : ''}
        </div>
      </div>
      <p class="solusi-catatan redup">${kalimat}</p>
      ${matriks ? catatanBulat(akhir.flat()) : ''}`
    );
  }

  function kartuDeterminan() {
    const { det, sign, zeroCol, akhir } = keadaan.hasil;
    let cara;
    if (zeroCol >= 0) {
      cara = `Kolom ${zeroCol + 1} tidak punya pivot, jadi determinannya 0.`;
    } else {
      const faktor = akhir.map((baris, i) =>
        baris[i][0] < 0n ? `(${tulis(baris[i])})` : tulis(baris[i]));
      cara = (faktor.length > 1 ? `Kalikan diagonalnya: ${faktor.join(' × ')}.` : '')
        + (sign < 0n ? ' Pertukaran barisnya ganjil, jadi tandanya dibalik.' : '');
    }
    return kartuBesar(
      'Determinan',
      `<div class="solusi-besar sedikit" id="solusiBesar">
        <div><b>${tulis(det)}</b></div>
      </div>
      <p class="solusi-catatan redup">${cara}</p>
      ${catatanBulat([det])}`
    );
  }

  function kartuInvers() {
    const { inv, A } = keadaan.hasil;
    if (!inv) {
      return kartuKalimat(
        'Tidak punya invers',
        'Determinannya 0, jadi matriks ini tidak bisa dibalik.'
      );
    }
    // Bukti: A dikali inversnya harus menghasilkan matriks identitas.
    const terbukti = A.every((_, j) => {
      const kolomIdentitas = A.map((_, i) => i === j ? ONE : ZERO);
      return cocok(A, kolomIdentitas, inv.map(baris => baris[j]));
    });
    return kartuBesar(
      'Invers',
      `<div class="gulir${keadaan.kolom <= 3 ? ' besar' : ''}">${tabelMatriks(inv)}</div>
      ${catatanBulat(inv.flat())}`,
      terbukti ? 'Sudah dicek, cocok' : ''
    );
  }

  function gambarHasil() {
    const { tab, baris, kolom } = keadaan;
    let html;
    if (!keadaan.hasil.awal) {
      html = kartuKalimat(
        'Harus persegi',
        `Hanya untuk matriks persegi, sedangkan ini ${baris}×${kolom}.`
      );
    } else if (tab === 'rref') {
      html = kartuRref();
    } else if (tab === 'determinan') {
      html = kartuDeterminan();
    } else if (tab === 'invers') {
      html = kartuInvers();
    } else {
      html = kartuSolusi() + (tab === 'semua' || modeAkhir() ? kartuKecil() : '');
    }
    el('hasil').innerHTML = html;
    muatkanHasil();
  }

  // Mengecilkan huruf sampai isinya muat. false kalau di ukuran terkecil pun tidak muat.
  function muatkan(kotak, terkecil) {
    kotak.style.fontSize = '';
    let huruf = parseFloat(getComputedStyle(kotak).fontSize);
    while (kotak.scrollWidth > kotak.clientWidth && huruf > terkecil) {
      huruf = Math.max(terkecil, huruf - 2);
      kotak.style.fontSize = huruf + 'px';
    }
    return kotak.scrollWidth <= kotak.clientWidth;
  }

  function muatkanHasil() {
    const besar = el('solusiBesar');
    if (besar) {
      // Kalau angka besar tidak muat sebaris, pakai daftar ke bawah.
      const daftar = el('solusiDaftar');
      besar.hidden = false;
      const terkecil = daftar ? (layarSempit.matches ? 30 : 42) : 17;
      const muat = muatkan(besar, terkecil);
      if (daftar) {
        besar.hidden = !muat;
        daftar.hidden = muat;
      }
    }
    el('hasil').querySelectorAll('.solusi-judul').forEach(judul => muatkan(judul, 26));

    // Kartu kecil disusun ulang kalau determinan atau inversnya terlalu lebar.
    const kartu = el('kartuBaris');
    const det = el('angkaDet');
    if (!kartu) return;
    kartu.classList.remove('susun', 'det-panjang');
    const detMuat = muatkan(det, layarSempit.matches ? 15 : 30);
    const gulir = kartu.querySelector('.gulir');
    const wadah = gulir?.parentElement;
    const inversMuat = !gulir || wadah.scrollWidth <= wadah.clientWidth;
    if (!detMuat || !inversMuat || (gulir && keadaan.kolom > 3)) {
      kartu.classList.add('susun');
      kartu.classList.toggle('det-panjang', !detMuat);
      muatkan(det, 15);
    }
  }

  /* ---------- Pemutar langkah ---------- */
  const LAMA_PER_LANGKAH = 1200;                        // milidetik
  const IKON_PUTAR = '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>';
  const IKON_JEDA = '<path d="M9 6v12M15 6v12" stroke-width="3"/>';
  let jamPutar = null;

  const daftarLangkah = () => keadaan.hasil.langkah;

  // Langkah 0 bisa diedit. Mulai langkah 1, tab selain Semua memakai bilah besar.
  // Mengembalikan true kalau susunan halamannya berubah.
  function aturMode(n) {
    const langkah = keadaan.tab !== 'semua' && n > 0;
    const akhir = langkah && n === daftarLangkah().length;
    const kelas = document.body.classList;
    const berubah = kelas.contains('mode-langkah') !== langkah
      || kelas.contains('mode-akhir') !== akhir;
    kelas.toggle('tab-langkah', keadaan.tab !== 'semua');
    kelas.toggle('mode-langkah', langkah);
    kelas.toggle('mode-akhir', akhir);
    if (!langkah) nomorGambar++;                        // membatalkan animasi yang masih jalan
    // Selama tersembunyi, lebar kotak input tidak bisa diukur.
    if (!langkah && berubah) aturUkuranBilah();
    return berubah;
  }

  function tulisJudul(n) {
    const semua = daftarLangkah();
    const langkah = semua[n - 1];
    if (langkah) {
      el('langkahOp').innerHTML = tulisOperasi(langkah.op);
      el('langkahKet').textContent = jelaskan(langkah, n);
      return;
    }
    const tujuan = keadaan.tab === 'determinan' ? 'segitiga atas' : 'eselon tereduksi';
    el('langkahOp').textContent = 'Matriks awal';
    el('langkahKet').textContent = semua.length
      ? `${semua.length} langkah sampai ${tujuan}`
      : 'Tidak perlu operasi baris';
  }

  /* Tombol dan penggaris harus diam di tempat yang sama dari langkah 0 sampai akhir.
     Ketiga susunan halaman (langkah 0, tengah, akhir) dicoba dulu tanpa terlihat,
     lalu semuanya disamakan dengan yang paling tinggi. */
  const halaman = document.querySelector('main');
  const aturJarak = (nama, nilai) => halaman.style.setProperty(nama, nilai + 'px');

  function lepasLetak() {
    ['--judul', '--atas', '--tambah-awal', '--tambah-langkah', 'min-height']
      .forEach(nama => halaman.style.removeProperty(nama));
  }

  function samakanLetak() {
    lepasLetak();
    const akhir = daftarLangkah().length;
    if (!akhir) return;
    const pakaiMode = keadaan.tab !== 'semua';

    // Judul dan penjelasan diberi tempat setinggi langkah yang paling panjang.
    if (pakaiMode) aturMode(1);
    const judul = document.querySelector('.pemutar-judul');
    const tinggiJudul = jajaran(akhir + 1, n => {
      tulisJudul(n);
      return judul.getBoundingClientRect().height;
    });
    aturJarak('--judul', Math.ceil(Math.max(...tinggiJudul)));
    tulisJudul(keadaan.langkah);
    if (!pakaiMode) return;

    const cobaSemua = ukur => [...new Set([0, 1, akhir])].map(n => {
      aturMode(n);
      if (n) gambarBilahLangkah(n, false);
      gambarHasil();
      return ukur();
    });
    if (layarSempit.matches) {
      const letakPenggaris = () =>
        el('penggaris').getBoundingClientRect().top - halaman.getBoundingClientRect().top;
      const [awal, ...langkah] = cobaSemua(letakPenggaris);
      const terbawah = Math.max(awal, ...langkah);
      aturJarak('--tambah-awal', terbawah - awal);
      aturJarak('--tambah-langkah', terbawah - langkah[0]);
    } else {
      const tinggiBarisPertama = () => parseFloat(getComputedStyle(halaman).gridTemplateRows);
      aturJarak('--atas', Math.max(...cobaSemua(tinggiBarisPertama)));
    }
    // Tinggi halaman juga disamakan supaya posisi gulir tidak tertarik ke atas.
    aturJarak('min-height', Math.max(...cobaSemua(() => halaman.offsetHeight)));
    aturMode(keadaan.langkah);
    gambarHasil();
  }

  function siapkanPemutar() {
    const { awal, langkah } = keadaan.hasil;
    if (!awal) {
      lepasLetak();
      el('pemutar').hidden = true;
      return;
    }
    const ada = langkah.length > 0;
    el('pemutar').hidden = false;
    el('penggaris').hidden = !ada;
    el('pemutarTombol').hidden = !ada;
    gambarDaftar();
    tetapkanLebarMatriks();
    samakanLetak();
    if (ada) gambarPenggaris();
    tampilkanLangkah(0);
  }

  // Tempat matriks dibuat selebar langkah yang terlebar, supaya ukuran penggaris tidak
  // berubah saat digeser.
  function tetapkanLebarMatriks() {
    const wadah = el('langkahMatriks');
    wadah.hidden = keadaan.tab !== 'semua';
    if (wadah.hidden) return;
    let terlebar = 0;
    wadah.style.width = '';
    semuaMatriks().forEach(M => {
      wadah.innerHTML = tabelMatriks(M, keadaan.hasil.batas);
      terlebar = Math.max(terlebar, wadah.firstElementChild.offsetWidth);
    });
    wadah.style.width = terlebar + 'px';
  }

  function tampilkanLangkah(n) {
    const semua = daftarLangkah();
    n = Math.max(0, Math.min(semua.length, n));
    const maju = n === keadaan.langkah + 1;
    keadaan.langkah = n;
    if (aturMode(n)) {
      gambarHasil();
      gambarPenggaris();
    }
    tulisJudul(n);
    if (keadaan.tab === 'semua') {
      el('langkahMatriks').innerHTML = tabelMatriks(matriksLangkah(n), keadaan.hasil.batas);
    } else if (n) {
      mainkanLangkah(n, maju);
    }
    tandaiDaftar(n);
    el('mundur').disabled = n === 0;
    el('maju').disabled = n === semua.length;
    if (semua.length) geserPenunjuk();
  }

  function tulisTombolPutar(ikon, nama) {
    el('putar').querySelector('svg').innerHTML = ikon;
    el('putar').querySelector('span').textContent = nama;
    el('putar').setAttribute('aria-label', nama);
  }

  function jeda() {
    clearInterval(jamPutar);
    jamPutar = null;
    tulisTombolPutar(IKON_PUTAR, 'Putar');
  }

  function putarAtauJeda() {
    if (jamPutar) {
      jeda();
      return;
    }
    const akhir = daftarLangkah().length;
    // Di langkah terakhir, putar mengulang dari awal.
    if (keadaan.langkah === akhir) keadaan.langkah = 0;
    tampilkanLangkah(keadaan.langkah + 1);
    if (keadaan.langkah === akhir) return;
    tulisTombolPutar(IKON_JEDA, 'Jeda');
    jamPutar = setInterval(() => {
      tampilkanLangkah(keadaan.langkah + 1);
      if (keadaan.langkah === akhir) jeda();
    }, LAMA_PER_LANGKAH);
  }

  // Pindah langkah atas perintah pengguna, jadi putar otomatis dihentikan.
  function pindahLangkah(n) {
    jeda();
    tampilkanLangkah(n);
  }

  /* ---------- Bilah besar: satu langkah reduksi ---------- */
  const tanpaGerak = window.matchMedia('(prefers-reduced-motion:reduce)');
  const tunggu = ms => new Promise(selesai => setTimeout(selesai, ms));
  let nomorGambar = 0;       // naik setiap bilah digambar, untuk membatalkan animasi lama

  // Ukuran bilah: [tinggi, jarak, huruf] untuk 1 sampai 6 baris.
  const UKURAN_LANGKAH = [
    [104, 24, 50], [104, 24, 50], [104, 24, 50], [84, 18, 42], [70, 14, 34], [60, 12, 30]
  ];
  const UKURAN_AKHIR = [
    [92, 20, 44], [92, 20, 44], [92, 20, 44], [80, 16, 40], [68, 14, 34], [60, 12, 30]
  ];
  const UKURAN_SEMPIT = [
    [84, 16, 32], [84, 16, 32], [84, 16, 32], [68, 12, 28], [58, 10, 26], [52, 8, 24]
  ];

  // Isi matriks sesudah langkah ke-n, dan isi matriks dari langkah 0 sampai akhir.
  const matriksLangkah = n => n ? daftarLangkah()[n - 1].M : keadaan.hasil.awal;
  const semuaMatriks = () => [keadaan.hasil.awal, ...daftarLangkah().map(langkah => langkah.M)];

  // Pivot yang sudah ditemukan sampai langkah ke-n.
  function pivotSampai(n) {
    const { langkah, pivots } = keadaan.hasil;
    if (n === langkah.length) return pivots;
    return pivots.filter(pivot => pivot[0] <= langkah[n - 1].pv[0]);
  }

  // tersembunyi = salinan untuk animasi, tidak dibacakan pembaca layar.
  function satuBilah(i, angka, pivot, kelas = '', tersembunyi = false) {
    const { batas } = keadaan.hasil;
    const kotak = angka.map((a, j) => {
      const jenis = batas >= 0 && j >= batas ? ` b${j === batas ? ' batas' : ''}` : '';
      const lingkaran = pivot.some(p => p[0] === i && p[1] === j) ? ' class="pivot"' : '';
      return `<span class="kotak${jenis}"><span${lingkaran}>${tulis(a)}</span></span>`;
    }).join('');
    const peran = tersembunyi ? 'aria-hidden="true"' : `role="group" aria-label="Baris ${i + 1}"`;
    return `<div class="bilah akrilik ${kelas}" ${peran}>
        <span class="bilah-nama">R<sub>${i + 1}</sub></span>
        ${kotak}
      </div>`;
  }

  function namaKolomLangkah(akhir) {
    const { batas, inv } = keadaan.hasil;
    const { tab, kolom } = keadaan;
    if (tab === 'invers') {
      const kanan = akhir && inv ? '<i>A</i><sup>−1</sup>' : '<i>I</i>';
      return `<span style="grid-column:span ${kolom}"><i>A</i></span>
        <span style="grid-column:span ${kolom}">${kanan}</span>`;
    }
    return jajaran(kolom, j => `<span>${namaKolom(j)}</span>`).join('')
      + (batas >= 0 ? '<span><i>b</i></span>' : '');
  }

  // Label operasi: "× 2" atau "+ 3R₁".
  function labelOperasi(langkah) {
    if (langkah.type === 'scale') return '× ' + tulisKoefisien(langkah.k, false);
    const tanda = langkah.k[0] < 0n ? '−' : '+';
    return `${tanda} ${tulisKoefisien(mutlak(langkah.k), true)}R<sub>${langkah.from + 1}</sub>`;
  }

  // Label besar menonjol di kanan atas bilah. Kalau tempatnya kurang, label pindah ke sela bilah.
  const labelDiSela = langkah =>
    keadaan.baris > 3
    || window.innerWidth < 1240
    || labelOperasi(langkah).replace(/<[^>]+>/g, '').length > 5;

  /* Menggambar bilah untuk langkah ke-n.
     terangkat = true  : baris yang dioperasikan sedang diangkat dan diberi label
     terangkat = false : semua bilah sudah turun, dipakai di akhir langkah */
  function gambarBilahLangkah(n, terangkat) {
    const { langkah, spl } = keadaan.hasil;
    const M = matriksLangkah(n);
    const sebelum = matriksLangkah(n - 1);
    const op = langkah[n - 1];
    const akhir = n === langkah.length;
    const pivot = pivotSampai(n);
    let html = `<div class="nama-kolom" aria-hidden="true">
        <span></span>
        ${namaKolomLangkah(akhir)}
      </div>`;
    M.forEach((angka, i) => {
      const tukar = op.type === 'swap';
      const diangkat = terangkat && !tukar && i === op.row;
      const patah = !terangkat && spl?.type === 'none' && i === spl.bad;
      const sumber = terangkat && (i === op.from || (tukar && i === op.row));
      const kelas = (diangkat ? ' angkat' : '')
        + (patah ? ' patah' : '')
        + (sumber ? ' sumber' : '');
      html += `<div class="celah${kelas}">`;
      if (diangkat) {
        html += '<div class="bekas"></div><div class="bayang"></div>'
          + satuBilah(i, sebelum[i], [], 'lama', true)
          + satuBilah(i, angka, pivot, 'susu baru')
          + `<div class="label-op${labelDiSela(op) ? ' sela' : ''}">${labelOperasi(op)}</div>`;
      } else if (patah) {
        // Dua salinan bilah yang dipotong clip-path, satu untuk tiap potongan.
        html += '<div class="bayang kiri"></div><div class="bayang kanan-patah"></div>'
          + satuBilah(i, angka, [], 'susu potongan-kiri')
          + satuBilah(i, angka, [], 'susu potongan-kanan', true);
      } else {
        html += satuBilah(i, angka, pivot);
        if (sumber && op.type === 'add') {
          html += satuBilah(i, sebelum[i], [], 'susu salinan', true);
        }
      }
      html += '</div>';
    });
    el('bilahLangkah').innerHTML = html;
    aturUkuranLangkah();
  }

  function aturUkuranLangkah() {
    const area = el('bilahLangkah');
    const sempit = layarSempit.matches;
    const ukuran = sempit ? UKURAN_SEMPIT : modeAkhir() ? UKURAN_AKHIR : UKURAN_LANGKAH;
    const [tinggi, jarak, huruf] = ukuran[keadaan.baris - 1];

    // Lebar terkecil tiap kolom dihitung dari angka terpanjangnya di semua langkah,
    // dengan huruf 15px (8.8px per angka, ditambah jarak tepi 14px).
    const semua = semuaMatriks();
    const lebarKolom = jajaran(semua[0][0].length, j => {
      const lebarAngka = semua.flatMap(M => M.map(baris => tulis(baris[j]).length * 8.8 + 14));
      return Math.max(38, ...lebarAngka);
    });
    const lebarNama = sempit ? 36 : 56;
    const butuh = lebarNama + lebarKolom.reduce((a, b) => a + b, 0);
    const geser = butuh > area.clientWidth;
    const susunan = lebarKolom.map(lebar => `minmax(${Math.ceil(lebar)}px,1fr)`).join(' ');
    area.classList.toggle('geser', geser);
    area.style.setProperty('--susunan', `${lebarNama}px ${susunan}`);
    area.style.setProperty('--lebar', geser ? Math.ceil(butuh) + 'px' : '100%');
    area.style.setProperty('--tinggi', tinggi + 'px');
    area.style.setProperty('--jarak', jarak + 'px');
    area.style.setProperty('--geser', area.scrollLeft + 'px');

    // Huruf dikecilkan supaya muat di kotaknya. Angka pivot juga harus muat di lingkarannya.
    const bilahPertama = area.querySelector('.bilah');
    const lebarKotak = [...bilahPertama.querySelectorAll('.kotak')].map(kotak => kotak.clientWidth);
    area.querySelectorAll('.bilah').forEach(bilah => {
      bilah.querySelectorAll('.kotak > span').forEach((angka, j) => {
        const pivot = angka.classList.contains('pivot');
        const lebarHuruf = angka.textContent.length * .58 + (pivot ? .5 : 0);
        const muatLebar = (lebarKotak[j] - 10) / lebarHuruf;
        const muatTinggi = pivot ? (tinggi - 8) / 1.55 : huruf;
        angka.style.fontSize = Math.max(15, Math.min(huruf, muatLebar, muatTinggi)) + 'px';
      });
    });

    // Titik patah ada di antara angka terakhir A dan kolom b.
    const kotakB = area.querySelector('.patah .batas');
    if (kotakB) {
      area.style.setProperty('--patah', kotakB.offsetLeft - kotakB.offsetWidth * .28 + 'px');
    }
  }

  const gerak = (elemen, bingkai, mulai, lama) => elemen?.animate(bingkai, {
    delay: mulai,
    duration: lama,
    easing: 'cubic-bezier(.3,.7,.2,1)',
    fill: 'both'
  });

  // Bingkai animasi yang dipakai berulang.
  const MUNCUL = [{ opacity: 0 }, { opacity: 1 }];
  const HILANG = [{ opacity: 1 }, { opacity: 0 }];

  async function animasikanLangkah(op) {
    const celah = el('bilahLangkah').querySelectorAll('.celah');
    const jarak = celah.length > 1 ? celah[1].offsetTop - celah[0].offsetTop : 0;
    const beda = (op.from - op.row) * jarak;
    if (op.type === 'swap') {
      // Dua bilah bertukar tempat: yang naik lewat di atas, yang turun lewat di bawah.
      celah[op.row].style.zIndex = 3;
      gerak(celah[op.row], [
        { transform: `translate(0,${beda}px)` },
        { transform: `translate(22px,${beda / 2}px) rotate(-1deg)` },
        { transform: 'none' }
      ], 0, 600);
      gerak(celah[op.from], [
        { transform: `translate(0,${-beda}px)` },
        { transform: `translate(-10px,${-beda / 2}px)` },
        { transform: 'none' }
      ], 0, 600);
      await tunggu(620);
      return;
    }

    const cari = kelas => celah[op.row].querySelector(kelas);
    const pose = getComputedStyle(cari('.baru')).transform;
    const angkat = [{ transform: 'none' }, { transform: pose }];
    const ganti = op.type === 'add' ? 360 : 180;        // saat angkanya berganti
    gerak(cari('.lama'), angkat, 0, 380);
    gerak(cari('.baru'), angkat, 0, 380);
    gerak(cari('.baru'), MUNCUL, ganti, 220);
    gerak(cari('.lama'), HILANG, ganti + 60, 200);
    gerak(cari('.bayang'), MUNCUL, 0, 380);
    gerak(cari('.label-op'), MUNCUL, ganti, 200);
    if (op.type === 'add') {
      // Salinan baris sumber meluncur ke baris yang diubah.
      const salinan = celah[op.from].querySelector('.salinan');
      gerak(salinan, [
        { transform: 'none' },
        { transform: `translate(16px,${-beda}px)` }
      ], 60, 380);
      gerak(salinan, [{ opacity: .9 }, { opacity: 0 }], 380, 200);
    }
    await tunggu(ganti + 260);
  }

  // Menampilkan bilah langkah ke-n. Animasi hanya saat maju satu langkah.
  async function mainkanLangkah(n, maju) {
    const nomor = ++nomorGambar;
    const batal = () => nomor !== nomorGambar;
    const { langkah, spl } = keadaan.hasil;
    const akhir = n === langkah.length;
    if (!maju || tanpaGerak.matches) {
      gambarBilahLangkah(n, !akhir);
      return;
    }
    gambarBilahLangkah(n, true);
    await animasikanLangkah(langkah[n - 1]);
    if (batal() || !akhir) return;

    // Akhir langkah: bilah diturunkan, lalu bilah yang mustahil patah.
    await tunggu(250);
    if (batal()) return;
    const area = el('bilahLangkah');
    const baru = area.querySelector('.baru');
    if (baru) {
      const pose = getComputedStyle(baru).transform;
      gerak(baru, [{ transform: pose }, { transform: 'none' }], 0, 350);
      gerak(area.querySelector('.label-op'), HILANG, 0, 150);
      gerak(area.querySelector('.angkat .bayang'), HILANG, 0, 350);
      await tunggu(350);
      if (batal()) return;
    }
    gambarBilahLangkah(n, false);
    const kanan = area.querySelector('.potongan-kanan');
    if (spl?.type === 'none' && kanan) {
      const pose = getComputedStyle(kanan).transform;
      gerak(kanan, [{ transform: 'none' }, { transform: pose }], 0, 450);
      gerak(area.querySelector('.kanan-patah'), MUNCUL, 0, 450);
    }
  }

  /* ---------- Daftar langkah ---------- */
  function gambarDaftar() {
    el('daftarIsi').innerHTML = daftarLangkah().map((langkah, i) => `<li>
        <button type="button" data-n="${i + 1}">
          <span>${i + 1}</span>
          <em>${tulisOperasi(langkah.op)}</em>
        </button>
      </li>`).join('');
  }

  function tandaiDaftar(n) {
    const wadah = el('daftarIsi');
    wadah.querySelector('[aria-current]')?.removeAttribute('aria-current');
    const aktif = wadah.querySelector(`[data-n="${n}"]`);
    if (!aktif) return;
    aktif.setAttribute('aria-current', 'step');
    // Langkah yang aktif digulir ke tengah daftar.
    wadah.scrollTop = aktif.offsetTop - (wadah.clientHeight - aktif.offsetHeight) / 2;
  }

  /* ---------- Penggaris: angka penggaris = nomor langkah ---------- */
  const penggaris = { tepi: 40, jarak: 0 };             // dalam px, jarak = antara dua langkah
  const posisiLangkah = n => penggaris.tepi + n * penggaris.jarak;

  function gambarPenggaris() {
    const wadah = el('penggaris');
    const lebar = wadah.clientWidth;
    const akhir = daftarLangkah().length;
    if (!lebar || !akhir) return;
    penggaris.tepi = lebar < 500 ? 24 : 40;
    penggaris.jarak = (lebar - 2 * penggaris.tepi) / akhir;

    // Garis kecil dikurangi kalau jaraknya terlalu rapat.
    const bagian = penggaris.jarak >= 30 ? 10 : penggaris.jarak >= 14 ? 2 : 1;
    // Angka ditulis tiap 5 kalau langkahnya banyak.
    const tiap = akhir > 15 || penggaris.jarak < 24 ? 5 : 1;
    let garis = '';
    for (let n = 0; n <= akhir * bagian; n++) {
      const x = posisiLangkah(n / bagian).toFixed(1);
      const utuh = n % bagian === 0;
      const panjang = utuh
        ? (n / bagian % tiap === 0 ? 30 : 22)
        : (n * 2 % bagian === 0 ? 18 : 10);
      garis += `<path d="M${x} 0V${panjang}" stroke="#f4f8f1"
        stroke-opacity="${utuh ? .95 : .55}" stroke-width="${utuh ? 1.6 : 1}"/>`;
    }
    let angka = '';
    const y = wadah.clientHeight - 20;
    for (let n = 0; n <= akhir; n++) {
      const sisa = n % tiap;
      // Angka terakhir selalu ditulis, kecuali terlalu dekat dengan angka sebelumnya.
      if (sisa === 0 || (n === akhir && sisa * penggaris.jarak > 26)) {
        angka += `<text x="${posisiLangkah(n).toFixed(1)}" y="${y}" data-n="${n}">${n}</text>`;
      }
    }
    wadah.querySelector('svg').innerHTML = garis + angka;
    el('penunjuk').setAttribute('aria-valuemax', akhir);
    wadah.querySelector('.terisi').style.left = penggaris.tepi + 'px';
  }

  // Dipakai saat lebar layar atau bentuk angka berubah.
  function sesuaikanPemutar() {
    if (!keadaan.hasil.awal) return;
    tetapkanLebarMatriks();
    samakanLetak();
    gambarPenggaris();
    tampilkanLangkah(keadaan.langkah);
  }

  function geserPenunjuk() {
    const n = keadaan.langkah;
    const x = posisiLangkah(n);
    const wadah = el('penggaris');
    const penunjuk = el('penunjuk');
    penunjuk.textContent = n;
    penunjuk.style.transform = `translateX(${x}px)`;
    penunjuk.setAttribute('aria-valuenow', n);
    penunjuk.setAttribute('aria-valuetext', `Langkah ${n}. ${el('langkahKet').textContent}`);
    wadah.querySelector('.terisi').style.transform = `scaleX(${n * penggaris.jarak})`;
    wadah.querySelectorAll('text').forEach(angka => {
      const milik = Number(angka.dataset.n);
      angka.classList.toggle('nanti', milik > n);
      angka.classList.toggle('tertutup', Math.abs(posisiLangkah(milik) - x) < 30);
    });
  }

  function langkahTerdekat(kejadian) {
    const x = kejadian.clientX - el('penggaris').getBoundingClientRect().left;
    return Math.round((x - penggaris.tepi) / penggaris.jarak);
  }

  /* ---------- Mengubah matriks ---------- */
  function ubahUkuran(baris, kolom) {
    keadaan.baris = baris;
    keadaan.kolom = kolom;
    gambarBilah();
    sembunyikanHasil();
  }

  function kosongkan() {
    keadaan.A.forEach(baris => baris.fill(''));
    keadaan.b.fill('');
    gambarBilah();
    sembunyikanHasil();
    kotakInput(0, 0).focus();
  }

  const rapikanMinus = teks => String(teks).replace(/-/g, '−');

  // b = null berarti kolom b yang lama dibiarkan.
  function isiMatriks(A, b) {
    keadaan.A.forEach((baris, i) => {
      baris.forEach((_, j) => {
        baris[j] = rapikanMinus(A[i]?.[j] ?? '');
      });
    });
    if (b) keadaan.b = keadaan.b.map((_, i) => rapikanMinus(b[i] ?? ''));
    keadaan.baris = A.length;
    keadaan.kolom = A[0].length;
  }

  function pakaiContoh(contoh) {
    aturMode(0);
    isiMatriks(contoh.A, contoh.b);
    gambarBilah();
    hitung();
  }

  function uraiBaris(baris) {
    // Dari Excel: pemisahnya tab, dan sel kosong tetap dihitung.
    if (baris.includes('\t')) return baris.split('\t').map(teks => teks.trim());
    if (baris.includes(';')) return baris.split(';').map(teks => teks.trim());
    const kata = baris.trim().split(/\s+/).map(teks => teks.replace(/,$/, ''));
    // "1,2,3" tanpa spasi pasti koma pemisah, sedangkan "1,5" adalah desimal.
    return kata.length === 1 && kata[0].split(',').length > 2 ? kata[0].split(',') : kata;
  }

  // Teks dari Excel, tabel, atau "[2 1; 3 4]" menjadi daftar baris berisi teks angka.
  function uraiTempelan(teks) {
    teks = teks.replace(/[[\]()|]/g, ' ').replace(/ *\/ */g, '/').replace(/\r/g, '');
    // Titik koma memisahkan baris hanya kalau tidak ada baris baru.
    const pemisah = teks.trim().includes('\n') ? '\n' : /[;\n]/;
    return teks.split(pemisah).filter(baris => baris.trim() !== '').map(uraiBaris);
  }

  function tempel(kejadian) {
    const input = kejadian.target.closest('input');
    const data = uraiTempelan(kejadian.clipboardData.getData('text'));
    const lebar = Math.max(0, ...data.map(baris => baris.length));
    // Satu angka: biarkan cara tempel biasa.
    if (!input || (data.length <= 1 && lebar <= 1)) return;
    kejadian.preventDefault();
    const barisAwal = Number(input.dataset.baris);
    const kolomAwal = Number(input.dataset.kolom);
    if (barisAwal === 0 && kolomAwal === 0) {
      // Ditempel di pojok kiri atas: seluruh matriks diganti.
      // Kolom terakhir dianggap b kalau bentuknya [A | b].
      const denganB = adaB() && lebar > 1
        && (lebar === keadaan.kolom + 1 || lebar === data.length + 1);
      const kolom = denganB ? lebar - 1 : lebar;
      if (data.length > MAKS || kolom > MAKS) {
        sembunyikanHasil();
        tampilkanPesan(
          'Matriksnya terlalu besar',
          `Yang ditempel ${data.length}×${lebar}. Paling banyak ${MAKS} baris dan ${MAKS} kolom.`
        );
        return;
      }
      isiMatriks(
        data.map(baris => jajaran(kolom, j => baris[j] ?? '')),
        denganB ? data.map(baris => baris[kolom] ?? '') : null
      );
    } else {
      data.forEach((baris, i) => {
        baris.forEach((teks, j) => {
          if (barisAwal + i < keadaan.baris && kolomAwal + j < kolomInput()) {
            simpanTeks(barisAwal + i, kolomAwal + j, rapikanMinus(teks));
          }
        });
      });
    }
    gambarBilah();
    sembunyikanHasil();
    kotakInput(barisAwal, kolomAwal).focus();
  }

  function pindahTab(tab) {
    const sudahDihitung = keadaan.hasil !== null;
    jeda();
    keadaan.hasil = null;
    keadaan.langkah = 0;
    keadaan.tab = tab;
    aturMode(0);
    document.querySelectorAll('.tab button').forEach(tombol => {
      if (tombol.dataset.tab === tab) tombol.setAttribute('aria-current', 'page');
      else tombol.removeAttribute('aria-current');
    });
    gambarBilah();
    window.scrollTo(0, 0);
    if (sudahDihitung) hitung();
    else sembunyikanHasil();
  }

  function gantiFormat(desimal) {
    keadaan.desimal = desimal;
    el('formatPecahan').setAttribute('aria-pressed', String(!desimal));
    el('formatDesimal').setAttribute('aria-pressed', String(desimal));
    if (!keadaan.hasil) return;
    gambarHasil();
    sesuaikanPemutar();
  }

  /* ---------- Tombol dan keyboard: matriks ---------- */
  document.querySelectorAll('.tab button').forEach(tombol => {
    tombol.addEventListener('click', () => pindahTab(tombol.dataset.tab));
  });

  el('bilahArea').addEventListener('input', e => {
    const input = e.target;
    const letak = input.selectionStart;
    input.value = rapikanMinus(input.value);
    // Mengganti value memindahkan kursor ke ujung, jadi letaknya dikembalikan.
    input.setSelectionRange(letak, letak);
    simpanTeks(Number(input.dataset.baris), Number(input.dataset.kolom), input.value);
    tandaiSalah(input, false);
    muatkanInput(input);
    sembunyikanHasil();
  });

  el('bilahArea').addEventListener('keydown', e => {
    const input = e.target;
    if (e.key === 'Enter') {
      e.preventDefault();
      hitung();
      return;
    }
    const arah = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!arah) return;
    e.preventDefault();
    kotakInput(Number(input.dataset.baris) + arah, input.dataset.kolom)?.focus();
  });

  el('bilahArea').addEventListener('focusin', e => {
    if (e.target.matches('input')) e.target.select();
  });
  el('bilahArea').addEventListener('paste', tempel);

  el('hitung').addEventListener('click', hitung);
  el('kosongkan').addEventListener('click', kosongkan);
  el('barisKurang').addEventListener('click', () => ubahUkuran(keadaan.baris - 1, keadaan.kolom));
  el('barisTambah').addEventListener('click', () => ubahUkuran(keadaan.baris + 1, keadaan.kolom));
  el('kolomKurang').addEventListener('click', () => ubahUkuran(keadaan.baris, keadaan.kolom - 1));
  el('kolomTambah').addEventListener('click', () => ubahUkuran(keadaan.baris, keadaan.kolom + 1));
  el('formatPecahan').addEventListener('click', () => gantiFormat(false));
  el('formatDesimal').addEventListener('click', () => gantiFormat(true));

  /* ---------- Menu contoh soal ---------- */
  function bukaContoh(buka) {
    el('contohDaftar').hidden = !buka;
    el('contohTombol').setAttribute('aria-expanded', String(buka));
  }

  CONTOH.forEach(contoh => {
    const tombol = document.createElement('button');
    tombol.type = 'button';
    tombol.textContent = contoh.nama;
    tombol.addEventListener('click', () => {
      bukaContoh(false);
      el('contohTombol').focus();
      pakaiContoh(contoh);
    });
    el('contohDaftar').append(tombol);
  });

  el('contohTombol').addEventListener('click', () => bukaContoh(el('contohDaftar').hidden));
  document.addEventListener('click', e => {
    if (!e.target.closest('.contoh')) bukaContoh(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !el('contohDaftar').hidden) {
      bukaContoh(false);
      el('contohTombol').focus();
    }
  });

  /* ---------- Tombol dan keyboard: langkah ---------- */
  el('mundur').addEventListener('click', () => pindahLangkah(keadaan.langkah - 1));
  el('maju').addEventListener('click', () => pindahLangkah(keadaan.langkah + 1));
  el('putar').addEventListener('click', putarAtauJeda);

  el('daftarIsi').addEventListener('click', e => {
    const tombol = e.target.closest('button');
    if (tombol) pindahLangkah(Number(tombol.dataset.n));
  });

  // Label operasi ikut bergeser supaya tetap terlihat di matriks yang lebar.
  el('bilahLangkah').addEventListener('scroll', e => {
    e.currentTarget.style.setProperty('--geser', e.currentTarget.scrollLeft + 'px');
  });

  el('hasil').addEventListener('click', e => {
    if (!e.target.closest('#ubahAngka')) return;
    pindahLangkah(0);
    kotakInput(0, 0).focus();
  });

  el('penggaris').addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    e.preventDefault();
    el('penggaris').setPointerCapture(e.pointerId);
    el('penggaris').classList.add('diseret');
    pindahLangkah(langkahTerdekat(e));
    el('penunjuk').focus({ preventScroll: true });
  });

  el('penggaris').addEventListener('pointermove', e => {
    if (!el('penggaris').classList.contains('diseret')) return;
    const n = langkahTerdekat(e);
    if (n !== keadaan.langkah) tampilkanLangkah(n);
  });

  ['pointerup', 'pointercancel'].forEach(jenis => {
    el('penggaris').addEventListener(jenis, () => el('penggaris').classList.remove('diseret'));
  });

  el('penggaris').addEventListener('keydown', e => {
    const tujuan = {
      ArrowLeft: keadaan.langkah - 1,
      ArrowDown: keadaan.langkah - 1,
      ArrowRight: keadaan.langkah + 1,
      ArrowUp: keadaan.langkah + 1,
      Home: 0,
      End: daftarLangkah().length
    }[e.key];
    if (tujuan === undefined) return;
    e.preventDefault();
    pindahLangkah(tujuan);
  });

  /* ---------- Ukuran layar ---------- */
  // Ukuran huruf dan penggaris bergantung pada lebar layar dan font yang sudah termuat.
  function sesuaikanLayar() {
    aturUkuranBilah();
    if (!keadaan.hasil) return;
    muatkanHasil();
    sesuaikanPemutar();
  }

  let lebarTerakhir = window.innerWidth;
  window.addEventListener('resize', () => {
    if (window.innerWidth === lebarTerakhir) return;    // di HP, bilah alamat hanya mengubah tinggi
    lebarTerakhir = window.innerWidth;
    sesuaikanLayar();
  });
  document.fonts?.ready.then(sesuaikanLayar);

  pakaiContoh(CONTOH[0]);
})();
