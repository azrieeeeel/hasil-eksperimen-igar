/* Loader: berkas JSON hasil notebook berbentuk objek, dijadikan baris butir–nilai tanpa mengubah angka. */
for (const id of ['audit', 'smoteDiag', 'spearman', 'wilcoxon', 'oofAB', 'tahap13']) {
  dash.loader(id, {
    description: 'Meratakan objek JSON menjadi baris: nama butir (bertingkat dengan titik) dan nilainya. Daftar ditulis sebagai teks dipisah koma.',
    fn: ({answer}) => {
      const rows = [];
      const jalan = (obj, awal) => {
        for (const [k, v] of Object.entries(obj)) {
          const nama = awal ? awal + '.' + k : k;
          if (v && typeof v === 'object' && !Array.isArray(v)) jalan(v, nama);
          else rows.push({butir: nama, nilai: Array.isArray(v) ? v.join(', ') : v});
        }
      };
      jalan(answer, '');
      return {columns: ['butir', 'nilai'], rows};
    },
  });
}

dash.loader('konfig', {
  description: 'Meratakan konfigurasi notebook menjadi baris: nama parameter (bertingkat dengan titik) dan nilainya. Daftar ditulis dalam kurung dan dipisah koma; nilai benar/salah ditulis True/False seperti di Python.',
  fn: ({answer}) => {
    const rows = [];
    const jalan = (obj, awal) => {
      for (const [k, v] of Object.entries(obj)) {
        const nama = awal ? awal + '.' + k : k;
        if (v && typeof v === 'object' && !Array.isArray(v)) jalan(v, nama);
        else rows.push({parameter: nama, nilai: Array.isArray(v) ? '(' + v.join(', ') + ')' : typeof v === 'boolean' ? (v ? 'True' : 'False') : v});
      }
    };
    jalan(answer, '');
    return {columns: ['parameter', 'nilai'], rows};
  },
});

dash.loader('baseline', {
  description: 'Satu baris per baseline; kolom kunci adalah nama pendek dari nama baseline di berkas.',
  fn: ({answer}) => {
    const rows = Object.entries(answer).map(([nama, v]) => ({
      kunci: nama.includes('mayoritas') ? 'mayoritas' : 'panjang_teks', nama, accuracy: v.accuracy, macro_f1: v.macro_f1,
    }));
    return {columns: ['kunci', 'nama', 'accuracy', 'macro_f1'], rows};
  },
});

dash.loader('versi', {
  description: 'Satu baris per pustaka beserta versinya.',
  fn: ({answer}) => ({columns: ['pustaka', 'versi'], rows: Object.entries(answer).map(([pustaka, versi]) => ({pustaka, versi: String(versi)}))}),
});

/* ---------- Perhitungan turunan ---------- */
dash.calc('peringkatB', {
  title: 'Peringkat konfigurasi Skema B',
  description: 'Delapan konfigurasi Skema B diurutkan menurut macro-F1. Kenaikan terhadap tanpa penanganan diambil dari kolom selisih berkas uji signifikansi.',
  inputs: ['ringkasan', 'signif'],
  fn: (ringkasan, signif) => {
    const alg = {LinearSVC: 'SVM', MultinomialNB: 'MNB'};
    const str = {tanpa: 'tanpa penanganan', ros: 'random oversampling', bobot: 'pembobotan kelas', smote: 'SMOTE'};
    const b = ringkasan.filter((r) => r.skema === 'B');
    const naik = (r) => {
      if (r.strategi === 'tanpa') return 0;
      const u = signif.find((x) => x.skema === 'B' && x.A === r.algoritma + '/' + r.strategi && x.B === r.algoritma + '/tanpa');
      return u ? +u.selisih_macro_f1 : null;
    };
    return b
      .map((r) => ({
        kode: r.kode, algoritma: r.algoritma, strategi: r.strategi, strategi_label: str[r.strategi],
        label: alg[r.algoritma] + ' dengan ' + str[r.strategi],
        macro_f1: +r.macro_f1_mean, naik: naik(r),
        f1_netral: +r.f1_Neutral_mean, recall_netral: +r.recall_Neutral_mean, accuracy: +r.accuracy_mean,
      }))
      .sort((x, y) => y.macro_f1 - x.macro_f1)
      .map((r, i) => ({urut: i + 1, ...r}));
  },
});

