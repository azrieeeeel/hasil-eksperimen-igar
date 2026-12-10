/* Bantuan bersama: format angka Indonesia, pencarian baris, kerangka grafik, tooltip. */
const HX = (window.HX = {});
HX.L = d3.formatLocale({decimal: ',', thousands: '.', grouping: [3], currency: ['Rp', ''], minus: '−'});
HX.fmt = {
  f4: HX.L.format('.4f'), f3: HX.L.format('.3f'), f2: HX.L.format('.2f'), f1: HX.L.format('.1f'),
  s4: HX.L.format('+.4f'), int: HX.L.format(',d'), p5: HX.L.format('.5f'), p4: HX.L.format('.4f'),
  pct2: (v) => HX.L.format('.2f')(v) + '%', pct1: (v) => HX.L.format('.1f')(v) + '%',
  teks: (v) => String(v),
};
HX.ALG = {LinearSVC: 'SVM', MultinomialNB: 'MNB'};
HX.STR = {tanpa: 'Tanpa penanganan', ros: 'Random oversampling', bobot: 'Pembobotan kelas', smote: 'SMOTE'};
HX.STR_PENDEK = {tanpa: 'Tanpa', ros: 'ROS', bobot: 'Bobot', smote: 'SMOTE'};
HX.KELAS = {Negative: 'Negatif', Neutral: 'Netral', Positive: 'Positif'};
HX.URUT_ALG = ['LinearSVC', 'MultinomialNB'];
HX.URUT_STR = ['tanpa', 'ros', 'bobot', 'smote'];

HX.pasangan = (teks) => (teks || '').split('&').filter(Boolean).map((p) => {
  const i = p.indexOf('=');
  return [decodeURIComponent(p.slice(0, i)), decodeURIComponent(p.slice(i + 1))];
});
HX.cari = (el, rows) => {
  if (!Array.isArray(rows)) return null;
  if (el.dataset.row != null) return rows[+el.dataset.row] || null;
  const w = HX.pasangan(el.dataset.where);
  if (!w.length) return rows[0] || null;
  return rows.find((r) => w.every(([k, v]) => String(r[k]) === v)) || null;
};
HX.status = (ids) => {
  let s = 'ok';
  for (const id of ids) {
    const st = dash.data(id).status;
    if (st === 'loading') return 'loading';
    if (st !== 'ok') s = st;
  }
  return s;
};
HX.siap = (el, ids) => {
  const st = HX.status(ids);
  if (st === 'ok') { el.classList.remove('dash-skeleton'); return true; }
  if (st === 'loading') { el.replaceChildren('—'); return false; }
  el.classList.remove('dash-skeleton');
  if (st === 'error' || st === 'missing') {
    const p = document.createElement('p');
    p.className = 'hx-fail';
    p.textContent = 'Data untuk bagian ini gagal dimuat.';
    el.replaceChildren(p);
  } else {
    el.replaceChildren('—');
  }
  return false;
};
HX.kanvas = (el, tinggi) => {
  const w = Math.max(260, Math.floor(el.clientWidth || 600));
  const wrap = document.createElement('div');
  wrap.style.position = 'relative';
  const legend = document.createElement('div');
  legend.className = 'hx-legend';
  const svg = d3.create('svg').attr('width', w).attr('height', tinggi).attr('viewBox', `0 0 ${w} ${tinggi}`)
    .attr('role', 'img').attr('aria-label', el.dataset.label || '');
  const tip = document.createElement('div');
  tip.className = 'hx-tip';
  tip.hidden = true;
  wrap.append(legend, svg.node(), tip);
  el.replaceChildren(wrap);
  return {w, h: tinggi, svg, legend, tip, wrap};
};
HX.legenda = (k, items) => {
  k.legend.replaceChildren(...items.map((it) => {
    const s = document.createElement('span');
    const i = document.createElement('i');
    if (it.jenis === 'garis') i.className = 'hx-line';
    else if (it.jenis === 'garis2') i.className = 'hx-line hx-line2';
    else {
      if (it.jenis === 'titik') i.className = 'hx-dot';
      i.style.background = it.color;
    }
    s.append(i, document.createTextNode(it.label));
    return s;
  }));
};
HX.ukurTeks = (svg, teks, kelas = 'hx-axis-label') => {
  const g = svg.append('g').attr('opacity', 0);
  let m = 0;
  for (const t of teks) {
    const n = g.append('text').attr('class', kelas).text(t).node();
    m = Math.max(m, n.getComputedTextLength() || String(t).length * 7);
  }
  g.remove();
  return Math.ceil(m);
};
HX.tip = (k, ev, baris) => {
  const t = k.tip;
  t.replaceChildren(...baris.map(([a, b], i) => {
    const div = document.createElement('div');
    if (i === 0) {
      const bb = document.createElement('b');
      bb.textContent = a;
      div.append(bb);
    } else {
      const s = document.createElement('span');
      s.textContent = a + ': ';
      div.append(s, document.createTextNode(b));
    }
    return div;
  }));
  t.hidden = false;
  const [px, py] = d3.pointer(ev, k.wrap);
  const tw = t.offsetWidth, th = t.offsetHeight, W = k.wrap.clientWidth;
  let left = px + 14;
  if (left + tw > W) left = Math.max(0, px - tw - 14);
  let top = py - th - 10;
  if (top < 0) top = py + 16;
  t.style.left = left + 'px';
  t.style.top = top + 'px';
};
HX.tipHide = (k) => { k.tip.hidden = true; };
HX.pasangTip = (sel, k, isi) => sel
  .on('pointermove', (ev, d) => HX.tip(k, ev, isi(d)))
  .on('pointerdown', (ev, d) => HX.tip(k, ev, isi(d)))
  .on('pointerleave', () => HX.tipHide(k));
