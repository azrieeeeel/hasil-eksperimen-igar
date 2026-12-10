/* Tombol tema terang/gelap. Pilihan hanya disimpan di browser ini. */
(function () {
  'use strict';
  const root = document.documentElement;
  const tombol = document.getElementById('tombol-tema');
  if (!tombol) return;
  const gelapSistem = () => !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const sedangGelap = () => (root.dataset.theme ? root.dataset.theme === 'dark' : gelapSistem());
  const perbarui = () => {
    const label = sedangGelap() ? 'Ganti ke tema terang' : 'Ganti ke tema gelap';
    tombol.setAttribute('aria-label', label);
    tombol.title = label;
  };
  tombol.addEventListener('click', () => {
    root.dataset.theme = sedangGelap() ? 'light' : 'dark';
    try { localStorage.setItem('hx-tema', root.dataset.theme); } catch (e) { /* abaikan */ }
    perbarui();
  });
  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', perbarui);
  }
  perbarui();
})();
