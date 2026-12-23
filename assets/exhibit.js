/* "When should we ask AI to do the work?" One request, three consequences.
   Hypothetical examples, not research findings. ?op=summarize|reconstruct|objection selects the request. */
(function () {
  'use strict';
  var OPS = [
    ['summarize', 'Summarize these sources'],
    ['reconstruct', 'Reconstruct this argument'],
    ['objection', 'Identify the strongest objection']
  ];
  var CONTEXTS = ['Preparing to teach', 'Learning philosophy', 'Evaluating a proposal'];
  var CASES = {
    summarize: [
      'An instructor checks the summary and uses it to draft a reading guide.',
      'A student compares the summary with their own. What did each leave out?',
      'A committee member checks whether the summary includes the assumptions behind a budget projection.'
    ],
    reconstruct: [
      'An instructor uses the reconstruction to prepare a lesson.',
      'Reconstructing the argument is precisely what the student needs to learn.',
      'A committee member examines the reasoning behind a recommendation.'
    ],
    objection: [
      'An instructor uses the objection to start a discussion.',
      'If AI chooses the objection, the student loses the chance to decide which objection is strongest.',
      'A committee member considers whether the proposal addresses the objection.'
    ]
  };

  function render(host, op) {
    host.querySelectorAll('.chip').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-op') === op ? 'true' : 'false'); });
    host.querySelector('.cases').innerHTML = CONTEXTS.map(function (c, i) {
      return '<div class="case-col"><h3>' + c + '</h3><p>' + CASES[op][i] + '</p></div>';
    }).join('');
  }

  function init() {
    var host = document.querySelector('[data-exhibit]');
    if (!host) return;
    var start = new URLSearchParams(location.search).get('op');
    if (!CASES[start]) start = 'reconstruct';
    host.querySelector('.ops').innerHTML = OPS.map(function (o) {
      return '<button class="chip" type="button" data-op="' + o[0] + '" aria-pressed="false">' + o[1] + '</button>';
    }).join('');
    host.querySelectorAll('.chip').forEach(function (b) { b.addEventListener('click', function () { render(host, b.getAttribute('data-op')); }); });
    render(host, start);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