HX.sumbuY = (k, y, kiri, kanan, fmt, n = 5) => {
  k.svg.append('g').attr('class', 'hx-grid').attr('transform', `translate(${kiri},0)`)
    .call(d3.axisLeft(y).ticks(n).tickSize(-(kanan - kiri)).tickFormat(''));
  k.svg.append('g').attr('transform', `translate(${kiri},0)`)
    .call(d3.axisLeft(y).ticks(n).tickFormat(fmt))
    .call((g) => g.select('.domain').remove());
};

/* ---------- Nilai tunggal di dalam teks ---------- */
dash.draw('nilai', (el) => {
  const d = dash.data(el.dataset.source);
  if (d.status !== 'ok') {
    el.textContent = '—';
    if (d.status !== 'loading') el.classList.remove('dash-skeleton');
    return;
  }
  el.classList.remove('dash-skeleton');
  const field = el.dataset.field;
  let v;
  if (!field) v = d.data;
  else {
    const r = HX.cari(el, d.data);
    v = r ? r[field] : undefined;
  }
  const fmt = el.dataset.fmt || 'teks';
  if (v === undefined || v === null || v === '') { el.textContent = '—'; return; }
  el.textContent = fmt === 'teks' ? String(v) : HX.fmt[fmt](+v);
});

/* ---------- Tabel ---------- */
HX.isiSel = (td, v, fmt) => {
  if (v === undefined || v === null || v === '') { td.textContent = '—'; return; }
  const pil = (teks, jenis) => {
    const s = document.createElement('span');
    s.className = 'hx-pill hx-pill-' + jenis;
    s.textContent = teks;
    td.replaceChildren(s);
  };
  if (fmt === 'status') return pil(String(v), v === 'LULUS' ? 'ok' : v === 'PERINGATAN' ? 'warn' : 'bad');
  if (fmt === 'keputusan') return pil(String(v), v === 'Signifikan' ? 'ok' : 'muted');
  if (fmt === 'ya') return String(v) === 'True' ? pil('Ya', 'ok') : pil('Tidak', 'muted');
  if (fmt === 'strategi') { td.textContent = HX.STR[v] || String(v); return; }
  if (fmt === 'teks' || !HX.fmt[fmt]) { td.textContent = String(v); return; }
  td.textContent = HX.fmt[fmt](+v);
};
dash.draw('tabel', (tbody) => {
  const table = tbody.closest('table');
  if (!table) return;
  const kol = [...table.querySelectorAll('thead th')].map((th) => ({
    field: th.dataset.field, fmt: th.dataset.fmt || 'teks', num: th.classList.contains('hx-num'),
  }));
  const d = dash.data(table.dataset.source);
  if (d.status !== 'ok') {
    tbody.replaceChildren();
    if (d.status !== 'loading') {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = kol.length;
      td.className = 'hx-fail';
      td.textContent = 'Data tabel ini gagal dimuat.';
      tr.append(td);
      tbody.append(tr);
    }
    return;
  }
  const kunci = (table.dataset.rowKey || '').split(',').filter(Boolean);
  const saring = HX.pasangan(table.dataset.saring);
  const rows = (Array.isArray(d.data) ? d.data : []).filter((r) => saring.every(([k, v]) => String(r[k]) === v));
  tbody.replaceChildren(...rows.map((r) => {
    const tr = document.createElement('tr');
    tr.dataset.key = kunci.map((k) => encodeURIComponent(String(r[k]))).join(',');
    for (const c of kol) {
      const td = document.createElement('td');
      if (c.num) td.className = 'hx-num';
      HX.isiSel(td, r[c.field], c.fmt);
      tr.append(td);
    }
    return tr;
  }));
});

