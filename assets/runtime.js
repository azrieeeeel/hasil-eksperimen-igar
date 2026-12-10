/*
 * Runtime kecil pengganti mesin dashboard Claude, agar halaman berjalan sebagai situs statis biasa.
 * Menyediakan objek `dash` yang dipakai data.js, grafik.js, dan kontrol.js:
 *   dash.loader / dash.calc / dash.draw / dash.onData / dash.data / dash.params / dash.setParams / dash.setLink / dash.colors
 * Data dibaca dari window.HX_SUMBER (data/bundel.js), yang isinya sama persis dengan berkas CSV/JSON di folder data/.
 * Karena tidak memakai fetch(), halaman juga berjalan bila index.html dibuka langsung dari disk tanpa internet.
 */
(function () {
  'use strict';
  const SUMBER = window.HX_SUMBER || {};
  const PARAM_AWAL = {metrik: 'macro_f1', cm: 'LinearSVC|bobot'};
  let PARAMS = {...PARAM_AWAL};
  const loaders = {}, calcs = {}, draws = {}, onDatas = [], cache = {};

  const csvKeBaris = (teks) => {
    const parsed = d3.csvParse(teks);
    const kolom = parsed.columns;
    const rows = parsed.map((r) => {
      const o = {};
      for (const k of kolom) o[k] = r[k] === '' ? null : r[k];
      return o;
    });
    rows.columns = kolom;
    return rows;
  };

  const dash = {
    colors: ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)'],
    loader(id, o) { loaders[id] = o; },
    calc(id, o) { calcs[id] = o; },
    draw(name, f) { draws[name] = f; },
    onData(f) { onDatas.push(f); },
    params() { return {...PARAMS}; },
    setParams(o) {
      PARAMS = {...PARAMS, ...o};
      for (const k of Object.keys(calcs)) delete cache[k];
      jadwalkan();
    },
    resetParams() { PARAMS = {...PARAM_AWAL}; jadwalkan(); },
    setLink(id) { try { history.replaceState(null, '', '#' + id); } catch (e) { /* abaikan */ } },
    refresh() { jadwalkan(); },
    data(id) {
      if (cache[id]) return cache[id];
      let hasil;
      try {
        if (SUMBER[id]) {
          const s = SUMBER[id];
          let rows;
          if (s.jenis === 'csv') {
            rows = csvKeBaris(s.teks);
          } else {
            const answer = JSON.parse(s.teks);
            if (loaders[id]) {
              const out = loaders[id].fn({answer, items: [answer], args: {}, read: {}});
              rows = out.rows || out.data;
              rows.columns = out.columns;
            } else {
              rows = answer;
            }
          }
          hasil = {status: 'ok', data: rows, columns: rows.columns};
        } else if (calcs[id]) {
          const masukan = calcs[id].inputs.map((i) => dash.data(i));
          const gagal = masukan.find((d) => d.status !== 'ok');
          hasil = gagal ? {status: gagal.status, data: []} : {status: 'ok', data: calcs[id].fn(...masukan.map((d) => d.data))};
        } else {
          hasil = {status: 'missing', data: []};
        }
      } catch (e) {
        console.error('Gagal menyiapkan data "' + id + '":', e);
        hasil = {status: 'error', data: [], error: e};
      }
      cache[id] = hasil;
      return hasil;
    },
  };
  window.dash = dash;

  /* ---------- Asal-usul angka: berkas sumber untuk setiap tanda ---------- */
  const berkasDari = (id, sudah = new Set()) => {
    if (sudah.has(id)) return [];
    sudah.add(id);
    if (SUMBER[id]) return [SUMBER[id].berkas];
    if (calcs[id]) return [...new Set(calcs[id].inputs.flatMap((i) => berkasDari(i, sudah)))];
    return [];
  };
  const namaPendek = (b) => b.split('/').pop();
  const idSumber = (el) => (el.dataset.source || '').split(/\s+/).filter(Boolean);

  function tandaiSumber() {
    document.querySelectorAll('[data-draw="nilai"][data-source]').forEach((el) => {
      if (el.title) return;
      const ids = idSumber(el);
      const berkas = [...new Set(ids.flatMap((i) => berkasDari(i)))].map(namaPendek);
      const hitung = ids.filter((i) => calcs[i] && calcs[i].title).map((i) => calcs[i].title);
      if (!berkas.length) return;
      el.title = (hitung.length ? 'Dihitung: ' + hitung.join('; ') + '\n' : '') + 'Sumber: ' + berkas.join(', ');
    });
    const wadah = [
      ...document.querySelectorAll('[data-draw^="g-"][data-source]'),
      ...document.querySelectorAll('table[data-source]'),
    ];
    for (const el of wadah) {
      const jangkar = el.tagName === 'TABLE' ? (el.closest('.hx-tablewrap') || el) : el;
      if (jangkar.nextElementSibling && jangkar.nextElementSibling.classList.contains('hx-src')) continue;
      const berkas = [...new Set(idSumber(el).flatMap((i) => berkasDari(i)))];
      if (!berkas.length) continue;
      const p = document.createElement('p');
      p.className = 'hx-src';
      p.append('Sumber data: ');
      berkas.forEach((b, i) => {
        if (i) p.append(' · ');
        const a = document.createElement('a');
        a.href = 'data/' + b;
        a.textContent = namaPendek(b);
        p.append(a);
      });
      jangkar.insertAdjacentElement('afterend', p);
    }
  }

  /* ---------- Menggambar ---------- */
  function jalankan() {
    for (const f of onDatas) {
      try { f(); } catch (e) { console.error('onData:', e); }
    }
    for (const [nama, f] of Object.entries(draws)) {
      document.querySelectorAll('[data-draw="' + nama + '"]').forEach((el) => {
        try { f(el); } catch (e) { console.error('Gagal menggambar "' + nama + '":', e); }
      });
    }
  }
  let antre = 0;
  function jadwalkan() {
    if (antre) return;
    antre = requestAnimationFrame(() => { antre = 0; jalankan(); });
  }

  let lebarTerakhir = window.innerWidth;
  let tundaUkuran = 0;
  window.addEventListener('resize', () => {
    if (window.innerWidth === lebarTerakhir) return;
    lebarTerakhir = window.innerWidth;
    clearTimeout(tundaUkuran);
    tundaUkuran = setTimeout(jalankan, 150);
  });

  document.addEventListener('DOMContentLoaded', () => {
    jalankan();
    tandaiSumber();
    document.documentElement.dataset.siap = '1';
  });
})();