dash.calc('terbaikAlg', {
  title: 'Konfigurasi terbaik per algoritma',
  description: 'Konfigurasi Skema B dengan macro-F1 tertinggi untuk SVM dan untuk MNB.',
  inputs: ['peringkatB'],
  fn: (peringkatB) => ['LinearSVC', 'MultinomialNB'].map((a) => peringkatB.find((r) => r.algoritma === a)).filter(Boolean),
});

dash.calc('vsTanpa', {
  title: 'Strategi vs tanpa penanganan',
  description: 'Baris uji signifikansi Skema B yang membandingkan setiap strategi dengan tanpa penanganan pada algoritma yang sama.',
  inputs: ['signif'],
  fn: (signif) => {
    const str = {ros: 'random oversampling', bobot: 'pembobotan kelas', smote: 'SMOTE'};
    const urut = {ros: 1, bobot: 2, smote: 3};
    return signif
      .filter((r) => r.skema === 'B')
      .map((r) => ({r, a: r.A.split('/'), b: r.B.split('/')}))
      .filter(({a, b}) => a[0] === b[0] && b[1] === 'tanpa')
      .map(({r, a}) => ({
        pasangan: r.A, algoritma: a[0] === 'LinearSVC' ? 'SVM' : 'MNB', strategi: str[a[1]], urutan: (a[0] === 'LinearSVC' ? 0 : 10) + urut[a[1]],
        selisih: +r.selisih_macro_f1, t: +r.t, p: +r.p, p_holm: +r.p_holm,
        keputusan: String(r['signifikan_0.05']) === 'True' ? 'Signifikan' : 'Tidak signifikan',
      }))
      .sort((x, y) => x.urutan - y.urutan);
  },
});

dash.calc('hitungH1', {
  title: 'Peningkatan yang signifikan',
  description: 'Banyaknya strategi yang peningkatannya terhadap tanpa penanganan signifikan setelah koreksi Holm.',
  inputs: ['vsTanpa'],
  fn: (vsTanpa) => [{signifikan: vsTanpa.filter((r) => r.keputusan === 'Signifikan').length, total: vsTanpa.length}],
});

dash.calc('hitungSig', {
  title: 'Perbandingan signifikan per skema',
  description: 'Banyaknya perbandingan berpasangan yang signifikan setelah koreksi Holm pada Skema A dan Skema B.',
  inputs: ['signif'],
  fn: (signif) => ['A', 'B'].map((s) => {
    const x = signif.filter((r) => r.skema === s);
    return {skema: s, signifikan: x.filter((r) => String(r['signifikan_0.05']) === 'True').length, total: x.length};
  }),
});

dash.calc('sdSkema', {
  title: 'Rata-rata simpangan baku antarlipatan',
  description: 'Rata-rata simpangan baku macro-F1 antarlipatan atas delapan konfigurasi, per skema.',
  inputs: ['ringkasan'],
  fn: (ringkasan) => ['A', 'B'].map((s) => {
    const x = ringkasan.filter((r) => r.skema === s);
    return {skema: s, sd_rerata: +(x.reduce((t, r) => t + +r.macro_f1_std, 0) / x.length).toFixed(4)};
  }),
});

dash.calc('rasioSd', {
  title: 'Rasio simpangan baku B terhadap A',
  description: 'Rata-rata simpangan baku Skema B dibagi rata-rata simpangan baku Skema A (dari nilai belum dibulatkan).',
  inputs: ['ringkasan'],
  fn: (ringkasan) => {
    const rata = (s) => { const x = ringkasan.filter((r) => r.skema === s); return x.reduce((t, r) => t + +r.macro_f1_std, 0) / x.length; };
    return +(rata('B') / rata('A')).toFixed(1);
  },
});

dash.calc('hitungAB', {
  title: 'Konfigurasi dengan Skema A lebih tinggi',
  description: 'Banyaknya konfigurasi yang macro-F1 Skema A-nya lebih tinggi daripada Skema B.',
  inputs: ['dekomposisi'],
  fn: (dekomposisi) => [{lebih_tinggi: dekomposisi.filter((r) => +r.inflasi_B_ke_A > 0).length, total: dekomposisi.length}],
});