/* ---------- Komposisi kelas per aplikasi ---------- */
dash.draw('g-distribusi', (el) => {
  if (!HX.siap(el, ['distribusi'])) return;
  const rows = dash.data('distribusi').data
    .map((r) => ({aplikasi: r.aplikasi, Negative: +r.Negative, Neutral: +r.Neutral, Positive: +r.Positive, Total: +r.Total}))
    .sort((a, b) => b.Total - a.Total);
  const kelas = ['Negative', 'Neutral', 'Positive'];
  const warna = {Negative: 'var(--color-bad)', Neutral: 'var(--color-warn)', Positive: 'var(--color-ok)'};
  const bar = 28, jarak = 14, atas = 4;
  const k = HX.kanvas(el, atas + rows.length * (bar + jarak) + 24);
  HX.legenda(k, kelas.map((c) => ({label: HX.KELAS[c], color: warna[c]})));
  const kiri = HX.ukurTeks(k.svg, rows.map((r) => r.aplikasi)) + 10;
  const kanan = HX.ukurTeks(k.svg, rows.map((r) => HX.fmt.int(r.Total)), 'hx-vlabel') + 14;
  const x = d3.scaleLinear([0, 1], [kiri, k.w - kanan]);
  const y = (i) => atas + i * (bar + jarak);
  const segmen = rows.flatMap((r, i) => {
    let acc = 0;
    return kelas.map((c) => {
      const s = {r, i, c, x0: acc, frac: r[c] / r.Total};
      acc += s.frac;
      return s;
    });
  });
  k.svg.append('g').selectAll('text').data(rows).join('text').attr('class', 'hx-axis-label')
    .attr('x', kiri - 8).attr('y', (r, i) => y(i) + bar / 2).attr('dy', '0.35em').attr('text-anchor', 'end').text((r) => r.aplikasi);
  const rect = k.svg.append('g').selectAll('rect').data(segmen).join('rect')
    .attr('x', (s) => x(s.x0)).attr('y', (s) => y(s.i)).attr('height', bar)
    .attr('width', (s) => Math.max(0, x(s.x0 + s.frac) - x(s.x0))).style('fill', (s) => warna[s.c]);
  HX.pasangTip(rect, k, (s) => [[s.r.aplikasi, ''], [HX.KELAS[s.c], HX.fmt.int(s.r[s.c]) + ' ulasan'], ['Porsi', HX.fmt.pct1(s.frac * 100)]]);
  k.svg.append('g').selectAll('text').data(rows).join('text').attr('class', 'hx-vlabel')
    .attr('x', k.w - kanan + 8).attr('y', (r, i) => y(i) + bar / 2).attr('dy', '0.35em').text((r) => HX.fmt.int(r.Total));
  k.svg.append('g').attr('transform', `translate(0,${atas + rows.length * (bar + jarak) - jarak + 4})`)
    .call(d3.axisBottom(x).ticks(k.w < 480 ? 3 : 5).tickFormat(HX.L.format('.0%')))
    .call((g) => g.select('.domain').remove());
});

