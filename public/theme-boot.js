(() => {
  try {
    const root = document.documentElement;
    const t = localStorage.getItem('lexicon:theme');
    const a = localStorage.getItem('lexicon:atmosphere');
    const validT = t === 'dark' || t === 'light' || t === 'exam' ? t : 'light';
    const validA =
      a === 'standard' || a === 'phonk' || a === 'lofi' || a === 'brainwave' || a === 'ocean'
        ? a
        : 'standard';
    root.setAttribute('data-theme', validT);
    root.setAttribute('data-atmosphere', validA);
    if (validA === 'standard' && validT === 'exam') {
      root.setAttribute('data-mode', 'exam');
    } else {
      root.removeAttribute('data-mode');
    }
    const bgMap = {
      ocean: '#EBF7FC',
      lofi: '#F5ECE0',
      brainwave: '#102027',
      phonk: '#120B24',
      standard: validT === 'dark' ? '#0B0F1A' : validT === 'exam' ? '#FFFFFF' : '#F7F8FB',
    };
    const metas = document.querySelectorAll('meta[name="theme-color"]');
    metas.forEach((m) => m.setAttribute('content', bgMap[validA] || '#F7F8FB'));
  } catch (_) {}
})();
