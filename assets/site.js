/* Shared behavior: the header, the footer, any illustrations and the screenshot frame. No network requests. */
(function () {
  'use strict';
  var SECTION = { 'euthyphro.html': 'reading-desk.html' };   // a page inside a section marks that section in the menu
  var NAV = [['index.html', 'Home'], ['reading-desk.html', 'Teaching &amp; Learning'], ['governance.html', 'University Service'], ['research.html', 'Research'], ['about.html', 'About']];
  // the compact mark, so public pages need no illustration library
  var MARK = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"64\" height=\"40\" viewBox=\"0 0 64 40\" role=\"img\" aria-label=\"Mark: a circle, a square and a triangle on one line\"><title>Mark: a circle, a square and a triangle on one line</title><path d=\"M6 30L58 30\" stroke=\"#1e2430\" stroke-width=\"2.5\" stroke-linecap=\"round\" fill=\"none\" /><circle cx=\"15\" cy=\"21\" r=\"8\" fill=\"#ffffff\" stroke=\"#1e2430\" stroke-width=\"2.5\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><rect x=\"25.5\" y=\"13.5\" width=\"15\" height=\"15\" rx=\"2\" fill=\"#1e2430\" stroke=\"none\"/><path d=\"M44.5 29l7-13.5 7 13.5z\" fill=\"#ffffff\" stroke=\"#1e2430\" stroke-width=\"2.5\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><circle cx=\"33\" cy=\"35\" r=\"3.6\" fill=\"#cf9a38\" stroke=\"#1e2430\" stroke-width=\"1.8\"/></svg>";

  function header() {
    var host = document.querySelector('[data-header]');
    if (!host) return;
    var here = (location.pathname.split('/').pop() || 'index.html');
    var home = here === 'index.html';   // the homepage carries the name in its opening, so its bar holds only the menu
    host.innerHTML =
      '<a class="skip" href="#main">Skip to content</a>' +
      '<div class="top' + (home ? ' bare' : '') + '"><div class="wrap">' +
      (home ? '' : '<a class="brand" href="index.html" aria-label="Responsible AI at the U, home">' + ((window.ART && window.ART.mark) || MARK) +
      '<span><b>Responsible AI at the U</b><span>Teaching, Learning and University Service with Google Workspace</span></span></a>') +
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
      '<p>A research initiative of the <a href="https://umn-morris-rai.github.io/">UMN-Morris Responsible AI Lab</a>. Does not represent official positions of the University of Minnesota. Not affiliated with, sponsored by or endorsed by Google.</p>' +
      '<p class="small-print">Google, Google Workspace and Gemini are trademarks of Google LLC.</p></div>' +
      '<div><nav class="fnav" aria-label="Footer">' + NAV.map(function (n) { return '<a href="' + n[0] + '">' + n[1] + '</a>'; }).join('') + '</nav>' +
      '</div>' +
      '</div></footer>';
  }

  /* <span data-art="parts.forms"></span> → the inline SVG from the illustration library, where a page loads it */
  function art() {
    if (!window.ART) return;
    Array.prototype.forEach.call(document.querySelectorAll('[data-art]'), function (el) {
      var path = el.getAttribute('data-art').split('.'), v = window.ART;
      path.forEach(function (k) { v = v && v[k]; });
      if (typeof v === 'string') { el.innerHTML = v; if (el.hasAttribute('data-decorative')) { var s = el.querySelector('svg'); s.setAttribute('aria-hidden', 'true'); s.removeAttribute('role'); } }
    });
  }

  /* When shown inside a frame (for screenshots), report the page height. */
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