/* ---------- Ukuran data uji per lipatan ---------- */
dash.draw('g-lipatan', (el) => {
  if (!HX.siap(el, ['auditLipatan'])) return;
  const rows = dash.data('auditLipatan').data.map((r) => ({skema: r.skema, lipatan: +r.lipatan, n: +r.n_uji}));
  const skema = ['A', 'B'];
  const warna = {A: 'var(--color-fg-muted)', B: dash.colors[2]};
  const k = HX.kanvas(el, 230);
  HX.legenda(k, skema.map((s) => ({label: 'Skema ' + s, color: warna[s]})));
  const y = d3.scaleLinear([0, d3.max(rows, (r) => r.n) * 1.05], [k.h - 26, 8]).nice();
  const kiri = HX.ukurTeks(k.svg, y.ticks(4).map((t) => HX.fmt.int(t))) + 12;
  const x0 = d3.scaleBand([1, 2, 3, 4, 5], [kiri, k.w - 6]).padding(0.25);
  const x1 = d3.scaleBand(skema, [0, x0.bandwidth()]).padding(0.08);
  HX.sumbuY(k, y, kiri, k.w - 6, HX.fmt.int, 4);
  const rect = k.svg.append('g').selectAll('rect').data(rows).join('rect')
    .attr('x', (r) => x0(r.lipatan) + x1(r.skema)).attr('width', x1.bandwidth())
    .attr('y', (r) => y(r.n)).attr('height', (r) => y(0) - y(r.n)).attr('rx', 2).style('fill', (r) => warna[r.skema]);
  HX.pasangTip(rect, k, (r) => [['Skema ' + r.skema + ' · lipatan ' + r.lipatan, ''], ['Data uji', HX.fmt.int(r.n) + ' baris']]);
  k.svg.append('g').attr('transform', `translate(0,${k.h - 26})`)
    .call(d3.axisBottom(x0).tickFormat((d) => (x0.bandwidth() < 70 ? String(d) : 'Lipatan ' + d)))
    .call((g) => g.select('.domain').remove());
  if (x0.bandwidth() < 70) k.svg.append('text').attr('class', 'hx-axis-label').attr('x', k.w - 6).attr('y', k.h - 2).attr('text-anchor', 'end').text('lipatan');
});

