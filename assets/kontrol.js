/* Kontrol: pilihan metrik, pilihan confusion matrix, dan tautan bagian. Hanya mendengar dan mengatur atribut. */
const METRIK_AWAL = 'macro_f1';
const CM_AWAL = 'LinearSVC|bobot';
document.querySelectorAll('.hx-seg-btn[data-metrik]').forEach((btn) => {
  btn.addEventListener('click', () => dash.setParams({metrik: btn.dataset.metrik}));
});
document.querySelectorAll('#pilih-cm').forEach((sel) => {
  sel.addEventListener('change', () => dash.setParams({cm: sel.value}));
});
dash.onData(() => {
  const p = dash.params();
  document.querySelectorAll('.hx-seg-btn[data-metrik]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.metrik === (p.metrik || METRIK_AWAL)));
  });
  document.querySelectorAll('#pilih-cm').forEach((sel) => {
    if (document.activeElement !== sel) sel.value = p.cm || CM_AWAL;
  });
});
document.querySelectorAll('.hx-nav a[href^="#"]').forEach((a) => {
  a.addEventListener('click', () => dash.setLink(a.getAttribute('href').slice(1)));
});
const tujuanAwal = (location.hash || '').slice(1);
if (tujuanAwal) {
  const el = document.getElementById(tujuanAwal);
  if (el) setTimeout(() => el.scrollIntoView({block: 'start'}), 400);
}