dash.calc('rentangLipatan', {
  title: 'Rentang ukuran data uji',
  description: 'Ukuran data uji terkecil dan terbesar dari lima lipatan, per skema.',
  inputs: ['auditLipatan'],
  fn: (auditLipatan) => ['A', 'B'].map((s) => {
    const n = auditLipatan.filter((r) => r.skema === s).map((r) => +r.n_uji);
    return {skema: s, min: Math.min(...n), max: Math.max(...n)};
  }),
});

dash.calc('hitungIntegritas', {
  title: 'Ringkasan pemeriksaan integritas',
  description: 'Banyaknya pemeriksaan integritas yang lulus, berstatus peringatan, dan gagal.',
  inputs: ['integritas'],
  fn: (integritas) => [{
    lulus: integritas.filter((r) => r.status === 'LULUS').length,
    peringatan: integritas.filter((r) => r.status === 'PERINGATAN').length,
    gagal: integritas.filter((r) => r.status === 'GAGAL').length,
    total: integritas.length,
  }],
});

dash.calc('netralTotal', {
  title: 'Porsi kelas netral',
  description: 'Jumlah ulasan netral dan seluruh ulasan dari enam aplikasi, serta persentasenya.',
  inputs: ['distribusi'],
  fn: (distribusi) => {
    const netral = distribusi.reduce((t, r) => t + +r.Neutral, 0);
    const total = distribusi.reduce((t, r) => t + +r.Total, 0);
    return [{netral, total, persen: +(netral / total * 100).toFixed(2)}];
  },
});

dash.calc('jumlahLatih', {
  title: 'Jumlah pelatihan dan skenario',
  description: 'Banyaknya baris hasil per lipatan (satu baris = satu pelatihan) dan banyaknya kombinasi skema, strategi, dan algoritma.',
  inputs: ['lipatan'],
  fn: (lipatan) => [{pelatihan: lipatan.length, skenario: new Set(lipatan.map((r) => r.skema + '|' + r.strategi + '|' + r.algoritma)).size}],
});

dash.calc('waktu', {
  title: 'Lama eksekusi notebook',
  description: 'Selisih waktu dari konfigurasi dibuat sampai tahap 13 selesai, dalam jam dan menit (dibulatkan ke menit).',
  inputs: ['konfig', 'tahap13'],
  fn: (konfig, tahap13) => {
    const mulai = new Date(konfig.find((r) => r.parameter === 'dibuat').nilai);
    const selesai = new Date(tahap13.find((r) => r.butir === 'waktu').nilai);
    const menit = Math.round((selesai - mulai) / 60000);
    return [{jam: Math.floor(menit / 60), menit: menit % 60, total_menit: menit}];
  },
});

dash.calc('stem', {
  title: 'Ablasi stemming',
  description: 'Macro-F1 E19 (dengan stemming) dan E03 (tanpa stemming) beserta selisihnya.',
  inputs: ['ringkasan'],
  fn: (ringkasan) => {
    const f = (k) => +ringkasan.find((r) => r.kode === k).macro_f1_mean;
    return [{e19: f('E19'), e03: f('E03'), selisih: +(f('E19') - f('E03')).toFixed(4)}];
  },
});

dash.calc('terlihat', {
  title: 'Skema A: terlihat vs tidak terlihat',
  description: 'Macro-F1 baris uji yang teksnya terlihat dan tidak terlihat saat latih pada Skema A, per konfigurasi, beserta selisihnya.',
  inputs: ['terlihatA'],
  fn: (terlihatA) => {
    const alg = {LinearSVC: 'SVM', MultinomialNB: 'MNB'};
    const str = {tanpa: 'tanpa penanganan', ros: 'random oversampling', bobot: 'pembobotan kelas', smote: 'SMOTE'};
    const kunci = [...new Set(terlihatA.map((r) => r.konfigurasi))];
    return kunci.map((k) => {
      const [, a, s] = k.split('|');
      const t = +terlihatA.find((r) => r.konfigurasi === k && r.kelompok === 'terlihat').macro_f1;
      const u = +terlihatA.find((r) => r.konfigurasi === k && r.kelompok === 'tidak terlihat').macro_f1;
      return {kunci: k, konfigurasi: alg[a] + ' · ' + str[s], terlihat: t, tidak_terlihat: u, selisih: +(t - u).toFixed(4)};
    });
  },
});

