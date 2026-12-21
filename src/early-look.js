/* Runs first thing inside <body>, before anything is painted (scripts/build.mjs puts it there and allows it by its
   hash). (v19.18.55) the page colour is fixed BEFORE the first paint, from this device's saved theme and Page Background,
   so the first frame is already the right light or dark page, with no flash, and the Mac app's title bar
   (theme-color) is the page colour from launch. ui/shell/theme.js and looks.js set the same things again when the app starts. */
(function () {
  try {
    var b = document.body,
      t = localStorage.getItem('bb_theme'),
      bg = localStorage.getItem('bb_bg') || (localStorage.getItem('bb_look') == 'aurora' ? 'aurora' : '');
    /* (v19.18.96) nothing picked: the device's setting, dark when it does not say */
    if (t != 'dark' && t != 'light') t = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    b.setAttribute('data-theme', t);
    b.setAttribute('data-bg', bg == 'glow' || bg == 'plain' ? bg : 'aurora');
    var c = getComputedStyle(b).getPropertyValue('--pgc').trim();
    if (c) {
      var m = document.querySelectorAll('meta[name=theme-color]');
      for (var i = 0; i < m.length; i++) m[i].setAttribute('content', c);
    }
  } catch (e) {}
})();