/* ---------- RM1: strategi × algoritma ---------- */
dash.draw('g-rm1', (el) => {
  if (!HX.siap(el, ['ringkasan', 'baseline'])) return;
  const metrik = dash.params().metrik || 'macro_f1';
  const nama = {macro_f1: 'Macro-F1', f1_Neutral: 'F1 kelas netral', recall_Neutral: 'Recall kelas netral', accuracy: 'Accuracy'}[metrik] || metrik;
  const rows = dash.data('ringkasan').data.filter((r) => r.skema === 'B')
    .map((r) => ({alg: r.algoritma, str: r.strategi, kode: r.kode, v: +r[metrik + '_mean'], sd: +r[metrik + '_std']}));
  const warna = {LinearSVC: dash.colors[0], MultinomialNB: dash.colors[1]};
  const garis = (metrik === 'macro_f1' || metrik === 'accuracy')
    ? dash.data('baseline').data.map((b) => ({label: b.kunci === 'mayoritas' ? 'Baseline kelas mayoritas' : 'Baseline aturan panjang teks',
      dash: b.kunci === 'mayoritas' ? '2 3' : '6 4', jenis: b.kunci === 'mayoritas' ? 'garis2' : 'garis', v: +b[metrik]}))
    : [];
  const k = HX.kanvas(el, 360);
  HX.legenda(k, [
    ...HX.URUT_ALG.map((a) => ({label: HX.ALG[a], color: warna[a]})),
    ...garis.map((b) => ({label: b.label + ' ' + HX.fmt.f4(b.v), jenis: b.jenis})),
  ]);
  const ymax = Math.max(d3.max(rows, (r) => r.v + r.sd), d3.max(garis, (g) => g.v) || 0);
  const y = d3.scaleLinear([0, Math.min(1, ymax * 1.12)], [k.h - 44, 12]).nice();
  const kiri = HX.ukurTeks(k.svg, y.ticks(5).map((t) => HX.fmt.f1(t))) + 12;
  const x0 = d3.scaleBand(HX.URUT_STR, [kiri, k.w - 8]).paddingInner(0.22).paddingOuter(0.08);
  const x1 = d3.scaleBand(HX.URUT_ALG, [0, x0.bandwidth()]).padding(0.1);
  HX.sumbuY(k, y, kiri, k.w - 8, HX.fmt.f1, 5);
  const g = k.svg.append('g');
  const rect = g.selectAll('rect').data(rows).join('rect')
    .attr('x', (r) => x0(r.str) + x1(r.alg)).attr('width', x1.bandwidth())
    .attr('y', (r) => y(r.v)).attr('height', (r) => y(0) - y(r.v)).attr('rx', 2).style('fill', (r) => warna[r.alg]);
  HX.pasangTip(rect, k, (r) => [[HX.ALG[r.alg] + ' · ' + HX.STR[r.str], ''], [nama, HX.fmt.f4(r.v)], ['Simpangan baku', HX.fmt.f4(r.sd)], ['Skenario', r.kode]]);
  const cx = (r) => x0(r.str) + x1(r.alg) + x1.bandwidth() / 2;
  g.selectAll('line.err').data(rows).join('line').attr('class', 'err')
    .attr('x1', cx).attr('x2', cx).attr('y1', (r) => y(Math.max(0, r.v - r.sd))).attr('y2', (r) => y(r.v + r.sd))
    .style('stroke', 'var(--color-fg)').style('stroke-width', 1.2);
  g.selectAll('text.vl').data(rows).join('text').attr('class', 'hx-vlabel vl')
    .attr('x', cx).attr('y', (r) => y(r.v + r.sd) - 5).attr('text-anchor', 'middle')
    .text((r) => (x1.bandwidth() >= 44 ? HX.fmt.f4(r.v) : HX.fmt.f2(r.v)));
  for (const b of garis) {
    k.svg.append('line').attr('x1', kiri).attr('x2', k.w - 8).attr('y1', y(b.v)).attr('y2', y(b.v))
      .style('stroke', 'var(--cds-chart-reference)').style('stroke-dasharray', b.dash).style('stroke-width', 1.5)
      .style('pointer-events', 'none');
  }
  const pendek = x0.bandwidth() < 120;
  k.svg.append('g').attr('transform', `translate(0,${k.h - 44})`)
    .call(d3.axisBottom(x0).tickFormat((s) => (pendek ? HX.STR_PENDEK[s] : HX.STR[s])))
    .call((gg) => gg.select('.domain').remove());
  k.svg.append('text').attr('class', 'hx-axis-label').attr('x', kiri).attr('y', k.h - 6).text(nama + ' · rata-rata lima lipatan, Skema B');
});

