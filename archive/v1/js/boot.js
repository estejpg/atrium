/* Runs in <head>, before the page paints: theme, sidebar and reading
   preferences, so nothing flashes on load. */
(function () {
  var html = document.documentElement;
  function get(k, d) { try { var v = localStorage.getItem('atrium.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  var theme = get('theme', 'auto');
  var dark = theme === 'dark' || (theme === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  if (dark) html.classList.add('dark');
  if (get('sideOff', false)) html.classList.add('side-off', 'no-slide');
  var p = get('prefs', {});
  var sizes = { s: '17px', m: '19px', l: '21px', xl: '24px' };
  if (p.size && sizes[p.size]) html.style.setProperty('--fs', sizes[p.size]);
  if (p.font === 'sans') html.classList.add('read-sans');
  if (p.width === 'wide') html.style.setProperty('--measure', '760px');
})();
