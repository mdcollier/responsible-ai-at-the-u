/* Responsible AI at the U · shared header and footer for the Shapes design. No network requests. */
(function () {
  'use strict';
  var NAV = [['index.html', 'Home'], ['reading-desk.html', 'Teaching &amp; Learning'], ['governance.html', 'University Service'], ['research.html', 'Research'], ['about.html', 'About']];
  var SECTION = { 'euthyphro.html': 'reading-desk.html' };   // a page inside a section marks that section in the menu
  var MARK = '<svg class="mark" viewBox="0 0 62 36" aria-hidden="true" focusable="false">' +
    '<circle class="c-indigo" cx="12" cy="20" r="11"/>' +
    '<g transform="rotate(10 31.5 12.5)"><rect class="c-sun" x="23" y="4" width="17" height="17" rx="4"/></g>' +
    '<path class="c-coral" d="M44 32 L59 32 L51.5 18 Z" stroke-width="3" stroke-linejoin="round"/></svg>';
  var here = location.pathname.split('/').pop() || 'index.html';

  var head = document.querySelector('[data-header]');
  if (head) {
    head.outerHTML =
      '<a class="skip" href="#main">Skip to content</a>' +
      '<header class="top"><div class="wrap">' +
      '<a class="brand" href="index.html">' + MARK + '<span>Responsible AI at the U</span></a>' +
      '<button class="menu-btn" type="button" aria-expanded="false" aria-controls="site-nav">Menu</button>' +
      '<nav class="nav" id="site-nav" aria-label="Main">' + NAV.map(function (n) {
        var cur = n[0] === here ? ' aria-current="page"' : n[0] === SECTION[here] ? ' aria-current="true"' : '';
        return '<a href="' + n[0] + '"' + cur + '>' + n[1] + '</a>';
      }).join('') + '</nav></div></header>';
    var btn = document.querySelector('.menu-btn'), nav = document.getElementById('site-nav');
    btn.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('open')) { nav.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); btn.focus(); }
    });
  }

  var foot = document.querySelector('[data-footer]');
  if (foot) {
    foot.outerHTML = '<footer class="site"><div class="wrap"><div>' +
      '<p class="f-name">Responsible AI at the U</p><p>Teaching, Learning and University Service with Google Workspace</p>' +
      '<p>A research initiative of the <a href="https://umn-morris-rai.github.io/">UMN-Morris Responsible AI Lab</a>. Does not represent official positions of the University of Minnesota. Not affiliated with, sponsored by or endorsed by Google.</p>' +
      '<p class="f-small">Google, Google Workspace and Gemini are trademarks of Google LLC.</p></div>' +
      '<nav class="f-nav fnav" aria-label="Footer">' + NAV.map(function (n) { return '<a href="' + n[0] + '">' + n[1] + '</a>'; }).join('') + '</nav>' +
      '</div></footer>';
  }
})();
