/* =========================================================
   The game inside [redacted]: a maze through Lucian's work,
   drawn with the same brushes as the sign outside it. The
   page loads this file when the folder opens.
   Everything is measured in game pixels; --u is how many
   screen pixels one of them takes.
   ========================================================= */
(function () {
  var K, TILE = 24, SAVE = 'll.game', INK = '#231a26', GOLD = '#fccb4d';
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var calm = function () { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; };
  function make(tag, cls, kids) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    (kids || []).forEach(function (k) { if (k) e.appendChild(k); });
    return e;
  }
  function shuffle(a, rnd) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor((rnd || Math.random)() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* =======================================================
     Lettering: a 5 by 7 face, one number per column
     ======================================================= */
  var GLYPHS = {};
  ('! 005f00|" 070007|# 147f147f14|$ 242a7f2a12|% 2313086462|& 3649562050|\' 0503|( 1c2241|) 41221c|* 2a1c7f1c2a|+ 08083e0808|, 5030|- 080808|. 6060|/ 2010080402|0 3e5149453e|1 427f40|2 7249494946|3 2241494936|4 1814127f10|5 2745454539|6 3c4a494930|7 0171090503|8 3649494936|9 064949291e|: 3636|< 081422|= 141414|> 221408|? 0201510906|' +
   'A 7e1111117e|B 7f49494936|C 3e41414122|D 7f4141221c|E 7f49494941|F 7f09090901|G 3e4149497a|H 7f0808087f|I 417f41|J 204040403f|K 7f08142241|L 7f40404040|M 7f020c027f|N 7f0408107f|O 3e4141413e|P 7f09090906|Q 3e4151215e|R 7f09192946|S 4649494931|T 01017f0101|U 3f4040403f|V 1f2040201f|W 3f4038403f|X 6314081463|Y 0708700807|Z 6151494543|' +
   'a 2054545478|b 7f48444438|c 3844444420|d 384444487f|e 3854545418|f 087e0902|g 18a4a4a47c|h 7f08040478|i 447d40|j 4080847d|k 7f102844|l 417f40|m 7c04180478|n 7c08040478|o 3844444438|p fc24242418|q 18242424fc|r 7c08040408|s 4854545420|t 043f444020|u 3c4040207c|v 1c2040201c|w 3c4030403c|x 4428102844|y 1ca0a0a07c|z 4464544c44|' +
   '^ 04027f0204|_ 10207f2010|~ 0e1c381c0e|` 1e3f7e3f1e').split('|').forEach(function (n) { GLYPHS[n.charAt(0)] = n.slice(2).match(/../g).map(function (c) { return parseInt(c, 16); }); });
  /* arrows and a heart live on marks the text never uses */
  function wide(str) { var n = 0; for (var i = 0; i < str.length; i++) n += str.charAt(i) === ' ' ? 3 : (GLYPHS[str.charAt(i)] || GLYPHS['?']).length + 1; return Math.max(1, n - 1); }
  var WORDS = {}, words = 0;
  /* a word is drawn once and kept */
  function word(str, ink, back) {
    var key = str + '|' + ink + '|' + (back || '');
    if (WORDS[key]) return WORDS[key];
    if (++words > 900) { WORDS = {}; words = 0; }
    var l = K.layer(wide(str) + (back ? 1 : 0), 8), x = 0;
    str.split('').forEach(function (ch) {
      if (ch === ' ') { x += 3; return; }
      (GLYPHS[ch] || GLYPHS['?']).forEach(function (c) {
        for (var y = 0; y < 8; y++) if (c >> y & 1) { if (back) K.px(l.g, x + 1, y + 1, 1, 1, back); }
        x++;
      });
      x++;
    });
    x = 0;
    str.split('').forEach(function (ch) {
      if (ch === ' ') { x += 3; return; }
      (GLYPHS[ch] || GLYPHS['?']).forEach(function (c) { for (var y = 0; y < 8; y++) if (c >> y & 1) K.px(l.g, x, y, 1, 1, ink); x++; });
      x++;
    });
    return (WORDS[key] = l);
  }
  function say(g, str, x, y, ink, back, mid) { var l = word(str, ink, back); g.drawImage(l.c, Math.round(x - (mid ? l.w / 2 : 0)), Math.round(y)); }
  /* twice the size with the corners kept round, for titles and portraits */
  function twice(l) {
    var s = l.g.getImageData(0, 0, l.w, l.h), a = new Uint32Array(s.data.buffer), o = K.layer(l.w * 2, l.h * 2), im = o.g.createImageData(o.w, o.h), b = new Uint32Array(im.data.buffer);
    for (var y = 0; y < l.h; y++) for (var x = 0; x < l.w; x++) {
      var i = y * l.w + x, p = a[i], u = y ? a[i - l.w] : 0, d = y < l.h - 1 ? a[i + l.w] : 0, f = x ? a[i - 1] : 0, r = x < l.w - 1 ? a[i + 1] : 0, k = y * 2 * o.w + x * 2;
      b[k] = f === u && f !== d && u !== r ? u : p; b[k + 1] = u === r && u !== f && r !== d ? r : p;
      b[k + o.w] = d === f && d !== r && f !== u ? f : p; b[k + o.w + 1] = r === d && r !== u && d !== f ? d : p;
    }
    o.g.putImageData(im, 0, 0);
    return o;
  }
  function title(str, ink, back) {
    var l = K.layer(wide(str) + 2, 9), big; l.g.drawImage(word(str, ink).c, 1, 1); big = twice(l);
    var o = K.layer(big.w + 2, big.h + 2), sh = K.layer(big.w, big.h);
    sh.g.drawImage(big.c, 0, 0); K.tint(sh, back || '#9a5a12', 1);
    o.g.drawImage(sh.c, 2, 2); o.g.drawImage(sh.c, 1, 1); o.g.drawImage(big.c, 0, 0);
    return o;
  }
  /* the same number of lines, with no word left alone on the last one */
  function even(str, w) { var rows = lines(str, w), n = rows.length, next; while (n > 1 && w > 40 && (next = lines(str, w - 6)).length === n) { w -= 6; rows = next; } return rows; }
  function lines(str, w) {
    var out = [];
    str.split('\n').forEach(function (part) {
      var row = '';
      part.split(' ').forEach(function (n) { var t = row ? row + ' ' + n : n; if (wide(t) > w && row) { out.push(row); row = n; } else row = t; });
      out.push(row);
    });
    return out;
  }

  /* =======================================================
     Sound: made on the spot, nothing to download
     ======================================================= */
  var Sound = {
    ctx: null, off: false, next: 0, step: 0, root: 0,
    init: function () { try { this.off = localStorage.getItem('ll.mute') === '1'; } catch (e) {} },
    wake: function () {
      if (!this.ctx) try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    },
    mute: function (v) { this.off = v; try { localStorage.setItem('ll.mute', v ? '1' : '0'); } catch (e) {} },
    note: function (f, at, len, type, vol, to) {
      if (this.off || !this.ctx || this.ctx.state !== 'running') return;
      var t = this.ctx.currentTime + at, o = this.ctx.createOscillator(), v = this.ctx.createGain();
      o.type = type || 'square'; o.frequency.setValueAtTime(f, t);
      if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
      v.gain.setValueAtTime(vol || 0.05, t); v.gain.exponentialRampToValueAtTime(0.0008, t + len);
      o.connect(v); v.connect(this.ctx.destination); o.start(t); o.stop(t + len + 0.02);
    },
    play: function (n) {
      var self = this, run = function (list, gap, len, type, vol) { list.forEach(function (f, i) { self.note(f, i * gap, len, type, vol); }); };
      if (n === 'step') this.note(95 + Math.random() * 20, 0, 0.04, 'triangle', 0.05);
      else if (n === 'move') this.note(520, 0, 0.05, 'square', 0.03);
      else if (n === 'ok') run([523, 784], 0.07, 0.12);
      else if (n === 'open') run([392, 523, 659], 0.05, 0.1);
      else if (n === 'plan') run([988, 1319], 0.06, 0.16);
      else if (n === 'bad') this.note(180, 0, 0.28, 'sawtooth', 0.05, 80);
      else if (n === 'hurt') { this.note(320, 0, 0.3, 'square', 0.06, 70); this.note(90, 0, 0.2, 'triangle', 0.12, 40); }
      else if (n === 'hit') { this.note(1400, 0, 0.05, 'square', 0.05, 300); this.note(130, 0, 0.12, 'triangle', 0.16, 50); }
      else if (n === 'thud') this.note(110, 0, 0.2, 'triangle', 0.2, 38);
      else if (n === 'flag') run([523, 659, 784, 1047], 0.07, 0.16);
      else if (n === 'win') run([523, 659, 784, 1047, 784, 1047, 1319], 0.08, 0.18);
      else if (n === 'big') run([392, 523, 659, 784, 1047, 1319, 1568, 2093, 1568, 2093], 0.08, 0.24);
      else if (n === 'reel') this.note(240 + Math.random() * 60, 0, 0.025, 'square', 0.02);
      else if (n === 'stop') this.note(330, 0, 0.08, 'square', 0.06, 160);
      else if (n === 'start') run([262, 330, 392, 523, 392, 523, 784], 0.07, 0.14);
      else if (n === 'birds') run([1800, 2300, 1900, 2500, 2100, 2700], 0.05, 0.06, 'triangle', 0.05);
    },
    /* a quiet loop, a little different in each zone */
    music: function (dt) {
      if (this.off || !this.ctx || this.ctx.state !== 'running') return;
      this.next -= dt;
      if (this.next > 0) return;
      this.next += 0.19; if (this.next < 0) this.next = 0;
      var i = this.step++ % 64, bar = i >> 4, base = [98, 110, 87.3, 82.4, 123.5][this.root] * [1, 1, 1.335, 1.498][bar], tune = [[0, 7, 12, 16, 12, 7, 4, 7], [0, 4, 7, 12, 7, 4, 7, 12], [0, 3, 7, 10, 12, 10, 7, 3], [0, 5, 12, 17, 12, 5, 0, 5], [0, 4, 7, 11, 14, 11, 7, 4]][this.root];
      if (i % 4 === 0) this.note(base, 0, 0.3, 'triangle', 0.075);
      if (i % 2 === 0 || i % 16 > 12) this.note(base * 4 * Math.pow(2, tune[(i >> 1) % 8] / 12), 0, 0.12, 'square', 0.011);
    }
  };

  /* =======================================================
     The crew
     ======================================================= */
  var CREW, SKIN = ['#f6c9a0', '#e0a77c', '#b9785a'];
  function crew() {
    var plain = { front: ['..VvvttTvx..', '.VvvvvvvvvX.', '.VvvvvvvvvX.', '.VvvvvvvvvX.', '.VvvvvvvvvX.', '.VvvvvvvvvX.', '.yyyyyyyyYY.', '.bbbbddbbbb.', '.PqqqqqqqqQ.', '.PqqqqqqqqQ.'], back: ['..Vvvvvvvx..', '.VvvvvvvvvX.', '.VvvvvvvvvX.', '.VvvvvvvvvX.', '.VvvvvvvvvX.', '.VvvvvvvvvX.', '.yyyyyyyyYY.', '.bbbbbbbbbb.', '.PqqqqqqqqQ.', '.PqqqqqqqqQ.'], side: ['...Vvvvvx...', '..VvvvvvvX..', '..VvvvvvvX..', '..VvvvvvvX..', '..VvvvvvvX..', '..VvvvvvvX..', '..yyyyyyYY..', '..bbbbbbbb..', '..PqqqqqqQ..', '..PqqqqqqQ..'] };
    /* a quarter zip over a button-up: open collar, a zip, no belt showing */
    var zip = { front: ['..VttwwtTx..', '.VvvtddTvvX.', '.VvvvdYvvvX.', '.VvvvdYvvvX.', '.VvvvvvvvvX.', '.VvvvvvvvvX.', '.VvvvvvvvvX.', '.yyyyyyyyYY.', '.PqqqqqqqqQ.', '.PqqqqqqqqQ.'], back: ['..tttttttT..', '.VvvvvvvvvX.', '.VvvvvvvvvX.', '.VvvvvvvvvX.', '.VvvvvvvvvX.', '.VvvvvvvvvX.', '.VvvvvvvvvX.', '.yyyyyyyyYY.', '.PqqqqqqqqQ.', '.PqqqqqqqqQ.'], side: ['...tttttT...', '..VvvvvvvX..', '..VvvvvvvX..', '..VvvvvvvX..', '..VvvvvvvX..', '..VvvvvvvX..', '..VvvvvvvX..', '..yyyyyyYY..', '..PqqqqqqQ..', '..PqqqqqqQ..'] };
    return [
      { id: 'laborer', name: 'GENERAL LABORER', short: 'LABORER', line: 'First on site, last to leave. If it needs lifting, digging or nailing, it is already done.', perk: 'STRONG ARM', perkText: 'Bigger sweet spot when hammering.',
        ink: K.look({ V: '#ff9d4d', v: '#f07a22', x: '#c9570f', X: '#a8430c', y: '#c9570f', Y: '#a8430c', t: '#c9570f', T: '#a8430c', b: '#4a2f24', d: '#e0b04a', 1: '#fff0a8', 2: '#ffc93c', 3: '#d98f1c', k: '#5a3322', K: '#7a4a30', P: '#c99a5e', q: '#a87843', Q: '#7c5430', arm: ['#ffab66', '#f07a22', '#b84d0e'], leg: ['#c99a5e', '#a87843', '#7c5430'], body: plain }) },
      { id: 'super', name: 'SUPERINTENDENT', short: 'SUPER', line: 'Runs the schedule, the crew and the coffee pot. Knows who is on site and what comes next.', perk: 'PLANS AHEAD', perkText: 'Walks faster and starts the schedule with a head start.',
        ink: K.look({ V: '#6fa4ea', v: '#3f73c4', x: '#2c569c', X: '#234680', y: '#2c569c', Y: '#234680', t: '#ffffff', T: '#cfd8e6', b: '#5c3d28', d: '#d5dcea', 1: '#ffffff', 2: '#dfe5ee', 3: '#9aa6bb', k: '#33303f', K: '#53506a', s: '#c98a5e', z: '#985f3f', p: '#c4775a', P: '#e2c896', q: '#c8a972', Q: '#97794b', arm: ['#6fa4ea', '#3f73c4', '#234680'], leg: ['#e2c896', '#c8a972', '#97794b'], boot: ['#ffffff', '#e4e8f0', '#aab3c4'], glove: ['#dba077', '#c98a5e', '#985f3f'], body: plain }) },
      { id: 'auditor', name: 'AUDITOR', short: 'AUDITOR', line: 'Trusts the numbers after checking them twice. Finds the one line that does not tie.', perk: 'SHARP EYE', perkText: 'Plans show on the map, and wrong lines flicker.',
        ink: K.look({ V: '#8292ad', v: '#5f6f8c', x: '#48566f', X: '#3a475e', y: '#48566f', Y: '#3a475e', t: '#ffffff', T: '#c8d4ea', w: '#ffffff', d: '#e6ebf5', k: '#4a2c1e', K: '#6e4630', P: '#5b5f6c', q: '#43464f', Q: '#2f3138', arm: ['#8292ad', '#5f6f8c', '#3a475e'], leg: ['#5b5f6c', '#43464f', '#2f3138'], boot: ['#ffffff', '#e4e8f0', '#aab3c4'], glove: SKIN, body: zip, hair: true, glasses: true }) }
    ];
  }
  /* every pose is drawn once per character: eight steps, two breaths and a blink, three ways */
  var FW = 40, FH = 48, FX = 20, FY = 42;
  function frames(ink) {
    var out = {};
    ['front', 'back', 'side'].forEach(function (v) {
      out[v] = [];
      for (var i = 0; i < 11; i++) {
        var l = K.layer(FW, FH), p = i / 8 * Math.PI * 2, s = Math.sin(p), c = Math.cos(p), still = i > 7, o;
        if (still) o = { view: v, head: i === 10 && v === 'front' ? 'blink' : v, bob: i === 9 ? -1 : 0, hands: v === 'side' ? [[-3, i === 9 ? -9 : -8], [3, -9]] : [[-8, i === 9 ? -10 : -9], [8, i === 9 ? -10 : -9]] };
        else if (v === 'side') o = { view: v, bob: -Math.round(Math.abs(s)), lean: -1, feet: [[Math.round(c * 5) - 1, -Math.round(Math.max(0, -s) * 3)], [Math.round(-c * 5) + 1, -Math.round(Math.max(0, s) * 3)]], knee: [2, 2], hands: [[Math.round(-c * 6), -10 - Math.round(Math.abs(c))], [Math.round(c * 6), -10]], bend: [-2, -2] };
        else o = { view: v, bob: -Math.round(Math.abs(s)), feet: [[-3, -Math.round(Math.max(0, s) * 4)], [3, -Math.round(Math.max(0, -s) * 4)]], hands: [[-8, -9 - Math.round(s * 2)], [8, -9 + Math.round(s * 2)]] };
        K.man(l.g, FX, FY, ink, o);
        out[v].push(l.c);
      }
    });
    return out;
  }
  function golden(ink) { return Object.assign({}, ink, { hair: false, 1: '#fffbd0', 2: '#ffd83c', 3: '#c98a12' }); }

  /* =======================================================
     Zones and what stands in them. A room is [column, row,
     width, height] in cells; the landmark is at its back wall
     ======================================================= */
  var ZONES = [
    { name: 'THE JOB SITE', x: 0, y: 14, w: 9, h: 7, seed: 41, tag: 'ZONE 1' },
    { name: 'PROJECT MANAGEMENT', x: 18, y: 14, w: 9, h: 7, seed: 77, tag: 'ZONE 2' },
    { name: 'AUDIT AND INSPECTION', x: 36, y: 14, w: 9, h: 7, seed: 93, tag: 'ZONE 3' },
    { name: 'SPECIAL DISCOVERIES', x: 0, y: 0, w: 18, h: 7, seed: 15, tag: 'ZONE 4' },
    { name: 'THE ROOFTOP', x: 36, y: 0, w: 9, h: 7, seed: 62, tag: 'ZONE 5' }
  ];
  var MW = 55, MH = 29;
  var QUIPS = [
    ['Smells like sawdust. Feels like home.', 'Carpet? In these boots?', 'So many papers. So few shovels.', 'Who hides an arcade in a wall?', 'Nice view. Good roof, too.'],
    ['Morning, crew. Let us stay on schedule.', 'My favorite sound: a plan coming together.', 'Records in order. I like this place.', 'This was not on the drawings.', 'Topped out. Time to hand over the keys.'],
    ['Hard hat area. Noted.', 'A schedule is just a ledger of days.', 'Finally. Something to tie out.', 'Undisclosed. Material. Fun.', 'No exceptions noted.']
  ];
  /* Facts here match the Resume and Projects folders. Anything marked soon waits for Lucian's own story */
  var MARKS = [
    { id: 'nail', z: 0, room: [3, 2, 2, 2], name: 'NAIL IT', job: 1 },
    { id: 'crane', z: 0, room: [6, 4, 2, 2], name: 'TOP IT OUT', job: 1 },
    { id: 'labor', z: 0, room: [0, 0, 2, 2], name: 'DAY ONE', art: 'locker', story: ['GENERAL LABORER', 'Phoenix, May 2024 to August 2025', 'Hands-on work in the field and problems solved on the spot, plus project posts for social media, made with management.'] },
    { id: 'soon', z: 0, room: [7, 0, 2, 2], name: 'EMPTY LOT', art: 'lot', story: ['THIS LOT IS RESERVED', 'More to come', 'A story from the job site goes here. The crew is still pouring the foundation.'] },
    { id: 'plan', z: 1, room: [2, 0, 2, 2], name: 'THE SCHEDULE', job: 1 },
    { id: 'radio', z: 1, room: [5, 4, 2, 2], name: 'SITE RADIO', job: 1 },
    { id: 'warranty', z: 1, room: [7, 0, 2, 2], name: 'THE PUNCH LIST', art: 'house', story: ['WARRANTY WORK', 'Custom homes, Waco', 'Supervised warranty work and subcontractors, and sorted out on-site issues with homeowners after the build was done.'] },
    { id: 'systems', z: 1, room: [0, 5, 2, 2], name: 'THE SYSTEM', art: 'cabinet', story: ['BUSINESS SYSTEMS', 'Custom homes, Waco', 'Built cost estimation models, wrote SOPs, and set up the operational systems a custom home builder runs on.'] },
    { id: 'spot', z: 2, room: [3, 4, 2, 2], name: 'FIND THE MISMATCH', job: 1 },
    { id: 'match', z: 2, room: [6, 1, 2, 2], name: 'TIE IT OUT', job: 1 },
    { id: 'clinic', z: 2, room: [0, 5, 2, 2], name: 'TAX CLINIC', art: 'clinic', story: ['VOLUNTEER TAX CLINIC', 'IRS VITA program', 'Prepared and reviewed more than 20 individual returns, for over $30,000 in client tax savings.'] },
    { id: 'audit', z: 2, room: [7, 5, 2, 2], name: 'NEXT ASSIGNMENT', art: 'case', story: ['AUDIT INTERNSHIP', 'January to March 2027', 'Public accounting, in Dallas. This chapter is being written right now. Check back soon.'] },
    { id: 'slot', z: 3, room: [8, 2, 3, 2], name: 'LUCKY STRIKE' },
    { id: 'arcade', z: 3, room: [2, 1, 2, 2], name: 'PROJECT ARCADE' },
    { id: 'flip', z: 3, room: [13, 1, 2, 2], name: 'THE FLIPBOARD' },
    { id: 'birds', z: 3, room: [0, 4, 2, 2], name: 'A SMALL NEST' },
    { id: 'vault', z: 3, room: [16, 3, 2, 2], name: 'THE VAULT' },
    { id: 'bba', z: 4, room: [0, 2, 2, 2], name: 'DIPLOMA', art: 'frame', story: ['BBA IN ACCOUNTING', 'Baylor University, December 2026', 'Completed, with the Dean\'s List for six semesters and the Baylor Distinction Award along the way.'] },
    { id: 'macc', z: 4, room: [5, 4, 2, 2], name: 'STILL CLIMBING', art: 'stairs', story: ['MASTER OF ACCOUNTANCY', 'Expected August 2027', 'On the CPA track at Baylor. The next flight of stairs is already framed.'] },
    { id: 'exit', z: 4, room: [6, 0, 3, 2], name: 'THE TOP FLOOR' }
  ];
  var AWARDS = {
    nail: ['BIG SWING', 'Three perfect nails'], crane: ['STEADY HANDS', 'Four beams, dead center'], plan: ['ON SCHEDULE', 'No mistakes on the board'], radio: ['GOOD CALL', 'A crew that trusts you'],
    spot: ['SHARP PENCIL', 'Every mismatch, first try'], match: ['TOTAL RECALL', 'Tied out in ten turns or less'], secret: ['KNOCK KNOCK', 'Found a hidden door'], birds: ['BIRD WATCHER', 'Made some friends fly'],
    slot: ['THREE OF A KIND', 'Won a spin'], vault: ['SAFE CRACKER', 'Opened the vault'], plans: ['FULL SET', 'Collected every plan'], tour: ['THE GRAND TOUR', 'Saw every landmark'], end: ['TOPPED OUT', 'Reached the rooftop door']
  };
  var CODE = [3, 1, 7];

  /* 0 floor, 1 wall, 2 hidden door, 3 gate */
  function build() {
    var map = new Uint8Array(MW * MH).fill(1), zone = new Uint8Array(MW * MH), things = { marks: [], plans: [], flags: [], traps: [], carts: [], clues: [], gates: [], doors: [], rooms: [] };
    var at = function (x, y) { return y * MW + x; };
    ZONES.forEach(function (z, n) {
      var rnd = K.dice(z.seed), W = z.w, H = z.h, set = [], links = [], i, j, room = [], deg = [], open = {};
      var X = function (c) { return z.x + 1 + c * 2; }, Y = function (r) { return z.y + 1 + r * 2; };
      for (j = z.y; j <= z.y + H * 2; j++) for (i = z.x; i <= z.x + W * 2; i++) if (map[at(i, j)] === 1) zone[at(i, j)] = n;
      for (i = 0; i < W * H; i++) { set[i] = i; deg[i] = 0; map[at(X(i % W), Y(i / W | 0))] = 0; }
      function find(a) { while (set[a] !== a) a = set[a] = set[set[a]]; return a; }
      function join(a, b) { open[Math.min(a, b) + ':' + Math.max(a, b)] = 1; deg[a]++; deg[b]++; set[find(a)] = find(b); map[at((X(a % W) + X(b % W)) / 2, (Y(a / W | 0) + Y(b / W | 0)) / 2)] = 0; }
      MARKS.filter(function (m) { return m.z === n; }).forEach(function (m) {
        var r = m.room;
        for (j = 0; j < r[3]; j++) for (i = 0; i < r[2]; i++) {
          var c = (r[1] + j) * W + r[0] + i; room[c] = 1;
          if (i) join(c, c - 1); if (j) join(c, c - W);
          if (i && j) map[at(X(r[0] + i) - 1, Y(r[1] + j) - 1)] = 0;
        }
        var bx = X(r[0]), by = Y(r[1]), tw = r[2] * 2 - 1, th = r[3] * 2 - 1, mx = bx + (tw >> 1);
        /* the landmark stands where no doorway can open */
        if (tw === 5) mx = bx + 2;
        things.rooms.push({ x: bx, y: by, w: tw, h: th, z: n });
        things.marks.push(Object.assign({ x: mx, y: by }, m));
      });
      for (i = 0; i < W * H; i++) { if (i % W < W - 1) links.push([i, i + 1]); if (i < W * (H - 1)) links.push([i, i + W]); }
      shuffle(links, rnd).forEach(function (l) { if (find(l[0]) !== find(l[1])) join(l[0], l[1]); });
      /* a few extra openings, so there is more than one way round */
      var spare = links.filter(function (l) { return !open[l[0] + ':' + l[1]] && !room[l[0]] && !room[l[1]]; });
      spare.slice(0, n === 3 ? 7 : 5).forEach(function (l) { join(l[0], l[1]); });
      /* where the zone is entered: never a dead end with something in it */
      var doorways = [[45, 26], [27, 5], [18, 2], [58, 122], [47, 56]][n];
      var flags = [[[1, 5], [5, 0]], [[1, 3], [8, 5]], [[1, 2], [5, 4]], [[7, 5]], [[2, 5]]][n], used = {};
      flags.forEach(function (f) { used[f[1] * W + f[0]] = 1; things.flags.push([X(f[0]), Y(f[1]), n]); });
      var ends = shuffle(Array.from(deg.keys()).filter(function (c) { return deg[c] === 1 && !room[c] && !used[c] && doorways.indexOf(c) < 0; }), rnd);
      var halls = shuffle(Array.from(deg.keys()).filter(function (c) { return deg[c] > 1 && !room[c] && !used[c] && doorways.indexOf(c) < 0; }), rnd);
      function spot(list) { var c = list.shift(); if (c === undefined) c = halls.shift(); used[c] = 1; return [X(c % W), Y(c / W | 0)]; }
      if (n < 3) {
        /* one dead end is walled off, with a plan behind it */
        var c = ends.shift();
        if (c !== undefined) {
          used[c] = 1; things.plans.push([X(c % W), Y(c / W | 0)]);
          [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var q = at(X(c % W) + d[0], Y(c / W | 0) + d[1]); if (map[q] === 0) { map[q] = 2; things.doors.push(q); } });
        }
        things.clues.push(spot(ends).concat(n));
      }
      for (i = 0; i < [3, 3, 3, 5, 3][n]; i++) things.plans.push(spot(ends));
      if (n > 2) return;
      /* long straight halls get something rolling; short ones get something that slams */
      function runs(dx) {
        var out = [];
        for (var c = 0; c < W * H; c++) {
          var x = c % W, y = c / W | 0;
          if (x - dx >= 0 && y - 1 + dx >= 0 && open[(c - (dx ? 1 : W)) + ':' + c]) continue;
          var k = c, len = 0;
          while (open[k + ':' + (k + (dx ? 1 : W))] && !room[k + (dx ? 1 : W)] && !room[k]) { k += dx ? 1 : W; len++; }
          if (len > 1 && !things.flags.concat(things.clues).some(function (f) { return dx ? f[1] === Y(y) && f[0] >= X(x) && f[0] <= X(x) + len * 2 : f[0] === X(x) && f[1] >= Y(y) && f[1] <= Y(y) + len * 2; })) out.push({ x: X(x), y: Y(y), dx: dx, dy: 1 - dx, len: len * 2 });
        }
        return out;
      }
      var long = runs(1).concat(runs(0)).sort(function (a, b) { return b.len - a.len; }).filter(function (r) { return n || Math.abs(r.x - 1) + Math.abs(r.y - 27) > 5; });
      long.slice(0, 2).forEach(function (r, k) { things.carts.push(Object.assign({ at: k, z: n }, r)); });
      var narrow = links.filter(function (l) { return open[l[0] + ':' + l[1]] && deg[l[0]] === 2 && deg[l[1]] === 2 && !room[l[0]] && !room[l[1]] && !used[l[0]] && !used[l[1]]; }).map(function (l) { return [(X(l[0] % W) + X(l[1] % W)) / 2, (Y(l[0] / W | 0) + Y(l[1] / W | 0)) / 2, n, rnd()]; }).filter(function (p) { return map[at(p[0], p[1])] === 0 && !things.carts.some(function (r) { return p[0] >= r.x && p[0] <= r.x + r.dx * r.len && p[1] >= r.y && p[1] <= r.y + r.dy * r.len; }); });
      narrow.slice(0, 2).forEach(function (p) { things.traps.push(p); });
    });
    /* ways between zones */
    [[18, 21, 0], [36, 19, 1], [41, 14, 2]].forEach(function (d) { map[at(d[0], d[1])] = 3; things.gates.push({ x: d[0], y: d[1], z: d[2] }); });
    [[9, 14], [29, 14]].forEach(function (d) { map[at(d[0], d[1])] = 2; things.doors.push(at(d[0], d[1])); });
    return { map: map, zone: zone, things: things };
  }
  /* how to get from here to there on foot */
  function route(map, blocked, sx, sy, tx, ty) {
    var from = new Int16Array(MW * MH).fill(-1), q = [sy * MW + sx], goal = ty * MW + tx, i, near = q[0], best = 1e9;
    from[q[0]] = q[0];
    for (i = 0; i < q.length; i++) {
      var c = q[i], far = Math.abs(c % MW - tx) + Math.abs((c / MW | 0) - ty);
      if (far < best) { best = far; near = c; }
      if (c === goal) break;
      [1, -1, MW, -MW].forEach(function (d) { var n = c + d; if (n >= 0 && n < map.length && from[n] < 0 && !map[n] && !blocked[n]) { from[n] = c; q.push(n); } });
    }
    var out = [], k = from[goal] >= 0 ? goal : near;
    while (k !== from[k]) { out.unshift([k % MW, k / MW | 0]); k = from[k]; }
    return out;
  }

  /* =======================================================
     Walls and floors, one look per zone
     ======================================================= */
  var LOOK = [
    { cap: '#a8683a', hi: '#d79a58', lo: '#7a4627', floor: function (g, x, y, r) {
      K.px(g, x, y, 24, 24, '#c59a68'); var i;
      for (i = 0; i < 9; i++) K.px(g, x + r() * 22, y + r() * 23, 2, 1, ['#b3875a', '#d6ae7c', '#a67a4e'][i % 3]);
      if (r() < 0.25) { K.px(g, x + 3 + r() * 14, y + 4 + r() * 14, 3, 2, '#8d7a63'); }
      if (r() < 0.3) for (i = 0; i < 5; i++) K.px(g, x + r() * 22, y + 19 + r() * 3, 1, 3, r() < 0.5 ? '#74ad4e' : '#9bcf64');
    }, face: function (g, x, y, r) {
      K.px(g, x, y, 24, 14, '#d79a58'); for (var i = 0; i < 24; i += 8) { K.px(g, x + i, y, 1, 14, '#a8683a'); K.px(g, x + i + 1, y, 1, 14, '#e8b273'); }
      for (i = 0; i < 24; i++) for (var j = 0; j < 4; j++) K.px(g, x + i, y + 1 + j, 1, 1, (x + i + j) % 12 < 6 ? '#2f2423' : '#f7bf3f');
      K.px(g, x, y + 5, 24, 1, '#b9781c'); if (r() < 0.3) K.px(g, x + 4 + r() * 14, y + 8, 2, 2, '#7a4627'); K.px(g, x, y + 13, 24, 1, '#7a4627');
    } },
    { cap: '#3f4f78', hi: '#6a7fb4', lo: '#2a3658', floor: function (g, x, y, r) {
      var d = (x + y) / 24 % 2; K.px(g, x, y, 24, 24, d ? '#5f7ba8' : '#6786b5'); K.px(g, x, y, 24, 1, '#7492c0'); K.px(g, x, y, 1, 24, '#7492c0');
      for (var i = 0; i < 6; i++) K.px(g, x + 2 + r() * 20, y + 2 + r() * 20, 1, 1, d ? '#6c89b8' : '#5a769f');
    }, face: function (g, x, y, r) {
      K.px(g, x, y, 24, 14, '#ece4d6'); K.px(g, x, y, 24, 1, '#cdbfa9'); K.px(g, x, y + 11, 24, 3, '#a68b6a'); K.px(g, x, y + 11, 24, 1, '#c9ae8b');
      var k = r();
      if (k < 0.16) { K.px(g, x + 5, y + 2, 14, 8, '#2b5fa8'); K.px(g, x + 6, y + 3, 12, 6, '#3f7fd6'); K.px(g, x + 7, y + 4, 6, 1, '#cfe3ff'); K.px(g, x + 7, y + 6, 9, 1, '#9cc4f5'); K.px(g, x + 14, y + 4, 2, 4, '#cfe3ff'); }
      else if (k < 0.3) { K.px(g, x + 8, y + 2, 8, 8, INK); K.px(g, x + 9, y + 3, 6, 6, '#ffffff'); K.px(g, x + 11, y + 4, 1, 3, INK); K.px(g, x + 12, y + 6, 2, 1, INK); }
      else if (k < 0.42) { K.px(g, x + 6, y + 3, 4, 5, '#fff3a8'); K.px(g, x + 11, y + 2, 4, 5, '#ffb3c7'); K.px(g, x + 15, y + 5, 4, 4, '#b6ecc4'); }
    } },
    { cap: '#5a3826', hi: '#8a5a3c', lo: '#3a2218', floor: function (g, x, y, r) {
      K.px(g, x, y, 24, 24, '#8d6a50'); for (var j = 0; j < 24; j += 6) { K.px(g, x, y + j, 24, 1, '#74543e'); var s = (j / 6 % 2 * 9 + (x / 24 % 3) * 5) % 24; K.px(g, x + s, y + j, 1, 6, '#74543e'); if (r() < 0.5) K.px(g, x + (s + 5) % 20, y + j + 3, 5, 1, '#9a765a'); }
    }, face: function (g, x, y, r) {
      K.px(g, x, y, 24, 14, '#3a2218');
      for (var row = 0; row < 2; row++) { for (var i = 1; i < 23;) { var w = 2 + Math.floor(r() * 2), hh = 4 + Math.floor(r() * 2), ink = ['#c94c47', '#3f73c4', '#4a9147', '#d9a03c', '#e4ddd0', '#6a5a90'][Math.floor(r() * 6)]; if (i + w > 23) break; if (r() > 0.12) { K.px(g, x + i, y + 6 + row * 7 - hh, w, hh, ink); K.px(g, x + i, y + 7 + row * 7 - hh + 1, w, 1, '#fff3c2'); } i += w + (r() < 0.3 ? 1 : 0); } K.px(g, x, y + 6 + row * 7, 24, 1, '#8a5a3c'); }
    } },
    { cap: '#241b4a', hi: '#5a3d94', lo: '#120c2c', floor: function (g, x, y, r) {
      K.px(g, x, y, 24, 24, '#2b2158'); var ink = ['#ff5aa8', '#4dffa6', '#ffd257', '#6fd0ff', '#b98cff'];
      for (var i = 0; i < 4; i++) { var px0 = x + 2 + r() * 18, py = y + 2 + r() * 18, c = K.mix(ink[Math.floor(r() * 5)], '#2b2158', 0.35); if (i % 2) { K.px(g, px0, py, 3, 1, c); K.px(g, px0 + 2, py + 1, 1, 2, c); } else { K.px(g, px0, py, 2, 2, c); } }
    }, face: function (g, x, y, r) {
      K.px(g, x, y, 24, 14, '#35285f'); for (var j = 0; j < 14; j += 4) { K.px(g, x, y + j, 24, 1, '#241b4a'); K.px(g, x + (j % 8 ? 6 : 0), y + j, 1, 4, '#241b4a'); K.px(g, x + (j % 8 ? 18 : 12), y + j, 1, 4, '#241b4a'); }
      K.px(g, x, y + 2, 24, 1, '#ff5aa8'); K.px(g, x, y + 1, 24, 1, '#8c3a7c'); K.px(g, x, y + 3, 24, 1, '#8c3a7c'); if (r() < 0.2) { K.px(g, x + 8, y + 6, 7, 6, INK); K.px(g, x + 9, y + 7, 5, 4, '#4dffa6'); }
    } },
    { cap: '#6d6577', hi: '#a79db2', lo: '#4a4452', floor: function (g, x, y, r) {
      K.px(g, x, y, 24, 24, '#57505f'); for (var j = 0; j < 2; j++) for (var i = 0; i < 2; i++) { K.px(g, x + i * 12, y + j * 12, 11, 11, ['#b0a2a2', '#a4979c', '#bcafab'][Math.floor(r() * 3)]); K.px(g, x + i * 12, y + j * 12, 11, 1, '#d6cbc4'); if (r() < 0.2) K.px(g, x + i * 12 + 3, y + j * 12 + 5, 4, 1, '#83767f'); }
    }, face: function (g, x, y, r) {
      K.px(g, x, y, 24, 14, '#8a8094'); K.px(g, x, y, 24, 2, '#c3bccb'); K.px(g, x, y + 12, 24, 2, '#57505f'); K.px(g, x + 11, y + 2, 1, 10, '#6d6577');
      if (r() < 0.25) { K.px(g, x + 3, y + 4, 16, 7, '#4a4452'); for (var i = 0; i < 7; i++) K.px(g, x + 4 + i * 2, y + 5, 1, 5, '#a79db2'); }
      else if (r() < 0.25) { K.px(g, x + 2, y + 6, 20, 6, '#a8683a'); for (i = 0; i < 9; i++) K.px(g, x + 3 + r() * 16, y + 2 + r() * 5, 3, 2, i % 3 ? '#4a9147' : '#7cbd58'); }
    } }
  ];
  function paint(w) {
    var l = K.layer(MW * TILE, MH * TILE), g = l.g, x, y, r = K.dice(9), solid = function (a, b) { return a < 0 || b < 0 || a >= MW || b >= MH || w.map[b * MW + a] === 1; };
    for (y = 0; y < MH; y++) for (x = 0; x < MW; x++) {
      var z = w.zone[y * MW + x], k = LOOK[z], X = x * TILE, Y = y * TILE;
      if (!solid(x, y)) {
        k.floor(g, X, Y, r);
        if (solid(x, y - 1)) { g.fillStyle = 'rgba(20,14,40,.28)'; g.fillRect(X, Y, 24, 4); }
        if (solid(x - 1, y)) { g.fillStyle = 'rgba(20,14,40,.16)'; g.fillRect(X, Y, 3, 24); }
        continue;
      }
      var face = !solid(x, y + 1);
      K.px(g, X, Y, 24, 24, k.cap);
      for (var i = 0; i < 4; i++) K.px(g, X + 2 + r() * 19, Y + 2 + r() * (face ? 5 : 19), 3, 1, r() < 0.5 ? k.lo : k.hi);
      if (!solid(x, y - 1)) { K.px(g, X, Y, 24, 1, INK); K.px(g, X, Y + 1, 24, 1, k.hi); }
      if (!solid(x - 1, y)) { K.px(g, X, Y, 1, 24, INK); K.px(g, X + 1, Y + 1, 1, face ? 9 : 23, k.hi); }
      if (!solid(x + 1, y)) { K.px(g, X + 23, Y, 1, 24, INK); K.px(g, X + 22, Y + 1, 1, face ? 9 : 23, k.lo); }
      if (face) { k.face(g, X, Y + 10, r); K.px(g, X, Y + 9, 24, 1, INK); if (!solid(x - 1, y)) K.px(g, X, Y + 10, 1, 14, INK); if (!solid(x + 1, y)) K.px(g, X + 23, Y + 10, 1, 14, INK); }
    }
    /* each room has its own marked-out floor */
    w.things.rooms.forEach(function (m) {
      var X = m.x * TILE, Y = m.y * TILE, W = m.w * TILE, H = m.h * TILE, ink = ['#f7bf3f', '#cfe3ff', '#d9a03c', '#4dffa6', '#fff3c2'][m.z];
      for (var i = 6; i < W - 6; i += 6) { K.px(g, X + i, Y + 6, 3, 1, ink); K.px(g, X + i, Y + H - 6, 3, 1, ink); }
      for (i = 6; i < H - 6; i += 6) { K.px(g, X + 6, Y + i, 1, 3, ink); K.px(g, X + W - 7, Y + i, 1, 3, ink); }
    });
    return l;
  }

  /* =======================================================
     Landmarks. Each is drawn on its tile: x is its middle, y
     its feet, t the time
     ======================================================= */
  function box(g, x, y, w, h, ink, hi, lo) { K.px(g, x - 1, y - 1, w + 2, h + 2, INK); K.px(g, x, y, w, h, ink); if (hi) { K.px(g, x, y, w, 1, hi); K.px(g, x, y, 1, h, hi); } if (lo) { K.px(g, x, y + h - 1, w, 1, lo); K.px(g, x + w - 1, y, 1, h, lo); } }
  var ART = {
    nail: function (g, x, y, t) { box(g, x - 16, y - 12, 32, 6, '#d79a58', '#f0bd80', '#a8683a'); [-14, 11].forEach(function (d) { box(g, x + d, y - 5, 3, 5, '#8f541c'); }); [-9, 0, 9].forEach(function (d, i) { K.px(g, x + d - 1, y - 16 - i * 2, 3, 1, INK); K.px(g, x + d, y - 15 - i * 2, 1, 4 + i * 2, '#d5deee'); }); var s = Math.round(Math.abs(Math.sin(t * 2)) * 3); K.px(g, x + 6, y - 27 - s, 8, 4, INK); K.px(g, x + 7, y - 26 - s, 6, 2, '#aeb8c9'); K.px(g, x + 9, y - 23 - s, 2, 8, '#b9824a'); },
    crane: function (g, x, y, t) {
      var a = Math.round(Math.sin(t * 0.9) * 5), i; box(g, x - 9, y - 6, 18, 6, '#6d7689', '#aeb8c9', '#4a5267'); box(g, x - 3, y - 46, 6, 40, '#f7bf3f', '#fff0ae', '#c47a17');
      for (i = 0; i < 40; i += 6) { K.px(g, x - 2, y - 44 + i, 2, 1, '#2f2423'); K.px(g, x, y - 42 + i, 2, 1, '#2f2423'); }
      box(g, x - 14, y - 50, 34, 4, '#f7bf3f', '#fff0ae', '#c47a17'); box(g, x - 16, y - 51, 6, 7, '#6d7689', '#aeb8c9'); K.px(g, x + 14 + a / 3, y - 46, 1, 18, INK); box(g, x + 9 + a, y - 28, 11, 3, '#d8453b', '#f47a66', '#9c2a2e');
    },
    locker: function (g, x, y) { [-11, 0].forEach(function (d, i) { box(g, x + d, y - 28, 10, 28, i ? '#3f73c4' : '#5f8fd8', '#9cc4f5', '#2c569c'); [0, 2, 4].forEach(function (s) { K.px(g, x + d + 2, y - 25 + s, 6, 1, '#234680'); }); K.px(g, x + d + 7, y - 14, 1, 3, '#ffe08a'); }); K.px(g, x - 9, y - 35, 13, 6, INK); K.px(g, x - 7, y - 34, 9, 3, '#ffc93c'); K.px(g, x - 8, y - 31, 11, 1, '#d98f1c'); K.px(g, x - 6, y - 34, 3, 1, '#fff0a8'); },
    lot: function (g, x, y, t) { K.cone(g, x - 12, y); K.cone(g, x + 12, y); box(g, x - 13, y - 26, 26, 12, '#fccb4d', '#fff0ae', '#c47a17'); for (var i = 0; i < 26; i++) K.px(g, x - 13 + i, y - 17, 1, 3, i % 8 < 4 ? '#2f2423' : '#f7bf3f'); say(g, 'SOON', x + 1, y - 25, INK, 0, 1); K.px(g, x - 1, y - 14, 2, 14, '#8f541c'); if (t % 1 < 0.5) K.px(g, x - 1, y - 30, 3, 3, '#ff7a2c'); },
    plan: function (g, x, y, t) { box(g, x - 17, y - 32, 34, 23, '#f7fbff', '#ffffff', '#c9d3e4'); K.px(g, x - 17, y - 32, 34, 4, '#3f73c4'); [[0, 9, '#ff7a2c'], [5, 12, '#4a9147'], [13, 10, '#c94c47'], [20, 10, '#6a5a90']].forEach(function (b, i) { K.px(g, x - 15 + b[0], y - 26 + i * 4, b[1], 2, b[2]); }); K.px(g, x - 15 + Math.floor(t * 3) % 30, y - 28, 1, 18, '#ff4d45'); [-14, 12].forEach(function (d) { K.px(g, x + d, y - 8, 2, 8, '#6d7689'); }); },
    radio: function (g, x, y, t) { box(g, x - 16, y - 11, 32, 6, '#a8683a', '#d79a58', '#7a4627'); [-14, 12].forEach(function (d) { K.px(g, x + d, y - 4, 3, 4, '#7a4627'); }); box(g, x - 5, y - 26, 10, 14, '#2f3550', '#5b6a96', '#1b2036'); K.px(g, x + 2, y - 35, 2, 9, INK); K.px(g, x - 3, y - 24, 6, 4, '#7fe0a0'); K.px(g, x - 3, y - 18, 6, 1, '#5b6a96'); K.px(g, x - 3, y - 16, 6, 1, '#5b6a96'); for (var i = 0; i < 3; i++) if (t * 3 % 4 > i) { K.px(g, x + 6 + i * 3, y - 36 + i, 1, 7 - i * 0, '#ffd257'); } },
    house: function (g, x, y) { box(g, x - 13, y - 17, 26, 17, '#ece4d6', '#ffffff', '#c5b69c'); for (var i = 0; i < 11; i++) { K.px(g, x - 17 + i * 1.5, y - 18 - i, 34 - i * 3, 1, i === 0 || i === 10 ? INK : i % 3 ? '#b8514a' : '#d8695e'); } box(g, x - 3, y - 11, 7, 11, '#3f73c4', '#6fa4ea'); K.px(g, x + 2, y - 6, 1, 1, '#ffe08a'); box(g, x - 11, y - 13, 5, 5, '#9ed4f5'); box(g, x + 7, y - 13, 5, 5, '#9ed4f5'); },
    cabinet: function (g, x, y, t) { box(g, x - 12, y - 32, 24, 32, '#8d99b3', '#c3ccdd', '#5d6a86'); for (var i = 0; i < 3; i++) { var o = i === Math.floor(t / 1.5) % 3 ? 2 : 0; box(g, x - 10 - o / 2, y - 30 + i * 10, 20 + o, 8, o ? '#aeb8c9' : '#9aa6bb', '#dfe5ee', '#6d7689'); K.px(g, x - 3, y - 27 + i * 10, 6, 2, '#fff3c2'); } },
    spot: function (g, x, y, t) { box(g, x - 17, y - 13, 34, 7, '#7a4a30', '#a5704c', '#5a3322'); [-15, 13].forEach(function (d) { K.px(g, x + d, y - 5, 3, 5, '#5a3322'); }); box(g, x - 12, y - 17, 10, 5, '#ffffff', 0, '#cfd8e6'); K.px(g, x - 10, y - 15, 6, 1, '#8d99b3'); K.px(g, x + 9, y - 27, 1, 13, INK); K.px(g, x + 3, y - 30, 12, 4, INK); K.px(g, x + 4, y - 29, 10, 2, '#4a9147'); g.globalAlpha = 0.28; for (var i = 0; i < 9; i++) K.px(g, x + 9 - i, y - 26 + i, i * 2 + 1, 1, '#fff3a8'); g.globalAlpha = 1; var m = Math.round(Math.sin(t * 1.4) * 4); K.px(g, x - 9 + m, y - 26, 7, 7, INK); K.px(g, x - 8 + m, y - 25, 5, 5, '#cfe8ff'); K.px(g, x - 3 + m, y - 20, 3, 3, '#8f541c'); },
    match: function (g, x, y, t) { box(g, x - 17, y - 32, 34, 26, '#8f541c', '#c98a35', '#5a3014'); for (var i = 0; i < 6; i++) { var on = Math.floor(t * 1.4) % 6 === i; box(g, x - 14 + i % 3 * 10, y - 29 + (i / 3 | 0) * 11, 7, 8, on ? '#ffd257' : '#ffffff', 0, '#cfd8e6'); K.px(g, x - 13 + i % 3 * 10, y - 27 + (i / 3 | 0) * 11, 4, 1, '#8d99b3'); K.px(g, x - 13 + i % 3 * 10, y - 25 + (i / 3 | 0) * 11, 5, 1, '#8d99b3'); } [-14, 12].forEach(function (d) { K.px(g, x + d, y - 5, 2, 5, '#5a3014'); }); },
    clinic: function (g, x, y, t) { box(g, x - 16, y - 13, 32, 13, '#3f73c4', '#6fa4ea', '#2c569c'); say(g, 'TAX', x + 1, y - 10, '#ffffff', 0, 1); for (var i = 0; i < 5; i++) { K.px(g, x + 5, y - 16 - i * 2, 9, 3, INK); K.px(g, x + 6, y - 15 - i * 2, 7, 1, i % 2 ? '#ffd83c' : '#fff0a8'); } box(g, x - 13, y - 22, 12, 8, '#ffffff', 0, '#cfd8e6'); K.px(g, x - 11, y - 20, 8, 1, '#8d99b3'); K.px(g, x - 11, y - 18, 5, 1, '#8d99b3'); if (t % 1.6 < 0.2) K.px(g, x + 8, y - 25, 1, 1, '#ffffff'); },
    'case': function (g, x, y, t) { box(g, x - 14, y - 10, 28, 10, '#6d6577', '#a79db2', '#4a4452'); box(g, x - 11, y - 26, 22, 14, '#7a4a30', '#b07850', '#5a3322'); K.px(g, x - 4, y - 30, 8, 3, INK); K.px(g, x - 3, y - 29, 6, 2, '#5a3322'); K.px(g, x - 11, y - 20, 22, 1, '#5a3322'); K.px(g, x - 2, y - 21, 4, 3, '#ffd257'); if (t % 2 < 0.25) { K.px(g, x + 6, y - 25, 1, 5, '#ffffff'); K.px(g, x + 4, y - 23, 5, 1, '#ffffff'); } },
    slot: function (g, x, y, t) {
      box(g, x - 17, y - 44, 34, 44, '#d8453b', '#f47a66', '#9c2a2e'); box(g, x - 14, y - 52, 28, 9, '#fccb4d', '#fff0ae', '#c47a17'); say(g, '777', x + 1, y - 51, '#9c2a2e', 0, 1);
      box(g, x - 13, y - 36, 26, 14, '#fff6ea', 0, '#cdbccb'); [-9, 0, 9].forEach(function (d, i) { var k = Math.floor(t * 3 + i * 2) % 3; K.px(g, x + d - 2, y - 32, 5, 6, ['#ffc93c', '#3f73c4', '#c94c47'][k]); K.px(g, x + d - 1, y - 31, 2, 1, '#ffffff'); }); K.px(g, x - 5, y - 36, 1, 14, INK); K.px(g, x + 4, y - 36, 1, 14, INK);
      for (var i = 0; i < 9; i++) K.px(g, x - 15 + i * 4 - (i > 7 ? 2 : 0), y - 40, 2, 2, Math.floor(t * 4 + i) % 3 ? '#8f2a2e' : '#fff3a8'); box(g, x - 11, y - 16, 22, 9, '#9c2a2e', '#c94c47'); K.px(g, x + 18, y - 38, 3, 3, INK); K.px(g, x + 19, y - 36, 2, 12, '#aeb8c9'); K.px(g, x + 18, y - 40, 4, 4, '#ff4d45');
    },
    arcade: function (g, x, y, t) { [-10, 10].forEach(function (d, i) { var c = i ? '#3f73c4' : '#6a3fa0'; box(g, x + d - 8, y - 38, 16, 38, c, K.mix(c, '#ffffff', 0.4), K.mix(c, '#000000', 0.35)); box(g, x + d - 6, y - 30, 12, 10, '#101a2c'); var f = Math.floor(t * 6 + i * 4) % 10; K.px(g, x + d - 5 + f, y - 25 - Math.round(Math.abs(Math.sin(f)) * 3), 2, 2, i ? '#ffd257' : '#4dffa6'); K.px(g, x + d - 5, y - 22, 10, 1, '#ff5aa8'); K.px(g, x + d - 6, y - 36, 12, 3, i ? '#ffd257' : '#4dffa6'); K.px(g, x + d - 7, y - 17, 14, 3, '#2f3550'); K.px(g, x + d - 3, y - 19, 1, 3, '#d5deee'); K.px(g, x + d + 2, y - 17, 2, 1, '#ff4d45'); }); },
    flip: function (g, x, y, t) { box(g, x - 19, y - 32, 38, 22, '#1b1e2c', '#3d4358', '#0c0e16'); for (var i = 0; i < 10; i++) { var a = i % 5, b = i / 5 | 0; K.px(g, x - 17 + a * 7, y - 30 + b * 10, 6, 8, '#2c3148'); var f = Math.floor(t * 2 + i * 1.7) % 7; if (f) say(g, 'LUCIANTEAM'.charAt(i), x - 16 + a * 7, y - 30 + b * 10, '#fff3c2'); K.px(g, x - 17 + a * 7, y - 26 + b * 10, 6, 1, '#1b1e2c'); } [-14, 12].forEach(function (d) { K.px(g, x + d, y - 9, 2, 9, '#6d7689'); }); },
    birds: function (g, x, y, t, s) { box(g, x - 3, y - 22, 6, 22, '#8f541c', '#c98a35', '#5a3014'); K.px(g, x - 14, y - 28, 28, 7, INK); K.px(g, x - 13, y - 27, 26, 5, '#a8683a'); for (var i = 0; i < 12; i++) K.px(g, x - 13 + i * 2.2, y - 27 + i % 3, 3, 1, i % 2 ? '#d79a58' : '#7a4627'); if (s) return; [-8, 0, 8].forEach(function (d, i) { var b = Math.sin(t * 3 + i * 2) > 0.4 ? 1 : 0; K.px(g, x + d - 3, y - 34 - b, 7, 6, INK); K.px(g, x + d - 2, y - 33 - b, 5, 4, ['#8d99b3', '#aeb8c9', '#7f8aa6'][i]); K.px(g, x + d - 1, y - 32 - b, 1, 1, INK); K.px(g, x + d - 4, y - 31 - b, 2, 1, '#ff9d3c'); }); },
    vault: function (g, x, y, t, s) { box(g, x - 17, y - 36, 34, 36, '#6d7689', '#aeb8c9', '#4a5267'); if (s) { box(g, x - 13, y - 32, 26, 28, '#1b1e2c'); K.px(g, x - 6, y - 12, 12, 6, '#d98f1c'); K.px(g, x - 5, y - 15, 10, 4, '#ffd83c'); return; } for (var i = -12; i <= 12; i++) { var h = Math.round(Math.sqrt(144 - i * i)); K.px(g, x + i, y - 18 - h, 1, h * 2, Math.abs(i) > 10 ? '#4a5267' : i < -4 ? '#c3ccdd' : '#9aa6bb'); } for (i = 0; i < 4; i++) { var a = t * 0.4 + i * Math.PI / 4; for (var k = -8; k <= 8; k++) K.px(g, x + Math.cos(a) * k, y - 18 + Math.sin(a) * k, 1, 1, '#4a5267'); } K.px(g, x - 2, y - 20, 4, 4, '#ffd257'); },
    frame: function (g, x, y, t) { box(g, x - 17, y - 34, 34, 24, '#c98a35', '#ffe08a', '#8f541c'); K.px(g, x - 14, y - 31, 28, 18, '#fffaf0'); K.px(g, x - 9, y - 28, 18, 2, '#2f6b3c'); K.px(g, x - 11, y - 24, 22, 1, '#8d99b3'); K.px(g, x - 8, y - 22, 16, 1, '#8d99b3'); K.px(g, x + 5, y - 20, 5, 5, '#e0a01c'); K.px(g, x + 6, y - 15, 1, 2, '#c94c47'); K.px(g, x + 8, y - 15, 1, 2, '#c94c47'); if (t % 2.4 < 0.3) K.px(g, x - 14 + (t % 2.4) * 80, y - 31, 3, 18, 'rgba(255,255,255,.7)'); [-12, 10].forEach(function (d) { K.px(g, x + d, y - 9, 2, 9, '#6d6577'); }); },
    stairs: function (g, x, y, t) { for (var i = 0; i < 5; i++) { box(g, x - 16 + i * 6, y - 5 - i * 5, 32 - i * 6, 5, i > 2 ? '#c98a35' : '#c3bccb', i > 2 ? '#ffe08a' : '#ffffff', i > 2 ? '#8f541c' : '#8a8094'); } K.px(g, x + 13, y - 42, 1, 16, INK); var w = Math.sin(t * 5) > 0 ? 1 : 0; K.px(g, x + 3, y - 42 + w, 10, 6, INK); K.px(g, x + 4, y - 41 + w, 9, 4, '#2f8f5a'); },
    exit: function (g, x, y, t) { box(g, x - 21, y - 46, 42, 46, '#fccb4d', '#fff0ae', '#c47a17'); for (var i = 0; i < 42; i++) for (var j = 0; j < 5; j++) K.px(g, x - 21 + i, y - 45 + j, 1, 1, (i + j + Math.floor(t * 8)) % 12 < 6 ? '#2f2423' : '#f7bf3f'); box(g, x - 15, y - 34, 30, 34, '#1b2466'); var o = Math.round((Math.sin(t * 1.5) + 1) * 2.5); g.globalAlpha = 0.9; K.px(g, x - 14 + 14 - o - 1, y - 33, o * 2 + 2, 33, '#fff6cf'); g.globalAlpha = 1; K.px(g, x - 15, y - 34, 14 - o, 34, '#aeb8c9'); K.px(g, x + 1 + o, y - 34, 14 - o, 34, '#9aa6bb'); say(g, 'EXIT', x + 1, y - 43 + 1, '#ffffff', INK, 1); }
  };

  var CSS = '.g8.playing>a{display:none}.gm{position:absolute;inset:0;overflow:hidden;color:#fff;touch-action:none;-webkit-user-select:none;user-select:none;background:#0b0a18;font-size:0;line-height:0}' +
    '.g8 .gm canvas{position:static;opacity:1;transition:none;display:block;image-rendering:pixelated}.g8 .gm>.gm-w,.g8 .gm>.gm-fx{position:absolute;left:0;top:0}.gm>.gm-fx{z-index:9;pointer-events:none}' +
    '.gm button{cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;flex:none}' +
    '.gb{position:relative;display:inline-flex;align-items:center;justify-content:center;gap:calc(var(--u)*4);min-height:calc(var(--u)*18);padding:calc(var(--u)*4) calc(var(--u)*8) calc(var(--u)*5);background:#fccb4d;box-shadow:inset 0 var(--u) 0 #fff0ae,inset 0 calc(var(--u)*-2) 0 #c47a17,0 0 0 var(--u) #231a26;margin:var(--u)}' +
    '.gb:hover{background:#ffdf77}.gb:active{transform:translateY(var(--u));box-shadow:inset 0 var(--u) 0 #c47a17,0 0 0 var(--u) #231a26}.gb:disabled{filter:grayscale(1) brightness(.7);cursor:default}' +
    '.gb.red{background:#d8453b;box-shadow:inset 0 var(--u) 0 #f79a86,inset 0 calc(var(--u)*-2) 0 #9c2a2e,0 0 0 var(--u) #231a26}.gb.red:hover{background:#ea5a4d}.gb.dim{background:#3d4a7c;box-shadow:inset 0 var(--u) 0 #7a8cc8,inset 0 calc(var(--u)*-2) 0 #273056,0 0 0 var(--u) #231a26}.gb.dim:hover{background:#4c5b94}' +
    '.gb.sm{min-height:calc(var(--u)*15);padding:calc(var(--u)*3) calc(var(--u)*5) calc(var(--u)*4)}.gm :is(button,a,[tabindex]):focus-visible{outline:calc(var(--u)*1) solid #fff;outline-offset:calc(var(--u)*1)}' +
    '.gm-p{position:absolute;z-index:5;inset:0;display:flex;align-items:center;justify-content:center;background:rgb(11 10 24/.62)}.gm-p.low{align-items:flex-end;background:none;padding-bottom:calc(var(--u)*6)}' +
    '.gm-b{position:relative;box-sizing:border-box;max-height:calc(100% - var(--u)*8);overflow:hidden auto;scrollbar-width:none;background:#2a2140;padding:calc(var(--u)*13) calc(var(--u)*8) calc(var(--u)*8);box-shadow:inset 0 0 0 var(--u) #fccb4d,inset 0 0 0 calc(var(--u)*2) #9a5a12,0 0 0 var(--u) #231a26,0 calc(var(--u)*3) 0 var(--u) rgb(0 0 0/.35);display:flex;flex-direction:column;align-items:center;gap:calc(var(--u)*6)}.gm-b::-webkit-scrollbar{display:none}' +
    '.gm .gm-haz{position:absolute;left:calc(var(--u)*2);top:calc(var(--u)*2)}.gm-r{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:calc(var(--u)*4)}.gm-x{position:absolute;right:calc(var(--u)*3);top:calc(var(--u)*3);z-index:2}' +
    '.gm-hud{position:absolute;z-index:3;left:calc(var(--u)*4);right:calc(var(--u)*4);top:calc(var(--u)*4);display:flex;justify-content:space-between;align-items:flex-start;pointer-events:none}.gm-hud button{pointer-events:auto}' +
    '.g8 .gm>.gm-pad{position:absolute;left:auto;top:auto;z-index:3;bottom:calc(var(--u)*8);touch-action:none;opacity:.82;display:none}.g8 .gm>.gm-pad.d{left:calc(var(--u)*6)}.g8 .gm>.gm-pad.a{right:calc(var(--u)*10);bottom:calc(var(--u)*22)}.g8 .gm.touch>.gm-pad{display:block}.gm.hush .gm-pad,.gm.hush .gm-hud{visibility:hidden}' +
    '.gm-sel{position:absolute;z-index:4;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:space-evenly;padding:calc(var(--u)*4)}.gm-crew{display:flex;justify-content:center;gap:calc(var(--u)*3)}.gm-crew button{position:relative;padding:calc(var(--u)*3) 0;background:rgb(20 16 48/.6);box-shadow:0 0 0 var(--u) #3d4a7c;margin:var(--u);display:flex;flex-direction:column;align-items:center;gap:calc(var(--u)*2)}.gm-crew button[aria-checked=true]{background:rgb(252 203 77/.24);box-shadow:0 0 0 var(--u) #fccb4d,0 0 0 calc(var(--u)*2) #9a5a12}' +
    '.gm-cards{display:grid;gap:calc(var(--u)*3)}.gm-line{display:flex;justify-content:center;padding:calc(var(--u)*3) calc(var(--u)*4);background:#fffaf0;box-shadow:0 0 0 var(--u) #231a26;margin:var(--u)}.gm-line:hover{background:#fff3c2}.gm-line.ok{background:#b6ecc4}.gm-line.no{background:#f7b3a8}.gm-line.hint{animation:gmh 1.6s steps(2) infinite}@keyframes gmh{50%{background:#ffe9a6}}' +
    '.gm .sr{font-size:13px;line-height:1}.gm-bar{position:relative;background:#120c2c;box-shadow:0 0 0 var(--u) #231a26}.gm-qr{background:#fff;padding:calc(var(--u)*8)}' +
    '.gm-start{position:absolute;z-index:2;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:calc(var(--u)*2);font-size:0;line-height:0}.g8 .gm-start canvas{position:static;opacity:1;transition:none;display:block}.gm-start .gb{min-width:calc(var(--u)*76);min-height:calc(var(--u)*24)}.gm-start .gb.sm{min-height:calc(var(--u)*15)}.gm-start .gb.red>*{animation:gmb 1.1s steps(2,jump-none) infinite}@keyframes gmb{from{opacity:1}to{opacity:.55}}@media(prefers-reduced-motion:reduce){.gm-start .gb.red>*,.gm-line.hint{animation:none}}';

  /* =======================================================
     Pieces of the screen: text, buttons and boards
     ======================================================= */
  function show(l) { l.c.style.width = 'calc(var(--u)*' + l.w + ')'; l.c.style.height = 'calc(var(--u)*' + l.h + ')'; l.c.setAttribute('aria-hidden', 'true'); return l.c; }
  function heard(str) { var s = make('span', 'sr'); s.textContent = str; return s; }
  function text(str, o) {
    o = o || {};
    var rows = even(str, o.w || 160), w = rows.reduce(function (n, r) { return Math.max(n, wide(r)); }, 1), l = K.layer(w + 1, rows.length * 10 - 2);
    rows.forEach(function (r, i) { if (r) say(l.g, r, o.left ? 0 : (w - wide(r)) / 2, i * 10, o.ink || '#f5efe0', o.back); });
    var e = make('div', 'gm-t', [show(l)]); e.appendChild(heard(str));
    e.set = function (s, ink) { var n = text(s, Object.assign({}, o, ink ? { ink: ink } : {})); e.textContent = ''; while (n.firstChild) e.appendChild(n.firstChild); };
    return e;
  }
  function big(str, ink, back) { var e = make('div', 'gm-t', [show(title(str, ink || GOLD, back))]); e.appendChild(heard(str)); return e; }
  function button(label, fn, cls, ink, large) {
    var b = make('button', 'gb' + (cls ? ' ' + cls : ''));
    b.type = 'button';
    b.label = function (s) { var l = K.layer(wide(s) + 1, 8); say(l.g, s, 0, 0, ink || (/red|dim/.test(cls) ? '#ffffff' : INK), /red|dim/.test(cls) ? 'rgba(20,10,30,.6)' : 0); b.textContent = ''; b.appendChild(show(large ? twice(l) : l)); b.appendChild(heard(s)); };
    b.label(label);
    b.addEventListener('click', function (e) { Sound.wake(); fn(e); });
    return b;
  }
  function row(kids) { return make('div', 'gm-r', kids); }
  function screen(w, h) { var l = K.layer(w, h); show(l); return l; }
  function hazard(w) { var l = K.layer(w, 7); for (var y = 0; y < 7; y++) for (var x = 0; x < w; x++) K.px(l.g, x, y, 1, 1, y === 6 ? '#b9781c' : (x + y) % 14 < 7 ? (y ? '#2f2423' : '#54423b') : y ? '#f7bf3f' : '#ffe08a'); var c = show(l); c.classList.add('gm-haz'); return c; }

  /* =======================================================
     A game
     ======================================================= */
  function Game(el, home, saved) {
    var self = this, wrap = make('div', 'gm hush'), cv = make('canvas', 'gm-w'), fx = make('canvas', 'gm-fx'), g = cv.getContext('2d'), f = fx.getContext('2d');
    var W, H, unit = 1, world, map, zoneOf, T, pictures, who = 0, skins, solid = {}, S, mode = 'hold', panel = null, t = 0, last = 0, wiping = null;
    var P = { x: 0, y: 0, dir: 'down', walk: 0, moving: false, safe: 0, path: null, goal: null, hearts: 3 }, cam = { x: 0, y: 0, shake: 0 }, keys = {}, pad = [0, 0], bits = [], notes = [], banner = null, quip = null, nearMark = null, zone = -1, live = heard('');
    live.setAttribute('aria-live', 'polite');
    wrap.appendChild(cv); wrap.appendChild(fx); wrap.appendChild(live);
    if (window.matchMedia('(pointer: coarse)').matches) wrap.classList.add('touch');
    /* the sign outside stays in view until the screen has filled */
    wrap.style.background = 'none'; cv.style.display = 'none';
    el.appendChild(wrap); el.classList.add('playing');
    wrap.tabIndex = -1;
    function inside() { el.finale = null; el.resting = true; wrap.style.background = ''; cv.style.display = ''; }

    function size() {
      var d = window.devicePixelRatio || 1, w = el.clientWidth * d, h = el.clientHeight * d;
      if (!w || !h) return;
      var z = Math.max(1, Math.floor(Math.min(w / 184, h / 186)));
      unit = z / d; wrap.style.setProperty('--u', unit + 'px');
      if (W === Math.ceil(w / z) && H === Math.ceil(h / z)) return;
      W = Math.ceil(w / z); H = Math.ceil(h / z);
      [cv, fx].forEach(function (c) { c.width = W; c.height = H; c.style.width = W * unit + 'px'; c.style.height = H * unit + 'px'; });
      g.imageSmoothingEnabled = f.imageSmoothingEnabled = false;
      if (mode === 'select') choose();
    }

    /* ---- the change of scene: the screen fills with blocks, then clears ---- */
    function wipe(then) {
      if (calm()) { then(); return; }
      wiping = { t: 0, then: then };
    }
    function drawWipe(dt) {
      if (!wiping) return;
      wiping.t += dt / 0.38;
      if (wiping.t >= 1 && wiping.then) { var fn = wiping.then; wiping.then = null; fn(); }
      f.clearRect(0, 0, W, H);
      var k = wiping.t < 1 ? wiping.t : 2 - wiping.t, n = 12;
      if (wiping.t >= 2) { wiping = null; return; }
      for (var y = 0; y * n < H; y++) for (var x = 0; x * n < W; x++) {
        var s = clamp((k * 1.7 - (x * n / W + y * n / H) * 0.35) * n, 0, n);
        if (s > 0) K.px(f, x * n + (n - s) / 2, y * n + (n - s) / 2, s, s, (x + y) % 2 ? '#231a26' : '#1b1430');
      }
    }

    /* ---- boards ---- */
    function board(o) {
      shut();
      var w = Math.min(W - 10, o.w || (W > 240 ? 236 : 184)), b = make('div', 'gm-b', [hazard(w - 4)]), p = make('div', 'gm-p' + (o.low ? ' low' : ''), [b]);
      b.style.width = 'calc(var(--u)*' + w + ')';
      b.setAttribute('role', 'dialog'); b.setAttribute('aria-modal', 'true'); b.setAttribute('aria-label', o.name || 'Game');
      panel = { el: p, box: b, w: w - 18, tick: o.tick, closed: o.closed, fixed: o.fixed, key: o.key };
      if (!o.fixed) { var x = button('X', function () { Sound.play('move'); shut(); }, 'sm red gm-x'); x.setAttribute('aria-label', 'Close'); b.appendChild(x); }
      if (o.title) b.appendChild(big(o.title));
      wrap.appendChild(p); keys = {}; pad = [0, 0]; P.path = null;
      return panel;
    }
    function add(kid) { panel.box.appendChild(kid); return kid; }
    function focus(e) { e = e || $('.gb:not(.gm-x):not(:disabled), .gm-line', panel.box) || $('.gb', panel.box); if (e) e.focus({ preventScroll: true }); }
    function shut() { if (!panel) return; var p = panel; panel = null; p.el.remove(); if (p.closed) p.closed(); if (!panel) wrap.focus({ preventScroll: true }); }

    /* ---- what is kept between visits ---- */
    function fresh(n) { return { who: n, seen: {}, jobs: {}, plans: {}, flags: {}, awards: {}, doors: {}, clues: {}, tokens: 100, time: 0, been: {}, gold: false, at: null }; }
    function save() { try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch (e) {} }
    function count(o) { return Object.keys(o).length; }
    function parts() { return [[count(S.seen), T.marks.length], [count(S.plans), T.plans.length], [count(S.flags), T.flags.length], [count(S.jobs), 6], [count(S.awards), count(AWARDS)]]; }
    function percent() { var a = 0, b = 0; parts().forEach(function (p) { a += p[0]; b += p[1]; }); return Math.floor(a / b * 100); }
    function award(id) {
      if (S.awards[id]) return;
      S.awards[id] = 1; notes.push({ head: 'ACHIEVEMENT', text: AWARDS[id][0], sub: AWARDS[id][1], t: 0 }); Sound.play('flag'); live.textContent = 'Achievement: ' + AWARDS[id][0] + '. ' + AWARDS[id][1]; save(); hud();
    }
    function note(head, txt) { notes.push({ head: head, text: txt, t: 0 }); live.textContent = head + '. ' + txt; }

    /* =====================================================
       Choosing who to be
       ===================================================== */
    var selecting = null;
    function choose() {
      if (selecting) selecting.remove();
      var one = Math.floor(Math.min(74, (W - 26) / 3)), roomy = H > 232 || W > 240 && H > 200, list = make('div', 'gm-crew'), info = make('div', 'gm-r'), go, pics = [];
      list.setAttribute('role', 'radiogroup'); list.setAttribute('aria-label', 'Choose your character');
      function tell() {
        var c = CREW[who];
        info.textContent = '';
        var d = make('div', 'gm-r', [big(wide(c.name) * 2 < W - 16 ? c.name : c.short), text(c.line, { w: Math.min(W - 24, 236) }), text('^ ' + c.perk + ': ' + c.perkText, { w: Math.min(W - 24, 236), ink: '#8fe3b0' })]);
        d.style.flexDirection = 'column'; info.appendChild(d);
        Array.from(list.children).forEach(function (b, i) { b.setAttribute('aria-checked', i === who); b.tabIndex = i === who ? 0 : -1; });
      }
      CREW.forEach(function (c, i) {
        var l = screen(one, roomy ? 70 : 46), b = make('button', '', [l.c, text(c.short, { ink: '#ffffff', back: INK })]);
        pics.push(l); b.type = 'button'; b.setAttribute('role', 'radio'); b.appendChild(heard(c.name));
        var pick = function (loud) { if (who === i) return; who = i; if (loud) Sound.play('move'); tell(); };
        b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') pick(true); });
        b.addEventListener('click', function () { Sound.wake(); pick(true); go.focus({ preventScroll: true }); });
        b.addEventListener('focus', function () { pick(true); });
        list.appendChild(b);
      });
      go = button('CONTINUE', function () { if (wiping && wiping.then) return; Sound.play('start'); wipe(function () { begin(who); }); }, 'red');
      selecting = make('div', 'gm-sel', [big(W > 210 ? 'CHOOSE YOUR CREW' : 'PICK YOUR CREW', '#ffffff', '#5a3d94'), list, info, go]);
      selecting.pics = pics; selecting.list = list; selecting.go = go;
      wrap.appendChild(selecting); tell();
    }
    /* what each one carries */
    function prop(g, i, x, y) {
      if (i === 1) { box(g, x + 7, y - 13, 4, 11, '#e9f1ff', '#ffffff', '#9cc4f5'); K.px(g, x + 8, y - 10, 2, 1, '#3f73c4'); K.px(g, x + 8, y - 7, 2, 1, '#3f73c4'); }
      if (i === 2) { box(g, x + 5, y - 15, 8, 10, '#a8683a', '#d79a58'); K.px(g, x + 6, y - 13, 6, 7, '#ffffff'); K.px(g, x + 7, y - 11, 4, 1, '#8d99b3'); K.px(g, x + 7, y - 9, 3, 1, '#8d99b3'); K.px(g, x + 7, y - 16, 4, 2, '#aeb8c9'); }
    }
    var scratch = null;
    function pad2() { var c = make('canvas'); c.width = FW; c.height = FH; return { c: c, g: c.getContext('2d', { willReadFrequently: true }), w: FW, h: FH }; }
    function drawSelect() {
      backdrop();
      selecting.pics.forEach(function (l, i) {
        var on = i === who, small = l.h < 60, s = scratch || (scratch = pad2()), b = Math.sin(t * 3 + i) > 0;
        s.g.clearRect(0, 0, FW, FH);
        var hammer = i === 0 ? { hammer: [1, on ? 0.5 + Math.sin(t * 6) * 0.6 : 0.4] } : {};
        l.g.clearRect(0, 0, l.w, l.h);
        for (var y = 0; y < l.h - 6; y++) { var k = Math.round(4 + y * 0.2); if (on) { l.g.globalAlpha = 0.16; K.px(l.g, l.w / 2 - k, y, k * 2, 1, '#fff3a8'); l.g.globalAlpha = 1; } }
        for (y = 0; y < 4; y++) K.px(l.g, l.w / 2 - 17 + y, l.h - 6 + y, 34 - y * 2, 1, on ? ['#ffe08a', '#fccb4d', '#c47a17', '#9a5a12'][y] : ['#6a7fb4', '#3d4a7c', '#2a3658', '#1b2036'][y]);
        K.man(s.g, FX, FY, CREW[i].ink, Object.assign({ view: 'front', head: (t + i * 1.3) % 3.2 > 3.05 ? 'blink' : 'front', bob: b ? -1 : 0, hands: [on && i ? [i === 1 ? -11 : -9, i === 1 ? -26 + Math.round(Math.sin(t * 7)) : -12] : [-8, -9], [8, -10]], over: on && i === 1 }, hammer)); prop(s.g, i, FX, FY);
        if (small) l.g.drawImage(s.c, l.w / 2 - FX, l.h - 5 - FY); else { var tw = twice(s); l.g.drawImage(tw.c, l.w / 2 - FX * 2, l.h - 5 - FY * 2); }
      });
    }
    var night = null;
    function backdrop() {
      if (!night || night.w !== W || night.h !== H) {
        night = K.layer(W, H); K.city(night, W, H); K.tint(night, '#120c2c', 0.55);
      }
      g.drawImage(night.c, 0, 0);
      for (var i = 0; i < 26; i++) { var y = H - (t * (6 + i % 5 * 3) + i * 47) % (H + 20); K.px(g, K.hash(i) * W + Math.sin(t + i) * 5, y, i % 4 ? 1 : 2, i % 4 ? 1 : 2, ['#ffd257', '#ff8a80', '#8fe3b0'][i % 3]); }
    }

    /* =====================================================
       Into the maze
       ===================================================== */
    function load() {
      if (world) return;
      world = build(); zoneOf = world.zone; T = world.things; pictures = paint(world);
      T.marks.forEach(function (m) { solid[m.y * MW + m.x] = m; if (m.id === 'slot' || m.id === 'exit') solid[m.y * MW + m.x - 1] = solid[m.y * MW + m.x + 1] = m; });
    }
    function begin(n, old) {
      load();
      S = old || fresh(n); who = S.who; map = world.map.slice();
      Object.keys(S.doors).forEach(function (d) { map[d] = 0; });
      S.flags[0] = 1;
      skins = frames(S.gold ? golden(CREW[who].ink) : CREW[who].ink);
      if (selecting) { selecting.remove(); selecting = null; }
      mode = 'play'; zone = -1; P.hearts = 3; P.safe = 0; P.dir = 'down'; bits = []; notes = []; T.gates.forEach(function (q) { q.lift = 0; });
      spawn(); controls(); hud(); wrap.classList.remove('hush');
      if (!old) help(); else wrap.focus({ preventScroll: true });
    }
    function spawn() { var p = S.at || [T.flags[0][0], T.flags[0][1]]; P.x = p[0] * TILE + 12; P.y = p[1] * TILE + 17; P.path = null; cam.x = P.x; cam.y = P.y; }
    function help() {
      var touch = wrap.classList.contains('touch');
      board({ name: 'How to play', title: 'HOW TO PLAY', fixed: true, closed: function () { note(ZONES[0].tag, 'Finish 2 jobs to open the gate'); } });
      add(text(touch ? 'Slide the pad to walk, or tap where you want to go. Tap A next to anything with a ! over it.' : 'Walk with the arrow keys or WASD, or click where you want to go. Press SPACE next to anything with a ! over it.', { w: panel.w }));
      add(text('Finish the JOBS in each zone to open its gate. Dodge what rolls and slams. Flags save your place.', { w: panel.w }));
      add(text('Some walls have a crack in them. Knock.', { w: panel.w, ink: '#8fe3b0' }));
      add(button('LET\'S BUILD', function () { Sound.play('ok'); shut(); }, 'red')); focus();
    }

    /* ---- the bar along the top ---- */
    var hudEl, hudInfo, muteB;
    function icon(name) {
      var l = K.layer(9, 9), q = l.g, ink = '#ffffff';
      if (name === 'pause') { K.px(q, 1, 1, 2, 7, ink); K.px(q, 6, 1, 2, 7, ink); } else { K.px(q, 0, 3, 2, 3, ink); K.px(q, 2, 2, 1, 5, ink); K.px(q, 3, 1, 1, 7, ink); if (name === 'on') { K.px(q, 5, 3, 1, 3, ink); K.px(q, 7, 2, 1, 5, ink); } else { [0, 1, 2, 3].forEach(function (i) { K.px(q, 5 + i, 3 + i, 1, 1, '#ff8a80'); K.px(q, 8 - i, 3 + i, 1, 1, '#ff8a80'); }); } }
      return show(l);
    }
    function muteIcon() { muteB.textContent = ''; muteB.appendChild(icon(Sound.off ? 'off' : 'on')); muteB.setAttribute('aria-label', Sound.off ? 'Turn sound on' : 'Mute sound'); }
    function toggleMute() { Sound.mute(!Sound.off); Sound.wake(); muteIcon(); Sound.play('move'); }
    function controls() {
      if (hudEl) return;
      hudInfo = screen(96, 34);
      muteB = button('', toggleMute, 'sm dim'); muteIcon();
      var pb = button('', function () { Sound.play('move'); rest(); }, 'sm dim'); pb.textContent = ''; pb.appendChild(icon('pause')); pb.setAttribute('aria-label', 'Pause');
      hudEl = make('div', 'gm-hud', [hudInfo.c, row([muteB, pb])]); wrap.appendChild(hudEl);
      var d = screen(62, 62), a = screen(34, 34), q = d.g;
      [[21, 1], [21, 41], [1, 21], [41, 21]].forEach(function (p, i) { box(q, p[0], p[1], 20, 20, '#3d4a7c', '#7a8cc8', '#273056'); say(q, ['^', '_', '<', '>'][i], p[0] + (i > 1 ? 9 : 8), p[1] + 7, '#ffffff'); }); K.px(q, 21, 21, 20, 20, '#3d4a7c');
      for (var y = -16; y <= 16; y++) { var r = Math.round(Math.sqrt(256 - y * y)); K.px(a.g, 17 - r, 17 + y, r * 2, 1, Math.abs(y) > 15 ? INK : '#d8453b'); K.px(a.g, 17 - r, 17 + y, 1, 1, INK); K.px(a.g, 16 + r, 17 + y, 1, 1, INK); if (y === -13) K.px(a.g, 11, 17 + y, 10, 1, '#f79a86'); } var A = twice(Object.assign(K.layer(6, 8), {})); say(A.g, 'A', 3, 4, '#ffffff'); a.g.drawImage(twice(word('A', '#ffffff')).c, 13, 10);
      d.c.className = 'gm-pad d'; a.c.className = 'gm-pad a';
      var steer = function (e) { if (e.buttons === 0 && e.type === 'pointermove') return; var b = d.c.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - 0.5, y = (e.clientY - b.top) / b.height - 0.5; P.path = null; pad = Math.sqrt(x * x + y * y) < 0.1 ? [0, 0] : Math.abs(x) > Math.abs(y) ? [Math.sign(x), 0] : [0, Math.sign(y)]; };
      d.c.addEventListener('pointerdown', function (e) { e.preventDefault(); Sound.wake(); try { d.c.setPointerCapture(e.pointerId); } catch (x) {} steer(e); }); d.c.addEventListener('pointermove', steer);
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { d.c.addEventListener(n, function () { pad = [0, 0]; }); });
      a.c.addEventListener('pointerdown', function (e) { e.preventDefault(); Sound.wake(); act(); });
      wrap.appendChild(d.c); wrap.appendChild(a.c);
    }
    function hud() {
      if (!hudInfo) return;
      var q = hudInfo.g, z = Math.max(0, zone), jobs = MARKS.filter(function (m) { return m.z === z && m.job; }), done = jobs.filter(function (m) { return S.jobs[m.id]; }).length, pc = percent();
      q.clearRect(0, 0, 96, 34); q.fillStyle = 'rgba(18,12,44,.78)'; q.fillRect(0, 0, 96, 34);
      say(q, ZONES[z].tag, 4, 3, '#ffffff'); say(q, pc + '%', 92 - wide(pc + '%'), 3, GOLD);
      K.px(q, 4, 13, 88, 4, '#3a3158'); K.px(q, 4, 13, 88 * pc / 100, 4, '#8fe3b0'); K.px(q, 4, 13, 88 * pc / 100, 1, '#d6ffe6');
      for (var i = 0; i < 3; i++) { K.px(q, 5 + i * 10, 21, 8, 6, INK); K.px(q, 4 + i * 10, 25, 9, 2, INK); K.px(q, 6 + i * 10, 22, 6, 3, i < P.hearts ? '#ffc93c' : '#4a4263'); K.px(q, 4 + i * 10, 25, 9, 1, i < P.hearts ? '#d98f1c' : '#362e52'); }
      var job = jobs.length ? 'JOBS ' + done + '/' + jobs.length : 'EXPLORE'; say(q, job, 92 - wide(job), 21, jobs.length && done === jobs.length ? '#8fe3b0' : '#ffffff');
      hudInfo.c.setAttribute('aria-hidden', 'true');
    }

    /* ---- pausing, with the map and the score ---- */
    function rest() {
      board({ name: 'Paused', title: 'PAUSED' });
      var p = parts(), z = Math.max(0, zone), beside = panel.w > 200, col = make('div', 'gm-r'), o = { w: beside ? 98 : panel.w };
      col.style.flexDirection = 'column';
      col.appendChild(text(ZONES[z].tag + ': ' + percent() + '%', { w: o.w, ink: GOLD }));
      col.appendChild(text(['LANDMARKS ' + p[0][0] + '/' + p[0][1], 'PLANS ' + p[1][0] + '/' + p[1][1], 'CHECKPOINTS ' + p[2][0] + '/' + p[2][1], 'AWARDS ' + p[4][0] + '/' + p[4][1]].join('\n'), o));
      add(row([mapView(beside ? 2 : 3), col]));
      add(button('RESUME', function () { Sound.play('ok'); shut(); }, 'red'));
      add(row([button('AWARDS', function () { trophies(rest); }, 'sm'), button('RESTART', sure, 'sm dim'), button('LEAVE', function () { save(); leave(); }, 'sm dim')])); focus();
    }
    function sure() {
      board({ name: 'Start over?', title: 'START OVER?', fixed: true });
      add(text('This clears your progress and takes you back to choosing a character.', { w: panel.w }));
      add(row([button('KEEP PLAYING', function () { shut(); }, 'red'), button('START OVER', restart, 'dim')])); focus();
    }
    function restart() { shut(); wipe(function () { try { localStorage.removeItem(SAVE); } catch (e) {} inside(); wrap.classList.add('hush'); mode = 'select'; choose(); selecting.go.focus({ preventScroll: true }); }); }
    function trophies(back) {
      board({ name: 'Achievements', title: 'AWARDS', closed: back });
      Object.keys(AWARDS).forEach(function (id) { var on = S.awards[id]; add(text((on ? '~ ' : '- ') + (on ? AWARDS[id][0] : '? ? ?') + ': ' + (on || !/secret|birds|vault/.test(id) ? AWARDS[id][1] : 'Hidden'), { w: panel.w, ink: on ? GOLD : '#9a92b8' })); });
      panel.box.style.gap = 'calc(var(--u)*3)'; focus($('.gm-x', panel.box));
    }
    function mapView(n) {
      var l = screen(MW * n, MH * n), q = l.g, x, y, tx = P.x / TILE | 0, ty = P.y / TILE | 0;
      K.px(q, 0, 0, l.w, l.h, '#120c2c');
      ZONES.forEach(function (z, i) { if (i !== 3 || S.seenHidden) K.px(q, (z.x + 1) * n, (z.y + 1) * n, (z.w * 2 - 1) * n, (z.h * 2 - 1) * n, ['#3b2c2c', '#26305a', '#3a2738', '#2b2158', '#3b3548'][i]); });
      for (y = 0; y < MH; y++) for (x = 0; x < MW; x++) { var i = y * MW + x; if (S.been[i] && !map[i]) K.px(q, x * n, y * n, n, n, ['#c59a68', '#6786b5', '#a5704c', '#6a4fb0', '#b0a2a2'][zoneOf[i]]); }
      T.gates.forEach(function (d) { K.px(q, d.x * n, d.y * n, n, n, passed(d) ? '#8fe3b0' : '#ff4d45'); });
      T.marks.forEach(function (m) { if (S.been[m.y * MW + m.x] || S.been[(m.y + 1) * MW + m.x]) K.px(q, m.x * n - 1, m.y * n - 1, n + 2, n + 2, S.seen[m.id] ? '#8fe3b0' : '#ffd257'); });
      if (who === 2) T.plans.forEach(function (p, i) { if (!S.plans[i] && (S.seenHidden || p[1] > 13 || p[0] > 35)) K.px(q, p[0] * n, p[1] * n, 2, 2, '#9cc4f5'); });
      K.px(q, tx * n - 1, ty * n - 1, n + 2, n + 2, INK); K.px(q, tx * n, ty * n, n, n, '#ffffff');
      return make('div', 'gm-bar', [l.c]);
    }

    /* ---- moving about ---- */
    function passed(d) { return MARKS.every(function (m) { return m.z !== d.z || !m.job || S.jobs[m.id]; }); }
    function blocked(x, y) { var tx = x / TILE | 0, ty = y / TILE | 0, i = ty * MW + tx, m = map[i]; if (solid[i]) return true; if (m === 3) return !passed(T.gates.find(function (d) { return d.x === tx && d.y === ty; })); return m !== 0; }
    function free(x, y) { return !blocked(x - 6, y - 6) && !blocked(x + 6, y - 6) && !blocked(x - 6, y + 4) && !blocked(x + 6, y + 4); }
    function walk(dx, dy, far) {
      if (free(P.x + dx * far, P.y + dy * far)) { P.x += dx * far; P.y += dy * far; return true; }
      /* near a corner: slide towards the opening */
      var cx = (P.x / TILE | 0) * TILE + 12, cy = (P.y / TILE | 0) * TILE + 13, d;
      if (dx) { d = clamp(cy - P.y, -far, far); if (Math.abs(d) > 0.01 && !blocked(P.x + dx * 13, cy) && free(P.x, P.y + d)) { P.y += d; return true; } }
      else { d = clamp(cx - P.x, -far, far); if (Math.abs(d) > 0.01 && !blocked(cx, P.y + dy * 13) && free(P.x + d, P.y)) { P.x += d; return true; } }
      return false;
    }
    function hurt(fromX, fromY) {
      if (P.safe > 0 || banner && banner.out) return;
      P.hearts--; P.safe = 1.7; cam.shake = calm() ? 0 : 0.35; P.path = null; Sound.play('hurt');
      var a = Math.abs(P.x - fromX) > Math.abs(P.y - fromY) ? [Math.sign(P.x - fromX), 0] : [0, Math.sign(P.y - fromY)];
      for (var i = 0; i < 14; i++) if (free(P.x + a[0], P.y + a[1])) { P.x += a[0]; P.y += a[1]; }
      burst(P.x, P.y - 14, ['#ffffff', '#ffd257', '#ff8a80'], 10);
      if (P.hearts <= 0) { P.safe = 9; note('TAKE FIVE', 'Back to your last flag'); wipe(function () { spawn(); P.hearts = 3; P.safe = 1.5; hud(); }); }
      hud();
    }
    function burst(x, y, inks, n) { if (calm()) n = Math.min(n, 4); for (var i = 0; i < n; i++) { var a = Math.random() * 6.3, v = 20 + Math.random() * 50; bits.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 25, t: 0, life: 0.5 + Math.random() * 0.5, ink: inks[i % inks.length] }); } }
    function cart(c) { var span = c.len * TILE, v = [38, 34, 42][c.z], u = (t * v + c.at * 60) % (span * 2), back = u > span; u = back ? span * 2 - u : u; return { x: c.x * TILE + 12 + c.dx * u, y: c.y * TILE + 17 + c.dy * u, back: back }; }
    function slam(p) { var u = (t + p[3] * 2.6) % 2.6; return u < 1.55 ? 0 : u < 1.7 ? (u - 1.55) / 0.15 : u < 2.25 ? 1 : 1 - (u - 2.25) / 0.35; }

    function update(dt) {
      S.time += dt; P.safe = Math.max(0, P.safe - dt);
      var dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0) || pad[0], dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0) || pad[1], far = (who === 1 ? 84 : 74) * dt, ok = false;
      if (dx && dy) { if (keys.newest === 'left' || keys.newest === 'right') dy = 0; else dx = 0; }
      if (dx || dy) { P.path = null; P.goal = null; }
      else if (P.path && P.path.length) {
        var n = P.path[0], ex = n[0] * TILE + 12 - P.x, ey = n[1] * TILE + 15 - P.y;
        if (Math.abs(ex) <= far && Math.abs(ey) <= far) { P.path.shift(); if (!P.path.length) { P.path = null; arrive(); } } else if (Math.abs(ex) > Math.abs(ey)) dx = Math.sign(ex); else dy = Math.sign(ey);
        if (dx) far = Math.min(far, Math.abs(ex)); else if (dy) far = Math.min(far, Math.abs(ey));
      }
      if (dx || dy) { P.dir = dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up'; ok = walk(dx, dy, far); if (!ok && P.path) P.path = null; }
      P.moving = ok;
      if (ok) { var was = P.walk; P.walk += dt * 11; if ((was / 4 | 0) !== (P.walk / 4 | 0)) Sound.play('step'); } else P.walk = 0;

      var tx = P.x / TILE | 0, ty = P.y / TILE | 0, i = ty * MW + tx;
      for (var a = -2; a <= 2; a++) for (var b = -2; b <= 2; b++) S.been[(ty + b) * MW + tx + a] = 1;
      if (map[i] === 0 && zoneOf[i] !== zone) enter(zoneOf[i]);
      T.plans.forEach(function (p, k) { if (!S.plans[k] && Math.abs(p[0] * TILE + 12 - P.x) < 11 && Math.abs(p[1] * TILE + 14 - P.y) < 12) { S.plans[k] = 1; Sound.play('plan'); burst(P.x, P.y - 12, ['#9cc4f5', '#ffffff', '#3f7fd6'], 9); notes.push({ small: 'PLANS ' + count(S.plans) + '/' + T.plans.length, t: 0 }); if (count(S.plans) === T.plans.length) award('plans'); hud(); save(); } });
      T.flags.forEach(function (p, k) { if (Math.abs(p[0] * TILE + 12 - P.x) < 14 && Math.abs(p[1] * TILE + 14 - P.y) < 14) { if (!S.flags[k]) { S.flags[k] = 1; Sound.play('flag'); note('CHECKPOINT', 'Progress saved'); burst(P.x, P.y - 20, ['#8fe3b0', '#ffffff'], 12); } if (!S.at || S.at[0] !== p[0] || S.at[1] !== p[1]) { S.at = [p[0], p[1]]; P.hearts = 3; hud(); save(); } } });
      T.traps.forEach(function (p) { if (slam(p) > 0.75 && Math.abs(p[0] * TILE + 12 - P.x) < 15 && Math.abs(p[1] * TILE + 14 - P.y) < 15) hurt(p[0] * TILE + 12, p[1] * TILE + 14); });
      T.carts.forEach(function (c) { var q = cart(c); if (Math.abs(q.x - P.x) < 14 && Math.abs(q.y - P.y) < 11) hurt(q.x, q.y); });
      T.gates.forEach(function (d) { if (passed(d)) { if (!d.lift && Math.abs(d.x - tx) + Math.abs(d.y - ty) < 6) { d.lift = 0.01; Sound.play('open'); } if (d.lift) d.lift = Math.min(1, d.lift + dt * 1.6); } });
      nearMark = near();
      cam.shake = Math.max(0, cam.shake - dt); Sound.music(dt);
    }
    function enter(z) {
      zone = z; Sound.root = z; if (z === 3) S.seenHidden = 1; banner = { tag: ZONES[z].tag, name: ZONES[z].name, t: 0 }; quip = { text: QUIPS[who][z], t: -1.2 }; live.textContent = ZONES[z].tag + ': ' + ZONES[z].name; hud();
    }
    /* what is within reach: a landmark, a hidden door, a scratched number, a shut gate */
    function near() {
      var tx = P.x / TILE | 0, ty = P.y / TILE | 0, best = null;
      [[0, -1], [0, 1], [-1, 0], [1, 0], [0, 0]].forEach(function (d) {
        var x = tx + d[0], y = ty + d[1], i = y * MW + x, m = solid[i];
        if (best) return;
        if (m) best = { mark: m, x: m.x, y: m.y };
        else if (map[i] === 2) best = { door: i, x: x, y: y };
        else if (map[i] === 3) { var q = T.gates.find(function (n) { return n.x === x && n.y === y; }); if (!passed(q)) best = { gate: q, x: x, y: y }; }
        else T.clues.forEach(function (c) { if (c[0] === x && c[1] === y) best = { clue: c, x: x, y: y }; });
      });
      return best;
    }
    function act() {
      if (panel || mode !== 'play' || wiping) return;
      var n = near(); P.path = null;
      if (!n) { Sound.play('move'); return; }
      if (n.door !== undefined) { S.doors[n.door] = 1; map[n.door] = 0; cam.shake = calm() ? 0 : 0.3; Sound.play('thud'); burst(n.x * TILE + 12, n.y * TILE + 12, ['#c3bccb', '#8a8094', '#ffd257'], 20); award('secret'); note('HOLLOW WALL', 'Something is back there'); save(); return; }
      if (n.gate) { Sound.play('bad'); var left = MARKS.filter(function (m) { return m.z === n.gate.z && m.job && !S.jobs[m.id]; }).map(function (m) { return m.name; }); note('GATE CLOSED', 'Still to do: ' + left.join(', ')); return; }
      if (n.clue) { S.clues[n.clue[2]] = 1; Sound.play('open'); board({ name: 'A scratched number', title: 'SCRATCHED IN' }); add(text('Someone carved a number into the floor:', { w: panel.w })); add(big(['FIRST', 'SECOND', 'THIRD'][n.clue[2]] + ': ' + CODE[n.clue[2]], '#ffffff', '#5a3d94')); add(text('There must be a lock for it somewhere.', { w: panel.w, ink: '#8fe3b0' })); add(button('OK', function () { shut(); }, 'red')); focus(); save(); return; }
      visit(n.mark);
    }
    function visit(m) {
      var first = !S.seen[m.id];
      S.seen[m.id] = 1; P.dir = 'up'; Sound.play('open');
      if (first) { P.hearts = 3; hud(); }
      if (m.id !== 'exit' && T.marks.every(function (n) { return n.id === 'exit' || S.seen[n.id]; })) award('tour');
      save();
      if (m.story) story(m); else PLAY[m.id](m);
    }
    function arrive() { var n = near(); if (P.goal && n && (n.mark === P.goal.mark && n.mark || n.door !== undefined && n.door === P.goal.door || n.clue && P.goal.clue)) act(); P.goal = null; }
    cv.addEventListener('pointerdown', function (e) {
      if (mode !== 'play' || panel || wiping || e.button) return;
      Sound.wake(); wrap.focus({ preventScroll: true });
      if (e.pointerType !== 'mouse') wrap.classList.add('touch');
      var r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / unit + view.x, y = (e.clientY - r.top) / unit + view.y, tx = x / TILE | 0, ty = y / TILE | 0, m = null;
      T.marks.forEach(function (n) { if (Math.abs(n.x * TILE + 12 - x) < 20 && y > n.y * TILE - 26 && y < n.y * TILE + 24) m = n; });
      var i = ty * MW + tx, sx = P.x / TILE | 0, sy = P.y / TILE | 0, gm = map.slice();
      T.gates.forEach(function (d) { if (passed(d)) gm[d.y * MW + d.x] = 0; });
      P.goal = m ? { mark: m } : map[i] === 2 ? { door: i } : T.clues.some(function (c) { return c[0] === tx && c[1] === ty; }) ? { clue: 1 } : null;
      if (m) { ty = m.y + 1; tx = m.x; }
      P.path = route(gm, solid, sx, sy, tx, ty);
      if (!P.path.length) { P.path = null; if (P.goal) arrive(); }
    });

    /* =====================================================
       Drawing the maze
       ===================================================== */
    var view = { x: 0, y: 0 }, dark = null;
    function draw() {
      var i, k, x, y;
      cam.x += (P.x - cam.x) * 0.16; cam.y += (P.y - 8 - cam.y) * 0.16;
      view.x = Math.round(W >= MW * TILE ? (MW * TILE - W) / 2 : clamp(cam.x - W / 2, 0, MW * TILE - W)); view.y = Math.round(H >= MH * TILE ? (MH * TILE - H) / 2 : clamp(cam.y - H / 2, -44, MH * TILE - H));
      if (cam.shake > 0) { view.x += Math.round(Math.sin(t * 70) * 2.4); view.y += Math.round(Math.cos(t * 60) * 1.6); }
      K.px(g, 0, 0, W, H, '#120c2c');
      g.save(); g.translate(-view.x, -view.y);
      g.drawImage(pictures.c, 0, 0);
      var seen = function (px0, py) { return px0 > view.x - 40 && px0 < view.x + W + 40 && py > view.y - 60 && py < view.y + H + 60; };

      /* the hidden wing stays dark until someone finds it */
      if (!S.seenHidden) K.px(g, 0, 0, 36 * TILE, 14 * TILE, '#120c2c');
      /* hidden doors still shut: the wall, with a crack */
      T.doors.forEach(function (d) {
        if (map[d] !== 2) return; x = d % MW * TILE; y = (d / MW | 0) * TILE; if (!seen(x, y)) return;
        var q = LOOK[zoneOf[d]], face = map[d + MW] !== 1; K.px(g, x, y, 24, 24, q.cap); K.px(g, x, y, 24, 1, INK); if (face) q.face(g, x, y + 10, K.dice(d)); K.px(g, x, y + 9, 24, face ? 1 : 0, INK);
        [[12, 3], [11, 5], [12, 7], [13, 9], [12, 11], [10, 13], [11, 15], [13, 17], [14, 14], [9, 11]].forEach(function (p) { K.px(g, x + p[0], y + p[1], 2, 2, INK); }); if ((t + d) % 2.4 < 0.25) K.px(g, x + 12, y + 8, 2, 2, '#fff3a8');
      });
      T.gates.forEach(function (d) {
        x = d.x * TILE; y = d.y * TILE; if (!seen(x, y)) return;
        var up = d.lift || 0, side = d.x === 41 ? 0 : 1, h = Math.round((1 - up) * 24);
        if (h > 1) { if (side) { box(g, x + 7, y, 10, h, '#f7bf3f', '#fff0ae', '#c47a17'); for (i = 0; i < h - 1; i++) K.px(g, x + 8, y + i, 8, 1, (i / 4 | 0) % 2 ? '#2f2423' : '#f7bf3f'); } else for (i = 0; i < 24 * (1 - up); i++) K.px(g, x + i, y + 6, 1, 12, (i / 4 | 0) % 2 ? '#2f2423' : '#f7bf3f'); }
        K.px(g, x + 10, y - 7, 5, 5, INK); K.px(g, x + 11, y - 6, 3, 3, passed(d) ? '#4dffa6' : t % 1 < 0.6 ? '#ff4d45' : '#7a2a2e');
      });
      T.clues.forEach(function (c) { x = c[0] * TILE + 12; y = c[1] * TILE + 14; if (!seen(x, y)) return; K.px(g, x - 7, y - 6, 14, 11, INK); K.px(g, x - 6, y - 5, 12, 9, '#6d6577'); say(g, S.clues[c[2]] ? String(CODE[c[2]]) : '?', x, y - 4, S.clues[c[2]] ? '#8fe3b0' : '#fff3a8', 0, 1); });
      T.plans.forEach(function (p, n) {
        if (S.plans[n] || p[1] < 14 && p[0] < 36 && !S.seenHidden) return; x = p[0] * TILE + 12; y = p[1] * TILE + 12; if (!seen(x, y)) return; k = Math.round(Math.sin(t * 3 + n) * 2);
        g.globalAlpha = 0.3; K.px(g, x - 5, y + 7, 10, 2, INK); g.globalAlpha = 1; K.px(g, x - 7, y - 6 + k, 14, 10, INK); K.px(g, x - 6, y - 5 + k, 12, 8, '#3f7fd6'); K.px(g, x - 4, y - 3 + k, 5, 1, '#ffffff'); K.px(g, x - 4, y - 1 + k, 8, 1, '#cfe3ff'); K.px(g, x + 2, y - 4 + k, 2, 3, '#cfe3ff'); K.px(g, x - 6, y - 5 + k, 12, 1, '#7fb2f5'); if ((t * 1.3 + n) % 3 < 0.2) K.px(g, x + 4, y - 7 + k, 2, 2, '#ffffff');
      });
      /* where a tap is taking you */
      if (P.path && P.path.length) { k = P.path[P.path.length - 1]; x = k[0] * TILE + 12; y = k[1] * TILE + 14; i = 4 + Math.round(Math.sin(t * 9)); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (d) { K.px(g, x + d[0] * i - 1, y + d[1] * i * 0.7 - 1, 2, 2, '#ffffff'); }); }

      /* everything with a height, back to front */
      var stand = [];
      T.marks.forEach(function (m) { x = m.x * TILE + 12; y = m.y * TILE + 21; if (seen(x, y) && (m.z !== 3 || S.seenHidden)) stand.push({ y: y, d: function () { shadow(m.x * TILE + 12, m.y * TILE + 21, 17); ART[m.art || m.id](g, m.x * TILE + 12, m.y * TILE + 21, t, m.id === 'vault' ? S.gold : m.id === 'birds' ? S.awards.birds : 0); mark(m); } }); });
      T.flags.forEach(function (p, n) { x = p[0] * TILE + 12; y = p[1] * TILE + 14; if (seen(x, y) && (p[2] !== 3 || S.seenHidden)) stand.push({ y: y - 6, d: function () { flag(p[0] * TILE + 18, p[1] * TILE + 11, S.flags[n], S.at && S.at[0] === p[0] && S.at[1] === p[1]); } }); });
      T.traps.forEach(function (p) { x = p[0] * TILE + 12; y = p[1] * TILE + 20; if (seen(x, y)) stand.push({ y: y, d: function () { trap(p); } }); });
      T.carts.forEach(function (c) { var q = cart(c); if (seen(q.x, q.y)) stand.push({ y: q.y, d: function () { roller(c, q); } }); });
      stand.push({ y: P.y, d: me });
      stand.sort(function (a, b) { return a.y - b.y; }).forEach(function (n) { n.d(); });
      bits = bits.filter(function (b) { return b.t < b.life; });
      bits.forEach(function (b) { K.px(g, b.x + b.vx * b.t, b.y + b.vy * b.t + 90 * b.t * b.t, b.t < b.life / 2 ? 2 : 1, b.t < b.life / 2 ? 2 : 1, b.ink); });
      if (nearMark && !panel) { k = Math.sin(t * 6) > 0 ? 1 : 0; x = nearMark.x * TILE + 12; y = P.y - 46 - k; var word0 = wrap.classList.contains('touch') ? 'A' : 'SPACE', w0 = wide(word0) + 7; x = P.x; box(g, x - (w0 >> 1), y, w0, 11, '#ffffff', 0, '#c9d3e4'); say(g, word0, x + 1, y + 2, INK, 0, 1); K.px(g, x - 1, y + 12, 3, 1, INK); }
      if (quip && quip.t > 0 && quip.t < 3.4 && !nearMark) { var rows = even(quip.text, 92), w1 = rows.reduce(function (n, r) { return Math.max(n, wide(r)); }, 0) + 8, h1 = rows.length * 9 + 5; x = clamp(P.x - w1 / 2, view.x + 4, view.x + W - w1 - 4); y = Math.max(view.y + 40, P.y - 40 - h1); box(g, Math.round(x), Math.round(y), w1, h1, '#ffffff', 0, '#c9d3e4'); rows.forEach(function (r, n) { say(g, r, x + 4, y + 3 + n * 9, INK); }); K.px(g, P.x - 1, y + h1 + 1, 3, 2, INK); }
      g.restore();
      if (zone === 3) gloom();
      over();
    }
    function shadow(x, y, r) { g.globalAlpha = 0.3; K.px(g, x - r, y - 1, r * 2, 3, INK); K.px(g, x - r + 2, y + 2, r * 2 - 4, 1, INK); g.globalAlpha = 1; }
    function mark(m) {
      var x = m.x * TILE + 12, y = m.y * TILE - 36 + (m.id === 'crane' ? -4 : m.id === 'slot' || m.id === 'exit' ? -6 : 0) - Math.abs(Math.sin(t * 3 + m.x)) * 3, done = m.job ? S.jobs[m.id] : S.seen[m.id];
      if (m.id === 'exit') done = false;
      if (done) return;
      K.px(g, x - 3, y - 1, 7, 13, INK); K.px(g, x - 2, y, 5, 11, m.job ? '#ffc93c' : '#ffffff'); K.px(g, x - 1, y + 2, 3, 4, m.job ? '#9c2a2e' : '#3f73c4'); K.px(g, x, y + 8, 1, 1, m.job ? '#9c2a2e' : '#3f73c4'); K.px(g, x - 1, y + 8, 3, 1, m.job ? '#9c2a2e' : '#3f73c4');
    }
    function flag(x, y, on, here) { K.px(g, x - 1, y - 27, 3, 28, INK); K.px(g, x, y - 26, 1, 26, '#d5deee'); for (var i = 0; i < 12; i++) { var w = on ? Math.round(Math.sin(t * 5 - i * 0.6) * 1.2) : 5 + i * 0.4; K.px(g, x - 13 + i, y - 26 + w - 1, 1, 10, INK); K.px(g, x - 13 + i, y - 25 + w - 1, 1, 8, here ? '#4dc98a' : on ? '#ffc93c' : '#8a8094'); } K.px(g, x - 1, y - 29, 3, 3, here ? '#8fe3b0' : '#ffe08a'); }
    function trap(p) {
      var x = p[0] * TILE + 12, y = p[1] * TILE + 20, k = slam(p), up = Math.round((1 - k) * 26);
      g.globalAlpha = 0.25 + k * 0.35; K.px(g, x - 10, y - 5, 20, 7, INK); g.globalAlpha = 1;
      if (k > 0 && k < 1 || t * 6 % 2 < 1) { K.px(g, x - 11, y - 6, 22, 1, '#ff4d45'); K.px(g, x - 11, y + 2, 22, 1, '#ff4d45'); }
      if (p[2] === 0) { K.px(g, x - 2, y - 44 - up, 4, 26, '#6d7689'); box(g, x - 9, y - 18 - up, 18, 16, '#8d99b3', '#dfe5ee', '#5d6a86'); for (var i = 0; i < 18; i++) K.px(g, x - 9 + i, y - 5 - up, 1, 3, i % 6 < 3 ? '#2f2423' : '#f7bf3f'); }
      else if (p[2] === 1) { box(g, x - 10, y - 20 - up, 20, 18, '#ffffff', 0, '#c9d3e4'); K.px(g, x - 10, y - 20 - up, 20, 5, '#d8453b'); say(g, 'DUE', x + 1, y - 13 - up, '#9c2a2e', 0, 1); K.px(g, x - 6, y - 23 - up, 2, 4, INK); K.px(g, x + 4, y - 23 - up, 2, 4, INK); }
      else { box(g, x - 3, y - 26 - up, 6, 12, '#8f541c', '#c98a35', '#5a3014'); box(g, x - 9, y - 14 - up, 18, 8, '#c94c47', '#f08a80', '#8f3136'); K.px(g, x - 9, y - 5 - up, 18, 2, INK); if (k > 0.9) { K.px(g, x - 9, y - 2, 18, 3, '#c94c47'); } }
      if (k > 0.95 && !calm()) { K.px(g, x - 14, y - 1, 3, 2, '#fff3c2'); K.px(g, x + 12, y - 1, 3, 2, '#fff3c2'); }
    }
    function roller(c, q) {
      var x = Math.round(q.x), y = Math.round(q.y), b = Math.round(Math.abs(Math.sin(t * 14))), d = q.back ? -1 : 1;
      shadow(x, y, 10);
      if (c.z === 0) { box(g, x - 9, y - 15 - b, 18, 9, '#4a9147', '#7cbd58', '#2f6b3c'); K.px(g, x - 7, y - 18 - b, 14, 3, '#8d7a63'); K.px(g, x - 5, y - 19 - b, 9, 1, '#b7a48a'); K.px(g, x + d * 11 - 2, y - 7, 5, 6, INK); K.px(g, x + d * 11 - 1, y - 6, 3, 4, '#aeb8c9'); K.px(g, x - d * 15, y - 13 - b, 6, 1, '#b9824a'); }
      else if (c.z === 1) { box(g, x - 8, y - 25 - b, 16, 16, '#ffffff', 0, '#c9d3e4'); K.px(g, x - 10, y - 28 - b, 5, 4, '#ffc93c'); K.px(g, x + 6, y - 28 - b, 5, 4, '#ffc93c'); var a = t * 8; for (var i = 0; i < 6; i++) K.px(g, x + Math.cos(a) * i, y - 17 - b + Math.sin(a) * i, 1, 1, '#c94c47'); for (i = 0; i < 4; i++) K.px(g, x + Math.cos(a / 5) * i, y - 17 - b + Math.sin(a / 5) * i, 1, 1, INK); K.px(g, x - 6, y - 8 - b * 2, 3, 6, INK); K.px(g, x + 3, y - 10 + b * 2, 3, 6, INK); }
      else { g.globalAlpha = 0.92; for (i = 0; i < 17; i++) { var h = i < 5 ? Math.round(Math.sqrt(25 - (5 - i) * (5 - i)) * 1.7) : 9; K.px(g, x - h, y - 26 - b + i, h * 2, 1, i ? '#fffaf0' : INK); K.px(g, x - h - 1, y - 26 - b + i, 1, 1, INK); K.px(g, x + h, y - 26 - b + i, 1, 1, INK); } for (i = -9; i < 9; i++) K.px(g, x + i, y - 9 - b, 1, 2 + Math.round(Math.sin(i * 1.4 + t * 6) + 1), '#fffaf0'); K.px(g, x - 5, y - 21 - b, 3, 4, INK); K.px(g, x + 2, y - 21 - b, 3, 4, INK); K.px(g, x - 5, y - 14 - b, 10, 1, '#c94c47'); K.px(g, x - 5, y - 12 - b, 7, 1, '#8d99b3'); g.globalAlpha = 1; }
    }
    function me() {
      if (P.safe > 0 && P.safe < 8 && t * 12 % 2 < 1 && !calm()) return;
      var v = P.dir === 'up' ? 'back' : P.dir === 'down' ? 'front' : 'side', n = P.moving ? (P.walk | 0) % 8 : v === 'front' && t % 3.4 > 3.25 ? 10 : Math.sin(t * 2.6) > 0 ? 9 : 8, x = Math.round(P.x), y = Math.round(P.y) + 4;
      shadow(x, y - 1, 7);
      if (P.dir === 'right') { g.save(); g.translate(x, 0); g.scale(-1, 1); g.drawImage(skins[v][n], -FX, y - FY); g.restore(); } else g.drawImage(skins[v][n], x - FX, y - FY);
    }
    /* the hidden wing has no windows: light comes from you and from the machines */
    function gloom() {
      if (!dark || dark.w !== W || dark.h !== H) dark = K.layer(W, H);
      var q = dark.g, lights = [[P.x - view.x, P.y - 14 - view.y, 74]]; T.marks.forEach(function (m) { if (m.z === 3) lights.push([m.x * TILE + 12 - view.x, m.y * TILE + 6 - view.y, 46]); });
      q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, W, H); q.fillStyle = 'rgba(8,4,26,.62)'; q.fillRect(0, 0, W, H); q.globalCompositeOperation = 'destination-out';
      lights.forEach(function (n) { if (n[0] < -60 || n[1] < -60 || n[0] > W + 60 || n[1] > H + 60) return; [1, 0.82, 0.62].forEach(function (s, i) { q.fillStyle = 'rgba(0,0,0,' + [0.35, 0.45, 0.7][i] + ')'; var r = n[2] * s; for (var y = -r; y < r; y += 3) { var h = Math.sqrt(r * r - y * y); q.fillRect(Math.round((n[0] - h) / 3) * 3, Math.round((n[1] + y) / 3) * 3, Math.round(h * 2 / 3) * 3, 3); } }); });
      g.drawImage(dark.c, 0, 0);
    }
    /* names and news on top of it all */
    function over() {
      if (banner && banner.t < 2.6) {
        if (!banner.pic) { banner.pic = wide(banner.name) * 2 < W - 12 ? title(banner.name, '#ffffff', '#9a5a12') : word(banner.name, '#ffffff', '#9a5a12'); }
        var k = clamp(Math.min(banner.t * 3, (2.6 - banner.t) * 3), 0, 1), y = Math.round(H * 0.3), h = Math.round(38 * k);
        g.globalAlpha = 0.82; K.px(g, 0, y - (h >> 1), W, h, '#1b1430'); g.globalAlpha = 1;
        if (k === 1) { say(g, banner.tag, W / 2, y - 14, GOLD, 0, 1); g.drawImage(banner.pic.c, Math.round((W - banner.pic.w) / 2), y - 3); for (var i = 0; i < W; i++) { K.px(g, i, y - 20, 1, 3, (i + Math.floor(t * 12)) % 10 < 5 ? '#2f2423' : '#f7bf3f'); K.px(g, i, y + 18, 1, 3, (i - Math.floor(t * 12) + 9999) % 10 < 5 ? '#2f2423' : '#f7bf3f'); } }
      }
      var n = notes[0];
      if (n && !panel) {
        var life = n.small ? 1 : 3.2, w = n.small ? wide(n.small) + 12 : Math.min(W - 16, 170), rows = n.small ? [] : even(n.text + (n.sub ? ': ' + n.sub : ''), w - 14), hh = n.small ? 13 : rows.length * 10 + 17, slide = clamp(Math.min(n.t * 5, (life - n.t) * 5), 0, 1), touch = wrap.classList.contains('touch'), yy = Math.round((touch ? 44 : H - hh - 8) + (1 - slide) * (touch ? -60 : 60)), xx = Math.round((W - w) / 2);
        box(g, xx, yy, w, hh, '#2a2140', '#fccb4d', '#9a5a12'); if (n.small) say(g, n.small, W / 2, yy + 3, '#ffffff', 0, 1); else { say(g, n.head, W / 2, yy + 4, GOLD, 0, 1); rows.forEach(function (r, i) { say(g, r, W / 2, yy + 14 + i * 10, '#ffffff', 0, 1); }); }
        if (n.t > life) notes.shift();
      }
    }

    /* =====================================================
       What the landmarks do
       ===================================================== */
    function finishJob(m, best) {
      var first = !S.jobs[m.id]; S.jobs[m.id] = 1; if (best) award(m.id);
      if (first) { var d = T.gates.find(function (q) { return q.z === m.z; }); if (d && passed(d)) note('GATE OPEN', 'The way to ' + ZONES[[1, 2, 4][m.z]].tag + ' is clear'); }
      hud(); save();
    }
    function result(m, head, body, best, again) {
      Sound.play('win'); finishJob(m, best);
      board({ name: head, title: head, fixed: true });
      party(); add(text(body, { w: panel.w })); if (best) add(text('~ PERFECT ~', { ink: GOLD }));
      add(row([button('KEEP GOING', function () { Sound.play('ok'); shut(); }, 'red'), button('AGAIN', again, 'dim')])); focus();
    }
    /* a strip of the job with whoever is playing it, and confetti */
    function party() {
      var l = screen(Math.min(panel.w, 150), 52), p = panel, u = 0; add(l.c);
      p.tick = function (dt) {
        u += dt; K.px(l.g, 0, 0, l.w, 52, '#1b2466'); K.px(l.g, 0, 44, l.w, 8, '#6ca34a'); K.px(l.g, 0, 44, l.w, 1, '#9bcf64');
        var j = Math.abs(Math.sin(u * 5)) * 6; K.man(l.g, l.w / 2, 47 - j, S.gold ? golden(CREW[who].ink) : CREW[who].ink, { view: 'front', head: j > 4 ? 'shock' : 'front', over: true, hands: [[-10, -27 + Math.round(Math.sin(u * 16))], [10, -27 - Math.round(Math.sin(u * 16))]], bend: [-3, 3] });
        for (var i = 0; i < 34; i++) { var y = (u * (22 + i % 5 * 7) + i * 37) % 60 - 6; K.px(l.g, K.hash(i) * l.w + Math.sin(u * 3 + i) * 3, y, 2, 1 + i % 2, ['#ffd257', '#ff8a80', '#8fe3b0', '#9cc4f5', '#ffffff'][i % 5]); }
      };
    }
    function story(m) {
      board({ name: m.story[0] });
      var l = screen(Math.min(panel.w, 150), 58), n = 0; add(l.c); panel.tick = function (dt) { n += dt; var k = LOOK[m.z], r = K.dice(5); for (var x = 0; x < l.w; x += 24) { K.px(l.g, x, 0, 24, 34, k.cap); k.face(l.g, x, 32, r); k.floor(l.g, x, 46, r); } ART[m.art](l.g, l.w >> 1, 54, n, 0); };
      add(big(wide(m.story[0]) * 2 < panel.w ? m.story[0] : m.name)); if (wide(m.story[0]) * 2 >= panel.w) add(text(m.story[0], { w: panel.w, ink: '#ffffff' }));
      add(text(m.story[1], { w: panel.w, ink: GOLD })); add(text(m.story[2], { w: panel.w })); add(button('KEEP GOING', function () { Sound.play('ok'); shut(); }, 'red')); focus();
    }

    var PLAY = {
      /* ---- three nails, one swinging needle ---- */
      nail: function (m) {
        var l, u = 0, n = 0, perfect = 0, swing = -1, depth = [0, 0, 0], wideArea = who === 0 ? 0.17 : 0.1, msg, hitB, tries = 0;
        board({ name: 'Nail it', title: 'NAIL IT', key: function () { hit(); } });
        l = screen(Math.min(panel.w, 160), 84); add(l.c); msg = add(text('Stop the needle in the green.', { w: panel.w }));
        hitB = add(button('HIT', function () { hit(); }, 'red')); focus(hitB);
        function needle() { return Math.sin(u * (2.6 + n * 0.55)) * 0.5 + 0.5; }
        function hit() {
          if (swing >= 0 || n > 2) return;
          var off = Math.abs(needle() - 0.5); swing = 0; tries++;
          setTimeout(function () { if (!panel) return; Sound.play('hit'); if (off < wideArea * 0.5) { perfect++; depth[n] = 1; msg.set('Dead center!', '#8fe3b0'); } else if (off < wideArea * 1.6) { depth[n] = Math.min(1, depth[n] + 0.6); msg.set(depth[n] >= 1 ? 'That one is in.' : 'Good. Once more.', GOLD); } else { msg.set('Bent it. Try again.', '#ff8a80'); Sound.play('bad'); } }, 130);
          setTimeout(function () { swing = -1; if (!panel || depth[n] < 1) return; n++; if (n > 2) result(m, 'NAILED IT', 'Three nails, ' + tries + (tries === 1 ? ' swing.' : ' swings.') + ' The board is not going anywhere.', perfect === 3 && tries === 3, function () { PLAY.nail(m); }); }, 460);
        }
        panel.tick = function (dt) {
          var q = l.g, w = l.w, i; u += swing < 0 ? dt : 0; if (swing >= 0) swing += dt;
          K.px(q, 0, 0, w, 84, '#8fc4f0'); for (i = 0; i < w; i += 14) K.px(q, i, 30 - i * 7 % 13, 12, 40, '#a9c3de'); K.px(q, 0, 62, w, 22, '#6ca34a'); K.px(q, 0, 62, w, 1, '#9bcf64');
          var bx = (w >> 1) + 2; box(q, bx, 40, 52, 8, '#d79a58', '#f0bd80', '#a8683a'); K.px(q, bx + 4, 49, 4, 18, '#8f541c'); K.px(q, bx + 44, 49, 4, 18, '#8f541c');
          for (i = 0; i < 3; i++) { var y = Math.round(28 + depth[i] * 10), x = bx + 9 + i * 16; K.px(q, x - 2, y, 6, 3, INK); K.px(q, x - 1, y + 1, 4, 1, '#ffffff'); if (y < 37) K.px(q, x, y + 2, 2, 38 - y, '#aab4c8'); }
          var k = swing < 0 ? 0 : swing < 0.13 ? swing / 0.13 : Math.max(0, 1 - (swing - 0.13) / 0.3), at = bx + 9 + Math.min(n, 2) * 16;
          q.save(); q.translate(at - 22, 0); q.scale(-1, 1); K.man(q, 0, 68, S.gold ? golden(CREW[who].ink) : CREW[who].ink, { view: 'side', lean: Math.round(1 - k * 3), hands: [[Math.round(-2 - k * 9), Math.round(-29 + k * 6)], [-5, -13]], bend: [-2, 2], hammer: [0, 1 - k * 2.6] }); q.restore();
          var gx = 10, gw = w - 20, c = wideArea; box(q, gx, 73, gw, 7, '#c94c47'); K.px(q, gx + gw * (0.5 - c * 1.6), 73, gw * c * 3.2, 7, '#ffc93c'); K.px(q, gx + gw * (0.5 - c * 0.5), 73, gw * c, 7, '#4dc98a'); x = gx + needle() * gw; K.px(q, x - 2, 70, 5, 13, INK); K.px(q, x - 1, 71, 3, 11, '#ffffff');
        };
      },
      /* ---- drop beams from a crane ---- */
      crane: function (m) {
        var l, u = 0, stack = [], fall = null, perfect = 0, miss = 0, msg, b, over0 = false;
        board({ name: 'Top it out', title: 'TOP IT OUT', key: function () { drop(); } });
        l = screen(Math.min(panel.w, 160), 100); var w = l.w, mid = w / 2, BW = 44; add(l.c); msg = add(text('Drop four beams on the frame.', { w: panel.w })); b = add(button('DROP', function () { drop(); }, 'red')); focus(b);
        function hook() { return mid + Math.sin(u * (1.5 + stack.length * 0.22)) * (w / 2 - 30); }
        function drop() { if (fall || over0) return; fall = { x: hook(), y: 24, v: 0 }; Sound.play('move'); }
        panel.tick = function (dt) {
          var q = l.g, i, y; u += dt;
          K.px(q, 0, 0, w, 100, '#ffd3a0'); for (i = 0; i < 5; i++) K.px(q, 0, i * 9, w, 9, ['#5a3d94', '#8c4f9c', '#c4688f', '#ee8d7c', '#ffb877'][i]); for (i = 0; i < w; i += 13) K.px(q, i, 58 - i * 11 % 23, 12, 40, '#5f4a86'); K.px(q, 0, 92, w, 8, '#a8683a'); K.px(q, 0, 92, w, 1, '#d79a58');
          box(q, mid - 24, 84, 48, 8, '#8d99b3', '#dfe5ee', '#5d6a86'); [-20, 16].forEach(function (d) { K.px(q, mid + d, 76, 4, 8, '#6d7689'); });
          stack.forEach(function (s, n) { beam(s, 78 - n * 10); });
          var hx = hook(); K.px(q, 0, 4, w, 4, INK); K.px(q, 0, 5, w, 2, '#f7bf3f'); K.px(q, hx - 4, 3, 8, 7, INK); K.px(q, hx, 10, 1, fall ? 8 : 12, INK);
          if (!fall && !over0) beam(hx, 24);
          if (fall) {
            fall.v += 260 * dt; fall.y += fall.v * dt; y = 78 - stack.length * 10; var base = stack.length ? stack[stack.length - 1] : mid, off = fall.x - base;
            if (fall.y >= y && Math.abs(off) < 24) {
              if (Math.abs(off) < 4) { fall.x = base; perfect++; msg.set('Perfect!', '#8fe3b0'); Sound.play('ok'); } else msg.set(Math.abs(off) < 12 ? 'Solid.' : 'That will hold. Probably.', GOLD);
              Sound.play('thud'); stack.push(fall.x); fall = null;
              if (stack.length === 4) { over0 = true; setTimeout(function () { if (panel) result(m, 'TOPPED OUT', 'Four beams up' + (miss ? ', ' + miss + ' in the dirt' : ', none dropped') + '. Raise the flag.', perfect >= 4, function () { PLAY.crane(m); }); }, 700); }
            } else if (fall.y > 92) { miss++; fall = null; Sound.play('bad'); msg.set('Missed. The hook is coming back.', '#ff8a80'); } else beam(fall.x, fall.y);
          }
          function beam(x, y) { box(q, Math.round(x - BW / 2), Math.round(y - 3), BW, 6, '#d8453b', '#f47a66', '#9c2a2e'); for (var i = 5; i < BW; i += 8) K.px(q, x - BW / 2 + i, y - 1, 2, 2, '#9c2a2e'); }
        };
      },
      /* ---- put the build in order ---- */
      plan: function (m) {
        var steps = [['PULL THE PERMIT', 'Nothing starts without it.'], ['POUR FOUNDATION', 'Everything sits on this.'], ['FRAME THE WALLS', 'Now it looks like a house.'], ['ROOF ON', 'Dry it in before the rain.'], ['WIRES AND PIPES', 'Before the walls close up.'], ['HANG DRYWALL', 'Only after inspection.']], n = 0, wrong = 0, msg, list;
        board({ name: 'The schedule', title: 'SCHEDULE' }); msg = add(text('Tap the work in the order it gets built.', { w: panel.w })); list = add(make('div', 'gm-cards'));
        shuffle(steps.map(function (s, i) { return i; })).forEach(function (i) {
          var b = make('button', 'gm-line', [text(steps[i][0], { ink: INK, w: 140 })]); b.type = 'button'; b.dataset.i = i;
          b.addEventListener('click', function () {
            if (i < n) return;
            if (i !== n) { wrong++; Sound.play('bad'); b.classList.add('no'); setTimeout(function () { b.classList.remove('no'); }, 350); msg.set('Not yet. Something has to come first.', '#ff8a80'); return; }
            n++; Sound.play('ok'); b.classList.add('ok'); msg.set(n + '. ' + steps[i][1], '#8fe3b0');
            if (n === steps.length) setTimeout(function () { if (panel) result(m, 'ON SCHEDULE', wrong ? 'Built, with ' + wrong + (wrong === 1 ? ' change order.' : ' change orders.') : 'Every trade in order. Nobody waited on anybody.', !wrong, function () { PLAY.plan(m); }); }, 600);
          }); list.appendChild(b);
        });
        if (who === 1) $('[data-i="0"]', list).click(); focus($('.gm-line:not(.ok)', list));
      },
      /* ---- three calls over the radio ---- */
      radio: function (m) {
        var calls = [
          ['The concrete truck is an hour early and the forms are not checked.', [['Check the forms, then pour', 2, 'Ten minutes now beats a week later.'], ['Pour. We will fix it later', 0, 'Later came. It was expensive.'], ['Send the truck away', 1, 'Safe, but the day is gone.']]],
          ['Two subcontractors both say the hallway is theirs today.', [['First one there wins', 0, 'Nobody won.'], ['Split the day and write it down', 2, 'Both crews finished by four.'], ['Do it all tomorrow', 1, 'Peaceful. And a day behind.']]],
          ['The homeowner wants a bigger window. The wall is already framed.', [['Say yes and hope', 0, 'Hope is not in the budget.'], ['Say no', 1, 'On time, a little unhappy.'], ['Price it, show the delay, let them choose', 2, 'They chose. They were thrilled.']]]
        ], n = 0, score = 0;
        function call() {
          board({ name: 'Site radio', title: 'CALL ' + (n + 1) + ' OF 3' });
          add(text('"' + calls[n][0] + '"', { w: panel.w, ink: '#ffffff' }));
          var list = add(make('div', 'gm-cards'));
          shuffle(calls[n][1].slice()).forEach(function (o) {
            var b = make('button', 'gm-line', [text(o[0], { ink: INK, w: panel.w - 14 })]); b.type = 'button';
            b.addEventListener('click', function () {
              score += o[1]; Sound.play(o[1] === 2 ? 'ok' : o[1] ? 'move' : 'bad'); list.remove(); add(text(o[2], { w: panel.w, ink: ['#ff8a80', GOLD, '#8fe3b0'][o[1]] }));
              add(text('CREW TRUST', { ink: '#ffffff' })); var l = screen(90, 7); K.px(l.g, 0, 0, 90, 7, '#120c2c'); for (var i = 0; i < 6; i++) K.px(l.g, 2 + i * 15, 1, 12, 5, i < score ? '#8fe3b0' : '#3a3158'); add(l.c);
              add(button(n < 2 ? 'NEXT CALL' : 'HANG UP', function () { n++; if (n < 3) call(); else result(m, score > 4 ? 'GOOD CALLS' : 'SHIFT OVER', ['The crew has notes. Many notes.', 'Not every call was easy. The job got done.', 'The crew would follow you to the next job.'][score < 3 ? 0 : score < 6 ? 1 : 2], score === 6, function () { PLAY.radio(m); }); }, 'red')); focus();
            }); list.appendChild(b);
          }); focus($('.gm-line', list));
        }
        call();
      },
      /* ---- one line does not agree ---- */
      spot: function (m) {
        var sets = [[['LUMBER', '4,180'], ['NAILS', '265'], ['ROOFING', '7,940'], ['PAINT', '1,125']], [['CRANE RENTAL', '3,600'], ['FUEL', '842'], ['PERMITS', '1,250'], ['CONCRETE', '9,310']], [['PAYROLL', '18,460'], ['INSURANCE', '2,075'], ['TOOLS', '1,388'], ['SITE OFFICE', '960']]], n = 0, wrong = 0;
        function twist(v) { var d = v.split(''), k = []; d.forEach(function (c, i) { if (i && c !== ',' && d[i - 1] !== ',' && d[i - 1] !== c) k.push(i); }); var i = k[Math.floor(Math.random() * k.length)], s = d[i]; d[i] = d[i - 1]; d[i - 1] = s; return d.join(''); }
        function page() {
          var bad = Math.floor(Math.random() * 4), msg, list;
          board({ name: 'Find the mismatch', title: 'PAGE ' + (n + 1) + ' OF 3' }); msg = add(text('Invoice on the left, ledger on the right. Tap the line that does not tie.', { w: panel.w })); list = add(make('div', 'gm-cards'));
          sets[n].forEach(function (s, i) {
            var l = K.layer(Math.min(panel.w - 12, 150), 18), right = i === bad ? twist(s[1]) : s[1]; say(l.g, s[0], 0, 0, '#6a5a90'); say(l.g, s[1], 0, 10, INK); say(l.g, right, l.w - wide(right), 10, INK); for (var x = wide(s[1]) + 4; x < l.w - wide(right) - 4; x += 3) K.px(l.g, x, 15, 1, 1, '#b7a48a');
            var b = make('button', 'gm-line' + (who === 2 && i === bad ? ' hint' : ''), [show(l), heard(s[0] + ': invoice ' + s[1] + ', ledger ' + right)]); b.type = 'button';
            b.addEventListener('click', function () { if (i !== bad) { wrong++; Sound.play('bad'); b.classList.add('no'); msg.set('Those agree. Look again.', '#ff8a80'); return; } if (b.done) return; b.done = 1; Sound.play('ok'); b.classList.remove('hint'); b.classList.add('ok'); msg.set('Two digits swapped. Good catch.', '#8fe3b0'); setTimeout(function () { if (!panel) return; n++; if (n < 3) page(); else result(m, 'IT ALL TIES', wrong ? 'Three errors found, ' + wrong + (wrong === 1 ? ' false alarm.' : ' false alarms.') : 'Three errors, found on sight.', !wrong, function () { PLAY.spot(m); }); }, 800); });
            list.appendChild(b);
          }); focus($('.gm-line', list));
        }
        page();
      },
      /* ---- pairs of documents ---- */
      match: function (m) {
        var deck = shuffle([0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5]), up = [], got = 0, turns = 0, msg, grid, names = ['Hard hat', 'Hammer', 'Plans', 'Calculator', 'Coin', 'Stamp'];
        board({ name: 'Tie it out', title: 'TIE IT OUT' }); msg = add(text('Every document has a match. Find all six.', { w: panel.w })); grid = add(make('div', 'gm-cards')); grid.style.gridTemplateColumns = 'repeat(4,auto)';
        deck.forEach(function (k, i) {
          var b = make('button', 'gm-line'), l = screen(24, 24); b.type = 'button'; b.appendChild(l.c); face(false);
          function face(on) { b.up = on; K.px(l.g, 0, 0, 24, 24, on ? '#fffaf0' : '#3d4a7c'); if (on) SYMBOL[k](l.g, 12, 12); else for (var y = 3; y < 24; y += 6) for (var x = 3 + y % 12 / 2; x < 22; x += 6) K.px(l.g, x, y, 2, 2, '#7a8cc8'); b.setAttribute('aria-label', 'Card ' + (i + 1) + (on ? ', ' + names[k] : ', face down')); }
          b.addEventListener('click', function () {
            if (b.up || up.length > 1) return;
            face(true); Sound.play('move'); up.push({ k: k, b: b, face: face });
            if (up.length < 2) return;
            turns++; var a = up[0], c = up[1];
            if (a.k === c.k) { up = []; got++; Sound.play('ok'); a.b.classList.add('ok'); c.b.classList.add('ok'); msg.set(got + ' of 6 tied out', '#8fe3b0'); if (got === 6) setTimeout(function () { if (panel) result(m, 'TIED OUT', 'Six pairs in ' + turns + ' turns. The file is complete.', turns <= 10, function () { PLAY.match(m); }); }, 600); }
            else setTimeout(function () { a.face(false); c.face(false); up = []; }, 750);
          }); grid.appendChild(b);
        }); focus($('.gm-line', grid));
      },
      /* ---- real projects, on cartridges ---- */
      arcade: function () {
        var list = [
          ['MOSAIC', 'An open-source research terminal. Prices, options, news and more for one ticker on one screen.', 'https://luclo5.github.io/mosaic/', '#6fd0ff'],
          ['YIELD', 'Scans prediction markets for near-certain outcomes and shows what a stake would really earn.', 'https://luclo5.github.io/yield/', '#4dffa6'],
          ['QUANTTRAINER', 'Quant interview games that score your decisions, not your luck.', 'https://luclo5.github.io/QuantTrainer/', '#ffd257'],
          ['FLIPBOARD', 'A split-flap display you control from Telegram.', 'https://github.com/LUCLO5/telegram-flipboard', '#ff8a80']
        ], n = 0;
        function cartridge() {
          var c = list[n]; board({ name: 'Project arcade', title: 'PROJECT ARCADE' });
          var l = screen(Math.min(panel.w, 150), 56), u = 0; add(l.c);
          panel.tick = function (dt) {
            var q = l.g, w = l.w, i; u += dt; K.px(q, 0, 0, w, 56, '#0c0e16'); for (i = 0; i < 56; i += 2) K.px(q, 0, i, w, 1, '#11152a');
            if (n === 0) for (i = 0; i < 28; i++) { var h = 12 + Math.sin(i * 0.5 + u) * 8 + K.hash(i + Math.floor(u * 2)) * 10; K.px(q, i * w / 28, 40 - h, 3, h, i % 3 ? '#2f9e6a' : '#c94c47'); K.px(q, i * w / 28 + 1, 36 - h, 1, h + 8, '#9cc4f5'); }
            if (n === 1) for (i = 0; i < 7; i++) { var v = Math.min(1, 0.55 + i * 0.07 + Math.sin(u + i) * 0.02); K.px(q, 12, 6 + i * 6, (w - 24), 3, '#1d2b2a'); K.px(q, 12, 6 + i * 6, (w - 24) * v, 3, i === 6 ? '#fff3a8' : '#4dffa6'); }
            if (n === 2) for (i = 0; i < 5; i++) { var r = Math.floor(K.hash(i + Math.floor(u * 1.2) * 5) * 6), x = w / 2 - 50 + i * 22, y = 18 + Math.round(Math.sin(u * 4 + i) * 3); box(q, x, y, 15, 15, '#fffaf0', 0, '#cdbccb'); [[[7, 7]], [[3, 3], [11, 11]], [[3, 3], [7, 7], [11, 11]], [[3, 3], [11, 3], [3, 11], [11, 11]], [[3, 3], [11, 3], [7, 7], [3, 11], [11, 11]], [[3, 3], [11, 3], [3, 7], [11, 7], [3, 11], [11, 11]]][r].forEach(function (p) { K.px(q, x + p[0] - 1, y + p[1] - 1, 3, 3, '#c94c47'); }); }
            if (n === 3) flaps(q, w / 2, 14, ['HELLO WORLD', 'FROM TELEGRAM'][Math.floor(u / 2.5) % 2], u % 2.5);
            say(q, (n + 1) + '/4', 3, 47, '#5b6a96');
          };
          add(big(c[0], c[3], '#241b4a')); add(text(c[1], { w: panel.w }));
          var a = make('a', 'gb red'), t0 = K.layer(wide('VISIT PROJECT') + 1, 8); say(t0.g, 'VISIT PROJECT', 0, 0, '#ffffff', 'rgba(20,10,30,.6)'); a.href = c[2]; a.target = '_blank'; a.rel = 'noopener'; a.appendChild(show(t0)); a.appendChild(heard('Visit ' + c[0]));
          a.style.position = 'relative'; a.style.right = a.style.bottom = 'auto';
          add(row([button('<', function () { n = (n + 3) % 4; Sound.play('move'); cartridge(); }, 'sm dim'), a, button('>', function () { n = (n + 1) % 4; Sound.play('move'); cartridge(); }, 'sm dim')])); focus($('.gb.sm.dim:last-child', panel.box));
        }
        cartridge();
      },
      flip: function () {
        var said = ['MEASURE TWICE', 'CUT ONCE', 'TRUST BUT VERIFY', 'SHOW YOUR WORK', 'KEEP BUILDING', 'WATCH FOR BIRDS'], n = 0, u = 0, l;
        board({ name: 'The flipboard', title: 'FLIPBOARD' }); l = screen(panel.w, 50); add(l.c);
        panel.tick = function (dt) { u += dt; K.px(l.g, 0, 0, l.w, 50, '#1b1e2c'); flaps(l.g, l.w / 2, 13, said[n], u); };
        add(text('Every flap is a letter with somewhere to be.', { w: panel.w })); add(row([button('FLIP IT', function () { n = (n + 1) % said.length; u = 0; for (var i = 0; i < 8; i++) Sound.note(300 + i * 20, i * 0.06, 0.02, 'square', 0.03); }, 'red'), button('DONE', function () { shut(); }, 'dim')])); focus();
      },
      birds: function () { shut(); Sound.play('birds'); burst(P.x, P.y - 40, ['#aeb8c9', '#ffffff', '#7f8aa6'], 26); flock = 0; award('birds'); },
      /* ---- three numbers scratched into the floors ---- */
      vault: function () {
        if (S.gold) { board({ name: 'The vault', title: 'ALREADY YOURS' }); add(text('The gold hard hat looks good on you.', { w: panel.w })); add(button('IT DOES', function () { shut(); }, 'red')); focus(); return; }
        var v = [0, 0, 0], dials = [], msg; board({ name: 'The vault', title: 'THE VAULT' }); msg = add(text('Three numbers. ' + count(S.clues) + ' of 3 found so far, one hidden in each of the first three zones.', { w: panel.w }));
        var r = add(row([])); v.forEach(function (_, i) { var l = screen(28, 34), b = make('button', 'gm-line', [l.c]); b.type = 'button'; function set() { K.px(l.g, 0, 0, 28, 34, '#1b1e2c'); l.g.drawImage(twice(word(String(v[i]), '#fff3c2')).c, 9, 9); K.px(l.g, 0, 17, 28, 1, '#0c0e16'); say(l.g, '^', 12, 0, '#8d99b3'); b.setAttribute('aria-label', 'Dial ' + (i + 1) + ': ' + v[i]); } b.addEventListener('click', function () { v[i] = (v[i] + 1) % 10; set(); Sound.play('stop'); }); set(); dials.push(b); r.appendChild(b); });
        add(button('OPEN', function () {
          if (v.join() !== CODE.join()) { Sound.play('bad'); msg.set('Click. Click. Nothing.', '#ff8a80'); return; }
          S.gold = true; skins = frames(golden(CREW[who].ink)); Sound.play('big'); board({ name: 'The vault is open', title: 'IT OPENS!', fixed: true }); party(); add(text('A gold hard hat. It is yours for the rest of the game.', { w: panel.w })); add(button('WEAR IT', function () { shut(); award('vault'); }, 'red')); focus(); save();
        }, 'red')); focus(dials[0]);
      },
      slot: function () { slots(); },
      exit: function () {
        board({ name: 'The top floor', title: 'THE TOP FLOOR' }); add(text(percent() < 90 ? 'You are ' + percent() + '% done. The door will still be here if you want to look around first.' : 'Nothing left to find. Go on through.', { w: panel.w }));
        add(row([button('GO THROUGH', function () { shut(); finish(); }, 'red'), button('NOT YET', function () { shut(); }, 'dim')])); focus();
      }
    };
    var flock = -1;
    function flaps(q, x, y, str, u) {
      var rows = lines(str, 70), abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      rows.forEach(function (r, j) { var w = r.length * 9; r.split('').forEach(function (ch, i) { var X = Math.round(x - w / 2 + i * 9), Y = y + j * 13, left = 0.15 + i * 0.06 + j * 0.2 - u; K.px(q, X, Y, 8, 11, '#2c3148'); if (ch !== ' ') say(q, left > 0 ? abc.charAt(Math.floor(u * 24 + i * 7) % 26) : ch, X + 2, Y + 2, '#fff3c2'); K.px(q, X, Y + 5, 8, 1, '#1b1e2c'); }); });
    }

    /* =====================================================
       The slot machine. Tokens are pretend, whoever plays
       ===================================================== */
    var supporter = false;
    function slots() {
      board({ name: 'Lucky Strike slot machine', title: 'LUCKY STRIKE', closed: function () { Pay.stop(); } });
      add(text('Two ways in. Same machine, same odds.', { w: panel.w }));
      add(button('SUPPORT THE GAME - $1.00', function () { Sound.play('move'); support(); }));
      add(text('Optional. Pays with Solana.', { w: panel.w, ink: '#b8aede' }));
      add(text('OR PLAY FOR FREE', { ink: '#ffffff' }));
      add(button('PLAY FOR FREE', function () { Sound.play('start'); machine(); }, 'red'));
      add(text('Tokens are pretend. No prizes, no cash, no crypto payouts, in either mode.', { w: panel.w, ink: '#b8aede' })); focus($('.gb.red:not(.gm-x)', panel.box));
    }
    function machine() {
      var l, q, reels = [0, 1, 2].map(function (i) { return { at: i * 3, v: 0, stop: null }; }), busy = false, lit = 0, u = 0, msg, spinB, w, line = '', coins = [], pull = 0;
      board({ name: 'Slot machine', title: 'LUCKY STRIKE' }); w = Math.min(panel.w, 160); l = screen(w, 78); q = l.g;
      add(text(supporter ? '~ SUPPORTER PLAY ~' : 'FREE PLAY', { ink: supporter ? GOLD : '#8fe3b0' })); add(l.c); msg = add(text('Match three to win big. Any pair gives your bet back.', { w: panel.w }));
      spinB = button('SPIN', spin, 'red'); var help0 = supporter ? null : button(panel.w > 200 ? 'SUPPORT - $1.00' : 'SUPPORT THE GAME - $1.00', function () { support(); }, 'sm'); add(row([spinB, button('PAYS', pays, 'sm dim'), help0])); panel.key = function () { if (document.activeElement !== spinB) spin(); }; focus(spinB);
      function roll() { var n = 0, r; if (window.crypto && crypto.getRandomValues) { r = new Uint32Array(1); crypto.getRandomValues(r); n = r[0] / 4294967296; } else n = Math.random(); return STRIP[Math.floor(n * STRIP.length)]; }
      function spin() {
        if (busy) return;
        if (S.tokens < 5) { S.tokens = 100; msg.set('Here are 100 more tokens. On the house.', GOLD); spinB.label('SPIN'); Sound.play('ok'); save(); return; }
        busy = true; S.tokens -= 5; line = ''; coins = []; pull = 1; msg.set('Good luck...'); Sound.play('stop');
        reels.forEach(function (r, i) { r.v = 15 + i * 2; r.want = roll(); r.stop = (calm() ? 0.2 : 0.7) + i * (calm() ? 0.1 : 0.45); });
      }
      function settle() {
        busy = false; var a = reels.map(function (r) { return r.want; }), won = a[0] === a[1] && a[1] === a[2] ? PAYS[a[0]] : a.filter(function (k) { return k === 0; }).length === 2 ? 10 : a[0] === a[1] || a[1] === a[2] || a[0] === a[2] ? 5 : 0;
        if (won) { S.tokens += won; line = 'WIN ' + won; lit = 2.4; Sound.play(won >= 100 ? 'big' : 'win'); msg.set(won >= 250 ? 'JACKPOT! ' + won + ' tokens!' : won >= 40 ? 'Three of a kind! ' + won + ' tokens!' : won === 5 ? 'A pair. Bet returned.' : 'Two hard hats: ' + won + ' tokens.', GOLD); for (var i = 0; i < (calm() ? 6 : won >= 40 ? 60 : 20); i++) coins.push({ x: w / 2, y: 40, vx: (Math.random() - 0.5) * 130, vy: -40 - Math.random() * 90, i: i }); if (won >= 20) award('slot'); }
        else { Sound.play('bad'); msg.set(['So close.', 'Not this time.', 'The house shrugs.', 'Spin again?'][Math.floor(Math.random() * 4)]); }
        spinB.label(S.tokens < 5 ? 'FREE REFILL' : 'SPIN AGAIN'); live.textContent = (won ? 'You won ' + won : 'No win') + '. ' + S.tokens + ' tokens left.'; save();
      }
      panel.tick = function (dt) {
        u += dt; lit = Math.max(0, lit - dt); pull = Math.max(0, pull - dt * 2.4);
        box(q, 1, 1, w - 14, 76, '#d8453b', '#f47a66', '#9c2a2e');
        for (var i = 0; i < 16; i++) { var on = lit ? Math.floor(u * 12) % 2 === i % 2 : Math.floor(u * 4 + i) % 4 === 0; K.px(q, 5 + i * (w - 24) / 15, 4, 3, 3, on ? '#fff3a8' : '#8f2a2e'); K.px(q, 5 + i * (w - 24) / 15, 58, 3, 3, on ? '#fff3a8' : '#8f2a2e'); }
        var gap = (w - 24) / 3, all = true, landed = false;
        reels.forEach(function (r, n) {
          if (r.stop !== null) { r.stop -= dt; r.at += r.v * dt; if (Math.random() < 0.3) Sound.play('reel'); if (r.stop <= 0) { r.stop = null; r.at = 0; r.show = r.want; r.bump = 0.15; Sound.play('stop'); landed = true; } }
          if (r.stop !== null) all = false;
          var x = Math.round(7 + n * gap), rw = Math.round(gap - 4); box(q, x, 11, rw, 42, '#fff6ea', 0, '#cdbccb');
          q.save(); q.beginPath(); q.rect(x, 11, rw, 42); q.clip();
          r.bump = Math.max(0, (r.bump || 0) - dt); var frac = r.stop !== null ? r.at % 1 : r.bump * 2, base = Math.floor(r.at);
          for (var k = -1; k < 3; k++) { var s = r.stop !== null ? STRIP[(base * 7 + n * 5 + 40 - k * 3) % STRIP.length] : k === 0 ? (r.show === undefined ? [5, 0, 6][n] : r.show) : STRIP[(n * 9 + k * 5 + (r.show || 0) * 3 + 20) % STRIP.length]; SYMBOL[s](q, x + rw / 2, 32 + (k + frac - (r.stop !== null ? 0.5 : 0)) * 24); }
          q.restore(); g2(x, 11, rw);
        });
        function g2(x, y, rw) { q.globalAlpha = 0.28; K.px(q, x, y, rw, 6, INK); K.px(q, x, y + 36, rw, 6, INK); q.globalAlpha = 1; }
        if (!lit || Math.floor(u * 8) % 2) { K.px(q, 3, 31, 3, 3, '#ffd257'); K.px(q, w - 18, 31, 3, 3, '#ffd257'); }
        box(q, 7, 64, w - 26, 10, '#120c2c'); say(q, 'TOKENS ' + S.tokens, 11, 66, '#8fe3b0'); if (line) say(q, line, w - 24 - wide(line), 66, GOLD); else say(q, 'BET 5', w - 24 - wide('BET 5'), 66, '#8d99b3');
        K.px(q, w - 11, 12, 11, 60, '#2a2140'); var ly = 16 + Math.round(Math.sin(pull * Math.PI) * 26); K.px(q, w - 12, 44, 6, 4, INK); K.px(q, w - 8, Math.min(ly, 46), 3, Math.abs(46 - ly) + 2, '#aeb8c9'); box(q, w - 10, ly - 4, 7, 7, '#ff4d45', '#ffb0a8', '#9c2a2e');
        coins = coins.filter(function (c) { return c.y < 90; }); coins.forEach(function (c) { c.vy += 210 * dt; c.x += c.vx * dt; c.y += c.vy * dt; K.px(q, c.x - 2, c.y - 2, 5, 5, '#9a5a12'); K.px(q, c.x - 1, c.y - 1, Math.sin(u * 14 + c.i) > 0 ? 3 : 1, 3, '#ffd83c'); });
        if (landed && all && busy) settle();
      };
    }
    function pays() {
      board({ name: 'What pays', title: 'WHAT PAYS', closed: function () { machine(); } });
      [6, 5, 4, 3, 2, 1, 0].forEach(function (k) { var l = screen(130, 22); for (var i = 0; i < 3; i++) SYMBOL[k](l.g, 14 + i * 24, 11); say(l.g, PAYS[k] + '', 100, 7, GOLD); l.c.setAttribute('aria-hidden', 'true'); add(l.c); }); add(text('Two hard hats pay 10 and any other pair pays 5. A spin costs 5 pretend tokens. Refills are free.', { w: panel.w })); focus($('.gm-x', panel.box));
    }
    /* a dollar of SOL, checked on the blockchain by the site's own server. Nothing here claims a
       payment arrived until the server has found it there */
    function support() {
      Pay.stop();
      board({ name: 'Support the game', title: 'SUPPORT - $1.00', closed: function () { Pay.stop(); } });
      var beside = panel.w > 200, cw = beside ? 128 : panel.w, mid = make('div', 'gm-r'), col = make('div', 'gm-r');
      var status = text('CHECKING...', { w: cw, ink: GOLD }), amount = text('Asking for the SOL price...', { w: cw, ink: '#ffffff' }), qr = make('div', 'gm-qr'), addr = text(WALLET.slice(0, 22) + '\n' + WALLET.slice(22), { w: 200, ink: '#ffffff' });
      status.setAttribute('role', 'status'); addr.lastChild.textContent = 'Solana wallet address: ' + WALLET;
      col.style.flexDirection = 'column'; col.appendChild(amount); col.appendChild(status); mid.appendChild(col); mid.appendChild(qr); add(mid); add(addr);
      function code(s) { qr.textContent = ''; var m = QR(s), l = screen(m.length, m.length); m.forEach(function (r, y) { r.forEach(function (on, x) { K.px(l.g, x, y, 1, 1, on ? '#000000' : '#ffffff'); }); }); var n = m.length < 34 ? 2 : m.length * 2 < panel.w ? 2 : 1; l.c.style.width = l.c.style.height = 'calc(var(--u)*' + m.length * n + ')'; l.c.setAttribute('role', 'img'); l.c.removeAttribute('aria-hidden'); l.c.setAttribute('aria-label', 'QR code for the payment'); qr.appendChild(l.c); }
      code(WALLET);
      var copy = button('COPY ADDRESS', function () { copied(WALLET, copy, 'COPY ADDRESS'); }, 'sm'), sum = button('COPY AMOUNT', function () { copied(Pay.order ? Pay.order.sol : '', sum, 'COPY AMOUNT'); }, 'sm dim'); sum.disabled = true; add(row([copy, sum]));
      add(row([text('OR', { ink: '#ffffff' }), button('PLAY FOR FREE', function () { Sound.play('start'); machine(); }, 'red')])); focus(copy);
      var mine = panel, ok = function () { return panel === mine; };
      Pay.start(function (state, o) {
        if (!ok()) return;
        if (state === 'off') { qr.style.opacity = 0.3; copy.disabled = true; amount.set('NOT OPEN YET', '#ffffff'); status.set('Please do not send anything. Payments are not switched on, so one could not be checked. Free play works.', '#ff8a80'); }
        if (state === 'ready') { amount.set('SEND EXACTLY ' + o.sol + ' SOL\nabout $1.00 right now', '#ffffff'); sum.disabled = false; code(o.url); status.set('WAITING FOR PAYMENT. Scan the code, or send that exact amount to the address. It is checked here by itself.', GOLD); }
        if (state === 'seen') status.set('PAYMENT SEEN. Waiting for the network to finalize it.', '#9cc4f5');
        if (state === 'closing') { sum.disabled = true; status.set('THIS REQUEST HAS CLOSED. Please do not send now. If you already paid, it is still being looked for.', GOLD); }
        if (state === 'late') status.set('THIS REQUEST EXPIRED. Close this and open it again for a new amount.', '#ff8a80');
        if (state === 'error') status.set('COULD NOT REACH THE NETWORK. Trying again. Nothing is confirmed yet.', '#ff8a80');
        if (state === 'paid') { supporter = true; Sound.play('big'); board({ name: 'Payment verified', title: 'THANK YOU!', fixed: true }); party(); add(text('PAYMENT VERIFIED ON SOLANA', { ink: '#8fe3b0' })); add(text('Transaction ' + o.sig.slice(0, 8) + '...' + o.sig.slice(-6), { w: panel.w })); add(button('PLAY AS A SUPPORTER', function () { machine(); }, 'red')); focus(); }
      });
    }
    function copied(s, b, label) { var done = function (ok) { b.label(ok ? 'COPIED' : 'COPY FAILED'); Sound.play(ok ? 'ok' : 'bad'); setTimeout(function () { b.label(label); }, 1500); }; var old = function () { var a = make('textarea'); a.value = s; a.style.cssText = 'position:fixed;opacity:0;font-size:16px'; wrap.appendChild(a); a.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) {} a.remove(); b.focus({ preventScroll: true }); done(ok); }; if (navigator.clipboard) navigator.clipboard.writeText(s).then(function () { done(true); }, old); else old(); }

    /* =====================================================
       The end, and the way out
       ===================================================== */
    function finish() {
      award('end'); S.done = true; S.at = null; save(); notes = [];
      wipe(function () {
        mode = 'end'; wrap.classList.add('hush'); cv.style.display = 'none'; wrap.style.background = 'none';
        el.finale = CREW.map(function (c, i) { return S.gold && i === who ? golden(c.ink) : c.ink; }); el.finale.lead = who; el.resting = false; el.redo(); Sound.play('big');
        setTimeout(function () { if (mode === 'end' && el.isConnected) ending(); }, calm() ? 0 : 2600);
      });
    }
    function ending() {
      board({ name: 'You made it to the end!', low: true, fixed: true, w: 190 });
      var p = parts(), min = Math.floor(S.time / 60), sec = Math.floor(S.time % 60);
      add(text(CREW[who].name + ': ' + percent() + '% IN ' + min + ':' + (sec < 10 ? '0' : '') + sec + '\nLANDMARKS ' + p[0][0] + '/' + p[0][1] + '   AWARDS ' + p[4][0] + '/' + p[4][1], { w: panel.w }));
      var out = add(button('RETURN TO SITE', function () { leave(); }, 'red')); add(row([button('KEEP EXPLORING', function () { shut(); wipe(function () { inside(); begin(who, S); }); }, 'sm dim'), button('PLAY AGAIN', restart, 'sm dim')])); focus(out);
    }
    function leave() { Sound.play('ok'); Pay.stop(); stop(); el.finale = null; el.resting = false; home(); }
    function stop() { mode = 'gone'; document.removeEventListener('keydown', down, true); document.removeEventListener('keyup', up, true); window.removeEventListener('blur', idle); el.classList.remove('playing'); if (ro) ro.disconnect(); wrap.remove(); }

    /* =====================================================
       Keys
       ===================================================== */
    var KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
    function mine(e) { var win = el.closest('.window'), n = e.target; return mode !== 'gone' && el.isConnected && !(win && (win.classList.contains('inactive') || win.classList.contains('is-min'))) && !(n && n.matches && n.matches('input, textarea')) && !e.metaKey && !e.ctrlKey && !e.altKey && (n === document.body || n === document.documentElement || el.contains(n) || n.classList && n.classList.contains('f-content')); }
    function down(e) {
      if (!mine(e)) return;
      var k = e.key.length === 1 ? e.key.toLowerCase() : e.key, dir = KEYS[k], go = k === 'Enter' || k === ' ' || k === 'e';
      if (k === 'm' && !e.repeat && mode === 'play') { toggleMute(); e.stopPropagation(); return; }
      if (panel) {
        if (k === 'Escape' && !panel.fixed) { Sound.play('move'); shut(); e.preventDefault(); e.stopPropagation(); return; }
        if (k === 'p' && !panel.fixed) { shut(); e.stopPropagation(); return; }
        var all = Array.from(panel.box.querySelectorAll('button:not(:disabled), a')), i = all.indexOf(document.activeElement);
        if (dir) { var n = all[(i + (dir === 'up' || dir === 'left' ? -1 : 1) + all.length) % all.length]; if (n) { n.focus(); Sound.play('move'); } e.preventDefault(); e.stopPropagation(); return; }
        if (k === 'Tab' && all.length) { if (e.shiftKey && i <= 0) { all[all.length - 1].focus(); e.preventDefault(); } else if (!e.shiftKey && i === all.length - 1) { all[0].focus(); e.preventDefault(); } return; }
        if (go && i < 0 && panel.key && !e.repeat) { panel.key(); e.preventDefault(); }
        if (go && e.repeat) e.preventDefault();
        e.stopPropagation(); return;
      }
      if (mode === 'select') {
        if (dir === 'left' || dir === 'right') { var b = selecting.list.children[(who + (dir === 'left' ? 2 : 1)) % 3]; b.focus(); e.preventDefault(); e.stopPropagation(); }
        else if (go && !e.repeat && !(document.activeElement && document.activeElement.closest('.gm-sel .gb'))) { selecting.go.click(); e.preventDefault(); e.stopPropagation(); }
        return;
      }
      if (mode !== 'play') return;
      if (dir) { keys[dir] = true; keys.newest = dir; Sound.wake(); e.preventDefault(); e.stopPropagation(); }
      else if (go) { if (e.target.closest && e.target.closest('.gm-hud button')) return; if (!e.repeat) act(); e.preventDefault(); e.stopPropagation(); }
      else if ((k === 'p' || k === 'Escape') && !e.repeat) { rest(); e.preventDefault(); e.stopPropagation(); }
    }
    function up(e) { var d = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (d) keys[d] = false; }
    document.addEventListener('keydown', down, true); document.addEventListener('keyup', up, true);
    function idle() { keys = {}; pad = [0, 0]; }
    window.addEventListener('blur', idle);

    var ro = window.ResizeObserver ? new ResizeObserver(function () { size(); }) : null;
    if (ro) ro.observe(el);
    size();
    requestAnimationFrame(function frame(now) {
      if (mode === 'gone') return;
      if (!el.isConnected) { Pay.stop(); stop(); return; }
      var dt = clamp((now - last) / 1000, 0, 0.05); last = now;
      if (el.clientWidth && W) {
        t += dt;
        if (mode === 'select' && selecting) drawSelect();
        if (mode === 'play') {
          if (!panel && !wiping) update(dt);
          if (!panel) { if (banner) banner.t += dt; if (quip) quip.t += dt; if (notes[0]) notes[0].t += dt; bits.forEach(function (b) { b.t += dt; }); }
          draw();
          if (flock >= 0) { flock += dt; for (var i = 0; i < 9; i++) K.bird(g, W / 2 + (i - 4) * 9 + Math.sin(i * 2) * flock * 60 + flock * 20, H / 2 - 40 - flock * (50 + i * 9), t * 14 + i * 1.7, '#fff3c2', 1); if (flock > 3) flock = -1; }
        }
        if (panel && panel.tick) panel.tick(dt);
        drawWipe(dt);
      }
      requestAnimationFrame(frame);
    });
    var $ = function (s, r) { return (r || document).querySelector(s); };
    wipe(function () { inside(); if (saved) begin(saved.who, saved); else { mode = 'select'; choose(); selecting.go.focus({ preventScroll: true }); } });
    self.close = stop;
  }

  /* =======================================================
     Reel symbols, also the faces in the matching game
     ======================================================= */
  var SYMBOL = [
    function (g, x, y) { x = Math.round(x) - 9; y = Math.round(y) - 6; K.px(g, x + 3, y, 12, 1, INK); K.px(g, x + 1, y + 1, 16, 8, INK); K.px(g, x - 1, y + 8, 20, 4, INK); K.px(g, x + 3, y + 1, 12, 2, '#fff0a8'); K.px(g, x + 2, y + 3, 14, 6, '#ffc93c'); K.px(g, x + 12, y + 2, 4, 7, '#d98f1c'); K.px(g, x + 7, y + 1, 4, 8, '#ffe27a'); K.px(g, x, y + 9, 18, 2, '#d98f1c'); K.px(g, x, y + 9, 8, 1, '#ffc93c'); },
    function (g, x, y) { x = Math.round(x); y = Math.round(y); for (var i = -3; i < 9; i++) { K.px(g, x + i - 3, y + i - 1, 5, 4, INK); } for (i = -3; i < 9; i++) K.px(g, x + i - 2, y + i, 3, 2, i % 3 ? '#b9824a' : '#d79a58'); K.px(g, x - 10, y - 4, 8, 8, INK); K.px(g, x - 7, y - 9, 10, 8, INK); K.px(g, x - 9, y - 3, 6, 6, '#8d99b3'); K.px(g, x - 6, y - 8, 8, 6, '#aeb8c9'); K.px(g, x - 6, y - 8, 8, 2, '#ffffff'); },
    function (g, x, y) { x = Math.round(x) - 10; y = Math.round(y) - 7; K.px(g, x, y, 20, 15, INK); K.px(g, x + 1, y + 1, 18, 13, '#3f7fd6'); K.px(g, x + 1, y + 1, 18, 1, '#7fb2f5'); K.px(g, x + 4, y + 4, 7, 7, '#cfe3ff'); K.px(g, x + 5, y + 5, 5, 5, '#3f7fd6'); K.px(g, x + 13, y + 4, 4, 1, '#cfe3ff'); K.px(g, x + 13, y + 7, 3, 1, '#cfe3ff'); K.px(g, x + 13, y + 10, 4, 1, '#cfe3ff'); },
    function (g, x, y) { x = Math.round(x) - 7; y = Math.round(y) - 9; K.px(g, x, y, 15, 19, INK); K.px(g, x + 1, y + 1, 13, 17, '#5b6a96'); K.px(g, x + 3, y + 3, 9, 4, '#b6ecc4'); for (var i = 0; i < 9; i++) K.px(g, x + 3 + i % 3 * 3, y + 9 + (i / 3 | 0) * 3, 2, 2, i === 8 ? '#ff7a2c' : '#ffffff'); },
    function (g, x, y) { x = Math.round(x); y = Math.round(y); for (var i = -9; i <= 9; i++) { var h = Math.round(Math.sqrt(84 - i * i)); K.px(g, x - h, y + i, h * 2, 1, INK); } for (i = -8; i <= 8; i++) { h = Math.round(Math.sqrt(66 - i * i)); K.px(g, x - h, y + i, h * 2, 1, i < -3 ? '#fff0a8' : '#ffc93c'); K.px(g, x + h - 2, y + i, 2, 1, '#d98f1c'); } say(g, '$', x, y - 3, '#9a5a12', 0, 1); },
    function (g, x, y) { x = Math.round(x); y = Math.round(y); K.px(g, x - 3, y - 10, 6, 9, INK); K.px(g, x - 2, y - 9, 4, 8, '#c98a35'); K.px(g, x - 9, y - 2, 18, 8, INK); K.px(g, x - 8, y - 1, 16, 6, '#c94c47'); K.px(g, x - 8, y - 1, 16, 2, '#f08a80'); K.px(g, x - 9, y + 7, 18, 3, INK); K.px(g, x - 7, y + 8, 14, 1, '#4a9147'); },
    function (g, x, y) { var l = SYMBOL.seven || (SYMBOL.seven = title('7', '#ff4d45', '#7a1f24')); g.drawImage(l.c, Math.round(x) - 6, Math.round(y) - 9); }
  ];
  /* how often each one comes up, and what three of it pay */
  var STRIP = [0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 6], PAYS = [20, 25, 30, 40, 75, 120, 250];

  /* =======================================================
     Support in SOL. The browser only shows what /api/arcade
     says; the server is the one that reads the blockchain
     ======================================================= */
  var WALLET = 'CFbrVPjeHknu9huBhKtPiA51yGWSrFqzhEeHWgtb7HpP';
  var Pay = {
    order: null, timer: 0, run: 0,
    stop: function () { this.run++; clearTimeout(this.timer); },
    /* kept, so a payment still counts if the page is closed before it is confirmed */
    keep: function (o) { this.order = o; try { if (o) localStorage.setItem('ll.order', JSON.stringify(o)); else localStorage.removeItem('ll.order'); } catch (e) {} },
    ask: function (body) {
      return fetch('/api/arcade', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) {
        if (r.status === 404 || r.status === 405 || r.status === 501 || r.status === 503) throw 'off';
        if (!r.ok) throw r.status === 400 ? 'late' : 'error';
        return r.json();
      });
    },
    start: function (tell) {
      var self = this, run = ++this.run, told = false, here = function () { return run === self.run; };
      function again(ms) { self.timer = setTimeout(look, ms); }
      function fail(e) { if (!here()) return; if (e === 'late') { self.keep(null); tell('late'); } else if (e === 'off' || !self.order) tell('off'); else { tell('error'); again(9000); } }
      function look() {
        if (!here()) return;
        if (!self.order) { fresh(); return; }
        self.ask({ token: self.order.token }).then(function (r) {
          if (!here()) return;
          if (r.status === 'paid' && r.sig) { tell('paid', r); return; }
          if (r.status === 'expired') { self.keep(null); if (told) tell('late'); else fresh(); return; }
          /* too late to start paying, but one already sent is still looked for */
          if (r.status !== 'seen' && Date.now() > self.order.expires) { tell('closing'); again(9000); return; }
          tell('ready', self.order); told = true; if (r.status === 'seen') tell('seen');
          again(5000);
        }, fail);
      }
      function fresh() { self.ask({}).then(function (o) { if (!here()) return; if (o.wallet !== WALLET) throw 'off'; self.keep(o); told = true; tell('ready', o); again(5000); }).catch(fail); }
      if (!/^https?:$/.test(location.protocol) || /github\.io$|claude/.test(location.hostname)) { setTimeout(function () { if (here()) tell('off'); }, 300); return; }
      if (!this.order) try { this.order = JSON.parse(localStorage.getItem('ll.order')); } catch (e) {}
      look();
    }
  };

  /* a QR code, level L, up to 10 blocks of size: enough for one payment link */
  function QR(str) {
    var data = Array.from(new TextEncoder().encode(str)), CAP = [0, 19, 34, 55, 80, 108, 136, 156, 194, 232, 274], EC = [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18], BL = [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4], v = 1, i, j, k, x, y;
    while (v < 10 && data.length + (v > 9 ? 3 : 2) > CAP[v]) v++;
    var bits = [], push = function (n, len) { for (var b = len - 1; b >= 0; b--) bits.push(n >> b & 1); };
    push(4, 4); push(data.length, v > 9 ? 16 : 8); data.forEach(function (b) { push(b, 8); }); push(0, Math.min(4, CAP[v] * 8 - bits.length)); while (bits.length % 8) bits.push(0);
    var bytes = []; for (i = 0; i < bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (i = 0; bytes.length < CAP[v]; i++) bytes.push(i % 2 ? 17 : 236);
    var EXP = [], LOG = []; for (i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x <<= 1; if (x > 255) x ^= 285; }
    var gen = [1]; for (i = 0; i < EC[v]; i++) { var nx = []; for (j = 0; j <= gen.length; j++) nx[j] = (gen[j] || 0) ^ (j ? (gen[j - 1] ? EXP[LOG[gen[j - 1]] + i] : 0) : 0); gen = nx; }
    var blocks = [], ecs = [], at = 0, short0 = Math.floor(CAP[v] / BL[v]), extra = CAP[v] % BL[v];
    for (i = 0; i < BL[v]; i++) { var n = short0 + (i >= BL[v] - extra ? 1 : 0), b = bytes.slice(at, at + n), r = b.concat(new Array(EC[v]).fill(0)); at += n; for (j = 0; j < n; j++) if (r[j]) { var f0 = LOG[r[j]]; for (k = 0; k < gen.length; k++) if (gen[k]) r[j + k] ^= EXP[LOG[gen[k]] + f0]; } blocks.push(b); ecs.push(r.slice(n)); }
    var out = []; for (i = 0; i <= short0; i++) blocks.forEach(function (q) { if (i < q.length) out.push(q[i]); }); for (i = 0; i < EC[v]; i++) ecs.forEach(function (q) { out.push(q[i]); });
    var N = 17 + v * 4, m = [], fix = []; for (y = 0; y < N; y++) { m.push(new Array(N).fill(0)); fix.push(new Array(N).fill(0)); }
    function set(X, Y, on) { if (X >= 0 && Y >= 0 && X < N && Y < N) { m[Y][X] = on ? 1 : 0; fix[Y][X] = 1; } }
    [[0, 0], [N - 7, 0], [0, N - 7]].forEach(function (p) { for (var a = -1; a < 8; a++) for (var c = -1; c < 8; c++) set(p[0] + a, p[1] + c, a >= 0 && c >= 0 && a < 7 && c < 7 && (a % 6 === 0 || c % 6 === 0 || a > 1 && a < 5 && c > 1 && c < 5)); });
    for (i = 8; i < N - 8; i++) { set(i, 6, i % 2 === 0); set(6, i, i % 2 === 0); }
    var pos = v < 2 ? [] : v < 7 ? [6, 10 + v * 4] : [6, [22, 24, 26, 28][v - 7], 10 + v * 4];
    pos.forEach(function (a) { pos.forEach(function (c) { if (fix[c][a] && !(a === 6 && c > 8 && c < N - 9 || c === 6 && a > 8 && a < N - 9)) return; for (var d = -2; d < 3; d++) for (var e = -2; e < 3; e++) set(a + d, c + e, Math.max(Math.abs(d), Math.abs(e)) !== 1); }); });
    function format(mask) { var d = 8 | mask, q = d << 10; for (i = 14; i > 9; i--) if (q >> i & 1) q ^= 1335 << i - 10; q = (d << 10 | q) ^ 21522; for (i = 0; i < 15; i++) { var on = q >> i & 1; if (i < 6) set(8, i, on); else if (i < 8) set(8, i + 1, on); else if (i === 8) set(7, 8, on); else set(14 - i, 8, on); if (i < 8) set(N - 1 - i, 8, on); else set(8, N - 15 + i, on); } set(8, N - 8, 1); }
    format(0);
    if (v > 6) { var q = v << 12; for (i = 17; i > 11; i--) if (q >> i & 1) q ^= 7973 << i - 12; q = v << 12 | q; for (i = 0; i < 18; i++) { set(N - 11 + i % 3, i / 3 | 0, q >> i & 1); set(i / 3 | 0, N - 11 + i % 3, q >> i & 1); } }
    var bit = 0, up = true; for (x = N - 1; x > 0; x -= 2) { if (x === 6) x--; for (i = 0; i < N; i++) { y = up ? N - 1 - i : i; for (j = 0; j < 2; j++) if (!fix[y][x - j]) { m[y][x - j] = (out[bit >> 3] >> 7 - (bit & 7) & 1 || 0); bit++; } } up = !up; }
    for (y = 0; y < N; y++) for (x = 0; x < N; x++) if (!fix[y][x] && (x + y) % 2 === 0) m[y][x] ^= 1;
    return m;
  }

  /* =======================================================
     The way in: a button under the sign
     ======================================================= */
  window.Maze = {
    ready: function (el, kit, home) {
      K = kit; CREW = CREW || crew(); Sound.init();
      if (!document.getElementById('gm-css')) { var st = make('style'); st.id = 'gm-css'; st.textContent = CSS; document.head.appendChild(st); }
      var old = null, bar;
      function press(saved) { Sound.wake(); Sound.play('start'); bar.remove(); el.place = null; el.game = new Game(el, home, saved); }
      try { old = JSON.parse(localStorage.getItem(SAVE)); if (!old || !old.seen || !CREW[old.who]) old = null; } catch (e) {}
      bar = make('div', 'gm-start', [button('START', function () { press(null); }, 'red', 0, true), old ? button('CONTINUE GAME', function () { press(old); }, 'sm') : null]);
      el.appendChild(bar);
      el.place = function (cx, y, u) { bar.style.setProperty('--u', u + 'px'); bar.style.left = cx * u + 'px'; bar.style.top = y * u + 'px'; };
    },
    qr: QR, plan: function (kit) { K = kit; return build(); }
  };
})();