/* ---------- Confusion matrix ---------- */
dash.draw('g-cm', (el) => {
  if (!HX.siap(el, ['cm'])) return;
  const [a, s] = (dash.params().cm || 'LinearSVC|bobot').split('|');
  const rows = dash.data('cm').data.filter((r) => r.skema === 'B' && r.algoritma === a && r.strategi === s);
  const kelas = ['Negative', 'Neutral', 'Positive'];
  const n = (ak, pr) => {
    const r = rows.find((x) => x.aktual === ak && x.prediksi === pr);
    return r ? +r.jumlah : 0;
  };
  const sel = kelas.flatMap((ak) => {
    const tot = d3.sum(kelas, (pr) => n(ak, pr));
    return kelas.map((pr) => ({ak, pr, n: n(ak, pr), frac: tot ? n(ak, pr) / tot : 0}));
  });
  const lebar = Math.min(Math.max(260, Math.floor(el.clientWidth || 400)), 460);
  const k = HX.kanvas(el, lebar - 20);
  HX.legenda(k, [{label: HX.ALG[a] + ' · ' + HX.STR[s], color: dash.colors[0]}]);
  const kiri = HX.ukurTeks(k.svg, kelas.map((c) => HX.KELAS[c])) + 30;
  const atas = 40;
  const sisi = Math.min(lebar - kiri - 8, k.h - atas - 8);
  const b = d3.scaleBand(kelas, [0, sisi]).padding(0.04);
  const g = k.svg.append('g').attr('transform', `translate(${kiri},${atas})`);
  const kotak = g.selectAll('g').data(sel).join('g').attr('transform', (c) => `translate(${b(c.pr)},${b(c.ak)})`);
  const rect = kotak.append('rect').attr('width', b.bandwidth()).attr('height', b.bandwidth()).attr('rx', 3)
    .style('fill', dash.colors[0]).style('fill-opacity', (c) => 0.06 + 0.84 * c.frac)
    .style('stroke', 'var(--color-border-line)');
  HX.pasangTip(rect, k, (c) => [['Aktual ' + HX.KELAS[c.ak] + ' → prediksi ' + HX.KELAS[c.pr], ''], ['Jumlah', HX.fmt.int(c.n) + ' ulasan'], ['Porsi baris', HX.fmt.pct1(c.frac * 100)]]);
  const teks = kotak.append('text').attr('x', b.bandwidth() / 2).attr('y', b.bandwidth() / 2).attr('text-anchor', 'middle')
    .style('fill', 'var(--color-fg)').style('paint-order', 'stroke').style('stroke', 'var(--color-panel)').style('stroke-width', 3)
    .style('pointer-events', 'none');
  teks.append('tspan').attr('x', b.bandwidth() / 2).attr('dy', '-0.2em').style('font-weight', 600).style('font-size', '13px').text((c) => HX.fmt.int(c.n));
  teks.append('tspan').attr('x', b.bandwidth() / 2).attr('dy', '1.3em').style('font-size', '11px').text((c) => HX.fmt.pct1(c.frac * 100));
  g.selectAll('text.row').data(kelas).join('text').attr('class', 'hx-axis-label row')
    .attr('x', -8).attr('y', (c) => b(c) + b.bandwidth() / 2).attr('dy', '0.35em').attr('text-anchor', 'end').text((c) => HX.KELAS[c]);
  g.selectAll('text.col').data(kelas).join('text').attr('class', 'hx-axis-label col')
    .attr('x', (c) => b(c) + b.bandwidth() / 2).attr('y', -8).attr('text-anchor', 'middle').text((c) => HX.KELAS[c]);
  k.svg.append('text').attr('class', 'hx-axis-label').attr('x', kiri + sisi / 2).attr('y', 12).attr('text-anchor', 'middle').text('Prediksi');
  k.svg.append('text').attr('class', 'hx-axis-label').attr('transform', `translate(10,${atas + sisi / 2}) rotate(-90)`).attr('text-anchor', 'middle').text('Aktual');
});

