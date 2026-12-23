/* The Assembly Yard — core logic (no DOM). Every technical claim comes from window.AY_INVENTORY,
   the screened export of the research inventory. Nothing here makes a network request. */
(function (root) {
  'use strict';
  var AY = root.AY = root.AY || {};
  AY.SCHEMA = 'assembly-yard/bench@1';

  /* ---------- Inventory access ---------- */
  var cache = null;
  AY.inventory = function () {
    if (!root.AY_INVENTORY) throw new Error('Inventory not loaded (data/inventory.js).');
    return root.AY_INVENTORY;
  };
  AY.index = function () {
    var inv = AY.inventory();
    if (cache && cache.inv === inv) return cache;
    var by = function (list) { var o = {}; list.forEach(function (x) { o[x.id] = x; }); return o; };
    cache = { inv: inv, comp: by(inv.components), conn: by(inv.connections), src: by(inv.sources), app: by(inv.applications) };
    return cache;
  };
  AY.component = function (id) { return AY.index().comp[id] || null; };
  AY.connection = function (id) { return AY.index().conn[id] || null; };
  AY.source = function (id) { return AY.index().src[id] || null; };
  AY.application = function (id) { return AY.index().app[id] || null; };

  /* ---------- Vocabulary ---------- */
  AY.FAMILY = {
    person: 'Person', ai: 'AI part', conventional: 'Workspace part', platform: 'Platform or adapter', automation: 'Automation or code'
  };
  AY.CATEGORY = {
    1: 'Confirmed at UMN', 2: 'Documented for Workspace for Education', 3: 'Documented; UMN availability unresolved',
    4: 'Announced or forthcoming', 5: 'Unavailable or unsupported', 6: 'Unknown: needs testing'
  };
  AY.ACCESS = { yes: 'Yes', no: 'No', limited: 'Limited', 'add-on': 'Paid add-on', unknown: 'Unknown' };
  AY.MECHANISM = {
    native_integration: 'Native integration', live_reference: 'Live reference', automatic_sync: 'Automatic synchronization',
    static_import: 'Static import or export', embed_or_link: 'Embed or link', manual_transfer: 'Manual transfer',
    human_mediated: 'Human-mediated', programmable: 'Programmable integration'
  };
  AY.SUPPORT = { supported: 'Supported (documented route)', unsupported: 'Unsupported (no documented route)', unresolved: 'Unresolved (unknown, not unsupported)' };
  AY.OPERATION = { automatic: 'Automatic', manual: 'Manual', on_request: 'On request', none: 'None' };
  AY.SETUP = { none: 'None', one_time: 'One-time setup', per_use: 'Each time' };
  AY.UPDATES = { live: 'Live', periodic: 'Periodic sync', on_open: 'When opened', on_request: 'On request', snapshot: 'Snapshot (no updates)', none: 'Nothing updates' };
  AY.HUMAN = { none: 'No human step', carry: 'A person carries it', curate: 'A person selects or curates', judge: 'A person judges' };
  AY.DOCUMENTATION = { documented: 'Documented', announced: 'Announced', undocumented: 'Undocumented', conflicting: 'Conflicting documentation', assumed: 'Assumed by the designer' };
  AY.VERIFICATION = { untested: 'Not yet tested at UMN', tested_pass: 'Tested at UMN: worked', tested_fail: 'Tested at UMN: failed' };
  AY.FUNCTIONS = {
    enforce: 'Enforces a procedure', support: 'Supports a judgment', perform: 'Performs a judgment', observe: 'Makes performance observable'
  };
  AY.CHECK = { none: 'No check', mechanical: 'Mechanical check', semantic: 'Semantic judgment' };
  AY.LEDGER = [
    ['student', 'What the student must do'],
    ['instructor', 'What the instructor must do'],
    ['ai', 'What the AI is permitted to do'],
    ['software', 'What conventional software does'],
    ['human_judgment', 'What remains open to human judgment'],
    ['enforced', 'What is structurally enforced'],
    ['instruction_dependent', 'What depends on the AI following instructions'],
    ['checkable', 'What can be checked independently'],
    ['success_evidence', 'What evidence would establish success']
  ];

  /* ---------- Wire key ---------- */
  // Each line style has one meaning. Unknown is never drawn as working or as unsupported.
  AY.LINES = {
    auto:        { label: 'Automatic', meaning: 'Automatic synchronization or native integration: information moves without a person.' },
    live:        { label: 'Live reference', meaning: 'The current version is read when needed.' },
    link:        { label: 'Link or embed', meaning: 'A pointer or a view. No information passes between the parts.' },
    person:      { label: 'A person carries it', meaning: 'Someone copies, selects or judges what passes. A cost, and sometimes a safeguard.' },
    static:      { label: 'Static import or export', meaning: 'A one-time copy. It goes stale when the original changes.' },
    code:        { label: 'Needs code or automation', meaning: 'Possible only with Apps Script or Workspace Studio.' },
    unresolved:  { label: 'Unresolved', meaning: 'Unknown, not unsupported. Needs a test before anyone relies on it.' },
    unsupported: { label: 'Unsupported', meaning: 'No documented route exists in the products and routes investigated.' }
  };
  AY.lineKind = function (w) {
    if (!w) return 'unresolved';
    if (w.support === 'unsupported') return 'unsupported';
    if (w.support === 'unresolved') return 'unresolved';
    switch (w.mechanism) {
      case 'automatic_sync': case 'native_integration': return w.human_step && w.human_step !== 'none' ? 'person' : 'auto';
      case 'live_reference': return 'live';
      case 'embed_or_link': return 'link';
      case 'manual_transfer': case 'human_mediated': return 'person';
      case 'static_import': return 'static';
      case 'programmable': return 'code';
      default: return 'unresolved';
    }
  };

  /* ---------- Connections between parts ---------- */
  AY.connectionsBetween = function (fromComp, toComp) {
    return AY.inventory().connections.filter(function (c) {
      return c.from === fromComp && c.to === toComp && !c.internal;
    });
  };
  AY.isPerson = function (compId) { var c = AY.component(compId); return !!c && c.family === 'person'; };
  AY.CUSTOM = {
    act: { label: 'A person acts on it (submits, reads, decides)', mechanism: 'human_mediated', support: 'supported', operation: 'manual', setup: 'none', direction: 'one_way', updates: 'none', human_step: 'judge', documentation: 'assumed', information: 'Whatever the person enters, reads or decides', implications: 'A human step: name who does it and what they judge.' },
    person: { label: 'A person carries it (copy, select, paste)', mechanism: 'manual_transfer', support: 'supported', operation: 'manual', setup: 'none', direction: 'one_way', updates: 'none', human_step: 'carry', documentation: 'assumed', information: 'What the person chooses to carry', implications: 'Labour and possible error; also a point where judgment can happen.' },
    link: { label: 'A link only (no information passes)', mechanism: 'embed_or_link', support: 'supported', operation: 'manual', setup: 'one_time', direction: 'one_way', updates: 'none', human_step: 'none', documentation: 'assumed', information: 'A pointer to the other part', implications: 'Sequences the visit; does not move information.' },
    unresolved: { label: 'A hoped-for automatic connection (undocumented)', mechanism: 'automatic_sync', support: 'unresolved', operation: 'automatic', setup: 'one_time', direction: 'one_way', updates: 'none', human_step: 'none', documentation: 'undocumented', information: 'Unknown', implications: 'No documented route was found. Design a test, or a human-mediated alternative.' }
  };
  /** Options a designer may choose for a wire from part type a to part type b. */
  AY.wireOptions = function (fromComp, toComp) {
    var opts = AY.connectionsBetween(fromComp, toComp).map(function (c) { return { ref: c.id, info: AY.wireInfo({ ref: c.id }) }; });
    var person = AY.isPerson(fromComp) || AY.isPerson(toComp);
    var custom = person ? ['act'] : ['person', 'link', 'unresolved'];
    custom.forEach(function (k) { opts.push({ custom: k, info: AY.wireInfo({ custom: k }) }); });
    return opts;
  };
  /** Normalized description of a wire: inventory facts for documented wires, explicit assumptions otherwise. */
  AY.wireInfo = function (wire) {
    if (wire && wire.ref) {
      var c = AY.connection(wire.ref);
      if (!c) return null;
      var out = Object.assign({ source: 'inventory' }, c);
      out.kind = AY.lineKind(c);
      return out;
    }
    var spec = AY.CUSTOM[wire && wire.custom] || AY.CUSTOM.unresolved;
    var o = Object.assign({ source: 'designer', id: null, sources: [], tests: [], failure_modes: [], availability: { category: 6, statement: 'Not in the inventory: an assumption made on the bench.' } }, spec);
    o.kind = AY.lineKind(o);
    return o;
  };

  /* ---------- Bench state ---------- */
  AY.newState = function () {
    var ledger = {};
    AY.LEDGER.forEach(function (l) { ledger[l[0]] = ''; });
    return { schema: AY.SCHEMA, title: '', objective: '', evaluation: '', parts: [], wires: [], ledger: ledger, next: 1 };
  };
  var nextId = function (state, prefix) { var id = prefix + state.next; state.next += 1; return id; };
  AY.addPart = function (state, compId, x, y) {
    if (!AY.component(compId)) throw new Error('Unknown part: ' + compId);
    var n = state.parts.length;
    var p = { uid: nextId(state, 'p'), component: compId, x: x != null ? x : 60 + (n % 4) * 230, y: y != null ? y : 60 + Math.floor(n / 4) * 150, removal: '', functions: [], check: 'none', note: '' };
    state.parts.push(p);
    return p;
  };
  AY.part = function (state, uid) { return state.parts.find(function (p) { return p.uid === uid; }) || null; };
  AY.wire = function (state, uid) { return state.wires.find(function (w) { return w.uid === uid; }) || null; };
  AY.removePart = function (state, uid) {
    state.parts = state.parts.filter(function (p) { return p.uid !== uid; });
    state.wires = state.wires.filter(function (w) { return w.from !== uid && w.to !== uid; });
  };
  AY.movePart = function (state, uid, x, y) {
    var p = AY.part(state, uid); if (!p) return;
    p.x = Math.max(0, Math.min(1000 - 190, Math.round(x)));
    p.y = Math.max(0, Math.min(600 - 68, Math.round(y)));
  };
  AY.addWire = function (state, fromUid, toUid, choice) {
    var a = AY.part(state, fromUid), b = AY.part(state, toUid);
    if (!a || !b) throw new Error('Both ends must be parts on the bench.');
    if (fromUid === toUid) throw new Error('A wire needs two different parts.');
    var w = { uid: nextId(state, 'w'), from: fromUid, to: toUid, ref: null, custom: null, note: '' };
    if (choice && choice.ref) {
      var c = AY.connection(choice.ref);
      if (!c || c.from !== a.component || c.to !== b.component) throw new Error('That connection does not join these parts.');
      w.ref = choice.ref;
    } else {
      w.custom = (choice && AY.CUSTOM[choice.custom]) ? choice.custom : 'unresolved';
    }
    state.wires.push(w);
    return w;
  };
  AY.removeWire = function (state, uid) { state.wires = state.wires.filter(function (w) { return w.uid !== uid; }); };

  /* ---------- Examples from the gallery ---------- */
  AY.fromApplication = function (appId) {
    var app = AY.application(appId);
    if (!app) throw new Error('Unknown design: ' + appId);
    var s = AY.newState();
    s.title = app.id + ' · ' + app.title;
    s.objective = app.objective;
    s.evaluation = app.responsibilities.success_evidence || '';
    var uidFor = {};
    app.components.forEach(function (cid) { uidFor[cid] = AY.addPart(s, cid).uid; });
    app.connections.forEach(function (kid) {
      var k = AY.connection(kid);
      if (!k || k.from === k.to) return;
      if (uidFor[k.from] && uidFor[k.to]) AY.addWire(s, uidFor[k.from], uidFor[k.to], { ref: kid });
    });
    (app.extra_wires || []).forEach(function (x) {
      if (uidFor[x[0]] && uidFor[x[1]]) AY.addWire(s, uidFor[x[0]], uidFor[x[1]], { custom: x[2] });
    });
    app.removal.forEach(function (r) { var p = AY.part(s, uidFor[r.component]); if (p) p.removal = r.lost; });
    AY.LEDGER.forEach(function (l) { s.ledger[l[0]] = app.responsibilities[l[0]] || ''; });
    AY.autoLayout(s);
    return s;
  };
  /** Tools in columns by longest path along tool-to-tool wires; people on a row beneath, under what they touch. */
  AY.autoLayout = function (state) {
    var W = 190, H = 68;
    var isPerson = function (p) { var c = AY.component(p.component); return c && c.family === 'person'; };
    var tools = state.parts.filter(function (p) { return !isPerson(p); });
    var people = state.parts.filter(isPerson);
    var toolIds = {}; tools.forEach(function (p) { toolIds[p.uid] = true; });
    // Flow order runs through human steps (sheet → instructor → doc), but not out of the student,
    // who closes the loop; that keeps cycles from flattening the layout.
    var depth = {}; state.parts.forEach(function (p) { depth[p.uid] = 0; });
    var flow = state.wires.filter(function (w) { var a = AY.part(state, w.from); return a && a.component !== 'student'; });
    for (var i = 0; i < state.parts.length; i++) {
      flow.forEach(function (w) { if (depth[w.from] + 1 > depth[w.to] && depth[w.from] + 1 < state.parts.length) depth[w.to] = depth[w.from] + 1; });
    }
    var levels = tools.map(function (p) { return depth[p.uid]; }).filter(function (v, k, arr) { return arr.indexOf(v) === k; }).sort(function (x, y) { return x - y; });
    var cols = {};
    tools.forEach(function (p) { var d = Math.min(levels.indexOf(depth[p.uid]), 3); (cols[d] = cols[d] || []).push(p); });
    var keys = Object.keys(cols).sort();
    var ncols = keys.length || 1;
    var colW = ncols > 1 ? Math.min(270, (1000 - 60 - W) / (ncols - 1)) : 0;
    var left = (1000 - W - colW * (ncols - 1)) / 2;
    var bandTop = 20, bandBottom = people.length ? 400 : 580;
    keys.forEach(function (d, ci) {
      var list = cols[d];
      var gap = Math.min(120, (bandBottom - bandTop - H) / Math.max(1, list.length - 1 || 1));
      var top = bandTop + (bandBottom - bandTop - H - gap * (list.length - 1)) / 2;
      list.forEach(function (p, ri) { p.x = Math.round(left + ci * colW); p.y = Math.round(top + ri * gap); });
    });
    var want = people.map(function (p) {
      var xs = state.wires.filter(function (w) { return w.from === p.uid || w.to === p.uid; })
        .map(function (w) { var o = AY.part(state, w.from === p.uid ? w.to : w.from); return o && toolIds[o.uid] ? o.x : null; })
        .filter(function (x) { return x !== null; });
      return { p: p, x: xs.length ? xs.reduce(function (a, b) { return a + b; }, 0) / xs.length : 500 - W / 2 };
    }).sort(function (a, b) { return a.x - b.x; });
    var prev = -Infinity;
    want.forEach(function (o) { var x = Math.max(o.x, prev + W + 30); o.p.x = Math.round(Math.min(1000 - W, x)); o.p.y = 490; prev = o.p.x; });
    return state;
  };

  /* ---------- Design review ---------- */
  AY.review = function (state) {
    var out = [];
    var add = function (level, code, message, ref) { out.push({ level: level, code: code, message: message, ref: ref || null }); };
    var parts = state.parts.map(function (p) { return { p: p, c: AY.component(p.component) }; }).filter(function (x) { return x.c; });
    var tools = parts.filter(function (x) { return x.c.family !== 'person'; });
    var ai = tools.filter(function (x) { return x.c.family === 'ai'; });
    var nonAi = tools.filter(function (x) { return x.c.family !== 'ai'; });
    var hasStudent = parts.some(function (x) { return x.c.id === 'student'; });
    if (!parts.length) { add('info', 'empty', 'Add parts from the bin to begin. Start from an objective, not from the tools.'); return out; }
    if (!state.objective.trim()) add('warn', 'objective', 'State the learning objective. Minimum viable assembly starts from the objective.');
    if (!ai.length) add('warn', 'no-ai', 'No AI part yet. Minimum viable assembly needs at least one (or show that the objective needs none).');
    var working = nonAi.filter(function (x) {
      return x.p.functions.length || state.wires.some(function (w) { return w.from === x.p.uid || w.to === x.p.uid; });
    });
    if (ai.length && !working.length) add('warn', 'no-structure', 'No non-AI part does real work yet. Which part takes over a responsibility, or enables an activity no single tool supports?');
    parts.forEach(function (x) {
      var wired = state.wires.some(function (w) { return w.from === x.p.uid || w.to === x.p.uid; });
      if (!wired && parts.length > 1) add('info', 'unwired', x.c.name + ' is not connected. Does it earn its place?', x.p.uid);
      if (x.c.family !== 'person' && !x.p.removal.trim()) add('info', 'removal', 'Say what disappears if ' + x.c.name + ' is removed.', x.p.uid);
      if (x.c.availability.category >= 5) add('warn', 'availability', x.c.name + ': ' + AY.CATEGORY[x.c.availability.category] + '. ' + x.c.availability.statement, x.p.uid);
      if (hasStudent && x.c.family === 'ai' && ['no', 'unknown', 'add-on'].indexOf(x.c.access.students) >= 0) {
        add('warn', 'student-access', 'Students at UMN ' + (x.c.access.students === 'unknown' ? 'may not be able to' : 'cannot') + ' use ' + x.c.name + '. Keep it on the instructor side, or put the AI in Gemini Notebook.', x.p.uid);
      }
      if (x.c.family === 'ai' && x.p.functions.indexOf('enforce') >= 0) add('warn', 'ai-enforce', x.c.name + ' is marked as enforcing a procedure. Instructions influence an AI; they do not enforce. Move enforcement to a conventional part, or record it as instruction-dependent.', x.p.uid);
      if ((x.c.family === 'conventional' || x.c.family === 'platform' || x.c.family === 'automation') && x.p.check === 'semantic') {
        add('warn', 'semantic-software', x.c.name + ' is marked as making a semantic judgment. Conventional software checks mechanically. A semantic judgment here belongs to a person, or to an AI under instructions.' + (x.c.id === 'forms' ? ' A required field guarantees text, not an adequate answer.' : ''), x.p.uid);
      }
      if (x.c.family === 'ai' && x.p.functions.indexOf('perform') >= 0) add('info', 'ai-perform', x.c.name + ' performs a judgment. How will anyone know whether it judged well? Record what can be checked.', x.p.uid);
    });
    var humanSteps = 0;
    state.wires.forEach(function (w) {
      var info = AY.wireInfo(w); if (!info) return;
      var a = AY.part(state, w.from), b = AY.part(state, w.to);
      var names = (a ? AY.component(a.component).name : '?') + ' → ' + (b ? AY.component(b.component).name : '?');
      if (info.support === 'unsupported') add('error', 'unsupported', names + ': ' + info.label + '. No documented route exists. ' + (info.failure_modes[0] || ''), w.uid);
      else if (info.support === 'unresolved') add('warn', 'unresolved', names + ': unresolved. Unknown is not unsupported, but nobody should rely on it until tested' + (info.tests.length ? ' (' + info.tests.join(', ') + ').' : '.'), w.uid);
      else if (info.source === 'inventory' && info.umn_verification === 'untested' && (info.mechanism === 'automatic_sync') && info.tests.length) add('info', 'untested', names + ': documented, not yet tested at UMN (' + info.tests.join(', ') + ').', w.uid);
      if (info.human_step && info.human_step !== 'none') humanSteps += 1;
      if (info.source === 'designer' && info.custom !== 'act' && w.custom === 'unresolved') {/* counted above */}
    });
    if (humanSteps) add('info', 'human', humanSteps + ' wire' + (humanSteps > 1 ? 's depend' : ' depends') + ' on a person carrying, selecting or judging. For each: a cost, a safeguard, or both?');
    if (!state.ledger.success_evidence.trim() && !state.evaluation.trim()) add('warn', 'evaluation', 'How would you know it worked? Name the evidence that would establish success.');
    if (!state.ledger.student.trim()) add('info', 'student-work', 'Say what the student must still do for themselves.');
    var challenge = tools.length >= 3 && ai.length >= 1;
    add(challenge ? 'ok' : 'info', 'three-tool', challenge ? 'Meets the optional three-tool challenge (' + tools.length + ' tools, including AI).' : 'Optional three-tool challenge: ' + tools.length + ' tool(s) so far. Fewer parts can win if nothing is missing.');
    var errors = out.filter(function (r) { return r.level === 'error'; }).length;
    if (!errors && state.objective.trim() && ai.length && working.length) add('ok', 'mva', 'No blocking problems found. Now ask what would disappear if each part were removed.');
    return out;
  };

  /* ---------- Saving and opening ---------- */
  AY.serialize = function (state) { return JSON.stringify(state, null, 2); };
  AY.parse = function (text) {
    var s = JSON.parse(text);
    if (!s || s.schema !== AY.SCHEMA) throw new Error('Not an Assembly Yard bench file.');
    var clean = AY.newState();
    clean.title = String(s.title || '').slice(0, 200);
    clean.objective = String(s.objective || '').slice(0, 4000);
    clean.evaluation = String(s.evaluation || '').slice(0, 4000);
    var uids = {};
    (s.parts || []).slice(0, 40).forEach(function (p) {
      if (!AY.component(p.component)) return;
      var np = AY.addPart(clean, p.component, Number(p.x) || 0, Number(p.y) || 0);
      np.removal = String(p.removal || '').slice(0, 2000);
      np.note = String(p.note || '').slice(0, 2000);
      np.functions = (p.functions || []).filter(function (f) { return AY.FUNCTIONS[f]; });
      np.check = AY.CHECK[p.check] ? p.check : 'none';
      uids[p.uid] = np.uid;
    });
    (s.wires || []).slice(0, 120).forEach(function (w) {
      if (!uids[w.from] || !uids[w.to]) return;
      try {
        var nw = AY.addWire(clean, uids[w.from], uids[w.to], w.ref ? { ref: w.ref } : { custom: w.custom });
        nw.note = String(w.note || '').slice(0, 2000);
      } catch (e) { /* skip wires the inventory no longer supports */ }
    });
    AY.LEDGER.forEach(function (l) { clean.ledger[l[0]] = String((s.ledger || {})[l[0]] || '').slice(0, 4000); });
    clean.parts.forEach(function (p) { AY.movePart(clean, p.uid, p.x, p.y); });
    return clean;
  };
  AY.toText = function (state) {
    var L = [];
    L.push('THE ASSEMBLY YARD · DESIGN SHEET (local demonstration; synthetic)');
    L.push('Inventory: ' + AY.inventory().inventory_date + ' · sha256 ' + AY.inventory().inventory_sha256.slice(0, 12));
    L.push('');
    L.push('Title: ' + (state.title || '(untitled)'));
    L.push('Learning objective: ' + (state.objective || '(not stated)'));
    L.push('');
    L.push('PARTS');
    state.parts.forEach(function (p) {
      var c = AY.component(p.component);
      L.push('- ' + c.name + ' [' + c.part + '] · students: ' + AY.ACCESS[c.access.students] + ' · ' + AY.CATEGORY[c.availability.category]);
      if (p.functions.length) L.push('    functions: ' + p.functions.map(function (f) { return AY.FUNCTIONS[f]; }).join('; '));
      if (p.check !== 'none') L.push('    check: ' + AY.CHECK[p.check]);
      L.push('    if removed, we lose: ' + (p.removal || '(not stated)'));
    });
    L.push('');
    L.push('WIRES');
    state.wires.forEach(function (w) {
      var a = AY.component(AY.part(state, w.from).component), b = AY.component(AY.part(state, w.to).component), i = AY.wireInfo(w);
      L.push('- ' + a.name + ' → ' + b.name + ': ' + i.label + (i.id ? ' [' + i.id + ']' : ' [designer assumption]'));
      L.push('    ' + AY.LINES[i.kind].label + ' · ' + (AY.SUPPORT[i.support] || i.support) + ' · ' + (AY.HUMAN[i.human_step] || '') + ' · ' + (AY.VERIFICATION[i.umn_verification] || 'not in inventory'));
    });
    L.push('');
    L.push('RESPONSIBILITIES');
    AY.LEDGER.forEach(function (l) { L.push('- ' + l[1] + ': ' + (state.ledger[l[0]] || '(not stated)')); });
    L.push('');
    L.push('How we would know it worked: ' + (state.evaluation || state.ledger.success_evidence || '(not stated)'));
    L.push('');
    L.push('DESIGN REVIEW');
    AY.review(state).forEach(function (r) { L.push('- [' + r.level + '] ' + r.message); });
    return L.join('\n');
  };

  /* ---------- Awards prototype ---------- */
  AY.CRITERIA = [
    ['value', 'Educational value'],
    ['independence', 'Student intellectual responsibility'],
    ['wiring', 'Honest, feasible wiring'],
    ['usability', 'Usability and maintenance'],
    ['evaluation', 'Plan for knowing whether it works']
  ];
  AY.BANDS = [['gold', 21], ['silver', 17], ['bronze', 13]];
  AY.FLOOR = 2;
  /** Awards model: quality only, with a floor. Thresholds are provisional. */
  AY.scoreRecommended = function (scores) {
    var vals = AY.CRITERIA.map(function (c) { var v = Number(scores[c[0]]); return isFinite(v) ? Math.max(0, Math.min(5, Math.round(v))) : 0; });
    var total = vals.reduce(function (a, b) { return a + b; }, 0);
    var floorOk = vals.every(function (v) { return v >= AY.FLOOR; });
    var band = 'none';
    if (floorOk) { for (var i = 0; i < AY.BANDS.length; i++) { if (total >= AY.BANDS[i][1]) { band = AY.BANDS[i][0]; break; } } }
    return { total: total, max: 25, floorOk: floorOk, band: band };
  };
  /** An alternative model, for comparison: qualifying components × (four criteria, 0–20). */
  AY.scoreMultiplicative = function (scores, qualifying) {
    var four = ['value', 'independence', 'wiring', 'usability'].reduce(function (a, k) { var v = Number(scores[k]); return a + (isFinite(v) ? Math.max(0, Math.min(5, v)) : 0); }, 0);
    return { quality: four, parts: qualifying, total: four * qualifying };
  };
  /** Flags computed from the inventory for a design given as component and connection ids. */
  AY.flags = function (componentIds, connectionIds) {
    var f = [];
    componentIds.forEach(function (id) {
      var c = AY.component(id); if (!c) return;
      if (c.availability.category === 5) f.push({ kind: 'infeasible', text: c.name + ': unavailable or unsupported at UMN as documented.' });
      if (c.availability.category === 6) f.push({ kind: 'untested', text: c.name + ': availability unknown; needs testing.' });
      if (c.family === 'ai' && ['no', 'add-on'].indexOf(c.access.students) >= 0 && componentIds.indexOf('student') >= 0) f.push({ kind: 'access', text: c.name + ': students at UMN cannot use it.' });
    });
    connectionIds.forEach(function (id) {
      var k = AY.connection(id); if (!k) return;
      if (k.support === 'unsupported') f.push({ kind: 'infeasible', text: id + ' ' + k.label + ': unsupported.' });
      else if (k.support === 'unresolved') f.push({ kind: 'untested', text: id + ' ' + k.label + ': unresolved.' });
      else if (k.availability.category === 5) f.push({ kind: 'infeasible', text: id + ' ' + k.label + ': unavailable at UMN as documented.' });
      else if (k.tests.length && k.umn_verification === 'untested' && k.mechanism === 'automatic_sync') f.push({ kind: 'untested', text: id + ' ' + k.label + ': documented, untested at UMN (' + k.tests.join(', ') + ').' });
    });
    return f;
  };

  /* ---------- Small helpers ---------- */
  AY.escape = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]; }); };
  AY.slug = function (s) { return String(s || 'assembly').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'assembly'; };
})(window);