dash.calc('perAplikasi', {
  title: 'Ringkasan per aplikasi',
  description: 'Untuk setiap aplikasi: jumlah ulasan, porsi netral, rasio ketimpangan, macro-F1 dua konfigurasi terbaik, dan rata-rata delapan konfigurasi Skema B.',
  inputs: ['metrikApp', 'distribusi'],
  fn: (metrikApp, distribusi) => {
    const b = metrikApp.filter((r) => r.skema === 'B');
    return distribusi.map((d) => {
      const m = b.filter((r) => r.aplikasi === d.aplikasi);
      const ambil = (a, s) => +m.find((r) => r.algoritma === a && r.strategi === s).macro_f1;
      const jumlah = m.reduce((t, r) => t + Math.round(+r.macro_f1 * 1e4), 0);
      return {
        aplikasi: d.aplikasi, n: +d.Total, persen_netral: +d['%Netral'], rasio: +d.Rasio,
        svm_bobot: ambil('LinearSVC', 'bobot'), mnb_smote: ambil('MultinomialNB', 'smote'),
        rata_macro_f1: Math.round(jumlah / m.length) / 1e4,
      };
    }).sort((x, y) => y.n - x.n);
  },
});

dash.calc('urutAplikasi', {
  title: 'Aplikasi menurut rata-rata macro-F1',
  description: 'Ringkasan per aplikasi diurutkan dari rata-rata macro-F1 terendah.',
  inputs: ['perAplikasi'],
  fn: (perAplikasi) => [...perAplikasi].sort((x, y) => x.rata_macro_f1 - y.rata_macro_f1).map((r, i) => ({urut: i + 1, ...r})),
});

dash.calc('rhoManfaat', {
  title: 'Korelasi rasio dengan manfaat strategi',
  description: 'Korelasi Spearman antara rasio ketimpangan dan peningkatan macro-F1 terhadap tanpa penanganan, untuk setiap algoritma dan strategi pada Skema B (enam aplikasi).',
  inputs: ['metrikApp'],
  fn: (metrikApp) => {
    const b = metrikApp.filter((r) => r.skema === 'B');
    const apps = [...new Set(b.map((r) => r.aplikasi))];
    const peringkat = (v) => {
      const urut = v.map((x, i) => [x, i]).sort((p, q) => p[0] - q[0]);
      const r = new Array(v.length);
      for (let i = 0; i < urut.length;) {
        let j = i;
        while (j + 1 < urut.length && urut[j + 1][0] === urut[i][0]) j++;
        for (let k = i; k <= j; k++) r[urut[k][1]] = (i + j) / 2 + 1;
        i = j + 1;
      }
      return r;
    };
    const pearson = (x, y) => {
      const mx = x.reduce((t, v) => t + v, 0) / x.length, my = y.reduce((t, v) => t + v, 0) / y.length;
      let sxy = 0, sxx = 0, syy = 0;
      x.forEach((v, i) => { sxy += (v - mx) * (y[i] - my); sxx += (v - mx) ** 2; syy += (y[i] - my) ** 2; });
      return sxy / Math.sqrt(sxx * syy);
    };
    const hasil = [];
    for (const a of ['LinearSVC', 'MultinomialNB']) {
      for (const s of ['ros', 'bobot', 'smote']) {
        const rasio = [], naik = [];
        for (const app of apps) {
          const ambil = (st) => +b.find((r) => r.aplikasi === app && r.algoritma === a && r.strategi === st).macro_f1;
          rasio.push(+b.find((r) => r.aplikasi === app).rasio_ketimpangan);
          naik.push(ambil(s) - ambil('tanpa'));
        }
        hasil.push({algoritma: a, strategi: s, rho: +pearson(peringkat(rasio), peringkat(naik)).toFixed(3)});
      }
    }
    return hasil;
  },
});

dash.calc('rentangRho', {
  title: 'Rentang korelasi manfaat',
  description: 'Nilai terkecil dan terbesar korelasi Spearman rasio ketimpangan dengan manfaat strategi.',
  inputs: ['rhoManfaat'],
  fn: (rhoManfaat) => [{min: Math.min(...rhoManfaat.map((r) => r.rho)), max: Math.max(...rhoManfaat.map((r) => r.rho))}],
});
