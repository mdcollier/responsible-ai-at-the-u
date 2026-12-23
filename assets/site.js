/* Shared behavior: the header, illustrations and the screenshot frame. No network requests. */
(function () {
  'use strict';
  var SECTION = { 'euthyphro.html': 'reading-desk.html' };   // a page inside a section marks that section in the menu
  var NAV = [['reading-desk.html', 'Reading Desk'], ['assembly-yard.html', 'Assembly Yard'], ['governance.html', 'Governance'], ['research.html', 'Research'], ['about.html', 'About']];

  function header() {
    var host = document.querySelector('[data-header]');
    if (!host) return;
    var here = (location.pathname.split('/').pop() || 'index.html');
    host.innerHTML =
      '<a class="skip" href="#main">Skip to content</a>' +
      '<div class="top"><div class="wrap">' +
      '<a class="brand" href="index.html" aria-label="Responsible AI at the U, home">' + window.ART.mark +
      '<span><b>Responsible AI at the U</b><span>Teaching, Learning and University Service with Google Workspace</span></span></a>' +
      '<button class="menu-btn" aria-expanded="false" aria-controls="site-nav">Menu</button>' +
      '<nav class="nav" id="site-nav" aria-label="Main">' +
      NAV.map(function (n) { return '<a href="' + n[0] + '"' + (n[0] === here ? ' aria-current="page"' : n[0] === (SECTION[here] || '') ? ' aria-current="true"' : '') + '>' + n[1] + '</a>'; }).join('') +
      '</nav></div></div>';
    var btn = host.querySelector('.menu-btn'), nav = host.querySelector('.nav');
    btn.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  function footer() {
    var host = document.querySelector('[data-footer]');
    if (!host) return;
    host.innerHTML = '<footer><div class="wrap">' +
      '<div><b>Responsible AI at the U</b><p>Teaching, Learning and University Service with Google Workspace</p>' +
      '<p>An independent academic research initiative. Not affiliated with, sponsored by or endorsed by Google.</p>' +
      '<p class="small-print">Google, Google Workspace and Gemini are trademarks of Google LLC. Canvas is a trademark of Instructure, Inc.</p></div>' +
      '<div><nav class="fnav" aria-label="Footer">' + NAV.map(function (n) { return '<a href="' + n[0] + '">' + n[1] + '</a>'; }).join('') + '</nav>' +
      '</div>' +
      '</div></footer>';
  }

  /* <span data-art="parts.forms"></span> → the inline SVG from art.js */
  function art() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-art]'), function (el) {
      var path = el.getAttribute('data-art').split('.'), v = window.ART;
      path.forEach(function (k) { v = v && v[k]; });
      if (typeof v === 'string') { el.innerHTML = v; if (el.hasAttribute('data-decorative')) { var s = el.querySelector('svg'); s.setAttribute('aria-hidden', 'true'); s.removeAttribute('role'); } }
    });
  }

  /* When shown inside a frame, report the page height. */
  function reportHeight() {
    if (window.parent === window) return;
    var send = function () {
      var at = {};
      Array.prototype.forEach.call(document.querySelectorAll('main [id]'), function (el) { at[el.id] = Math.round(el.getBoundingClientRect().top + window.scrollY); });
      window.parent.postMessage({ height: document.documentElement.scrollHeight, anchors: at }, '*');
    };
    send(); setTimeout(send, 300); setTimeout(send, 1200);
  }

  window.SITE = { art: art };
  function init() { header(); footer(); art(); reportHeight(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
