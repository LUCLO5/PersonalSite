/* =========================================================
   The game inside [redacted]: a hedge maze through Lucian's work,
   drawn with the same brushes as the sign outside it. The
   page loads this file when the folder opens.
   Everything is measured in game pixels; --u is how many
   screen pixels one of them takes.
   ========================================================= */
(function () {
  var K, TILE = 24, SAVE = 'll.garden', INK = '#231a26', GOLD = '#fccb4d';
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
    PLAIN = plain;
    return [
      { id: 'laborer', name: 'GENERAL LABORER', short: 'LABORER', line: 'First on site, last to leave, and handy with a hammer.',
        ink: K.look({ V: '#ff9d4d', v: '#f07a22', x: '#c9570f', X: '#a8430c', y: '#c9570f', Y: '#a8430c', t: '#c9570f', T: '#a8430c', b: '#4a2f24', d: '#e0b04a', 1: '#fff0a8', 2: '#ffc93c', 3: '#d98f1c', k: '#5a3322', K: '#7a4a30', P: '#c99a5e', q: '#a87843', Q: '#7c5430', arm: ['#ffab66', '#f07a22', '#b84d0e'], leg: ['#c99a5e', '#a87843', '#7c5430'], body: plain }) },
      { id: 'super', name: 'SUPERINTENDENT', short: 'SUPER', line: 'Runs the schedule, the crew and the coffee pot.',
        ink: K.look({ V: '#6fa4ea', v: '#3f73c4', x: '#2c569c', X: '#234680', y: '#2c569c', Y: '#234680', t: '#ffffff', T: '#cfd8e6', b: '#5c3d28', d: '#d5dcea', 1: '#ffffff', 2: '#dfe5ee', 3: '#9aa6bb', k: '#33303f', K: '#53506a', s: '#c98a5e', z: '#985f3f', p: '#c4775a', P: '#e2c896', q: '#c8a972', Q: '#97794b', arm: ['#6fa4ea', '#3f73c4', '#234680'], leg: ['#e2c896', '#c8a972', '#97794b'], boot: ['#ffffff', '#e4e8f0', '#aab3c4'], glove: ['#dba077', '#c98a5e', '#985f3f'], body: plain }) },
      { id: 'auditor', name: 'AUDITOR', short: 'AUDITOR', line: 'Trusts the numbers, after checking them twice.',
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

  /* everybody else. A hat makes a worker; without one it is hair */
  var PLAIN, FOLKS, GUESTS, GUARD;
  function folk(shirt, hair, skin, legs, hat, glasses) {
    var up = function (c) { return K.mix(c, '#ffffff', 0.32); }, dn = function (c, k) { return K.mix(c, '#1a1030', k || 0.28); }, s = { s: skin, z: dn(skin), p: K.mix(skin, '#e06a5a', 0.4) };
    return K.look(Object.assign({ V: up(shirt), v: shirt, x: dn(shirt), X: dn(shirt, 0.42), y: dn(shirt), Y: dn(shirt, 0.42), t: '#ffffff', T: '#cfd8e6', b: '#3a2a20', d: '#e0b04a', k: hair, K: up(hair), 1: up(hat || '#ffffff'), 2: hat || '#ffffff', 3: dn(hat || '#ffffff'), P: up(legs), q: legs, Q: dn(legs), arm: [up(shirt), shirt, dn(shirt, 0.42)], leg: [up(legs), legs, dn(legs)], glove: [up(skin), skin, dn(skin)], body: PLAIN, hair: !hat, glasses: !!glasses }, s));
  }
  function cast() {
    var A = '#f2bd92', B = '#c98a5e', C = '#8f5a3c', D = '#e0a77c';
    FOLKS = [folk('#d8453b', '#3a2418', B, '#4d659a', '#ffc93c'), folk('#4a9147', '#a65c30', A, '#5b5f6c'), folk('#6a5a90', '#2c2333', C, '#43464f', '#dfe5ee'), folk('#e0a01c', '#d8d8de', D, '#6b5a49', 0, 1)];
    GUARD = folk('#2f3345', '#2c2333', B, '#23252f', 0, 1);
    GUESTS = [folk('#7a1626', '#2c2333', B, '#231a26'), folk('#2f3138', '#5a3322', A, '#231a26'), folk('#2f3138', '#d8a24a', C, '#231a26'), folk('#4a9147', '#33303f', A, '#6b5a49', '#d9b06a'), folk('#c94c47', '#e0c060', D, '#4d659a'), folk('#3f73c4', '#2c2333', C, '#43464f'), folk('#ff9ad0', '#6e3a20', A, '#5a3d94'), folk('#1a9ad6', '#d8d8de', D, '#5b5f6c'), folk('#8f7a5a', '#8a5a38', A, '#4d659a', '#c98a4c'), folk('#b98cff', '#2c2333', C, '#43464f'), folk('#4a9147', '#dfe3ea', D, '#6b5a49', 0, 1)];
  }
  /* two breaths each, drawn the first time they are seen */
  function person(g, ink, view, x, y, flip, n) {
    var set = ink.poses || (ink.poses = {}), i = Math.sin(performance.now() / 420 + n * 1.7) > 0 ? 1 : 0, key = view + i;
    if (!set[key]) { var l = K.layer(FW, FH); K.man(l.g, FX, FY, ink, { view: view, bob: -i, hands: view === 'side' ? [[-6, -12], [-4, -11]] : view === 'back' ? [[-7, -14], [7, -14]] : [[-8, -9 - i], [8, -9 - i]], bend: [-2, 2] }); set[key] = l.c; }
    x = Math.round(x); y = Math.round(y); if (flip) { g.save(); g.translate(x, 0); g.scale(-1, 1); g.drawImage(set[key], -FX, y - FY); g.restore(); } else g.drawImage(set[key], x - FX, y - FY);
  }
  /* a skill to pick up: a tile with its own mark */
  function badge(g, x, y, n) {
    var s = SKILLS[n], w = n === 4 ? INK : '#ffffff', i; K.px(g, x + 1, y, 14, 16, INK); K.px(g, x, y + 1, 16, 14, INK); K.px(g, x + 1, y + 1, 14, 14, s[1]); K.px(g, x + 1, y + 1, 14, 2, s[2]); K.px(g, x + 1, y + 13, 14, 2, K.mix(s[1], '#1a1030', 0.3));
    if (n === 0) for (i = 0; i < 7; i++) { K.px(g, x + 4 + i, y + 4 + i, 2, 1, w); K.px(g, x + 10 - i, y + 4 + i, 2, 1, w); }
    if (n === 1) { for (i = 0; i < 3; i++) { K.px(g, x + 4 + i, y + 5 + i, 2, 1, w); K.px(g, x + 4 + i, y + 9 - i, 2, 1, w); } K.px(g, x + 8, y + 10, 4, 1, '#ffd257'); }
    if (n === 2) [3, 5, 8].forEach(function (h, k) { K.px(g, x + 4 + k * 3, y + 12 - h, 2, h, w); });
    if (n === 3) { [[6, 4, 4, 1], [6, 11, 4, 1], [4, 6, 1, 4], [11, 6, 1, 4], [5, 5, 1, 1], [10, 5, 1, 1], [5, 10, 1, 1], [10, 10, 1, 1], [7, 7, 2, 2]].forEach(function (p) { K.px(g, x + p[0], y + p[1], p[2], p[3], w); }); }
    if (n === 4) [0, 1, 2, 3].forEach(function (k) { K.px(g, x + 4, y + 4 + k * 2, k === 3 ? 5 : 8, 1, w); });
  }

  /* =======================================================
     The garden and what stands in it. A room is [column, row,
     width, height] in cells; its landmark is at the back, where
     no path can open. Facts match the Resume folder
     ======================================================= */
  var ZONES = [
    { name: 'THE JOB SITE', x: 0, y: 8, w: 7, h: 6, seed: 41, tag: 'ZONE 1' },
    { name: 'PROJECT MANAGEMENT', x: 14, y: 8, w: 7, h: 6, seed: 77, tag: 'ZONE 2' },
    { name: 'AUDIT AND INSPECTION', x: 28, y: 8, w: 7, h: 6, seed: 93, tag: 'ZONE 3' },
    { name: 'SPECIAL PROJECTS', x: 14, y: 0, w: 7, h: 4, seed: 15, tag: 'ZONE 4' },
    { name: 'THE FINAL DESTINATION', x: 28, y: 0, w: 7, h: 4, seed: 62, tag: 'ZONE 5' },
    { name: 'THE CASINO', x: 0, y: 22, w: 7, h: 4, tag: 'ADAPTED FROM CLAUDE CASINO' }
  ];
  /* the casino floor is kept below the garden, at row IY, and its door leads there */
  var MW = 43, MH = 21, IY = 22, ROWS = 31, DOOR = [21, 0], HOME = [1, 19];
  var MARKS = [
    { id: 'nail', z: 0, room: [2, 3, 2, 2], job: 1, name: 'SET THE NAILS', folk: 0, fact: 'General laborer in Phoenix, May 2024 to August 2025. Hands-on work on active job sites.' },
    { id: 'pour', z: 0, room: [0, 1, 2, 2], job: 1, name: 'POUR THE FOOTINGS', fact: 'Problems on site got solved on site, so the crew could keep moving.' },
    { id: 'crane', z: 0, room: [5, 2, 2, 2], job: 1, name: 'LEVEL THE BEAM', fact: 'Also made project posts with management. They passed 1,000 impressions in a week.' },
    { id: 'punch', z: 1, room: [1, 3, 2, 2], job: 1, name: 'WORK THE PUNCH LIST', folk: 1, art: 'house', fact: 'Warranty Work Supervisor in Waco, December 2024 to May 2025. Ran subcontractors and took care of homeowners.' },
    { id: 'plan', z: 1, room: [1, 0, 2, 2], job: 1, name: 'BUILD THE SCHEDULE', folk: 2, fact: 'Business systems and operations in Waco since August 2025: schedules, subcontractors and job costs, tracked in BuilderTrend.' },
    { id: 'bid', z: 1, room: [5, 3, 2, 2], job: 1, name: 'PRICE THE JOB', fact: 'Built the cost estimation models, SOPs and Notion systems a custom home builder runs on.' },
    { id: 'tax', z: 2, room: [1, 2, 2, 2], job: 1, name: 'CHECK THE RETURN', folk: 3, art: 'clinic', fact: 'Volunteer tax preparer with IRS VITA. 20+ returns prepared and reviewed, $30,000+ saved for clients.' },
    { id: 'tie', z: 2, room: [4, 0, 2, 2], job: 1, name: 'MATCH THE RECEIPT', art: 'spot', fact: 'Accounting at Baylor, with six semesters on the Dean\'s List and the Baylor Distinction Award.' },
    { id: 'count', z: 2, room: [4, 4, 2, 2], job: 1, name: 'COUNT THE INVENTORY', fact: 'Next up: audit internship in Dallas, January to March 2027.' },
    { id: 'birds', z: 0, room: [2, 0, 2, 2], name: 'A SMALL NEST' },
    { id: 'arcade', z: 3, room: [0, 0, 2, 2], name: 'THE ARCADE' },
    { id: 'flip', z: 3, room: [5, 0, 2, 2], name: 'THE FLIPBOARD' },
    { id: 'desk', z: 3, room: [0, 2, 2, 2], name: 'THE RESEARCH DESK' },
    { id: 'shop', z: 3, room: [5, 2, 2, 2], name: 'THE WORKSHOP' },
    { id: 'bba', z: 4, room: [3, 2, 2, 2], name: 'DIPLOMA', art: 'frame', story: ['BBA IN ACCOUNTING', 'Baylor University, December 2026', 'Completed, with the Dean\'s List for six semesters and the Baylor Distinction Award along the way.'] },
    { id: 'audit', z: 4, room: [5, 0, 2, 2], name: 'NEXT ASSIGNMENT', art: 'case', story: ['AUDIT INTERNSHIP', 'Dallas, January to March 2027', 'Public accounting, during busy season. This chapter is about to be written.'] },
    { id: 'macc', z: 4, room: [0, 1, 2, 2], name: 'STILL CLIMBING', art: 'stairs', story: ['MASTER OF ACCOUNTANCY', 'Expected August 2027', 'On the CPA track at Baylor. The next flight of stairs is already framed.'] },
    { id: 'exit', z: 4, room: [2, 0, 3, 2], name: 'THE WAY OUT' }
  ];
  /* inside the casino everything has its own spot */
  var TABLES = [
    { id: 'guard', z: 5, x: 7, y: 4, name: 'SECURITY' }, { id: 'cage', z: 5, x: 7, y: 1, name: 'CASHIER' }, { id: 'slot', z: 5, x: 3, y: 1, name: 'SLOTS' }, { id: 'cards', z: 5, x: 11, y: 2, name: 'BLACKJACK' }, { id: 'wheel', z: 5, x: 3, y: 5, name: 'ROULETTE' }, { id: 'poker', z: 5, x: 11, y: 5, name: 'POKER' }
  ];
  var CROWD = [
    { who: 0, x: 7, y: 1, dy: -3, view: 'front' }, { who: 1, x: 11, y: 1, dy: 4, view: 'front' }, { who: 2, x: 3, y: 4, dy: 4, view: 'front' },
    { who: 3, x: 2, y: 2, view: 'back', block: 1 }, { who: 4, x: 10, y: 3, view: 'back', block: 1 }, { who: 5, x: 12, y: 3, view: 'back', block: 1 },
    { who: 6, x: 1, y: 5, view: 'side', flip: 1, block: 1 }, { who: 7, x: 4, y: 6, view: 'back', block: 1 },
    { who: 8, x: 10, y: 4, dy: 4, view: 'front' }, { who: 9, x: 12, y: 4, dy: 4, view: 'front' }, { who: 10, x: 13, y: 5, view: 'side', block: 1 }
  ];
  TABLES.concat(CROWD).forEach(function (o) { o.y += IY; });
  /* the question that opens each work zone: who asks, what, and answers worth 2, 1 or 0 */
  var ASKS = [
    ['FOREMAN', 'The concrete truck is an hour early and nobody has checked the forms.', [['Check the forms, then pour', 2, 'Ten minutes now beats a week later.'], ['Pour now, fix it later', 0, 'Later came. It was expensive.'], ['Send the truck away', 1, 'Safe, but the day is gone.']]],
    ['HOMEOWNER', 'Water is coming through the ceiling and we move in on Friday.', [['Plumber first, then drywall', 2, 'Leak stopped, ceiling patched, move-in kept.'], ['Paint over the stain', 0, 'It was back by Thursday.'], ['Put it on next week\'s list', 1, 'It got done. The ceiling got worse first.']]],
    ['CLIENT', 'I remember my withholding, but I lost the W-2. Can we just file?', [['Get a copy of the W-2 first', 2, 'Two digits were off. Good thing you asked.'], ['File now, amend later', 0, 'Later arrived as a letter.'], ['Leave withholding blank', 1, 'Filed, but the refund was short.']]]
  ];
  var HAUNTS = ['A CHANGE ORDER NOBODY SIGNED', 'A DEADLINE FROM THE PAST', 'THE MISSING RECEIPT', 'AN OLD SIDE PROJECT'];
  var SKILLS = [['EXCEL', '#1f8f4e', '#7fdca2'], ['PYTHON', '#2f6fd0', '#8fc0ff'], ['POWER BI', '#e0a01c', '#ffe08a'], ['ALTERYX', '#1a9ad6', '#9fe0ff'], ['NOTION', '#f4f4f2', '#ffffff']];
  var AWARDS = {
    z0: ['PERFECT SHIFT', 'No mistakes on the job site'], z1: ['ON TIME, ON BUDGET', 'No mistakes in management'], z2: ['CLEAN AUDIT', 'No mistakes in the audit'], judge: ['GOOD CALL', 'Best answer every time'],
    skills: ['FULL TOOLBOX', 'Collected all five skills'], birds: ['BIRD WATCHER', 'Made some friends fly'], cards: ['CARD SHARP', 'Beat the house at cards'], slot: ['THREE OF A KIND', 'Lined up a big spin']
  };

  /* 0 path, 1 hedge, 3 gate */
  function build() {
    var map = new Uint8Array(MW * ROWS).fill(1), zone = new Uint8Array(MW * ROWS), things = { marks: [], skills: [], ghosts: [], gates: [], rooms: [], folks: [], seats: [] }, i, j;
    var at = function (x, y) { return y * MW + x; };
    ZONES.forEach(function (z, n) {
      var W = z.w, H = z.h, set = [], links = [], room = [], shutTop = [], deg = [], open = {}, rnd = K.dice(z.seed || 1);
      var X = function (c) { return z.x + 1 + c * 2; }, Y = function (r) { return z.y + 1 + r * 2; };
      if (n === 5) { for (j = 1; j < 8; j++) for (i = 1; i < 14; i++) { map[at(i, IY + j)] = 0; zone[at(i, IY + j)] = 5; } map[at(7, IY + 8)] = 0; zone[at(7, IY + 8)] = 5; return; }
      for (j = z.y; j <= z.y + H * 2; j++) for (i = z.x; i <= z.x + W * 2; i++) if (map[at(i, j)] === 1) zone[at(i, j)] = n;
      for (i = 0; i < W * H; i++) { set[i] = i; deg[i] = 0; map[at(X(i % W), Y(i / W | 0))] = 0; }
      function find(a) { while (set[a] !== a) a = set[a] = set[set[a]]; return a; }
      function join(a, b) { open[Math.min(a, b) + ':' + Math.max(a, b)] = 1; deg[a]++; deg[b]++; set[find(a)] = find(b); map[at((X(a % W) + X(b % W)) / 2, (Y(a / W | 0) + Y(b / W | 0)) / 2)] = 0; }
      function clearing(r, tall) {
        for (j = 0; j < r[3]; j++) for (i = 0; i < r[2]; i++) {
          var c = (r[1] + j) * W + r[0] + i; room[c] = 1; if (tall && !j) shutTop[c] = 1;
          if (i) join(c, c - 1); if (j) join(c, c - W);
          if (i && j) map[at(X(r[0] + i) - 1, Y(r[1] + j) - 1)] = 0;
        }
        var o = { x: X(r[0]), y: Y(r[1]), w: r[2] * 2 - 1, h: r[3] * 2 - 1, z: n }; things.rooms.push(o); return o;
      }
      /* the walk in front of the casino */
      if (n === 3) { clearing([2, 0, 3, 1]).red = 1; things.marks.push({ id: 'about', z: 3, x: DOOR[0] + 2, y: DOOR[1], name: 'CLAUDE CASINO' }); }
      MARKS.filter(function (m) { return m.z === n; }).forEach(function (m) { var o = clearing(m.room, m.id !== 'birds'); things.marks.push(Object.assign({ x: o.x + (o.w >> 1), y: o.y }, m)); if (m.folk !== undefined) things.folks.push({ who: m.folk, x: o.x + o.w - 1, y: o.y, id: m.id }); });
      for (i = 0; i < W * H; i++) { if (i % W < W - 1) links.push([i, i + 1]); if (i < W * (H - 1)) links.push([i, i + W]); }
      links = shuffle(links, rnd).filter(function (l) { return !shutTop[l[0]] && !shutTop[l[1]]; });
      links.forEach(function (l) { if (find(l[0]) !== find(l[1])) join(l[0], l[1]); });
      /* a few extra openings, so there is more than one way round */
      links.filter(function (l) { return !open[l[0] + ':' + l[1]] && !room[l[0]] && !room[l[1]]; }).slice(0, n < 3 ? 3 : 2).forEach(function (l) { join(l[0], l[1]); });
      var busy = [[35], [35, 6, 3], [0, 6], [24], [27]][n];
      var ends = shuffle(Array.from(deg.keys()).filter(function (c) { return !room[c] && busy.indexOf(c) < 0; }), rnd).sort(function (a, b) { return deg[a] - deg[b]; });
      for (i = 0; i < [1, 2, 1, 1, 0][n]; i++) { var c = ends.shift(); things.skills.push([X(c % W), Y(c / W | 0)]); }
      /* the longest clear walk gets a ghost */
      var runs = [];
      [1, 0].forEach(function (dx) {
        var s = dx ? 1 : W;
        for (var c = 0; c < W * H; c++) {
          if (!room[c] && (dx ? c % W : c >= W) && !room[c - s] && open[(c - s) + ':' + c]) continue;
          var k = c, len = 0; if (room[c]) continue;
          while (open[k + ':' + (k + s)] && !room[k + s]) { k += s; len++; }
          if (len && (n || Math.abs(X(c % W) - HOME[0]) + Math.abs(Y(c / W | 0) - HOME[1]) > 3)) runs.push({ x: X(c % W), y: Y(c / W | 0), dx: dx, dy: 1 - dx, len: len * 2, n: n });
        }
      });
      if (n < 4) things.ghosts.push(runs.sort(function (a, b) { return b.len - a.len; })[0]);
      if (n < 4) things.linked = (things.linked || []).concat(Array.from(deg.keys()).every(function (c) { return find(c) === find(0); }));
    });
    [[14, 19, 0], [28, 9, 1], [41, 8, 2]].forEach(function (d) { map[at(d[0], d[1])] = 3; things.gates.push({ x: d[0], y: d[1], z: d[2] }); });
    map[at(21, 8)] = 0; zone[at(21, 8)] = 3; map[at(DOOR[0], DOOR[1])] = 0;
    return { map: map, zone: zone, things: things };
  }
  /* how to get from here to there on foot */
  function route(map, blocked, sx, sy, tx, ty) {
    var from = new Int16Array(map.length).fill(-1), q = [sy * MW + sx], goal = ty * MW + tx, i, near = q[0], best = 1e9;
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
     The garden, painted once: grass and paths first, then the
     hedges. A hedge has a top, seen from above, and a front.
     It rises LIFT pixels over whatever is behind it
     ======================================================= */
  var LIFT = 7, EDGE = 130;
  var LOOK = [
    { top: ['#2c7a36', '#3f9a3f', '#5cb648', '#8ed45e'], face: ['#123a25', '#1b5130', '#277038', '#3b9142'], path: ['#c59a68', '#b3875a', '#d8b27f'], bloom: ['#ffffff', '#ffd257'] },
    { top: ['#25705a', '#33906a', '#4bb07a', '#83d397'], face: ['#0f3536', '#174b45', '#216751', '#338a63'], path: ['#d9ceb6', '#c4b798', '#ece3cf'], bloom: ['#9cc4f5', '#ffffff'] },
    { top: ['#3a7430', '#539038', '#74ad45', '#a9cf63'], face: ['#1c3820', '#295027', '#3b6c2f', '#558c3b'], path: ['#c4b9a6', '#aea28e', '#d9d0c0'], bloom: ['#ff8a80', '#ffd3a0'] },
    { top: ['#3a5a94', '#4f77b0', '#6f9ac9', '#a6c8e8'], face: ['#1c2850', '#293a6a', '#395288', '#5273a8'], path: ['#cbb8dd', '#b09bc8', '#e2d5ef'], bloom: ['#ff9ad0', '#fff3a8', '#c9a2ff'] },
    { top: ['#4a8a2e', '#69a838', '#93c648', '#d0e570'], face: ['#1f4322', '#305f28', '#477f30', '#66a03c'], path: ['#e2d8c4', '#cbbfa6', '#f3ecdc'], bloom: ['#ffd257', '#ffffff', '#ffb877'] }
  ];
  var GRASS = ['#86c255', '#7ab64c', '#94cd60', '#6da743'];
  function hue(c) { var n = parseInt(c.slice(1), 16); return (255 << 24 | (n & 255) << 16 | (n >> 8 & 255) << 8 | n >> 16) >>> 0; }
  function shaded(v, k) { return (255 << 24 | Math.round((v >> 16 & 255) * k) << 16 | Math.round((v >> 8 & 255) * k) << 8 | Math.round((v & 255) * k)) >>> 0; }
  var LEAF = ['.32.', '3321', '2210', '.10.'];
  function paint(w) {
    var W = MW * TILE + EDGE * 2, H = MH * TILE + EDGE * 2, ground = K.layer(W, H), hedge = K.layer(W, H), rnd = K.dice(9), x, y, i, tx, ty;
    var hedged = function (a, b) { return a >= 0 && b >= 0 && a < MW && b < MH && w.map[b * MW + a] === 1 && w.zone[b * MW + a] !== 5 && !(b < 8 && a < 14); };
    var noise = function (x, y) { return K.hash(x * 1.7 + y * 57.3); };
    var im = ground.g.createImageData(W, H), a = new Uint32Array(im.data.buffer), grass = GRASS.map(hue), roads = LOOK.map(function (l) { return l.path.map(hue); });
    /* grass, mown in stripes, and a worn path down the middle of every walk */
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var r = noise(x, y), stripe = (x + y >> 5) & 1; a[y * W + x] = grass[r > 0.93 ? 2 : r < 0.07 ? 3 : stripe];
    }
    for (ty = 0; ty < MH; ty++) for (tx = 0; tx < MW; tx++) {
      var c = ty * MW + tx, z = w.zone[c]; if (w.map[c] === 1 || z === 5) continue;
      var ways = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(function (d) { var k = (ty + d[1]) * MW + tx + d[0]; return w.map[k] !== 1; }), road = roads[z];
      for (y = 0; y < 24; y++) for (x = 0; x < 24; x++) {
        var dx = x - 11.5, dy = y - 13, best = Math.sqrt(dx * dx + dy * dy); ways.forEach(function (d) { var u = d[0] ? dx * d[0] : dy * d[1]; if (u > 0) best = Math.min(best, Math.abs(d[0] ? dy : dx)); });
        var X = EDGE + tx * 24 + x, Y = EDGE + ty * 24 + y, n = noise(X >> 1, Y >> 1); if (best > 5.4 + n * 2.6) continue; n = noise(X + 9, Y);
        a[Y * W + X] = z === 0 ? road[n > 0.9 ? 1 : n < 0.08 ? 2 : 0] : (X + (Y / 6 & 1) * 5) % 10 === 0 || Y % 6 === 0 ? road[1] : Y % 6 === 1 ? road[2] : road[0];
      }
    }
    ground.g.putImageData(im, 0, 0);
    var g = ground.g; g.save(); g.translate(EDGE, EDGE);
    function tuft(x, y) { var d = rnd() < 0.5; K.px(g, x, y - 2, 1, 3, d ? '#5c9638' : '#a9dc72'); K.px(g, x + 2, y - 3, 1, 4, d ? '#a9dc72' : '#5c9638'); K.px(g, x + 4, y - 1, 1, 2, '#5c9638'); }
    function daisy(x, y, ink) { K.px(g, x - 1, y, 3, 1, ink); K.px(g, x, y - 1, 1, 3, ink); K.px(g, x, y, 1, 1, ink === '#ffd257' ? '#c47a17' : '#ffd257'); }
    for (i = 0; i < W * H / 420; i++) { x = Math.floor(rnd() * W) - EDGE; y = Math.floor(rnd() * H) - EDGE; if (rnd() < 0.8) tuft(x, y); else daisy(x, y, ['#ffffff', '#ffd257', '#ffb3c7', '#c9a2ff'][Math.floor(rnd() * 4)]); }
    w.things.rooms.forEach(function (m) { pad(g, m, rnd); });

    /* which pixels are hedge: 1 top, 2 front */
    var kind = new Uint8Array(W * H), home = new Uint8Array(W * H);
    for (ty = 0; ty < MH; ty++) for (tx = 0; tx < MW; tx++) {
      if (!hedged(tx, ty)) continue; var front = !hedged(tx, ty + 1), cut = front ? 24 - 17 : 24 - LIFT;
      for (y = -LIFT; y < (front ? 24 : cut); y++) for (x = 0; x < 24; x++) { i = (EDGE + ty * 24 + y) * W + EDGE + tx * 24 + x; kind[i] = y < cut ? 1 : 2; home[i] = w.zone[ty * MW + tx]; }
    }
    /* round trees outside the maze */
    function crown(cx, cy, r, z) { for (var y = -r; y <= r; y++) for (var x = -r; x <= r; x++) if (x * x + y * y * 1.25 < r * r) { var i = (cy + y) * W + cx + x; if (cy + y < 0 || cy + y >= H || cx + x < 0 || cx + x >= W || kind[i]) continue; kind[i] = y > r * 0.35 ? 2 : 1; home[i] = z; } }
    var trees = [], out = EDGE - 60;
    for (i = 0; i < 26; i++) trees.push([14 + i * 44 + Math.floor(rnd() * 12), 26 + Math.floor(rnd() * 12), 17 + Math.floor(rnd() * 5), i]);
    for (i = 0; i < 26; i++) trees.push([-8 + i * 44 + Math.floor(rnd() * 12), -26 + Math.floor(rnd() * 12), 18 + Math.floor(rnd() * 5), i + 2]);
    /* the green corner over the job site, with a pond in it */
    [[70, 104], [118, 88], [166, 92], [330, 94], [378, 106], [82, 164], [366, 166], [72, 224], [384, 226], [214, 84], [286, 88], [128, 222], [330, 222]].forEach(function (p, n) { trees.push([p[0], p[1], 17 + n % 3 * 2, n]); });
    for (i = 0; i < 12; i++) { trees.push([20, 84 + i * 48, 18, i + 1]); trees.push([MW * TILE + 100, 84 + i * 48, 18, i]); }
    trees = trees.map(function (t) { return [t[0] + out, t[1] + out, t[2], t[3]]; }).filter(function (t) { return Math.abs(t[0] - EDGE - FRONT.x) > 78 || t[1] > EDGE; });
    pond(g, 180, 142);
    trees.sort(function (a, b) { return a[1] - b[1]; }).forEach(function (t) { g.globalAlpha = 0.22; for (var y = -6; y < 7; y++) { var h = Math.sqrt(Math.max(0, 1 - y * y / 40)) * t[2] * 1.05; K.px(g, t[0] - EDGE - h, t[1] - EDGE + t[2] + 5 + y, h * 2, 1, '#143a1c'); } g.globalAlpha = 1; K.px(g, t[0] - EDGE - 3, t[1] - EDGE + 6, 6, t[2], INK); K.px(g, t[0] - EDGE - 2, t[1] - EDGE + 6, 4, t[2] - 1, '#8a5a38'); K.px(g, t[0] - EDGE - 2, t[1] - EDGE + 6, 1, t[2] - 1, '#b07a4c'); crown(t[0], t[1], t[2], t[3] % 5 === 4 ? 2 : 0); });
    /* ragged edges, as leaves would leave them */
    var was = kind.slice();
    for (y = 1; y < H - 1; y++) for (x = 1; x < W - 1; x++) { i = y * W + x; if (was[i] && (!was[i - 1] || !was[i + 1] || !was[i - W] || !was[i + W]) && noise(x >> 1, y >> 1) < 0.34) kind[i] = 0; }
    im = hedge.g.createImageData(W, H); a = new Uint32Array(im.data.buffer);
    var tops = LOOK.map(function (l) { return l.top.map(hue); }), faces = LOOK.map(function (l) { return l.face.map(hue); });
    for (i = 0; i < W * H; i++) if (kind[i]) a[i] = (kind[i] === 1 ? tops : faces)[home[i]][kind[i] === 1 ? 1 : 0];
    /* a leaf at a time, from the back to the front */
    for (y = 0; y < H; y += 3) for (x = 0; x < W; x += 4) {
      var lx = x + Math.floor(rnd() * 4) - 2, ly = y + Math.floor(rnd() * 3), at = ly * W + lx; if (lx < 0 || ly >= H || !kind[at]) continue;
      var k = kind[at], ramp = (k === 1 ? tops : faces)[home[at]], dim = k === 2 && ly > 0 && !kind[at + W * 7] ? 1 : k === 1 && rnd() < 0.3 ? 1 : 0;
      for (var q = 0; q < 4; q++) for (var p = 0; p < 4; p++) { var ch = LEAF[q].charAt(p); if (ch === '.') continue; i = (ly + q) * W + lx + p; if (ly + q < H && kind[i] === k) a[i] = ramp[Math.max(0, +ch - dim)]; }
    }
    /* light along the back edge, dark lip where the top turns down, an outline all round */
    for (y = 1; y < H - 1; y++) for (x = 1; x < W - 1; x++) {
      i = y * W + x; if (!kind[i]) continue; var l = home[i];
      if (kind[i] === 1 && kind[i + W] === 2) a[i] = tops[l][noise(x >> 1, 3) < 0.6 ? 3 : 2]; else if (kind[i] === 2 && kind[i - W] === 1) a[i] = faces[l][1];
      if (!kind[i - 1] || !kind[i + 1] || !kind[i + W] || !kind[i - W]) a[i] = shaded(faces[l][0], 0.72); else if (kind[i] === 1 && (!kind[i - W * 2] || !kind[i - 2])) a[i] = tops[l][3];
    }
    hedge.g.putImageData(im, 0, 0);
    /* flowers in the leaves */
    for (i = 0; i < 1500; i++) { x = Math.floor(rnd() * (W - 8)) + 4; y = Math.floor(rnd() * (H - 8)) + 4; var o = y * W + x; if (!kind[o] || !kind[o - 2] || !kind[o + 2] || !kind[o + W * 2] || !kind[o - W * 2]) continue; var b = LOOK[home[o]].bloom, ink = b[Math.floor(rnd() * b.length)]; K.px(hedge.g, x - 1, y, 3, 1, ink); K.px(hedge.g, x, y - 1, 1, 3, ink); K.px(hedge.g, x, y, 1, 1, ink === '#ffd257' ? '#c47a17' : '#ffd257'); }
    /* shade on the grass beside and below */
    g.restore(); im = g.getImageData(0, 0, W, H); a = new Uint32Array(im.data.buffer);
    for (y = 6; y < H; y++) for (x = 6; x < W; x++) { i = y * W + x; if (kind[i]) continue; if (kind[i - W] || kind[i - W * 2] || kind[i - W * 3]) a[i] = shaded(a[i], 0.62); else if (kind[i - W * 5] || kind[i - 2 - W * 2]) a[i] = shaded(a[i], 0.74); else if (kind[i - 4 - W * 3]) a[i] = shaded(a[i], 0.84); }
    g.putImageData(im, 0, 0);
    g.drawImage(hedge.c, 0, 0);
    house(g);
    return { all: ground, hedge: hedge };
  }
  function pond(g, cx, cy) {
    for (var y = -36; y <= 36; y++) for (var x = -62; x <= 62; x++) {
      var d = x * x / 3600 + y * y / 1200 + (K.hash((x >> 2) * 3.1 + (y >> 2) * 17) - 0.5) * 0.12; if (d > 1.1) continue;
      K.px(g, cx + x, cy + y, 1, 1, d > 1 ? '#5c8f3a' : d > 0.9 ? '#d8c48a' : d > 0.84 ? '#2d6fa8' : y < -22 + x % 7 ? '#3a86c2' : (x * 3 + y * 11) % 37 === 0 ? '#bfe6ff' : (y + (x >> 4)) % 6 === 0 ? '#5aa9dd' : '#4596cf');
    }
    [[-30, 6, 0], [-18, 14, 1], [26, -8, 0], [34, 8, 1]].forEach(function (p) { K.px(g, cx + p[0] - 5, cy + p[1] - 2, 11, 5, '#1f5c33'); K.px(g, cx + p[0] - 4, cy + p[1] - 2, 9, 4, '#4faa4a'); K.px(g, cx + p[0], cy + p[1] - 2, 2, 2, '#4596cf'); if (p[2]) { K.px(g, cx + p[0] - 3, cy + p[1] - 5, 5, 3, '#ffb3d1'); K.px(g, cx + p[0] - 2, cy + p[1] - 6, 3, 3, '#ffffff'); K.px(g, cx + p[0] - 1, cy + p[1] - 4, 1, 1, '#ffd257'); } });
  }
  /* a floor for each clearing, to suit the work done there */
  function pad(g, m, r) {
    var X = m.x * TILE, Y = m.y * TILE, W = m.w * TILE, H = m.h * TILE, i, j;
    if (m.red) { K.px(g, X, Y, W, H, '#c4b9a6'); for (j = 0; j < H; j += 6) for (i = 0; i < W; i += 12) { K.px(g, X + i + (j % 12 ? 6 : 0), Y + j, 11, 5, r() < 0.5 ? '#d9d0c0' : '#cdc2b0'); } K.px(g, X + W / 2 - 13, Y, 26, H, '#7a1626'); K.px(g, X + W / 2 - 12, Y, 24, H, '#c22c3c'); K.px(g, X + W / 2 - 10, Y, 1, H, '#ffd257'); K.px(g, X + W / 2 + 9, Y, 1, H, '#ffd257'); return; }
    if (m.z === 0) { for (j = 2; j < H - 1; j++) for (i = 2; i < W - 2; i++) { var e = Math.min(i, j, W - i, H - j); if (e < 5 && r() < 0.35) continue; var n = r(); K.px(g, X + i, Y + j, 1, 1, n > 0.93 ? '#d8b27f' : n < 0.07 ? '#a67a4e' : '#c59a68'); } for (i = 0; i < 10; i++) K.px(g, X + 6 + r() * (W - 14), Y + 28 + r() * (H - 34), 4, 1, '#ecd3a0'); }
    if (m.z === 1) { K.px(g, X + 2, Y + 2, W - 4, H - 4, '#6b4426'); for (j = 3; j < H - 4; j += 7) { K.px(g, X + 3, Y + j, W - 6, 6, ['#b98450', '#c08d58', '#b27c49'][(j / 7 | 0) % 3]); K.px(g, X + 3, Y + j, W - 6, 1, '#d6a76f'); var s = 10 + Math.floor(r() * (W - 26)); K.px(g, X + s, Y + j, 1, 6, '#6b4426'); K.px(g, X + s + 2, Y + j + 3, 1, 1, '#6b4426'); } }
    if (m.z === 2) { K.px(g, X + 2, Y + 2, W - 4, H - 4, '#6a7288'); for (j = 3; j < H - 6; j += 11) for (i = 3; i < W - 6; i += 11) { K.px(g, X + i, Y + j, 10, 10, ['#a9b1c4', '#9ca5ba', '#b5bccd'][Math.floor(r() * 3)]); K.px(g, X + i, Y + j, 10, 1, '#d0d6e2'); if (r() < 0.2) K.px(g, X + i + 3, Y + j + 5, 4, 1, '#7f879c'); } }
    if (m.z === 3) for (j = 2; j < H - 3; j += 6) for (i = 2; i < W - 3; i += 6) K.px(g, X + i, Y + j, 6, 6, (i + j) / 6 % 2 < 1 ? '#8f7ac4' : '#e4d8f2');
    if (m.z === 4) { K.px(g, X + 2, Y + 2, W - 4, H - 4, '#b8a888'); for (j = 3; j < H - 7; j += 8) for (i = 3 + (j / 8 | 0) % 2 * 7; i < W - 9; i += 14) { K.px(g, X + i, Y + j, 13, 7, r() < 0.5 ? '#f3ecdc' : '#e8dec8'); K.px(g, X + i, Y + j + 6, 13, 1, '#cbbfa6'); } }
  }

  /* the casino from outside: smaller than it is inside, as they always are */
  var FRONT = { x: DOOR[0] * TILE + 12, y: (DOOR[1] + 1) * TILE - 2 };
  function house(g) {
    g.save(); g.translate(EDGE + FRONT.x, EDGE + FRONT.y);
    var i, j, w = 62;
    g.globalAlpha = 0.25; K.px(g, -w - 2, 0, w * 2 + 8, 3, '#10240f'); g.globalAlpha = 1;
    /* roof, seen from above, then the front */
    K.px(g, -w - 1, -112, w * 2 + 2, 52, INK); K.px(g, -w, -111, w * 2, 50, '#5a1a34'); for (j = -109; j < -64; j += 5) for (i = -w + (j & 1 ? 0 : 5); i < w - 8; i += 10) { K.px(g, i, j, 9, 4, '#7a2444'); K.px(g, i, j, 9, 1, '#9a3558'); }
    K.px(g, -w, -111, w * 2, 2, '#c9566f'); [-44, 34].forEach(function (d) { K.px(g, d - 1, -98, 14, 13, INK); K.px(g, d, -97, 12, 4, '#c3ccdd'); K.px(g, d, -93, 12, 7, '#8d99b3'); K.px(g, d + 2, -91, 8, 1, '#4a5267'); K.px(g, d + 2, -89, 8, 1, '#4a5267'); });
    K.px(g, -w - 3, -62, w * 2 + 6, 62, INK); K.px(g, -w - 2, -61, w * 2 + 4, 61, '#a11f33'); for (j = -56; j < 0; j += 6) { K.px(g, -w - 2, j, w * 2 + 4, 1, '#84182a'); for (i = -w + (j / 6 & 1) * 6; i < w; i += 12) K.px(g, i, j, 1, 6, '#84182a'); }
    K.px(g, -w - 2, -61, w * 2 + 4, 3, '#ffd257'); K.px(g, -w - 2, -58, w * 2 + 4, 1, '#c47a17'); [-w - 2, -18, 13, w - 3].forEach(function (d) { K.px(g, d - 1, -57, 7, 57, INK); K.px(g, d, -57, 5, 57, '#f3dfa8'); K.px(g, d, -57, 1, 57, '#ffffff'); K.px(g, d + 4, -57, 1, 57, '#c9a25a'); K.px(g, d - 1, -4, 7, 4, '#c47a17'); });
    /* whose casino it is */
    K.px(g, -48, -57, 96, 21, INK); K.px(g, -47, -56, 94, 19, '#ffd257'); K.px(g, -46, -55, 92, 17, '#2a1020'); say(g, 'ADAPTED FROM', 1, -54, '#fff3c2', 0, 1); say(g, 'CLAUDE CASINO', 1, -46, '#ffd257', 0, 1);
    /* two lit windows */
    [-49, 25].forEach(function (d, n) { K.px(g, d - 1, -35, 26, 25, INK); K.px(g, d, -34, 24, 23, '#ffcf6b'); K.px(g, d, -34, 24, 6, '#ffe9ae'); K.px(g, d + 11, -34, 2, 23, '#c47a17'); K.px(g, d, -23, 24, 1, '#c47a17'); if (!n) { K.px(g, d + 3, -20, 5, 9, '#7a2444'); K.px(g, d + 4, -25, 3, 5, '#7a2444'); K.px(g, d + 15, -18, 5, 7, '#5a1a34'); K.px(g, d + 16, -22, 3, 4, '#5a1a34'); } else { K.px(g, d + 4, -19, 5, 8, '#5a1a34'); K.px(g, d + 5, -23, 3, 4, '#5a1a34'); K.px(g, d + 14, -17, 8, 6, '#1f7a4a'); } K.px(g, d - 2, -10, 28, 3, INK); K.px(g, d - 1, -10, 26, 2, '#f3dfa8'); });
    /* the way in */
    K.px(g, -13, -33, 26, 33, INK); K.px(g, -12, -32, 24, 32, '#3b0f1e'); for (i = 0; i < 6; i++) { g.globalAlpha = 0.16; K.px(g, -12 + i * 2, -32 + i * 3, 24 - i * 4, 32 - i * 3, '#ffd257'); } g.globalAlpha = 1; K.px(g, -12, -32, 4, 32, '#d8453b'); K.px(g, 8, -32, 4, 32, '#d8453b'); K.px(g, -9, -18, 1, 4, '#ffd257'); K.px(g, 8, -18, 1, 4, '#ffd257');
    for (i = -16; i < 16; i++) K.px(g, i, -38, 1, 6 + ((i + 16) % 8 < 4 ? 1 : 0), (i + 16) / 4 & 1 ? '#ffffff' : '#d8453b'); K.px(g, -17, -39, 34, 1, INK);
    [-22, 20].forEach(function (d) { K.px(g, d - 4, -9, 10, 9, INK); K.px(g, d - 3, -8, 8, 7, '#c98a35'); for (i = 0; i < 9; i++) K.px(g, d - 4 + r9(i) * 9, -17 + r9(i + 5) * 8, 3, 3, i % 2 ? '#3f9a3f' : '#6fc256'); });
    g.restore();
    function r9(n) { return K.hash(n + 0.5); }
  }
  /* and from inside */
  function lounge() {
    var l = K.layer(15 * TILE, 9 * TILE + 30), g = l.g, x, y, i, r = K.dice(4); g.translate(0, 30);
    K.px(g, 0, -30, l.w, l.h, '#1a0a18');
    for (y = 1; y < 8; y++) for (x = 1; x < 14; x++) {
      var X = x * 24, Y = y * 24; K.px(g, X, Y, 24, 24, '#7c1a30'); for (i = 0; i < 24; i++) { var d = Math.abs(i - 12); K.px(g, X + i, Y + d, 1, 1, '#a8324a'); K.px(g, X + i, Y + 24 - d - 1, 1, 1, '#a8324a'); } K.px(g, X + 10, Y + 10, 4, 4, '#ffd257'); K.px(g, X + 11, Y + 11, 2, 2, '#7c1a30'); K.px(g, X, Y, 1, 1, '#ffd257'); if (r() < 0.3) K.px(g, X + r() * 22, Y + r() * 22, 1, 1, '#5e1224');
    }
    /* back wall: panels below, paper above, lamps between */
    K.px(g, 0, -30, l.w, 54, INK); K.px(g, 24, -26, 13 * 24, 49, '#4a1840'); for (x = 24; x < 14 * 24; x += 8) { K.px(g, x, -26, 1, 30, '#5e2250'); K.px(g, x + 4, -20 + x % 24, 1, 1, '#c98a35'); }
    K.px(g, 24, -26, 13 * 24, 2, '#ffd257'); K.px(g, 24, 4, 13 * 24, 19, '#5a2e1c'); K.px(g, 24, 4, 13 * 24, 2, '#c98a35'); for (x = 26; x < 14 * 24 - 8; x += 18) { K.px(g, x, 8, 15, 12, '#74402a'); K.px(g, x, 8, 15, 1, '#96583a'); K.px(g, x, 19, 15, 1, '#3c1c10'); } K.px(g, 24, 23, 13 * 24, 1, INK);
    [132, 216, 324].forEach(function (d) { g.globalAlpha = 0.14; for (i = 0; i < 3; i++) K.px(g, d - 9 + i * 3 - 4, -20 + i * 2, 26 - i * 6, 26 - i * 5, '#ffe08a'); g.globalAlpha = 1; K.px(g, d - 3, -10, 7, 8, INK); K.px(g, d - 2, -9, 5, 5, '#fff3a8'); K.px(g, d - 1, -4, 3, 4, '#c98a35'); });
    /* the other three walls, from above */
    K.px(g, 0, 0, 24, 9 * 24, '#2c1024'); K.px(g, 22, 24, 2, 7 * 24, '#c98a35'); K.px(g, 14 * 24, 0, 24, 9 * 24, '#2c1024'); K.px(g, 14 * 24, 24, 2, 7 * 24, '#c98a35'); K.px(g, 0, 8 * 24, l.w, 24, '#2c1024'); K.px(g, 22, 8 * 24, 13 * 24 + 4, 2, '#c98a35');
    g.globalAlpha = 0.25; K.px(g, 24, 24, 13 * 24, 4, INK); K.px(g, 24, 24, 3, 7 * 24, INK); g.globalAlpha = 1;
    K.px(g, 7 * 24, 8 * 24, 24, 24, '#7a1626'); K.px(g, 7 * 24 + 2, 8 * 24, 20, 24, '#c22c3c'); K.px(g, 7 * 24 + 4, 8 * 24, 1, 24, '#ffd257'); K.px(g, 7 * 24 + 19, 8 * 24, 1, 24, '#ffd257'); K.px(g, 7 * 24 - 2, 7 * 24 + 6, 28, 16, '#c98a35'); K.px(g, 7 * 24 - 1, 7 * 24 + 7, 26, 14, '#2c1024'); say(g, 'EXIT', 7 * 24 + 13, 7 * 24 + 10, '#ffd257', 0, 1);
    [[1, 1], [13, 1], [1, 7], [13, 7]].forEach(function (p) { var X = p[0] * 24 + 12, Y = p[1] * 24 + 20; K.px(g, X - 6, Y - 10, 12, 11, INK); K.px(g, X - 5, Y - 9, 10, 9, '#c98a35'); K.px(g, X - 5, Y - 9, 10, 1, '#ffe08a'); for (i = 0; i < 16; i++) { var a = i / 16 * 6.3; for (var k = 2; k < 11; k += 2) K.px(g, X + Math.cos(a) * k - 1, Y - 16 + Math.sin(a) * k * 0.8, 3, 2, k > 6 ? '#63b356' : i % 2 ? '#2f7d3c' : '#418f48'); } });
    return l;
  }

  var SUITS = [['.#.#.', '#####', '#####', '.###.', '..#..'], ['..#..', '.###.', '#####', '.###.', '..#..'], ['..#..', '.###.', '#####', '#.#.#', '..#..'], ['..#..', '.###.', '#####', '..#..', '.###.']];
  function suit(q, x, y, s, z) { SUITS[s].forEach(function (r, j) { for (var i = 0; i < 5; i++) if (r.charAt(i) === '#') K.px(q, x + i * z, y + j * z, z, z, s < 2 ? '#d02c3a' : INK); }); }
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
    plan: function (g, x, y, t) { box(g, x - 17, y - 32, 34, 23, '#f7fbff', '#ffffff', '#c9d3e4'); K.px(g, x - 17, y - 32, 34, 4, '#3f73c4'); [[0, 9, '#ff7a2c'], [5, 12, '#4a9147'], [13, 10, '#c94c47'], [20, 10, '#6a5a90']].forEach(function (b, i) { K.px(g, x - 15 + b[0], y - 26 + i * 4, b[1], 2, b[2]); }); K.px(g, x - 15 + Math.floor(t * 3) % 30, y - 28, 1, 18, '#ff4d45'); [-14, 12].forEach(function (d) { K.px(g, x + d, y - 8, 2, 8, '#6d7689'); }); },
    house: function (g, x, y) { box(g, x - 13, y - 17, 26, 17, '#ece4d6', '#ffffff', '#c5b69c'); for (var i = 0; i < 11; i++) { K.px(g, x - 17 + i * 1.5, y - 18 - i, 34 - i * 3, 1, i === 0 || i === 10 ? INK : i % 3 ? '#b8514a' : '#d8695e'); } box(g, x - 3, y - 11, 7, 11, '#3f73c4', '#6fa4ea'); K.px(g, x + 2, y - 6, 1, 1, '#ffe08a'); box(g, x - 11, y - 13, 5, 5, '#9ed4f5'); box(g, x + 7, y - 13, 5, 5, '#9ed4f5'); },
    spot: function (g, x, y, t) { box(g, x - 17, y - 13, 34, 7, '#7a4a30', '#a5704c', '#5a3322'); [-15, 13].forEach(function (d) { K.px(g, x + d, y - 5, 3, 5, '#5a3322'); }); box(g, x - 12, y - 17, 10, 5, '#ffffff', 0, '#cfd8e6'); K.px(g, x - 10, y - 15, 6, 1, '#8d99b3'); K.px(g, x + 9, y - 27, 1, 13, INK); K.px(g, x + 3, y - 30, 12, 4, INK); K.px(g, x + 4, y - 29, 10, 2, '#4a9147'); g.globalAlpha = 0.28; for (var i = 0; i < 9; i++) K.px(g, x + 9 - i, y - 26 + i, i * 2 + 1, 1, '#fff3a8'); g.globalAlpha = 1; var m = Math.round(Math.sin(t * 1.4) * 4); K.px(g, x - 9 + m, y - 26, 7, 7, INK); K.px(g, x - 8 + m, y - 25, 5, 5, '#cfe8ff'); K.px(g, x - 3 + m, y - 20, 3, 3, '#8f541c'); },
    clinic: function (g, x, y, t) { box(g, x - 16, y - 13, 32, 13, '#3f73c4', '#6fa4ea', '#2c569c'); say(g, 'TAX', x + 1, y - 10, '#ffffff', 0, 1); for (var i = 0; i < 5; i++) { K.px(g, x + 5, y - 16 - i * 2, 9, 3, INK); K.px(g, x + 6, y - 15 - i * 2, 7, 1, i % 2 ? '#ffd83c' : '#fff0a8'); } box(g, x - 13, y - 22, 12, 8, '#ffffff', 0, '#cfd8e6'); K.px(g, x - 11, y - 20, 8, 1, '#8d99b3'); K.px(g, x - 11, y - 18, 5, 1, '#8d99b3'); if (t % 1.6 < 0.2) K.px(g, x + 8, y - 25, 1, 1, '#ffffff'); },
    'case': function (g, x, y, t) { box(g, x - 14, y - 10, 28, 10, '#6d6577', '#a79db2', '#4a4452'); box(g, x - 11, y - 26, 22, 14, '#7a4a30', '#b07850', '#5a3322'); K.px(g, x - 4, y - 30, 8, 3, INK); K.px(g, x - 3, y - 29, 6, 2, '#5a3322'); K.px(g, x - 11, y - 20, 22, 1, '#5a3322'); K.px(g, x - 2, y - 21, 4, 3, '#ffd257'); if (t % 2 < 0.25) { K.px(g, x + 6, y - 25, 1, 5, '#ffffff'); K.px(g, x + 4, y - 23, 5, 1, '#ffffff'); } },
    arcade: function (g, x, y, t) { [-10, 10].forEach(function (d, i) { var c = i ? '#3f73c4' : '#6a3fa0'; box(g, x + d - 8, y - 38, 16, 38, c, K.mix(c, '#ffffff', 0.4), K.mix(c, '#000000', 0.35)); box(g, x + d - 6, y - 30, 12, 10, '#101a2c'); var f = Math.floor(t * 6 + i * 4) % 10; K.px(g, x + d - 5 + f, y - 25 - Math.round(Math.abs(Math.sin(f)) * 3), 2, 2, i ? '#ffd257' : '#4dffa6'); K.px(g, x + d - 5, y - 22, 10, 1, '#ff5aa8'); K.px(g, x + d - 6, y - 36, 12, 3, i ? '#ffd257' : '#4dffa6'); K.px(g, x + d - 7, y - 17, 14, 3, '#2f3550'); K.px(g, x + d - 3, y - 19, 1, 3, '#d5deee'); K.px(g, x + d + 2, y - 17, 2, 1, '#ff4d45'); }); },
    flip: function (g, x, y, t) { box(g, x - 19, y - 32, 38, 22, '#1b1e2c', '#3d4358', '#0c0e16'); for (var i = 0; i < 10; i++) { var a = i % 5, b = i / 5 | 0; K.px(g, x - 17 + a * 7, y - 30 + b * 10, 6, 8, '#2c3148'); var f = Math.floor(t * 2 + i * 1.7) % 7; if (f) say(g, 'LUCIANTEAM'.charAt(i), x - 16 + a * 7, y - 30 + b * 10, '#fff3c2'); K.px(g, x - 17 + a * 7, y - 26 + b * 10, 6, 1, '#1b1e2c'); } [-14, 12].forEach(function (d) { K.px(g, x + d, y - 9, 2, 9, '#6d7689'); }); },
    birds: function (g, x, y, t, s) { box(g, x - 3, y - 22, 6, 22, '#8f541c', '#c98a35', '#5a3014'); K.px(g, x - 14, y - 28, 28, 7, INK); K.px(g, x - 13, y - 27, 26, 5, '#a8683a'); for (var i = 0; i < 12; i++) K.px(g, x - 13 + i * 2.2, y - 27 + i % 3, 3, 1, i % 2 ? '#d79a58' : '#7a4627'); if (s) return; [-8, 0, 8].forEach(function (d, i) { var b = Math.sin(t * 3 + i * 2) > 0.4 ? 1 : 0; K.px(g, x + d - 3, y - 34 - b, 7, 6, INK); K.px(g, x + d - 2, y - 33 - b, 5, 4, ['#8d99b3', '#aeb8c9', '#7f8aa6'][i]); K.px(g, x + d - 1, y - 32 - b, 1, 1, INK); K.px(g, x + d - 4, y - 31 - b, 2, 1, '#ff9d3c'); }); },
    frame: function (g, x, y, t) { box(g, x - 17, y - 34, 34, 24, '#c98a35', '#ffe08a', '#8f541c'); K.px(g, x - 14, y - 31, 28, 18, '#fffaf0'); K.px(g, x - 9, y - 28, 18, 2, '#2f6b3c'); K.px(g, x - 11, y - 24, 22, 1, '#8d99b3'); K.px(g, x - 8, y - 22, 16, 1, '#8d99b3'); K.px(g, x + 5, y - 20, 5, 5, '#e0a01c'); K.px(g, x + 6, y - 15, 1, 2, '#c94c47'); K.px(g, x + 8, y - 15, 1, 2, '#c94c47'); if (t % 2.4 < 0.3) K.px(g, x - 14 + (t % 2.4) * 80, y - 31, 3, 18, 'rgba(255,255,255,.7)'); [-12, 10].forEach(function (d) { K.px(g, x + d, y - 9, 2, 9, '#6d6577'); }); },
    stairs: function (g, x, y, t) { for (var i = 0; i < 5; i++) { box(g, x - 16 + i * 6, y - 5 - i * 5, 32 - i * 6, 5, i > 2 ? '#c98a35' : '#c3bccb', i > 2 ? '#ffe08a' : '#ffffff', i > 2 ? '#8f541c' : '#8a8094'); } K.px(g, x + 13, y - 42, 1, 16, INK); var w = Math.sin(t * 5) > 0 ? 1 : 0; K.px(g, x + 3, y - 42 + w, 10, 6, INK); K.px(g, x + 4, y - 41 + w, 9, 4, '#2f8f5a'); },
    pour: function (g, x, y, t) {
      var a = t * 1.6, i; box(g, x - 18, y - 7, 20, 7, '#d79a58', '#f0bd80', '#a8683a'); K.px(g, x - 16, y - 6, 16, 4, '#b9b5ac'); K.px(g, x - 16, y - 6, 16, 1, '#dad7cf'); [-15, -8, -1].forEach(function (d) { K.px(g, x + d, y - 12, 1, 7, '#8f4a2c'); });
      K.px(g, x + 2, y - 4, 16, 4, INK); K.px(g, x + 3, y - 4, 3, 3, '#6d7689'); K.px(g, x + 14, y - 4, 3, 3, '#6d7689'); K.px(g, x + 9, y - 10, 3, 7, '#4a5267');
      for (i = -11; i <= 11; i++) { var h = Math.round(Math.sqrt(121 - i * i)); K.px(g, x + 9 + i * 0.85, y - 20 - h * 0.9, 1, h * 1.8, Math.abs(i) > 9 ? INK : ((i + a * 6) % 9 + 9) % 9 < 3 ? '#ffffff' : i < -2 ? '#ff9d4d' : '#e0691c'); } K.px(g, x - 3, y - 22, 6, 6, INK); K.px(g, x - 2, y - 21, 4, 4, '#8d8a82');
      if (t % 1.4 < 0.9) K.px(g, x - 5, y - 16 + t % 1.4 * 8, 3, 3, '#b9b5ac');
    },
    bid: function (g, x, y, t) { box(g, x - 18, y - 13, 36, 6, '#a8683a', '#d79a58', '#7a4627'); [-16, 13].forEach(function (d) { K.px(g, x + d, y - 6, 3, 6, '#7a4627'); }); box(g, x - 15, y - 20, 17, 7, '#3f7fd6', '#7fb2f5', '#2c569c'); K.px(g, x - 13, y - 18, 6, 1, '#ffffff'); K.px(g, x - 13, y - 16, 10, 1, '#cfe3ff'); box(g, x + 4, y - 28, 12, 15, '#2f3550', '#5b6a96', '#1b2036'); K.px(g, x + 6, y - 26, 8, 4, '#b6ecc4'); K.px(g, x + 7 + Math.floor(t * 2) % 5, y - 25, 2, 2, '#2f6b3c'); for (var i = 0; i < 9; i++) K.px(g, x + 6 + i % 3 * 3, y - 20 + (i / 3 | 0) * 2, 2, 1, i === Math.floor(t * 3) % 9 ? '#ffd257' : '#8d99b3'); },
    desk: function (g, x, y, t) {
      var i, k; box(g, x - 20, y - 13, 40, 6, '#5b4a86', '#8f7ac4', '#3a2d5e'); [-18, 15].forEach(function (d) { K.px(g, x + d, y - 7, 3, 7, '#3a2d5e'); });
      [-18, 1].forEach(function (d, n) { box(g, x + d, y - 31, 17, 14, '#1b1e2c', '#4a5267', '#0c0e16'); K.px(g, x + d + 2, y - 29, 13, 10, '#0f1a2c'); K.px(g, x + d + 7, y - 17, 3, 4, '#4a5267'); for (i = 0; i < 6; i++) { k = 2 + Math.round((Math.sin(t * 1.4 + i * 0.9 + n * 2) + 1) * 3); K.px(g, x + d + 2 + i * 2, y - 19 - k, 1, k, n ? '#ffd257' : i % 3 ? '#4dffa6' : '#ff8a80'); } });
      K.px(g, x - 6, y - 15, 12, 2, '#cfe3ff');
      /* an office chair, pulled up to it with its back to us */
      K.px(g, x - 7, y + 3, 15, 2, 'rgba(20,16,40,.3)'); K.px(g, x - 1, y - 3, 3, 6, INK); K.px(g, x, y - 3, 1, 6, '#8d99b3'); K.px(g, x - 7, y + 1, 15, 2, INK); K.px(g, x - 6, y + 1, 13, 1, '#6d7689'); [-7, -1, 5].forEach(function (d) { K.px(g, x + d, y + 2, 3, 3, INK); K.px(g, x + d + 1, y + 3, 1, 1, '#8d99b3'); });
      K.px(g, x - 9, y - 9, 3, 6, INK); K.px(g, x + 7, y - 9, 3, 6, INK); K.px(g, x - 9, y - 9, 2, 1, '#6d7689'); K.px(g, x + 8, y - 9, 2, 1, '#6d7689'); K.px(g, x - 8, y - 5, 17, 4, INK); K.px(g, x - 7, y - 4, 15, 2, '#8f2f3c');
      K.px(g, x - 6, y - 19, 13, 14, INK); K.px(g, x - 7, y - 17, 15, 11, INK); K.px(g, x - 5, y - 18, 11, 12, '#c94c47'); K.px(g, x - 6, y - 16, 13, 9, '#c94c47'); K.px(g, x - 5, y - 18, 11, 1, '#f08a7c'); K.px(g, x - 6, y - 16, 1, 9, '#e0685e'); K.px(g, x + 6, y - 16, 1, 9, '#9c3038'); K.px(g, x - 5, y - 7, 11, 1, '#9c3038'); K.px(g, x - 3, y - 13, 7, 1, '#9c3038'); K.px(g, x - 3, y - 10, 7, 1, '#9c3038');
    },
    shop: function (g, x, y, t) {
      box(g, x - 20, y - 36, 40, 21, '#c98a4c', '#e0b987', '#8f541c'); for (var i = 0; i < 24; i++) K.px(g, x - 17 + i % 8 * 5, y - 33 + (i / 8 | 0) * 6, 1, 1, '#8f541c');
      K.px(g, x - 15, y - 33, 6, 3, '#6d7689'); K.px(g, x - 13, y - 30, 2, 10, '#7a4627'); K.px(g, x - 4, y - 33, 2, 13, '#8d99b3'); K.px(g, x - 6, y - 34, 6, 4, '#8d99b3'); K.px(g, x - 4, y - 34, 2, 2, '#c98a4c'); K.px(g, x + 5, y - 32, 11, 5, '#aab4c8'); for (i = 0; i < 5; i++) K.px(g, x + 5 + i * 2, y - 27, 1, 1, '#6d7689'); K.px(g, x + 15, y - 33, 4, 7, '#c94c47');
      box(g, x - 21, y - 13, 42, 6, '#a8683a', '#d79a58', '#7a4627'); [-19, 16].forEach(function (d) { K.px(g, x + d, y - 7, 3, 7, '#7a4627'); }); box(g, x - 7, y - 21, 14, 8, '#1b1e2c', '#4a5267', '#0c0e16'); K.px(g, x - 5, y - 19, 10, 5, t % 1.6 < 0.8 ? '#4dffa6' : '#2f9e6a');
    },
    about: function (g, x, y, t) {
      [-10, 8].forEach(function (d) { K.px(g, x + d - 1, y - 9, 4, 10, INK); K.px(g, x + d, y - 9, 2, 9, '#a8683a'); }); box(g, x - 13, y - 33, 27, 25, '#ffd257', '#fff3a8', '#c47a17'); K.px(g, x - 11, y - 31, 23, 21, '#2a1020');
      K.px(g, x - 8, y - 28, 8, 11, '#fffdf6'); suit(g, x - 6, y - 25, 3, 1); K.px(g, x + 1, y - 26, 8, 11, '#fffdf6'); suit(g, x + 3, y - 23, 0, 1); K.px(g, x - 8, y - 13, 17, 1, t % 1 < 0.5 ? '#ffd257' : '#ffffff');
    },
    count: function (g, x, y, t) { K.px(g, x - 19, y - 4, 38, 4, INK); K.px(g, x - 18, y - 3, 36, 1, '#c98a35'); [[-17, 0], [-5, 0], [7, 0], [-11, 1], [1, 1], [-5, 2]].forEach(function (b, i) { crate(g, x + b[0], y - 14 - b[1] * 10, 11, 9, i); }); var s = Math.round(Math.sin(t * 2) * 5); K.px(g, x - 14, y - 12 + s, 28, 1, '#ff4d45'); },
    exit: function (g, x, y, t) {
      /* a garden arch with the city behind it */
      var i, j; for (i = -24; i <= 24; i++) { j = Math.min(50, 32 + Math.round(Math.sqrt(Math.max(0, 1 - i * i / 576)) * 19)); K.px(g, x + i, y - j, 1, j, INK); } K.px(g, x - 16, y - 40, 32, 40, '#ffb877'); ['#5a3d94', '#8c4f9c', '#c4688f', '#ee8d7c', '#ffb877', '#ffd79a'].forEach(function (c, n) { K.px(g, x - 16, y - 40 + n * 6, 32, 6, c); }); [[-15, 13], [-10, 20], [-6, 15], [-1, 26], [5, 17], [10, 22]].forEach(function (b) { K.px(g, x + b[0], y - b[1] - 3, 5, b[1] + 3, '#3a2a63'); for (j = 0; j < b[1] - 4; j += 3) K.px(g, x + b[0] + 1 + j % 2 * 2, y - b[1] + j, 1, 1, '#ffe08a'); }); K.px(g, x - 16, y - 4, 32, 4, '#e8dec8'); K.px(g, x - 7, y - 8, 14, 4, '#d8cdb6');
      for (i = 0; i < 46; i++) { var a = i / 45 * Math.PI, X = x + Math.cos(a) * 19, Y = y - 32 - Math.sin(a) * 15; K.px(g, X - 3, Y - 3, 7, 7, i % 3 ? '#3f9a3f' : '#2c7a36'); } for (j = 0; j < 32; j += 3) [-19, 19].forEach(function (d) { K.px(g, x + d - 4, y - 32 + j, 8, 4, j % 2 ? '#2c7a36' : '#3f9a3f'); K.px(g, x + d - 3 + j % 5, y - 32 + j, 2, 2, '#8ed45e'); });
      for (i = 0; i < 15; i++) { var b = i / 14 * Math.PI; K.px(g, x + Math.cos(b) * 19 - 1, y - 33 - Math.sin(b) * 15, 3, 3, Math.floor(t * 4 + i) % 3 ? '#ffd257' : '#ffffff'); }
      box(g, x - 17, y - 58, 34, 11, '#2a2140', '#fccb4d', '#9a5a12'); say(g, 'FINISH', x + 1, y - 56, GOLD, 0, 1);
    },
    guard: function (g, x, y, t) { y -= 7; person(g, GUARD, 'front', x, y, 0, 20); K.px(g, x + 3, y - 15 - (Math.sin(performance.now() / 420 + 34) > 0 ? 1 : 0), 2, 2, '#ffd257'); if (t % 3 < 0.2) K.px(g, x + 4, y - 16, 1, 1, '#ffffff'); },
    cage: function (g, x, y, t) {
      box(g, x - 34, y - 52, 68, 12, '#2a1020', '#ffd257', '#c47a17'); say(g, 'CASHIER', x + 1, y - 50, Math.floor(t * 2) % 6 ? GOLD : '#ffffff', 0, 1);
      box(g, x - 34, y - 14, 68, 14, '#74402a', '#c98a35', '#3c1c10'); for (var i = 0; i < 4; i++) { K.px(g, x - 31 + i * 16, y - 11, 13, 8, '#5a2e1c'); K.px(g, x - 31 + i * 16, y - 11, 13, 1, '#96583a'); } K.px(g, x - 34, y - 16, 68, 2, '#ffe08a');
      [-34, -17, 15, 32].forEach(function (d) { K.px(g, x + d, y - 40, 2, 24, '#ffd257'); K.px(g, x + d + 1, y - 40, 1, 24, '#c47a17'); }); [-29, -25, -21, 20, 24, 28].forEach(function (d) { K.px(g, x + d, y - 40, 1, 24, '#c98a35'); }); stackOf(g, x - 13, y - 17, 4, '#d8453b'); stackOf(g, x + 9, y - 17, 6, '#3f73c4');
    },
    slot: function (g, x, y, t) { [-24, 0, 24].forEach(function (d, n) { var q = Math.floor(t * 4 + n * 3); box(g, x + d - 9, y - 38, 18, 38, ['#d8453b', '#7a3fa8', '#d98a1c'][n], '#ffd9c2', '#6d1c2e'); box(g, x + d - 8, y - 44, 16, 6, '#fccb4d', '#fff0ae'); say(g, '777', x + d + 1, y - 44, '#9c2a2e', 0, 1); box(g, x + d - 7, y - 32, 14, 9, '#fff6ea'); [-5, 0, 4].forEach(function (e, i) { K.px(g, x + d + e - 1, y - 30, 3, 5, ['#ffc93c', '#3f73c4', '#c94c47', '#4a9147'][(n ? q + i : i * 2) % 4]); }); K.px(g, x + d - 6, y - 18, 12, 4, '#5a1a34'); K.px(g, x + d - 4, y - 17, 3, 1, '#ffd257'); K.px(g, x + d - 5, y - 10, 10, 5, INK); K.px(g, x + d + 10, y - 27, 2, 9, '#aeb8c9'); K.px(g, x + d + 9, y - 30, 4, 4, '#ff4d45'); for (var i = 0; i < 4; i++) K.px(g, x + d - 7 + i * 4, y - 35, 2, 1, (q + i) % 3 ? '#8f2a2e' : '#fff3a8'); }); },
    cards: function (g, x, y) { felt(g, x, y, 34, 17, '#1f7a4a', '#2f9a60'); K.px(g, x - 17, y - 20, 34, 1, '#e9d28c'); [[-22, -14], [-17, -13], [-3, -11], [2, -11], [14, -13], [19, -14], [-4, -22], [1, -22]].forEach(function (c, i) { K.px(g, x + c[0], y + c[1], 5, 6, INK); K.px(g, x + c[0], y + c[1], 4, 5, i === 7 ? '#c22c3c' : '#ffffff'); if (i !== 7) K.px(g, x + c[0] + 1, y + c[1] + 1, 1, 1, i % 2 ? '#c22c3c' : INK); }); stackOf(g, x - 11, y - 10, 3, '#d8453b'); stackOf(g, x + 10, y - 9, 2, '#3f73c4'); },
    wheel: function (g, x, y, t) { felt(g, x, y, 35, 15, '#1f7a4a', '#2f9a60'); for (var i = 0; i < 12; i++) { K.px(g, x + i % 6 * 5, y - 20 + (i / 6 | 0) * 6, 4, 5, (i + (i / 6 | 0)) % 2 ? '#c22c3c' : '#231a26'); } var a = t * 1.8; for (var k = -9; k <= 9; k++) { var h = Math.round(Math.sqrt(84 - k * k) * 0.72); K.px(g, x - 20 + k * 1.3, y - 17 - h, 2, h * 2, '#8a5a38'); } for (i = 0; i < 40; i++) { var b = i / 40 * 6.3; K.px(g, x - 19 + Math.cos(b) * 9, y - 17 + Math.sin(b) * 5, 2, 2, (i / 2 + Math.floor(a * 3)) % 4 < 2 ? '#c22c3c' : '#231a26'); } K.px(g, x - 20, y - 19, 3, 3, '#ffd257'); K.px(g, x - 19 - Math.cos(a * 1.7) * 11, y - 17 + Math.sin(a * 1.7) * 6, 2, 2, '#ffffff'); stackOf(g, x + 6, y - 7, 2, '#ffd257'); stackOf(g, x + 22, y - 9, 3, '#3f73c4'); },
    poker: function (g, x, y) { felt(g, x, y, 36, 18, '#24508f', '#3568b0'); for (var i = 0; i < 5; i++) { K.px(g, x - 14 + i * 6, y - 18, 5, 7, INK); K.px(g, x - 14 + i * 6, y - 18, 4, 6, '#ffffff'); K.px(g, x - 13 + i * 6, y - 17, 2, 2, i % 2 ? '#c22c3c' : INK); } [[-26, -20], [22, -20], [27, -14], [-2, -9]].forEach(function (c) { K.px(g, x + c[0], y + c[1], 7, 5, INK); K.px(g, x + c[0], y + c[1], 3, 4, '#c22c3c'); K.px(g, x + c[0] + 3, y + c[1], 3, 4, '#a01f30'); }); stackOf(g, x - 20, y - 10, 4, '#d8453b'); stackOf(g, x + 14, y - 10, 5, '#4a9147'); stackOf(g, x + 19, y - 9, 2, '#ffd257'); }
  };
  function stackOf(g, x, y, n, ink) { for (var i = 0; i < n; i++) { K.px(g, x - 3, y - 2 - i * 2, 7, 3, INK); K.px(g, x - 2, y - 2 - i * 2, 5, 1, K.mix(ink, '#ffffff', 0.35)); K.px(g, x - 2, y - 1 - i * 2, 5, 1, ink); K.px(g, x, y - 1 - i * 2, 1, 1, '#ffffff'); } }
  /* a round-ended table with a padded rail */
  function felt(g, x, y, w, h, ink, hi) { [[0, INK, 5], [1, '#5a2e1c', 5], [0, INK, 0], [1, '#a8683a', 0], [4, ink, 0]].forEach(function (p) { var W = w + 1 - p[0], H = h + 1 - p[0]; for (var j = -H; j <= H; j++) { var k = Math.round(W * Math.sqrt(1 - Math.pow(Math.abs(j) / (H + 0.5), 3))); K.px(g, x - k, y - 15 + j + p[2], k * 2, 1, p[1]); } }); K.px(g, x - w * 0.55, y - 13 - h + 2, w * 1.1, 1, hi); }
  function crate(g, x, y, w, h, n) { K.px(g, x - 1, y - 1, w + 2, h + 2, INK); K.px(g, x, y, w, h, n % 2 ? '#c99556' : '#d6a566'); K.px(g, x, y, w, 1, '#ecc58c'); K.px(g, x + w - 1, y, 1, h, '#a07040'); K.px(g, x + (w >> 1) - 1, y, 2, h, '#e9d6b0'); }

  var CSS = '.g8.playing>a{display:none}.gm{position:absolute;inset:0;overflow:hidden;color:#fff;touch-action:none;-webkit-user-select:none;user-select:none;background:#1b1430;font-size:0;line-height:0}' +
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
    '.gm-sel{position:absolute;z-index:4;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:calc(var(--u)*8) calc(var(--u)*6)}.gm-spots{flex:1 1 0;min-height:calc(var(--u)*100);max-height:calc(var(--u)*190);width:100%;max-width:calc(var(--u)*250);display:flex}.gm-spots button{flex:1 1 0}.gm-spots button[aria-checked=true]{flex-grow:1.3}.gm .gm-spots button:focus-visible{outline:none}.gm-info{display:flex;flex-direction:column;align-items:center;gap:calc(var(--u)*5);margin:calc(var(--u)*8) 0;min-height:calc(var(--u)*43)}' +
    '.gm-cards{display:grid;gap:calc(var(--u)*3)}.gm-line{display:flex;justify-content:center;padding:calc(var(--u)*3) calc(var(--u)*4);background:#fffaf0;box-shadow:0 0 0 var(--u) #231a26;margin:var(--u)}.gm-line:hover{background:#fff3c2}.gm-line.ok{background:#b6ecc4}.gm-line.no{background:#f7b3a8}' +
    '.gm .sr{font-size:13px;line-height:1}.gm-bar{position:relative;background:#120c2c;box-shadow:0 0 0 var(--u) #231a26}' +
    '.gm-cards.two{grid-template-columns:1fr 1fr}.gm-cards.three{grid-template-columns:repeat(3,auto)}.gm-cards.four{grid-template-columns:repeat(4,auto)}.gm-line{align-items:center}.gm-line.on{background:#fccb4d}.gm-line.slip{padding:var(--u);background:#d9d2e4}.gm-line.slip.ok{background:#4dc98a}.gm-line.slip.no{background:#ff8a80}.gm-line:disabled{cursor:default}.gm-list{display:flex;flex-direction:column;gap:calc(var(--u)*2)}.gm-list.pair{display:grid;grid-template-columns:1fr 1fr;gap:calc(var(--u)*5) calc(var(--u)*6)}.gm-award{display:flex;gap:calc(var(--u)*6)}.gm-award .gm-t{justify-content:flex-start;margin:0 0 calc(var(--u)*1)}.gm-b.slim{padding:calc(var(--u)*13) calc(var(--u)*6) calc(var(--u)*6);gap:calc(var(--u)*4)}.gm-p.low{padding-bottom:calc(var(--u)*4)}.gm-p.low .gm-r{gap:calc(var(--u)*3)}.gm.touch .gm-line:not(.slip){min-height:calc(var(--u)*20);box-sizing:border-box}.gm-cards.four .gm-line{min-width:calc(var(--u)*26);box-sizing:border-box}.gm-hand{display:flex;gap:calc(var(--u)*1)}.gm-hand:empty{display:none}.gm-hand button{transition:transform .12s steps(3)}.gm-hand .up{transform:translateY(calc(var(--u)*-3));background:#4dc98a}@media(prefers-reduced-motion:reduce){.gm-hand button{transition:none}}';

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
  function Game(el, home) {
    var self = this, wrap = make('div', 'gm hush'), cv = make('canvas', 'gm-w'), fx = make('canvas', 'gm-fx'), g = cv.getContext('2d'), f = fx.getContext('2d');
    var W, H, unit = 1, world, map, zoneOf, T, pictures, parlor, who = 0, skins, solid = {}, S, mode = 'hold', panel = null, t = 0, last = 0, wiping = null, indoor = 0;
    var P = { x: 0, y: 0, dir: 'down', walk: 0, moving: false, safe: 0, path: null, goal: null }, cam = { x: 0, y: 0, shake: 0 }, keys = {}, pad = [0, 0], bits = [], notes = [], banner = null, nearMark = null, zone = -1, live = heard(''), way = { at: -1 };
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
      wrap.appendChild(p); keys = {}; pad = [0, 0]; P.path = null; way.at = -1;
      return panel;
    }
    function add(kid) { panel.box.appendChild(kid); return kid; }
    function focus(e) { e = e || $('.gb:not(.gm-x):not(:disabled), .gm-line', panel.box) || $('.gb', panel.box); if (e) e.focus({ preventScroll: true }); }
    function shut() { if (!panel) return; var p = panel; panel = null; p.el.remove(); if (p.closed) p.closed(); if (!panel) wrap.focus({ preventScroll: true }); }
    function list(two) { return add(make('div', 'gm-cards' + (two ? ' two' : ''))); }
    function line(label, fn, w) { var b = make('button', 'gm-line', [text(label, { ink: INK, w: w || panel.w - 14 })]); b.type = 'button'; b.addEventListener('click', function () { Sound.wake(); fn(b); }); return b; }
    /* pressed down for as long as a finger, the mouse or a key holds it */
    function holder(label, set, cls) { var b = button(label, function () {}, cls); b.addEventListener('pointerdown', function (e) { set(true); try { b.setPointerCapture(e.pointerId); } catch (x) { /* already gone */ } }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { b.addEventListener(n, function () { set(false); }); }); return b; }
    function soon(fn, ms) { var p = panel; setTimeout(function () { if (panel === p && p) fn(); }, ms); }

    /* ---- what is kept between visits ---- */
    function fresh(n) { return { who: n, seen: {}, jobs: {}, best: {}, asked: {}, skills: {}, awards: {}, chips: 0, time: 0, been: {}, at: null }; }
    function save() { try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch (e) { /* private browsing */ } }
    function count(o) { return Object.keys(o).length; }
    function percent() { var more = T.marks.filter(function (m) { return !m.job && m.z < 5 && m.id !== 'exit'; }); return Math.round((count(S.jobs) * 2 + count(S.skills) + more.filter(function (m) { return S.seen[m.id]; }).length) / (23 + more.length) * 100); }
    function left(z) { return T.marks.filter(function (m) { return m.z === z && m.job && !S.jobs[m.id]; }).length; }
    function award(id) {
      if (S.awards[id]) return;
      S.awards[id] = 1; notes.push({ head: 'ACHIEVEMENT', text: AWARDS[id][0], sub: AWARDS[id][1], t: 0 }); Sound.play('flag'); live.textContent = 'Achievement: ' + AWARDS[id][0] + '. ' + AWARDS[id][1]; save();
    }
    function note(head, txt) { notes.push({ head: head, text: txt, t: 0 }); live.textContent = head + '. ' + txt; }
    function ink() { return CREW[who].ink; }

    /* =====================================================
       Choosing who to be: three on a turning stage
       ===================================================== */
    var selecting = null, kept = null, spin0 = 0, stageY = 0;
    function choose() {
      if (selecting) selecting.remove();
      var info = make('div', 'gm-info'), spots = make('div', 'gm-spots'), go, again;
      spots.setAttribute('role', 'radiogroup'); spots.setAttribute('aria-label', 'Choose your character');
      function tell() {
        var c = CREW[who]; info.textContent = '';
        info.appendChild(big(wide(c.name) * 2 < W - 16 ? c.name : c.short, '#ffffff', '#5a3d94')); info.appendChild(text(c.line, { w: Math.min(W - 24, 200), ink: '#d8d0ee' }));
        Array.from(spots.children).forEach(function (b, i) { b.setAttribute('aria-checked', i === who); b.tabIndex = i === who ? 0 : -1; b.style.order = [1, 2, 0][(i - who + 3) % 3]; });
      }
      function pick(i) { if (i === who) return; who = i; Sound.play('move'); tell(); }
      CREW.forEach(function (c, i) { var b = make('button', '', [heard(c.name)]); b.type = 'button'; b.setAttribute('role', 'radio'); b.addEventListener('click', function () { Sound.wake(); pick(i); }); b.addEventListener('focus', function () { pick(i); }); spots.appendChild(b); });
      go = button(kept ? 'NEW GAME' : 'CONTINUE', function () { if (wiping && wiping.then) return; Sound.play('start'); wipe(function () { begin(who); }); }, kept ? 'dim' : 'red');
      again = kept ? button('RESUME GAME', function () { if (wiping && wiping.then) return; Sound.play('start'); wipe(function () { begin(kept.who, kept); }); }, 'red') : null;
      selecting = make('div', 'gm-sel', [text('CHOOSE YOUR CHARACTER', { ink: GOLD }), spots, info, row([again, go])]);
      selecting.list = spots; selecting.go = again || go; wrap.appendChild(selecting); tell(); spin0 = who;
      stageY = Math.round((spots.offsetTop + spots.offsetHeight) / unit);
    }
    /* what each one carries */
    function prop(g, i, x, y) {
      if (i === 1) { box(g, x + 7, y - 13, 4, 11, '#e9f1ff', '#ffffff', '#9cc4f5'); K.px(g, x + 8, y - 10, 2, 1, '#3f73c4'); K.px(g, x + 8, y - 7, 2, 1, '#3f73c4'); }
      if (i === 2) { box(g, x + 5, y - 15, 8, 10, '#a8683a', '#d79a58'); K.px(g, x + 6, y - 13, 6, 7, '#ffffff'); K.px(g, x + 7, y - 11, 4, 1, '#8d99b3'); K.px(g, x + 7, y - 9, 3, 1, '#8d99b3'); K.px(g, x + 7, y - 16, 4, 2, '#aeb8c9'); }
    }
    var scratch = null;
    function pad2() { var c = make('canvas'); c.width = FW; c.height = FH; return { c: c, g: c.getContext('2d', { willReadFrequently: true }), w: FW, h: FH }; }
    function drawSelect(dt) {
      var i, y, cx = W >> 1, base = stageY - 14, d = (who - spin0 + 4.5) % 3 - 1.5; spin0 += calm() ? d : d * Math.min(1, dt * 9); if (Math.abs(d) < 0.002) spin0 = who;
      backdrop();
      /* a round stone stage with a gold edge */
      for (y = -15; y <= 15; y++) { var r = Math.round(Math.min(W / 2 - 8, 104) * Math.sqrt(1 - y * y / 240)); K.px(g, cx - r - 1, base + y + 6, r * 2 + 2, 1, INK); K.px(g, cx - r, base + y + 5, r * 2, 1, '#6a5a90'); }
      for (y = -15; y <= 15; y++) { r = Math.round(Math.min(W / 2 - 8, 104) * Math.sqrt(1 - y * y / 240)); K.px(g, cx - r, base + y, r * 2, 1, y < -8 ? '#cfc6e6' : y < 3 ? '#bdb2da' : '#a99ccb'); K.px(g, cx - r, base + y, 2, 1, GOLD); K.px(g, cx + r - 2, base + y, 2, 1, GOLD); if (y === 15) K.px(g, cx - r, base + y, r * 2, 1, GOLD); }
      for (i = 0; i < 3; i++) { g.globalAlpha = 0.1; for (y = 0; y < base; y += 1) { var k = 16 + i * 7 + y * 0.14; K.px(g, cx - k, y, k * 2, 1, '#fff3c2'); } g.globalAlpha = 1; }
      var hot = selecting.list.contains(document.activeElement), my = base - 68 + Math.round(Math.sin(t * 4) * 1.5);
      [0, 1, 2].map(function (n) { var a = (n - spin0) / 3 * Math.PI * 2; return { n: n, x: Math.sin(a), z: Math.cos(a) }; }).sort(function (a, b) { return a.z - b.z; }).forEach(function (o) {
        var s = scratch || (scratch = pad2()), front = o.z > 0.8, b = Math.sin(t * 3 + o.n) > 0, X = Math.round(cx + o.x * Math.min(W * 0.36, 78)), Y = Math.round(base + o.z * 7 + 1);
        s.g.clearRect(0, 0, FW, FH);
        K.man(s.g, FX, FY, CREW[o.n].ink, Object.assign({ view: 'front', head: (t + o.n * 1.3) % 3.2 > 3.05 ? 'blink' : 'front', bob: b ? -1 : 0, hands: [[-8, -9], [8, -10]] }, o.n === 0 ? { hammer: [1, front ? 0.5 + Math.sin(t * 3) * 0.35 : 0.4] } : {})); prop(s.g, o.n, FX, FY);
        if (!front) K.tint(s, '#241b4a', 0.62 - Math.max(0, o.z + 0.5) * 0.4);
        g.globalAlpha = 0.35; K.px(g, X - 17, Y - 2, 34, 4, INK); K.px(g, X - 13, Y + 2, 26, 1, INK); g.globalAlpha = 1;
        var tw = twice(s); g.drawImage(tw.c, X - FX * 2, Y - FY * 2);
      });
      /* the pointer over whoever is chosen */
      for (i = 0; i < 6; i++) { K.px(g, cx - 6 + i, my + i, 13 - i * 2, 1, INK); if (i < 5) K.px(g, cx - 5 + i, my + i, 11 - i * 2, 1, hot ? '#ffffff' : GOLD); }
    }
    var night = null;
    function backdrop() {
      if (!night || night.w !== W || night.h !== H || night.y !== stageY) {
        night = K.layer(W, H); night.y = stageY; var c = K.layer(W, stageY), x, y; K.city(c, W, stageY); K.tint(c, '#241b4a', 0.3); K.px(night.g, 0, 0, W, H, '#1b1430'); night.g.drawImage(c.c, 0, -14);
        /* a clipped hedge behind the stage, then quiet dark for the words */
        for (y = 0; y < 34; y++) for (x = 0; x < W; x += 2) { var n = K.hash(x * 3.1 + y * 17); if (y > 1 || n > 0.5) K.px(night.g, x, stageY - 42 + y, 2, 1, n > 0.86 ? '#3b8a5a' : n > 0.5 ? '#235c48' : '#184438'); }
        for (y = 0; y < 30; y++) for (x = 0; x < W; x++) if (y > 16 || (x * 7 + y * 13) % 16 < y) K.px(night.g, x, stageY - 12 + y, 1, 1, '#1b1430');
        K.px(night.g, 0, stageY + 18, W, H, '#1b1430'); for (y = 0; y < 34; y++) for (x = 0; x < W; x++) if (y < 18 || (x * 7 + y * 13) % 16 < 34 - y) K.px(night.g, x, y, 1, 1, '#1b1430');
      }
      g.drawImage(night.c, 0, 0);
      for (var i = 0; i < 14; i++) { var u = (t * (0.05 + i % 4 * 0.015) + K.hash(i)) % 1; g.globalAlpha = Math.sin(u * Math.PI) * 0.8; K.px(g, K.hash(i + 9) * W + Math.sin(t * 0.7 + i) * 6, stageY - 30 - u * 60, 1, 1, '#fff3a8'); g.globalAlpha = 1; }
    }

    /* =====================================================
       Into the maze
       ===================================================== */
    function load() {
      if (world) return;
      world = build(); zoneOf = world.zone; T = world.things; pictures = paint(world); parlor = lounge(); map = world.map; T.marks = T.marks.concat(TABLES);
      pictures.hedge.g.clearRect(EDGE + FRONT.x - 68, EDGE + FRONT.y - 114, 136, 120);
      T.marks.forEach(function (m) { solid[m.y * MW + m.x] = m; if (m.z === 5 && m.id !== 'guard' || m.id === 'exit') solid[m.y * MW + m.x - 1] = solid[m.y * MW + m.x + 1] = m; });
      T.folks.forEach(function (n) { solid[n.y * MW + n.x] = 1; }); CROWD.forEach(function (n) { if (n.block) solid[n.y * MW + n.x] = 1; }); [[1, 1], [13, 1], [1, 7], [13, 7]].forEach(function (p) { solid[(IY + p[1]) * MW + p[0]] = 1; });
    }
    function begin(n, old) {
      load();
      S = old || fresh(n); who = S.who;
      skins = frames(ink());
      if (selecting) { selecting.remove(); selecting = null; }
      mode = 'play'; zone = -1; P.safe = 0; P.dir = 'down'; bits = []; notes = []; T.gates.forEach(function (q) { q.lift = passed(q) ? 1 : 0; });
      var p = S.at && map[S.at[1] * MW + S.at[0]] === 0 && !solid[S.at[1] * MW + S.at[0]] ? S.at : HOME; P.x = p[0] * TILE + 12; P.y = p[1] * TILE + 17; P.path = null; indoor = zoneOf[p[1] * MW + p[0]] === 5 ? 1 : 0; way.at = -1; cam.x = P.x; cam.y = P.y;
      controls(); hud(); wrap.classList.remove('hush');
      if (!old) help(); else wrap.focus({ preventScroll: true });
    }
    function help() {
      var touch = wrap.classList.contains('touch');
      board({ name: 'How to play', title: 'HOW TO PLAY', fixed: true });
      add(text(touch ? 'Slide the pad to walk, or tap where you want to go. Tap A next to anything with a ! over it.' : 'Walk with the arrow keys or WASD, or click where you want to go. Press SPACE next to anything with a ! over it.', { w: panel.w }));
      add(text('Each zone has three jobs. Finish all three and its gate opens. Mind the ghosts.', { w: panel.w }));
      add(button('LET\'S BUILD', function () { Sound.play('ok'); shut(); }, 'red')); focus();
    }

    /* ---- the bar along the top ---- */
    var hudEl, hudInfo, muteB, HW = 126;
    function icon(name) {
      var l = K.layer(9, 9), q = l.g, ink = '#ffffff';
      if (name === 'pause') { K.px(q, 1, 1, 2, 7, ink); K.px(q, 6, 1, 2, 7, ink); } else { K.px(q, 0, 3, 2, 3, ink); K.px(q, 2, 2, 1, 5, ink); K.px(q, 3, 1, 1, 7, ink); if (name === 'on') { K.px(q, 5, 3, 1, 3, ink); K.px(q, 7, 2, 1, 5, ink); } else { [0, 1, 2, 3].forEach(function (i) { K.px(q, 5 + i, 3 + i, 1, 1, '#ff8a80'); K.px(q, 8 - i, 3 + i, 1, 1, '#ff8a80'); }); } }
      return show(l);
    }
    function muteIcon() { muteB.textContent = ''; muteB.appendChild(icon(Sound.off ? 'off' : 'on')); muteB.setAttribute('aria-label', Sound.off ? 'Turn sound on' : 'Mute sound'); }
    function toggleMute() { Sound.mute(!Sound.off); Sound.wake(); muteIcon(); Sound.play('move'); }
    function controls() {
      if (hudEl) return;
      hudInfo = screen(HW, 34);
      muteB = button('', toggleMute, 'sm dim'); muteIcon();
      var pb = button('', function () { Sound.play('move'); rest(); }, 'sm dim'); pb.textContent = ''; pb.appendChild(icon('pause')); pb.setAttribute('aria-label', 'Pause');
      hudEl = make('div', 'gm-hud', [hudInfo.c, row([muteB, pb])]); wrap.appendChild(hudEl);
      var d = screen(62, 62), a = screen(34, 34), q = d.g;
      [[21, 1], [21, 41], [1, 21], [41, 21]].forEach(function (p, i) { box(q, p[0], p[1], 20, 20, '#3d4a7c', '#7a8cc8', '#273056'); say(q, ['^', '_', '<', '>'][i], p[0] + (i > 1 ? 9 : 8), p[1] + 7, '#ffffff'); }); K.px(q, 21, 21, 20, 20, '#3d4a7c');
      for (var y = -16; y <= 16; y++) { var r = Math.round(Math.sqrt(256 - y * y)); K.px(a.g, 17 - r, 17 + y, r * 2, 1, Math.abs(y) > 15 ? INK : '#d8453b'); K.px(a.g, 17 - r, 17 + y, 1, 1, INK); K.px(a.g, 16 + r, 17 + y, 1, 1, INK); if (y === -13) K.px(a.g, 11, 17 + y, 10, 1, '#f79a86'); } a.g.drawImage(twice(word('A', '#ffffff')).c, 13, 10);
      d.c.className = 'gm-pad d'; a.c.className = 'gm-pad a';
      var steer = function (e) { if (e.buttons === 0 && e.type === 'pointermove') return; var b = d.c.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - 0.5, y = (e.clientY - b.top) / b.height - 0.5; P.path = null; pad = Math.sqrt(x * x + y * y) < 0.1 ? [0, 0] : Math.abs(x) > Math.abs(y) ? [Math.sign(x), 0] : [0, Math.sign(y)]; };
      d.c.addEventListener('pointerdown', function (e) { e.preventDefault(); Sound.wake(); try { d.c.setPointerCapture(e.pointerId); } catch (x) {} steer(e); }); d.c.addEventListener('pointermove', steer);
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { d.c.addEventListener(n, function () { pad = [0, 0]; }); });
      a.c.addEventListener('pointerdown', function (e) { e.preventDefault(); Sound.wake(); act(); });
      wrap.appendChild(d.c); wrap.appendChild(a.c);
    }
    /* the nearest job still to do, and which way to walk */
    function target() {
      var tx = P.x / TILE | 0, ty = P.y / TILE | 0, at = ty * MW + tx; if (way.at === at) return way;
      var z = [0, 1, 2].find(function (n) { return left(n); }), gm = map.slice(), best = null, inn = zone === 5; T.gates.forEach(function (d) { if (passed(d)) gm[d.y * MW + d.x] = 0; });
      T.marks.forEach(function (m) { if (z === undefined ? m.id !== 'exit' : m.z !== z || !m.job || S.jobs[m.id]) return; var r = route(gm, solid, inn ? DOOR[0] : tx, inn ? DOOR[1] : ty, m.x, m.y + 1); if (!best || r.length < best.r.length) best = { m: m, r: r }; });
      if (inn) best.r = route(gm, solid, tx, ty, 7, IY + 8);
      way = { at: at, m: best.m, to: best.r[Math.min(2, best.r.length - 1)] || [tx, ty - 1] }; return way;
    }
    function hud() {
      if (!hudInfo || !S) return;
      var q = hudInfo.g, z = Math.max(0, zone), i, o = target(), jobs = T.marks.filter(function (m) { return m.z === z && m.job; }), done = jobs.length - left(z), right = z === 5 ? S.chips + ' CHIPS' : jobs.length ? done + '/3 JOBS' : 'EXPLORE';
      q.clearRect(0, 0, HW, 34); q.fillStyle = 'rgba(27,20,48,.86)'; q.fillRect(0, 0, HW, 34); K.px(q, 0, 0, HW, 1, GOLD); K.px(q, 0, 33, HW, 1, '#9a5a12');
      say(q, z === 5 ? 'CASINO' : ZONES[z].tag, 5, 4, '#ffffff'); say(q, right, HW - 5 - wide(right), 4, jobs.length && done === 3 ? '#8fe3b0' : GOLD);
      for (i = 0; i < 3; i++) if (jobs.length) { K.px(q, 5 + i * 35, 14, 32, 3, '#4a3f6e'); if (i < done) { K.px(q, 5 + i * 35, 14, 32, 3, '#4dc98a'); K.px(q, 5 + i * 35, 14, 32, 1, '#b6ecc4'); } } if (!jobs.length) K.px(q, 5, 15, HW - 10, 1, '#4a3f6e');
      var dx = o.to[0] * TILE + 12 - P.x, dy = o.to[1] * TILE + 12 - P.y, d = Math.abs(dx) > Math.abs(dy) ? dx > 0 ? '>' : '<' : dy > 0 ? '_' : '^', name = zone === 5 && !S.seen.guard ? 'TALK TO SECURITY' : zone === 5 && !S.chips ? 'CASHIER FIRST' : o.m.name;
      if (zone === 5 && !S.seen.guard) d = P.y > (IY + 5) * TILE ? '^' : P.y < (IY + 4) * TILE ? '_' : P.x < 7 * TILE + 12 ? '>' : '<'; else if (zone === 5 && !S.chips) d = '^'; K.px(q, 4, 20, 11, 10, '#d8453b'); K.px(q, 4, 20, 11, 1, '#f79a86'); say(q, d, 4 + (11 - wide(d)) / 2, 21, '#ffffff'); say(q, name, 19, 21, '#ffffff'); hudInfo.c.setAttribute('aria-hidden', 'true');
    }

    /* ---- pausing, with the map and the score ---- */
    function rest() {
      board({ name: 'Paused', title: 'PAUSED' });
      var beside = panel.w > 200, col = make('div', 'gm-r'), o = { w: beside ? 90 : panel.w }; col.style.flexDirection = 'column';
      col.appendChild(text(percent() + '% DONE', { w: o.w, ink: GOLD })); col.appendChild(text(['JOBS ' + count(S.jobs) + '/9', 'SKILLS ' + count(S.skills) + '/5', 'AWARDS ' + count(S.awards) + '/8'].join('\n'), o));
      add(row([mapView(3), col]));
      add(button('RESUME', function () { Sound.play('ok'); shut(); }, 'red'));
      add(row([button('AWARDS', function () { trophies(rest); }, 'sm'), button('RESTART', sure, 'sm dim'), button('LEAVE', function () { save(); leave(); }, 'sm dim')])); focus();
    }
    function sure() {
      board({ name: 'Start over?', title: 'START OVER?', fixed: true });
      add(text('This clears your progress and takes you back to choosing a character.', { w: panel.w }));
      add(row([button('KEEP PLAYING', function () { shut(); }, 'red'), button('START OVER', restart, 'dim')])); focus();
    }
    function restart() { shut(); wipe(function () { try { localStorage.removeItem(SAVE); } catch (e) { /* private browsing */ } kept = null; S = null; inside(); wrap.classList.add('hush'); mode = 'select'; choose(); selecting.go.focus({ preventScroll: true }); }); }
    function trophies(back) {
      board({ name: 'Achievements', title: 'AWARDS', closed: back });
      var pair = panel.w > 200, w = pair ? 106 : Math.min(panel.w, 180), all = add(make('div', 'gm-list' + (pair ? ' pair' : '')));
      Object.keys(AWARDS).forEach(function (id) {
        var on = S.awards[id], l = screen(12, 16), q = l.g, sly = id === 'birds' && !on;
        /* a medal on a ribbon, grey until it is won */
        [[2, on ? '#d8453b' : '#4d4470'], [6, on ? '#3f73c4' : '#5d5484']].forEach(function (r) { K.px(q, r[0], 0, 4, 6, r[1]); });
        [[4, 5], [6, 6], [8, 7], [8, 8], [8, 9], [8, 10], [6, 11], [4, 12]].forEach(function (r) { K.px(q, 6 - r[0] / 2 - 1, r[1], r[0] + 2, 1, INK); }); K.px(q, 4, 4, 4, 1, INK); K.px(q, 4, 13, 4, 1, INK);
        [[4, 5], [6, 6], [8, 7], [8, 8], [8, 9], [8, 10], [6, 11], [4, 12]].forEach(function (r) { K.px(q, 6 - r[0] / 2, r[1], r[0], 1, on ? '#f0a93a' : '#6d6496'); }); K.px(q, 4, 7, 3, 3, on ? '#fff0ae' : '#8f87b5');
        l.c.className = 'gm-medal'; all.appendChild(make('div', 'gm-award', [l.c, make('div', '', [text(sly ? '? ? ?' : AWARDS[id][0], { left: true, w: w - 18, ink: on ? GOLD : '#c9c1e6' }), text(sly ? 'A secret in the garden' : AWARDS[id][1], { left: true, w: w - 18, ink: on ? '#ffffff' : '#a49bc6' })])]));
      });
      panel.box.style.gap = 'calc(var(--u)*4)'; focus($('.gm-x', panel.box));
    }
    function mapView(n) {
      var l = screen(MW * n, MH * n), q = l.g, x, y, tx = P.x / TILE | 0, ty = P.y / TILE | 0;
      K.px(q, 0, 0, l.w, l.h, '#1f5130');
      for (y = 0; y < MH; y++) for (x = 0; x < MW; x++) { var i = y * MW + x; if (!map[i]) K.px(q, x * n, y * n, n, n, S.been[i] ? ['#e0b987', '#e8dec8', '#c9cfdd', '#cbb8dd', '#fff3c2', '#c22c3c'][zoneOf[i]] : zoneOf[i] === 5 ? '#5a1a34' : '#3b7a44'); }
      T.gates.forEach(function (d) { K.px(q, d.x * n, d.y * n, n, n, passed(d) ? '#8fe3b0' : '#ff4d45'); });
      T.marks.forEach(function (m) { if (m.job) K.px(q, m.x * n - 1, m.y * n - 1, n + 2, n + 2, S.jobs[m.id] ? '#8fe3b0' : GOLD); });
      if (t || 1) { K.px(q, tx * n - 2, ty * n - 2, n + 4, n + 4, INK); K.px(q, tx * n - 1, ty * n - 1, n + 2, n + 2, '#ffffff'); }
      return make('div', 'gm-bar', [l.c]);
    }

    /* ---- moving about ---- */
    function passed(d) { return !left(d.z); }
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
    /* a ghost gives you a fright and a shove, and that is all */
    function boo(q, n) {
      if (P.safe > 0) return;
      P.safe = 1.6; cam.shake = calm() ? 0 : 0.3; P.path = null; Sound.play('hurt'); if (!S.seen['g' + n]) { S.seen['g' + n] = 1; note('BOO!', 'It was ' + HAUNTS[n].toLowerCase() + '.'); }
      var a = Math.abs(P.x - q.x) > Math.abs(P.y - q.y) ? [Math.sign(P.x - q.x) || 1, 0] : [0, Math.sign(P.y - q.y) || 1];
      for (var i = 0; i < 20; i++) if (free(P.x + a[0], P.y + a[1])) { P.x += a[0]; P.y += a[1]; }
      burst(P.x, P.y - 14, ['#ffffff', '#cfe3ff', '#c9a2ff'], 10);
    }
    function burst(x, y, inks, n) { if (calm()) n = Math.min(n, 4); for (var i = 0; i < n; i++) { var a = Math.random() * 6.3, v = 20 + Math.random() * 50; bits.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 25, t: 0, life: 0.5 + Math.random() * 0.5, ink: inks[i % inks.length] }); } }
    function ghost(c) { var span = c.len * TILE, u = (t * [22, 26, 30, 24][c.n] + c.n * 40) % (span * 2), back = u > span; u = back ? span * 2 - u : u; return { x: c.x * TILE + 12 + c.dx * u, y: c.y * TILE + 17 + c.dy * u, back: back }; }

    function update(dt) {
      S.time += dt; P.safe = Math.max(0, P.safe - dt);
      var dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0) || pad[0], dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0) || pad[1], far = 82 * dt, ok = false;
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
      if (tx === DOOR[0] && ty === DOOR[1]) { through(7, IY + 7, 'up'); return; } if (tx === 7 && ty === IY + 8) { through(DOOR[0], DOOR[1] + 1, 'down'); return; }
      if (way.at !== i) { hud(); if (!map[i] && !solid[i]) S.at = [tx, ty]; }
      if (map[i] === 0 && zoneOf[i] !== zone) enter(zoneOf[i]);
      indoor = clamp(indoor + (zone === 5 ? 1 : -1) * dt * (calm() ? 99 : 4), 0, 1);
      T.skills.forEach(function (p, k) { if (S.skills[k] || Math.abs(p[0] * TILE + 12 - P.x) > 11 || Math.abs(p[1] * TILE + 14 - P.y) > 12) return; S.skills[k] = 1; Sound.play('plan'); burst(P.x, P.y - 12, [SKILLS[k][1], '#ffffff', SKILLS[k][2]], 12); note('SKILL: ' + SKILLS[k][0], count(S.skills) + ' of 5 found'); if (count(S.skills) === 5) award('skills'); save(); });
      if (zone !== 5) T.ghosts.forEach(function (c) { var q = ghost(c); if (Math.abs(q.x - P.x) < 13 && Math.abs(q.y - P.y) < 11) boo(q, c.n); });
      T.gates.forEach(function (d) { if (passed(d)) { if (!d.lift && Math.abs(d.x - tx) + Math.abs(d.y - ty) < 6) { d.lift = 0.01; Sound.play('open'); } if (d.lift) d.lift = Math.min(1, d.lift + dt * 1.6); } });
      nearMark = near();
      cam.shake = Math.max(0, cam.shake - dt); Sound.music(dt);
    }
    /* the casino door, from either side */
    function through(x, y, dir) {
      P.path = null; P.goal = null; Sound.play('open');
      wipe(function () { P.x = x * TILE + 12; P.y = y * TILE + 15; P.dir = dir; P.safe = 1; cam.x = -9999; indoor = y > MH ? 1 : 0; S.at = [x, y]; enter(y > MH ? 5 : 3); });
    }
    function enter(z) {
      zone = z; Sound.root = z % 5; way.at = -1; hud(); save(); live.textContent = ZONES[z].tag + ': ' + ZONES[z].name; if (S.seen['z' + z]) return;
      S.seen['z' + z] = 1; banner = { tag: ZONES[z].tag, name: ZONES[z].name, t: 0 };
    }
    /* what is within reach: a landmark, or a shut gate */
    function near() {
      var tx = P.x / TILE | 0, ty = P.y / TILE | 0, best = null;
      [[0, -1], [0, 1], [-1, 0], [1, 0], [0, 0]].forEach(function (d) {
        var x = tx + d[0], y = ty + d[1], i = y * MW + x, m = solid[i]; if (best) return;
        if (m && m.id) best = { mark: m, x: m.x, y: m.y };
        else if (map[i] === 3) { var q = T.gates.find(function (n) { return n.x === x && n.y === y; }); if (!passed(q)) best = { gate: q, x: x, y: y }; }
      });
      return best;
    }
    function act() {
      if (panel || mode !== 'play' || wiping) return;
      var n = near(); P.path = null;
      if (!n) { Sound.play('move'); return; }
      if (n.gate) { Sound.play('bad'); notes = []; note('GATE CLOSED', 'Still to do: ' + T.marks.filter(function (m) { return m.z === n.gate.z && m.job && !S.jobs[m.id]; }).map(function (m) { return m.name; }).join(', ')); return; }
      visit(n.mark);
    }
    function visit(m) {
      P.dir = 'up'; notes = [];
      if (m.z === 5 && m.id !== 'cage' && m.id !== 'guard' && S.chips < 5) { Sound.play('bad'); note('CASHIER FIRST', S.chips ? 'You are out of chips. More are waiting at the window.' : 'Pick up your free chips at the window.'); return; }
      S.seen[m.id] = 1; Sound.play('open'); save();
      if (m.story) story(m); else if (m.job) work(m); else if (m.z === 5) HOUSE[m.id](); else PLAY[m.id](m);
    }
    function arrive() { var n = near(); if (P.goal && n && n.mark === P.goal) act(); P.goal = null; }
    cv.addEventListener('pointerdown', function (e) {
      if (mode !== 'play' || panel || wiping || e.button) return;
      Sound.wake(); wrap.focus({ preventScroll: true });
      if (e.pointerType !== 'mouse') wrap.classList.add('touch');
      var r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / unit + view.x, y = (e.clientY - r.top) / unit + view.y, tx = clamp(x / TILE | 0, 0, MW - 1), ty = clamp(y / TILE | 0, 0, ROWS - 1), m = null;
      T.marks.forEach(function (n) { if ((n.z === 5) === (zone === 5) && Math.abs(n.x * TILE + 12 - x) < (n.z === 5 && n.id !== 'guard' ? 38 : 20) && y > n.y * TILE - 26 && y < n.y * TILE + 24) m = n; });
      var sx = P.x / TILE | 0, sy = P.y / TILE | 0, gm = map.slice();
      T.gates.forEach(function (d) { if (passed(d)) gm[d.y * MW + d.x] = 0; });
      /* a tap on the casino is a tap on its door */
      if (zone !== 5 && !m && Math.abs(x - FRONT.x) < 64 && y > FRONT.y - 112 && y < FRONT.y + 2) { tx = DOOR[0]; ty = DOOR[1]; }
      if (zone === 5 && !m && tx === 7 && ty > IY + 6) ty = IY + 8;
      P.goal = m; if (m) { ty = m.y + 1; tx = m.x; }
      P.path = route(gm, solid, sx, sy, tx, ty);
      if (!P.path.length) { P.path = null; if (P.goal) arrive(); }
    });

    /* =====================================================
       Drawing the maze
       ===================================================== */
    var view = { x: 0, y: 0 }, cloud = null;
    function draw() {
      var i, k, x, y, lodge = zone === 5, top = IY * TILE, box0 = lodge ? [0, top - (W > 240 ? 64 : 30), 15 * TILE, top + 9 * TILE] : [-60, -EDGE, MW * TILE + 60, MH * TILE + 60];
      function hold(v, a, b, size) { return b - a <= size ? (a + b) / 2 : clamp(v, a + size / 2, b - size / 2); }
      x = hold(P.x, box0[0], box0[2], W); y = hold(P.y - 10 - (zone === 3 ? clamp(1 - Math.max(Math.abs(P.x - FRONT.x) - 50, P.y - FRONT.y - 30) / 50, 0, 1) * Math.max(0, 110 - H / 4) : lodge ? 26 : 0), box0[1], box0[3], H); if (Math.abs(x - cam.x) > W || calm()) { cam.x = x; cam.y = y; } cam.x += (x - cam.x) * 0.16; cam.y += (y - cam.y) * 0.16;
      view.x = Math.round(cam.x - W / 2); view.y = Math.round(cam.y - H / 2);
      if (cam.shake > 0) { view.x += Math.round(Math.sin(t * 70) * 2.4); view.y += Math.round(Math.cos(t * 60) * 1.6); }
      K.px(g, 0, 0, W, H, lodge ? '#120812' : '#1f5130');
      g.save(); g.translate(-view.x, -view.y);
      var seen = function (px0, py) { return px0 > view.x - 50 && px0 < view.x + W + 50 && py > view.y - 60 && py < view.y + H + 70; };
      if (indoor < 1) {
        g.drawImage(pictures.all.c, view.x + EDGE, view.y + EDGE, W, H, view.x, view.y, W, H); neon();
        T.gates.forEach(function (d) {
          x = d.x * TILE; y = d.y * TILE; if (!seen(x, y)) return;
          var up = d.lift || 0, side = d.x === 41 ? 0 : 1, h = Math.round((1 - up) * 26);
          if (h > 1 && side) { box(g, x + 7, y - 4, 10, h, '#f7bf3f', '#fff0ae', '#c47a17'); for (i = 0; i < h - 1; i++) K.px(g, x + 8, y - 4 + i, 8, 1, (i / 4 | 0) % 2 ? '#2f2423' : '#f7bf3f'); }
          if (h > 1 && !side) { K.px(g, x, y + 4, 24 * (1 - up), 14, INK); for (i = 0; i < 24 * (1 - up); i++) K.px(g, x + i, y + 5, 1, 12, ((i + 60) / 4 | 0) % 2 ? '#2f2423' : '#f7bf3f'); }
          K.px(g, x + 9, y - 12, 7, 7, INK); K.px(g, x + 10, y - 11, 5, 5, passed(d) ? '#4dffa6' : t % 1 < 0.6 ? '#ff4d45' : '#7a2a2e'); K.px(g, x + 11, y - 10, 1, 1, '#ffffff');
        });
        T.skills.forEach(function (p, n) { x = p[0] * TILE + 12; y = p[1] * TILE + 12; if (S.skills[n] || !seen(x, y)) return; k = Math.round(Math.sin(t * 3 + n) * 2); g.globalAlpha = 0.3; K.px(g, x - 6, y + 8, 12, 2, INK); g.globalAlpha = 1; badge(g, x - 8, y - 9 + k, n); if ((t * 1.3 + n) % 3 < 0.2) K.px(g, x + 5, y - 10 + k, 2, 2, '#ffffff'); });
      }
      if (indoor > 0) { g.globalAlpha = indoor; K.px(g, view.x, view.y, W, H, '#120812'); g.drawImage(parlor.c, 0, top - 30); g.globalAlpha = 1; }
      /* where a tap is taking you */
      if (P.path && P.path.length) { k = P.path[P.path.length - 1]; x = k[0] * TILE + 12; y = k[1] * TILE + 14; i = 4 + Math.round(Math.sin(t * 9)); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (d) { K.px(g, x + d[0] * i - 1, y + d[1] * i * 0.7 - 1, 2, 2, '#ffffff'); }); }

      /* everything with a height, back to front */
      var stand = [];
      T.marks.forEach(function (m) { if ((m.z === 5) !== lodge) return; x = m.x * TILE + 12; y = m.y * TILE + 21; if (seen(x, y)) stand.push({ y: y, d: function () { shadow(m.x * TILE + 12, m.y * TILE + (m.id === 'guard' ? 14 : 21), m.id === 'guard' ? 8 : m.z === 5 ? 34 : 18); ART[m.art || m.id](g, m.x * TILE + 12, m.y * TILE + 21, t, m.id === 'birds' ? S.awards.birds : 0); if (m.z !== 5 || m.id === 'cage' && S.chips < 5) mark(m); } }); });
      if (lodge) CROWD.forEach(function (n) { y = n.y * TILE + 21 + (n.dy || 0); stand.push({ y: y, d: function () { if (n.block) shadow(n.x * TILE + 12, y0(n), 7); person(g, GUESTS[n.who], n.view, n.x * TILE + 12, y0(n), n.flip, n.who); } }); });
      else {
        T.folks.forEach(function (n) { if (seen(n.x * TILE, n.y * TILE)) stand.push({ y: n.y * TILE + 20, d: function () { shadow(n.x * TILE + 10, n.y * TILE + 21, 7); person(g, FOLKS[n.who], 'front', n.x * TILE + 10, n.y * TILE + 21, 0, n.who); } }); });
        T.ghosts.forEach(function (c) { var q = ghost(c); if (seen(q.x, q.y)) stand.push({ y: q.y, d: function () { spook(c, q); } }); });
        /* the tops of the hedges stand in front of anyone behind them */
        for (i = Math.max(0, view.y / TILE | 0); i < MH && i * TILE < view.y + H + 24; i++) (function (r) { stand.push({ y: r * TILE + 0.5, d: function () { g.drawImage(pictures.hedge.c, view.x + EDGE, EDGE + r * TILE - LIFT, W, LIFT, view.x, r * TILE - LIFT, W, LIFT); } }); })(i);
      }
      stand.push({ y: P.y, d: me });
      stand.sort(function (a, b) { return a.y - b.y; }).forEach(function (n) { n.d(); });
      bits = bits.filter(function (b) { return b.t < b.life; });
      bits.forEach(function (b) { K.px(g, b.x + b.vx * b.t, b.y + b.vy * b.t + 90 * b.t * b.t, b.t < b.life / 2 ? 2 : 1, b.t < b.life / 2 ? 2 : 1, b.ink); });
      if (!lodge) life();
      var post = lodge && !panel && T.marks.find(function (m) { return m.id === 'guard'; }), key0 = wrap.classList.contains('touch') ? 'A' : 'SPACE';
      if (post && (!S.seen.guard || nearMark && nearMark.mark === post)) { x = post.x * TILE + 12; y = post.y * TILE - 26 - (Math.sin(t * 6) > 0 ? 1 : 0); k = 'PRESS ' + key0 + ' TO TALK'; i = wide(k) + 8; box(g, x - (i >> 1), y, i, 12, '#ffffff', 0, '#c9d3e4'); say(g, k, x + 1, y + 2, INK, 0, 1); K.px(g, x - 2, y + 13, 5, 1, INK); K.px(g, x - 1, y + 14, 3, 1, INK); }
      if (nearMark && !panel && (!post || nearMark.mark !== post)) { k = Math.sin(t * 6) > 0 ? 1 : 0; y = P.y - 46 - k; var word0 = key0, w0 = wide(word0) + 7; x = P.x; box(g, x - (w0 >> 1), y, w0, 11, '#ffffff', 0, '#c9d3e4'); say(g, word0, x + 1, y + 2, INK, 0, 1); K.px(g, x - 1, y + 12, 3, 1, INK); }
      g.restore();
      over();
    }
    function y0(n) { return n.y * TILE + 21 + (n.dy || 0); }
    /* the lights on the casino, chasing round the sign */
    function neon() {
      var x = FRONT.x, y = FRONT.y, i, on; if (x < view.x - 90 || x > view.x + W + 90 || y < view.y - 20 || y > view.y + H + 130) return;
      box(g, x - 47, y - 92, 94, 32, '#2a1020', '#7a2444', '#120812'); K.px(g, x - 45, y - 90, 90, 28, '#ffd257'); K.px(g, x - 43, y - 88, 86, 24, '#3b0f1e');
      var sign = signs[t % 5 > 4.7 && Math.floor(t * 20) % 2 ? 1 : 0] || (signs[0] = title('CASINO', '#fff3c2', '#d8453b'), signs[1] = title('CASINO', '#ff9d8a', '#7a1f24'), signs[0]); g.globalAlpha = 0.2 + Math.sin(t * 3) * 0.06; K.px(g, x - 41, y - 86, 82, 20, '#ff5a4d'); g.globalAlpha = 1; g.drawImage(sign.c, Math.round(x - sign.w / 2), y - 85);
      for (i = 0; i < 38; i++) { on = (i + Math.floor(t * 7)) % 3 === 0; var p = i < 15 ? [-44 + i * 6.2, -91] : i < 19 ? [44, -91 + (i - 14) * 6] : i < 34 ? [44 - (i - 19) * 6.2, -63] : [-46, -63 - (i - 33) * 6]; K.px(g, x + p[0], y + p[1], 2, 2, on ? '#ffffff' : '#c47a17'); }
      for (i = 0; i < 5; i++) { var u = (t * 0.7 + i * 0.37) % 1, a = Math.floor(t * 0.7 + i * 0.37) * 7 + i, sx = x - 46 + K.hash(a) * 92, sy = y - 94 + K.hash(a + 0.4) * 34, s = Math.round(Math.sin(u * Math.PI) * 3); K.px(g, sx - s, sy, s * 2 + 1, 1, '#ffffff'); K.px(g, sx, sy - s, 1, s * 2 + 1, '#ffffff'); }
      for (i = 0; i < 6; i++) K.px(g, x - 58 + i * 23, y - 56, 2, 2, (i + Math.floor(t * 4)) % 2 ? '#fff3a8' : '#c47a17');
    }
    var signs = [];
    /* butterflies, and the shadows of clouds */
    function life() {
      if (!cloud) { cloud = K.layer(150, 80); [[40, 44, 30], [74, 34, 34], [108, 46, 28], [70, 54, 26]].forEach(function (c) { for (var y = -c[2]; y <= c[2]; y++) { var h = Math.sqrt(c[2] * c[2] - y * y); K.px(cloud.g, c[0] - h, c[1] + y * 0.7, h * 2, 1, '#12351f'); } }); }
      g.globalAlpha = 0.13; for (var i = 0; i < 4; i++) { var x = (i * 340 + t * 9) % (MW * TILE + 300) - 200, y = 40 + i * 137 % 420; g.drawImage(cloud.c, Math.round(x), y); } g.globalAlpha = 1;
      for (i = 0; i < 9; i++) { x = (K.hash(i) * MW * TILE + Math.sin(t * 0.4 + i) * 40 + t * 3 * (i % 2 ? 1 : -1) + MW * TILE) % (MW * TILE); y = 100 + K.hash(i + 0.5) * 400 + Math.sin(t * 1.3 + i * 2) * 12; if (x < view.x || x > view.x + W || y < view.y || y > view.y + H) continue; var open = Math.sin(t * 16 + i) > 0, c = ['#ffffff', '#ffd257', '#ff9ad0', '#9cc4f5'][i % 4]; K.px(g, x, y, 1, 3, INK); if (open) { K.px(g, x - 3, y - 1, 3, 3, c); K.px(g, x + 1, y - 1, 3, 3, c); } else { K.px(g, x - 1, y - 2, 1, 3, c); K.px(g, x + 1, y - 2, 1, 3, c); } }
    }
    function shadow(x, y, r) { g.globalAlpha = 0.3; K.px(g, x - r, y - 1, r * 2, 3, INK); K.px(g, x - r + 2, y + 2, r * 2 - 4, 1, INK); g.globalAlpha = 1; }
    function mark(m) {
      var x = m.x * TILE + 12, y = m.y * TILE - 34 - ({ crane: 10, exit: 26, flip: 2, arcade: 6, desk: 0, shop: 4, about: 2, bba: 4, macc: 8, cage: 18 }[m.id] || 0) - Math.abs(Math.sin(t * 3 + m.x)) * 3;
      if (m.id !== 'exit' && m.id !== 'cage' && (m.job ? S.jobs[m.id] : S.seen[m.id])) return;
      K.px(g, x - 3, y - 1, 7, 13, INK); K.px(g, x - 2, y, 5, 11, m.job ? '#ffc93c' : '#ffffff'); K.px(g, x - 1, y + 2, 3, 4, m.job ? '#9c2a2e' : '#3f73c4'); K.px(g, x - 1, y + 8, 3, 1, m.job ? '#9c2a2e' : '#3f73c4');
    }
    /* four things that come back to haunt a job */
    function spook(c, q) {
      var x = Math.round(q.x), y = Math.round(q.y - 3 + Math.sin(t * 3 + c.n) * 2), i, inks = [['#fff6d8', '#e3cf96'], ['#dcebff', '#a3bfe8'], ['#fffaf0', '#d8cbb8'], ['#ecdcff', '#b99be0']][c.n], d = c.dx ? q.back ? -1 : 1 : 0;
      shadow(x, Math.round(q.y) + 2, 8); g.globalAlpha = 0.93;
      for (i = 0; i < 20; i++) { var h = i < 8 ? Math.round(Math.sqrt(64 - (8 - i) * (8 - i)) * 1.15) : 9; K.px(g, x - h - 1, y - 27 + i, h * 2 + 2, 1, INK); if (i) { K.px(g, x - h, y - 27 + i, h * 2, 1, inks[0]); K.px(g, x + h - 3, y - 27 + i, 3, 1, inks[1]); } }
      for (i = -9; i < 9; i++) { var n = 2 + Math.round(Math.sin(i * 1.1 + t * 6) * 1.6 + 1); K.px(g, x + i, y - 7, 1, n, i > 5 ? inks[1] : inks[0]); K.px(g, x + i, y - 7 + n, 1, 1, INK); }
      g.globalAlpha = 1; var blink = (t + c.n) % 3.3 > 3.1; [-5, 2].forEach(function (e) { K.px(g, x + e + d * 2, y - 20 + (blink ? 2 : 0), 3, blink ? 1 : 5, INK); if (!blink) K.px(g, x + e + d * 2, y - 20, 1, 2, '#ffffff'); }); K.px(g, x - 7 + d * 2, y - 15, 2, 1, '#ffb0a8'); K.px(g, x + 5 + d * 2, y - 15, 2, 1, '#ffb0a8'); K.px(g, x - 1 + d * 2, y - 14, 2, 2, INK);
      /* what it is still carrying */
      if (c.n === 0) { box(g, x - 5, y - 11, 10, 9, '#ffffff', 0, '#cfd8e6'); K.px(g, x - 3, y - 9, 6, 1, '#8d99b3'); K.px(g, x - 3, y - 5, 6, 1, '#ff4d45'); K.px(g, x - 3, y - 7, 1, 1, '#ff4d45'); }
      if (c.n === 1) { box(g, x - 5, y - 11, 10, 9, '#ffffff', 0, '#cfd8e6'); K.px(g, x - 5, y - 11, 10, 3, '#d8453b'); K.px(g, x - 1, y - 7, 1, 1, INK); K.px(g, x - 2, y - 6, 4, 1, '#d8453b'); K.px(g, x, y - 5, 1, 2, '#d8453b'); }
      if (c.n === 2) { box(g, x - 4, y - 12, 8, 10, '#ffffff', 0, '#cfd8e6'); [0, 2, 4].forEach(function (k) { K.px(g, x - 2, y - 10 + k, 3, 1, '#8d99b3'); K.px(g, x + 2, y - 10 + k, 1, 1, '#8d99b3'); }); }
      if (c.n === 3) { K.px(g, x - 3, y - 12, 7, 8, INK); K.px(g, x - 2, y - 11, 5, 5, Math.sin(t * 5) > 0 ? '#ffe66b' : '#fff3c2'); K.px(g, x - 1, y - 6, 3, 2, '#8d99b3'); }
    }
    function me() {
      if (P.safe > 0 && P.safe < 8 && t * 12 % 2 < 1 && !calm()) return;
      var v = P.dir === 'up' ? 'back' : P.dir === 'down' ? 'front' : 'side', n = P.moving ? (P.walk | 0) % 8 : v === 'front' && t % 3.4 > 3.25 ? 10 : Math.sin(t * 2.6) > 0 ? 9 : 8, x = Math.round(P.x), y = Math.round(P.y) + 4;
      shadow(x, y - 1, 7);
      if (P.dir === 'right') { g.save(); g.translate(x, 0); g.scale(-1, 1); g.drawImage(skins[v][n], -FX, y - FY); g.restore(); } else g.drawImage(skins[v][n], x - FX, y - FY);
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
       The work: three games in each zone
       ===================================================== */
    /* the first job in a zone starts with a question from whoever is running it */
    function work(m) {
      var q = ASKS[m.z];
      if (S.asked[m.z] !== undefined) { PLAY[m.id](m); return; }
      board({ name: 'First, a question', title: q[0] });
      var l = portrait(FOLKS[[0, 1, 3][m.z]], m.z); add(text('"' + q[1] + '"', { w: panel.w, ink: '#ffffff' }));
      var all = list(); shuffle(q[2].slice()).forEach(function (o) {
        all.appendChild(line(o[0], function () {
          S.asked[m.z] = o[1]; Sound.play(o[1] === 2 ? 'ok' : o[1] ? 'move' : 'bad'); l.mood = o[1]; all.remove(); add(text(o[2], { w: panel.w, ink: ['#ff8a80', GOLD, '#8fe3b0'][o[1]] })); add(button('GET TO WORK', function () { Sound.play('ok'); PLAY[m.id](m); }, 'red')); focus();
        }));
      }); focus($('.gm-line', all));
    }
    function portrait(who0, z) {
      var l = screen(Math.min(panel.w, 150), 44), o = { mood: -1 }, u = 0; add(l.c);
      panel.tick = function (dt) { u += dt; yard(l.g, l.w, 44, 36, z); K.man(l.g, l.w / 2, 42, who0, { view: 'front', head: o.mood === 0 ? 'shock' : u % 3 > 2.85 ? 'blink' : 'front', bob: Math.sin(u * 2.6) > 0 ? -1 : 0, over: o.mood === 2, hands: o.mood === 2 ? [[-10, -25], [10, -25]] : [[-8, -9], [u < 2 ? 11 : 8, u < 2 ? -20 + Math.round(Math.sin(u * 9) * 2) : -9]], bend: [-2, 2] }); };
      return o;
    }
    /* sky, a hedge and the ground: the back of every scene */
    function yard(q, w, h, floor, z) {
      var i; for (i = 0; i < 6; i++) K.px(q, 0, i * floor / 6, w, floor / 6 + 1, ['#7fbdf0', '#8fc7f3', '#a2d1f6', '#b6dcf8', '#cbe7fa', '#def1fb'][i]);
      K.px(q, w * 0.12, floor * 0.2, 22, 4, '#ffffff'); K.px(q, w * 0.12 + 5, floor * 0.2 - 3, 11, 3, '#ffffff'); K.px(q, w * 0.72, floor * 0.34, 18, 3, '#ffffff'); K.px(q, w * 0.72 + 4, floor * 0.34 - 2, 8, 2, '#ffffff');
      for (i = 0; i < w; i += 3) { var k = 11 + Math.round(K.hash(i) * 3); K.px(q, i, floor - k, 3, k, '#277038'); K.px(q, i, floor - k, 2, 2, '#5cb648'); K.px(q, i + 1, floor - k + 5, 2, 1, '#3f9a3f'); }
      K.px(q, 0, floor, w, h - floor, ['#c59a68', '#b98450', '#a9b1c4'][z] || '#86c255'); K.px(q, 0, floor, w, 1, ['#e0b987', '#d6a76f', '#d0d6e2'][z] || '#a9dc72');
    }
    function finishJob(m, best) {
      var first = !S.jobs[m.id]; S.jobs[m.id] = 1; if (best) S.best[m.id] = 1; way.at = -1;
      if (first && !left(m.z)) { note('THE GATE IS OPEN', ZONES[[1, 2, 4][m.z]].name + ' is next'); if (T.marks.every(function (n) { return n.z !== m.z || S.best[n.id]; })) award('z' + m.z); if ([0, 1, 2].every(function (z) { return S.asked[z] === 2; })) award('judge'); }
      hud(); save();
    }
    function result(m, head, body, best, again) {
      Sound.play('win'); finishJob(m, best);
      board({ name: head, title: head, fixed: true });
      party(); add(text(body + (best ? ' ~' : ''), { w: panel.w, ink: best ? GOLD : '#f5efe0' })); add(text(m.fact, { w: panel.w, ink: '#ffffff' }));
      var n = left(m.z); add(text(n ? n + (n === 1 ? ' job' : ' jobs') + ' left before the gate opens.' : 'All three done. The gate is open.', { w: panel.w, ink: '#8fe3b0' }));
      add(row([button('KEEP GOING', function () { Sound.play('ok'); shut(); }, 'red'), button('AGAIN', again, 'dim')])); focus();
    }
    function party() {
      var l = screen(Math.min(panel.w, 150), 52), p = panel, u = 0; add(l.c);
      p.tick = function (dt) {
        u += dt; K.px(l.g, 0, 0, l.w, 52, '#1b2466'); K.px(l.g, 0, 44, l.w, 8, '#6ca34a'); K.px(l.g, 0, 44, l.w, 1, '#9bcf64');
        var j = Math.abs(Math.sin(u * 5)) * 6; K.man(l.g, l.w / 2, 47 - j, ink(), { view: 'front', head: j > 4 ? 'shock' : 'front', over: true, hands: [[-10, -27 + Math.round(Math.sin(u * 16))], [10, -27 - Math.round(Math.sin(u * 16))]], bend: [-3, 3] });
        for (var i = 0; i < 34; i++) { var y = (u * (22 + i % 5 * 7) + i * 37) % 60 - 6; K.px(l.g, K.hash(i) * l.w + Math.sin(u * 3 + i) * 3, y, 2, 1 + i % 2, ['#ffd257', '#ff8a80', '#8fe3b0', '#9cc4f5', '#ffffff'][i % 5]); }
      };
    }
    function story(m) {
      board({ name: m.story[0] }); var l = screen(Math.min(panel.w, 150), 62), n = 0; add(l.c);
      panel.tick = function (dt) { n += dt; yard(l.g, l.w, 62, 44, m.z); K.px(l.g, 0, 44, l.w, 18, m.z === 3 ? '#cbb8dd' : '#e2d8c4'); K.px(l.g, 0, 44, l.w, 1, '#ffffff'); ART[m.art](l.g, l.w >> 1, 57, n, 0); };
      add(big(wide(m.story[0]) * 2 < panel.w ? m.story[0] : m.name)); if (wide(m.story[0]) * 2 >= panel.w) add(text(m.story[0], { w: panel.w, ink: '#ffffff' }));
      add(text(m.story[1], { w: panel.w, ink: GOLD })); add(text(m.story[2], { w: panel.w })); add(button('KEEP GOING', function () { Sound.play('ok'); shut(); }, 'red')); focus();
    }

    var PLAY = {
      nail: function (m) {
        var l, u = 0, n = 0, perfect = 0, swing = -1, depth = [0, 0, 0], wideArea = 0.13, msg, hitB, tries = 0;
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
          yard(q, w, 84, 62, 0);
          var bx = (w >> 1) + 2; box(q, bx, 40, 52, 8, '#d79a58', '#f0bd80', '#a8683a'); K.px(q, bx + 4, 49, 4, 18, '#8f541c'); K.px(q, bx + 44, 49, 4, 18, '#8f541c');
          for (i = 0; i < 3; i++) { var y = Math.round(28 + depth[i] * 10), x = bx + 9 + i * 16; K.px(q, x - 2, y, 6, 3, INK); K.px(q, x - 1, y + 1, 4, 1, '#ffffff'); if (y < 37) K.px(q, x, y + 2, 2, 38 - y, '#aab4c8'); }
          var k = swing < 0 ? 0 : swing < 0.13 ? swing / 0.13 : Math.max(0, 1 - (swing - 0.13) / 0.3), at = bx + 9 + Math.min(n, 2) * 16;
          q.save(); q.translate(at - 22, 0); q.scale(-1, 1); K.man(q, 0, 68, ink(), { view: 'side', lean: Math.round(1 - k * 3), hands: [[Math.round(-2 - k * 9), Math.round(-29 + k * 6)], [-5, -13]], bend: [-2, 2], hammer: [0, 1 - k * 2.6] }); q.restore();
          var gx = 10, gw = w - 20, c = wideArea; box(q, gx, 73, gw, 7, '#c94c47'); K.px(q, gx + gw * (0.5 - c * 1.6), 73, gw * c * 3.2, 7, '#ffc93c'); K.px(q, gx + gw * (0.5 - c * 0.5), 73, gw * c, 7, '#4dc98a'); x = gx + needle() * gw; K.px(q, x - 2, 70, 5, 13, INK); K.px(q, x - 1, 71, 3, 11, '#ffffff');
        };
      },
      /* ---- fill two forms to the string line ---- */
      pour: function (m) {
        var l, w, u = 0, n = 0, full = 0, on = false, wait = 0, spills = 0, msg, goal = [0.62, 0.76];
        board({ name: 'Pour the footings', title: 'POUR IT' }); l = screen(Math.min(panel.w, 160), 84); w = l.w; add(l.c); msg = add(text('Hold to pour. Let go at the string line.', { w: panel.w })); focus(add(holder('HOLD TO POUR', hold, 'red')));
        function hold(v) {
          if (wait || n > 1) return; if (v) { if (!on) Sound.play('open'); on = true; return; } if (!on) return; on = false;
          var d = full - goal[n]; if (Math.abs(d) < 0.07) { Sound.play('ok'); msg.set(Math.abs(d) < 0.03 ? 'Right on the line!' : 'Close enough to screed.', '#8fe3b0'); wait = 0.8; } else if (d > 0) spill(); else msg.set('A little more.', GOLD);
        }
        function spill() { on = false; spills++; Sound.play('bad'); msg.set('Too much. Scrape it out and go again.', '#ff8a80'); wait = -0.8; }
        panel.hold = hold;
        panel.tick = function (dt) {
          u += dt; if (on) { full += dt * (0.34 + n * 0.12); if (full >= 1) spill(); }
          if (wait > 0) { wait -= dt; if (wait <= 0) { wait = 0; if (++n > 1) { result(m, 'POURED', 'Two footings, ' + (spills ? spills + (spills === 1 ? ' spill.' : ' spills.') : 'no spills.'), !spills, function () { PLAY.pour(m); }); return; } full = 0; msg.set('One more. This one fills faster.'); } }
          if (wait < 0) { wait += dt; full = Math.max(0, full - dt * 1.5); if (wait >= 0) { wait = 0; full = 0; } }
          var q = l.g, i, half = n ? 20 : 28, cx = (w >> 1) + 6, deep = 34, top = 44; yard(q, w, 84, 38, 0); K.px(q, 0, 39, w, 45, '#a8763f'); for (i = 0; i < 40; i++) K.px(q, K.hash(i) * w, 41 + K.hash(i + 0.3) * 40, 3, 1, i % 2 ? '#8f6132' : '#c08a52');
          K.px(q, cx - half - 1, top - 4, half * 2 + 2, deep + 5, INK); K.px(q, cx - half, top - 4, half * 2, deep + 4, '#5e4022'); var y = top + deep - full * deep; K.px(q, cx - half, y, half * 2, full * deep, '#b9b5ac'); if (full > 0.02) { K.px(q, cx - half, y, half * 2, 2, '#dedbd3'); for (i = 0; i < 9; i++) K.px(q, cx - half + 2 + K.hash(i) * (half * 2 - 5), y + 3 + K.hash(i + 0.5) * Math.max(0, full * deep - 5), 2, 1, '#8f8b82'); }
          [-half - 6, half].forEach(function (d) { box(q, cx + d, top - 8, 6, deep + 9, '#d79a58', '#f0bd80', '#a8683a'); }); [-half + 6, half - 8].forEach(function (d) { K.px(q, cx + d, y < top + 8 ? top + 8 : top + 8, 1, Math.max(0, y - top - 8), '#8f4a2c'); });
          var gy = Math.round(top + deep - goal[n] * deep); for (i = -half - 9; i < half + 9; i += 4) K.px(q, cx + i, gy, 3, 1, Math.floor(u * 3) % 2 ? '#ffe66b' : '#ffc93c'); K.px(q, cx + half + 8, gy - 2, 5, 5, INK); K.px(q, cx + half + 9, gy - 1, 3, 3, '#ff7a2c');
          for (i = 0; i < 18; i++) { K.px(q, cx + half + 22 - i * 2, 12 + i, 4, 5, INK); K.px(q, cx + half + 22 - i * 2, 13 + i, 4, 3, '#aeb8c9'); } box(q, w - 26, 4, 30, 18, '#ff9d4d', '#ffc08a', '#c9570f'); for (i = 0; i < 4; i++) K.px(q, w - 24 + (i * 8 + u * (on ? 22 : 5)) % 30, 5, 3, 16, '#ffffff');
          if (on) { var sx = cx + half - 14; K.px(q, sx, 30, 5, y - 30, '#b9b5ac'); K.px(q, sx + 1, 30, 1, y - 30, '#dedbd3'); for (i = 0; i < 4; i++) K.px(q, sx - 4 + K.hash(i + Math.floor(u * 12)) * 12, y - 3 + i % 3, 2, 2, '#c9c5bc'); }
          if (wait < 0) for (i = 0; i < 8; i++) K.px(q, cx - half - 10 + K.hash(i) * (half * 2 + 20), top - 9 - Math.sin((wait + 0.8) * 4) * 10 * K.hash(i + 0.2), 3, 2, '#b9b5ac');
          K.man(q, cx - half - 21, 41, ink(), { view: 'side', flip: 0, lean: on ? 1 : 0, hands: [[-9, on ? -18 : -9], [4, -12]], bend: [-2, 2] });
        };
      },
      /* ---- keep the bubble between the lines for three seconds ---- */
      crane: function (m) {
        var l, w, u = Math.random() * 6, x = 0.8, v = 0, got = 0, far = 0, push = 0, msg, said = '';
        board({ name: 'Level the beam', title: 'LEVEL IT' }); l = screen(Math.min(panel.w, 160), 88); w = l.w; add(l.c); msg = add(text('Hold the bubble between the lines.', { w: panel.w }));
        function side(d) { return holder(d < 0 ? '< TIP LEFT' : 'TIP RIGHT >', function (on) { push = on ? d : push === d ? 0 : push; }, d < 0 ? 'dim' : 'dim'); }
        var r = add(row([side(-1), side(1)])); focus(r.firstChild); panel.steer = function (dir, on) { var d = dir === 'left' ? -1 : dir === 'right' ? 1 : 0; if (d) push = on ? d : push === d ? 0 : push; };
        panel.tick = function (dt) {
          u += dt; v += (push * 3.4 + Math.sin(u * 1.7) * 0.8 + Math.sin(u * 2.9 + 1) * 0.6) * dt; v *= Math.exp(-dt * 2.4); x = clamp(x + v * dt, -1, 1); if (Math.abs(x) === 1) v = 0;
          var ok = Math.abs(x) < 0.24; if (ok) got += dt; else if (got > 0.4) far += dt; panel.lean = x; var s = ok ? 'Hold it there!' : x < 0 ? 'Too far left.' : 'Too far right.'; if (s !== said) { said = s; msg.set(s, ok ? '#8fe3b0' : GOLD); }
          var q = l.g, i, cx = w >> 1, y; yard(q, w, 88, 62, 0);
          [-46, 40].forEach(function (d) { box(q, cx + d, 42, 6, 24, '#8d99b3', '#dfe5ee', '#5d6a86'); K.px(q, cx + d - 2, 64, 10, 3, INK); });
          K.px(q, cx, 0, 1, 14, INK); K.px(q, cx - 3, 12, 7, 5, INK); K.px(q, cx - 2, 13, 5, 3, '#f7bf3f'); for (i = -30; i <= 30; i++) K.px(q, cx + i, 16 + Math.abs(i) * 0.55 + i * x * 0.12, 1, 1, INK);
          for (i = -50; i <= 50; i++) { y = Math.round(34 + i * x * 0.13); K.px(q, cx + i, y - 1, 1, 9, INK); K.px(q, cx + i, y, 1, 7, '#c0452c'); K.px(q, cx + i, y, 1, 2, '#ef7a5e'); K.px(q, cx + i, y + 5, 1, 2, '#8f2f1e'); if ((i + 50) % 12 === 5) K.px(q, cx + i, y + 3, 2, 1, '#ffd2c2'); }
          box(q, cx - 58, 70, 116, 13, '#f7bf3f', '#fff0ae', '#c47a17'); K.px(q, cx - 47, 72, 94, 9, INK); K.px(q, cx - 46, 73, 92, 7, '#b6dc3c'); K.px(q, cx - 46, 73, 92, 2, '#d9f26a'); K.px(q, cx - 13, 72, 1, 9, INK); K.px(q, cx + 12, 72, 1, 9, INK);
          y = Math.round(cx + x * 38); K.px(q, y - 7, 74, 14, 5, '#f7ffe0'); K.px(q, y - 6, 73, 12, 7, '#f7ffe0'); K.px(q, y - 4, 74, 4, 1, '#ffffff'); K.px(q, y - 6, 79, 12, 1, '#93b52c');
          K.px(q, cx - 50, 85, 100, 2, '#7a5a34'); K.px(q, cx - 50, 85, 100 * clamp(got / 3, 0, 1), 2, '#4dc98a');
          if (got >= 3) result(m, 'DEAD LEVEL', far < 0.6 ? 'Set it, checked it, walked away.' : 'Level, after some wobble.', far < 0.6, function () { PLAY.crane(m); });
        };
      },
      /* ---- who gets the call? ---- */
      punch: function (m) {
        var calls = shuffle([['The kitchen faucet drips.', 'PLUMBER', 0], ['The porch light flickers.', 'ELECTRICIAN', 1], ['Shingles are in the yard.', 'ROOFER', 2], ['The hallway wall is scuffed.', 'PAINTER', 3]]), n = 0, miss = 0, fixed = {}, u = 0;
        (function next() {
          board({ name: 'Punch list, call ' + (n + 1) + ' of 4', title: 'CALL ' + (n + 1) + ' OF 4' }); var l = screen(Math.min(panel.w, 160), 70), at = [[-29, 48], [47, 40], [6, 17], [18, 44]][calls[n][2]]; add(l.c);
          panel.tick = function (dt) { u += dt; home0(l.g, l.w, u, fixed); var p = at, k = Math.round(Math.sin(u * 7) * 2), x = (l.w >> 1) + p[0]; if (fixed[calls[n] && calls[n][2]]) return; K.px(l.g, x - 3, p[1] - 17 + k, 7, 6, INK); K.px(l.g, x - 5, p[1] - 12 + k, 11, 2, INK); for (var i = 0; i < 5; i++) K.px(l.g, x - 4 + i, p[1] - 11 + i + k, 9 - i * 2, 1, INK); K.px(l.g, x - 2, p[1] - 16 + k, 5, 5, '#ff4d45'); K.px(l.g, x - 3, p[1] - 11 + k, 7, 1, '#ff4d45'); K.px(l.g, x - 1, p[1] - 10 + k, 3, 1, '#ff4d45'); };
          var msg = add(text(calls[n][0] + ' Who do you send?', { w: panel.w, ink: '#ffffff' })), all = list(true), busy = false;
          ['PLUMBER', 'ELECTRICIAN', 'ROOFER', 'PAINTER'].forEach(function (who0) { all.appendChild(line(who0, function (b) { if (busy) return; if (who0 !== calls[n][1]) { miss++; Sound.play('bad'); b.classList.add('no'); msg.set('Not their trade. Try another.', '#ff8a80'); return; } busy = true; b.classList.add('ok'); fixed[calls[n][2]] = 1; Sound.play('ok'); msg.set('Fixed. Homeowner happy.', '#8fe3b0'); soon(function () { n++; if (n < 4) next(); else result(m, 'LIST CLOSED', miss ? 'Four calls closed, ' + miss + (miss === 1 ? ' wrong number.' : ' wrong numbers.') : 'Four calls closed, right trade every time.', !miss, function () { PLAY.punch(m); }); }, 650); }, 76)); });
          focus($('.gm-line', all));
        })();
      },
      /* ---- put the build in order, and watch it go up ---- */
      plan: function (m) {
        var steps = [['PULL PERMIT', 'Nothing starts without it.'], ['FOUNDATION', 'Everything sits on this.'], ['FRAME WALLS', 'Now it looks like a house.'], ['WIRES, PIPES', 'Before the walls close up.'], ['DRYWALL', 'Only after inspection.'], ['PAINT, KEYS', 'Welcome home.']], n = 0, wrong = 0, msg, all, u = 0, l;
        board({ name: 'Build the schedule', title: 'THE SCHEDULE' }); l = screen(Math.min(panel.w, 160), 56); add(l.c); msg = add(text('Tap the work in the order it gets built.', { w: panel.w })); all = list(true);
        panel.tick = function (dt) { u += dt; lot(l.g, l.w, n, u); };
        shuffle([0, 1, 2, 3, 4, 5]).forEach(function (i) { var b = line(steps[i][0], function () { if (i < n) return; if (i !== n) { wrong++; Sound.play('bad'); b.classList.add('no'); setTimeout(function () { b.classList.remove('no'); }, 350); msg.set('Not yet. Something has to come first.', '#ff8a80'); return; } n++; Sound.play(n === 2 ? 'thud' : 'ok'); b.classList.add('ok'); msg.set(n + '. ' + steps[i][1], '#8fe3b0'); if (n === 6) soon(function () { result(m, 'ON SCHEDULE', wrong ? 'Built, with ' + wrong + (wrong === 1 ? ' change order.' : ' change orders.') : 'Every trade in order. Nobody waited on anybody.', !wrong, function () { PLAY.plan(m); }); }, 900); }, 76); b.dataset.i = i; all.appendChild(b); });
        focus($('.gm-line', all));
      },
      /* ---- pick the lines that add up to the budget ---- */
      bid: function (m) {
        var items = shuffle([['FRAMING', 18400, '#d79a58'], ['ROOFING', 9600, '#c94c47'], ['WINDOWS', 7200, '#6fb0ea'], ['PAINT', 4800, '#c9a2ff'], ['FLOORING', 6400, '#8f6132'], ['CABINETS', 11500, '#4a9147']]), goal = items[0][1] + items[2][1] + items[4][1], on = {}, tries = 0, done = false, l, msg, all, money = function (n) { return '$' + n.toLocaleString('en-US'); };
        board({ name: 'Price the job', title: 'PRICE THE JOB' }); l = screen(Math.min(panel.w, 166), 33); add(l.c); msg = add(text('Pick three lines that land on the budget exactly.', { w: panel.w })); all = list(true);
        function sum() { return items.reduce(function (n, q, i) { return n + (on[i] ? q[1] : 0); }, 0); }
        function show() {
          var q = l.g, w = l.w, x = 4, k = (w - 8) / (goal * 1.25), n = sum(); K.px(q, 0, 0, w, 33, '#120c2c'); say(q, 'BUDGET ' + money(goal), 4, 3, GOLD); var s = money(n); say(q, s, w - 4 - wide(s), 3, n > goal ? '#ff8a80' : n === goal ? '#8fe3b0' : '#ffffff');
          K.px(q, 4, 14, w - 8, 16, '#2a2140'); items.forEach(function (r, i) { if (!on[i]) return; var h = r[1] * k; K.px(q, x, 15, h, 14, r[2]); K.px(q, x, 15, h, 2, K.mix(r[2], '#ffffff', 0.45)); K.px(q, x + h - 1, 15, 1, 14, INK); x += h; }); var gx = 4 + goal * k; K.px(q, gx - 1, 12, 3, 20, INK); K.px(q, gx, 13, 1, 18, '#ffffff');
          if (!n) return; if (n === goal) { done = true; Sound.play('ok'); msg.set('To the dollar.', '#8fe3b0'); soon(function () { result(m, 'ON BUDGET', 'The job is priced at ' + money(goal) + '.', tries < 2, function () { PLAY.bid(m); }); }, 900); } else if (n > goal) { tries++; Sound.play('bad'); msg.set(money(n - goal) + ' over. Take something out.', '#ff8a80'); } else msg.set(money(goal - n) + ' to go.', '#ffffff');
        }
        items.map(function (q, i) { return i; }).sort(function (a, b) { return items[a][0] < items[b][0] ? -1 : 1; }).forEach(function (i) { var b = line(items[i][0] + '\n' + money(items[i][1]), function () { if (done) return; on[i] = !on[i]; b.setAttribute('aria-pressed', on[i]); b.classList.toggle('on', on[i]); Sound.play('move'); show(); }, 76); b.setAttribute('aria-pressed', 'false'); b.want = i === 0 || i === 2 || i === 4; all.appendChild(b); });
        show(); focus($('.gm-line', all));
      },
      /* ---- the W-2 on the left, the return on the right ---- */
      tax: function (m) {
        var pages = [[['WAGES', '48,350'], ['FEDERAL WITHHELD', '4,210'], ['SOCIAL SECURITY', '48,350'], ['STATE WAGES', '48,350']], [['WAGES', '36,940'], ['FEDERAL WITHHELD', '2,875'], ['MEDICARE WAGES', '37,460'], ['DEPENDENT CARE', '1,520']]], n = 0, wrong = 0;
        function twist(v) { var d = v.split(''), k = []; d.forEach(function (c, i) { if (i > 1 && c !== ',' && d[i - 1] !== ',' && d[i - 1] !== c) k.push(i); }); var i = k[Math.floor(Math.random() * k.length)], s = d[i]; d[i] = d[i - 1]; d[i - 1] = s; return d.join(''); }
        (function page() {
          var bad = Math.floor(Math.random() * 4), msg, all, done = false; board({ name: 'Check the return, ' + (n + 1) + ' of 2', title: 'RETURN ' + (n + 1) + ' OF 2' }); msg = add(text('W-2 on the left, tax return on the right. Tap the line that does not match.', { w: panel.w })); all = list();
          pages[n].forEach(function (s, i) {
            var l = K.layer(Math.min(panel.w - 12, 150), 18), right = i === bad ? twist(s[1]) : s[1]; say(l.g, s[0], 0, 0, '#6a5a90'); say(l.g, s[1], 0, 10, INK); say(l.g, right, l.w - wide(right), 10, INK); for (var x = wide(s[1]) + 4; x < l.w - wide(right) - 4; x += 3) K.px(l.g, x, 15, 1, 1, '#b7a48a');
            var b = make('button', 'gm-line', [show(l), heard(s[0] + ': W-2 ' + s[1] + ', return ' + right)]); b.type = 'button'; b.right = i === bad;
            b.addEventListener('click', function () { if (done) return; if (i !== bad) { wrong++; Sound.play('bad'); b.classList.add('no'); msg.set('Those agree. Look again.', '#ff8a80'); return; } done = true; Sound.play('ok'); b.classList.add('ok'); msg.set('Two digits swapped. Good catch.', '#8fe3b0'); soon(function () { n++; if (n < 2) page(); else result(m, 'RETURN READY', wrong ? 'Both errors found.' : 'Both errors, found on sight.', !wrong, function () { PLAY.tax(m); }); }, 850); });
            all.appendChild(b);
          }); focus($('.gm-line', all));
        })();
      },
      /* ---- which receipt backs up the ledger? ---- */
      tie: function (m) {
        var pages = [['LUMBER', 'MAR 3', 1284.5], ['PERMIT', 'APR 18', 465.2]], n = 0, wrong = 0, cash = function (v) { return '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2 }); };
        (function page() {
          var p = pages[n], msg, all, done = false, l; board({ name: 'Match the receipt, ' + (n + 1) + ' of 2', title: 'ENTRY ' + (n + 1) + ' OF 2' }); l = screen(Math.min(panel.w, 166), 26); add(l.c); K.px(l.g, 0, 0, l.w, 26, '#e7f0dc'); K.px(l.g, 0, 11, l.w, 1, '#a9c79a'); K.px(l.g, 0, 23, l.w, 1, '#a9c79a'); K.px(l.g, 46, 0, 1, 26, '#e59a90'); K.px(l.g, l.w - 56, 12, 1, 14, '#e59a90'); say(l.g, 'DATE', 4, 2, '#5d7a50'); say(l.g, 'LEDGER ENTRY', 50, 2, '#5d7a50'); say(l.g, p[1], 4, 14, INK); say(l.g, p[0], 50, 14, INK); say(l.g, cash(p[2]), l.w - 4 - wide(cash(p[2])), 14, INK); l.c.removeAttribute('aria-hidden'); l.c.setAttribute('role', 'img'); l.c.setAttribute('aria-label', 'Ledger entry: ' + p[1] + ', ' + p[0] + ', ' + cash(p[2]));
          msg = add(text('Which receipt supports it?', { w: panel.w })); all = add(make('div', 'gm-cards three'));
          shuffle([[p[1], p[2], 1], [p[1].replace(/\d+/, function (d) { return +d + 10; }), p[2], 0, 'Right amount, wrong date.'], [p[1], n ? 456.2 : 1248.5, 0, 'Two digits are swapped.']]).forEach(function (r) {
            var w = 50, s = K.layer(w, 66), q = s.g, i; K.px(q, 1, 0, w - 2, 62, '#fffdf4'); for (i = 0; i < w; i += 6) { K.px(q, i + 1, 62, 4, 1, '#fffdf4'); K.px(q, i + 2, 63, 2, 1, '#fffdf4'); } say(q, 'RECEIPT', w / 2 + 1, 4, '#8d99b3', 0, 1); for (i = 5; i < w - 5; i += 3) { K.px(q, i, 14, 2, 1, '#c9c2b0'); K.px(q, i, 42, 2, 1, '#c9c2b0'); } say(q, p[0], w / 2, 19, INK, 0, 1); say(q, r[0], w / 2, 30, '#c94c47', 0, 1); say(q, cash(r[1]), w / 2, 49, INK, 0, 1);
            var b = make('button', 'gm-line slip', [show(s), heard('Receipt: ' + p[0] + ', ' + r[0] + ', ' + cash(r[1]))]); b.type = 'button'; b.right = r[2];
            b.addEventListener('click', function () { if (done) return; if (!r[2]) { wrong++; b.classList.add('no'); Sound.play('bad'); msg.set(r[3], '#ff8a80'); return; } done = true; b.classList.add('ok'); Sound.play('ok'); msg.set('That ties out.', '#8fe3b0'); soon(function () { n++; if (n < 2) page(); else result(m, 'IT TIES OUT', wrong ? 'Both entries supported.' : 'Both entries, first try.', !wrong, function () { PLAY.tie(m); }); }, 800); }); all.appendChild(b);
          }); focus($('.gm-line', all));
        })();
      },
      /* ---- the books say one number. Count the pallet ---- */
      count: function (m) {
        var n = 0, wrong = 0;
        (function page() {
          var back = [0, 1, 2, 3].map(function () { return 1 + Math.floor(Math.random() * 3); }), front = back.map(function (h) { return Math.floor(Math.random() * (h + 1)); }), all0 = back.concat(front).reduce(function (a, b) { return a + b; }), books = all0 + (Math.random() < 0.5 ? 2 : -1), l, msg, all, done = false;
          board({ name: 'Count the inventory, ' + (n + 1) + ' of 2', title: 'COUNT ' + (n + 1) + ' OF 2' }); l = screen(Math.min(panel.w, 160), 78); add(l.c); msg = add(text('The books say ' + books + ' boxes. How many are really there?', { w: panel.w, ink: '#ffffff' })); all = add(make('div', 'gm-cards four'));
          panel.tick = function () {
            var q = l.g, w = l.w, i, k, x0 = (w >> 1) - 46; K.px(q, 0, 0, w, 78, '#8a93ab'); for (i = 0; i < w; i += 16) { K.px(q, i, 0, 1, 50, '#7a839b'); K.px(q, i + 1, 0, 1, 50, '#9aa3b9'); } K.px(q, 0, 50, w, 28, '#b9b2a4'); K.px(q, 0, 50, w, 1, '#d9d2c4');
            K.px(q, x0 - 8, 68, 98, 7, INK); K.px(q, x0 - 7, 69, 96, 2, '#c98a35'); [0, 44, 88].forEach(function (d) { K.px(q, x0 - 7 + d, 71, 8, 3, '#8f541c'); });
            [[back, 9, -8], [front, 0, 0]].forEach(function (r) { r[0].forEach(function (h, c) { for (k = 0; k < h; k++) cube(q, x0 + c * 20 + r[1], 54 - k * 14 + r[2], (c + k) % 2); }); });
            if (!done) K.man(q, x0 - 22, 74, ink(), { view: 'side', flip: 1, hands: [[-6, -14], [-9, -16]], bend: [-2, -2] });
          };
          function cube(q, x, y, n0) { K.px(q, x - 1, y - 1, 20, 16, INK); K.px(q, x + 4, y - 6, 20, 1, INK); for (var i = 0; i < 5; i++) { K.px(q, x + i, y - 1 - i, 20, 1, INK); K.px(q, x + 19 + i, y - i - 1, 1, 16, INK); } K.px(q, x + 24, y - 5, 1, 15, INK); K.px(q, x, y, 18, 14, n0 ? '#c99556' : '#d6a566'); K.px(q, x, y, 18, 1, '#ecc58c'); K.px(q, x + 8, y, 3, 14, '#e9d6b0'); for (i = 0; i < 5; i++) { K.px(q, x + i + 1, y - 1 - i, 18, 1, '#f0cd96'); K.px(q, x + i + 9, y - 1 - i, 3, 1, '#fbeed2'); K.px(q, x + 19 + i, y - i, 1, 14, '#9a6a3a'); } }
          [all0, books, all0 + 1, all0 - 2].filter(function (v, i, a) { return a.indexOf(v) === i; }).concat(all0 + 3).slice(0, 4).sort(function (a, b) { return a - b; }).forEach(function (v) { var b = line(String(v), function () { if (done) return; if (v !== all0) { wrong++; b.classList.add('no'); Sound.play('bad'); msg.set(v === books ? 'That is what the books say. Count again.' : 'Not quite. Every stack goes to the floor.', '#ff8a80'); return; } done = true; b.classList.add('ok'); Sound.play('ok'); msg.set('The books were off by ' + Math.abs(all0 - books) + '. Good count.', '#8fe3b0'); soon(function () { n++; if (n < 2) page(); else result(m, 'ALL COUNTED', wrong ? 'Counted twice, both right.' : 'Both counts, first try.', !wrong, function () { PLAY.count(m); }); }, 1100); }, 24); b.right = v === all0; all.appendChild(b); });
          focus($('.gm-line', all));
        })();
      },
      /* ---- real projects, on shelves of three kinds ---- */
      arcade: function () {
        shelf('THE ARCADE', [
          { n: 'QUANTTRAINER', ink: '#ffd257', say: 'Quant interview games that score your decisions, not your luck.', url: 'https://luclo5.github.io/QuantTrainer/', play: dice, art: function (q, w, u) { for (var i = 0; i < 5; i++) pips(q, w / 2 - 50 + i * 22, 18 + Math.round(Math.sin(u * 4 + i) * 3), Math.floor(K.hash(i + Math.floor(u * 1.2) * 5) * 6) + 1); } },
          { n: 'LINKEDIN GP', ink: '#6fd0ff', say: 'A 3D racing game that turns a career into a race track. Promotions are launch ramps.', url: 'https://linkedin-gp.luclonsdale5.workers.dev', art: function (q, w, u) {
            var i, x, c = w >> 1; for (i = 0; i < 20; i++) K.px(q, 0, i, w, 1, i < 7 ? '#3a2a63' : i < 14 ? '#8c4f9c' : '#ee8d7c'); K.px(q, c - 8, 10, 16, 10, '#ffd79a'); K.px(q, 0, 20, w, 36, '#2f7d3c');
            for (i = 0; i < 36; i++) { x = Math.sin(u * 0.8) * (36 - i) * (36 - i) / 44; var z = 4 + i * 1.5, s = (260 / (i + 5) + u * 22) % 12 < 6; K.px(q, c + x - z - 3, 20 + i, z * 2 + 6, 1, s ? '#ffffff' : '#c94c47'); K.px(q, c + x - z, 20 + i, z * 2, 1, '#3a3f55'); if (s) K.px(q, c + x - 1, 20 + i, 2, 1, '#ffffff'); }
            x = c - 9 + Math.round(Math.sin(u * 0.8) * 5); K.px(q, x, 42, 18, 8, INK); K.px(q, x + 1, 43, 16, 4, '#3f7fd6'); K.px(q, x + 4, 39, 10, 4, INK); K.px(q, x + 5, 40, 8, 3, '#9cc4f5'); K.px(q, x + 1, 47, 3, 2, '#ff4d45'); K.px(q, x + 14, 47, 3, 2, '#ff4d45'); } },
          { n: 'LEVERAGED LARRY', ink: '#ff8a80', say: 'A cartoon finance channel starring the worst trader alive. Code draws and voices every episode.', url: 'https://github.com/LUCLO5/leveraged-larry', art: function (q, w, u) {
            for (var i = 0; i < 14; i++) { var y = i < 8 ? 34 - i * 3 : 10 + (i - 7) * 6, up = i < 8; if (i > (u * 5) % 20) break; K.px(q, 14 + i * 7, y - 3, 1, 14, up ? '#2f9e6a' : '#c94c47'); K.px(q, 13 + i * 7, y, 3, 8, up ? '#4dffa6' : '#ff5a4d'); }
            var shock = (u * 5) % 20 > 8; K.man(q, w - 22, 54, ink(), { view: 'front', head: shock ? 'shock' : 'front', over: shock, hands: shock ? [[-10, -26], [10, -26 + Math.round(Math.sin(u * 20))]] : [[-8, -9], [8, -9]], bend: [-2, 2] }); } }
        ]);
      },
      desk: function () {
        shelf('RESEARCH DESK', [
          { n: 'MOSAIC', ink: '#6fd0ff', say: 'An open-source research terminal. Prices, options, news and more for one ticker on one screen.', url: 'https://luclo5.github.io/mosaic/', art: function (q, w, u) { for (var i = 0; i < 28; i++) { var h = 12 + Math.sin(i * 0.5 + u) * 8 + K.hash(i + Math.floor(u * 2)) * 10; K.px(q, i * w / 28, 40 - h, 3, h, i % 3 ? '#2f9e6a' : '#c94c47'); K.px(q, i * w / 28 + 1, 36 - h, 1, h + 8, '#9cc4f5'); } } },
          { n: 'YIELD', ink: '#4dffa6', say: 'Scans prediction markets for near-certain outcomes and shows what a stake would really earn.', url: 'https://luclo5.github.io/yield/', art: function (q, w, u) { for (var i = 0; i < 7; i++) { var v = Math.min(1, 0.55 + i * 0.07 + Math.sin(u + i) * 0.02); K.px(q, 12, 6 + i * 6, w - 24, 3, '#1d2b2a'); K.px(q, 12, 6 + i * 6, (w - 24) * v, 3, i === 6 ? '#fff3a8' : '#4dffa6'); } } },
          { n: 'ATOM8N', ink: '#c9a2ff', say: 'Tests futures strategies and throws out the ones that only look good. So far: 23 tested, none passed.', url: 'https://github.com/LUCLO5/atom8n', art: crash, top: 1 }
        ]);
      },
      shop: function () {
        shelf('THE WORKSHOP', [
          { n: 'OPTIMIZE', ink: '#4dffa6', say: 'One daily score out of 100, inside Claude, from sleep and training data, food, work hours and family time.', url: 'https://github.com/LUCLO5/Optimize', art: function (q, w, u) { var c = w >> 1, s = Math.min(87, Math.floor(u % 5 * 50)), i, a; for (i = 0; i < 90; i++) { a = Math.PI * (1 + i / 89); K.px(q, c + Math.cos(a) * 32 - 1, 42 + Math.sin(a) * 32 - 1, 4, 4, i / 90 * 100 < s ? i < 30 ? '#ff8a80' : i < 60 ? '#ffd257' : '#4dffa6' : '#26304e'); } var n = twice(word(String(s), '#ffffff')); q.drawImage(n.c, Math.round(c - n.w / 2), 26); } },
          { n: 'NEXUS', ink: '#ff9ad0', say: 'Maps your professional network. Drop in a connections file and explore the people and companies in it.', url: 'https://luclo5.github.io/NEXUS/', art: function (q, w, u) { var p = [], i, k; for (i = 0; i < 13; i++) { var a = i * 2.4 + u * 0.12, r = 5 + i * 1.7; p.push([w / 2 + Math.cos(a) * r * 2, 27 + Math.sin(a) * r * 0.9]); } p.forEach(function (o, i) { [Math.floor(i / 2), Math.floor(i / 3)].forEach(function (j) { for (k = 0; k < 24; k++) K.px(q, o[0] + (p[j][0] - o[0]) * k / 24, o[1] + (p[j][1] - o[1]) * k / 24, 1, 1, '#4a4a80'); }); }); p.forEach(function (o, i) { var s = i ? 4 : 7; K.px(q, o[0] - s / 2 - 1, o[1] - s / 2 - 1, s + 2, s + 2, INK); K.px(q, o[0] - s / 2, o[1] - s / 2, s, s, ['#ff9ad0', '#9cc4f5', '#ffd257'][i % 3]); }); } },
          { n: 'AUTOLEARN', ink: '#9cc4f5', say: 'A template that has an AI log its mistakes, then read them before it answers again.', url: 'https://github.com/LUCLO5/Autolearn', art: function (q, w, u) { var n = Math.floor(u * 1.5) % 6, i; box(q, (w >> 1) - 38, 5, 76, 40, '#fffaf0', 0, '#d8cdb6'); for (i = 0; i < 6; i++) { var y = 9 + i * 6; K.px(q, (w >> 1) - 24, y + 1, 34 + i * 7 % 17, 2, i <= n ? '#6d7689' : '#e0d8c8'); if (i < n) { K.px(q, (w >> 1) - 33, y + 2, 2, 2, '#2f9e6a'); K.px(q, (w >> 1) - 31, y, 2, 3, '#2f9e6a'); } else if (i === n) K.px(q, (w >> 1) - 33, y, 4, 4, '#c94c47'); } } },
          { n: 'SHOP INVENTORY', ink: '#ffb877', say: 'Scans tools and materials in and out for a custom home builder, and shows which job they are on.', art: function (q, w, u) { var i, x; [14, 32, 48].forEach(function (y) { K.px(q, 10, y, w - 20, 2, '#8f541c'); }); for (i = 0; i < 18; i++) { x = 14 + i % 6 * ((w - 32) / 6); var y = [14, 32, 48][i / 6 | 0]; if (K.hash(i + 3) > 0.75) continue; box(q, Math.round(x), y - 10, 12, 9, ['#d6a566', '#c94c47', '#3f7fd6', '#f7bf3f'][i * 7 % 4]); K.px(q, Math.round(x) + 3, y - 6, 6, 2, '#ffffff'); } K.px(q, 12 + (Math.sin(u * 1.4) + 1) / 2 * (w - 26), 2, 1, 47, '#ff4d45'); } },
          { n: 'POOL WEBSITE', ink: '#6fd0ff', say: 'A website for a commercial pool builder in Arizona.', url: 'https://luclo5.github.io/HydroCon/', art: function (q, w, u) { K.px(q, 0, 0, w, 20, '#ffcf8f'); K.px(q, w - 34, 4, 12, 12, '#fff3a8'); K.px(q, 0, 16, w, 40, '#e8dec8'); K.px(q, 11, 21, w - 22, 28, '#ffffff'); K.px(q, 13, 23, w - 26, 24, '#3a9ad6'); for (var y = 0; y < 24; y += 3) for (var x = 0; x < w - 30; x += 11) K.px(q, 14 + x + (Math.sin(u * 2 + y + x * 0.3) + 1) * 3, 24 + y, 5, 1, '#8fd6ff'); [20, 28, 36].forEach(function (y) { if (y > 22) for (var i = 14; i < w - 16; i += 6) K.px(q, i, y + 2, 3, 2, i % 12 < 6 ? '#ff5a4d' : '#ffffff'); }); [6, 10].forEach(function (d) { K.px(q, 18 + d, 14, 1, 14, '#aab4c8'); }); } },
          { n: 'PEPTIDE CALCULATOR', ink: '#c9a2ff', say: 'Works out reconstitution math on a live syringe diagram. Not medical advice.', url: 'https://luclo5.github.io/peptidecalculator/', art: function (q, w, u) { var x = (w >> 1) - 46, f = Math.round((Math.sin(u) + 1) * 28) + 6, i; K.px(q, x - 1, 17, 72, 18, '#9cc4f5'); K.px(q, x, 18, 70, 16, '#17203a'); K.px(q, x, 18, f, 16, '#6fd0ff'); K.px(q, x, 18, f, 2, '#c8ecff'); for (i = 0; i < 14; i++) K.px(q, x + i * 5, 18, 1, i % 2 ? 4 : 7, '#ffffff'); K.px(q, x + f, 18, 3, 16, '#ffffff'); K.px(q, x + f, 25, 84 - f, 2, '#aab4c8'); K.px(q, x + 84, 18, 3, 16, '#aab4c8'); K.px(q, x - 6, 23, 6, 6, '#aab4c8'); K.px(q, x - 22, 25, 16, 1, '#dfe5ee'); } }
        ]);
      },
      about: function () {
        shelf('CLAUDE CASINO', [{ n: '', say: 'The casino behind this door is adapted from Claude Casino, a free-to-play casino that runs inside Claude. Blackjack, poker, roulette, craps and more against other players.', url: 'https://github.com/LUCLO5/ClaudeCasino', art: function (q, w, u) {
          room(q, w, 56, u); baize(q, w, 34, 22, '#1f7a4a'); sitter(q, (w >> 1) - 40, 46, 4, u, 0); sitter(q, w >> 1, 44, 1, u, 0); sitter(q, (w >> 1) + 40, 46, 5, u, 0); baize(q, w, 34, 22, '#1f7a4a'); [[1, 3], [13, 0], [12, 2], [11, 1], [10, 3]].forEach(function (c, i) { cardAt(q, (w >> 1) - 38 + i * 15, 36 - (Math.floor(u * 3) % 8 === i ? 2 : 0), { r: c[0], s: c[1] }); }); } }]);
      },
      flip: function () {
        var said = ['MEASURE TWICE', 'CUT ONCE', 'TRUST BUT VERIFY', 'SHOW YOUR WORK', 'KEEP BUILDING'], jolly = ['HAPPY HOLIDAYS', 'LET IT SNOW', 'WARM WISHES', 'PEACE ON EARTH'];
        var set = S.flip = S.flip || { c: 0, h: 0 }, n = 0, u = 0, l, snow = [], pile = [], plow = -1, tint, xmas, i;
        board({ name: 'The flipboard', title: 'FLIPBOARD' }); panel.box.classList.add('slim'); l = screen(panel.w, 58); add(l.c); for (i = 0; i < l.w; i++) pile[i] = 0; for (i = 0; i < 26; i++) snow.push([Math.random() * l.w, Math.random() * 58, 9 + Math.random() * 12]);
        function words() { return set.h ? jolly : said; }
        panel.tick = function (dt) {
          u += dt; var q = l.g, w = l.w, k = set.h ? XMAS : FLAPS[set.c]; K.px(q, 0, 0, w, 58, k.wall); K.px(q, 0, 0, w, 2, k.trim); K.px(q, 0, 56, w, 2, k.trim);
          if (set.h) for (i = 0; i < w; i += 9) K.px(q, i + 2, 3 + (i / 9 & 1), 3, 3, (i / 9 + Math.floor(u * 2)) % 4 < 1 ? '#ff5a4d' : (i / 9 + Math.floor(u * 2)) % 4 < 2 ? '#ffd257' : (i / 9) % 2 ? '#4dffa6' : '#6fd0ff');
          flaps(q, w / 2, 17, words()[n % words().length], u, k); if (!set.h) return;
          /* snow settles until a snowmobile comes through, as it does on the real board */
          snow.forEach(function (f) { if (!calm()) { f[1] += f[2] * dt; f[0] += Math.sin(u + f[2]) * 4 * dt; } var x = Math.floor((f[0] % w + w) % w); if (f[1] > 55 - pile[x]) { if (plow < 0) for (i = -3; i < 4; i++) if (pile[x + i] !== undefined) pile[x + i] = Math.min(9, pile[x + i] + (i > -2 && i < 2 ? 0.8 : 0.4)); f[0] = Math.random() * w; f[1] = 0; } K.px(q, x, f[1], f[2] > 15 ? 2 : 1, f[2] > 15 ? 2 : 1, '#ffffff'); });
          for (i = 0; i < w; i++) if (pile[i] >= 1) { K.px(q, i, 56 - pile[i], 1, pile[i], '#eaf4ff'); K.px(q, i, 56 - pile[i], 1, 1, '#ffffff'); }
          if (plow < 0 && pile.reduce(function (a, b) { return a + b; }, 0) > w * 4.5) plow = 0;
          if (plow >= 0) { plow += dt * 46; for (i = 0; i < Math.min(w, plow); i++) pile[i] = Math.min(pile[i], 0.5); var x = Math.round(plow) - 22; K.px(q, x, 52, 22, 3, INK); K.px(q, x + 1, 46, 17, 6, INK); K.px(q, x + 2, 47, 15, 4, '#c94c47'); K.px(q, x + 12, 43, 3, 4, '#9cc4f5'); K.px(q, x + 5, 39, 5, 8, '#2f7d3c'); K.px(q, x + 5, 36, 5, 4, '#f0c49a'); K.px(q, x + 4, 34, 7, 2, '#ffffff'); K.px(q, x + 20, 47, 2, 6, '#ffffff'); if (plow > w + 26) plow = -1; }
        };
        function clack() { u = 0; for (var i = 0; i < 8; i++) Sound.note(300 + i * 20, i * 0.06, 0.02, 'square', 0.03); }
        add(text('A split-flap display you control from Telegram.', { w: panel.w }));
        tint = button('', function () { set.h = 0; set.c = (set.c + 1) % FLAPS.length; named(); clack(); save(); }, 'sm dim'); xmas = button('', function () { set.h = set.h ? 0 : 1; n = 0; named(); clack(); save(); }, 'sm dim');
        function named() { tint.label('COLOR: ' + FLAPS[set.c].name); xmas.label('HOLIDAY MODE: ' + (set.h ? 'ON' : 'OFF')); xmas.setAttribute('aria-pressed', !!set.h); }
        named(); add(row([tint, xmas])); var go = button('FLIP IT', function () { n++; clack(); }, 'red'); add(row([go, link('VISIT PROJECT', 'https://github.com/LUCLO5/telegram-flipboard', 'dim', 'Flipboard')])); focus(go);
      },
      birds: function () { shut(); Sound.play('birds'); burst(P.x, P.y - 40, ['#aeb8c9', '#ffffff', '#7f8aa6'], 26); flock = 0; award('birds'); },
      exit: function () {
        board({ name: 'The way out', title: 'THE WAY OUT' }); var pc = percent(); add(text(pc < 100 ? 'You have done all nine jobs and seen ' + pc + '% of the garden. Look around some more, or walk on through.' : 'Nothing left to find. Go on through.', { w: panel.w }));
        add(row([button('GO THROUGH', function () { shut(); finish(); }, 'red'), button('NOT YET', function () { shut(); }, 'dim')])); focus();
      }
    };
    var flock = -1;
    /* the flipboard's own colors */
    var FLAPS = [{ name: 'AMBER', wall: '#1b1e2c', trim: '#3d4358', flap: '#2c3148', ink: '#fff3c2' }, { name: 'BLUE', wall: '#0d2a52', trim: '#3f73c4', flap: '#1b4a8c', ink: '#ffffff' }, { name: 'WHITE', wall: '#d8d2c6', trim: '#ffffff', flap: '#fffaf0', ink: '#231a26' }, { name: 'FROST', wall: '#5b86ab', trim: '#cfe9ff', flap: '#a9d0ea', ink: '#16324a' }];
    var XMAS = { wall: '#123a25', trim: '#c22c3c', flap: '#a11f33', ink: '#ffffff' };
    function flaps(q, x, y, str, u, k) {
      var rows = lines(str, 70), abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      rows.forEach(function (r, j) { var w = r.length * 9; r.split('').forEach(function (ch, i) { var X = Math.round(x - w / 2 + i * 9), Y = y + j * 13, left = 0.15 + i * 0.06 + j * 0.2 - u; K.px(q, X, Y, 8, 11, k.flap); if (ch !== ' ') say(q, left > 0 ? abc.charAt(Math.floor(u * 24 + i * 7) % 26) : ch, X + 2, Y + 2, k.ink); K.px(q, X, Y + 5, 8, 1, k.wall); }); });
    }
    function link(label, url, cls, name) {
      var a = make('a', 'gb ' + cls), l = K.layer(wide(label) + 1, 8); say(l.g, label, 0, 0, '#ffffff', 'rgba(20,10,30,.6)'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.appendChild(show(l)); a.appendChild(heard(label + ': ' + name));
      a.style.position = 'relative'; a.style.right = a.style.bottom = 'auto'; return a;
    }
    /* one project at a time: a moving picture, what it is, and a way to see it */
    function shelf(name, all) {
      var n = 0;
      (function card() {
        var c = all[n], u = 0, many = all.length > 1, l; board({ name: name, title: name }); panel.box.classList.add('slim'); l = screen(Math.min(panel.w, 150), 56); add(l.c);
        panel.tick = function (dt) { u += dt; var q = l.g, w = l.w; K.px(q, 0, 0, w, 56, '#0c0e16'); for (var i = 0; i < 56; i += 2) K.px(q, 0, i, w, 1, '#11152a'); c.art(q, w, u); if (many) { K.px(q, 0, c.top ? 0 : 47, wide(n + 1 + '/' + all.length) + 6, 9, '#0c0e16'); say(q, n + 1 + '/' + all.length, 3, c.top ? 1 : 48, '#8f9cc8'); } };
        if (c.n) add(text(c.n, { ink: c.ink })); add(text(c.say, { w: panel.w })); if (!c.url) add(text('Private tool, so there is no link.', { w: panel.w, ink: '#b8aede' }));
        function turn(d) { return function () { n = (n + d + all.length) % all.length; Sound.play('move'); card(); }; }
        var back = many && button('<', turn(-1), 'sm dim'), on = many && button('>', turn(1), 'sm dim'), play = c.play && button('PLAY', c.play, 'red'), go = c.url && link(c.play ? 'VISIT' : 'VISIT PROJECT', c.url, c.play ? 'dim' : 'red', c.n || name);
        if (many) { back.setAttribute('aria-label', 'Previous project'); on.setAttribute('aria-label', 'Next project'); }
        add(row([back, play, go, on].filter(Boolean))); live.textContent = (c.n || name) + '. ' + c.say; focus(play || on || go);
      })();
    }
    /* every strategy that looked good: two green candles towards the target, then straight through the stop */
    function crash(q, w, u) {
      var c = calm() ? 3.6 : u % 5.6, x = (w >> 1) - 2, TP = 9, SL = 36, IN = 27, i, hit = c > 2.75;
      for (i = 10; i < 56; i += 9) K.px(q, 0, i, w, 1, '#171d36'); for (i = 6; i < w; i += 18) K.px(q, i, 0, 1, 56, '#171d36');
      /* a quiet morning first */
      [[31, 29], [29, 32], [32, 30], [30, 28], [28, 30], [30, 27]].forEach(function (b, n) { bar(x - 58 + n * 8, b[0], b[1], 1, b[1] < b[0] ? '#3f6a5c' : '#6e4450', 5); });
      function dash(y, ink) { for (var d = 2; d < w - 19; d += 6) K.px(q, d, y, 4, 1, ink); }
      function chip(y, str, ink, lit) { K.px(q, w - 18, y - 5, 17, 11, INK); K.px(q, w - 17, y - 4, 15, 9, lit ? '#ffffff' : ink); say(q, str, w - 9, y - 3, INK, 0, 1); }
      function bar(X, from, to, k, ink, fat) { k = clamp(k, 0, 1); if (!k) return; var y = from + (to - from) * k, top = Math.round(Math.min(from, y)), h = Math.max(1, Math.round(Math.abs(y - from))); K.px(q, X + (fat >> 1), top - 2, 1, h + 4, ink); K.px(q, X, top, fat, h, ink); K.px(q, X, top, 1, h, K.mix(ink, '#ffffff', 0.4)); }
      dash(TP, '#4dffa6'); dash(IN, '#5b6a96'); dash(SL, '#ff5a4d');
      bar(x - 6, 27, 20, (c - 0.4) / 0.7, '#2fd08a', 9); bar(x + 7, 20, 12, (c - 1.3) / 0.7, '#2fd08a', 9);
      bar(x + 20, 12, 53, Math.pow(clamp((c - 2.55) / 0.3, 0, 1), 2), '#ff3b30', 11);
      chip(TP, 'TP', '#4dffa6'); chip(SL, 'SL', '#ff5a4d', hit && c < 3.5 && Math.floor(c * 10) % 2);
      if (c > 3) { i = wide('STOPPED OUT') + 8; K.px(q, x - 62, 41, i, 11, INK); K.px(q, x - 61, 42, i - 2, 9, '#5a1420'); say(q, 'STOPPED OUT', x - 57, 43, '#ffffff'); }
    }
    function pips(q, x, y, n) { box(q, x, y, 15, 15, '#fffaf0', 0, '#cdbccb'); [[[7, 7]], [[3, 3], [11, 11]], [[3, 3], [7, 7], [11, 11]], [[3, 3], [11, 3], [3, 11], [11, 11]], [[3, 3], [11, 3], [7, 7], [3, 11], [11, 11]], [[3, 3], [11, 3], [3, 7], [11, 7], [3, 11], [11, 11]]][n - 1].forEach(function (p) { K.px(q, x + p[0] - 1, y + p[1] - 1, 3, 3, '#c94c47'); }); }
    /* QuantTrainer in small: up to three rolls, keep any one, and the score is for the choice */
    function dice() {
      var WORTH = [0, 3.5, 4.25], round = 0, score = 0, rolls, now, lost, spin = 0, u = 0, l, msg, acts, big0 = K.layer(17, 17), kept = false;
      board({ name: 'QuantTrainer: three rolls', title: 'THREE ROLLS' }); panel.box.classList.add('slim'); l = screen(Math.min(panel.w, 166), 64); add(l.c);
      msg = add(text('You are paid what you keep. Keep a roll, or give it up and roll again. Three rolls at most.', { w: panel.w })); acts = actions(); acts([button('ROLL', first, 'red'), button('BACK', function () { PLAY.arcade(); }, 'dim')]);
      panel.tick = function (dt) {
        u += dt; spin = Math.max(0, spin - dt); var q = l.g, w = l.w, c = w >> 1, y = Math.round(spin * 40 * Math.abs(Math.sin(spin * 12))), f = spin ? Math.floor(u * 18) % 6 + 1 : now || 6; K.px(q, 0, 0, w, 64, '#1f5f46'); for (var i = 0; i < w; i += 5) K.px(q, i + i % 3, 5 + i * 7 % 56, 1, 1, '#2f7a5c'); K.px(q, 0, 0, w, 2, '#c98a35'); K.px(q, 0, 62, w, 2, '#c98a35');
        K.px(big0.g, 0, 0, 17, 17, INK); pips(big0.g, 1, 1, f); g0(q, c, 48, 16); q.drawImage(big0.c, c - 17, 15 - y, 34, 34);
        say(q, 'ROUND', 7, 7, '#a9dcc0'); say(q, Math.min(3, round + 1) + ' OF 3', 7, 17, '#ffffff'); var s = 'ROLL'; say(q, s, w - 7 - wide(s), 7, '#a9dcc0'); for (i = 0; i < 3; i++) { K.px(q, w - 28 + i * 8, 17, 6, 6, INK); K.px(q, w - 27 + i * 8, 18, 4, 4, i < (rolls || 0) ? '#ffd257' : '#2f7a5c'); }
        if (kept) { s = 'PAID ' + now; K.px(q, c - 22, 51, 44, 11, '#120c2c'); say(q, s, c + 1, 53, GOLD, 0, 1); }
      };
      function g0(q, x, y, r) { q.globalAlpha = 0.3; K.px(q, x - r, y, r * 2 + 3, 3, INK); q.globalAlpha = 1; }
      function first() { rolls = 0; lost = 0; again(); }
      function again() { kept = false; rolls++; now = chance(6) + 1; spin = calm() ? 0 : 0.55; Sound.play('reel'); msg.set('Rolling...', '#ffffff'); acts([button('ROLLING', function () {}, 'dim')]); soon(function () { Sound.play('stop'); if (rolls === 3) { msg.set('Last roll: ' + now + '. That is your pay.', '#ffffff'); live.textContent = 'Last roll. ' + now; soon(end, calm() ? 0 : 700); return; } msg.set('A ' + now + ', with ' + (3 - rolls) + (rolls === 2 ? ' roll' : ' rolls') + ' left. Keep it?', '#ffffff'); live.textContent = 'You rolled ' + now + '.'; acts([button('KEEP ' + now, function () { judge(true); }, 'red'), button('ROLL AGAIN', function () { judge(false); }, 'dim')]); }, calm() ? 0 : 600); }
      /* what the choice gave away, against what the next roll is worth */
      function judge(keep) { var w = WORTH[3 - rolls], miss = keep ? Math.max(0, w - now) : Math.max(0, now - w); if (miss > lost) { lost = miss; } if (keep) end(); else again(); }
      function end() {
        var mark0 = lost ? Math.max(0, Math.round(100 - lost * 40)) : 100; kept = true; score += mark0; round++;
        msg.set(lost ? 'Score ' + mark0 + '. Another roll is worth 4.25 with two left and 3.5 with one, so keep a 5 first and a 4 second.' : 'Score 100. Every choice was right, whatever the dice did.', lost ? GOLD : '#8fe3b0'); live.textContent = 'Paid ' + now + '. Score ' + mark0; Sound.play(lost ? 'move' : 'win');
        if (round < 3) { acts([button('NEXT ROUND', function () { first(); }, 'red')]); return; }
        var all0 = Math.round(score / 3); acts([button('SCORE: ' + all0, function () {
          msg.set(all0 >= 85 ? 'Final score ' + all0 + '. Interview ready.' : 'Final score ' + all0 + '. The full version has 19 games to practice on.', all0 >= 85 ? '#8fe3b0' : GOLD); if (all0 >= 85) burst(P.x, P.y - 14, ['#ffd257', '#ffffff'], 10); Sound.play(all0 >= 85 ? 'big' : 'ok');
          acts([button('AGAIN', dice, 'red'), link('VISIT PROJECT', 'https://luclo5.github.io/QuantTrainer/', 'dim', 'QuantTrainer')]);
        }, 'red')]);
      }
    }
    /* the house on the punch list, with one wall taken off */
    function home0(q, w, u, fixed) {
      var x = w >> 1, i; yard(q, w, 70, 60, 3); K.px(q, 0, 60, w, 10, '#86c255'); K.px(q, 0, 60, w, 1, '#a9dc72');
      for (i = 0; i < 16; i++) { K.px(q, x - 46 + i * 2.4 - 3, 24 - i, 92 - i * 4.8 + 6, 1, i % 4 === 0 ? '#7a2f2a' : i % 2 ? '#b8514a' : '#cf6a5d'); } K.px(q, x - 50, 24, 100, 2, INK);
      box(q, x - 44, 26, 88, 34, '#f0e4cc', '#ffffff'); K.px(q, x - 44, 26, 40, 34, '#cfe6dc'); K.px(q, x - 4, 26, 3, 34, '#8a5a38'); K.px(q, x - 44, 57, 88, 3, '#a8683a');
      box(q, x - 42, 46, 24, 11, '#6d86a8', '#a9c0dd'); K.px(q, x - 42, 44, 24, 2, '#e8e0d0'); K.px(q, x - 31, 38, 2, 6, '#aeb8c9'); K.px(q, x - 31, 37, 6, 2, '#aeb8c9'); K.px(q, x - 26, 38, 2, 2, '#8d99b3'); if (!fixed[0]) K.px(q, x - 26, 40 + u * 14 % 6, 2, 2, '#3f8fe0'); box(q, x - 14, 34, 8, 9, '#9ed4f5', '#ffffff');
      box(q, x + 30, 36, 11, 21, '#3f73c4', '#6fa4ea'); K.px(q, x + 38, 47, 1, 2, '#ffe08a'); if (!fixed[3]) [[12, 42], [15, 44], [17, 41], [20, 45], [14, 47]].forEach(function (p) { K.px(q, x + p[0], p[1], 4, 1, '#8f7a5a'); K.px(q, x + p[0] + 1, p[1] + 1, 2, 1, '#6d5a40'); }); box(q, x + 6, 32, 9, 7, '#ffd3a0', '#ffffff');
      K.px(q, x + 45, 37, 4, 1, INK); K.px(q, x + 46, 38, 4, 5, INK); var on = fixed[1] || Math.sin(u * 23) * Math.sin(u * 7) > 0; K.px(q, x + 47, 39, 2, 3, on ? '#fff3a8' : '#6d5a40'); if (on) { q.globalAlpha = 0.3; K.px(q, x + 45, 43, 6, 14, '#fff3a8'); q.globalAlpha = 1; }
      if (!fixed[2]) { [[2, 14], [7, 15], [4, 17]].forEach(function (p) { K.px(q, x + p[0], p[1], 5, 2, '#5a3322'); }); [[56, 63], [64, 65], [60, 61]].forEach(function (p) { K.px(q, x + p[0], p[1], 5, 2, '#b8514a'); }); }
      [[-29, 50], [47, 47], [6, 18], [18, 48]].forEach(function (p, n) { if (!fixed[n]) return; [[-3, 0], [-2, 1], [-1, 2], [0, 1], [1, 0], [2, -1], [3, -2]].forEach(function (c) { K.px(q, x + p[0] + c[0], p[1] - 6 + c[1], 2, 3, '#1f8f4e'); }); });
    }
    /* an empty lot, one step at a time */
    function lot(q, w, n, u) {
      var x = w >> 1, i; yard(q, w, 56, 44, 3); K.px(q, 0, 44, w, 12, '#86c255'); K.px(q, 0, 44, w, 1, '#a9dc72'); K.px(q, x - 40, 45, 80, 3, '#c59a68');
      if (n > 0) { K.px(q, x - 59, 34, 2, 12, '#8f541c'); box(q, x - 66, 26, 16, 9, '#ffffff', 0, '#cfd8e6'); K.px(q, x - 64, 28, 8, 1, '#3f73c4'); K.px(q, x - 64, 30, 11, 1, '#8d99b3'); }
      if (n > 1) box(q, x - 36, 42, 72, 4, '#c9c5bc', '#eceae4', '#8f8b82');
      if (n > 2 && n < 5) { for (i = 0; i < 10; i++) K.px(q, x - 33 + i * 7, 20, 2, 22, '#d79a58'); K.px(q, x - 34, 19, 68, 2, '#e8b273'); K.px(q, x - 34, 30, 68, 1, '#a8683a'); }
      if (n > 4) { K.px(q, x - 35, 19, 70, 23, INK); K.px(q, x - 34, 20, 68, 22, n > 5 ? '#fff0cf' : '#dfe3ea'); for (i = 1; i < 5 && n < 6; i++) K.px(q, x - 34 + i * 14, 20, 1, 22, '#b9c0cc'); }
      if (n > 2) for (i = 0; i < 15; i++) if (n > 4 || i % 7 === 0 || i === 14) K.px(q, x - 39 + i * 2.6, 18 - i, 78 - i * 5.2, 1, n > 4 ? i % 3 ? '#b8514a' : '#d8695e' : '#d79a58'); if (n > 2 && n < 5) for (i = 0; i < 14; i++) { K.px(q, x - 39 + i * 2.7, 18 - i, 3, 2, '#c98a4c'); K.px(q, x + 36 - i * 2.7, 18 - i, 3, 2, '#c98a4c'); }
      if (n === 4) { K.px(q, x - 30, 26, 58, 1, '#ffd257'); K.px(q, x - 12, 26, 1, 14, '#ffd257'); K.px(q, x + 14, 22, 2, 20, '#3f8fe0'); K.px(q, x + 14, 35, 16, 2, '#3f8fe0'); if (Math.sin(u * 9) > 0) K.px(q, x - 13, 25, 3, 3, '#ffffff'); }
      if (n > 5) { box(q, x - 5, 28, 10, 14, '#3f73c4', '#6fa4ea'); K.px(q, x + 2, 35, 1, 2, '#ffe08a'); box(q, x - 27, 26, 13, 9, '#ffe9ae', '#ffffff'); box(q, x + 14, 26, 13, 9, '#ffe9ae', '#ffffff'); K.px(q, x - 21, 26, 1, 9, INK); K.px(q, x + 20, 26, 1, 9, INK); }
      K.man(q, x + 58, 52, ink(), { view: 'front', head: n > 5 ? 'shock' : 'front', over: n > 5, hands: n > 5 ? [[-10, -26], [10, -26 + Math.round(Math.sin(u * 12) * 2)]] : [[-8, -9], [8, -10]], bend: [-2, 2], bob: Math.sin(u * 3) > 0 ? -1 : 0 });
    }

    /* =====================================================
       The casino. Free chips, for play only, and nothing in
       here takes or pays money
       ===================================================== */
    var NAMES = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' }, LONG = { 1: 'Ace', 11: 'Jack', 12: 'Queen', 13: 'King' }, SUITED = ['hearts', 'diamonds', 'clubs', 'spades'];
    function chance(n) { if (window.crypto && crypto.getRandomValues) { var r = new Uint32Array(1); crypto.getRandomValues(r); return Math.floor(r[0] / 4294967296 * n); } return Math.floor(Math.random() * n); }
    function deck() { var d = [], i, j, c; for (i = 0; i < 52; i++) d.push({ r: i % 13 + 1, s: i / 13 | 0 }); for (i = 51; i > 0; i--) { j = chance(i + 1); c = d[i]; d[i] = d[j]; d[j] = c; } return d; }
    function saidCard(c) { return (LONG[c.r] || c.r) + ' of ' + SUITED[c.s]; }
    function cardAt(q, x, y, c, shut0) {
      K.px(q, x - 1, y - 1, 16, 21, INK); K.px(q, x, y, 14, 19, '#fffdf6'); if (shut0) { K.px(q, x + 1, y + 1, 12, 17, '#b0263a'); for (var i = 0; i < 17; i++) for (var j = i % 2; j < 12; j += 2) K.px(q, x + 1 + j, y + 1 + i, 1, 1, '#7a1626'); return; }
      var ink = c.s < 2 ? '#d02c3a' : INK; if (c.r === 10) { K.px(q, x + 1, y + 2, 1, 7, ink); K.px(q, x + 4, y + 2, 2, 7, ink); K.px(q, x + 3, y + 3, 4, 5, ink); K.px(q, x + 4, y + 3, 2, 5, '#fffdf6'); } else say(q, String(NAMES[c.r] || c.r), x + 2, y + 2, ink); suit(q, x + 7, y + 12, c.s, 1);
    }
    function bigCard(q, c, on, h) { var w = word(String(NAMES[c.r] || c.r), c.s < 2 ? '#d02c3a' : INK); w.two = w.two || twice(w); K.px(q, 0, 0, 26, h, on ? '#fffdf6' : '#d9d2e4'); q.drawImage(w.two.c, c.r === 10 ? 1 : 3, h < 38 ? 1 : 2); suit(q, h < 38 ? 14 : 8, h < 38 ? 16 : 22, c.s, 2); if (on) K.px(q, 0, h - 2, 26, 2, '#4dc98a'); }
    /* papered walls, lamps, and whoever is sitting there */
    function room(q, w, h, u) { K.px(q, 0, 0, w, h, '#4a1840'); for (var i = 0; i < w; i += 8) K.px(q, i, 0, 1, h, '#5e2250'); K.px(q, 0, 0, w, 2, '#c98a35'); [0.2, 0.8].forEach(function (k, n) { q.globalAlpha = 0.16 + Math.sin(u * 2 + n) * 0.02; for (i = 0; i < 4; i++) K.px(q, w * k - 16 + i * 4, 2 + i * 2, 32 - i * 8, 26 - i * 4, '#ffe08a'); q.globalAlpha = 1; K.px(q, w * k - 2, 5, 5, 6, INK); K.px(q, w * k - 1, 6, 3, 4, '#fff3a8'); }); }
    function sitter(q, x, y, who0, u, mood) { K.man(q, x, y, GUESTS[who0], { view: 'front', head: (u + who0) % 3.6 > 3.4 ? 'blink' : mood === 1 ? 'shock' : 'front', bob: Math.sin(u * 2.2 + who0) > 0 ? -1 : 0, over: mood === 1, hands: mood === 1 ? [[-10, -26 + Math.round(Math.sin(u * 14))], [10, -26 - Math.round(Math.sin(u * 14))]] : [[-7, -9], [7, -9]], bend: [-2, 2] }); }
    function baize(q, w, y, h, c) { K.px(q, 0, y - 5, w, h + 5, INK); K.px(q, 0, y - 4, w, 4, '#a8683a'); K.px(q, 0, y - 4, w, 1, '#d79a58'); K.px(q, 0, y - 1, w, 1, '#5a2e1c'); K.px(q, 0, y, w, h, c); K.px(q, 0, y, w, 1, K.mix(c, '#ffffff', 0.25)); for (var i = 0; i < w; i += 5) K.px(q, i + y % 5, y + 3 + i * 7 % Math.max(1, h - 4), 1, 1, K.mix(c, '#000000', 0.18)); }
    function purse(q, w) { var s = String(S.chips), x = w - wide(s) - 14; K.px(q, x - 3, 2, wide(s) + 15, 11, INK); K.px(q, x - 2, 3, wide(s) + 13, 9, '#2a2140'); K.px(q, x, 4, 7, 7, '#d8453b'); K.px(q, x + 2, 5, 3, 5, '#ffffff'); say(q, s, x + 10, 4, GOLD); }
    /* take a bet, or send them back to the window */
    function afford(n, msg, acts) {
      if (S.chips >= n) { S.chips -= n; hud(); save(); return true; }
      msg.set('Not enough chips for that. The cashier has more, free.', GOLD); Sound.play('bad'); if (acts) acts([button('GET MORE CHIPS', function () { HOUSE.cage(); }, 'red')]); return false;
    }
    function tell(msg, str, good) { msg.set(str, good > 0 ? '#8fe3b0' : good < 0 ? '#ff8a80' : GOLD); live.textContent = str + ' ' + S.chips + ' chips.'; Sound.play(good > 1 ? 'big' : good > 0 ? 'win' : good < 0 ? 'bad' : 'move'); hud(); save(); }
    /* the row of buttons under a table */
    function actions() { var r = add(make('div', 'gm-r')); return function (all) { r.textContent = ''; all.forEach(function (b) { if (b) r.appendChild(b); }); r.firstChild.focus({ preventScroll: true }); }; }
    function total(h) { var n = 0, a = 0; h.forEach(function (c) { n += Math.min(c.r, 10); if (c.r === 1) a++; }); return a && n < 12 ? n + 10 : n; }

    var HANDS = ['High card', 'Pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush'];
    function worth(h) {
      var by = {}, v = h.map(function (c) { return c.r === 1 ? 14 : c.r; }).sort(function (a, b) { return b - a; }), flush = h.every(function (c) { return c.s === h[0].s; }), run = v.every(function (x, i) { return !i || v[i - 1] - x === 1; }), low = v.join() === '14,5,4,3,2';
      v.forEach(function (x) { by[x] = (by[x] || 0) + 1; }); var g = Object.keys(by).map(function (x) { return [by[x], +x]; }).sort(function (a, b) { return b[0] - a[0] || b[1] - a[1]; }), top = g[0][0], two = g[1] && g[1][0];
      var k = (run || low) && flush ? 8 : top === 4 ? 7 : top === 3 && two === 2 ? 6 : flush ? 5 : run || low ? 4 : top === 3 ? 3 : top === 2 && two === 2 ? 2 : top === 2 ? 1 : 0;
      return { k: k, v: [k].concat(low ? [5] : g.map(function (x) { return x[1]; })), g: g };
    }
    function beats(a, b) { for (var i = 0; i < Math.max(a.v.length, b.v.length); i++) { var d = (a.v[i] || 0) - (b.v[i] || 0); if (d) return d; } return 0; }
    /* keep pairs and better, or four to a flush, or the high card */
    function keepers(h) { var w = worth(h), suits = [0, 0, 0, 0]; if (w.k > 3 && w.k !== 7) return h.slice(); h.forEach(function (c) { suits[c.s]++; }); if (w.k === 0 && Math.max.apply(null, suits) === 4) return h.filter(function (c) { return suits[c.s] === 4; }); var keep = w.g.filter(function (g) { return g[0] > 1; }).map(function (g) { return g[1]; }); if (!keep.length) keep = [w.g[0][1]]; return h.filter(function (c) { return keep.indexOf(c.r === 1 ? 14 : c.r) >= 0; }); }
    var REDS = {}, ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26]; [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36].forEach(function (n) { REDS[n] = 1; });

    var HOUSE = {
      /* ---- the man at the door ---- */
      guard: function () {
        board({ name: 'Security', title: 'SECURITY' }); var l = screen(Math.min(panel.w, 160), 54), u = 0; panel.box.classList.add('slim'); add(l.c); hud();
        panel.tick = function (dt) { u += dt; var q = l.g, w = l.w, c = w >> 1, i; room(q, w, 54, u); K.px(q, 0, 46, w, 8, '#7c1a30'); K.px(q, 0, 46, w, 1, '#c98a35'); [-44, 44].forEach(function (d) { K.px(q, c + d - 2, 26, 5, 24, INK); K.px(q, c + d - 1, 27, 3, 22, '#ffd257'); K.px(q, c + d - 3, 48, 7, 2, '#c47a17'); for (i = 0; i < 34; i++) K.px(q, c + d + (d < 0 ? -i : i), 30 + Math.sin(i / 34 * Math.PI) * 7, 1, 3, '#c22c3c'); }); K.man(q, c, 51, GUARD, { view: 'front', head: u % 4 > 3.85 ? 'blink' : 'front', bob: Math.sin(u * 2.4) > 0 ? -1 : 0, hands: [[-8, -9], [u < 2.4 ? 12 : 8, u < 2.4 ? -20 + Math.round(Math.sin(u * 8) * 2) : -9]], bend: [-2, 2] }); };
        add(text('Here is a visual example of Lucian\'s project: Claude Casino.', { w: panel.w, ink: GOLD })); add(text('You can play blackjack, roulette, poker and slots. Just visit the cashier. Good luck!', { w: panel.w, ink: '#ffffff' }));
        var on = button('LET\'S PLAY', function () { Sound.play('ok'); shut(); }, 'red'); add(row([on, link('SEE THE PROJECT', 'https://github.com/LUCLO5/ClaudeCasino', 'dim', 'Claude Casino')])); focus(on);
      },
      cage: function () {
        board({ name: 'Cashier', title: 'CASHIER' }); var l = screen(Math.min(panel.w, 160), 66), u = 0, glad = 0; add(l.c);
        panel.tick = function (dt) {
          u += dt; glad = Math.max(0, glad - dt); var q = l.g, w = l.w, c = w >> 1, i; room(q, w, 66, u); K.px(q, c - 38, 4, 76, 48, INK); K.px(q, c - 36, 6, 72, 46, '#2a1020'); for (i = 0; i < 4; i++) for (var j = 0; j < 3; j++) stackOf(q, c - 28 + i * 19, 22 + j * 9, 2, ['#d8453b', '#3f73c4', '#4a9147', '#231a26'][(i + j) % 4]);
          sitter(q, c, 60, 0, u, glad ? 1 : 0); for (i = 0; i < 7; i++) if (i !== 3) { K.px(q, c - 36 + i * 12, 6, 2, 46, '#ffd257'); K.px(q, c - 35 + i * 12, 6, 1, 46, '#c47a17'); } K.px(q, c - 38, 4, 76, 3, '#ffd257');
          K.px(q, 0, 50, w, 16, INK); K.px(q, 0, 51, w, 3, '#ffe08a'); K.px(q, 0, 54, w, 12, '#74402a'); for (i = 2; i < w; i += 20) { K.px(q, i, 56, 17, 8, '#5a2e1c'); K.px(q, i, 56, 17, 1, '#96583a'); } stackOf(q, c - 14, 50, Math.min(9, Math.ceil(S.chips / 60)), '#d8453b'); stackOf(q, c - 5, 50, Math.min(8, Math.floor(S.chips / 90)), '#3f73c4'); stackOf(q, c + 5, 50, Math.min(7, Math.floor(S.chips / 150)), '#4a9147'); purse(q, w);
        };
        var msg = add(text(S.chips ? 'Welcome back. How many would you like?' : 'Welcome in. How many would you like?', { w: panel.w, ink: '#ffffff' })), acts = actions();
        acts([100, 250, 500].map(function (n) { return button(String(n), function () { S.chips += n; glad = 1.6; Sound.play('plan'); msg.set('Here you go. Good luck out there!', '#8fe3b0'); live.textContent = 'You have ' + S.chips + ' chips.'; hud(); save(); acts([button('PICK A TABLE', function () { Sound.play('ok'); shut(); }, 'red')]); }); }));
        add(text('Chips are free. They are only for play and can\'t be cashed in.', { w: panel.w, ink: '#b8aede' }));
      },
      /* ---- dealer stands on 17, blackjack pays 3 to 2 ---- */
      cards: function () {
        var d, you = [], him = [], seats = [], bet = 10, hide = false, u = 0, mood = 0, l, msg, acts; board({ name: 'Blackjack', title: 'BLACKJACK' }); l = screen(Math.min(panel.w, 170), 96); add(l.c); msg = add(text('Closest to 21 wins. Dealer stands on 17.', { w: panel.w })); acts = actions(); acts([button('DEAL - 10 CHIPS', deal, 'red')]);
        panel.tick = function (dt) {
          u += dt; mood = Math.max(0, mood - dt); var q = l.g, w = l.w, c = w >> 1; room(q, w, 96, u); sitter(q, c, 46, 1, u, 0); sitter(q, 20, 47, 4, u, 0); sitter(q, w - 20, 47, 5, u, mood ? 1 : 0); baize(q, w, 36, 60, '#1f7a4a'); for (var i = -50; i <= 50; i++) K.px(q, c + i, 60 + i * i / 260, 1, 1, '#e9d28c'); purse(q, w);
          function fan(h, x, y, shut0) { var g0 = h.length > 4 ? 9 : 12, x0 = Math.round(x - ((h.length - 1) * g0 + 14) / 2); h.forEach(function (k, n) { cardAt(q, x0 + n * g0, y, k, shut0 === n); }); }
          fan(him, c, 39, hide ? 0 : -1); fan(you, c, 74, -1); seats.forEach(function (s, n) { fan(s.h.slice(0, 3), n ? w - 24 : 24, 46, -1); tag(q, n ? w - 24 : 24, 67, total(s.h) > 21 ? 'BUST' : String(total(s.h)), 0); });
          if (him.length) tag(q, c, 61, hide ? '?' : String(total(him)), 0); if (you.length) { tag(q, c + 38, 80, String(total(you)), 1); K.px(q, c - 50, 78, 10, 10, INK); stackOf(q, c - 45, 86, bet / 5, '#d8453b'); }
        };
        function tag(q, x, y, s, mine0) { var w = wide(s) + 6; K.px(q, x - (w >> 1), y, w, 11, mine0 ? GOLD : '#120c2c'); say(q, s, x + 1, y + 2, mine0 ? INK : '#ffffff', 0, 1); }
        function deal() { if (!afford(10, msg, acts)) return; bet = 10; d = deck(); you = [d.pop(), d.pop()]; him = [d.pop(), d.pop()]; Sound.play('stop'); seats = [17, 15].map(function (n) { var h = [d.pop(), d.pop()]; while (total(h) < n) h.push(d.pop()); return { h: h }; }); hide = true; msg.set('Your move.', '#ffffff'); if (total(you) === 21 || total(him) === 21) stand(); else choices(); }
        function choices() { live.textContent = 'You have ' + total(you) + '. Dealer shows ' + saidCard(him[1]) + '.'; acts([button('HIT', hit, 'red'), button('STAND', stand, 'dim'), you.length === 2 && S.chips >= bet ? button('DOUBLE', function () { afford(bet, msg); bet *= 2; you.push(d.pop()); Sound.play('stop'); stand(); }, 'dim') : null]); }
        function hit() { you.push(d.pop()); Sound.play('stop'); if (total(you) >= 21) stand(); else choices(); }
        function stand() {
          hide = false; var y = total(you), bust = y > 21, nat = you.length === 2 && y === 21, wait0 = button('DEALER\'S TURN', function () {}, 'dim'); acts([wait0]);
          (function draw0() {
            if (!bust && !nat && total(him) < 17) { soon(function () { him.push(d.pop()); Sound.play('stop'); draw0(); }, 550); return; }
            var h = total(him), his = him.length === 2 && h === 21;
            if (bust) tell(msg, 'Bust. The house takes it.', -1); else if (nat && !his) { S.chips += 25; mood = 2; tell(msg, 'BLACKJACK! You win 15.', 2); award('cards'); } else if (his && !nat) tell(msg, 'Dealer has blackjack.', -1); else if (h > 21 || y > h) { S.chips += bet * 2; mood = 2; tell(msg, (h > 21 ? 'Dealer busts. ' : y + ' beats ' + h + '. ') + 'You win ' + bet + '.', 1); award('cards'); } else if (y === h) { S.chips += bet; tell(msg, 'Push. Your bet comes back.', 0); } else tell(msg, h + ' beats ' + y + '.', -1);
            acts([button('DEAL AGAIN', deal, 'red')]);
          })();
        }
      },
      /* ---- one zero, thirty-six numbers ---- */
      wheel: function () {
        var N = 17, bet = 'RED', busy = false, past = [], u = 0, spun = 0, n = 0, off = 0, l, msg, go, num, grid, beside, R = 33, rim = [], im;
        var BETS = [['RED', 2, function (k) { return REDS[k]; }], ['BLACK', 2, function (k) { return k && !REDS[k]; }], ['ODD', 2, function (k) { return k % 2; }], ['EVEN', 2, function (k) { return k && k % 2 === 0; }], ['1-18', 2, function (k) { return k && k < 19; }], ['19-36', 2, function (k) { return k > 18; }], ['NUMBER', 36, function (k) { return k === N; }]];
        board({ name: 'Roulette', title: 'ROULETTE' }); beside = panel.w > 200; l = screen(beside ? 104 : Math.min(panel.w, 166), 84); grid = make('div', 'gm-cards two'); if (beside) { var r0 = add(row([l.c, grid])); r0.style.flexWrap = 'nowrap'; msg = add(text('Pick a bet, then spin. 10 chips.', { w: panel.w })); } else { add(l.c); msg = add(text('Pick a bet, then spin. 10 chips.', { w: panel.w })); add(grid); }
        BETS.forEach(function (b) { var e = line(b[0], function () { if (busy) return; bet = b[0]; Sound.play('move'); marked(); }, 50); e.bet = b[0]; if (b[0] === 'NUMBER') num = e; grid.appendChild(e); });
        grid.appendChild(row([button('-', function () { turn(-1); }, 'sm dim'), button('+', function () { turn(1); }, 'sm dim')])); $('.gb', grid).setAttribute('aria-label', 'Lower number'); grid.lastChild.lastChild.setAttribute('aria-label', 'Higher number');
        function turn(k) { if (busy) return; N = (N + k + 37) % 37; bet = 'NUMBER'; Sound.play('move'); marked(); }
        function marked() { Array.from(grid.children).forEach(function (b) { if (b.bet) { b.setAttribute('aria-pressed', b.bet === bet); b.classList.toggle('on', b.bet === bet); } }); num.textContent = ''; num.appendChild(text('NO. ' + N, { ink: INK })); }
        go = add(button('SPIN - 10 CHIPS', spin, 'red')); marked(); focus(go);
        for (var y = -R; y <= R; y++) for (var x = -R; x <= R; x++) { var r = Math.sqrt(x * x + y * y); if (r <= R) rim.push([x, y, r, Math.atan2(y, x)]); }
        im = l.g.createImageData(R * 2 + 1, R * 2 + 1); var a = new Uint32Array(im.data.buffer), C = { r: hue('#c22c3c'), k: hue('#231a26'), g: hue('#1f8f4e'), w: hue('#8a5a38'), l: hue('#c98a4c'), d: hue('#5a3322'), y: hue('#ffd257'), e: hue('#231a26') };
        function spin() { if (busy) return; if (go.broke) { HOUSE.cage(); return; } if (!afford(10, msg, function () { go.label('GET MORE CHIPS'); go.broke = true; })) return; busy = true; go.disabled = true; n = chance(37); spun = calm() ? 3.7 : 0; off = 20 + Math.random() * 6; msg.set('No more bets.', GOLD); Sound.play('open'); }
        panel.tick = function (dt) {
          u += dt * (busy && spun < 4 ? 1 : 0.35); var q = l.g, w = l.w, cx = beside ? 52 : w - R - 8, cy = 46, turned = u * 1.1, seg = Math.PI * 2 / 37; room(q, w, 84, u); if (!beside) { sitter(q, 22, 55, 2, u, 0); sitter(q, 54, 55, 6, u, 0); } baize(q, w, 44, 40, '#1f7a4a');
          for (var i = 0; i < R * 2 + 1; i++) if (i % 1 === 0) { var h = Math.sqrt(Math.max(0, (R + 1) * (R + 1) - (i - R) * (i - R))); K.px(q, cx - R + i, cy - h, 1, h * 2 + 2, INK); }
          rim.forEach(function (p) { var k = ((Math.floor((p[3] - turned) / seg) % 37) + 37) % 37, v = ORDER[k], c = p[2] > R - 2 ? C.y : p[2] > R - 7 ? C.w : p[2] > R - 8 ? C.y : p[2] > 17 ? v ? REDS[v] ? C.r : C.k : C.g : p[2] > 16 ? C.y : p[2] > 5 ? (Math.floor((p[3] - turned) * 4 / Math.PI + 80) % 2 ? C.w : C.l) : C.y; a[(p[1] + R) * (R * 2 + 1) + p[0] + R] = c; });
          var o = K.layer(R * 2 + 1, R * 2 + 1); o.g.putImageData(im, 0, 0); q.drawImage(o.c, cx - R, cy - R);
          if (busy) { spun += dt; if (spun < 3.2 && Math.random() < 0.3) Sound.play('reel'); }
          if (busy || past.length) { var e = clamp(1 - spun / 3.6, 0, 1), ang = turned + (ORDER.indexOf(n) + 0.5) * seg - (busy ? off * e * e : 0), rr = 22 + (busy ? e * 7 : 0); K.px(q, cx + Math.cos(ang) * rr - 1, cy + Math.sin(ang) * rr - 1, 4, 4, INK); K.px(q, cx + Math.cos(ang) * rr - 1, cy + Math.sin(ang) * rr - 1, 3, 3, '#ffffff'); }
          past.forEach(function (k, i) { var x = 3, y = 14 + i * 13; if (y > 70) return; K.px(q, x, y, 14, 11, INK); K.px(q, x, y, 13, 10, k ? REDS[k] ? '#c22c3c' : '#3a3158' : '#1f8f4e'); say(q, String(k), x + 7, y + 1, '#ffffff', 0, 1); }); purse(q, w);
          if (!busy || spun < 4.1) return; busy = false; go.disabled = false; past.unshift(n); past = past.slice(0, 5); var b = BETS.find(function (k) { return k[0] === bet; }), won = b[2](n); if (won) S.chips += 10 * b[1]; tell(msg, n + (n ? REDS[n] ? ' red. ' : ' black. ' : ' green. ') + (won ? 'You win ' + 10 * (b[1] - 1) + '!' : 'The house wins.'), won ? b[1] > 2 ? 2 : 1 : -1); go.label('SPIN AGAIN'); go.focus({ preventScroll: true });
        };
      },
      /* ---- five-card draw against three regulars ---- */
      poker: function () {
        var d, you = [], held = {}, them = [], pot = 0, stage = 0, u = 0, mood = -1, l, msg, hand, acts, who0 = ['DALE', 'ROSA', 'WALT']; board({ name: 'Poker', title: 'POKER' }); var small = H < 230, hi = small ? 62 : 74, up0 = small ? 9 : 0, tall = small ? 30 : 38; l = screen(Math.min(panel.w, 170), hi); if (small) panel.box.classList.add('slim'); add(l.c); msg = add(text('Five-card draw. Best hand takes the pot.', { w: panel.w })); hand = add(make('div', 'gm-hand')); acts = actions(); acts([button('DEAL - 5 CHIPS', deal, 'red')]);
        panel.tick = function (dt) { u += dt; var q = l.g, w = l.w; room(q, w, hi, u); [0, 1, 2].forEach(function (i) { sitter(q, w * (i + 0.5) / 3, 50 - up0, 8 + i, u, mood === i ? 1 : 0); }); baize(q, w, 38 - up0, hi - 38 + up0, '#24508f'); them.forEach(function (p, i) { var x = Math.round(w * (i + 0.5) / 3) - 24; if (p.out) { say(q, 'FOLDED', x + 25, 48 - up0, '#a9c0dd', 0, 1); return; } p.h.forEach(function (c, k) { cardAt(q, x + k * 8, 42 - up0, c, stage < 3); }); if (stage === 3) say(q, who0[i], x + 25, hi - 9, '#ffffff', 0, 1); }); if (pot) { var s = 'POT ' + pot, k = wide(s) + 8; K.px(q, (w - k) / 2, stage === 3 ? 0 : hi - 11, k, 11, '#120c2c'); say(q, s, w / 2 + 1, stage === 3 ? 2 : hi - 9, GOLD, 0, 1); } purse(q, w); };
        function lay() { hand.textContent = ''; you.forEach(function (c, i) { var b = make('button', 'gm-line slip'), s = screen(26, tall); b.type = 'button'; b.appendChild(s.c); function face() { bigCard(s.g, c, stage !== 1 || held[i], tall); b.classList.toggle('up', stage === 1 && !!held[i]); b.setAttribute('aria-pressed', !!held[i]); b.setAttribute('aria-label', (stage === 1 ? 'Hold ' : '') + saidCard(c)); } b.disabled = stage !== 1; b.addEventListener('click', function () { held[i] = !held[i]; Sound.play('move'); face(); }); face(); hand.appendChild(b); }); }
        function deal() { if (!afford(5, msg, acts)) return; d = deck(); held = {}; pot = 20; mood = -1; you = [0, 0, 0, 0, 0].map(function () { return d.pop(); }); them = who0.map(function (n) { return { name: n.charAt(0) + n.slice(1).toLowerCase(), h: [0, 0, 0, 0, 0].map(function () { return d.pop(); }) }; }); stage = 1; Sound.play('stop'); if (worth(you).k) keepers(you).forEach(function (c) { held[you.indexOf(c)] = true; }); lay(); msg.set(HANDS[worth(you).k] + '. Tap to keep, then draw.', '#ffffff'); acts([button('DRAW', draw0, 'red')]); }
        function draw0() { var said = []; you = you.map(function (c, i) { return held[i] ? c : d.pop(); }); them.forEach(function (p) { var k = keepers(p.h), n = 5 - k.length; while (k.length < 5) k.push(d.pop()); p.h = k; said.push(p.name + (said.length ? ' ' : ' draws ') + (n || 'none')); }); stage = 2; Sound.play('stop'); lay(); msg.set(HANDS[worth(you).k] + '. ' + said.join(', ') + '.', '#ffffff'); acts([button('BET 10', function () { bet(true); }, 'red'), button('CHECK', function () { bet(false); }, 'dim'), button('FOLD', function () { stage = 3; done(false); }, 'dim')]); }
        function bet(on) { if (on && S.chips < 10) on = false; if (on) { afford(10, msg); pot += 10; them.forEach(function (p) { p.out = worth(p.h).k === 0 && chance(10) < 8; if (!p.out) pot += 10; }); } stage = 3; done(true); }
        function done(mine0) {
          var in0 = them.filter(function (p) { return !p.out; }).map(function (p) { return { name: p.name, n: them.indexOf(p), w: worth(p.h) }; }); if (mine0) in0.push({ name: 'You', n: -1, w: worth(you) });
          var top = in0.reduce(function (a, b) { return beats(b.w, a.w) > 0 ? b : a; }), ties = in0.filter(function (p) { return beats(p.w, top.w) === 0; }), me0 = ties.some(function (p) { return p.n < 0; }), share = Math.floor(pot / ties.length); lay();
          if (me0) { S.chips += share; tell(msg, in0.length === 1 ? 'Everyone folds. You take ' + share + '.' : HANDS[top.w.k] + '. You take ' + (ties.length > 1 ? 'a share, ' : 'the pot, ') + share + '.', top.w.k > 3 ? 2 : 1); award('cards'); } else { mood = top.n; tell(msg, (mine0 ? '' : 'You fold. ') + top.name + ' wins with ' + ([0, 1, 4, 5, 6, 8].indexOf(top.w.k) >= 0 ? 'a ' : '') + HANDS[top.w.k].toLowerCase() + '.', -1); }
          acts([button('DEAL AGAIN', deal, 'red')]);
        }
      },
      /* ---- three reels ---- */
      slot: function () {
        var l, q, reels = [0, 1, 2].map(function (i) { return { at: i * 3, v: 0, stop: null }; }), busy = false, lit = 0, u = 0, msg, spinB, w, won0 = '', coins = [], pull = 0;
        board({ name: 'Slot machine', title: 'SLOTS' }); w = Math.min(panel.w, 160); l = screen(w, 78); q = l.g;
        add(l.c); msg = add(text('Match three to win big. Any pair gives your bet back.', { w: panel.w }));
        spinB = button('SPIN', spin, 'red'); add(row([spinB, button('PAYS', pays, 'sm dim')])); panel.key = function () { if (document.activeElement !== spinB) spin(); }; focus(spinB);
        function broke() { spinB.label('GET MORE CHIPS'); spinB.broke = true; }
        function roll() { return STRIP[chance(STRIP.length)]; }
        function spin() {
          if (busy) return;
          if (spinB.broke) { HOUSE.cage(); return; } if (!afford(5, msg, broke)) return;
          busy = true; won0 = ''; coins = []; pull = 1; msg.set('Good luck...'); Sound.play('stop');
          reels.forEach(function (r, i) { r.v = 15 + i * 2; r.want = roll(); r.stop = (calm() ? 0.2 : 0.7) + i * (calm() ? 0.1 : 0.45); });
        }
        function settle() {
          busy = false; var a = reels.map(function (r) { return r.want; }), won = a[0] === a[1] && a[1] === a[2] ? PAYS[a[0]] : a.filter(function (k) { return k === 0; }).length === 2 ? 10 : a[0] === a[1] || a[1] === a[2] || a[0] === a[2] ? 5 : 0;
          if (won) { S.chips += won; won0 = 'WIN ' + won; lit = 2.4; Sound.play(won >= 100 ? 'big' : 'win'); msg.set(won >= 250 ? 'JACKPOT! ' + won + ' chips!' : won >= 40 ? 'Three of a kind! ' + won + ' chips!' : won === 5 ? 'A pair. Bet returned.' : 'Two hard hats: ' + won + ' chips.', GOLD); for (var i = 0; i < (calm() ? 6 : won >= 40 ? 60 : 20); i++) coins.push({ x: w / 2, y: 40, vx: (Math.random() - 0.5) * 130, vy: -40 - Math.random() * 90, i: i }); if (won >= 20) award('slot'); }
          else { Sound.play('bad'); msg.set(['So close.', 'Not this time.', 'The house shrugs.', 'Spin again?'][Math.floor(Math.random() * 4)]); }
          spinB.label('SPIN AGAIN'); hud(); live.textContent = (won ? 'You won ' + won : 'No win') + '. ' + S.chips + ' chips left.'; save();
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
          box(q, 7, 64, w - 26, 10, '#120c2c'); say(q, 'CHIPS ' + S.chips, 11, 66, '#8fe3b0'); if (won0) say(q, won0, w - 24 - wide(won0), 66, GOLD); else say(q, 'BET 5', w - 24 - wide('BET 5'), 66, '#8d99b3');
          K.px(q, w - 11, 12, 11, 60, '#2a2140'); var ly = 16 + Math.round(Math.sin(pull * Math.PI) * 26); K.px(q, w - 12, 44, 6, 4, INK); K.px(q, w - 8, Math.min(ly, 46), 3, Math.abs(46 - ly) + 2, '#aeb8c9'); box(q, w - 10, ly - 4, 7, 7, '#ff4d45', '#ffb0a8', '#9c2a2e');
          coins = coins.filter(function (c) { return c.y < 90; }); coins.forEach(function (c) { c.vy += 210 * dt; c.x += c.vx * dt; c.y += c.vy * dt; K.px(q, c.x - 2, c.y - 2, 5, 5, '#9a5a12'); K.px(q, c.x - 1, c.y - 1, Math.sin(u * 14 + c.i) > 0 ? 3 : 1, 3, '#ffd83c'); });
          if (landed && all && busy) settle();
        };
      }
    };
    function pays() {
      board({ name: 'What pays', title: 'WHAT PAYS', closed: function () { HOUSE.slot(); } });
      [6, 5, 4, 3, 2, 1, 0].forEach(function (k) { var l = screen(130, 22); for (var i = 0; i < 3; i++) SYMBOL[k](l.g, 14 + i * 24, 11); say(l.g, PAYS[k] + '', 100, 7, GOLD); l.c.setAttribute('aria-hidden', 'true'); add(l.c); }); add(text('Two hard hats pay 10 and any other pair pays 5. A spin costs 5 chips.', { w: panel.w })); focus($('.gm-x', panel.box));
    }

    /* =====================================================
       The end, and the way out
       ===================================================== */
    function finish() {
      S.at = null; save(); notes = [];
      wipe(function () {
        mode = 'end'; wrap.classList.add('hush'); cv.style.display = 'none'; wrap.style.background = 'none';
        el.finale = CREW.map(function (c) { return c.ink; }); el.finale.lead = who; el.resting = false; el.redo(); Sound.play('big');
        setTimeout(function () { if (mode === 'end' && el.isConnected) ending(); }, calm() ? 0 : 2600);
      });
    }
    function ending() {
      board({ name: 'You made it to the end!', low: true, fixed: true }); panel.box.classList.add('slim');
      var min = Math.floor(S.time / 60), sec = Math.floor(S.time % 60);
      add(text(CREW[who].name + ': ' + percent() + '% IN ' + min + ':' + (sec < 10 ? '0' : '') + sec, { w: panel.w, ink: GOLD }));
      add(text('Next up: an audit internship in Dallas, then the Master of Accountancy.', { w: panel.w }));
      var out = button('RETURN TO SITE', function () { leave(); }, 'red'); add(row([out, button('EXPLORE', function () { shut(); wipe(function () { inside(); begin(who, S); }); }, 'sm dim'), button('RESTART', restart, 'sm dim')])); focus(out);
    }
    function leave() { Sound.play('ok'); stop(); el.finale = null; el.resting = false; home(); }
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
        if (panel.steer && (dir === 'left' || dir === 'right')) { panel.steer(dir, true); e.preventDefault(); e.stopPropagation(); return; }
        if (panel.hold && go && !document.activeElement.classList.contains('gm-x')) { if (!e.repeat) panel.hold(true); e.preventDefault(); e.stopPropagation(); return; }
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
        if (dir === 'left' || dir === 'right') { selecting.list.children[(who + (dir === 'left' ? 2 : 1)) % 3].focus(); e.preventDefault(); e.stopPropagation(); }
        else if (go && !e.repeat && !(document.activeElement && document.activeElement.closest('.gm-sel .gb'))) { selecting.go.click(); e.preventDefault(); e.stopPropagation(); }
        return;
      }
      if (mode !== 'play') return;
      if (dir) { keys[dir] = true; keys.newest = dir; Sound.wake(); e.preventDefault(); e.stopPropagation(); }
      else if (go) { if (e.target.closest && e.target.closest('.gm-hud button')) return; if (!e.repeat) act(); e.preventDefault(); e.stopPropagation(); }
      else if ((k === 'p' || k === 'Escape') && !e.repeat) { rest(); e.preventDefault(); e.stopPropagation(); }
    }
    function up(e) { var k = e.key.length === 1 ? e.key.toLowerCase() : e.key, d = KEYS[k]; if (d) keys[d] = false; if (panel && panel.steer && d) panel.steer(d, false); if (panel && panel.hold && (k === ' ' || k === 'Enter' || k === 'e')) { panel.hold(false); e.preventDefault(); } }
    document.addEventListener('keydown', down, true); document.addEventListener('keyup', up, true);
    function idle() { keys = {}; pad = [0, 0]; if (panel && panel.hold) panel.hold(false); if (panel && panel.steer) { panel.steer('left', false); panel.steer('right', false); } }
    window.addEventListener('blur', idle);

    var ro = window.ResizeObserver ? new ResizeObserver(function () { size(); }) : null;
    if (ro) ro.observe(el);
    size();
    function step(dt) {
      t += dt;
      if (mode === 'select' && selecting) drawSelect(dt);
      if (mode === 'play') {
        if (!panel && !wiping) update(dt);
        if (!panel) { if (banner) banner.t += dt; if (notes[0]) notes[0].t += dt; bits.forEach(function (b) { b.t += dt; }); }
        draw();
        if (flock >= 0) { flock += dt; for (var i = 0; i < 9; i++) K.bird(g, W / 2 + (i - 4) * 9 + Math.sin(i * 2) * flock * 60 + flock * 20, H / 2 - 40 - flock * (50 + i * 9), t * 14 + i * 1.7, '#ffffff', 1); if (flock > 3) flock = -1; }
      }
      if (panel && panel.tick) panel.tick(dt);
      drawWipe(dt);
    }
    requestAnimationFrame(function frame(now) {
      if (mode === 'gone') return;
      if (!el.isConnected) { stop(); return; }
      var dt = clamp((now - last) / 1000, 0, 0.05); last = now;
      if (el.clientWidth && W) step(dt);
      requestAnimationFrame(frame);
    });
    var $ = function (s, r) { return (r || document).querySelector(s); };
    try { kept = JSON.parse(localStorage.getItem(SAVE)); if (!kept || !kept.jobs || !CREW[kept.who]) kept = null; } catch (e) { kept = null; }
    if (kept) who = kept.who;
    wipe(function () { inside(); mode = 'select'; choose(); selecting.go.focus({ preventScroll: true }); });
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

  window.Maze = {
    start: function (el, kit, home) {
      K = kit; CREW = CREW || crew(); if (!FOLKS) cast(); Sound.init(); Sound.wake(); Sound.play('start');
      if (!document.getElementById('gm-css')) { var st = make('style'); st.id = 'gm-css'; st.textContent = CSS; document.head.appendChild(st); }
      el.game = new Game(el, home);
    }
  };
})();
