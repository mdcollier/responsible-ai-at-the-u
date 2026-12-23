/* The Assembly Yard's connection kinds and achievement rule. No DOM.
   Built on the core logic (ay-core.js) and the screened inventory.

   The rule, in one sentence: count the different tools joined into one assembly by connections that are
   documented, or carried by a person; people and lines that need investigation or are not supported don't count. */
(function (root) {
  'use strict';
  var AY = root.AY;

  var KINDS = {
    auto:        { label: 'Moves by itself',     credit: true,  meaning: 'Documented: once the parts are linked, information passes without a person.' },
    once:        { label: 'Set up once',         credit: true,  meaning: 'Documented, but someone configures it first: a link, an embed or a script. A link points the way; nothing else passes.' },
    carry:       { label: 'Someone carries it',  credit: true,  meaning: 'A person copies or moves something from one part to the other.' },
    decide:      { label: 'Someone decides',     credit: true,  meaning: 'A person selects, judges or acts on what passes.' },
    unsupported: { label: 'Not supported',       credit: false, meaning: 'As documented, the products offer no way to do this.' },
    investigate: { label: 'Needs investigation', credit: false, meaning: 'Unknown or hypothetical: worth exploring, but not yet a working connection.' }
  };
  var ORDER = ['auto', 'once', 'carry', 'decide', 'unsupported', 'investigate'];

  /** The kind of a wire, from the inventory's own classification (or the bench's explicit assumption). */
  function kind(w) {
    var i = AY.wireInfo(w);
    if (!i) return 'investigate';
    if (i.support === 'unsupported') return 'unsupported';
    if (i.support === 'unresolved') return 'investigate';
    if (i.human_step === 'judge' || i.human_step === 'curate') return 'decide';
    if (i.human_step === 'carry' || i.mechanism === 'manual_transfer' || i.mechanism === 'static_import') return 'carry';
    if (i.mechanism === 'human_mediated') return 'decide';
    if (i.mechanism === 'embed_or_link' || i.mechanism === 'programmable') return 'once';
    if (i.mechanism === 'automatic_sync' || i.mechanism === 'native_integration' || i.mechanism === 'live_reference') return 'auto';
    return 'investigate';
  }

  /** Score a bench state. Only credited wires between two tools (not people) join tools into an assembly.
      The score is the number of different tools in the largest assembly; duplicates of one tool count once. */
  function score(state) {
    var tools = state.parts.filter(function (p) { return !AY.isPerson(p.component); });
    var adj = {};
    tools.forEach(function (p) { adj[p.uid] = []; });
    var uncredited = 0;
    state.wires.forEach(function (w) {
      var a = AY.part(state, w.from), b = AY.part(state, w.to);
      if (!a || !b || AY.isPerson(a.component) || AY.isPerson(b.component)) return;
      if (!KINDS[kind(w)].credit) { uncredited += 1; return; }
      adj[a.uid].push(b.uid); adj[b.uid].push(a.uid);
    });
    var seen = {}, groups = [];
    tools.forEach(function (p) {
      if (seen[p.uid] || !adj[p.uid].length) return;
      var stack = [p.uid], kinds = {};
      seen[p.uid] = true;
      while (stack.length) {
        var u = stack.pop();
        kinds[AY.part(state, u).component] = true;
        adj[u].forEach(function (v) { if (!seen[v]) { seen[v] = true; stack.push(v); } });
      }
      groups.push(Object.keys(kinds).length);
    });
    groups.sort(function (x, y) { return y - x; });
    var count = groups.length ? groups[0] : 0;
    var level = count >= 4 ? 'star' : count === 3 ? 'inventor' : count === 2 ? 'builder' : null;
    return { count: count < 2 ? 0 : count, level: level, groups: groups.filter(function (g) { return g >= 2; }).length, uncredited: uncredited };
  }

  root.ASSEMBLY = { KINDS: KINDS, ORDER: ORDER, kind: kind, score: score };
})(window);
