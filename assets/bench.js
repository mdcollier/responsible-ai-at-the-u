/* The Assembly Yard workbench.
   A simple interface over the core logic (ay-core.js), the screened inventory (inventory.js)
   and the achievement rule in assembly.js. Every connection's kind comes from the inventory; a pair with no
   documented route is drawn as "Needs investigation" and does not count until someone decides a person carries it.
   Visitors can add, inspect, connect, disconnect, remove and replace tools; examples load only with confirmation
   when the bench holds the visitor's own work. ?demo=attempt-first|quotation|class-notes|star loads a state.
   No network requests. */
(function () {
  'use strict';
  var AY = window.AY, ART = window.ART, S = window.ASSEMBLY;
  var W = 920, H = 560, MW = 168, MH = 122, PD = 116;   // logical mat (landscape; portrait on phones), module and person-disc sizes
  var PORTRAIT = window.matchMedia && window.matchMedia('(max-width: 640px)').matches;
  if (PORTRAIT) { W = 480; H = 720; }
  var TRAY = [
    ['Workspace', ['forms', 'sheets', 'docs', 'slides', 'sites', 'calendar']],
    ['Gemini', ['gemini-notebook', 'gemini-app', 'gemini-side-panel', 'gems']],
    ['Course site', ['canvas']],
    ['People (not counted)', ['student', 'instructor']]
  ];
  var SLOTS = PORTRAIT ? [[30, 40], [282, 40], [30, 300], [282, 300], [30, 560], [282, 560], [156, 170], [156, 430]]
                       : [[60, 50], [380, 50], [700, 50], [60, 330], [380, 330], [700, 330], [220, 190], [540, 190]];
  var KINDS = S.KINDS;
  var SHORT = { conventional: 'Workspace', ai: 'Gemini', platform: 'Course site', automation: 'Automation' };
  var FAM = { conventional: 'Google Workspace', ai: 'Gemini', platform: 'Course site', automation: 'Automation', person: 'A person' };
  var LEVELS = [[2, 'builder', 'Builder'], [3, 'inventor', 'Inventor'], [4, 'star', 'Assembly Star']];

  /* Examples, by what students should learn. Each loads only connections the inventory documents (or a person's act).
     The fuller analysis (enforcement, removal, single-tool alternatives) stays in the research documentation. */
  var EXAMPLES = [
    { id: 'attempt-first', title: 'Attempt first', objective: 'Commit to a position before asking for help',
      summary: 'Students state a position and give a reason before asking AI for help.',
      tools: [['forms', 'Collects the student’s initial attempt.'], ['sheets', 'Records the attempts.'], ['gemini-notebook', 'Provides philosophical assistance.']],
      limitation: 'Students can still open the notebook directly.',
      question: 'Could a teaching contract accomplish the same thing?',
      parts: [['student', [40, 222], [60, 40]], ['forms', [260, 210], [282, 52]], ['sheets', [600, 50], [30, 380]], ['gemini-notebook', [600, 380], [282, 380]]],
      wires: [['student', 'forms', { custom: 'act' }], ['forms', 'sheets', { ref: 'M17' }], ['forms', 'gemini-notebook', { ref: 'M18' }]] },
    { id: 'quotation', title: 'Check a quotation', objective: 'Learn what a citation does and does not show',
      summary: 'Students check that a quotation the tutor cites appears in the text, then judge whether it supports the claim.',
      tools: [['gemini-notebook', 'Supplies a quotation with its location.'], ['sheets', 'Checks whether the quotation appears in the text.']],
      limitation: 'A match shows that the words appear in the text, not that they support the claim.',
      question: 'Could students simply search the text themselves?',
      parts: [['gemini-notebook', [300, 60], [156, 60]], ['student', [80, 330], [40, 380]], ['sheets', [600, 330], [282, 380]]],
      wires: [['gemini-notebook', 'student', { ref: 'M13' }], ['gemini-notebook', 'sheets', { ref: 'M25' }]] },
    { id: 'class-notes', title: 'A classroom-aware tutor', objective: 'Get help that reflects what happened in class',
      summary: 'The tutor draws on a document the instructor updates after each class.',
      tools: [['docs', 'Holds the instructor’s notes on each class.'], ['gemini-notebook', 'Uses the notes as a source when it helps students.']],
      limitation: 'Whether changes to the document change how the tutor responds is untested.',
      question: 'Could editing the notebook’s instructions after each class do the same?',
      parts: [['instructor', [30, 200], [40, 40]], ['docs', [220, 210], [282, 52]], ['gemini-notebook', [520, 210], [282, 330]], ['student', [770, 200], [60, 340]]],
      wires: [['instructor', 'docs', { custom: 'act' }], ['docs', 'gemini-notebook', { ref: 'M01' }], ['gemini-notebook', 'student', { ref: 'M13' }]] }
  ];
  function example(id) { return EXAMPLES.filter(function (e) { return e.id === id; })[0] || null; }

  var state, sel = null, selWire = null, host, mat, svg, hint, info, meter, scale = 1;
  var current = null, touched = false, recheck = null;

  function comp(id) { return AY.component(id); }
  function isPerson(id) { return AY.isPerson(id); }
  function famClass(id) { var c = comp(id); return 'fam-' + (c ? c.family : 'conventional'); }
  function esc(s) { return AY.escape(s); }
  function size(p) { return isPerson(p.component) ? [PD, PD + 26] : [MW, MH]; }
  function name(uid) { var p = AY.part(state, uid); return p ? comp(p.component).name : ''; }
  function kindOf(w) { return S.kind(w); }
  function wireBetween(a, b) {
    return state.wires.filter(function (w) { return (w.from === a && w.to === b) || (w.from === b && w.to === a); })[0] || null;
  }
  // The inventory record keeps its own spelling; the site displays American English.
  function us(t) { return (t || '').replace(/\bLabour\b/g, 'Labor').replace(/\blabour\b/g, 'labor').replace(/nrolment/g, 'nrollment'); }

  /* ---------- actions ---------- */
  function place(id, x, y) {
    if (x == null) {
      var used = state.parts.map(function (p) { return p.x + ',' + p.y; });
      var slot = SLOTS.filter(function (s) { return used.indexOf(s[0] + ',' + s[1]) < 0; })[0] || [40 + (state.parts.length * 37) % 700, 40 + (state.parts.length * 53) % 380];
      x = slot[0]; y = slot[1];
    }
    var p = AY.addPart(state, id, 0, 0);
    var s = size(p);
    p.x = Math.max(0, Math.min(W - s[0], x)); p.y = Math.max(0, Math.min(H - s[1], y));
    return p;
  }
  /* Make the best wire between two parts: a supported inventory route first (in the preferred direction, then the other),
     then any inventory route, then a person's act (if a person is involved) or an unresolved assumption. */
  function makeWire(aUid, bUid, preferReverse) {
    var a = AY.part(state, aUid), b = AY.part(state, bUid);
    var dirs = preferReverse ? [[bUid, b, aUid, a], [aUid, a, bUid, b]] : [[aUid, a, bUid, b], [bUid, b, aUid, a]];
    var all = [];
    dirs.forEach(function (d) { AY.connectionsBetween(d[1].component, d[3].component).forEach(function (c) { all.push([c, d[0], d[2]]); }); });
    var pick = all.filter(function (x) { return x[0].support === 'supported'; })[0] || all[0];
    if (pick) return AY.addWire(state, pick[1], pick[2], { ref: pick[0].id });
    return AY.addWire(state, preferReverse ? bUid : aUid, preferReverse ? aUid : bUid, { custom: (isPerson(a.component) || isPerson(b.component)) ? 'act' : 'unresolved' });
  }
  function describe(w) {
    var k = kindOf(w), fa = name(w.from), fb = name(w.to);
    return k === 'investigate' ? 'No documented route from ' + fa + ' to ' + fb + ': it needs investigation and doesn’t count yet.'
      : k === 'unsupported' ? fa + ' → ' + fb + ': not supported, as documented. It doesn’t count.'
      : 'Connected ' + fa + ' → ' + fb + ': ' + KINDS[k].label.toLowerCase() + '.';
  }
  function connect(aUid, bUid) {
    var existing = wireBetween(aUid, bUid);
    if (existing) { selectWire(existing.uid); return; }
    var w = makeWire(aUid, bUid, false);
    touched = true; recheck = null;
    say(describe(w));
    sel = null; selectWire(w.uid);
  }
  function replacePart(uid, newComp) {
    var old = AY.part(state, uid);
    if (!old || !AY.component(newComp)) return;
    var oldName = comp(old.component).name;
    var links = state.wires.filter(function (w) { return w.from === uid || w.to === uid; }).map(function (w) { return { other: w.from === uid ? w.to : w.from, outgoing: w.from === uid }; });
    var x = old.x, y = old.y;
    AY.removePart(state, uid);
    var p = place(newComp, x, y);
    recheck = links.map(function (l) { return makeWire(p.uid, l.other, !l.outgoing).uid; });
    touched = true; sel = p.uid; selWire = null;
    var flagged = recheck.filter(function (wu) { var k = kindOf(AY.wire(state, wu)); return !KINDS[k].credit; }).length;
    say('Replaced ' + oldName + ' with ' + comp(newComp).name + '. ' + (recheck.length ? recheck.length + (recheck.length === 1 ? ' connection' : ' connections') + ' rechecked' + (flagged ? '; ' + flagged + ' no longer ' + (flagged === 1 ? 'counts' : 'count') + '.' : '.') : 'It had no connections.'));
    showPart(p.uid); draw(); focusPart(p.uid);
  }
  var DOCS = { documented: 'Documented by Google', announced: 'Announced by Google, not yet documented', undocumented: 'Not documented by Google', conflicting: 'Google’s documentation conflicts' };
  function lc1(t) { return t ? t.charAt(0).toLowerCase() + t.slice(1) : ''; }
  function status(i) {
    if (i.source !== 'inventory') return 'Your assumption, made on the bench; not in our inventory';
    return (DOCS[i.documentation] || 'Documentation unclear') + '; ' + lc1(AY.VERIFICATION[i.umn_verification] || 'not yet tested at UMN');
  }
  var HOW = {
    native_integration: 'Built into the two tools: once linked, it happens on its own.',
    automatic_sync: 'The second tool keeps a copy that refreshes from the first.',
    live_reference: 'The second tool shows the current version of the first.',
    embed_or_link: 'A link or an embedded view. It points people from one tool to the other; the content itself doesn’t move.',
    manual_transfer: 'A person copies it from one tool to the other.',
    human_mediated: 'A person reads one tool and decides what goes into the other.',
    static_import: 'A one-time copy that doesn’t update afterwards.',
    programmable: 'A script or automation, such as Apps Script, moves it.'
  };
  var WHEN = { live: ' It updates as things happen.', periodic: ' It refreshes from time to time, not instantly.', on_open: ' It updates when opened.', on_request: ' It updates when someone asks.', snapshot: ' It doesn’t update.' };
  var WHO = { none: 'No one, once it is set up.', carry: 'A person carries it across each time.', curate: 'A person chooses what to pass on.', judge: 'A person judges what passes.' };
  var SETUP = { none: 'None.', one_time: 'Set up once.', per_use: 'Done by hand each time.' };
  function clickPart(uid) {
    selWire = null;
    if (sel && sel !== uid) { connect(sel, uid); return; }
    if (sel === uid) { sel = null; say('Deselected.'); showInfo(); }
    else { sel = uid; recheck = null; say(name(uid) + ' selected. Now select the tool to connect it to.'); showPart(uid); }
    draw();
  }
  function selectWire(uid) { selWire = uid; sel = null; showWire(uid); draw(); }
  function removeSelected() {
    if (selWire) { AY.removeWire(state, selWire); selWire = null; say('Connection removed.'); }
    else if (sel) { var n = name(sel); AY.removePart(state, sel); sel = null; say(n + ' removed from the bench, with its connections.'); }
    touched = true; recheck = null;
    showInfo(); draw();
  }
  function say(t) { hint.textContent = t; }

  /* ---------- drawing ---------- */
  function anchor(p, toward) {
    var s = size(p), cx = p.x + s[0] / 2, cy = p.y + (isPerson(p.component) ? PD / 2 : s[1] / 2);
    var t = size(toward), tx = toward.x + t[0] / 2, ty = toward.y + t[1] / 2, dx = tx - cx, dy = ty - cy;
    if (Math.abs(dx) >= Math.abs(dy) * 0.9) return { x: dx > 0 ? p.x + s[0] : p.x, y: cy, h: true, d: dx > 0 ? 1 : -1 };
    return { x: cx, y: dy > 0 ? p.y + (isPerson(p.component) ? PD : s[1]) : p.y, h: false, d: dy > 0 ? 1 : -1 };
  }
  function path(a, b) {
    var k = Math.max(50, Math.min(160, Math.hypot(b.x - a.x, b.y - a.y) / 2));
    var c1 = a.h ? [a.x + a.d * k, a.y] : [a.x, a.y + a.d * k], c2 = b.h ? [b.x + b.d * k, b.y] : [b.x, b.y + b.d * k];
    return 'M' + a.x + ' ' + a.y + 'C' + c1 + ' ' + c2 + ' ' + b.x + ' ' + b.y;
  }
  function badge(kind, x, y) {
    var g = '';
    if (kind === 'decide') g = '<circle cx="0" cy="0" r="13" fill="#fff" stroke="#1e2430" stroke-width="2.5"/><circle cx="0" cy="-3.5" r="4" fill="#1e2430"/><path d="M-7 8q7-9 14 0z" fill="#1e2430"/>';
    if (kind === 'investigate') g = '<circle cx="0" cy="0" r="13" fill="#f8eed8" stroke="#1e2430" stroke-width="2.5"/><text x="0" y="6" text-anchor="middle" font-family="Avenir Next,Arial,sans-serif" font-weight="700" font-size="17" fill="#1e2430">?</text>';
    if (kind === 'unsupported') g = '<circle cx="0" cy="0" r="13" fill="#f8e8df" stroke="#a64a27" stroke-width="2.5"/><path d="M-5 -5l10 10M5 -5l-10 10" stroke="#a64a27" stroke-width="3" stroke-linecap="round"/>';
    if (kind === 'once') g = '<circle cx="0" cy="0" r="11" fill="#fff" stroke="#1e2430" stroke-width="2"/><path d="M-5 5l6.5-6.5" stroke="#1e2430" stroke-width="2.6" stroke-linecap="round"/><path d="M1 -5.6a3.6 3.6 0 1 0 4.6 4.6l-2.6-.2-1.8-1.8z" fill="#1e2430"/>';
    return g ? '<g transform="translate(' + x + ' ' + y + ')">' + g + '</g>' : '';
  }
  function draw() { drawWires(); drawModules(); drawMeter(); }
  function drawWires() {
    var out = '<defs><marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth="13" markerHeight="13" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#1e2430"/></marker></defs>';
    state.wires.forEach(function (w) {
      var a = AY.part(state, w.from), b = AY.part(state, w.to);
      if (!a || !b) return;
      var pa = anchor(a, b), pb = anchor(b, a), d = path(pa, pb), k = kindOf(w), on = w.uid === selWire;
      var style = { auto: 'stroke-width="5"', once: 'stroke-width="3.5"', carry: 'stroke-width="6" stroke-dasharray="0.1 11" stroke-linecap="round"', decide: 'stroke-width="6" stroke-dasharray="0.1 11" stroke-linecap="round"', unsupported: 'stroke-width="3" stroke-dasharray="9 7"', investigate: 'stroke-width="3" stroke-dasharray="4 6"' }[k];
      var color = k === 'unsupported' ? '#a64a27' : '#1e2430';
      out += '<g class="wire' + (on ? ' on' : '') + '" data-wire="' + w.uid + '" tabindex="0" role="button" aria-pressed="' + (on ? 'true' : 'false') + '" aria-label="Connection from ' + esc(name(w.from)) + ' to ' + esc(name(w.to)) + ': ' + esc(KINDS[k].label) + (KINDS[k].credit ? '' : ', does not count') + '">';
      out += '<path d="' + d + '" stroke="transparent" stroke-width="22" fill="none"/>';
      if (on) out += '<path d="' + d + '" stroke="#cf9a38" stroke-width="16" fill="none" stroke-linecap="round" opacity=".6"/>';
      if (k === 'auto') out += '<path d="' + d + '" stroke="#1e2430" stroke-width="9" fill="none" stroke-linecap="round"/><path d="' + d + '" stroke="#3b4190" ' + style + ' fill="none" stroke-linecap="round" marker-end="url(#arr)"/>';
      else out += '<path d="' + d + '" stroke="' + color + '" ' + style + ' fill="none" marker-end="url(#arr)"/>';
      out += badge(k, (pa.x + pb.x) / 2, (pa.y + pb.y) / 2);
      out += '</g>';
    });
    svg.innerHTML = out;
    Array.prototype.forEach.call(svg.querySelectorAll('[data-wire]'), function (g) {
      g.addEventListener('click', function () { selectWire(g.getAttribute('data-wire')); focusWire(g.getAttribute('data-wire')); });
      g.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectWire(g.getAttribute('data-wire')); focusWire(g.getAttribute('data-wire')); }
        if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); selWire = g.getAttribute('data-wire'); removeSelected(); }
      });
    });
  }
  function drawModules() {
    Array.prototype.forEach.call(mat.querySelectorAll('.module'), function (m) { m.remove(); });
    var em = mat.querySelector('.empty-msg');
    if (!state.parts.length && !em) mat.insertAdjacentHTML('beforeend', '<div class="empty-msg" aria-hidden="true"><div><b>What will you build?</b><span>Choose an example or add two tools from the parts above.</span></div></div>');
    if (state.parts.length && em) em.remove();
    var sw = selWire ? AY.wire(state, selWire) : null;
    state.parts.forEach(function (p) {
      var c = comp(p.component), person = isPerson(p.component);
      var end = sw ? (sw.from === p.uid ? 'From' : sw.to === p.uid ? 'To' : '') : '';
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'module ' + famClass(p.component) + (person ? ' person' : '') + (sel === p.uid ? ' sel' : '') + (end ? ' end' : '');
      b.style.left = p.x + 'px'; b.style.top = p.y + 'px';
      b.setAttribute('data-uid', p.uid);
      b.setAttribute('aria-pressed', sel === p.uid ? 'true' : 'false');
      b.setAttribute('aria-label', c.name + (person ? ' (a person, not counted)' : '') + (end ? ', ' + end.toLowerCase() + ' end of the selected connection' : '') + '. Press to select or connect; arrow keys move; Delete removes.');
      b.innerHTML = (person ? '' : '<span class="tape">' + esc(c.part) + ' · ' + esc(SHORT[c.family] || '') + '</span>') +
        (end ? '<span class="end-tag" aria-hidden="true">' + end + '</span>' : '') +
        '<span class="pic">' + (ART.parts[p.component] || ART.parts.wish) + '</span><span class="nm">' + esc(c.name) + '</span>' +
        (person ? '<span class="nc">not counted</span>' : '<i class="pin l"></i><i class="pin r"></i>');
      mat.appendChild(b);
      bindModule(b, p);
    });
  }
  function drawMeter() {
    var sc = S.score(state), n = sc.count;
    meter.querySelector('.count').textContent = n;
    var notes = [];
    if (sc.groups > 1) notes.push('Separate groups don’t add up: only the largest counts.');
    if (sc.uncredited) notes.push('Lines that need investigation or aren’t supported don’t count yet.');
    meter.querySelector('.meter-note').innerHTML = notes.map(function (t) { return '<span>' + t + '</span>'; }).join('');
    var reached = null;
    LEVELS.forEach(function (l) {
      var el = meter.querySelector('[data-level="' + l[1] + '"]'), was = el.classList.contains('lit'), lit = n >= l[0];
      el.classList.toggle('lit', lit);
      if (lit && !was) el.classList.add('pop');
      if (lit) reached = l[2];
    });
    meter.querySelector('.level').textContent = reached || '';
    // the text version tracks every change
    var tools = state.parts.map(function (p) { return '<li>' + esc(comp(p.component).name) + (isPerson(p.component) ? ' (a person, not counted)' : '') + (sel === p.uid ? ' (selected)' : '') + '</li>'; }).join('');
    var wires = state.wires.map(function (w) { var k = kindOf(w); return '<li>' + esc(name(w.from)) + ' → ' + esc(name(w.to)) + ': ' + esc(KINDS[k].label) + (KINDS[k].credit ? '' : ' (does not count)') + (w.uid === selWire ? ' (selected)' : '') + '</li>'; }).join('');
    host.querySelector('.text-version .tv').innerHTML = state.parts.length
      ? '<p>Tools and people</p><ul>' + tools + '</ul><p>Connections</p><ul>' + (wires || '<li>None yet.</li>') + '</ul><p>' + n + ' tools in one assembly' + (reached ? ': ' + reached : '') + '.</p>'
      : '<p>The bench is empty.</p>';
    setTimeout(function () { Array.prototype.forEach.call(meter.querySelectorAll('.pop'), function (e) { e.classList.remove('pop'); }); }, 700);
  }

  function bindModule(b, p) {
    var start = null, moved = false;
    b.addEventListener('pointerdown', function (e) { start = { x: e.clientX, y: e.clientY, px: p.x, py: p.y }; moved = false; try { b.setPointerCapture(e.pointerId); } catch (err) { /* synthetic or lost pointer */ } });
    b.addEventListener('pointermove', function (e) {
      if (!start) return;
      var dx = (e.clientX - start.x) / scale, dy = (e.clientY - start.y) / scale;
      if (!moved && Math.hypot(dx, dy) < 5) return;
      moved = true;
      var s = size(p);
      p.x = Math.round(Math.max(0, Math.min(W - s[0], start.px + dx)) / 10) * 10;
      p.y = Math.round(Math.max(0, Math.min(H - s[1], start.py + dy)) / 10) * 10;
      b.style.left = p.x + 'px'; b.style.top = p.y + 'px';
      drawWires();
    });
    b.addEventListener('pointerup', function () { if (start && !moved) clickPart(p.uid); else if (moved) draw(); start = null; });
    b.addEventListener('keydown', function (e) {
      var step = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key];
      if (step) { e.preventDefault(); var s = size(p); p.x = Math.max(0, Math.min(W - s[0], p.x + step[0])); p.y = Math.max(0, Math.min(H - s[1], p.y + step[1])); draw(); focusPart(p.uid); }
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); clickPart(p.uid); focusPart(sel || p.uid); }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); sel = p.uid; selWire = null; removeSelected(); }
    });
  }
  function focusPart(uid) { var el = mat.querySelector('[data-uid="' + uid + '"]'); if (el) el.focus(); }
  function focusWire(uid) { var el = svg.querySelector('[data-wire="' + uid + '"]'); if (el) el.focus(); }

  /* ---------- the information panel ---------- */
  function showInfo() { info.innerHTML = ''; info.hidden = true; }
  function accessLine(c) {
    return { yes: 'Students at UMN: yes', no: 'Students at UMN: no (faculty and staff)', limited: 'Students at UMN: limited', 'add-on': 'A paid add-on', unknown: 'Students at UMN: check first' }[c.access && c.access.students] || '';
  }
  function showPart(uid) {
    var p = AY.part(state, uid), c = comp(p.component), person = isPerson(p.component);
    var swaps = [];
    TRAY.forEach(function (g) { g[1].forEach(function (id) { if (id !== p.component && isPerson(id) === person) swaps.push(id); }); });
    info.hidden = false;
    info.innerHTML = '<p class="eyebrow">Selected ' + (person ? 'person' : 'tool') + '</p><h3>' + esc(c.name) + '</h3><p>' + esc(c.summary || '') + '</p>' +
      (person ? '<p class="small muted">People go on the bench but are not counted toward achievements.</p>' : '<p class="small"><b>' + esc(accessLine(c)) + '</b></p>') +
      (recheck && recheck.length ? '<div class="rechecked"><p class="small"><b>Connections rechecked</b></p><ul>' + recheck.map(function (wu) {
        var w = AY.wire(state, wu); if (!w) return ''; var k = kindOf(w);
        return '<li class="' + (KINDS[k].credit ? '' : 'flag') + '">' + esc(name(w.from)) + ' → ' + esc(name(w.to)) + ': ' + esc(KINDS[k].label) + (KINDS[k].credit ? '' : ' (doesn’t count)') + '</li>';
      }).join('') + '</ul></div>' : '') +
      '<p class="small muted">Select another tool on the bench to connect it.</p>' +
      '<div class="swap"><label for="swap-' + uid + '">Replace with</label><select id="swap-' + uid + '"><option value="">Choose…</option>' +
      swaps.map(function (id) { return '<option value="' + id + '">' + esc(comp(id).name) + '</option>'; }).join('') + '</select><button class="btn" type="button" data-replace>Replace</button></div>' +
      '<button class="btn ghost" type="button" data-remove>Remove from the bench</button>';
    info.querySelector('[data-remove]').addEventListener('click', removeSelected);
    info.querySelector('[data-replace]').addEventListener('click', function () {
      var v = info.querySelector('select').value;
      if (v) replacePart(uid, v); else info.querySelector('select').focus();
    });
  }
  function alternatives(w) {
    var a = AY.part(state, w.from), b = AY.part(state, w.to), out = [];
    [[a, b, w.from, w.to], [b, a, w.to, w.from]].forEach(function (d) {
      AY.connectionsBetween(d[0].component, d[1].component).forEach(function (c) { if (c.id !== w.ref) out.push({ c: c, from: d[2], to: d[3] }); });
    });
    return out;
  }
  function showWire(uid) {
    var w = AY.wire(state, uid), i = AY.wireInfo(w), k = kindOf(w);
    var a = AY.part(state, w.from), b = AY.part(state, w.to), tools = !isPerson(a.component) && !isPerson(b.component);
    var watch = us((i.failure_modes && i.failure_modes[0]) || i.implications || '');
    var who = isPerson(a.component) || isPerson(b.component) ? 'The ' + comp((isPerson(a.component) ? a : b).component).name.toLowerCase() + ' acts on it.' : (WHO[i.human_step] || 'Unknown.');
    var alts = alternatives(w);
    info.hidden = false;
    info.innerHTML = '<p class="eyebrow">Selected connection</p><div class="legend-mini">' + ART.wires[k] + '<b>' + esc(KINDS[k].label) + '</b></div>' +
      '<h3>' + esc(i.source === 'inventory' ? i.label : name(w.from) + ' → ' + name(w.to)) + '</h3>' +
      '<div class="how"><dl>' +
      '<dt>Direction</dt><dd>' + esc(i.direction === 'two_way' ? 'Both ways between ' + name(w.from) + ' and ' + name(w.to) + '.' : 'From ' + name(w.from) + ' to ' + name(w.to) + '.') + '</dd>' +
      '<dt>What moves</dt><dd>' + esc(i.information || '—') + '</dd>' +
      '<dt>How it gets there</dt><dd>' + esc((HOW[i.mechanism] || KINDS[k].meaning) + (WHEN[i.updates] || '')) + '</dd>' +
      '<dt>Who acts</dt><dd>' + esc(who) + '</dd>' +
      '<dt>Setup</dt><dd>' + esc(SETUP[i.setup] || 'Unknown.') + '</dd>' +
      '<dt>Evidence</dt><dd>' + esc(k === 'unsupported' ? 'As documented, this is not supported.' : k === 'investigate' && i.source === 'inventory' ? 'Unresolved: not documented either way. ' + status(i) + '.' : status(i) + '.') + '</dd>' +
      (watch ? '<dt>Watch for</dt><dd>' + esc(watch) + '</dd>' : '') + '</dl></div>' +
      '<p class="small"><b>' + (tools ? (KINDS[k].credit ? 'Counts toward achievements.' : 'Doesn’t count yet.') : 'A person’s step: shown, not counted.') + '</b></p>' +
      (alts.length ? '<details class="alts"><summary>Other ways to connect these tools (' + alts.length + ')</summary><ul>' + alts.map(function (x, n) {
        var kk = S.kind({ ref: x.c.id });
        return '<li><button class="linkish" type="button" data-alt="' + n + '">' + esc(x.c.label) + '</button> <span class="muted">(' + esc(KINDS[kk].label.toLowerCase()) + ')</span></li>';
      }).join('') + '</ul></details>' : '') +
      (tools && !KINDS[k].credit ? '<button class="btn" type="button" data-carry>A person would carry it across</button>' : '') +
      '<button class="btn ghost" type="button" data-remove>Remove this connection</button>';
    info.querySelector('[data-remove]').addEventListener('click', removeSelected);
    Array.prototype.forEach.call(info.querySelectorAll('[data-alt]'), function (btn) {
      btn.addEventListener('click', function () {
        var x = alts[+btn.getAttribute('data-alt')];
        w.from = x.from; w.to = x.to; w.ref = x.c.id; w.custom = null;
        touched = true;
        say(describe(w));
        selectWire(w.uid); focusWire(w.uid);
      });
    });
    var c = info.querySelector('[data-carry]');
    if (c) c.addEventListener('click', function () {
      w.ref = null; w.custom = 'person'; touched = true;
      say('Changed to a hand-carried step. It counts now: in the reflection, say who carries what.');
      selectWire(w.uid);
    });
  }

  /* ---------- examples ---------- */
  function load(id) {
    state = AY.newState(); sel = null; selWire = null; recheck = null; touched = false;
    var ex = example(id), panel = host.querySelector('.example');
    current = ex ? id : null;
    if (ex) {
      var uids = {};
      ex.parts.forEach(function (q) { var xy = PORTRAIT ? q[2] : q[1]; uids[q[0]] = place(q[0], xy[0], xy[1]).uid; });
      ex.wires.forEach(function (x) { AY.addWire(state, uids[x[0]], uids[x[1]], x[2]); });
      showExample(ex);
      var n = S.score(state).count;
      say('Example loaded: ' + ex.title + '. ' + (n === 2 ? 'Two' : n === 3 ? 'Three' : String(n)) + ' tools in one assembly.');
    } else if (id === 'star') {
      var r = PORTRAIT ? [[30, 40], [282, 40], [282, 340], [282, 560], [50, 350]] : [[40, 60], [330, 60], [330, 360], [660, 360], [60, 340]];
      var a = place('forms', r[0][0], r[0][1]), b = place('sheets', r[1][0], r[1][1]), c = place('docs', r[2][0], r[2][1]), d = place('gemini-notebook', r[3][0], r[3][1]), t = place('instructor', r[4][0], r[4][1]);
      AY.addWire(state, a.uid, b.uid, { ref: 'M17' });
      AY.addWire(state, b.uid, c.uid, { ref: 'M26' });
      AY.addWire(state, c.uid, d.uid, { ref: 'M01' });
      AY.addWire(state, t.uid, c.uid, { custom: 'act' });
      panel.hidden = true;
      say('Four tools in one assembly: Assembly Star.');
    } else {
      panel.hidden = true;
      say('');
    }
    Array.prototype.forEach.call(document.querySelectorAll('[data-example]'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-example') === current ? 'true' : 'false'); });
    showInfo(); draw();
  }
  function requestExample(id) {
    id = id || 'attempt-first';
    if (!state.parts.length || !touched) { load(id); return; }
    var ex = example(id);
    info.hidden = false;
    info.innerHTML = '<div class="confirm" role="alert"><b>Replace your bench?</b> Loading “' + esc(ex.title) + '” removes the tools you have placed.' +
      '<div class="acts"><button class="btn primary" type="button" data-confirm-replace>Load the example</button><button class="btn" type="button" data-keep>Keep my bench</button></div></div>';
    info.querySelector('[data-confirm-replace]').addEventListener('click', function () { load(id); });
    info.querySelector('[data-keep]').addEventListener('click', function () { showInfo(); say('Your bench is unchanged.'); });
    info.querySelector('[data-keep]').focus();
  }
  function addTool(id) {
    var p = place(id);
    touched = true; recheck = null;
    say('Added ' + comp(p.component).name + '.');
    draw(); focusPart(p.uid);
    return p;
  }
  function showExample(ex) {
    var panel = host.querySelector('.example');
    panel.innerHTML = '<div><p class="eyebrow">Example on the bench</p><h3>' + esc(ex.title) + '</h3><p>' + esc(ex.summary) + '</p></div>' +
      '<table><thead><tr><th scope="col">Tool</th><th scope="col">Contribution</th></tr></thead><tbody>' +
      ex.tools.map(function (t) { return '<tr><th scope="row">' + esc(comp(t[0]).name) + '</th><td>' + esc(t[1]) + '</td></tr>'; }).join('') + '</tbody></table>' +
      '<div><p class="eyebrow">Design limitation</p><p>' + esc(ex.limitation) + '</p><p class="q">' + esc(ex.question) + '</p><p class="small muted" style="margin:0"><i>Proposed design. Untested.</i></p></div>';
    panel.hidden = false;
  }

  /* ---------- the parts: add from the tray, or inspect first ---------- */
  function openPart(id, opener) {
    var dlg = document.getElementById('part-info'), c = comp(id);
    if (!dlg) return;
    var cap = function (t) { return t ? t.charAt(0).toUpperCase() + t.slice(1) + (/[.!?]$/.test(t) ? '' : '.') : ''; };
    var links = AY.inventory().connections.filter(function (k) { return (k.from === id || k.to === id) && k.from !== k.to && k.support === 'supported'; }).slice(0, 4);
    document.getElementById('pi-art').innerHTML = ART.parts[id];
    document.getElementById('pi-tag').textContent = FAM[c.family] || '';
    document.getElementById('pi-title').textContent = c.name;
    document.getElementById('pi-body').innerHTML =
      '<dt>What it does</dt><dd>' + esc(c.summary) + '</dd>' +
      ((c.functions || [])[0] ? '<dt>' + (isPerson(id) ? 'On the bench' : 'One use in teaching') + '</dt><dd>' + esc(cap(us(c.functions[0]))) + '</dd>' : '') +
      (links.length ? '<dt>Connects to</dt><dd><ul>' + links.map(function (k) { return '<li>' + esc(k.label) + ' <span class="muted">(' + esc(KINDS[S.kind({ ref: k.id })].label.toLowerCase()) + ')</span></li>'; }).join('') + '</ul></dd>' : '') +
      ((c.limitations || [])[0] ? '<dt>Watch for</dt><dd>' + esc(us(c.limitations[0])) + '</dd>' : '');
    dlg.dataset.part = id; dlg._opener = opener || null;
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    document.getElementById('pi-add').focus();
  }
  function closePart() {
    var dlg = document.getElementById('part-info');
    if (dlg.open && dlg.close) dlg.close(); else dlg.removeAttribute('open');
    if (dlg._opener) dlg._opener.focus();
  }

  /* ---------- layout ---------- */
  function fit() {
    var wrap = host.querySelector('.mat-wrap'), w = wrap.clientWidth;
    scale = Math.min(1, w / W);
    mat.style.transform = 'scale(' + scale + ')';
    wrap.style.height = Math.ceil(H * scale) + 'px';
  }

  function init() {
    host = document.querySelector('[data-bench]');
    if (!host || !AY || !window.AY_INVENTORY) return;
    mat = host.querySelector('.mat'); svg = host.querySelector('.wires'); hint = host.querySelector('.hint'); info = host.querySelector('.info'); meter = host.querySelector('.meter');
    mat.style.width = W + 'px'; mat.style.height = H + 'px';
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    var chooser = document.querySelector('[data-examples]');
    if (chooser) chooser.innerHTML = EXAMPLES.map(function (e) {
      return '<button class="ex-btn" type="button" data-example="' + e.id + '" aria-pressed="false"><b>' + esc(e.title) + '</b><span>' + esc(e.objective) + '</span></button>';
    }).join('');
    host.querySelector('.tray-list').innerHTML = TRAY.map(function (g) {
      return '<div class="tray-group" role="group" aria-label="' + g[0] + '"><p class="tray-h" aria-hidden="true">' + g[0] + '</p>' + g[1].map(function (id) {
        var c = comp(id);
        return '<span class="tray-item ' + famClass(id) + '"><button class="tray-part" type="button" data-add="' + id + '" aria-label="Add ' + esc(c.name) + ' to the bench"><span class="pic">' + ART.parts[id] + '</span><span>' + esc(c.name) + '</span></button>' +
          '<button class="tray-about" type="button" data-about="' + id + '" aria-haspopup="dialog" aria-label="About ' + esc(c.name) + '"><span aria-hidden="true">i</span></button></span>';
      }).join('') + '</div>';
    }).join('');
    Array.prototype.forEach.call(host.querySelectorAll('[data-add]'), function (b) { b.addEventListener('click', function () { addTool(b.getAttribute('data-add')); }); });
    Array.prototype.forEach.call(host.querySelectorAll('[data-about]'), function (b) { b.addEventListener('click', function () { openPart(b.getAttribute('data-about'), b); }); });
    var dlg = document.getElementById('part-info');
    if (dlg) {
      document.getElementById('pi-close').addEventListener('click', closePart);
      dlg.addEventListener('cancel', function () { var o = dlg._opener; if (o) setTimeout(function () { o.focus(); }, 0); });
      document.getElementById('pi-add').addEventListener('click', function () {
        var id = dlg.dataset.part; dlg._opener = null;
        if (dlg.open && dlg.close) dlg.close(); else dlg.removeAttribute('open');
        addTool(id);
      });
    }
    meter.querySelector('.badges').innerHTML = LEVELS.map(function (l) { return '<span data-level="' + l[1] + '" title="' + l[2] + ': ' + l[0] + (l[0] === 4 ? ' or more' : '') + ' tools in one assembly">' + ART.badges[l[1]] + '</span>'; }).join('');
    Array.prototype.forEach.call(document.querySelectorAll('[data-example]'), function (b) {
      b.addEventListener('click', function () { requestExample(b.getAttribute('data-example')); });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-load]'), function (a) {
      a.addEventListener('click', function () { requestExample(a.getAttribute('data-load')); });
    });
    host.querySelector('[data-clear]').addEventListener('click', function () { load(null); say('The bench is clear.'); });
    var leg = function (keys) { return keys.map(function (k) { return '<span>' + ART.wires[k] + ART.legend[k] + '</span>'; }).join(''); };
    host.querySelector('#legend-count').innerHTML = leg(['auto', 'once', 'carry', 'decide']);
    host.querySelector('#legend-nocount').innerHTML = leg(['investigate', 'unsupported']);
    window.BENCH = { requestExample: requestExample, add: addTool, replace: replacePart, focusTray: function () { var b = host.querySelector('[data-add]'); if (b) b.focus(); } };
    window.addEventListener('resize', fit);
    fit();
    var demo = new URLSearchParams(location.search).get('demo');
    load(example(demo) || demo === 'star' ? demo : null);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
