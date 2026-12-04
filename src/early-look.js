/* Runs first thing inside <body>, before anything is painted (scripts/build.mjs puts it there and allows it by its
   hash). (v19.18.55) the page colour is fixed BEFORE the first paint, from this device's saved theme and Page Background,
   so the iPhone's strip behind the clock (it copies #tcap, the layer at the very top, and does not follow later
   changes straight away) and the Mac app's title bar (theme-color) are the right colour from the first frame and
   never change during start-up. ui/shell/theme.js and looks.js set the same things again when the app starts. */
(function () {
  try {
    var b = document.body,
      t = localStorage.getItem('bb_theme'),
      bg = localStorage.getItem('bb_bg') || (localStorage.getItem('bb_look') == 'aurora' ? 'aurora' : '');
    if (t != 'dark' && t != 'light') t = matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light';
    b.setAttribute('data-theme', t);
    b.setAttribute('data-bg', bg == 'glow' || bg == 'plain' ? bg : 'aurora');
    var c = getComputedStyle(b).getPropertyValue('--pgc').trim();
    if (c) {
      var m = document.querySelectorAll('meta[name=theme-color]');
      for (var i = 0; i < m.length; i++) m[i].setAttribute('content', c);
    }
  } catch (e) {}
})();
