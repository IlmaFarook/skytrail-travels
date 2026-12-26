// Sets the light or dark theme before the page is drawn, so there is no flash.
// A saved choice (from the theme button) wins; otherwise the device setting is used.
(function () {
  var theme = 'light';
  try {
    var saved = localStorage.getItem('theme');
    if (saved === 'dark' || saved === 'light') theme = saved;
    else if (window.matchMedia('(prefers-color-scheme: dark)').matches) theme = 'dark';
  } catch (e) { /* storage blocked: keep the light theme */ }
  document.documentElement.dataset.theme = theme;
})();