/* ---------- RM2: macro-F1 tiga skema ---------- */
dash.draw('g-skema', (el) => {
  if (!HX.siap(el, ['dekomposisi'])) return;
  const rows = dash.data('dekomposisi').data.map((r) => ({
    alg: r.algoritma, str: r.strategi, B: +r.macroF1_B, A: +r.macroF1_A,
    C: r.macroF1_C === null || r.macroF1_C === '' || r.macroF1_C === undefined ? null : +r.macroF1_C,
    dA: +r.inflasi_B_ke_A, dC: r.inflasi_B_ke_C === null || r.inflasi_B_ke_C === '' || r.inflasi_B_ke_C === undefined ? null : +r.inflasi_B_ke_C,
  }));
  const warna = {B: dash.colors[2], A: 'var(--color-fg-muted)', C: 'var(--color-warn)'};
  const label = (r) => HX.ALG[r.alg] + ' · ' + HX.STR[r.str].toLowerCase().replace('smote', 'SMOTE');
  const baris = 34, atas = 6, bawah = 30;
  const k = HX.kanvas(el, atas + rows.length * baris + bawah);
  HX.legenda(k, [
    {label: 'Skema B · protokol utama', color: warna.B, jenis: 'titik'},
    {label: 'Skema A · pembanding', color: warna.A, jenis: 'titik'},
    {label: 'Skema C · diagnostik', color: warna.C, jenis: 'titik'},
  ]);
  const kiri = HX.ukurTeks(k.svg, rows.map(label)) + 14;
  const semua = rows.flatMap((r) => [r.A, r.B, r.C].filter((v) => v !== null));
  const x = d3.scaleLinear([d3.min(semua) - 0.01, d3.max(semua) + 0.01], [kiri, k.w - 14]).nice();
  const yy = (i) => atas + i * baris + baris / 2;
  k.svg.append('g').attr('class', 'hx-grid').attr('transform', `translate(0,${atas + rows.length * baris})`)
    .call(d3.axisBottom(x).ticks(k.w < 480 ? 4 : 7).tickSize(-(rows.length * baris)).tickFormat(''));
  k.svg.append('g').attr('transform', `translate(0,${atas + rows.length * baris})`)
    .call(d3.axisBottom(x).ticks(k.w < 480 ? 4 : 7).tickFormat(HX.fmt.f2))
    .call((g) => g.select('.domain').remove());
  const g = k.svg.append('g').selectAll('g').data(rows).join('g').attr('transform', (r, i) => `translate(0,${yy(i)})`);
  g.append('text').attr('class', 'hx-axis-label').attr('x', kiri - 10).attr('dy', '0.35em').attr('text-anchor', 'end').text(label);
  g.append('line').attr('x1', (r) => x(Math.min(r.A, r.B))).attr('x2', (r) => x(Math.max(r.A, r.B, r.C ?? 0)))
    .style('stroke', 'var(--cds-chart-muted)').style('stroke-width', 2);
  const isiTip = (r) => [[label(r), ''], ['Skema B', HX.fmt.f4(r.B)], ['Skema A', HX.fmt.f4(r.A) + ' (' + HX.fmt.s4(r.dA) + ')'],
    ...(r.C !== null ? [['Skema C', HX.fmt.f4(r.C) + ' (' + HX.fmt.s4(r.dC) + ')']] : [])];
  for (const s of ['A', 'B', 'C']) {
    const dot = g.filter((r) => r[s] !== null).append('circle').attr('cx', (r) => x(r[s])).attr('r', s === 'B' ? 6.5 : 5.5)
      .style('fill', warna[s]).style('stroke', 'var(--color-panel)').style('stroke-width', 1.5);
    HX.pasangTip(dot, k, isiTip);
  }
  g.filter((r) => r.C !== null).append('text').attr('class', 'hx-vlabel').attr('x', (r) => x(r.C) - 8).attr('dy', '-0.9em').attr('text-anchor', 'end')
    .text((r) => HX.fmt.s4(r.dC));
});

/* ---------- RM2: sebaran lipatan A vs B ---------- */
dash.draw('g-strip', (el) => {
  if (!HX.siap(el, ['lipatan'])) return;
  const data = dash.data('lipatan').data.filter((r) => r.skema === 'A' || r.skema === 'B')
    .map((r) => ({skema: r.skema, alg: r.algoritma, str: r.strategi, lip: +r.lipatan, v: +r.macro_f1}));
  const konfig = HX.URUT_ALG.flatMap((a) => HX.URUT_STR.map((s) => ({alg: a, str: s})));
  const warna = {A: 'var(--color-fg-muted)', B: dash.colors[2]};
  const garis = 20, antar = 12, atas = 4, bawah = 28;
  const tinggiKonfig = 2 * garis + antar;
  const k = HX.kanvas(el, atas + konfig.length * tinggiKonfig + bawah);
  HX.legenda(k, [{label: 'Skema A · pembanding', color: warna.A, jenis: 'titik'}, {label: 'Skema B · protokol utama', color: warna.B, jenis: 'titik'}]);
  const label = (c) => HX.ALG[c.alg] + ' · ' + HX.STR_PENDEK[c.str];
  const kiri = HX.ukurTeks(k.svg, konfig.map(label)) + 34;
  const x = d3.scaleLinear(d3.extent(data, (r) => r.v), [kiri, k.w - 14]).nice();
  const yK = (i) => atas + i * tinggiKonfig;
  const yS = (s) => (s === 'A' ? garis / 2 : garis + garis / 2);
  const bawahY = atas + konfig.length * tinggiKonfig - antar;
  k.svg.append('g').attr('class', 'hx-grid').attr('transform', `translate(0,${bawahY})`)
    .call(d3.axisBottom(x).ticks(k.w < 480 ? 4 : 7).tickSize(-(bawahY - atas)).tickFormat(''));
  k.svg.append('g').attr('transform', `translate(0,${bawahY})`)
    .call(d3.axisBottom(x).ticks(k.w < 480 ? 4 : 7).tickFormat(HX.fmt.f2))
    .call((g) => g.select('.domain').remove());
  const g = k.svg.append('g').selectAll('g').data(konfig).join('g').attr('transform', (c, i) => `translate(0,${yK(i)})`);
  g.append('text').attr('class', 'hx-axis-label').attr('x', kiri - 26).attr('y', garis).attr('dy', '0.35em').attr('text-anchor', 'end').text(label);
  for (const s of ['A', 'B']) {
    g.append('text').attr('class', 'hx-axis-label').attr('x', kiri - 10).attr('y', yS(s)).attr('dy', '0.35em').attr('text-anchor', 'end').text(s);
  }
  const titik = g.selectAll('circle').data((c) => data.filter((r) => r.alg === c.alg && r.str === c.str)).join('circle')
    .attr('cx', (r) => x(r.v)).attr('cy', (r) => yS(r.skema)).attr('r', 4.5)
    .style('fill', (r) => warna[r.skema]).style('fill-opacity', 0.85).style('stroke', 'var(--color-panel)').style('stroke-width', 1);
  HX.pasangTip(titik, k, (r) => [[HX.ALG[r.alg] + ' · ' + HX.STR[r.str], ''], ['Skema', r.skema], ['Lipatan', String(r.lip)], ['Macro-F1', HX.fmt.f4(r.v)]]);
});

