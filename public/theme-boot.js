(() => {
  try {
    const root = document.documentElement;
    const t = localStorage.getItem('lexicon:theme');
    const a = localStorage.getItem('lexicon:atmosphere');
    const validT = t === 'dark' || t === 'light' || t === 'exam' ? t : 'light';
    let validA = 'standard';
    if (a === 'standard' || a === 'phonk' || a === 'lofi' || a === 'pixel') {
      validA = a;
    } else if (a === 'ocean' || a === 'brainwave') {
      validA = 'lofi';
      localStorage.setItem('lexicon:atmosphere', 'lofi');
    }
    root.setAttribute('data-theme', validT);
    root.setAttribute('data-atmosphere', validA);
    if (validA === 'standard' && validT === 'exam') {
      root.setAttribute('data-mode', 'exam');
    } else {
      root.removeAttribute('data-mode');
    }
    const bgMap = {
      standard: validT === 'dark' ? '#0B0F1A' : validT === 'exam' ? '#FFFFFF' : '#E9E3D5',
      phonk: '#0B0A0E',
      lofi: '#EFE2D0',
      pixel: '#1a1c2c',
    };
    const metas = document.querySelectorAll('meta[name="theme-color"]');
    metas.forEach((m) => m.setAttribute('content', bgMap[validA] || '#E9E3D5'));
  } catch (_) {}
})();