/* ---------- RM3: per aplikasi ---------- */
dash.draw('g-app', (el) => {
  if (!HX.siap(el, ['perAplikasi'])) return;
  const rows = dash.data('perAplikasi').data;
  const k = HX.kanvas(el, 360);
  HX.legenda(k, [{label: 'Aplikasi (ukuran titik = jumlah ulasan)', color: dash.colors[0], jenis: 'titik'}]);
  const y = d3.scaleLinear([d3.min(rows, (r) => r.rata_macro_f1) - 0.03, d3.max(rows, (r) => r.rata_macro_f1) + 0.03], [k.h - 44, 14]).nice();
  const kiri = HX.ukurTeks(k.svg, y.ticks(5).map((t) => HX.fmt.f2(t))) + 14;
  const x = d3.scaleLinear([0, d3.max(rows, (r) => r.rasio) * 1.08], [kiri, k.w - 20]).nice();
  const r = d3.scaleSqrt([0, d3.max(rows, (d) => d.n)], [4, Math.max(10, Math.min(24, k.w / 30))]);
  HX.sumbuY(k, y, kiri, k.w - 20, HX.fmt.f2, 5);
  k.svg.append('g').attr('transform', `translate(0,${k.h - 44})`)
    .call(d3.axisBottom(x).ticks(k.w < 480 ? 4 : 8).tickFormat(HX.fmt.int))
    .call((g) => g.select('.domain').remove());
  k.svg.append('text').attr('class', 'hx-axis-label').attr('x', kiri).attr('y', k.h - 6).text('Rasio ketimpangan (kelas terbanyak : kelas tersedikit) →');
  k.svg.append('text').attr('class', 'hx-axis-label').attr('x', kiri + 4).attr('y', 10).text('↑ rata-rata macro-F1 delapan konfigurasi');
  const g = k.svg.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(${x(d.rasio)},${y(d.rata_macro_f1)})`);
  const c = g.append('circle').attr('r', (d) => r(d.n)).style('fill', dash.colors[0]).style('fill-opacity', 0.55)
    .style('stroke', dash.colors[0]).style('stroke-width', 1.5);
  HX.pasangTip(c, k, (d) => [[d.aplikasi, ''], ['Ulasan', HX.fmt.int(d.n)], ['Rasio ketimpangan', HX.fmt.f1(d.rasio)], ['Porsi netral', HX.fmt.pct2(d.persen_netral)], ['Rata-rata macro-F1', HX.fmt.f4(d.rata_macro_f1)]]);
  g.append('text').attr('class', 'hx-vlabel').attr('x', (d) => r(d.n) + 5).attr('dy', '0.35em')
    .style('paint-order', 'stroke').style('stroke', 'var(--color-panel)').style('stroke-width', 3).style('pointer-events', 'none')
    .text((d) => d.aplikasi);
});
