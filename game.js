/* =========================================================
   The game inside [redacted]: a hedge maze through Lucian's
   work, drawn in 3D with WebGL 2. Nothing is downloaded but
   this file: every shape, sound and picture is made here.
   One unit is about a metre. North is away from the camera.
   ========================================================= */
(function () {
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var mix = function (a, b, k) { return a + (b - a) * k; };
  var ease = function (k) { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  var calm = function () { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; };
  function dice(n) { return function () { n = n + 0x6D2B79F5 | 0; var q = Math.imul(n ^ n >>> 15, 1 | n); q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q; return ((q ^ q >>> 14) >>> 0) / 4294967296; }; }
  function shuffle(a, rnd) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor((rnd || Math.random)() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* =======================================================
     Matrices, column by column, the way WebGL reads them
     ======================================================= */
  function unit() { return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }
  function mul(a, b) {
    var o = new Array(16);
    for (var c = 0; c < 16; c += 4) for (var r = 0; r < 4; r++) o[c + r] = a[r] * b[c] + a[r + 4] * b[c + 1] + a[r + 8] * b[c + 2] + a[r + 12] * b[c + 3];
    return o;
  }
  function move(m, x, y, z) { var o = m.slice(); for (var i = 0; i < 4; i++) o[12 + i] = m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i]; return o; }
  function scale(m, x, y, z) { var o = m.slice(); for (var i = 0; i < 4; i++) { o[i] *= x; o[4 + i] *= y === undefined ? x : y; o[8 + i] *= z === undefined ? x : z; } return o; }
  function turn(m, axis, a) {
    var s = Math.sin(a), c = Math.cos(a), r = unit();
    if (axis === 'x') { r[5] = c; r[6] = s; r[9] = -s; r[10] = c; } else if (axis === 'y') { r[0] = c; r[2] = -s; r[8] = s; r[10] = c; } else { r[0] = c; r[1] = s; r[4] = -s; r[5] = c; }
    return mul(m, r);
  }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.sqrt(dot(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function look(eye, at) { var z = norm(sub(eye, at)), x = norm(cross([0, 1, 0], z)), y = cross(z, x); return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]; }
  function lens(fov, aspect, near, far) { var f = 1 / Math.tan(fov / 2), o = unit(); o[0] = f / aspect; o[5] = f; o[10] = (far + near) / (near - far); o[11] = -1; o[14] = 2 * far * near / (near - far); o[15] = 0; return o; }
  function flat(r, near, far) { var o = unit(); o[0] = o[5] = 1 / r; o[10] = -2 / (far - near); o[14] = -(far + near) / (far - near); return o; }

  /* =======================================================
     Shapes. Each corner is a place, a direction, a colour and
     a kind: 0 plain, 1 leaf, 2 lawn, 3 light, 4 polished, 5 sky
     ======================================================= */
  var INKS = {};
  function ink(c) { if (typeof c !== 'string') return c; return INKS[c] || (INKS[c] = [1, 3, 5].map(function (i) { return Math.pow(parseInt(c.substr(i, 2), 16) / 255, 2.2); })); }
  function shade(c, k) { c = ink(c); return [c[0] * k, c[1] * k, c[2] * k]; }
  function blend(a, b, k) { a = ink(a); b = ink(b); return [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]; }
  /* 24 bytes a corner: a place, a direction and a kind, a colour */
  function packed(v) {
    var n = v.length / 10, b = new ArrayBuffer(n * 24), f = new Float32Array(b), s = new Int8Array(b), u = new Uint16Array(b), i, k, a;
    for (i = 0, a = 0; i < n; i++, a += 10) { for (k = 0; k < 3; k++) { f[i * 6 + k] = v[a + k]; s[i * 24 + 12 + k] = Math.round(v[a + 3 + k] * 127); u[i * 12 + 8 + k] = Math.min(65535, Math.round(v[a + 6 + k] * 32767)); } s[i * 24 + 15] = v[a + 9]; }
    return b;
  }
  function Mesh() { this.v = []; this.i = []; this.n = 0; this.m = unit(); this.stack = []; this.warp = null; }
  Mesh.prototype = {
    push: function (m) { this.stack.push(this.m); if (m) this.m = m; return this; },
    pop: function () { this.m = this.stack.pop(); return this; },
    /* do something somewhere, then come back */
    at: function (x, y, z, fn, ry, rx, rz) { this.push(move(this.m, x, y, z)); if (ry) this.m = turn(this.m, 'y', ry); if (rx) this.m = turn(this.m, 'x', rx); if (rz) this.m = turn(this.m, 'z', rz); fn(this); return this.pop(); },
    dot: function (x, y, z, nx, ny, nz, c, k) {
      if (this.warp) { var w = this.warp(x, y, z); x = w[0]; y = w[1]; z = w[2]; }
      var m = this.m, a = m[0] * nx + m[4] * ny + m[8] * nz, b = m[1] * nx + m[5] * ny + m[9] * nz, d = m[2] * nx + m[6] * ny + m[10] * nz, l = Math.sqrt(a * a + b * b + d * d) || 1;
      this.v.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14], a / l, b / l, d / l, c[0], c[1], c[2], k || 0);
      return this.n++;
    },
    quad: function (a, b, c, d) { this.i.push(a, b, c, a, c, d); },
    /* a box with rounded edges; round it all the way and it is a ball */
    box: function (w, h, d, r, c, k) {
      c = ink(c); var half = [w / 2, h / 2, d / 2], self = this; r = Math.min(r || 0, half[0], half[1], half[2]);
      var cuts = half.map(function (s) { return r ? [-s, -s + r * 0.42, -s + r, s - r, s - r * 0.42, s] : [-s, s]; });
      [[0, 1, 2], [1, 2, 0], [2, 0, 1]].forEach(function (ax) {
        [-1, 1].forEach(function (side) {
          var U = cuts[ax[0]], V = cuts[ax[1]], rows = [], p = [0, 0, 0], u, v, i;
          for (v = 0; v < V.length; v++) for (u = 0; u < U.length; u++) {
            p[ax[0]] = U[u]; p[ax[1]] = V[v]; p[ax[2]] = side * half[ax[2]];
            var q = p.slice(), nn = [0, 0, 0];
            if (r) { for (i = 0; i < 3; i++) { var s = half[i] - r, e = clamp(p[i], -s, s); nn[i] = p[i] - e; q[i] = e; } nn = norm(nn); for (i = 0; i < 3; i++) q[i] += nn[i] * r; } else nn[ax[2]] = side;
            rows.push(self.dot(q[0], q[1], q[2], nn[0], nn[1], nn[2], c, k));
          }
          for (v = 0; v < V.length - 1; v++) for (u = 0; u < U.length - 1; u++) { var a = v * U.length + u, b = a + 1, f = b + U.length, g = a + U.length; if (side > 0) self.quad(rows[a], rows[b], rows[f], rows[g]); else self.quad(rows[a], rows[g], rows[f], rows[b]); }
        });
      });
      return this;
    },
    /* a profile spun round the upright axis: [radius, height] from bottom to top */
    spin: function (line, seg, c, k, smooth) {
      c = ink(c); var i, j, self = this, rings = [];
      function nrm(a, b) { var x = b[1] - a[1], y = a[0] - b[0], l = Math.sqrt(x * x + y * y) || 1; return [x / l, y / l]; }
      function ring(p, q) { var out = []; for (j = 0; j <= seg; j++) { var a = j / seg * Math.PI * 2, s = Math.sin(a), o = Math.cos(a); out.push(self.dot(p[0] * s, p[1], p[0] * o, q[0] * s, q[1], q[0] * o, c, k)); } return out; }
      for (i = 0; i < line.length - 1; i++) {
        var n = nrm(line[i], line[i + 1]), n0 = n, n1 = n, before, after;
        if (smooth) { if (i) { before = nrm(line[i - 1], line[i]); n0 = [n[0] + before[0], n[1] + before[1]]; } if (i < line.length - 2) { after = nrm(line[i + 1], line[i + 2]); n1 = [n[0] + after[0], n[1] + after[1]]; } }
        rings.push(ring(line[i], n0), ring(line[i + 1], n1));
      }
      for (i = 0; i < rings.length; i += 2) for (j = 0; j < seg; j++) self.quad(rings[i][j], rings[i][j + 1], rings[i + 1][j + 1], rings[i + 1][j]);
      return this;
    },
    rod: function (r0, r1, h, seg, c, k) { return this.spin([[0, 0], [r0, 0], [r1, h], [0, h]], seg, c, k); },
    ball: function (rx, ry, rz, c, k, seg, from, to) {
      var line = [], n = Math.max(5, Math.round((seg || 14) * 0.6)); from = from === undefined ? -1 : from; to = to === undefined ? 1 : to;
      for (var i = 0; i <= n; i++) { var a = mix(from, to, i / n) * Math.PI / 2; line.push([Math.cos(a), Math.sin(a)]); }
      this.push(scale(this.m, rx, ry, rz)); var w = this.warp; this.spin(line, seg || 14, c, k, true); this.warp = w; return this.pop();
    },
    hoop: function (R, r, seg, c, k, arc) {
      c = ink(c); var rings = [], i, j, n = 8; arc = arc || Math.PI * 2;
      for (i = 0; i <= seg; i++) { rings.push([]); var a = i / seg * arc, s = Math.sin(a), o = Math.cos(a); for (j = 0; j <= n; j++) { var b = j / n * Math.PI * 2, e = Math.cos(b), f = Math.sin(b); rings[i].push(this.dot((R + r * e) * o, (R + r * e) * s, r * f, e * o, e * s, f, c, k)); } }
      for (i = 0; i < seg; i++) for (j = 0; j < n; j++) this.quad(rings[i][j], rings[i + 1][j], rings[i + 1][j + 1], rings[i][j + 1]);
      return this;
    },
    /* a flat outline pushed out along z: gables, arches */
    slab: function (pts, d, c, k) {
      c = ink(c); var self = this, n = pts.length, i, f = [], b = [];
      pts.forEach(function (p) { f.push(self.dot(p[0], p[1], d / 2, 0, 0, 1, c, k)); b.push(self.dot(p[0], p[1], -d / 2, 0, 0, -1, c, k)); });
      for (i = 1; i < n - 1; i++) { self.i.push(f[0], f[i], f[i + 1]); self.i.push(b[0], b[i + 1], b[i]); }
      for (i = 0; i < n; i++) { var p = pts[i], q = pts[(i + 1) % n], nx = q[1] - p[1], ny = p[0] - q[0]; self.quad(self.dot(p[0], p[1], d / 2, nx, ny, 0, c, k), self.dot(p[0], p[1], -d / 2, nx, ny, 0, c, k), self.dot(q[0], q[1], -d / 2, nx, ny, 0, c, k), self.dot(q[0], q[1], d / 2, nx, ny, 0, c, k)); }
      return this;
    },
    /* one leaf, folded along its middle and facing roughly outward */
    leaf: function (x, y, z, n, size, c, rnd, long) {
      n = norm([n[0] + (rnd() - 0.5) * 1.3, n[1] + (rnd() - 0.5) * 1.1 + 0.15, n[2] + (rnd() - 0.5) * 1.3]);
      var a = norm(cross(n, Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), b = cross(n, a), s = Math.sin(rnd() * 6.3), o = Math.cos(rnd() * 6.3), l = Math.sqrt(s * s + o * o) || 1; s /= l; o /= l;
      var u = [a[0] * o + b[0] * s, a[1] * o + b[1] * s, a[2] * o + b[2] * s], w = cross(n, u), L = size * (long || 1), W = size * 0.52, up = size * 0.2;
      var self = this, p = function (e, f, g) { return self.dot(x + u[0] * e + w[0] * f + n[0] * g, y + u[1] * e + w[1] * f + n[1] * g, z + u[2] * e + w[2] * f + n[2] * g, n[0] + w[0] * f * 2.2, n[1] + w[1] * f * 2.2, n[2] + w[2] * f * 2.2, c, 1); };
      var t = p(L * 0.5, 0, 0), e = p(-L * 0.5, 0, 0), g = p(0, W * 0.5, up), h = p(0, -W * 0.5, up);
      this.i.push(e, g, t, e, t, h);
    }
  };

  /* =======================================================
     Drawing: one shader for everything, and one that only
     measures depth from the sun, for the shadows
     ======================================================= */
  var VS = '#version 300 es\nprecision highp float;layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec3 aC;layout(location=3) in float aK;uniform mat4 uV,uM,uS;uniform float uT;out vec3 vP,vN,vC,vS;out float vK;' +
    'void main(){vec4 p=uM*vec4(aP,1.);if(aK>.5&&aK<1.5){float s=uT*1.7+p.x*.7+p.z*.9;p.xz+=vec2(sin(s),cos(s*.8))*.018*clamp(p.y,0.,2.)+vec2(sin(s*3.1+p.y*7.))*.006;}vP=p.xyz;vN=mat3(uM)*aN;vC=aC*2.;vK=aK;vec4 q=uS*p;vS=q.xyz*.5+.5;gl_Position=uV*p;}';
  var FS = '#version 300 es\nprecision highp float;precision highp sampler2DShadow;in vec3 vP,vN,vC,vS;in float vK;uniform sampler2DShadow uD;uniform sampler2D uG;uniform vec3 uE,uL;uniform vec4 uF,uW;uniform float uT,uZ,uB,uI,uH;out vec4 o;' +
    'float r(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}' +
    'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(r(i),r(i+vec2(1,0)),f.x),mix(r(i+vec2(0,1)),r(i+vec2(1,1)),f.x),f.y);}' +
    'float sh(){if(vS.x<0.||vS.y<0.||vS.x>1.||vS.y>1.||vS.z>1.)return 1.;float s=0.;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)s+=texture(uD,vec3(vS.xy+vec2(i,j)*uB,vS.z-.0016));return s/9.;}' +
    'vec3 film(vec3 c){return clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);}' +
    'void main(){if(uH>.01){vec2 z=mod(floor(gl_FragCoord.xy),4.);float b=mod(z.x*2.+z.y*3.+mod(z.x*z.y,2.)*5.,16.)/16.+.03;if(b<uH)discard;}vec3 V=normalize(uE-vP);if(vK>4.5){vec3 d=-V;float y=max(d.y,0.);vec3 s=mix(vec3(.98,.78,.55),vec3(.30,.56,.86),smoothstep(0.,.42,y));float g=max(dot(d,uL),0.);vec2 q=d.xz/(y+.16);float w=smoothstep(.52,.86,n(q*1.6+uT*.012)*.62+n(q*3.7+uT*.02)*.38)*smoothstep(.02,.2,y);s=mix(s,vec3(1.,.95,.88),w*.75);s+=vec3(1.,.75,.4)*(pow(g,28.)*.35+pow(g,400.));o=vec4(s,1.);o.rgb=mix(o.rgb,uF.rgb,uZ);return;}' +
    'vec3 N=normalize(vN);if(vK>.5&&vK<1.5&&dot(N,V)<0.)N=-N;vec3 a=vC;float ao=1.,gl=0.;' +
    'if(vK>1.5&&vK<2.5){vec2 q=vP.xz;vec4 m=texture(uG,(q-uW.xy)/uW.zw);float inn=step(uW.x+.1,q.x)*step(uW.y+.1,q.y)*step(q.x,uW.x+uW.z-.1)*step(q.y,uW.y+uW.w-.1);float st=step(.5,fract((q.x+q.y*.0)/3.));float g=n(q*1.3)*.5+n(q*7.)*.3+n(q*vec2(31.,19.))*.45;' +
    'a=mix(vec3(.036,.105,.022),vec3(.105,.225,.045),g)*(1.+.13*(st-.5)*inn);vec3 e=mix(vec3(.26,.17,.09),vec3(.42,.30,.17),n(q*2.6)*.6+n(q*17.)*.4);float k=smoothstep(.32,.62,m.g+(n(q*5.)-.5)*.45)*inn;a=mix(a,e,k);vec3 pv=vec3(.46,.43,.38)*(.8+.3*r(floor(q*2.2)));vec2 b=abs(fract(q*2.2)-.5);pv*=1.-.45*smoothstep(.43,.49,max(b.x,b.y));a=mix(a,pv,step(.5,m.b)*inn);ao=mix(1.,m.r,inn);}' +
    'if(vK>2.5&&vK<3.5){o=vec4(pow(film(a*1.9),vec3(.4545)),1.);o.rgb=mix(o.rgb,uF.rgb,uZ);return;}' +
    'float d=dot(N,uL),l=vK>.5&&vK<1.5?clamp(d*.75+.3,0.,1.):max(d,0.),s=sh();vec3 sun=mix(vec3(3.05,2.48,1.72),vec3(1.9,1.42,1.05),uI)*l*s,sky=mix(mix(vec3(.30,.27,.17),vec3(.52,.68,.95),N.y*.5+.5)*.92,mix(vec3(.62,.30,.42),vec3(.72,.56,.62),N.y*.5+.5),uI)*ao;vec3 c=a*(sun+sky);' +
    'if(vK>.5&&vK<1.5)c+=a*vec3(.9,1.,.25)*pow(max(dot(-V,uL),0.),2.)*s*.6;' +
    'if(vK>3.5){vec3 H=normalize(uL+V);c+=vec3(1.,.92,.8)*pow(max(dot(N,H),0.),60.)*s*1.5+vec3(.5,.65,.9)*pow(1.-max(dot(N,V),0.),4.)*.35;}else if(vK<.5)c+=vec3(.55,.62,.75)*pow(1.-max(dot(N,V),0.),3.)*.16*a*3.;' +
    'c=film(c*.86);c=pow(c,vec3(.4545));float f=clamp((length(uE-vP)-uF.w)/(uF.w*2.2),0.,.82);c=mix(c,vec3(.86,.80,.72),f*f);o=vec4(mix(c,uF.rgb,uZ),1.);}';
  var DS = '#version 300 es\nprecision highp float;layout(location=0) in vec3 aP;uniform mat4 uS,uM;void main(){gl_Position=uS*uM*vec4(aP,1.);}', DF = '#version 300 es\nprecision mediump float;out vec4 o;void main(){o=vec4(1.);}';
  var SUN = norm([-0.72, 0.86, 0.34]), SHADOW = 2048;

  function Stage(cv) {
    var gl = cv.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    function program(v, f) {
      var p = gl.createProgram();
      [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (s) { var o = gl.createShader(s[0]); gl.shaderSource(o, s[1]); gl.compileShader(o); gl.attachShader(p, o); });
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'shader');
      var u = {}; for (var i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { var a = gl.getActiveUniform(p, i).name; u[a] = gl.getUniformLocation(p, a); }
      return { p: p, u: u };
    }
    var main = program(VS, FS), depth = program(DS, DF), bound = null, now = main;
    var tex = gl.createTexture(), fb = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]].forEach(function (t) { gl.texParameteri(gl.TEXTURE_2D, t[0], t[1]); });
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    var ground = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, ground); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 0, 0, 255]));
    gl.enable(gl.DEPTH_TEST);
    var area = [0, 0, 1, 1];
    return {
      gl: gl,
      load: function (mesh) {
        var vao = gl.createVertexArray(), v = gl.createBuffer(), i = gl.createBuffer();
        gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, v); gl.bufferData(gl.ARRAY_BUFFER, packed(mesh.v), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(mesh.i), gl.STATIC_DRAW);
        [[0, 3, gl.FLOAT, false, 0], [1, 3, gl.BYTE, true, 12], [3, 1, gl.BYTE, false, 15], [2, 3, gl.UNSIGNED_SHORT, true, 16]].forEach(function (a) { gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], a[2], a[3], 24, a[4]); });
        gl.bindVertexArray(null); bound = null;
        return { vao: vao, n: mesh.i.length };
      },
      /* what the lawn is like at each spot: how shaded, how worn, whether it is paved */
      lawn: function (w, h, data, at) {
        gl.bindTexture(gl.TEXTURE_2D, ground); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
        [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (t) { gl.texParameteri(gl.TEXTURE_2D, t[0], t[1]); }); area = at;
      },
      draw: function (thing, m) { if (bound !== thing) { gl.bindVertexArray(thing.vao); bound = thing; } gl.uniformMatrix4fv(now.u.uM, false, m || unit()); gl.drawElements(gl.TRIANGLES, thing.n, gl.UNSIGNED_INT, 0); },
      fade: function (k) { if (now === main) gl.uniform1f(main.u.uZ, k); },
      /* one picture: first what the sun sees, then what the camera sees */
      shoot: function (o, paint) {
        var c = o.focus, R = o.reach, step = 2 * R / SHADOW, s = look(SUN.map(function (v) { return v * 60; }), [0, 0, 0]);
        var u = Math.round((s[0] * c[0] + s[4] * c[1] + s[8] * c[2]) / step) * step, w = Math.round((s[1] * c[0] + s[5] * c[1] + s[9] * c[2]) / step) * step, q = s[2] * c[0] + s[6] * c[1] + s[10] * c[2];
        s = s.slice(); s[12] = -u; s[13] = -w; s[14] = -q; s = mul(flat(R, -70, 70), s);
        bound = null;
        if (o.shadows !== false) {
          now = depth; gl.useProgram(depth.p); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, SHADOW, SHADOW); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); gl.uniformMatrix4fv(depth.u.uS, false, s); paint(true); gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null); bound = null;
        }
        now = main; gl.useProgram(main.p); gl.viewport(0, 0, o.w, o.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(main.u.uD, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, ground); gl.uniform1i(main.u.uG, 1); gl.activeTexture(gl.TEXTURE0);
        gl.uniformMatrix4fv(main.u.uV, false, o.view); gl.uniformMatrix4fv(main.u.uS, false, s); gl.uniform1f(main.u.uB, 1.1 / SHADOW); gl.uniform1f(main.u.uT, o.t); gl.uniform3fv(main.u.uE, o.eye); gl.uniform3fv(main.u.uL, SUN); gl.uniform4fv(main.u.uF, (o.veil || [0.07, 0.1, 0.09]).concat(o.haze || 40)); gl.uniform4fv(main.u.uW, area); gl.uniform1f(main.u.uZ, 0); gl.uniform1f(main.u.uI, o.lamps ? 1 : 0);
        paint(false);
      },
      drop: function () { var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
    };
  }

  /* =======================================================
     People: jointed figures, each part drawn around its own
     joint so it can turn there
     ======================================================= */
  var CREW = [
    { id: 'laborer', name: 'General Laborer', line: 'First on site, last to leave. Work boots, tan duck pants, and a hammer that knows the way.', skin: '#e9b48c', hair: '#5a3322', top: '#ee7420', legs: '#b98a52', patch: '#a3763f', shoe: '#6b4128', sole: '#2b1c14', hat: '#ffc22e', glove: '#d9bb86', belt: '#5a3420', prop: 'hammer' },
    { id: 'super', name: 'Superintendent', line: 'Runs the schedule, the crew and the coffee pot. Always knows what comes next.', skin: '#b97a50', hair: '#221d22', top: '#2f66c4', legs: '#cdb27c', shoe: '#f6f6f4', sole: '#cfd4dc', hat: '#f7f8fa', collar: '#ffffff', prop: 'plans' },
    { id: 'auditor', name: 'Auditor', line: 'Trusts the numbers after checking them twice. Finds the one line that doesn’t tie.', skin: '#f0c19d', hair: '#4a2c1c', top: '#5a6c8e', legs: '#33363e', shoe: '#f6f6f4', sole: '#cfd4dc', collar: '#ffffff', zip: true, glasses: true, prop: 'clipboard' }
  ];
  var FOLKS = [
    { skin: '#c98d63', hair: '#2a2226', top: '#d8d4c8', legs: '#4a5a78', shoe: '#4a3426', sole: '#231712', hat: '#f7f8fa', vest: '#f08a24' },
    { skin: '#f0c6a4', hair: '#b06a34', top: '#c8506a', legs: '#e8dfce', shoe: '#8a4a3a', sole: '#3a201a', long: true },
    { skin: '#8d5a3a', hair: '#1c181c', top: '#3f8f78', legs: '#38405a', shoe: '#f2f2f0', sole: '#c6ccd4', hat: '#ffc22e' },
    { skin: '#e6b28e', hair: '#d8d6d2', top: '#7a5a9a', legs: '#5a5650', shoe: '#5a3a28', sole: '#2a1a12', glasses: true },
    /* at the tables: the dealer, Dale, Rosa and Walt */
    { skin: '#a86c46', hair: '#1c181c', top: '#f4f4f2', legs: '#1d1d26', shoe: '#15151c', sole: '#0c0c10', vest: '#1d1d26', bow: true },
    { skin: '#efc09c', hair: '#8a4a24', top: '#a83c32', legs: '#33415f', shoe: '#6b4128', sole: '#2b1c14' },
    { skin: '#c98d63', hair: '#2a1a16', top: '#2f8f86', legs: '#23252f', shoe: '#23252f', sole: '#101016', long: true },
    { skin: '#e9b894', hair: '#d8d6d2', top: '#46507a', legs: '#6a6458', shoe: '#4a3426', sole: '#231712', glasses: true, collar: '#ffffff' }
  ];
  function person(gl, o) {
    var P = {}, dark = function (c, k) { return shade(c, k); };
    function part(name, fn) { var m = new Mesh(); fn(m); P[name] = gl.load(m); }
    part('torso', function (m) {
      m.warp = function (x, y, z) { var k = 0.9 + 0.13 * clamp(y / 0.5, 0, 1); return [x * k, y, z * (0.94 + 0.08 * clamp(y / 0.3, 0, 1) - 0.1 * clamp((y - 0.34) / 0.2, 0, 1))]; };
      m.at(0, 0.27, 0, function () { m.box(0.46, 0.56, 0.29, 0.12, o.top); });
      m.at(0, 0.02, 0, function () { m.box(0.45, 0.07, 0.29, 0.03, o.belt ? o.belt : dark(o.top, 0.72)); });
      m.warp = null;
      if (o.vest) { [-0.14, 0.14].forEach(function (x) { m.at(x, 0.27, 0, function () { m.box(0.15, 0.5, 0.315, 0.07, o.vest); }); }); if (o.bow) { [-1, 1].forEach(function (s) { m.at(s * 0.035, 0.49, 0.15, function () { m.box(0.06, 0.05, 0.02, 0.01, '#c8283a'); }, 0, 0, s * 0.2); }); } else m.at(0, 0.2, 0, function () { m.box(0.472, 0.05, 0.322, 0.02, '#f4f2c0'); }); }
      if (o.zip) {
        /* collar of the shirt, the open neck of the pullover, and the zip */
        m.at(0, 0.47, 0.13, function () { m.slab([[-0.075, 0.07], [0, -0.09], [0.075, 0.07]], 0.02, '#ffffff'); }, 0, -0.24);
        m.at(0, 0.32, 0.148, function () { m.box(0.014, 0.12, 0.012, 0.004, '#e2e8f0', 4); }); m.at(0, 0.25, 0.152, function () { m.box(0.026, 0.04, 0.012, 0.005, '#c3ccd8', 4); });
        m.at(0, 0.5, -0.005, function () { m.spin([[0.118, 0], [0.128, 0.03], [0.118, 0.085], [0.1, 0.085]], 18, dark(o.top, 0.8), 0, true); });
        [-1, 1].forEach(function (s) { m.at(s * 0.052, 0.545, 0.108, function () { m.box(0.07, 0.05, 0.02, 0.008, '#ffffff'); }, s * 0.35, -0.3, s * -0.55); });
      } else if (o.collar) {
        m.at(0, 0.51, 0.005, function () { m.spin([[0.13, 0], [0.135, 0.02], [0.115, 0.045]], 18, dark(o.top, 0.8), 0, true); });
        [-1, 1].forEach(function (s) { m.at(s * 0.052, 0.53, 0.112, function () { m.box(0.075, 0.05, 0.02, 0.008, o.collar); }, s * 0.35, -0.35, s * -0.6); });
      } else {
        [-1, 1].forEach(function (s) { m.at(s * 0.06, 0.515, 0.1, function () { m.box(0.09, 0.055, 0.024, 0.01, dark(o.top, 0.82)); }, s * 0.35, -0.4, s * -0.5); });
        if (!o.vest) { m.at(0, 0.28, 0.146, function () { m.box(0.03, 0.42, 0.012, 0.004, dark(o.top, 0.84)); }); for (var b = 0; b < 4; b++) m.at(0, 0.12 + b * 0.1, 0.154, function () { m.ball(0.009, 0.009, 0.005, '#fff2dc', 0, 6); }); m.at(0.125, 0.35, 0.142, function () { m.box(0.11, 0.11, 0.016, 0.008, dark(o.top, 0.88)); }); }
      }
      if (o.belt) { m.at(0, 0.02, 0.148, function () { m.box(0.06, 0.05, 0.014, 0.006, '#e6c25a', 4); }); [-1, 1].forEach(function (s) { m.at(s * 0.2, -0.06, 0.07, function () { m.box(0.1, 0.15, 0.13, 0.03, '#7a4a2a'); m.at(0, 0.07, 0, function () { m.box(0.11, 0.03, 0.14, 0.012, '#8f5a34'); }); }); }); }
    });
    part('hips', function (m) { m.at(0, -0.03, 0, function () { m.box(0.4, 0.2, 0.27, 0.09, o.legs); }); });
    part('thigh', function (m) { m.at(0, -0.19, 0, function () { m.warp = function (x, y, z) { var k = 1 + 0.13 * clamp(y / 0.2 + 0.5, 0, 1); return [x * k, y, z * k]; }; m.box(0.17, 0.44, 0.19, 0.075, o.legs); m.warp = null; if (o.patch) m.at(0, -0.09, 0.085, function () { m.box(0.135, 0.22, 0.03, 0.012, o.patch); }); }); });
    part('shin', function (m) {
      m.at(0, -0.15, 0, function () { m.box(0.158, 0.36, 0.172, 0.06, o.legs); }); m.at(0, -0.31, 0, function () { m.box(0.17, 0.05, 0.184, 0.02, dark(o.legs, 0.84)); });
      m.at(0, -0.385, 0.045, function () { m.box(0.15, 0.12, 0.29, 0.055, o.shoe); }); m.at(0, -0.435, 0.045, function () { m.box(0.158, 0.035, 0.3, 0.014, o.sole); });
      if (o.belt) { m.at(0, -0.31, 0.01, function () { m.box(0.152, 0.1, 0.18, 0.04, dark(o.shoe, 1.15)); }); for (var i = 0; i < 3; i++) m.at(0, -0.33 - i * 0.02, 0.1 + i * 0.03, function () { m.box(0.07, 0.01, 0.014, 0.004, '#e8c98a'); }); }
    });
    part('arm', function (m) { m.ball(0.082, 0.085, 0.088, o.top); m.at(0, -0.13, 0, function () { m.box(0.135, 0.3, 0.145, 0.065, o.top); }); });
    function fore(m) {
      m.at(0, -0.1, 0, function () { m.box(0.118, 0.27, 0.126, 0.056, o.top); }); m.at(0, -0.205, 0, function () { m.box(0.13, 0.04, 0.138, 0.018, o.zip || o.collar ? (o.zip ? '#ffffff' : dark(o.top, 0.78)) : dark(o.top, 0.82)); });
      m.at(0, -0.275, 0.004, function () { m.box(0.092, 0.12, 0.1, 0.042, o.glove || o.skin); m.at(0.044, 0.02, 0.03, function () { m.box(0.036, 0.075, 0.042, 0.017, o.glove || o.skin); }, 0, 0, -0.4); });
    }
    part('fore', fore);
    part('hand', function (m) {
      fore(m);
      if (o.prop === 'hammer') m.at(0, -0.28, 0, function () { m.at(0, 0, 0.1, function () { m.box(0.032, 0.036, 0.4, 0.014, '#c08a4c'); }); m.at(0, 0, 0.3, function () { m.box(0.056, 0.17, 0.062, 0.018, '#b8c2d0', 4); m.at(0, -0.1, 0, function () { m.box(0.07, 0.05, 0.074, 0.018, '#d8dfe8', 4); }); m.at(0, 0.11, 0, function () { m.box(0.03, 0.09, 0.04, 0.01, '#98a4b4', 4); }, 0, 0.35); }); });
      if (o.prop === 'plans') m.at(0.02, -0.28, 0, function () { m.at(0, 0, -0.2, function () { m.rod(0.042, 0.042, 0.5, 14, '#eef4ff'); m.at(0, 0.2, 0, function () { m.rod(0.046, 0.046, 0.05, 14, '#2f66c4'); }); }, 0, Math.PI / 2); });
      if (o.prop === 'clipboard') m.at(0.07, -0.25, 0.05, function () { m.box(0.022, 0.34, 0.25, 0.008, '#9a6236'); m.at(0.014, -0.01, 0, function () { m.box(0.008, 0.29, 0.21, 0.002, '#ffffff'); for (var i = 0; i < 5; i++) m.at(0.006, 0.09 - i * 0.045, 0.01, function () { m.box(0.004, 0.012, 0.14 - i % 2 * 0.04, 0, i === 3 ? '#d8453b' : '#8d99b3'); }); }); m.at(0.012, 0.16, 0, function () { m.box(0.03, 0.04, 0.09, 0.01, '#c3ccd8', 4); }); });
    });
    part('head', function (m) {
      var s = o.skin, y;
      m.at(0, -0.02, 0, function () { m.rod(0.075, 0.07, 0.1, 12, dark(s, 0.86)); });
      m.at(0, 0.23, 0, function () {
        m.warp = function (x, y, z) { var j = y < 0 ? 1 - 0.13 * Math.pow(-y / 0.215, 2) : 1; return [x * j, y, z * (y < 0 ? 1 - 0.06 * (-y / 0.215) : 1)]; }; m.box(0.36, 0.43, 0.37, 0.165, s); m.warp = null;
        [-1, 1].forEach(function (k) {
          m.at(k * 0.183, -0.01, -0.01, function () { m.ball(0.028, 0.05, 0.04, dark(s, 0.92), 0, 10); });
          m.at(k * 0.077, 0.018, 0.174, function () { m.ball(0.029, 0.037, 0.013, '#ffffff', 0, 12); m.at(-k * 0.003, -0.002, 0.007, function () { m.ball(0.022, 0.03, 0.011, '#2a1c1c', 0, 12); m.at(0.007, 0.012, 0.009, function () { m.ball(0.007, 0.008, 0.004, '#ffffff', 3, 6); }); }); });
          m.at(k * 0.078, 0.082, 0.18, function () { m.box(0.07, 0.016, 0.02, 0.007, o.hair === '#d8d6d2' ? '#b8b4ae' : dark(o.hair, 0.8)); }, 0, 0, k * -0.1);
          m.at(k * 0.112, -0.065, 0.153, function () { m.ball(0.032, 0.02, 0.014, blend(s, '#e8705a', 0.32), 0, 10); });
        });
        m.at(0, -0.035, 0.188, function () { m.ball(0.024, 0.026, 0.026, dark(s, 0.95), 0, 10); });
        m.at(0, -0.078, 0.177, function () { m.push(turn(m.m, 'z', Math.PI * 1.2)); m.hoop(0.042, 0.0065, 12, blend(s, '#5a1f1a', 0.75), 0, Math.PI * 0.6); m.pop(); }, 0, 0.1);
        if (o.glasses) { [-1, 1].forEach(function (k) { m.at(k * 0.078, 0.014, 0.198, function () { m.hoop(0.052, 0.0065, 20, '#2b2f3a', 4); }); m.at(k * 0.165, 0.022, 0.1, function () { m.box(0.008, 0.01, 0.19, 0.003, '#2b2f3a'); }, k * -0.16); }); m.at(0, 0.02, 0.202, function () { m.box(0.05, 0.009, 0.009, 0.003, '#2b2f3a'); }); }
        if (o.hat) {
          m.at(0, 0.05, -0.02, function () { m.box(0.37, 0.16, 0.345, 0.12, o.hair); });
          m.at(0, 0.1, -0.004, function () {
            m.push(scale(m.m, 1, 1, 1.12)); m.spin([[0.206, 0], [0.206, 0.045], [0.198, 0.1], [0.165, 0.155], [0.105, 0.19], [0, 0.202]], 26, o.hat, 4, true); m.spin([[0.2, -0.004], [0.238, -0.008], [0.24, 0.008], [0.2, 0.02]], 26, o.hat, 4, true); m.pop();
            m.at(0, 0.004, 0.2, function () { m.box(0.27, 0.018, 0.13, 0.009, o.hat, 4); }, 0, 0.14);
            [-0.055, 0, 0.055].forEach(function (x) { m.push(turn(move(m.m, x, 0, 0), 'y', Math.PI / 2)); m.at(0, 0.004, 0, function () { m.push(scale(m.m, 1.12, 1, 1)); m.hoop(x ? 0.188 : 0.2, 0.011, 18, dark(o.hat, 0.93), 4, Math.PI); m.pop(); }); m.pop(); });
            m.at(0, 0.05, 0.224, function () { m.box(0.07, 0.05, 0.02, 0.008, dark(o.hat, 0.7)); }, 0, -0.1);
          });
        } else {
          var hr = o.hair;
          m.at(0, 0.1, -0.035, function () { m.box(0.4, 0.3, 0.36, 0.15, hr); }); m.at(0, -0.02, -0.085, function () { m.box(0.375, 0.3, 0.24, 0.11, hr); });
          for (y = 0; y < 5; y++) m.at(-0.13 + y * 0.062, 0.17 + Math.sin(y * 1.2) * 0.02, 0.13, function () { m.box(0.09, 0.09, 0.12, 0.04, dark(hr, 1 + (y % 2) * 0.18)); }, 0.1, -0.5, 0.35 - y * 0.12);
          [-1, 1].forEach(function (k) { m.at(k * 0.175, 0.03, 0.05, function () { m.box(0.05, 0.14, 0.08, 0.02, dark(hr, 0.92)); }); });
          if (o.long) { m.at(0, -0.13, -0.12, function () { m.box(0.36, 0.34, 0.16, 0.08, hr); }); [-1, 1].forEach(function (k) { m.at(k * 0.17, -0.09, -0.02, function () { m.box(0.08, 0.32, 0.14, 0.04, hr); }); }); }
        }
      });
    });
    return P;
  }
  /* where each joint is, for a given pose. a and b are the arms, l and r the legs: [shoulder, elbow, out] */
  function pose(kind, t, walk) {
    var s = Math.sin(walk), c = Math.cos(walk), b = Math.sin(t * 2), o = { y: 0, lean: 0, twist: 0, nod: b * 0.015, tilt: 0, breath: 1 + b * 0.008, a: [0.06, -0.18, 0.1], b: [0.06, -0.18, 0.1], l: [0, 0], r: [0, 0] };
    if (kind === 'walk') { o.y = Math.abs(c) * 0.035 - 0.02; o.lean = 0.09; o.twist = s * 0.1; o.l = [-s * 0.66, Math.max(0, c) * 0.95 + 0.08]; o.r = [s * 0.66, Math.max(0, -c) * 0.95 + 0.08]; o.a = [s * 0.62, -0.5 - Math.max(0, -s) * 0.4, 0.08]; o.b = [-s * 0.62, -0.5 - Math.max(0, s) * 0.4, 0.08]; o.nod = -0.04; }
    if (kind === 'cheer') { var j = Math.abs(Math.sin(t * 6)); o.y = j * 0.2; o.a = [-2.95 + Math.sin(t * 12) * 0.12, -0.12, -0.42]; o.b = [-2.95 - Math.sin(t * 12) * 0.12, -0.12, -0.42]; o.l = [-0.25 * j, 0.5 * j]; o.r = [0.1 * j, 0.35 * j]; o.nod = -0.18; }
    if (kind === 'talk') { o.b = [-0.7 + Math.sin(t * 2.6) * 0.18, -1.25 + Math.sin(t * 3.4) * 0.22, 0.1]; o.nod = Math.sin(t * 2.3) * 0.07; o.tilt = Math.sin(t * 1.1) * 0.05; }
    if (kind === 'hammer') { o.b = [-0.7, -1.15 + Math.pow(Math.abs(Math.sin(t * 2.2)), 3) * 0.5, 0.05]; o.a = [0.35, -1.05, 0.55]; o.nod = 0.02; }
    if (kind === 'plans') { o.b = [-0.35, -1.75 + b * 0.05, 0.16]; o.a = [-2.3 + Math.sin(t * 3) * 0.05, -0.75, 0.3]; o.tilt = 0.05; o.nod = -0.05; }
    if (kind === 'sit') { o.y = -0.27; o.l = [-1.5, 1.45]; o.r = [-1.5, 1.45]; o.a = [-0.75, -0.85, 0.05]; o.b = [-0.75, -0.85 + Math.max(0, Math.sin(t * 1.3)) * -0.3, 0.05]; o.nod = 0.12 + Math.sin(t * 0.9) * 0.08; o.tilt = Math.sin(t * 0.7) * 0.05; }
    if (kind === 'deal') { o.a = [-0.7, -0.95 + Math.sin(t * 2.2) * 0.16, 0]; o.b = [-0.7, -0.95 + Math.sin(t * 2.2 + 2) * 0.22, 0.05]; o.nod = 0.16; o.twist = Math.sin(t * 1.1) * 0.12; }
    if (kind === 'clipboard') { o.b = [-0.62, -1.35 + b * 0.02, -0.12]; o.a = [-0.75, -1.5 + Math.sin(t * 5) * 0.06, -0.35]; o.nod = 0.2 + Math.sin(t * 1.1) * 0.05; }
    return o;
  }
  /* a hammer blow, from raised (0) to struck (1) */
  function swing(k) { var o = pose('', 0, 0); o.b = [mix(-2.5, -0.95, k), mix(-1.1, -0.35, k), 0.02]; o.a = [-0.75, -0.7, -0.1]; o.lean = mix(-0.06, 0.2, k); o.nod = 0.2; o.twist = mix(0.18, -0.12, k); return o; }
  function figure(gl, P, x, y, z, face, o, size) {
    var root = scale(turn(move(unit(), x, y + o.y * (size || 1), z), 'y', face), size || 1), hip = move(root, 0, 0.85, 0), body, m;
    gl.draw(P.hips, hip);
    [-1, 1].forEach(function (s) { var j = s < 0 ? o.l : o.r; m = turn(move(hip, s * 0.1, -0.03, 0), 'x', j[0]); gl.draw(P.thigh, m); m = turn(move(m, 0, -0.38, 0), 'x', j[1]); gl.draw(P.shin, m); });
    body = scale(turn(turn(move(hip, 0, 0.02, 0), 'x', o.lean), 'y', o.twist), 1, o.breath, 1);
    gl.draw(P.torso, body);
    [1, -1].forEach(function (s) { var j = s > 0 ? o.a : o.b; m = turn(turn(move(body, s * 0.275, 0.45, 0), 'z', s * j[2]), 'x', j[0]); gl.draw(P.arm, m); m = turn(move(m, 0, -0.25, 0), 'x', j[1]); gl.draw(s < 0 ? P.hand : P.fore, m); });
    gl.draw(P.head, turn(turn(move(body, 0, 0.54, 0.01), 'x', o.nod), 'z', o.tilt));
  }

  /* =======================================================
     The maze: ten squares by eight, in five zones
     ======================================================= */
  var CW = 10, CH = 8, SQ = 3, THICK = 0.42, TALL = 1.12, PX = CW * SQ, PZ = CH * SQ;
  var ZONES = [
    { name: 'The Job Site', x: 0, y: 4, w: 5, h: 4, seed: 55, rooms: [[2, 4]], bloom: ['#ffd23e', '#ffe98a'] },
    { name: 'Project Management', x: 5, y: 4, w: 5, h: 4, seed: 34, rooms: [[8, 6], [6, 4]], bloom: ['#ffffff', '#e8f0ff'] },
    { name: 'Auditing and Inspections', x: 5, y: 0, w: 5, h: 4, seed: 1, rooms: [[7, 0]], bloom: ['#ff8a5c', '#ffb48a'] },
    { name: 'Special Discoveries', x: 0, y: 0, w: 3, h: 4, seed: 5, rooms: [[0, 1]], bloom: ['#c58aff', '#ff8ad0'] },
    { name: 'The Final Destination', x: 3, y: 0, w: 2, h: 4, seed: 68, rooms: [], bloom: ['#ffc23e', '#ffffff'] }
  ];
  var START = [0, 7], EXIT = [3, 0];
  /* each gate waits for the three games of its zone. The casino stands where one hedge would */
  var GATES = [{ a: [4, 6], b: [5, 6], zone: 0 }, { a: [9, 4], b: [9, 3], zone: 1 }, { a: [5, 2], b: [4, 2], zone: 2 }], WAY = [[2, 3], [3, 3]], CASINO = [4.5, 21];
  function plan() {
    var open = {}, zone = [], room = {}, top = {}, key = function (a, b) { var p = a[1] * CW + a[0], q = b[1] * CW + b[0]; return Math.min(p, q) + ':' + Math.max(p, q); };
    ZONES.forEach(function (z, n) {
      var rnd = dice(z.seed), set = {}, links = [], x, y, id = function (c) { return c[1] * CW + c[0]; };
      function find(a) { while (set[a] !== a) a = set[a]; return a; }
      function join(a, b) { open[key(a, b)] = 1; set[find(id(a))] = find(id(b)); }
      for (y = z.y; y < z.y + z.h; y++) for (x = z.x; x < z.x + z.w; x++) { set[y * CW + x] = y * CW + x; zone[y * CW + x] = n; if (x < z.x + z.w - 1) links.push([[x, y], [x + 1, y]]); if (y < z.y + z.h - 1) links.push([[x, y], [x, y + 1]]); }
      z.rooms.forEach(function (r) { join(r, [r[0] + 1, r[1]]); join(r, [r[0], r[1] + 1]); join([r[0] + 1, r[1]], [r[0] + 1, r[1] + 1]); open[key([r[0], r[1] + 1], [r[0] + 1, r[1] + 1])] = 1; for (y = 0; y < 2; y++) for (x = 0; x < 2; x++) room[(r[1] + y) * CW + r[0] + x] = r; });
      if (n < 3) { z.rooms.forEach(function (r) { top[r[1] * CW + r[0]] = top[r[1] * CW + r[0] + 1] = 1; }); links = links.filter(function (l) { return !top[id(l[0])] && !top[id(l[1])]; }); }
      shuffle(links, rnd).forEach(function (l) { if (find(id(l[0])) !== find(id(l[1]))) join(l[0], l[1]); });
      if (n < 3) links.filter(function (l) { return !open[key(l[0], l[1])] && !room[id(l[0])] && !room[id(l[1])]; }).slice(0, 1).forEach(function (l) { join(l[0], l[1]); });
    });
    open[key(WAY[0], WAY[1])] = 1;
    return { open: open, zone: zone, room: room, top: top, key: key };
  }
  /* every hedge, as the line it stands on */
  function hedges(P) {
    var out = [], x, y;
    function shut(a, b) { if (P.open[P.key(a, b)]) return false; return !GATES.some(function (g) { return P.key(g.a, g.b) === P.key(a, b); }); }
    for (y = 0; y < CH; y++) for (x = 0; x < CW; x++) {
      if (x < CW - 1 && shut([x, y], [x + 1, y])) out.push({ x: (x + 1) * SQ, z: (y + 0.5) * SQ, along: 1, zone: P.zone[y * CW + x] });
      if (y < CH - 1 && shut([x, y], [x, y + 1])) out.push({ x: (x + 0.5) * SQ, z: (y + 1) * SQ, along: 0, zone: P.zone[y * CW + x] });
    }
    for (x = 0; x < CW; x++) { if (x !== EXIT[0]) out.push({ x: (x + 0.5) * SQ, z: 0, along: 0, zone: P.zone[x], edge: 1 }); out.push({ x: (x + 0.5) * SQ, z: PZ, along: 0, zone: P.zone[(CH - 1) * CW + x], edge: 1 }); }
    for (y = 0; y < CH; y++) { out.push({ x: 0, z: (y + 0.5) * SQ, along: 1, zone: P.zone[y * CW], edge: 1 }); out.push({ x: PX, z: (y + 0.5) * SQ, along: 1, zone: P.zone[y * CW + CW - 1], edge: 1 }); }
    return out;
  }
  /* on foot, square by square */
  function route(P, passable, from, to) {
    var id = function (c) { return c[1] * CW + c[0]; }, prev = {}, q = [from], i; prev[id(from)] = from;
    for (i = 0; i < q.length; i++) { var c = q[i]; if (id(c) === id(to)) break; [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(function (d) { var n = [c[0] + d[0], c[1] + d[1]]; if (n[0] < 0 || n[1] < 0 || n[0] >= CW || n[1] >= CH || prev[id(n)] || !passable(c, n)) return; prev[id(n)] = c; q.push(n); }); }
    if (!prev[id(to)]) return null;
    var out = [], k = to; while (id(k) !== id(from)) { out.unshift(k); k = prev[id(k)]; }
    return out;
  }

  /* =======================================================
     Planting it
     ======================================================= */
  var RED = {}, WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
  [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36].forEach(function (n) { RED[n] = 1; });
  var GREENS = ['#2a5f26', '#34702b', '#408031', '#4f9338', '#67a844'];
  function hedge(m, x, z, along, len, tall, thick, rnd, bloom, thin) {
    var w = along ? thick : len, d = along ? len : thick, area, i, n;
    m.at(x, tall / 2 - 0.02, z, function () { m.box(w - 0.1, tall - 0.06, d - 0.1, 0.12, '#15380f'); });
    function put(px, py, pz, nn) {
      var k = 0.42 + 0.58 * Math.pow(clamp(py / tall, 0, 1), 0.8), c = shade(GREENS[Math.min(4, Math.floor(rnd() * 3.4 + (nn[1] > 0.5 ? 1.3 : 0)))], k * (0.88 + rnd() * 0.24));
      m.leaf(px, py, pz, nn, 0.13 + rnd() * 0.09, c, rnd);
    }
    [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0]].forEach(function (s) {
      var a = s[0] ? d : w, b = s[1] ? d : tall; area = a * b; n = Math.round(area * (thin ? 40 : 74));
      for (i = 0; i < n; i++) { var u = (rnd() - 0.5) * a, v = rnd(); put(x + (s[0] ? s[0] * (w / 2 - 0.03) : u), s[1] ? tall - 0.03 + (rnd() - 0.5) * 0.06 : 0.04 + v * (tall - 0.04), z + (s[2] ? s[2] * (d / 2 - 0.03) : s[1] ? (rnd() - 0.5) * d : u), s); }
    });
    if (bloom) for (i = 0; i < len * 2.2; i++) { var u = (rnd() - 0.5) * len, side = rnd() < 0.5 ? -1 : 1, top = rnd() < 0.55, off = top ? (rnd() - 0.5) * thick * 0.8 : side * (thick / 2 + 0.03), py = top ? tall + 0.03 : 0.35 + rnd() * (tall - 0.4); flower(m, x + (along ? off : u), py, z + (along ? u : off), 0.05 + rnd() * 0.03, bloom[Math.floor(rnd() * bloom.length)]); }
  }
  function flower(m, x, y, z, r, c) { m.at(x, y, z, function () { for (var i = 0; i < 5; i++) { var a = i / 5 * 6.283; m.at(Math.cos(a) * r * 0.8, 0, Math.sin(a) * r * 0.8, function () { m.ball(r * 0.62, r * 0.34, r * 0.62, c, 0, 5); }); } m.ball(r * 0.42, r * 0.5, r * 0.42, '#f5b52c', 0, 5); }); }
  function tree(m, x, z, s, rnd, pink) {
    m.at(x, 0, z, function () {
      m.rod(0.2 * s, 0.13 * s, 1.5 * s, 9, '#6b4a34'); var i, blobs = [[0, 2.3, 0, 1.05], [0.75, 1.95, 0.25, 0.75], [-0.7, 2, -0.15, 0.8], [0.1, 1.85, 0.75, 0.7], [-0.1, 2.95, -0.1, 0.72], [0.35, 2.1, -0.65, 0.7]];
      blobs.forEach(function (b) {
        m.at(b[0] * s, b[1] * s, b[2] * s, function () { m.ball(b[3] * s * 0.86, b[3] * s * 0.78, b[3] * s * 0.86, pink ? '#a84a72' : '#234f1e', 0, 10); });
        for (i = 0; i < 95 * b[3]; i++) { var n = norm([rnd() - 0.5, rnd() - 0.42, rnd() - 0.5]), up = 0.55 + 0.45 * clamp(n[1] + 0.5, 0, 1); m.leaf(x * 0 + b[0] * s + n[0] * b[3] * s * 0.9, b[1] * s + n[1] * b[3] * s * 0.82, b[2] * s + n[2] * b[3] * s * 0.9, n, 0.36 * s, pink ? shade(['#e88ab0', '#f5b2cc', '#d86a98'][i % 3], up) : shade(GREENS[Math.floor(rnd() * 5)], up), rnd); }
      });
    });
  }
  function tuft(m, x, z, h, rnd) { for (var i = 0; i < 4; i++) { var a = rnd() * 6.3, l = 0.1 + rnd() * 0.1, c = shade(GREENS[1 + Math.floor(rnd() * 4)], 0.9), d = [Math.cos(a), Math.sin(a)], w = 0.022, nx = -d[1], nz = d[0], b = shade(c, 0.5); m.i.push(m.dot(x + nx * w, 0, z + nz * w, 0, 1, 0.2, b, 1), m.dot(x - nx * w, 0, z - nz * w, 0, 1, 0.2, b, 1), m.dot(x + d[0] * l, h * (0.7 + rnd() * 0.5), z + d[1] * l, 0, 1, 0.2, c, 1)); } }

  /* ---- things people built ---- */
  var B = {
    cone: function (m, x, z) { m.at(x, 0, z, function () { m.at(0, 0.02, 0, function () { m.box(0.34, 0.04, 0.34, 0.015, '#e2571c'); }); m.spin([[0.13, 0.03], [0.095, 0.2]], 14, '#f26a24', 4); m.spin([[0.095, 0.2], [0.066, 0.33]], 14, '#ffffff', 4); m.spin([[0.066, 0.33], [0.03, 0.48], [0, 0.49]], 14, '#f26a24', 4); }); },
    lumber: function (m, x, z, ry) { m.at(x, 0, z, function () { [-0.6, 0.6].forEach(function (d) { m.at(d, 0.05, 0, function () { m.box(0.1, 0.1, 0.62, 0.01, '#7a5636'); }); }); for (var r = 0; r < 4; r++) for (var c = 0; c < 4; c++) m.at((r % 2) * 0.05, 0.145 + r * 0.085, -0.225 + c * 0.15, function () { m.box(1.75, 0.075, 0.135, 0.012, ['#d9a765', '#e4b878', '#cd9853', '#e0ae6a'][(r * 3 + c * 5) % 4]); }); }, ry); },
    frame: function (m, x, z, w, h) {
      m.at(x, 0, z, function () {
        var t = 0.1, wood = ['#dcae6e', '#d0a05e', '#e6bd84'], i, n = Math.round(w / 0.5);
        m.at(0, 0.05, 0, function () { m.box(w, 0.1, t * 1.4, 0.012, '#a87c4a'); }); [h, h + 0.09].forEach(function (y) { m.at(0, y, 0, function () { m.box(w, 0.085, t * 1.3, 0.012, wood[1]); }); });
        for (i = 0; i <= n; i++) { var u = -w / 2 + 0.05 + i * (w - 0.1) / n; if (i > n / 2 - 1 && i < n / 2 + 1) { m.at(u, 0.4, 0, function () { m.box(0.08, 0.72, t, 0.01, wood[i % 3]); }); m.at(u, h - 0.2, 0, function () { m.box(0.08, 0.36, t, 0.01, wood[i % 3]); }); } else m.at(u, h / 2, 0, function () { m.box(0.08, h, t, 0.01, wood[i % 3]); }); }
        m.at(0, 0.78, 0, function () { m.box(1.02, 0.08, t, 0.01, wood[2]); }); m.at(0, h - 0.4, 0, function () { m.box(1.02, 0.14, t, 0.01, wood[0]); });
        m.at(-w / 2 + 0.62, h / 2, 0.02, function () { m.box(0.07, h * 1.1, 0.05, 0.01, wood[2]); }, 0, 0, 0.42);
      });
    },
    bench: function (m, x, z) { m.at(x, 0, z, function () { [-0.55, 0.55].forEach(function (d) { m.at(d, 0.66, 0, function () { m.box(0.09, 0.09, 0.6, 0.012, '#c08a4c'); }); [-0.2, 0.2].forEach(function (e) { m.at(d, 0.33, e, function () { m.box(0.06, 0.68, 0.06, 0.01, '#a87440'); }, 0, e * -0.9); }); }); m.at(0, 0.75, 0, function () { m.box(1.65, 0.09, 0.34, 0.015, '#e8c088'); }); }); },
    mixer: function (m, x, z, ry) {
      m.at(x, 0, z, function () {
        [-0.32, 0.32].forEach(function (d) { m.at(d, 0.2, -0.22, function () { m.push(turn(m.m, 'z', Math.PI / 2)); m.at(0, -0.05, 0, function () { m.rod(0.2, 0.2, 0.1, 18, '#23252b'); m.at(0, -0.005, 0, function () { m.rod(0.09, 0.09, 0.11, 12, '#c3ccd8', 4); }); }); m.pop(); }); });
        [-0.3, 0.3].forEach(function (d) { m.at(d, 0.4, 0.02, function () { m.box(0.06, 0.75, 0.06, 0.02, '#2d6fc4', 4); }, 0, d > 0 ? 0.3 : 0.3); }); m.at(0, 0.1, 0.32, function () { m.box(0.66, 0.06, 0.06, 0.02, '#2d6fc4', 4); });
        m.at(0, 0.52, 0, function () { m.spin([[0.14, -0.02], [0.3, 0.1], [0.34, 0.3], [0.33, 0.42], [0.2, 0.68], [0.215, 0.71], [0.185, 0.71], [0.17, 0.6], [0, 0.5]], 22, '#f08a24', 4); m.at(0, 0.34, 0, function () { m.push(turn(m.m, 'x', Math.PI / 2)); m.hoop(0.345, 0.018, 24, '#b85c10', 4); m.pop(); }); }, 0, 0.75);
      }, ry);
    },
    house: function (m, x, z) {
      m.at(x, 0, z, function () {
        m.at(0, 0.09, 0, function () { m.box(3.3, 0.18, 2.1, 0.03, '#a9a49a'); }); m.at(0, 0.92, 0, function () { m.box(3.1, 1.55, 1.9, 0.03, '#f3ead8'); });
        for (var i = 0; i < 6; i++) m.at(0, 0.36 + i * 0.22, 0.952, function () { m.box(3.08, 0.012, 0.012, 0, '#dccfb6'); });
        m.push(turn(m.m, 'y', Math.PI / 2)); m.at(0, 1.68, 0, function () { m.slab([[-1.0, 0], [1.0, 0], [0, 1.02]], 3.06, '#f3ead8'); }); m.pop();
        [-1, 1].forEach(function (s) { m.at(0, 2.2, s * 0.56, function () { m.box(3.5, 0.09, 1.62, 0.02, '#3d4f6b'); for (var r = 0; r < 6; r++) m.at(0, 0.055, -0.7 + r * 0.27, function () { m.box(3.5, 0.022, 0.05, 0.008, '#2f3f58'); }); }, 0, s * 0.8); });
        m.at(0, 2.77, 0, function () { m.box(3.52, 0.09, 0.16, 0.03, '#2f3f58'); }); m.at(0.95, 2.62, -0.35, function () { m.box(0.36, 0.95, 0.36, 0.02, '#b0583f'); m.at(0, 0.5, 0, function () { m.box(0.44, 0.09, 0.44, 0.02, '#8f4230'); }); });
        m.at(0, 0.73, 0.96, function () { m.box(0.62, 1.12, 0.06, 0.02, '#ffffff'); m.at(0, -0.02, 0.03, function () { m.box(0.5, 1.02, 0.05, 0.02, '#c0392f', 4); m.at(0.17, -0.02, 0.04, function () { m.ball(0.032, 0.032, 0.032, '#ffd25a', 4, 8); }); m.at(0, 0.27, 0.027, function () { m.box(0.3, 0.26, 0.012, 0.005, '#ffd98e', 3); }); }); });
        [-1.02, 1.02].forEach(function (d) { m.at(d, 1.02, 0.955, function () { m.box(0.72, 0.68, 0.06, 0.02, '#ffffff'); m.at(0, 0, 0.028, function () { m.box(0.6, 0.56, 0.02, 0.005, '#ffd98e', 3); }); m.at(0, 0, 0.045, function () { m.box(0.03, 0.58, 0.02, 0, '#ffffff'); m.box(0.62, 0.03, 0.02, 0, '#ffffff'); }); m.at(0, -0.4, 0.07, function () { m.box(0.74, 0.13, 0.16, 0.03, '#8a5a38'); }); for (var f = 0; f < 6; f++) flower(m, -0.28 + f * 0.11, -0.3, 0.09, 0.05, ['#ff7a8a', '#ffd24a', '#ffffff'][f % 3]); }); });
        m.at(0, 0.09, 1.3, function () { m.box(1.1, 0.1, 0.62, 0.02, '#c9c3b6'); }); [-0.46, 0.46].forEach(function (d) { m.at(d, 0.75, 1.5, function () { m.box(0.08, 1.3, 0.08, 0.02, '#ffffff'); }); }); m.at(0, 1.45, 1.27, function () { m.box(1.22, 0.07, 0.72, 0.02, '#3d4f6b'); }, 0, 0.16);
        /* somebody is still finishing the gutter */
        m.at(1.42, 0.95, 1.2, function () { [-0.17, 0.17].forEach(function (d) { m.at(d, 0, 0, function () { m.box(0.045, 2.1, 0.05, 0.012, '#e8b24a'); }); }); for (var r = 0; r < 8; r++) m.at(0, -0.9 + r * 0.25, 0, function () { m.box(0.34, 0.035, 0.04, 0.01, '#f4cc74'); }); }, 0, -0.24);
      });
    },
    trailer: function (m, x, z) {
      m.at(x, 0, z, function () {
        [-1.2, 1.2].forEach(function (d) { m.at(d, 0.13, 0.35, function () { m.box(0.34, 0.26, 0.34, 0.02, '#8d8a86'); }); });
        m.at(0, 1.0, 0, function () { m.box(3.7, 1.48, 1.6, 0.05, '#f5f6f8', 4); }); m.at(0, 0.52, 0, function () { m.box(3.73, 0.16, 1.63, 0.03, '#2d6fc4', 4); }); m.at(0, 1.77, 0, function () { m.box(3.84, 0.09, 1.74, 0.03, '#c9d0da'); }); for (var i = 0; i < 12; i++) m.at(-1.72 + i * 0.313, 1.05, 0.808, function () { m.box(0.018, 1.28, 0.012, 0, '#dde2ea'); });
        m.at(-1.1, 1.12, 0.82, function () { m.box(0.94, 0.6, 0.05, 0.02, '#4a5870'); m.at(0, 0, 0.03, function () { m.box(0.84, 0.5, 0.02, 0.005, '#ffe0a0', 3); m.at(0, 0, 0.014, function () { m.box(0.03, 0.5, 0.012, 0, '#4a5870'); }); }); });
        m.at(0.2, 0.92, 0.82, function () { m.box(0.64, 1.22, 0.05, 0.02, '#2d6fc4', 4); m.at(0, 0.32, 0.03, function () { m.box(0.36, 0.3, 0.02, 0.005, '#ffe0a0', 3); }); m.at(0.22, -0.05, 0.04, function () { m.ball(0.03, 0.03, 0.03, '#ffffff', 4, 8); }); }); [0, 1].forEach(function (s) { m.at(0.2, 0.09 + s * 0.12, 1.24 - s * 0.24, function () { m.box(0.8, 0.12 + s * 0.12, 0.26, 0.02, '#8a919c'); }); });
        m.at(1.25, 1.1, 0.86, function () { m.box(0.56, 0.42, 0.18, 0.03, '#dfe4ec'); for (var r = 0; r < 5; r++) m.at(0, -0.13 + r * 0.065, 0.095, function () { m.box(0.46, 0.02, 0.012, 0, '#9aa4b4'); }); }); m.at(1.45, 2.05, -0.3, function () { m.rod(0.02, 0.02, 0.7, 6, '#6d7689'); m.at(0, 0.7, 0, function () { m.ball(0.04, 0.04, 0.04, '#ff4a3c', 3, 8); }); });
      });
    },
    board: function (m, x, z, ry) { m.at(x, 0, z, function () { [-0.62, 0.62].forEach(function (d) { m.at(d, 0.72, 0, function () { m.box(0.07, 1.44, 0.07, 0.012, '#8a5a38'); }); }); m.at(0, 1.08, 0.03, function () { m.box(1.42, 0.86, 0.06, 0.02, '#8a5a38'); m.at(0, 0, 0.035, function () { m.box(1.3, 0.74, 0.01, 0, '#ffffff'); }); m.at(0, 0.31, 0.044, function () { m.box(1.3, 0.12, 0.008, 0, '#2d6fc4'); }); [[-0.42, 0.34, '#f08a24'], [-0.22, 0.44, '#4b9435'], [0.08, 0.4, '#d8453b'], [0.34, 0.46, '#7a5ac8']].forEach(function (b, i) { m.at(b[0], 0.16 - i * 0.13, 0.044, function () { m.box(b[1], 0.075, 0.012, 0.004, b[2]); }); }); }); }, ry); },
    table: function (m, x, z) { m.at(x, 0, z, function () { [[-0.55, -0.26], [0.55, -0.26], [-0.55, 0.26], [0.55, 0.26]].forEach(function (p) { m.at(p[0], 0.34, p[1], function () { m.box(0.06, 0.68, 0.06, 0.01, '#6d7689', 4); }); }); m.at(0, 0.7, 0, function () { m.box(1.35, 0.06, 0.74, 0.02, '#c99a62'); }); m.at(-0.1, 0.738, 0.02, function () { m.box(0.92, 0.012, 0.56, 0, '#2f6fd0'); for (var i = 0; i < 4; i++) m.at(-0.3 + i * 0.2, 0.008, 0, function () { m.box(0.012, 0.004, 0.42, 0, '#cfe3ff'); }); [-0.15, 0.1].forEach(function (d) { m.at(0, 0.008, d, function () { m.box(0.72, 0.004, 0.012, 0, '#cfe3ff'); }); }); }, 0.06); m.at(0.5, 0.73, 0.1, function () { m.rod(0.05, 0.045, 0.1, 12, '#ffffff', 4); }); m.at(-0.52, 0.76, -0.2, function () { m.push(turn(m.m, 'z', -Math.PI / 2)); m.rod(0.04, 0.04, 0.5, 12, '#eef4ff'); m.pop(); }); }); },
    tent: function (m, x, z) {
      m.at(x, 0, z, function () {
        [[-1.55, -0.95], [1.55, -0.95], [-1.55, 0.95], [1.55, 0.95]].forEach(function (p) { m.at(p[0], 0, p[1], function () { m.rod(0.04, 0.04, 1.95, 10, '#eceff3', 4); }); });
        /* a peaked canopy, green and white */
        var top = [0, 2.75, 0], c = [[-1.72, -1.1], [1.72, -1.1], [1.72, 1.1], [-1.72, 1.1]], n = 8, i, e;
        for (e = 0; e < 4; e++) { var p = c[e], q = c[(e + 1) % 4]; for (i = 0; i < n; i++) { var a = [mix(p[0], q[0], i / n), 1.95, mix(p[1], q[1], i / n)], b = [mix(p[0], q[0], (i + 1) / n), 1.95, mix(p[1], q[1], (i + 1) / n)], nn = norm(cross(sub(a, top), sub(b, top))), k = ink(i % 2 ? '#ffffff' : '#1f6b45'); if (nn[1] < 0) nn = nn.map(function (v) { return -v; }); m.i.push(m.dot(top[0], top[1], top[2], nn[0], nn[1], nn[2], k), m.dot(a[0], a[1], a[2], nn[0], nn[1], nn[2], k), m.dot(b[0], b[1], b[2], nn[0], nn[1], nn[2], k)); var o = norm([a[0] + b[0], 0, 0].map(function (v, j) { return j === 0 && e % 2 ? v : j === 2 && !(e % 2) ? a[2] + b[2] : 0; })); m.quad(m.dot(a[0], 1.95, a[2], o[0], 0, o[2], k), m.dot(b[0], 1.95, b[2], o[0], 0, o[2], k), m.dot(b[0], 1.7, b[2], o[0], 0, o[2], k), m.dot(a[0], 1.7, a[2], o[0], 0, o[2], k)); } }
        m.at(0, 2.72, 0, function () { m.ball(0.07, 0.07, 0.07, '#ffd25a', 4, 10); });
        m.at(0, 0.38, 0.1, function () { m.box(2.2, 0.76, 0.72, 0.03, '#23405f'); m.at(0, 0.39, 0, function () { m.box(2.28, 0.05, 0.8, 0.02, '#f1ece0'); }); });
        [[-0.78, 7], [-0.42, 4]].forEach(function (s) { for (var j = 0; j < s[1]; j++) m.at(s[0] + Math.sin(j * 3) * 0.015, 0.825 + j * 0.026, 0.1, function () { m.box(0.27, 0.022, 0.36, 0.003, j % 3 ? '#ffffff' : '#e9eef6'); }, Math.sin(j * 5) * 0.09); });
        m.at(0.12, 0.84, 0.18, function () { m.box(0.2, 0.05, 0.28, 0.015, '#3a4256', 4); m.at(0, 0.028, -0.09, function () { m.box(0.15, 0.008, 0.06, 0, '#b6ecc4', 3); }); for (var j = 0; j < 9; j++) m.at(-0.055 + j % 3 * 0.055, 0.03, -0.02 + (j / 3 | 0) * 0.05, function () { m.box(0.035, 0.016, 0.03, 0.005, j === 8 ? '#f08a24' : '#ffffff'); }); });
        m.at(0.68, 0.98, -0.02, function () { m.box(0.52, 0.34, 0.025, 0.012, '#2b2f3a', 4); m.at(0, 0, 0.015, function () { m.box(0.47, 0.29, 0.005, 0, '#8fc8ff', 3); for (var j = 0; j < 4; j++) m.at(-0.05, 0.08 - j * 0.055, 0.004, function () { m.box(0.3 - j % 2 * 0.08, 0.018, 0.004, 0, '#ffffff', 3); }); }); m.at(0, -0.155, 0.17, function () { m.box(0.52, 0.02, 0.34, 0.008, '#c3ccd8', 4); }); }, 0, -0.18);
      });
    },
    arch: function (m, x, z) {
      m.at(x, 0, z, function () {
        [-1.42, 1.42].forEach(function (d) { m.at(d, 0.16, 0, function () { m.box(0.74, 0.32, 0.74, 0.04, '#cfc4b0'); }); m.at(d, 1.35, 0, function () { m.box(0.54, 2.2, 0.54, 0.04, '#eee4d0'); }); for (var i = 0; i < 5; i++) m.at(d, 0.5 + i * 0.42, 0, function () { m.box(0.56, 0.02, 0.56, 0, '#cfc4b0'); }); m.at(d, 2.5, 0, function () { m.box(0.72, 0.14, 0.72, 0.03, '#d8ac48', 4); }); });
        var o = [], i, a; for (i = 0; i <= 16; i++) { a = Math.PI * i / 16; o.push([Math.cos(a) * 1.72, Math.sin(a) * 1.25]); }
        for (i = 0; i < 16; i++) { var p = o[i], q = o[i + 1], f = 0.68; m.at(0, 2.57, 0, function () { m.slab([p, q, [q[0] * f, q[1] * f], [p[0] * f, p[1] * f]], 0.5, i % 2 ? '#eee4d0' : '#e2d6bf'); }); }
        m.at(0, 3.64, 0, function () { m.box(0.42, 0.62, 0.6, 0.05, '#d8ac48', 4); m.at(0, 0.42, 0, function () { m.ball(0.16, 0.16, 0.16, '#ffd25a', 4, 14); }); });
        [-1.42, 1.42].forEach(function (d) { m.at(d, 1.95, 0.36, function () { m.box(0.05, 0.05, 0.2, 0.01, '#4a4a55'); m.at(0, -0.12, 0.1, function () { m.box(0.17, 0.24, 0.17, 0.03, '#ffd98e', 3); m.at(0, 0.14, 0, function () { m.box(0.22, 0.05, 0.22, 0.015, '#4a4a55'); }); }); }); });
      });
    },
    slot: function (m, x, z) {
      m.at(x, 0, z, function () {
        m.at(0, 0.12, 0, function () { m.box(1.24, 0.24, 0.9, 0.04, '#3a2a5a'); }); m.at(0, 0.98, -0.04, function () { m.box(1.1, 1.6, 0.74, 0.12, '#c8283a', 4); }); m.at(0, 1.92, -0.04, function () { m.box(1.16, 0.44, 0.66, 0.16, '#f2b93a', 4); m.at(0, 0, 0.335, function () { m.box(0.86, 0.24, 0.02, 0.01, '#fff1c0', 3); }); });
        m.at(0, 1.22, 0.33, function () { m.box(0.94, 0.52, 0.06, 0.03, '#f2b93a', 4); [-0.28, 0, 0.28].forEach(function (d, i) { m.at(d, 0, 0.035, function () { m.box(0.25, 0.42, 0.02, 0.01, '#fff8ea', 3); m.at(0, 0, 0.015, function () { m.ball(0.075, 0.075, 0.02, ['#ffc22e', '#2d6fc4', '#d8453b'][i], 4, 12); }); }); }); });
        m.at(0, 0.78, 0.42, function () { m.box(1.0, 0.1, 0.3, 0.04, '#f2b93a', 4); m.at(0.28, 0.06, 0.05, function () { m.rod(0.06, 0.055, 0.04, 14, '#4dffa6', 3); }); }, 0, 0.25); m.at(0, 0.48, 0.34, function () { m.box(0.6, 0.18, 0.12, 0.03, '#2a1a3a'); });
        m.at(0.62, 1.15, 0, function () { m.box(0.14, 0.18, 0.18, 0.04, '#c3ccd8', 4); m.at(0.06, 0, 0, function () { m.rod(0.026, 0.026, 0.62, 10, '#dfe5ee', 4); m.at(0, 0.66, 0, function () { m.ball(0.085, 0.085, 0.085, '#ff4a3c', 4, 14); }); }, 0, 0.12); });
        for (var i = 0; i < 9; i++) m.at(-0.48 + i * 0.12, 2.17, 0.12, function () { m.ball(0.035, 0.035, 0.035, i % 2 ? '#fff1c0' : '#ff9ad0', 3, 8); });
      });
    },
    lamp: function (m, x, z) { m.at(x, 0, z, function () { m.rod(0.09, 0.05, 0.16, 10, '#2b3038', 4); m.rod(0.032, 0.028, 1.75, 8, '#2b3038', 4); m.at(0, 1.86, 0, function () { m.box(0.17, 0.24, 0.17, 0.03, '#ffdf9a', 3); m.at(0, 0.15, 0, function () { m.box(0.24, 0.05, 0.24, 0.02, '#2b3038', 4); }); m.at(0, -0.14, 0, function () { m.box(0.2, 0.04, 0.2, 0.015, '#2b3038', 4); }); }); }); },
    easel: function (m, x, z, ry) { m.at(x, 0, z, function () { [-0.24, 0.24].forEach(function (d) { m.at(d, 0.62, 0, function () { m.box(0.045, 1.28, 0.045, 0.01, '#8a5a38'); }, 0, -0.14, d * -0.3); }); m.at(0, 0.6, -0.24, function () { m.box(0.045, 1.26, 0.045, 0.01, '#8a5a38'); }, 0, 0.25); m.at(0, 0.92, 0.05, function () { m.box(0.84, 0.62, 0.05, 0.015, '#d8ac48', 4); m.at(0, 0, 0.028, function () { m.box(0.7, 0.48, 0.008, 0, '#fffaf0'); m.at(0, 0.14, 0.006, function () { m.box(0.42, 0.04, 0.004, 0, '#1f6b45'); }); [0.05, -0.01].forEach(function (y, i) { m.at(0, y, 0.006, function () { m.box(0.5 - i * 0.12, 0.016, 0.004, 0, '#8d99b3'); }); }); m.at(0.2, -0.13, 0.008, function () { m.ball(0.055, 0.055, 0.01, '#d8ac48', 4, 12); }); }); }, 0, -0.14); }, ry); },
    /* capital letters bent out of tube, as neon is */
    word: function (m, text, h, r, c, k) {
      var L = { C: [[[0.62, 0.86], [0.45, 1], [0.18, 1], [0, 0.8], [0, 0.2], [0.18, 0], [0.45, 0], [0.62, 0.14]]], A: [[[0, 0], [0.31, 1], [0.62, 0]], [[0.12, 0.36], [0.5, 0.36]]], S: [[[0.6, 0.86], [0.44, 1], [0.16, 1], [0.02, 0.86], [0.02, 0.66], [0.16, 0.54], [0.46, 0.46], [0.6, 0.34], [0.6, 0.14], [0.44, 0], [0.16, 0], [0, 0.14]]], I: [[[0.06, 0], [0.06, 1]]], N: [[[0, 0], [0, 1], [0.58, 0], [0.58, 1]]], H: [[[0, 0], [0, 1]], [[0.6, 0], [0.6, 1]], [[0, 0.5], [0.6, 0.5]]], E: [[[0.56, 0], [0, 0], [0, 1], [0.56, 1]], [[0, 0.52], [0.46, 0.52]]], R: [[[0, 0], [0, 1], [0.44, 1], [0.6, 0.86], [0.6, 0.62], [0.44, 0.48], [0, 0.48]], [[0.32, 0.48], [0.62, 0]]], O: [[[0.18, 0], [0, 0.2], [0, 0.8], [0.18, 1], [0.46, 1], [0.64, 0.8], [0.64, 0.2], [0.46, 0], [0.18, 0]]] };
      var wide = function (ch) { return ch === 'I' ? 0.12 : 0.64; }, all = text.split(''), x = -all.reduce(function (n, ch) { return n + wide(ch) + 0.24; }, -0.24) / 2;
      all.forEach(function (ch) { L[ch].forEach(function (line) { for (var i = 0; i < line.length; i++) { var p = line[i], q = line[i + 1]; m.at((x + p[0]) * h, p[1] * h, 0, function () { m.ball(r, r, r, c, k, 8); if (!q) return; var dx = (q[0] - p[0]) * h, dy = (q[1] - p[1]) * h; m.push(turn(m.m, 'z', Math.atan2(-dx, dy))); m.rod(r, r, Math.sqrt(dx * dx + dy * dy), 8, c, k); m.pop(); }); } }); x += wide(ch) + 0.24; });
    },
    /* the way in: red doors, gold trim, and the sign over them */
    casino: function (m) {
      m.at(0, 1.0, 0, function () { m.box(2.9, 2, 0.8, 0.04, '#6e1526'); }); [-1.36, 1.36].forEach(function (d) { m.at(d, 1.02, 0.36, function () { m.box(0.24, 2.04, 0.2, 0.03, '#e8b83c', 4); }); });
      m.at(0, 0.9, 0.4, function () { m.box(1.34, 1.8, 0.08, 0.02, '#e8b83c', 4); [-1, 1].forEach(function (s) { m.at(s * 0.31, -0.04, 0.04, function () { m.box(0.58, 1.62, 0.06, 0.02, '#a81e30', 4); m.at(0, 0.3, 0.032, function () { m.box(0.34, 0.62, 0.02, 0.01, '#ffd98e', 3); }); m.at(-s * 0.2, -0.22, 0.05, function () { m.box(0.035, 0.3, 0.04, 0.015, '#ffe08a', 4); }); }); }); });
      [-0.98, 0.98].forEach(function (d) { m.at(d, 1.1, 0.42, function () { m.box(0.36, 0.9, 0.06, 0.02, '#e8b83c', 4); m.box(0.28, 0.82, 0.08, 0.02, '#3a1030'); m.at(0, 0, 0.05, function () { m.push(scale(turn(m.m, 'z', Math.PI / 4), 1)); m.box(0.14, 0.14, 0.02, 0.01, d < 0 ? '#ff5a6e' : '#ffd25a', 3); m.pop(); }); }); });
      m.at(0, 2.42, 0.16, function () { m.box(3.06, 0.96, 0.62, 0.12, '#2a0f2e', 4); m.at(0, 0, 0.27, function () { m.box(2.92, 0.82, 0.1, 0.06, '#e8b83c', 4); m.box(2.74, 0.66, 0.14, 0.05, '#40122f'); m.at(0, -0.22, 0.09, function () { B.word(m, 'CASINO', 0.44, 0.034, '#fff0b8', 3); }); }); });
      m.at(0, 0.03, 0.95, function () { m.box(1.2, 0.05, 1.05, 0.01, '#b0202f'); m.box(1.3, 0.04, 1.05, 0.01, '#e8b83c'); }); [-0.82, 0.82].forEach(function (d) { m.at(d, 0, 1.2, function () { m.rod(0.1, 0.09, 0.04, 14, '#e8b83c', 4); m.rod(0.025, 0.025, 0.72, 8, '#e8b83c', 4); m.at(0, 0.74, 0, function () { m.ball(0.05, 0.05, 0.05, '#ffe08a', 4, 10); }); }); });
    },
    /* places for the bulbs round the sign: [x, y] */
    bulbs: function () { var o = [], i; for (i = 0; i < 15; i++) { o.push([-1.4 + i * 0.2, 2.8], [-1.4 + i * 0.2, 2.04]); } for (i = 1; i < 4; i++) o.push([-1.42, 2.04 + i * 0.19], [1.42, 2.04 + i * 0.19]); return o; },
    ghost: function (m, kind) {
      var c = '#eef4ff';
      m.at(0, 0.5, 0, function () { m.spin([[0.36, -0.16], [0.35, 0.1], [0.33, 0.35], [0.28, 0.55], [0.18, 0.68], [0, 0.73]], 26, c, 0, true); });
      for (var i = 0; i < 8; i++) { var a = i / 8 * 6.283; m.at(Math.sin(a) * 0.275, 0.35, Math.cos(a) * 0.275, function () { m.ball(0.1, 0.15, 0.1, c, 0, 10); }); }
      [-1, 1].forEach(function (s) { m.at(s * 0.36, 0.72, 0.1, function () { m.ball(0.07, 0.07, 0.14, c, 0, 10); }); m.at(s * 0.11, 0.93, 0.272, function () { m.ball(0.05, 0.075, 0.025, '#23283a', 0, 12); m.at(0.014, 0.028, 0.02, function () { m.ball(0.014, 0.018, 0.008, '#ffffff', 3, 6); }); }, s * 0.35); m.at(s * 0.2, 0.82, 0.25, function () { m.ball(0.045, 0.026, 0.014, '#ffb3c7', 0, 8); }, s * 0.6); });
      m.at(0, 0.79, 0.31, function () { m.ball(0.035, 0.045, 0.02, '#23283a', 0, 10); });
      if (kind === 0) m.at(0, 1.08, 0, function () { m.spin([[0.27, 0], [0.27, 0.05], [0.24, 0.13], [0.15, 0.21], [0, 0.23]], 24, '#ffc22e', 4, true); m.spin([[0.26, -0.004], [0.32, -0.008], [0.32, 0.012], [0.26, 0.02]], 24, '#ffc22e', 4, true); });
      if (kind === 1) { m.at(0, 0.62, 0.345, function () { m.box(0.07, 0.06, 0.03, 0.01, '#c8283a'); m.at(0, -0.13, 0.005, function () { m.slab([[-0.045, -0.06], [0, -0.13], [0.045, -0.06], [0.03, 0.1], [-0.03, 0.1]], 0.02, '#c8283a'); }); }); }
      if (kind === 2) { [-1, 1].forEach(function (s) { m.at(s * 0.11, 0.93, 0.31, function () { m.hoop(0.082, 0.011, 20, '#c8963c', 4); }); }); m.at(0, 0.94, 0.33, function () { m.box(0.06, 0.012, 0.012, 0.004, '#c8963c', 4); }); }
      if (kind === 3) m.at(0, 1.18, 0, function () { m.spin([[0.15, 0], [0, 0.34]], 16, '#c58aff', 4); m.at(0, 0.35, 0, function () { m.ball(0.05, 0.05, 0.05, '#ffd25a', 4, 10); }); });
    },
    /* ---- one-square stops, set against the hedge ---- */
    forms: function (m) { [-0.52, 0.42].forEach(function (d) { m.at(d, 0.14, 0, function () { [-0.41, 0.41].forEach(function (e) { m.at(e, 0, 0, function () { m.box(0.06, 0.28, 0.76, 0.01, '#d9a765'); }); }); [-0.35, 0.35].forEach(function (e) { m.at(0, 0, e, function () { m.box(0.86, 0.28, 0.06, 0.01, '#e4b878'); }); }); m.at(0, 0.045, 0.383, function () { m.box(0.78, 0.018, 0.006, 0, '#d8453b'); }); }); }); },
    barrow: function (m, x, z, ry) { m.at(x, 0, z, function () { m.at(0, 0.4, 0, function () { m.push(turn(m.m, 'y', Math.PI / 4)); m.spin([[0, -0.1], [0.2, -0.1], [0.4, 0.14], [0.36, 0.14], [0.2, -0.04]], 4, '#2d6fc4', 4); m.pop(); m.at(0, 0.09, 0, function () { m.ball(0.24, 0.05, 0.24, '#a9a59c', 0, 12); }); }); m.at(0, 0.15, 0.34, function () { m.push(turn(m.m, 'z', Math.PI / 2)); m.at(0, -0.04, 0, function () { m.rod(0.15, 0.15, 0.08, 16, '#22242a'); }); m.pop(); }); [-0.2, 0.2].forEach(function (d) { m.at(d, 0.34, -0.3, function () { m.box(0.035, 0.035, 0.9, 0.012, '#c08a4c'); }, 0, 0.12); m.at(d, 0.16, -0.18, function () { m.box(0.03, 0.34, 0.03, 0.01, '#3a4256', 4); }); }); }, ry); },
    posts: function (m) { [-0.72, 0.72].forEach(function (d) { m.at(d, 0.42, 0, function () { m.box(0.2, 0.84, 0.2, 0.02, '#8d95a3', 4); }); m.at(d, 0.03, 0, function () { m.box(0.42, 0.06, 0.42, 0.02, '#6d7689', 4); }); }); },
    desk: function (m, kind) {
      [-0.6, 0.6].forEach(function (d) { m.at(d, 0.34, 0, function () { m.box(0.06, 0.68, 0.5, 0.02, kind ? '#5a3a28' : '#6d7689'); }); }); m.at(0, 0.71, 0, function () { m.box(1.42, 0.07, 0.66, 0.02, kind ? '#8a5a38' : '#c99a62'); });
      if (kind) { [-0.38, 0.02].forEach(function (d, i) { for (var j = 0; j < 5 + i * 4; j++) m.at(d, 0.755 + j * 0.02, 0.02, function () { m.box(0.26, 0.017, 0.34, 0.003, j % 3 ? '#ffffff' : '#e9eef6'); }, Math.sin(j * 5) * 0.1); }); m.at(0.48, 0.75, -0.1, function () { m.rod(0.1, 0.09, 0.03, 14, '#c8963c', 4); m.rod(0.016, 0.016, 0.34, 8, '#c8963c', 4); m.at(0, 0.36, 0.05, function () { m.box(0.34, 0.09, 0.14, 0.045, '#1f8f4e', 4); m.at(0, -0.045, 0, function () { m.box(0.28, 0.01, 0.1, 0, '#fff1c0', 3); }); }); }); m.at(0.32, 0.76, 0.18, function () { m.push(turn(m.m, 'x', Math.PI / 2)); m.hoop(0.08, 0.012, 18, '#3a4256', 4); m.pop(); m.at(0.11, 0, 0.06, function () { m.box(0.12, 0.02, 0.025, 0.01, '#3a4256', 4); }, -0.5); }); }
      else { m.at(-0.12, 0.752, 0.04, function () { m.box(0.72, 0.012, 0.48, 0, '#2f6fd0'); for (var i = 0; i < 4; i++) m.at(-0.24 + i * 0.16, 0.008, 0, function () { m.box(0.01, 0.004, 0.38, 0, '#cfe3ff'); }); }, 0.05); m.at(0.46, 0.75, -0.08, function () { m.at(0, 0.09, 0, function () { m.box(0.3, 0.18, 0.24, 0.01, '#f3ead8'); m.slab([[-0.2, 0.08], [0.2, 0.08], [0, 0.24]], 0.28, '#c0392f'); }); }); m.at(0.34, 0.76, 0.2, function () { m.box(0.14, 0.03, 0.2, 0.01, '#3a4256', 4); }, 0.3); }
    },
    pallet: function (m) { [-0.4, 0, 0.4].forEach(function (d) { m.at(0, 0.05, d, function () { m.box(1.5, 0.08, 0.1, 0.01, '#a87c4a'); }); }); for (var i = 0; i < 7; i++) m.at(-0.66 + i * 0.22, 0.11, 0, function () { m.box(0.18, 0.04, 0.98, 0.008, i % 2 ? '#d9a765' : '#cd9853'); }); },
    /* what Special Discoveries is about: a cup and a framed degree */
    cup: function (m) { m.box(0.9, 0.7, 0.9, 0.04, '#eee4d0'); m.at(0, 0.4, 0, function () { m.box(1.02, 0.1, 1.02, 0.03, '#d8ac48', 4); m.at(0, 0.05, 0, function () { m.spin([[0.2, 0], [0.2, 0.06], [0.06, 0.12], [0.05, 0.3], [0.2, 0.42], [0.27, 0.62], [0.28, 0.8], [0.24, 0.8], [0.2, 0.55], [0, 0.45]], 24, '#f2c14a', 4, true); [-1, 1].forEach(function (s) { m.at(s * 0.27, 0.6, 0, function () { m.hoop(0.11, 0.025, 16, '#f2c14a', 4); }); }); }); }); },

    /* ---- the room behind the red doors ---- */
    stool: function (m, x, z) { m.at(x, 0.06, z, function () { m.rod(0.17, 0.15, 0.04, 16, '#c8963c', 4); m.rod(0.03, 0.03, 0.42, 8, '#c8963c', 4); m.at(0, 0.42, 0, function () { m.rod(0.21, 0.21, 0.09, 20, '#a81e30', 4); }); }); },
    oval: function (m, rx, rz, half, felt) {
      function ring(k) { var o = [], i, n = half ? 22 : 36; for (i = 0; i <= n - (half ? 0 : 1); i++) { var a = half ? Math.PI * i / n : Math.PI * 2 * i / n; o.push([Math.cos(a) * rx * k, -Math.sin(a) * rz * k]); } return o; }
      m.push(turn(m.m, 'x', -Math.PI / 2)); m.at(0, 0, 0.8, function () { m.slab(ring(1), 0.1, '#5a2a1c', 4); m.at(0, half ? -0.06 : 0, 0.03, function () { m.slab(ring(0.9), 0.1, felt); }); }); m.pop();
      m.at(0, 0.38, half ? rz * 0.4 : 0, function () { m.box(rx * 0.7, 0.76, rz * 0.5, 0.05, '#3a1a14'); });
    },
    cards: function (m, x, z, ry, n) { for (var i = 0; i < n; i++) m.at(x + i * 0.13, 0.885 + i * 0.003, z, function () { m.box(0.15, 0.006, 0.21, 0.002, '#ffffff'); m.at(0, 0.004, 0, function () { m.box(0.05, 0.002, 0.07, 0, i % 2 ? '#d8453b' : '#23252b'); }); }, ry + i * 0.08); },
    chips: function (m, x, z, n, c) { for (var i = 0; i < n; i++) m.at(x, 0.882 + i * 0.024, z, function () { m.rod(0.055, 0.055, 0.021, 14, i % 3 === 2 ? '#ffffff' : c, 4); }); },
    wheel: function (m) {
      m.spin([[0.5, 0], [0.56, 0.06], [0.56, 0.13], [0.5, 0.14], [0.47, 0.09]], 44, '#6a3018', 4, true);
      for (var i = 0; i < 37; i++) { var a = i / 37 * 6.2832; m.push(turn(m.m, 'y', a)); m.at(0, 0.06, 0.385, function () { m.box(0.058, 0.02, 0.14, 0, i ? (RED[WHEEL[i]] ? '#c8202f' : '#17171d') : '#1f8f4e', 4); m.at(0.032, 0.012, 0, function () { m.box(0.006, 0.03, 0.14, 0, '#e8b83c', 4); }); }); m.pop(); }
      m.spin([[0.32, 0.05], [0.3, 0.075], [0.1, 0.12], [0, 0.13]], 36, '#7a3a1e', 4, true); m.at(0, 0.12, 0, function () { m.spin([[0.05, 0], [0.03, 0.05], [0.05, 0.1], [0, 0.14]], 14, '#f2c14a', 4, true); [0, Math.PI / 2].forEach(function (r) { m.at(0, 0.07, 0, function () { m.box(0.26, 0.02, 0.02, 0.008, '#f2c14a', 4); }, r); }); });
    },
    lounge: function (m) {
      var i, j; m.at(7.5, -0.05, 4.6, function () { m.box(15.4, 0.1, 9.6, 0, '#300c1a'); }); m.at(7.5, 0.005, 4.6, function () { m.box(14.6, 0.01, 8.8, 0, '#4a1428'); });
      for (i = 0; i < 12; i++) for (j = 0; j < 7; j++) m.at(0.9 + i * 1.2, 0.012, 0.9 + j * 1.25, function () { m.box(0.34, 0.006, 0.34, 0, (i + j) % 2 ? '#b08238' : '#6e2240'); m.at(0, 0.004, 0, function () { m.box(0.2, 0.006, 0.2, 0, '#4a1428'); }); }, Math.PI / 4);
      /* back wall, east wall, and a low one on the camera's side */
      m.at(7.5, 1.6, -0.12, function () { m.box(15.4, 3.2, 0.24, 0.02, '#3a1530'); m.at(0, -1.1, 0.13, function () { m.box(15.3, 1, 0.06, 0.02, '#5a2a1c', 4); }); m.at(0, -0.58, 0.14, function () { m.box(15.3, 0.07, 0.1, 0.02, '#e8b83c', 4); }); m.at(0, 1.55, 0.08, function () { m.box(15.4, 0.12, 0.3, 0.03, '#e8b83c', 4); }); });
      m.at(15.12, 1.6, 4.6, function () { m.box(0.24, 3.2, 9.6, 0.02, '#341330'); m.at(-0.13, -1.1, 0, function () { m.box(0.06, 1, 9.5, 0.02, '#5a2a1c', 4); }); });
      m.at(10.5, 2.05, 0.1, function () { B.word(m, 'CASINO', 0.62, 0.045, '#ff7a9a', 3); }); [8.5, 12.5].forEach(function (x) { m.at(x, 2.3, 0.08, function () { m.push(turn(m.m, 'z', Math.PI / 4)); m.box(0.5, 0.5, 0.05, 0.02, '#ffd25a', 3); m.box(0.36, 0.36, 0.08, 0.02, '#c8283a', 4); m.pop(); }); });
      [1.35, 2.75, 4.15].forEach(function (x) { B.slot(m, x, 0.62); }); [0.45, 5.25, 14.3].forEach(function (x) { m.at(x, 0, 0.6, function () { m.rod(0.22, 0.28, 0.4, 14, '#c8963c', 4); for (i = 0; i < 9; i++) { var a = i * 2.4; m.at(Math.sin(a) * 0.2, 0.85, Math.cos(a) * 0.2, function () { m.ball(0.07, 0.42, 0.15, i % 2 ? '#2c6b3c' : '#3f8a4a', 0, 8); }, a, 0.45); } }); });
      /* the cashier: a gold-barred window over a counter, straight in from the door */
      m.at(6.7, 0, 0.75, function () {
        m.at(0, 0.5, 0, function () { m.box(1.9, 1, 0.5, 0.04, '#5a2a1c', 4); [-0.6, 0, 0.6].forEach(function (d) { m.at(d, 0, 0.252, function () { m.box(0.5, 0.74, 0.02, 0.02, '#7a3a26', 4); }); }); }); m.at(0, 1.03, 0.04, function () { m.box(2.02, 0.08, 0.68, 0.03, '#e8b83c', 4); });
        [-0.93, 0.93].forEach(function (d) { m.at(d, 1.6, 0.05, function () { m.box(0.16, 1.2, 0.3, 0.03, '#5a2a1c', 4); }); }); for (i = 0; i < 9; i++) if (i < 3 || i > 5) m.at(-0.72 + i * 0.18, 1.07, 0.08, function () { m.rod(0.014, 0.014, 0.92, 8, '#f2c14a', 4); }); m.at(0, 1.98, 0.08, function () { m.box(1.72, 0.04, 0.04, 0.01, '#f2c14a', 4); });
        m.at(0, 2.26, 0.08, function () { m.box(2.1, 0.46, 0.34, 0.08, '#2a0f2e', 4); m.at(0, 0, 0.16, function () { m.box(1.96, 0.34, 0.04, 0.03, '#e8b83c', 4); m.box(1.86, 0.26, 0.07, 0.02, '#40122f'); m.at(0, -0.08, 0.045, function () { B.word(m, 'CASHIER', 0.17, 0.014, '#fff0b8', 3); }); }); });
        ['#c8283a', '#2d6fc4', '#1f8f4e', '#17171d'].forEach(function (c, n) { m.push(move(m.m, 0, 0.19, 0)); B.chips(m, 0.5 + n % 2 * 0.14, 0.16 + (n > 1 ? 0.13 : 0), 4 + n * 2, c); m.pop(); });
      });
      /* blackjack */
      m.at(9.6, 0, 2.5, function () { B.oval(m, 1.3, 1.05, true, '#17744a'); B.cards(m, -0.14, 0.3, 0, 2); B.cards(m, -0.72, 0.42, 0.5, 2); B.cards(m, 0.66, 0.42, -0.5, 3); B.cards(m, -0.08, 0.74, 0, 2); B.chips(m, -0.5, 0.18, 6, '#c8283a'); B.chips(m, 0.45, 0.16, 5, '#2d6fc4'); B.chips(m, 0.3, 0.74, 3, '#17171d'); [[-1.2, 0.95], [0, 1.5], [1.2, 0.95]].forEach(function (p) { B.stool(m, p[0], p[1]); }); });
      /* roulette */
      m.at(4, 0, 5.4, function () { m.at(0, 0.8, 0, function () { m.box(3.3, 0.12, 1.36, 0.06, '#5a2a1c', 4); m.at(0, 0.02, 0, function () { m.box(3.1, 0.12, 1.18, 0.02, '#17744a'); }); }); m.at(0, 0.38, 0, function () { m.box(2.4, 0.76, 0.7, 0.05, '#3a1a14'); }); for (i = 0; i < 12; i++) for (j = 0; j < 3; j++) { var n = i * 3 + j + 1; m.at(-0.22 + i * 0.145, 0.883, 0.22 - j * 0.21, function () { m.box(0.132, 0.006, 0.196, 0, RED[n] ? '#c8202f' : '#17171d'); }); } m.at(-0.38, 0.883, 0.01, function () { m.box(0.14, 0.006, 0.616, 0, '#1f9a5a'); }); for (i = 0; i < 3; i++) m.at(0.0 + i * 0.58, 0.883, 0.42, function () { m.box(0.56, 0.006, 0.16, 0, '#0f5a38'); }); B.chips(m, 0.36, 0.02, 4, '#ffc22e'); B.chips(m, 1.1, 0.22, 3, '#c58aff'); B.chips(m, 0.6, 0.42, 5, '#2d6fc4'); });
      /* poker */
      m.at(11.6, 0, 6.1, function () { B.oval(m, 1.55, 0.95, false, '#24407a'); B.cards(m, -0.26, 0, 0, 5); [[-1.0, 0], [0.9, 0]].forEach(function (p) { B.cards(m, p[0], p[1], 1.57, 2); }); B.cards(m, -0.05, -0.56, 0, 2); B.cards(m, -0.05, 0.56, 0, 2); B.chips(m, 0.52, -0.2, 8, '#c8283a'); B.chips(m, 0.64, -0.14, 5, '#17171d'); B.chips(m, -0.55, 0.22, 6, '#1f8f4e'); B.stool(m, 0, 1.35); });
      m.at(7.5, 0.02, 9.0, function () { m.box(1.7, 0.03, 0.8, 0.01, '#e8b83c', 4); m.box(1.56, 0.04, 0.66, 0.01, '#23252b'); });
    },
    skyline: function (m, rnd) {
      /* Dallas, a long way north */
      function block(x, w, h, c, o) { m.at(x, 0, -78 - rnd() * 12, function () { m.at(0, h / 2, 0, function () { m.box(w, h, w * 0.8, 0, c); }); var r, q, n = Math.floor(w / 0.9); for (r = 1; r < h / 1.1 - 1; r++) for (q = 0; q < n; q++) if (rnd() < 0.5) m.at(-w / 2 + (q + 0.5) * w / n, r * 1.1, w * 0.4 + 0.03, function () { m.box(w / n * 0.62, 0.55, 0.02, 0, rnd() < 0.3 ? '#ffe2a4' : '#a9c4e4', rnd() < 0.3 ? 3 : 0); }); if (o) o(h, w); }); }
      var haze = '#7f92b4', i;
      for (i = -8; i < 9; i++) block(i * 6.4 + rnd() * 3, 4 + rnd() * 2, 7 + rnd() * 9, haze);
      block(-7, 5.4, 25, '#6c82aa', function (h) { [[4.4, 1.6], [3, 1.6]].forEach(function (s, n) { m.at(0, h + 0.8 + n * 1.6, 0, function () { m.box(s[0], s[1], s[0] * 0.8, 0, '#6c82aa'); }); }); });
      block(3, 5, 23, '#7a7fae', function (h) { m.at(0, h, 0, function () { m.rod(0.14, 0.04, 6, 6, '#dfe6ff'); }); }); block(12, 4.6, 21, '#8a7f9e', function (h, w) { m.push(turn(m.m, 'x', Math.PI / 2)); m.at(0, 0, -h, function () { m.at(0, -w * 0.4, 0, function () { m.rod(w / 2, w / 2, w * 0.8, 20, '#8a7f9e'); }); }); m.pop(); });
      m.at(21, 0, -80, function () { m.slab([[-3, 0], [3, 0], [3, 11], [-0.5, 21], [-3, 14]], 4, '#7fb0c4', 4); });
      /* Reunion Tower */
      m.at(-20, 0, -76, function () { m.rod(0.7, 0.6, 16, 10, '#a7a3ae'); m.at(0, 17.6, 0, function () { m.ball(2.6, 2.6, 2.6, '#c2a878', 4, 18); for (var j = 0; j < 46; j++) { var n = norm([rnd() - 0.5, rnd() - 0.5, rnd() * 0.6]); m.at(n[0] * 2.62, n[1] * 2.62, n[2] * 2.62, function () { m.ball(0.13, 0.13, 0.13, '#fff1c0', 3, 5); }); } }); });
    }
  };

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
      this.next += 0.24; if (this.next < 0) this.next = 0;
      var i = this.step++ % 64, bar = i >> 4, base = [98, 110, 87.3, 82.4, 123.5][this.root] * [1, 1, 1.335, 1.498][bar], tune = [[0, 7, 12, 16, 12, 7, 4, 7], [0, 4, 7, 12, 7, 4, 7, 12], [0, 3, 7, 10, 12, 10, 7, 3], [0, 5, 12, 17, 12, 5, 0, 5], [0, 4, 7, 11, 14, 11, 7, 4]][this.root];
      if (i % 4 === 0) this.note(base, 0, 0.3, 'triangle', 0.075);
      if (i % 2 === 0 || i % 16 > 12) this.note(base * 4 * Math.pow(2, tune[(i >> 1) % 8] / 12), 0, 0.12, 'triangle', 0.02);
    }
  };


  /* =======================================================
     The work. Facts match the Resume folder; no company names
     ======================================================= */
  /* three games in each work zone. room stops have a landmark and somebody to talk to; at stops fit one square */
  var STOPS = [
    { id: 'nail', zone: 0, room: [2, 4], folk: 0, name: 'Set the nails', cta: 'Frame the wall', fact: 'General laborer in Phoenix, May 2024 to August 2025. Hands-on work on active job sites.' },
    { id: 'pour', zone: 0, cell: [0, 5], name: 'Pour the footings', cta: 'Pour the footings', fact: 'Problems on site got solved on site, so the crew could keep moving.' },
    { id: 'level', zone: 0, cell: [4, 7], name: 'Level the beam', cta: 'Level the beam', fact: 'Also made project posts with management. They passed 1,000 impressions in a week.' },
    { id: 'punch', zone: 1, room: [8, 6], folk: 1, name: 'Work the punch list', cta: 'Work the punch list', fact: 'Warranty Work Supervisor in Waco, December 2024 to May 2025. Ran subcontractors and took care of homeowners.' },
    { id: 'plan', zone: 1, room: [6, 4], folk: 2, name: 'Build the schedule', cta: 'Build the schedule', fact: 'Business systems and operations in Waco since August 2025: schedules, subcontractors and job costs, tracked in BuilderTrend.' },
    { id: 'bid', zone: 1, cell: [8, 4], name: 'Price the job', cta: 'Price the job', fact: 'Built the cost estimation models, SOPs and Notion systems a custom home builder runs on.' },
    { id: 'tax', zone: 2, room: [7, 0], folk: 3, name: 'Check the return', cta: 'Check the return', fact: 'Volunteer tax preparer with IRS VITA. 20+ returns prepared and reviewed, $30,000+ saved for clients.' },
    { id: 'tie', zone: 2, cell: [6, 0], name: 'Match the receipt', cta: 'Match the receipt', fact: 'Accounting at Baylor, with six semesters on the Dean’s List and the Baylor Distinction Award.' },
    { id: 'count', zone: 2, cell: [9, 2], name: 'Count the inventory', cta: 'Count the inventory', fact: 'Next up: audit internship in Dallas, January to March 2027.' }
  ];
  /* the question that opens each zone's first game: who asks, what, and answers worth 2, 1 or 0 */
  var ASKS = [
    ['Foreman', 'The concrete truck is an hour early and nobody has checked the forms.', [['Check the forms, then pour', 2, 'Ten minutes now beats a week later.'], ['Pour now, fix it later', 0, 'Later came. It was expensive.'], ['Send the truck away', 1, 'Safe, but the day is gone.']]],
    ['Homeowner', 'Water is coming through the ceiling and we move in on Friday.', [['Plumber first, then drywall', 2, 'Leak stopped, ceiling patched, move-in kept.'], ['Paint over the stain', 0, 'It was back by Thursday.'], ['Put it on next week’s list', 1, 'It got done. The ceiling got worse first.']]],
    ['Client', 'I remember my withholding, but I lost the W-2. Can we just file?', [['Get a copy of the W-2 first', 2, 'Two digits were off. Good thing you asked.'], ['File now, amend later', 0, 'Later arrived as a letter.'], ['Leave withholding blank', 1, 'Filed, but the refund was short.']]]
  ];
  var HAUNTS = ['the change order nobody signed', 'deadlines past', 'missing receipts', 'side projects'];
  var SKILLS = [['Excel', '#1f8f4e'], ['Python', '#2f6fd0'], ['Power BI', '#f2b52a'], ['Alteryx', '#1a9ad6'], ['Notion', '#f4f4f2']];
  var AWARDS = { z0: 'Perfect shift on the job site', z1: 'Every job on time and on budget', z2: 'Clean audit', judge: 'Best answer to every question', skills: 'Collected all five skills', bba: 'Visited Special Discoveries', cards: 'Beat the house at cards', slot: 'Three of a kind' };

  var CSS = '.g8.playing>a{display:none}.gm{position:absolute;inset:0;overflow:hidden;background:#12201a;color:#fff;font-family:var(--font);-webkit-user-select:none;user-select:none;touch-action:none;outline:0;--gold:#fccb4d;--ink:#231a26}' +
    '.g8 .gm>canvas{position:absolute;inset:0;width:100%;height:100%;opacity:1;image-rendering:auto;transition:opacity .5s ease;touch-action:none}.gm-veil{position:absolute;inset:0;background:#101a16;pointer-events:none;transition:opacity .55s ease;z-index:9}' +
    '.gm button{cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}.gm :is(button,a):focus-visible{outline:2px solid #fff;outline-offset:2px}' +
    '.gm-b{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:0 16px;border-radius:12px;font-size:15px;font-weight:600;line-height:20px;text-align:center;text-decoration:none;background:rgb(255 255 255/.14);color:#fff;transition:background .15s,transform .15s}.gm-b:hover{background:rgb(255 255 255/.22)}.gm-b:active{transform:scale(.97)}.gm-b.go{background:var(--gold);color:var(--ink)}.gm-b.go:hover{background:#ffdb7a}.gm-b:disabled{opacity:.45;cursor:default}' +
    '.g8 .gm a.gm-b{position:static;font-size:15px;color:#fff;text-shadow:none}' +
    '.gm-glass{background:rgb(18 26 23/.8);-webkit-backdrop-filter:blur(18px) saturate(1.4);backdrop-filter:blur(18px) saturate(1.4);box-shadow:inset 0 0 0 1px rgb(255 255 255/.12),0 12px 32px rgb(0 0 0/.28)}' +
    '.gm-card{position:absolute;z-index:5;right:16px;top:50%;transform:translateY(-50%);width:min(340px,calc(100% - 32px));max-height:calc(100% - 32px);overflow:hidden auto;box-sizing:border-box;border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:12px;scrollbar-width:none}.gm-card.mid{right:auto;left:50%;transform:translate(-50%,-50%)}.gm-card::-webkit-scrollbar{display:none}' +
    '.gm.tall .gm-card:not(.mid){right:16px;left:16px;width:auto;top:auto;bottom:16px;transform:none;max-height:66%}' +
    '.gm h2{font-family:var(--font-display);font-size:28px;line-height:34px;font-weight:700;letter-spacing:-.02em;margin:0}.gm-card h2{font-size:17px;line-height:22px;padding-right:32px}.gm p{margin:0;font-size:13px;line-height:18px;color:rgb(255 255 255/.86)}.gm .eb{font-size:11px;line-height:14px;font-weight:600;color:var(--gold)}.gm .qt{font-size:15px;line-height:21px;color:#fff}.gm .good{color:#9be7b4}.gm .bad{color:#ffb4a6}.gm .dim{color:rgb(255 255 255/.7)}' +
    '.gm-list{display:grid;gap:8px}.gm-list .gm-b{justify-content:flex-start;text-align:left;font-size:13px;line-height:18px;font-weight:500;padding:8px 12px}.gm-list.two{grid-template-columns:1fr 1fr}.gm-list.two .gm-b{justify-content:center;text-align:center}.gm-b.ok{background:#2f8f57!important}.gm-b.no{background:#b0463a!important}' +
    '.gm-x{position:absolute;right:8px;top:8px;width:32px;height:32px;border-radius:16px;display:grid;place-items:center;color:#fff}.gm-x:hover{background:rgb(255 255 255/.16)}' +
    '.gm-bar{position:relative;height:16px;border-radius:8px;background:linear-gradient(90deg,#b0463a 0 30%,#d99a3a 30% 42%,#4fbf7a 42% 58%,#d99a3a 58% 70%,#b0463a 70%)}.gm-bar i{position:absolute;top:-4px;width:4px;height:24px;margin-left:-2px;border-radius:2px;background:#fff;box-shadow:0 1px 4px rgb(0 0 0/.5)}' +
    '.gm-sheet{display:grid;grid-template-columns:1fr auto auto;border-radius:12px;overflow:hidden;background:#fffdf6;color:#23252b;font-size:13px;line-height:18px}.gm-sheet>*{padding:8px 12px}.gm-sheet b{font-size:11px;color:#6a6f7a;font-weight:600}.gm-sheet .r{display:contents;text-align:inherit;color:inherit}.gm-sheet .r>span{padding:8px 12px;font-variant-numeric:tabular-nums;border-top:1px solid #e9e4d6}.gm-sheet .r:hover>span{background:#fff1c4}.gm-sheet .r.ok>span{background:#c4efd0}.gm-sheet .r.no>span{background:#ffd2c8}.gm-sheet .r:focus-visible>span{background:#fff1c4;box-shadow:inset 0 0 0 1px #a06a00}' +
    '.gm-hud{position:absolute;z-index:3;left:16px;right:16px;top:16px;display:flex;justify-content:space-between;align-items:flex-start;gap:12px;pointer-events:none}.gm-hud button{pointer-events:auto;width:44px;height:44px;border-radius:22px;display:grid;place-items:center}.gm-now{border-radius:16px;padding:8px 12px;display:grid;grid-template-columns:28px auto;gap:0 8px;align-items:center;min-width:176px}.gm-now svg{grid-row:span 2}.gm-now p{font-size:11px;line-height:14px}.gm-now b{font-size:13px;line-height:18px;font-weight:600}.gm-seg{grid-column:1/-1;display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin-top:8px}.gm-seg i{height:4px;border-radius:2px;background:rgb(255 255 255/.22)}.gm-seg i.on{background:var(--gold)}.gm-hud>div:last-child{display:flex;gap:8px}' +
    '.gm-say{position:absolute;z-index:4;left:50%;bottom:32px;transform:translateX(-50%);white-space:nowrap}.gm-say .gm-b{box-shadow:0 8px 24px rgb(0 0 0/.35)}.gm-say kbd{font:inherit;font-size:11px;padding:0 8px;border-radius:6px;background:rgb(35 26 38/.16)}' +
    '.gm-toast{position:absolute;z-index:4;left:50%;top:96px;transform:translateX(-50%);max-width:calc(100% - 32px);width:max-content;box-sizing:border-box;border-radius:16px;padding:12px 16px;display:flex;align-items:center;gap:12px;pointer-events:none;animation:gmt 3.4s ease both}.gm-toast img{width:36px;height:36px}.gm-toast b{display:block;font-size:13px;line-height:18px}@keyframes gmt{0%,100%{opacity:0;translate:0 -8px}8%,88%{opacity:1;translate:0 0}}' +
    '.gm-zone{position:absolute;z-index:2;left:0;right:0;top:32%;padding:32px 0;text-align:center;pointer-events:none;animation:gmz 3s ease both;background:radial-gradient(closest-side,rgb(12 24 18/.72),transparent)}.gm .gm-zone h2{font-size:34px;line-height:41px}.gm .gm-zone p{font-size:13px;font-weight:600;color:var(--gold)}@keyframes gmz{0%,100%{opacity:0}18%,76%{opacity:1}}' +
    '.gm-pick{position:absolute;z-index:4;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:32px 16px;pointer-events:none;text-align:center;background:linear-gradient(rgb(12 20 17/.34),transparent 22%,transparent 50%,rgb(12 20 17/.9) 82%)}.gm-pick>*{pointer-events:auto}.gm-pick>div{display:flex;flex-direction:column;align-items:center;gap:12px;max-width:440px}.gm-pick .hd{font-size:15px;line-height:20px;font-weight:600;color:#fff}.gm-pick h2{font-size:34px;line-height:41px}.gm-pick .ln{font-size:15px;line-height:21px;min-height:42px;max-width:380px}.gm-tabs{display:flex;gap:4px;padding:4px;border-radius:16px}.gm-tabs button{min-height:44px;padding:0 12px;border-radius:12px;font-size:13px;line-height:16px;font-weight:600;color:rgb(255 255 255/.8);text-align:center;transition:background .2s,color .2s}.gm-tabs button[aria-checked=true]{background:#fff;color:#16201b}.gm-pick .rw,.gm-row{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}.gm-pick .rw .gm-b{min-width:128px}.gm-row .gm-b{flex:1 1 auto}' +
    '.gm-stick{position:absolute;z-index:3;width:96px;height:96px;margin:-48px;border-radius:50%;background:rgb(255 255 255/.14);box-shadow:inset 0 0 0 1px rgb(255 255 255/.35);pointer-events:none}.gm-stick i{position:absolute;left:28px;top:28px;width:40px;height:40px;border-radius:50%;background:rgb(255 255 255/.75)}' +
    '.gm-reels{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:12px;border-radius:16px;background:linear-gradient(#d23548,#8f1c2c);box-shadow:inset 0 0 0 2px #f2b93a,inset 0 2px 0 3px rgb(255 255 255/.25)}.gm-reels>div{height:104px;overflow:hidden;border-radius:12px;background:linear-gradient(#cfc6b4,#fffaf0 28%,#fffaf0 72%,#cfc6b4);position:relative}.gm-reels img{position:absolute;left:50%;top:50%;width:64px;height:64px;margin:-32px;will-change:transform}.gm-reels.win{animation:gmw .3s steps(2) 6}@keyframes gmw{50%{filter:brightness(1.35)}}.gm-pays{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.gm-pays span{display:flex;align-items:center;gap:4px;font-size:13px}.gm-pays img{width:24px;height:24px}' +
    '.gm-end{position:absolute;z-index:5;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:32px 16px;box-sizing:border-box;text-align:center;background:linear-gradient(rgb(12 20 17/.45),transparent 40%,transparent 55%,rgb(12 20 17/.8))}.gm-end>div{display:flex;flex-direction:column;align-items:center;gap:12px;max-width:440px}.gm-end h2{font-size:34px;line-height:41px;text-wrap:balance;text-shadow:0 2px 20px rgb(0 0 0/.5)}.gm-end p{font-size:15px;line-height:21px;color:#fff}' +
    '.gm .gm-felt{display:grid;gap:12px}.gm-felt:empty{display:none}.gm-who{display:grid;gap:8px}.gm-who>div:first-child{display:flex;justify-content:space-between;font-size:13px;line-height:18px}.gm-who b{font-weight:600}.gm-hand{display:flex;gap:4px}.gm-cd{width:44px;height:60px;border-radius:8px;background:#fffdf6;color:#23252b;display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:0 2px 6px rgb(0 0 0/.35);animation:gmd .24s ease both}.gm-cd.rd{color:#c3202f}.gm-cd b{font-size:17px;line-height:20px}.gm-cd i{font-style:normal;font-size:17px;line-height:20px}.gm-cd.bk{background:repeating-linear-gradient(45deg,#a81e30 0 4px,#8a1626 4px 8px);box-shadow:inset 0 0 0 3px #fffdf6,0 2px 6px rgb(0 0 0/.35)}@keyframes gmd{from{opacity:0;translate:0 -12px}}.gm-who.sm{grid-template-columns:1fr auto;align-items:center}.gm-who.sm>div:first-child{display:block}.gm-who.sm b,.gm-who.sm span{display:block}.gm-who.sm .gm-cd{width:32px;height:36px;border-radius:6px;display:flex;flex-direction:row}.gm-who.sm .gm-cd b{font-size:13px;line-height:16px}.gm-who.sm .gm-cd i{font-size:11px}.gm-hand.pick button{border-radius:8px;transition:transform .15s,opacity .15s;opacity:.6}.gm-hand.pick button[aria-pressed=true]{transform:translateY(-8px);opacity:1}.gm-hand.pick{padding-top:8px}.gm-b[aria-pressed=true]{background:#fff;color:#16201b}.gm-past{display:flex;gap:4px}.gm-past:empty{display:none}.gm-past span{min-width:28px;padding:4px 0;border-radius:6px;background:#17171d;font-size:12px;line-height:16px;text-align:center;font-weight:600}.gm-past .rd{background:#b51e2c}.gm-past .gr{background:#1a7f49}.gm-list.two .gm-row{gap:8px;flex-wrap:nowrap}.gm-list.two .gm-row .gm-b{padding:0;justify-content:center}' +
    '.gm-tank{position:relative;height:96px;border-radius:12px;background:rgb(255 255 255/.1);overflow:hidden}.gm-tank i{position:absolute;left:0;right:0;bottom:0;height:100%;transform-origin:bottom;background:linear-gradient(#c9c5ba,#a39f94)}.gm-tank b{position:absolute;left:0;right:0;border-block:2px solid var(--gold);background:rgb(252 203 77/.22)}.gm-tube{position:relative;height:40px;border-radius:20px;background:linear-gradient(#d9f26a,#a8cc2c);box-shadow:inset 0 4px 8px rgb(0 0 0/.25)}.gm-tube:before{content:"";position:absolute;inset:0 38%;border-inline:2px solid #23301a}.gm-tube i{position:absolute;top:6px;width:44px;height:28px;margin-left:-22px;border-radius:14px;background:radial-gradient(circle at 35% 30%,#fff,rgb(255 255 255/.45) 60%)}.gm-prog{height:4px;border-radius:2px;background:rgb(255 255 255/.2);overflow:hidden}.gm-prog i{display:block;height:100%;background:var(--gold);transform-origin:left}.gm-slip{display:grid!important;grid-template-columns:1fr auto;gap:0 12px;text-align:left}.gm-slip span:nth-child(even){text-align:right;font-variant-numeric:tabular-nums}' +
    '.gm.busy :is(.gm-hud,.gm-say,.gm-toast,.gm-zone){opacity:0;pointer-events:none;visibility:hidden}@media(prefers-reduced-motion:reduce){.gm-toast,.gm-zone{animation-timing-function:steps(1)}.gm *{transition:none!important}}';

  /* =======================================================
     Small pieces of the page
     ======================================================= */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function make(tag, cls, kids) { var e = document.createElement(tag); if (cls) e.className = cls; (Array.isArray(kids) ? kids : kids === undefined ? [] : [kids]).forEach(function (k) { if (k) e.appendChild(typeof k === 'string' ? document.createTextNode(k) : k); }); return e; }
  function para(s, cls) { return make('p', cls, s); }
  function button(label, fn, cls) { var b = make('button', 'gm-b' + (cls ? ' ' + cls : ''), label); b.type = 'button'; b.addEventListener('click', function (e) { Sound.wake(); fn(e, b); }); return b; }
  var ART = { x: 'M6 6l12 12M18 6L6 18', pause: 'M9 5v14M15 5v14', on: 'M4 9.5v5h3.5L12 18V6L7.500 9.500zM15.500 9a4 4 0 010 6M18 6.500a8 8 0 010 11', off: 'M4 9.5v5h3.5L12 18V6L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5', arrow: 'M12 20V5M5.500 11.500L12 5l6.500 6.500', prev: 'M14.500 5l-7 7 7 7', next: 'M9.500 5l7 7-7 7' };
  function icon(n, s) { var e = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); e.setAttribute('viewBox', '0 0 24 24'); e.setAttribute('width', s || 20); e.setAttribute('height', s || 20); e.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ART[n]); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '2'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round'); e.appendChild(p); return e; }
  function iconButton(n, name, fn, cls) { var b = make('button', cls, icon(n)); b.type = 'button'; b.setAttribute('aria-label', name); b.addEventListener('click', function (e) { Sound.wake(); fn(e, b); }); return b; }

  /* =======================================================
     A game
     ======================================================= */
  function Game(el, home) {
    var self = this, wrap = make('div', 'gm'), cv = make('canvas'), veil = make('div', 'gm-veil'), live = make('span', 'sr');
    var W = 1, H = 1, quality = Math.min(window.devicePixelRatio || 1, 2), slow = 0, seen = 0, gone = false, mode = 'load', t = 0, last = 0;
    var S = null, P = null, things = {}, people = [], folks = [], pics = {}, walls = [], doors = [], tokens = [], stops = [], mowers = [], beds = [], sight = null, bits = [], who = 0, card = null, near = null, zone = -1;
    var me = { x: 0, z: 0, face: 0, walk: 0, speed: 0, path: null, goal: null, push: 0, px: 0, pz: 0, act: null }, keys = {}, stick = null, cam = null, want = null;
    live.setAttribute('aria-live', 'polite'); cv.setAttribute('aria-hidden', 'true');
    wrap.tabIndex = -1; wrap.style.background = 'none'; cv.style.opacity = 0; veil.style.opacity = 0;
    wrap.appendChild(cv); wrap.appendChild(veil); wrap.appendChild(live); el.appendChild(wrap); el.classList.add('playing');
    var stage = null;
    try { stage = new Stage(cv); } catch (e) { stage = null; }
    if (!stage || !stage.gl) { sorry(); return; }
    var gl = stage;

    function sorry() {
      veil.style.opacity = 1; var c = make('div', 'gm-card mid gm-glass', [make('h2', '', 'This browser can’t run the game'), para('It needs WebGL 2, which is turned off or missing here. The rest of the site works as usual.'), button('Return to site', function () { wrap.remove(); el.classList.remove('playing'); home(); }, 'go')]);
      wrap.appendChild(c); c.style.zIndex = 10; $('button', c).focus({ preventScroll: true });
    }
    /* =====================================================
       Building the garden
       ===================================================== */
    function build() {
      P = plan(); var rnd = dice(2027), m = new Mesh(), list = hedges(P), i, x, z, c;
      m.box(400, 0.02, 400, 0, '#4b9435', 2);
      /* two hedges grown for each zone, planted over and over, turned about so they don't look alike */
      var grown = ZONES.map(function (z) { return [0, 1].map(function () { var k = new Mesh(); hedge(k, 0, 0, 0, SQ + THICK * 2, TALL, THICK * 2, rnd, z.bloom); return gl.load(k); }); });
      list = list.filter(function (h) { if (h.x !== CASINO[0] || h.z !== CASINO[1] || h.along) return true; walls.push([h.x - 1.5, h.z - 0.45, h.x + 1.5, h.z + 0.45], [h.x - 0.95, h.z + 1.1, h.x - 0.7, h.z + 1.3], [h.x + 0.7, h.z + 1.1, h.x + 0.95, h.z + 1.3]); return false; });
      list.forEach(function (h, n) { beds.push({ thing: grown[h.zone][n % 2], x: h.x, z: h.z, m: turn(move(unit(), h.x, 0, h.z), 'y', (h.along ? Math.PI / 2 : 0) + (n % 3 ? Math.PI : 0)) }); walls.push(wall(h.x, h.z, h.along)); });
      /* clipped balls where the outer hedge turns */
      [[0, 0], [PX, 0], [0, PZ], [PX, PZ], [PX / 2, PZ]].forEach(function (p) { ball(m, p[0], TALL + 0.42, p[1], 0.52, rnd); });
      for (i = 0; i < CW * CH * 13; i++) { x = rnd() * PX; z = rnd() * PZ; if (inRoom(x, z) || clear(x, z) < 0.55) continue; tuft(m, x, z, 0.12 + rnd() * 0.1, rnd); }
      list.forEach(function (h) { for (var k = 0; k < 7; k++) { var u = (rnd() - 0.5) * SQ, s = (rnd() < 0.5 ? -1 : 1) * (THICK + 0.04 + rnd() * 0.12); tuft(m, h.x + (h.along ? s : u), h.z + (h.along ? u : s), 0.2 + rnd() * 0.12, rnd); } });
      for (i = 0; i < 150; i++) { x = rnd() * PX; z = rnd() * PZ; if (clear(x, z) > 0.55 && clear(x, z) < 1.05 && !inRoom(x, z)) flower(m, x, 0.07 + rnd() * 0.05, z, 0.045, ['#ffffff', '#ffd23e', '#ffb3c7'][i % 3]); }
      for (i = 0; i < 900; i++) { x = -14 + rnd() * (PX + 28); z = -16 + rnd() * (PZ + 34); if (x > -0.6 && x < PX + 0.6 && z > -0.6 && z < PZ + 0.6) continue; if (i % 5) tuft(m, x, z, 0.14 + rnd() * 0.16, rnd); else flower(m, x, 0.09, z, 0.055, ['#ffffff', '#ffd23e', '#ffb3c7', '#c58aff'][i % 4]); }
      /* trees all round, but never between the camera and the maze */
      [[-3.5, 2, 1.1], [-5.2, 8, 1.3], [-3.6, 14, 1], [-5, 20, 1.2, 1], [PX + 3.4, 3, 1.2, 1], [PX + 5, 9, 1.1], [PX + 3.6, 15, 1.25], [PX + 5.2, 21, 1], [2, -4.6, 1.2], [6.2, -6.5, 1.1, 1], [16.5, -4.4, 1.2, 1], [21, -5.6, 1.3], [26, -4.2, 1.1], [30.5, -5.4, 1.2, 1], [-1.5, -4, 1], [-7, 29, 1.2], [PX + 7, 29, 1.3, 1]].forEach(function (q) { tree(m, q[0], q[1], q[2], rnd, q[3]); });
      /* the way out: a paved walk, lamps, and the city */
      [[EXIT[0] * SQ + 0.75, -2.4], [EXIT[0] * SQ + 2.6, -2.4], [EXIT[0] * SQ + 0.75, -5.6], [EXIT[0] * SQ + 2.6, -5.6]].forEach(function (q) { B.lamp(m, q[0] - (q[0] < EXIT[0] * SQ + 1 ? 0.55 : -0.25), q[1]); });
      [[4.55, 23.45], [25.45, 23.45]].forEach(function (q) { B.lamp(m, q[0] + 0.0, 24.9); });
      B.arch(m, (EXIT[0] + 0.5) * SQ, -0.1); [-1.42, 1.42].forEach(function (d) { walls.push([(EXIT[0] + 0.5) * SQ + d - 0.4, -0.5, (EXIT[0] + 0.5) * SQ + d + 0.4, 0.3]); });
      /* Special Discoveries: a cup, a degree, and nothing locked */
      m.at(SQ, 0, 1.5 * SQ, function () { B.cup(m); }); B.easel(m, SQ - 1.5, 1.5 * SQ - 0.3, 0.3); B.easel(m, SQ + 1.5, 1.5 * SQ - 0.3, -0.3); walls.push([SQ - 0.5, 1.5 * SQ - 0.5, SQ + 0.5, 1.5 * SQ + 0.5], [SQ - 1.95, 1.5 * SQ - 0.7, SQ - 1.05, 1.5 * SQ], [SQ + 1.05, 1.5 * SQ - 0.7, SQ + 1.95, 1.5 * SQ]);
      /* where the characters wait */
      m.at(15, 0, 31, function () { m.spin([[2.12, 0], [2.12, 0.1], [2.06, 0.14], [0, 0.14]], 72, '#cdbfa4', 0); m.spin([[1.94, 0.14], [1.94, 0.22], [1.88, 0.26], [0, 0.26]], 72, '#d8cdb6', 0); m.push(turn(m.m, 'x', Math.PI / 2)); m.at(0, 0, -0.265, function () { m.hoop(1.74, 0.016, 72, '#d8ac48', 4); }); m.pop(); });
      hedge(m, 11.2, 28.2, 0, 3, 1.5, 0.9, rnd, ['#ffffff', '#ffb3c7']); hedge(m, 18.8, 28.2, 0, 3, 1.5, 0.9, rnd, ['#ffffff', '#ffb3c7']); ball(m, 9.7, 1.9, 28.2, 0.6, rnd); ball(m, 20.3, 1.9, 28.2, 0.6, rnd);
      things.world = gl.load(m);
      m = new Mesh(); m.ball(170, 170, 170, '#ffffff', 5, 24, -0.12, 1); things.sky = gl.load(m);
      m = new Mesh(); B.skyline(m, dice(75)); things.city = gl.load(m);

      STOPS.forEach(function (s, n) {
        if (s.cell) { small(s, n); return; }
        var X = (s.room[0] + 1) * SQ, Z = (s.room[1] + 1) * SQ, k = new Mesh(), o = { s: s, x: X, z: Z, hide: 0, n: n }, solid = function (x0, z0, x1, z1) { walls.push([X + x0, Z + z0, X + x1, Z + z1]); };
        if (s.id === 'nail') { B.frame(k, X + 0.35, Z - 2.15, 3.7, 2.05); B.bench(k, X, Z - 0.5); B.lumber(k, X - 1.45, Z - 1.42, 0.12); B.mixer(k, X + 1.95, Z - 1.05, -0.6); B.cone(k, X - 2.2, Z + 0.5); B.cone(k, X + 2.25, Z + 0.35); B.cone(k, X + 2.1, Z + 2.1); solid(-2.4, -2.4, -0.6, -1.05); solid(-0.85, -0.7, 0.85, -0.3); solid(1.5, -1.5, 2.4, -0.5); solid(-1.6, -2.4, 2.3, -1.9); o.at = [X, Z - 0.98, 0]; o.folk = [X + 1.25, Z + 0.35, -0.5]; o.eye = [0, 0.95, -0.7, 6.4]; }
        if (s.id === 'punch') { B.house(k, X, Z - 1.35); for (i = 0; i < 4; i++) k.at(X, 0.03, Z + 0.62 + i * 0.52, function () { k.box(0.72, 0.06, 0.42, 0.03, '#c9c3b6'); }, i * 0.07); k.at(X + 2.25, 0, Z + 0.8, function () { k.box(0.07, 1.6, 0.07, 0.01, '#8a5a38'); k.at(0, 0.86, 0, function () { k.box(0.22, 0.2, 0.36, 0.08, '#2d6fc4', 4); k.at(0.12, 0.1, 0.05, function () { k.box(0.02, 0.14, 0.05, 0, '#d8453b'); }); }); }); [-2.1, 2.1].forEach(function (d) { ball(k, X + d, 0.32, Z - 0.1, 0.4, rnd); }); solid(-1.75, -2.5, 1.75, 0.35); solid(2.1, 0.65, 2.4, 0.95); o.at = [X - 0.55, Z + 1.0, 2.6]; o.folk = [X + 0.55, Z + 0.85, -0.7]; o.eye = [0, 1.25, -0.8, 8.2]; }
        if (s.id === 'plan') { B.trailer(k, X, Z - 1.5); B.table(k, X - 1.1, Z + 0.35); B.board(k, X + 1.55, Z + 0.1, -0.35); B.cone(k, X + 2.3, Z + 0.95); solid(-1.95, -2.5, 1.95, -0.62); solid(-1.8, -0.05, -0.4, 0.75); solid(0.85, -0.1, 2.3, 0.35); o.at = [X - 0.1, Z + 0.95, -2.6]; o.folk = [X - 1.1, Z - 0.28, 0.2]; o.eye = [0, 1.05, -0.4, 7.6]; }
        if (s.id === 'tax') { B.tent(k, X, Z - 1.35); [-2.2, 2.2].forEach(function (d) { k.at(X + d, 0, Z - 0.1, function () { k.rod(0.24, 0.3, 0.42, 14, '#b0583f'); }); ball(k, X + d, 0.72, Z - 0.1, 0.38, rnd, ['#ff8a5c', '#ffffff']); }); solid(-1.25, -1.7, 1.25, -0.8); solid(-1.65, -2.4, -1.45, -0.3); solid(1.45, -2.4, 1.65, -0.3); solid(-2.45, -0.4, -1.95, 0.2); solid(1.95, -0.4, 2.45, 0.2); o.at = [X - 0.35, Z - 1.98, 0]; o.folk = [X + 0.75, Z - 0.3, -2.7]; o.eye = [0, 1.25, -1.1, 7.2]; }
        o.thing = gl.load(k); o.back = [X, Z + 1.75]; o.near = 2.6; o.pin = [X, s.id === 'nail' ? 2.7 : s.id === 'punch' ? 3.7 : 3.3, Z - 0.9]; stops.push(o);
      });
      FOLKS.forEach(function (f) { folks.push(person(gl, f)); }); raiseCasino(); things.front = { x: CASINO[0], z: CASINO[1] + 1.5, hide: 0 };
      /* things that move */
      m = new Mesh(); for (i = 0; i < 6; i++) m.at(0.12 + i * 0.22, 0.62 + Math.sin(i / 5 * Math.PI) * 0.12, 0, function () { m.box(0.05, 1.2 + Math.sin(i / 5 * Math.PI) * 0.24, 0.045, 0.012, '#f6f2e8'); m.at(0, 0.64 + Math.sin(i / 5 * Math.PI) * 0.12, 0, function () { m.ball(0.045, 0.06, 0.045, '#d8ac48', 4, 8); }); }); [0.3, 0.95].forEach(function (y) { m.at(0.67, y, 0, function () { m.box(1.3, 0.07, 0.05, 0.012, '#f6f2e8'); }); }); things.leafgate = gl.load(m);
      m = new Mesh(); m.box(0.14, 1.5, 0.14, 0.02, '#f6f2e8'); m.at(0, 0.82, 0, function () { m.ball(0.1, 0.1, 0.1, '#d8ac48', 4, 12); }); things.post = gl.load(m);
      m = new Mesh(); m.spin([[0, -0.26], [0.17, 0], [0, 0.34]], 4, '#ffcf4a', 4); things.pin = gl.load(m);
      things.ghosts = [0, 1, 2, 3].map(function (n) { m = new Mesh(); B.ghost(m, n); return gl.load(m); });
      m = new Mesh(); m.at(0, 0.5, 0, function () { m.box(0.76, 1, 0.64, 0, '#b3afa5'); }); things.mud = gl.load(m);
      m = new Mesh(); m.box(1.7, 0.05, 0.24, 0.01, '#c0452c', 4); m.at(0, 0.09, 0, function () { m.box(1.7, 0.18, 0.05, 0.01, '#a83a24', 4); }); m.at(0, 0.19, 0, function () { m.box(1.7, 0.05, 0.24, 0.01, '#c0452c', 4); }); m.at(0, 0.25, 0.02, function () { m.box(0.5, 0.08, 0.06, 0.01, '#f2c14a', 4); m.at(0, 0, 0.032, function () { m.box(0.13, 0.05, 0.01, 0, '#d9f26a', 3); }); }); things.beam = gl.load(m);
      m = new Mesh(); m.box(0.36, 0.3, 0.3, 0.012, '#c99556'); m.box(0.065, 0.304, 0.304, 0.005, '#e6c48e'); m.at(0.1, 0.04, 0.152, function () { m.box(0.09, 0.07, 0.004, 0, '#ffffff'); }); things.crate = gl.load(m);
      m = new Mesh(); m.at(0, 0.1, 0, function () { m.rod(0.012, 0.014, 0.2, 8, '#aab4c4', 4); m.at(0, 0.2, 0, function () { m.rod(0.04, 0.04, 0.014, 12, '#d8dfe8', 4); }); }); things.nail = gl.load(m);
      things.bits = ['#fccb4d', '#ff7f6e', '#8fe3b0', '#9cc4f5', '#ffffff', '#c58aff'].map(function (c) { m = new Mesh(); m.box(0.07, 0.012, 0.05, 0, c); return gl.load(m); });
      things.skill = SKILLS.map(function (s, n) { m = new Mesh(); m.box(0.46, 0.46, 0.13, 0.06, s[1], 4); var w = n === 4 ? '#23252b' : '#ffffff'; [-1, 1].forEach(function (f) { m.push(f < 0 ? turn(m.m, 'y', Math.PI) : m.m); m.at(0, 0, 0.068, function () { if (n === 0) { [-0.07, 0.07].forEach(function (d) { m.at(0, d, 0, function () { m.box(0.27, 0.024, 0.012, 0, w); }); m.at(d, 0, 0, function () { m.box(0.024, 0.27, 0.012, 0, w); }); }); m.hoop; } if (n === 1) { m.at(-0.05, 0.02, 0, function () { m.box(0.17, 0.04, 0.012, 0.005, w); }, 0, 0, -0.6); m.at(-0.05, -0.065, 0, function () { m.box(0.17, 0.04, 0.012, 0.005, w); }, 0, 0, 0.6); m.at(0.08, -0.12, 0, function () { m.box(0.13, 0.036, 0.012, 0.005, '#ffd23e'); }); } if (n === 2) [0.12, 0.2, 0.28].forEach(function (h, i) { m.at(-0.1 + i * 0.1, h / 2 - 0.14, 0, function () { m.box(0.065, h, 0.012, 0.01, w); }); }); if (n === 3) { m.hoop(0.12, 0.024, 22, w); m.at(0, 0, 0, function () { m.ball(0.045, 0.045, 0.012, w, 0, 10); }); } if (n === 4) [0.09, 0.02, -0.05, -0.12].forEach(function (y, i) { m.at(i === 3 ? -0.05 : 0, y, 0, function () { m.box(i === 3 ? 0.16 : 0.26, 0.03, 0.012, 0.005, w); }); }); }); m.pop(); }); return gl.load(m); });
      crane();
      people = CREW.map(function (o) { return person(gl, o); });

      GATES.forEach(function (g, n) { doors.push(door(g, n)); });
      /* skills sit at the ends of dead ends */
      var ends = [], taken = {}; STOPS.forEach(function (s) { if (s.cell) taken[s.cell] = 1; }); [START, EXIT, [4, 0], [1, 7], [2, 3]].concat(GATES[0].a, []).forEach(function (q) { taken[q] = 1; }); GATES.forEach(function (g) { taken[g.a] = taken[g.b] = 1; });
      for (i = 0; i < CW * CH; i++) { c = [i % CW, i / CW | 0]; if (P.zone[i] === 4 || P.room[i] || taken[c]) continue; ends.push([[[1, 0], [-1, 0], [0, 1], [0, -1]].filter(function (d) { var n = [c[0] + d[0], c[1] + d[1]]; return n[0] >= 0 && n[1] >= 0 && n[0] < CW && n[1] < CH && P.open[P.key(c, n)]; }).length, i, c]); }
      ends.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
      [0, 1, 2, 3, 3].forEach(function (q, n) { var k = ends.findIndex(function (e) { return P.zone[e[1]] === q; }); c = ends.splice(k, 1)[0][2]; tokens.push({ x: (c[0] + 0.5) * SQ, z: (c[1] + 0.5) * SQ, n: n }); });
      /* a ghost in each zone, drifting up and down the longest straight it can find */
      [0, 1, 2, 3].forEach(function (q) {
        var best = null;
        for (var a = 0; a < 2; a++) for (var i0 = 0; i0 < CW * CH; i0++) { var s0 = [i0 % CW, i0 / CW | 0], e0 = s0, len = 0; while (true) { if (P.zone[e0[1] * CW + e0[0]] !== q || P.room[e0[1] * CW + e0[0]] || e0 + '' === START + '' || e0 + '' === '1,7') { len = -1; break; } var nx = a ? [e0[0], e0[1] + 1] : [e0[0] + 1, e0[1]]; if (nx[0] >= CW || nx[1] >= CH || P.zone[nx[1] * CW + nx[0]] !== q || P.room[nx[1] * CW + nx[0]] || !P.open[P.key(e0, nx)]) break; e0 = nx; len++; } if (len > 0 && (!best || len > best.len)) best = { len: len, a: s0, b: e0 }; }
        if (best) mowers.push({ n: q, a: a, x0: (best.a[0] + 0.5) * SQ, z0: (best.a[1] + 0.5) * SQ, x1: (best.b[0] + 0.5) * SQ, z1: (best.b[1] + 0.5) * SQ, len: best.len * SQ, x: 0, z: 0, face: 0 });
      });
      lawn(list);
    }
    /* a stop that fits one square: what it stands on goes against the hedge */
    function small(s, n) {
      var X = (s.cell[0] + 0.5) * SQ, Z = (s.cell[1] + 0.5) * SQ, k = new Mesh(), z = Z - 0.62, o = { s: s, x: X, z: Z + 0.5, hide: 0, n: n, near: 1.35, back: [X, Z + 0.55], at: [X + 0.95, Z + 0.3, -2.4], pin: [X, 1.95, z], eye: [0.05, 0.5, -0.95, 4.5, 0.86], pz: z };
      k.push(move(k.m, X, 0, z));
      if (s.id === 'pour') { B.forms(k); }
      if (s.id === 'level') B.posts(k);
      if (s.id === 'bid') B.desk(k, 0);
      if (s.id === 'tie') B.desk(k, 1);
      if (s.id === 'count') B.pallet(k);
      k.pop(); if (s.id === 'pour') B.barrow(k, X - 0.85, Z + 0.68, 2.6);
      walls.push([X - 0.95, z - 0.4, X + 0.95, z + 0.38]); if (s.id === 'pour') walls.push([X - 1.08, Z + 0.42, X - 0.6, Z + 1]);
      o.thing = gl.load(k); stops.push(o);
    }
    function wall(x, z, along) { return along ? [x - THICK, z - SQ / 2 - THICK, x + THICK, z + SQ / 2 + THICK] : [x - SQ / 2 - THICK, z - THICK, x + SQ / 2 + THICK, z + THICK]; }
    function ball(m, x, y, z, r, rnd, bloom) { m.at(x, y, z, function () { m.ball(r * 0.9, r * 0.9, r * 0.9, '#1c4418', 0, 12); for (var i = 0; i < 420 * r; i++) { var n = norm([rnd() - 0.5, rnd() - 0.45, rnd() - 0.5]); m.leaf(n[0] * r, n[1] * r, n[2] * r, n, 0.2, shade(GREENS[Math.floor(rnd() * 5)], 0.6 + 0.4 * clamp(n[1] + 0.6, 0, 1)), rnd); if (bloom && i % 12 === 0) flower(m, n[0] * r * 1.08, n[1] * r * 1.08, n[2] * r * 1.08, 0.06, bloom[i % 2]); } }); }
    function crane() {
      /* a tower crane over the job site: mast stays, jib turns */
      var y = '#f7b92e', m = new Mesh(), k = new Mesh(), i;
      m.at(0, 0.2, 0, function () { m.box(1.5, 0.4, 1.5, 0.05, '#a9a49a'); });
      for (i = 0; i < 11; i++) { [[-0.3, -0.3], [0.3, -0.3], [0.3, 0.3], [-0.3, 0.3]].forEach(function (p, j) { m.at(p[0], 0.9 + i, p[1], function () { m.box(0.08, 1, 0.08, 0, y, 4); }); m.at(j % 2 ? p[0] : 0, 0.9 + i, j % 2 ? 0 : p[1], function () { m.box(0.05, 1.12, 0.05, 0, shade(y, 0.85), 4); }, 0, j % 2 ? 0.52 : 0, j % 2 ? 0 : 0.52); }); }
      k.box(0.9, 0.5, 0.9, 0.05, y, 4); k.at(0.6, -0.1, 0.35, function () { k.box(0.6, 0.7, 0.5, 0.05, '#ffffff', 4); k.at(0.1, 0.05, 0.26, function () { k.box(0.4, 0.4, 0.02, 0, '#8fc8ff', 3); }); });
      for (i = -4; i < 15; i++) { k.at(i * 0.62, 0.35, -0.2, function () { k.box(0.64, 0.07, 0.07, 0, y, 4); }); k.at(i * 0.62, 0.35, 0.2, function () { k.box(0.64, 0.07, 0.07, 0, y, 4); }); if (i > 0) { k.at(i * 0.62, 0.72, 0, function () { k.box(0.64, 0.06, 0.06, 0, y, 4); }); k.at(i * 0.62, 0.54, 0, function () { k.box(0.045, 0.44, 0.3, 0, shade(y, 0.85), 4); }, 0, 0, i % 2 ? 0.7 : -0.7); } }
      k.at(0, 1.2, 0, function () { k.box(0.1, 1.9, 0.1, 0, y, 4); }); k.at(-2.2, 0.1, 0, function () { k.box(0.8, 0.7, 0.5, 0.04, '#8d8a86'); }); k.at(6.2, -1.3, 0, function () { k.box(0.02, 3.2, 0.02, 0, '#23252b'); k.at(0, -1.7, 0, function () { k.box(1.3, 0.16, 0.16, 0.01, '#c0392f'); }); });
      things.mast = gl.load(m); things.jib = gl.load(k);
    }
    function door(g, n) { var along = g.a[1] === g.b[1] ? 1 : 0, x = along ? Math.max(g.a[0], g.b[0]) * SQ : (g.a[0] + 0.5) * SQ, z = along ? (g.a[1] + 0.5) * SQ : Math.max(g.a[1], g.b[1]) * SQ; return { g: g, n: n, along: along, x: x, z: z, open: 0, box: wall(x, z, along) }; }
    function inRoom(x, z) { return !!P.room[Math.floor(z / SQ) * CW + Math.floor(x / SQ)]; }
    function clear(x, z) { var d = 9; walls.forEach(function (w) { var dx = Math.max(w[0] - x, 0, x - w[2]), dz = Math.max(w[1] - z, 0, z - w[3]); d = Math.min(d, Math.sqrt(dx * dx + dz * dz)); }); return d; }
    function lawn(list) {
      var q = 8, w = PX * q, h = (PZ + 16) * q, off = 16, d = new Uint8Array(w * h * 4), boxes = list.map(function (e) { return wall(e.x, e.z, e.along); }), x, y, i;
      var lines = []; for (i = 0; i < CW * CH; i++) { var c = [i % CW, i / CW | 0]; [[1, 0], [0, 1]].forEach(function (s) { var n = [c[0] + s[0], c[1] + s[1]]; if (n[0] < CW && n[1] < CH && (P.open[P.key(c, n)] || GATES.some(function (g) { return P.key(g.a, g.b) === P.key(c, n); }))) lines.push([(c[0] + 0.5) * SQ, (c[1] + 0.5) * SQ, (n[0] + 0.5) * SQ, (n[1] + 0.5) * SQ]); }); }
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
        var X = (x + 0.5) / q, Z = (y + 0.5) / q - off, k = (y * w + x) * 4, dist = 2, path = 9;
        for (i = 0; i < boxes.length; i++) { var b = boxes[i]; if (X < b[0] - 1 || X > b[2] + 1 || Z < b[1] - 1 || Z > b[3] + 1) continue; var dx = Math.max(b[0] - X, 0, X - b[2]), dz = Math.max(b[1] - Z, 0, Z - b[3]); dist = Math.min(dist, Math.sqrt(dx * dx + dz * dz)); }
        for (i = 0; i < lines.length; i++) { var l = lines[i], ax = clamp(X, l[0], l[2]) - X, az = clamp(Z, l[1], l[3]) - Z; path = Math.min(path, Math.sqrt(ax * ax + az * az)); }
        var room = P.room[Math.floor(Z / SQ) * CW + Math.floor(X / SQ)], site = room && room[1] === 4 && room[0] === 2, worn = clamp(0.6 - path * 0.85, 0, 0.5);
        if (room) worn = site ? 0.95 : 0.1;
        d[k] = 255 * (0.42 + 0.58 * ease(dist / 0.85)); d[k + 1] = 255 * worn; d[k + 2] = Math.abs(X - (EXIT[0] + 0.5) * SQ) < 0.92 && Z < 1.6 ? 255 : 0; d[k + 3] = 255;
      }
      gl.lawn(w, h, d, [0, -off, PX, PZ + off]);
    }
    /* pictures of things, taken with the same camera, for the panels */
    function photo(thing, tilt, size, y) {
      var was = [cv.width, cv.height], eye = [1.1, 1.0, 2.6]; cv.width = cv.height = 192;
      gl.shoot({ w: 192, h: 192, view: mul(lens(0.42, 1, 0.1, 20), look(eye, [0, 0, 0])), eye: eye, focus: [0, 0, 0], reach: 4, t: 0, haze: 900 }, function () { gl.draw(thing, turn(scale(move(unit(), 0, y || 0, 0), size || 1), 'y', tilt || 0)); });
      var u = cv.toDataURL('image/png'); cv.width = was[0]; cv.height = was[1]; return u;
    }
    function pictures() {
      function one(fn) { var m = new Mesh(); fn(m); return gl.load(m); }
      things.skill.forEach(function (s, n) { pics['s' + n] = photo(s, -0.15, 2.2); });
      var hat = one(function (m) { m.spin([[0.206, 0], [0.206, 0.045], [0.198, 0.1], [0.165, 0.155], [0.105, 0.19], [0, 0.202]], 30, '#ffc22e', 4, true); m.spin([[0.2, -0.004], [0.25, -0.008], [0.252, 0.008], [0.2, 0.02]], 30, '#ffc22e', 4, true); m.at(0, 0.004, 0.22, function () { m.box(0.27, 0.018, 0.13, 0.009, '#ffc22e', 4); }); [-0.055, 0, 0.055].forEach(function (x) { m.push(turn(move(m.m, x, 0, 0), 'y', Math.PI / 2)); m.hoop(x ? 0.188 : 0.2, 0.012, 20, '#e8a81c', 4, Math.PI); m.pop(); }); });
      var ham = one(function (m) { m.box(0.09, 0.95, 0.1, 0.035, '#c08a4c'); m.at(0, 0.42, 0, function () { m.box(0.42, 0.17, 0.17, 0.04, '#aeb8c9', 4); m.at(-0.25, 0, 0, function () { m.box(0.13, 0.22, 0.22, 0.04, '#dfe5ee', 4); }); }); });
      var home0 = one(function (m) { m.at(0, 0.3, 0, function () { m.box(0.8, 0.6, 0.6, 0.02, '#f3ead8'); m.slab([[-0.5, 0.28], [0.5, 0.28], [0, 0.72]], 0.72, '#c0392f'); m.at(0, -0.1, 0.31, function () { m.box(0.2, 0.38, 0.03, 0.01, '#2d6fc4', 4); }); }); });
      var calc = one(function (m) { m.box(0.6, 0.82, 0.14, 0.06, '#2f3a56', 4); m.at(0, 0.25, 0.075, function () { m.box(0.46, 0.18, 0.02, 0.01, '#b6ecc4', 3); }); for (var i = 0; i < 9; i++) m.at(-0.16 + i % 3 * 0.16, 0.05 - (i / 3 | 0) * 0.14, 0.08, function () { m.box(0.11, 0.1, 0.04, 0.02, i === 8 ? '#f08a24' : '#ffffff'); }); });
      var coin = one(function (m) { m.push(turn(m.m, 'x', Math.PI / 2)); m.at(0, -0.05, 0, function () { m.rod(0.42, 0.42, 0.1, 36, '#f7c13a', 4); }); m.pop(); m.hoop(0.35, 0.03, 36, '#ffe08a', 4); m.at(0, 0, 0.06, function () { m.box(0.09, 0.4, 0.03, 0.01, '#b8800c', 4); m.at(0, 0.15, 0, function () { m.box(0.2, 0.05, 0.03, 0.01, '#b8800c', 4); }); m.at(0, -0.15, 0, function () { m.box(0.2, 0.05, 0.03, 0.01, '#b8800c', 4); }); }); });
      var gem = one(function (m) { m.spin([[0, -0.5], [0.42, 0.08], [0.28, 0.32], [0, 0.32]], 8, '#6ad0ff', 4); });
      pics.reel = [photo(hat, 0.3, 2.1, -0.2), photo(ham, 0.5, 1, 0), photo(home0, -0.2, 0.95, -0.38), photo(calc, -0.1, 1.05), photo(coin, -0.1, 1.05), photo(gem, 0.3, 1.05, 0.08)];
    }

    /* =====================================================
       The camera: where it is, and where it wants to be
       ===================================================== */
    var FOV = 0.6, YAW = -0.3, PITCH = 0.62;
    function view(o) { return Object.assign({ x: 0, y: 0, z: 0, d: 16, yaw: YAW, pitch: PITCH, sx: 0, sy: 0 }, o); }
    function follow() { if (inside) { var q = W / H; return view({ x: LX + clamp(me.x - LX, q > 1 ? 4.5 : 2.6, q > 1 ? 10.5 : 12.4), y: 0.8, z: clamp(me.z - 0.8, 3.4, 6.4), d: (q > 1 ? 9.4 : clamp(6 / q, 9.4, 12)) / 2 / Math.tan(FOV / 2), yaw: -0.2 }); } var a = W / H, tall = a > 1 ? 10.2 : clamp(6.7 / a, 10.2, 13.4); return view({ x: clamp(me.x, 2.6, PX - 2.6), y: 0.7, z: Math.min(me.z - 0.4, PZ - (a > 1 ? 3 : 5.5)), d: tall / 2 / Math.tan(FOV / 2) }); }
    function glide(dt, k) { if (!cam || calm()) { cam = Object.assign({}, want); return; } var f = 1 - Math.exp(-dt * (k || 5)); Object.keys(want).forEach(function (n) { cam[n] = mix(cam[n], want[n], f); }); }
    function shot() {
      var c = Math.cos(cam.pitch), eye = [cam.x + Math.sin(cam.yaw) * c * cam.d, cam.y + Math.sin(cam.pitch) * cam.d, cam.z + Math.cos(cam.yaw) * c * cam.d], p = lens(FOV, W / H, 0.3, 400);
      p[8] = cam.sx; p[9] = cam.sy; return { eye: eye, view: mul(p, look(eye, [cam.x, cam.y, cam.z])) };
    }
    /* is a hedge anywhere on the screen? */
    function inSight(x, z) { var v = sight.v, w = v[3] * x + v[7] * 0.6 + v[11] * z + v[15], a = v[0] * x + v[4] * 0.6 + v[8] * z + v[12], b = v[1] * x + v[5] * 0.6 + v[9] * z + v[13], r = 2.4 / Math.tan(FOV / 2); return w > -2 && Math.abs(a) < w + r * H / W + 1 && Math.abs(b) < w + r; }
    /* the spot on the lawn under a finger */
    function under(px, py) {
      var c = Math.cos(cam.pitch), s = shot(), f = norm(sub([cam.x, cam.y, cam.z], s.eye)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f), h = Math.tan(FOV / 2), a = ((px / W * 2 - 1) + cam.sx) * h * W / H, b = ((1 - py / H * 2) + cam.sy) * h, d = [0, 1, 2].map(function (i) { return f[i] + r[i] * a + u[i] * b; });
      if (d[1] > -0.05 || !c) return null; var k = -s.eye[1] / d[1]; return [s.eye[0] + d[0] * k, s.eye[2] + d[2] * k];
    }

    /* =====================================================
       Drawing everything there is to see
       ===================================================== */
    function paint(deep) {
      var i;
      if (inside) { paintInside(deep); people0(); return; }
      gl.draw(things.world);
      beds.forEach(function (b) { if (deep ? Math.abs(b.x - sight.x) + Math.abs(b.z - sight.z) < sight.r : inSight(b.x, b.z)) gl.draw(b.thing, b.m); });
      if (!deep) { gl.draw(things.sky, move(unit(), cam.x, -4, cam.z)); gl.draw(things.city); }
      gl.draw(things.mast, move(unit(), -4.2, 0, 13.2)); gl.draw(things.jib, turn(move(unit(), -4.2, 11.6, 13.2), 'y', -0.5 + Math.sin(t * 0.16) * 0.7));
      stops.forEach(function (o, n) {
        if (!deep) gl.hide(o.hide); gl.draw(o.thing); if (!deep) gl.hide(0);
        var busy = card && card.stop === o, glad = o.glad && t - o.glad < 4; if (o.folk) figure(gl, folks[o.s.folk], o.folk[0], 0, o.folk[1], o.folk[2], pose(glad ? 'cheer' : busy ? 'talk' : '', t + n * 1.7, 0), 0.97);
        if (S && !S.done[o.s.id] && !busy) gl.draw(things.pin, turn(move(unit(), o.pin[0], o.pin[1] + Math.sin(t * 2.4 + n) * 0.09, o.pin[2]), 'y', t * 1.4));
        props(o, busy);
      });
      paintCasino(deep);
      doors.forEach(function (d) {
        var m = move(unit(), d.x, 0, d.z), e = ease(d.open);
        if (d.along) m = turn(m, 'y', Math.PI / 2);
        [-1, 1].forEach(function (s) { gl.draw(things.post, move(m, s * 1.02, 0.75, 0)); gl.draw(things.leafgate, scale(turn(move(m, s * 0.99, 0, 0), 'y', (s < 0 ? 0 : Math.PI) + s * e * 1.75), 0.72, 0.92, 1)); });
      });
      tokens.forEach(function (k) { if (S && !S.skills[k.n]) gl.draw(things.skill[k.n], turn(move(unit(), k.x, 0.78 + Math.sin(t * 2 + k.n) * 0.08, k.z), 'y', t * 1.1 + k.n)); });
      mowers.forEach(function (o) { gl.draw(things.ghosts[o.n], scale(turn(turn(move(unit(), o.x, Math.sin(t * 2.2 + o.n) * 0.07, o.z), 'y', o.face), 'x', 0.1), o.boo > t ? 1.25 : 1)); });
      if (mode === 'pick') for (i = 0; i < 3; i++) {
        var a = Math.atan2(Math.sin((i - me.ring) * Math.PI * 2 / 3), Math.cos((i - me.ring) * Math.PI * 2 / 3)), f = Math.cos(a), on = clamp((f - 0.2) / 0.8, 0, 1);
        if (!deep) gl.fade((1 - on) * 0.42);
        figure(gl, people[i], 15 + Math.sin(a) * 1.42, 0.26, 31 + f * 1.42 - 0.3, on > 0.98 ? Math.sin(t * 0.5) * 0.3 : mix(-a * 0.3, 0, on), pose(on > 0.85 ? CREW[i].prop : '', t + i, 0)); if (!deep) gl.fade(0);
      }
      people0();
      if (mode === 'end') [1, 2].forEach(function (n) { var k = (who + n) % 3; figure(gl, people[k], me.x + (n === 1 ? -1.15 : 1.15), 0, me.z + 0.35, me.face + (n === 1 ? 0.2 : -0.2), pose('cheer', t + n * 0.7, 0)); });
      if (card && card.nails) card.nails.forEach(function (d, n) { gl.draw(things.nail, move(unit(), card.stop.x - 0.45 + n * 0.45, 0.69 - d * 0.19, card.stop.z - 0.5)); });
      confetti(deep);
    }
    function people0() { if (mode === 'play' || mode === 'end') figure(gl, people[who], me.x, 0, me.z, me.face, me.act || pose(me.cheer ? 'cheer' : me.sit ? me.sit : me.speed > 0.4 ? 'walk' : '', t, me.walk)); if (inside) confetti(false); }
    function confetti(deep) {
      if (!deep || bits.length < 40) bits.forEach(function (b) { gl.draw(things.bits[b.c], turn(turn(move(unit(), b.x, b.y, b.z), 'x', b.t * b.s), 'z', b.t * b.s * 0.7)); });
    }
    /* the parts of a small stop that change as you play */
    function props(o, busy) {
      var id = o.s.id, done = S && S.done[id], k = busy ? card : null;
      if (id === 'pour') [0, 1].forEach(function (n) { gl.draw(things.mud, scale(move(unit(), o.x + [-0.52, 0.42][n], 0.01, o.pz), 1, Math.max(0.02, k && k.mud ? k.mud[n] * 0.28 : done ? 0.18 : 0.02), 1)); });
      if (id === 'level') gl.draw(things.beam, turn(move(unit(), o.x, 0.88, o.pz), 'z', k && k.lean !== undefined ? k.lean * -0.16 : done ? 0 : 0.13));
      if (id === 'count') (k && k.crates || [[3, 2, 2, 1], [2, 2, 1, 0]]).forEach(function (r, z) { r.forEach(function (h, x) { for (var y = 0; y < h; y++) gl.draw(things.crate, move(unit(), o.x - 0.57 + x * 0.38, 0.28 + y * 0.305, o.pz - 0.17 + z * 0.33)); }); });
    }
    gl.hide = function (k) { var g = gl.gl, p = g.getParameter(g.CURRENT_PROGRAM), u = gl.hideAt || (gl.hideAt = g.getUniformLocation(p, 'uH')); g.uniform1f(u, k); };
    function burst(x, y, z, n, wide) { if (calm()) n = Math.min(n, 8); for (var i = 0; i < n; i++) bits.push({ x: x + (Math.random() - 0.5) * (wide || 0.3), y: y, z: z + (Math.random() - 0.5) * (wide || 0.3), vx: (Math.random() - 0.5) * 3, vy: 2 + Math.random() * 3, vz: (Math.random() - 0.5) * 3, c: i % 6, s: 3 + Math.random() * 9, t: 0 }); }

    /* =====================================================
       Choosing who to be
       ===================================================== */
    var picker = null, saved = null;
    function pick() {
      mode = 'pick'; me.ring = who; wrap.classList.add('busy'); want = view({ x: 15, y: 1.02, z: 31, d: 9, yaw: 0, pitch: 0.09, sy: 0 }); cam = null; frameFor();
      var name = make('h2'), line = para('', 'ln'), tabs = make('div', 'gm-tabs gm-glass'), go = button('Continue', function () { Sound.play('start'); start(null); }, 'go');
      tabs.setAttribute('role', 'radiogroup'); tabs.setAttribute('aria-label', 'Choose your character');
      function tell() { name.textContent = CREW[who].name; line.textContent = CREW[who].line; Array.from(tabs.children).forEach(function (b, i) { b.setAttribute('aria-checked', i === who); b.tabIndex = i === who ? 0 : -1; }); }
      CREW.forEach(function (c, i) { var b = make('button', '', c.name); b.type = 'button'; b.setAttribute('role', 'radio'); b.addEventListener('click', function () { Sound.wake(); choose(i); }); tabs.appendChild(b); });
      function choose(i) { i = (i + 3) % 3; if (i === who) return; var d = i - who; if (d > 1) d -= 3; if (d < -1) d += 3; me.turnTo = (me.turnTo === undefined ? who : me.turnTo) + d; who = i; Sound.play('move'); tell(); }
      picker = make('div', 'gm-pick', [make('div', '', para('Choose your character', 'hd')), make('div', '', [name, line, tabs, make('div', 'rw', [saved ? button('Resume last game', function () { Sound.play('start'); start(saved); }) : null, go])])]);
      picker.choose = choose; picker.tabs = tabs; picker.go = go; me.turnTo = who; wrap.appendChild(picker); tell(); go.focus({ preventScroll: true });
    }
    function frameFor() { if (mode !== 'pick') return; var a = W / H; want.d = a > 1 ? 9.4 : clamp(6 / a, 10, 13); want.y = a > 1 ? 0.92 : 0.8; want.sy = -0.3; want.x = 15; }

    /* =====================================================
       Into the maze
       ===================================================== */
    function fresh() { return { who: who, done: {}, skills: {}, awards: {}, best: {}, score: 0, asked: {}, chips: 0, time: 0, at: null, zones: {} }; }
    function save() { try { S.at = inside ? [CASINO[0], CASINO[1] + 1.7] : [me.x, me.z]; localStorage.setItem('ll.hedges', JSON.stringify(S)); } catch (e) { /* private windows keep nothing */ } }
    function count(o) { return Object.keys(o).length; }
    function percent() { return Math.round((count(S.done) * 2 + count(S.skills) + (S.awards.bba ? 1 : 0)) / 24 * 100); }
    function start(old) {
      S = old || fresh(); who = S.who; if (picker) { picker.remove(); picker = null; } if (old) people = people || [];
      mode = 'play'; zone = -1; me.cheer = false; me.act = null; me.path = null; bits = [];
      inside = false; me.sit = null; var p = S.at || [(START[0] + 0.5) * SQ, (START[1] + 0.5) * SQ]; me.x = p[0]; me.z = p[1]; me.face = 0.4; keys = {};
      doors.forEach(function (d) { d.open = passed(d) ? 1 : 0; }); hud(); wrap.classList.remove('busy');
      if (!old) { me.wait = calm() ? 0 : 1.5; toast('Follow the arrow', matchMedia('(pointer: coarse)').matches ? 'Drag anywhere to walk, or tap a spot' : 'Arrow keys or WASD to walk, or click a spot', 0, 5.5); }
      wrap.focus({ preventScroll: true });
    }
    function passed(d) { return left(d.g.zone) === 0; }
    function left(z) { return STOPS.filter(function (s) { return s.zone === z && !S.done[s.id]; }).length; }

    /* ---- what is on top of the picture ---- */
    var hudEl, now0, where, arrow, segs, muteB, toastEl, zoneEl;
    function hud() {
      if (!hudEl) {
        arrow = icon('arrow', 28); now0 = make('p', 'dim'); where = make('b'); segs = make('div', 'gm-seg', [0, 1, 2].map(function () { return make('i'); }));
        muteB = iconButton(Sound.off ? 'off' : 'on', '', mute, 'gm-glass'); muteName();
        hudEl = make('div', 'gm-hud', [make('div', 'gm-now gm-glass', [arrow, now0, where, segs]), make('div', '', [muteB, iconButton('pause', 'Pause', rest, 'gm-glass')])]); wrap.appendChild(hudEl);
      }
      var g = target(); now0.textContent = inside ? S.chips + ' chips' : zone < 0 ? 'Zone 1 of 5' : 'Zone ' + (zone + 1) + ' of 5'; where.textContent = inside ? 'The casino' : g.name; hudEl.firstChild.style.gridTemplateColumns = inside ? 'auto' : '';
      segs.style.display = !inside && g.zone !== undefined ? '' : 'none'; arrow.style.display = inside ? 'none' : ''; if (g.zone !== undefined) Array.from(segs.children).forEach(function (s, i) { s.className = i < 3 - left(g.zone) ? 'on' : ''; });
    }
    function muteName() { muteB.setAttribute('aria-label', Sound.off ? 'Turn sound on' : 'Mute sound'); muteB.textContent = ''; muteB.appendChild(icon(Sound.off ? 'off' : 'on')); }
    function mute() { Sound.mute(!Sound.off); Sound.wake(); muteName(); Sound.play('move'); }
    /* what to do next, and which way it is */
    function target() {
      var z = [0, 1, 2].find(function (n) { return left(n); }), best = null, far = 1e9; if (z === undefined) return { name: 'Find the way out', x: (EXIT[0] + 0.5) * SQ, z: -1 };
      var here = P.zone[cell(me.x, me.z)[1] * CW + cell(me.x, me.z)[0]]; stops.forEach(function (o) { if (o.s.zone !== z || S.done[o.s.id]) return; var r = here === z ? route(P, passable, cell(me.x, me.z), cell(o.x, o.z)) : null, d = r ? r.length : 99 - o.n; if (d < far) { far = d; best = o; } }); return { name: best.s.name, zone: z, x: best.x, z: best.z };
    }
    function toast(head, sub0, pic, secs) { if (toastEl) toastEl.remove(); var im = pic && make('img'); if (im) { im.src = pic; im.alt = ''; } toastEl = make('div', 'gm-toast gm-glass', [im, make('div', '', [make('b', '', head), sub0 ? para(sub0) : null])]); if (secs) toastEl.style.animationDuration = secs + 's'; wrap.appendChild(toastEl); live.textContent = head + '. ' + (sub0 || ''); }
    function award(id) { if (S.awards[id]) return; S.awards[id] = 1; Sound.play('flag'); toast('Achievement', AWARDS[id]); save(); }
    function enter(z) { var first = !S.zones[z]; zone = z; Sound.root = z; S.zones[z] = 1; hud(); if (!first) return; if (zoneEl) zoneEl.remove(); zoneEl = make('div', 'gm-zone', [para('Zone ' + (z + 1)), make('h2', '', ZONES[z].name)]); wrap.appendChild(zoneEl); live.textContent = 'Zone ' + (z + 1) + ', ' + ZONES[z].name; Sound.play('open'); }

    /* ---- panels ---- */
    function open(o) {
      shut(true); var c = make('div', 'gm-card gm-glass' + (o.mid ? ' mid' : '')); c.setAttribute('role', 'dialog'); c.setAttribute('aria-modal', 'true'); c.setAttribute('aria-label', o.name);
      card = Object.assign({ el: c }, o); wrap.appendChild(c); wrap.classList.add('busy'); keys = {}; me.path = null; drop(); fill(o.kids || []); return card;
    }
    function fill(kids) { var c = card.el; c.textContent = ''; if (!card.fixed) c.appendChild(iconButton('x', card.leaveText || 'Close', function () { Sound.play('move'); shut(); }, 'gm-x')); kids.forEach(function (k) { if (k) c.appendChild(k); }); c.scrollTop = 0; var f = $('.go', c) || $('button:not(.gm-x):not(:disabled)', c) || $('button', c); if (f) f.focus({ preventScroll: true }); }
    function shut(quiet) { if (!card) return; var c = card; card = null; c.el.remove(); if (c.closed) c.closed(); if (quiet) return; me.act = null; wrap.classList.remove('busy'); hud(); wrap.focus({ preventScroll: true }); }
    function rest() {
      if (card || mode !== 'play') return;
      var list = make('div', 'gm-list'); Object.keys(AWARDS).forEach(function (k) { var on = S.awards[k]; list.appendChild(para((on ? '★ ' : '☆ ') + (on || !/bba|slot|cards/.test(k) ? AWARDS[k] : 'Hidden'), on ? '' : 'dim')); });
      open({ name: 'Paused', mid: true, kids: [make('h2', '', 'Paused'), para(percent() + '% done. ' + count(S.done) + ' of 9 jobs, ' + count(S.skills) + ' of 5 skills, ' + count(S.awards) + ' of ' + count(AWARDS) + ' achievements.'), list, button('Resume', function () { Sound.play('ok'); shut(); }, 'go'), make('div', 'gm-row', [button('Start over', function () { again(); }), button('Leave', function () { save(); leave(); })])] });
    }
    function again() { if (card) shut(true); if (endEl) { endEl.remove(); endEl = null; } dark(function () { try { localStorage.removeItem('ll.hedges'); } catch (e) { /* nothing kept */ } saved = null; S = null; me.cheer = false; if (hudEl) { hudEl.remove(); hudEl = null; } if (toastEl) toastEl.remove(); if (zoneEl) zoneEl.remove(); pick(); }); }
    function dark(fn) { if (calm()) { fn(); return; } veil.style.opacity = 1; setTimeout(function () { if (gone) return; fn(); setTimeout(function () { veil.style.opacity = 0; }, 60); }, 560); }

    /* ---- a stop: the zone's question first, then the job, then the true story ---- */
    function work(o) {
      var s = o.s, tall = W / H < 0.9, n = 4 - left(s.zone), head = [para(ZONES[s.zone].name + ' · Game ' + n + ' of 3', 'eb'), make('h2', '', s.name)], q = ASKS[s.zone];
      Sound.play('open'); me.path = null; me.x = o.at[0]; me.z = o.at[1]; me.face = o.at[2]; me.speed = 0; me.act = pose('', 0, 0);
      open({ name: s.name, stop: o, closed: function () { me.x = o.back[0]; me.z = o.back[1]; me.face = Math.PI; save(); } });
      want = view({ x: o.x + o.eye[0], y: o.eye[1], z: o.z + o.eye[2], d: o.eye[3] * (tall ? clamp(0.62 / (W / H), 1, 1.5) * 1.18 : 1.12), pitch: o.eye[4] || 0.42, yaw: -0.3, sx: tall ? 0 : clamp(372 / W, 0, 0.42), sy: tall ? -0.46 : 0 });
      if (s.id === 'nail') card.nails = [0, 0, 0]; if (s.id === 'pour') card.mud = [0, 0]; if (s.id === 'level') card.lean = 0.8;
      if (S.asked[s.zone] !== undefined) { JOBS[s.id](o, head); return; }
      var list = make('div', 'gm-list'); shuffle(q[2].slice()).forEach(function (a) { list.appendChild(button(a[0], function () { S.asked[s.zone] = a[1]; Sound.play(a[1] === 2 ? 'ok' : a[1] ? 'move' : 'bad'); fill([head[0], make('h2', '', 'First, a question'), para('“' + q[1] + '”', 'dim'), para(a[2], 'qt ' + (a[1] === 2 ? 'good' : a[1] ? '' : 'bad')), button('Get to work', function () { Sound.play('ok'); JOBS[s.id](o, head); }, 'go')]); })); });
      fill([head[0], make('h2', '', 'First, a question'), para(q[0] + ':', 'dim'), para('“' + q[1] + '”', 'qt'), list]); $('.gm-list button', card.el).focus({ preventScroll: true });
    }
    /* flawless: no wrong tries */
    function finished(o, flawless, extra) {
      var s = o.s, more; o.glad = t; S.done[s.id] = 1; if (flawless) S.best[s.id] = 1; more = left(s.zone); Sound.play('win'); burst(o.x, 1.8, o.pin[2] + 0.4, 46, 2.4); card.nails = card.nails && [1, 1, 1]; me.act = null; me.cheer = true; card.tick = card.hold = card.steer = card.press = null;
      card.closed = function () {
        me.cheer = false; me.x = o.back[0]; me.z = o.back[1]; me.face = 0; save(); if (more) return;
        toast('The gate is open', ZONES[s.zone + 1 === 3 ? 4 : s.zone + 1].name + ' is next'); var later = [];
        if (STOPS.every(function (q) { return q.zone !== s.zone || S.best[q.id]; })) later.push('z' + s.zone); if ([0, 1, 2].every(function (z) { return S.asked[z] === 2; })) later.push('judge');
        later.forEach(function (a, i) { setTimeout(function () { if (!gone && S) award(a); }, 3500 * (i + 1)); });
      };
      fill([para(extra, 'eb'), make('h2', '', more ? s.name + ': done' : ZONES[s.zone].name + ': complete'), para(s.fact, 'qt'), para(more ? more + (more === 1 ? ' game' : ' games') + ' left before the gate opens.' : 'All three done. The gate is open.', 'dim'), button('Keep going', function () { Sound.play('ok'); shut(); }, 'go')]); live.textContent = s.name + ', done. ' + s.fact; hud();
    }
    /* hold a button down, by finger, mouse or key */
    function holder(label, set, cls) { var b = button(label, function () {}, cls); b.addEventListener('pointerdown', function (e) { set(true); try { b.setPointerCapture(e.pointerId); } catch (x) { /* already gone */ } }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { b.addEventListener(n, function () { set(false); }); }); return b; }
    var JOBS = {
      /* stop the marker in the green, three times */
      nail: function (o, head) {
        var bar = make('div', 'gm-bar', make('i')), tip = para('Swing when the marker is in the green.', 'dim'), n = 0, u = 0, k = -1, swings = 0, aim = 0, hit = button('Swing', function () { strike(); }, 'go');
        fill(head.concat([para('Three nails to go', 'qt'), bar, tip, hit])); me.act = swing(0); want.d *= 0.82; want.y -= 0.1;
        function at() { return Math.sin(u * (2.3 + n * 0.5)) * 0.5 + 0.5; }
        function strike() { if (k >= 0 || n > 2) return; k = 0; swings++; aim = Math.abs(at() - 0.5); }
        card.press = strike;
        card.tick = function (dt) {
          if (k < 0) u += dt; bar.firstChild.style.left = at() * 100 + '%';
          if (k >= 0) { var was = k; k += dt; me.act = swing(k < 0.14 ? Math.pow(k / 0.14, 2) : clamp(1 - (k - 0.24) / 0.26, 0, 1));
            if (was < 0.14 && k >= 0.14) { var good = aim < 0.09, ok = aim < 0.21; if (ok) { card.nails[n] = Math.min(1, card.nails[n] + (good ? 1 : 0.55)); Sound.play('hit'); burst(o.x - 0.45 + n * 0.45, 0.95, o.z - 0.45, 7, 0.05); } else Sound.play('bad'); tip.textContent = good ? 'Dead center.' : ok ? (card.nails[n] >= 1 ? 'That one is in.' : 'Good. Once more.') : 'Off the mark. Try again.'; tip.className = good ? 'good' : ok ? '' : 'bad'; }
            if (k > 0.52) { k = -1; if (card.nails[n] >= 1) { n++; if (n > 2) finished(o, swings === 3, 'Three nails in ' + swings + ' swings'); } } }
        };
      },
      /* who gets the call? */
      punch: function (o, head) {
        var calls = shuffle([['The kitchen faucet drips', 'Plumber'], ['The porch light flickers', 'Electrician'], ['Shingles are in the yard', 'Roofer'], ['The hallway wall is scuffed', 'Painter']]), n = 0, miss = 0;
        (function next() {
          var tip = para('Call ' + (n + 1) + ' of 4. Who do you send?', 'dim'), list = make('div', 'gm-list two');
          ['Plumber', 'Electrician', 'Roofer', 'Painter'].forEach(function (w) { list.appendChild(button(w, function (e, b) { if (b.used) return; if (w !== calls[n][1]) { miss++; b.used = 1; b.classList.add('no'); Sound.play('bad'); tip.textContent = 'Not their trade. Try another.'; tip.className = 'bad'; return; } Array.from(list.children).forEach(function (x) { x.used = 1; }); b.classList.add('ok'); Sound.play('ok'); setTimeout(function () { if (!card || card.stop !== o) return; n++; if (n < 4) next(); else finished(o, !miss, miss ? 'Four calls closed, ' + miss + (miss === 1 ? ' wrong number.' : ' wrong numbers.') : 'Four calls closed, right trade every time.'); }, 420); })); });
          fill(head.concat([para(calls[n][0], 'qt'), tip, list])); $('.gm-list button', card.el).focus({ preventScroll: true });
        })();
      },
      /* put the build in order */
      plan: function (o, head) {
        var steps = [['Pull the permit', 'Nothing starts without it.'], ['Pour the foundation', 'Everything sits on this.'], ['Frame the walls', 'Now it looks like a house.'], ['Run wires and pipes', 'Before the walls close up.'], ['Hang drywall', 'Only after inspection.']], n = 0, miss = 0, tip = para('Tap the work in the order it gets built.', 'dim'), list = make('div', 'gm-list');
        shuffle([0, 1, 2, 3, 4]).forEach(function (i) { var b = button(steps[i][0], function () { if (i < n) return; if (i !== n) { miss++; Sound.play('bad'); b.classList.add('no'); setTimeout(function () { b.classList.remove('no'); }, 380); tip.textContent = 'Not yet. Something has to come first.'; tip.className = 'bad'; return; } n++; b.classList.add('ok'); b.textContent = n + '. ' + steps[i][0]; Sound.play('ok'); tip.textContent = steps[i][1]; tip.className = 'good'; if (n === 5) setTimeout(function () { if (card && card.stop === o) finished(o, !miss, miss ? 'Built, with ' + miss + (miss === 1 ? ' change order.' : ' change orders.') : 'Every trade in order. Nobody waited on anybody.'); }, 600); }); b.dataset.i = i; list.appendChild(b); });
        fill(head.concat([tip, list])); $('.gm-list button', card.el).focus({ preventScroll: true });
      },
      /* the W-2 on the left, the return on the right */
      tax: function (o, head) {
        var pages = [[['Wages', '48,350'], ['Federal withheld', '4,210'], ['Social Security wages', '48,350'], ['State wages', '48,350']], [['Wages', '36,940'], ['Federal withheld', '2,875'], ['Medicare wages', '37,460'], ['Dependent care', '1,520']]], n = 0, miss = 0;
        function twist(v) { var d = v.split(''), k = []; d.forEach(function (c, i) { if (i > 1 && c !== ',' && d[i - 1] !== ',' && d[i - 1] !== c) k.push(i); }); var i = k[Math.floor(Math.random() * k.length)], s = d[i]; d[i] = d[i - 1]; d[i - 1] = s; return d.join(''); }
        (function next() {
          var bad = Math.floor(Math.random() * 4), tip = para('Return ' + (n + 1) + ' of 2. Tap the line that doesn’t match.', 'dim'), sheet = make('div', 'gm-sheet', [make('b', '', 'Line'), make('b', '', 'W-2'), make('b', '', 'Return')]);
          pages[n].forEach(function (r, i) { var v = i === bad ? twist(r[1]) : r[1], b = make('button', 'r', [make('span', '', r[0]), make('span', '', r[1]), make('span', '', v)]); b.type = 'button'; b.setAttribute('aria-label', r[0] + ': W-2 ' + r[1] + ', return ' + v); b.addEventListener('click', function () { if (sheet.done) return; if (i !== bad) { miss++; b.classList.add('no'); Sound.play('bad'); tip.textContent = 'Those agree. Look again.'; tip.className = 'bad'; return; } sheet.done = 1; b.classList.add('ok'); Sound.play('ok'); tip.textContent = 'Two digits swapped. Good catch.'; tip.className = 'good'; setTimeout(function () { if (!card || card.stop !== o) return; n++; if (n < 2) next(); else finished(o, !miss, miss ? 'Both errors found.' : 'Both errors, found on sight.'); }, 750); }); sheet.appendChild(b); });
          fill(head.concat([tip, sheet])); $('.gm-sheet button', card.el).focus({ preventScroll: true });
        })();
      },
      /* fill two forms to the line without spilling */
      pour: function (o, head) {
        var tank = make('div', 'gm-tank', [make('i'), make('b')]), tip = para('Hold to pour. Let go at the line.', 'dim'), n = 0, u = 0, on = false, wait = 0, miss = 0, line = [0.62, 0.74], b = holder('Hold to pour', function (v) { hold(v); }, 'go');
        function mark() { tank.lastChild.style.bottom = line[n] * 100 - 5 + '%'; tank.lastChild.style.height = '10%'; }
        function hold(v) { if (wait > 0 || n > 1) return; if (v) { if (!on) Sound.play('open'); on = true; return; } if (!on) return; on = false; var d = u - line[n]; if (Math.abs(d) < 0.065) { Sound.play('ok'); tip.textContent = Math.abs(d) < 0.025 ? 'Right on the line.' : 'Close enough to screed.'; tip.className = 'good'; wait = 0.7; } else if (d > 0) spill(); else { tip.textContent = 'A little more.'; tip.className = 'dim'; } }
        function spill() { on = false; miss++; Sound.play('bad'); tip.textContent = 'Too much. Scrape it out and go again.'; tip.className = 'bad'; wait = -0.7; burst(o.x + [-0.52, 0.42][n], 0.35, o.pz, 12, 0.4); }
        fill(head.concat([tip, tank, b])); mark(); me.act = pose('talk', 1, 0); card.hold = hold;
        card.tick = function (dt) {
          if (on) { u += dt * (0.34 + n * 0.12); if (u >= 1) spill(); }
          if (wait > 0) { wait -= dt; if (wait <= 0) { n++; if (n > 1) { finished(o, !miss, miss ? 'Two footings, ' + miss + (miss === 1 ? ' spill' : ' spills') : 'Two footings, no spills'); return; } u = 0; mark(); tip.textContent = 'One more. This one fills faster.'; tip.className = 'dim'; } }
          if (wait < 0) { wait += dt; u = Math.max(0, u - dt * 1.6); if (wait >= 0) { wait = 0; u = 0; } }
          card.mud[n] = u; tank.firstChild.style.transform = 'scaleY(' + u + ')';
        };
      },
      /* keep the bubble between the lines */
      level: function (o, head) {
        var tube = make('div', 'gm-tube', make('i')), bar = make('div', 'gm-prog', make('i')), tip = para('Hold the bubble between the lines.', 'dim'), x = 0.8, v = 0, got = 0, u = Math.random() * 6, push = 0, far = 0;
        function side(d) { return holder(d < 0 ? 'Tip left' : 'Tip right', function (on) { push = on ? d : push === d ? 0 : push; }); }
        fill(head.concat([tip, tube, bar, make('div', 'gm-row', [side(-1), side(1)])])); card.steer = function (dir, on) { var d = dir === 'left' ? -1 : dir === 'right' ? 1 : 0; if (!d) return; push = on ? d : push === d ? 0 : push; };
        card.tick = function (dt) {
          u += dt; v += (push * 3.4 + Math.sin(u * 1.7) * 0.8 + Math.sin(u * 2.9 + 1) * 0.6) * dt; v *= Math.exp(-dt * 2.4); x = clamp(x + v * dt, -1, 1); if (Math.abs(x) === 1) v = 0;
          var ok = Math.abs(x) < 0.24; if (ok) got += dt; else if (got > 0.4) far += dt; card.lean = x; tube.firstChild.style.left = 50 + x * 42 + '%'; bar.firstChild.style.transform = 'scaleX(' + clamp(got / 3, 0, 1) + ')'; tip.textContent = ok ? 'Hold it there.' : x < 0 ? 'Too far left.' : 'Too far right.'; tip.className = ok ? 'good' : 'dim';
          if (got >= 3) finished(o, far < 0.6, far < 0.6 ? 'Dead level' : 'Level, after some wobble');
        };
      },
      /* pick the lines that add up to the budget */
      bid: function (o, head) {
        var items = shuffle([['Framing', 18400], ['Roofing', 9600], ['Windows', 7200], ['Paint', 4800], ['Flooring', 6400], ['Cabinets', 11500]]), goal = items[0][1] + items[2][1] + items[4][1], on = {}, tries = 0, line = para('', 'qt'), tip = para('Pick the lines that add up to the budget exactly.', 'dim'), list = make('div', 'gm-list two'), money = function (n) { return '$' + n.toLocaleString('en-US'); };
        function sum() { return items.reduce(function (n, q, i) { return n + (on[i] ? q[1] : 0); }, 0); }
        function show() { var n = sum(); line.textContent = 'Budget ' + money(goal) + ' · You have ' + money(n); if (n === goal) { list.done = 1; Sound.play('ok'); tip.textContent = 'To the dollar.'; tip.className = 'good'; setTimeout(function () { if (card && card.stop === o) finished(o, tries < 2, 'On budget at ' + money(goal)); }, 800); } else if (n > goal) { tries++; Sound.play('bad'); tip.textContent = money(n - goal) + ' over. Take something out.'; tip.className = 'bad'; } else { tip.textContent = n ? money(goal - n) + ' to go.' : 'Pick the lines that add up to the budget exactly.'; tip.className = 'dim'; } }
        items.map(function (q, i) { return i; }).sort(function (a, b) { return items[a][0] < items[b][0] ? -1 : 1; }).forEach(function (i) { var b = button([items[i][0], make('br'), money(items[i][1])], function () { if (list.done) return; on[i] = !on[i]; b.setAttribute('aria-pressed', on[i]); Sound.play('move'); show(); }); b.setAttribute('aria-pressed', 'false'); b.cost = items[i][1]; b.want = i === 0 || i === 2 || i === 4; list.appendChild(b); });
        fill(head.concat([line, list, tip])); show(); $('.gm-list button', card.el).focus({ preventScroll: true });
      },
      /* which receipt backs up the entry in the ledger? */
      tie: function (o, head) {
        var pages = [['Lumber', 'March 3', 1284.5], ['Permit fee', 'April 18', 465.2]], n = 0, miss = 0, cash = function (v) { return '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2 }); };
        (function next() {
          var g = pages[n], tip = para('Entry ' + (n + 1) + ' of 2. Which receipt supports it?', 'dim'), list = make('div', 'gm-list'), wrongDay = g[1].replace(/\d+/, function (d) { return +d + 10; });
          shuffle([[g[0], g[1], g[2], 1], [g[0], wrongDay, g[2], 0, 'Right amount, wrong date.'], [g[0], g[1], n ? 456.2 : 1248.5, 0, 'Two digits are swapped.']]).forEach(function (q) { var b = button([make('span', '', q[0]), make('span', '', cash(q[2])), make('span', 'dim', q[1])], function () { if (list.done) return; if (!q[3]) { miss++; b.classList.add('no'); Sound.play('bad'); tip.textContent = q[4]; tip.className = 'bad'; return; } list.done = 1; b.classList.add('ok'); Sound.play('ok'); tip.textContent = 'That ties out.'; tip.className = 'good'; setTimeout(function () { if (!card || card.stop !== o) return; n++; if (n < 2) next(); else finished(o, !miss, miss ? 'Both entries supported' : 'Both entries, first try'); }, 700); }, 'gm-slip'); b.right = q[3]; list.appendChild(b); });
          fill(head.concat([para('Ledger: ' + g[0] + ', ' + g[1] + ', ' + cash(g[2]), 'qt'), tip, list])); $('.gm-list button', card.el).focus({ preventScroll: true });
        })();
      },
      /* the books say one number. Count the pallet */
      count: function (o, head) {
        var n = 0, miss = 0;
        (function next() {
          var back = [0, 1, 2, 3].map(function () { return 1 + Math.floor(Math.random() * 3); }), front = back.map(function (h) { return Math.floor(Math.random() * (h + 1)); }), all = back.concat(front).reduce(function (a, b) { return a + b; }), books = all + (Math.random() < 0.5 ? 2 : -1), tip = para('Count ' + (n + 1) + ' of 2. How many are really there?', 'dim'), list = make('div', 'gm-list two');
          card.crates = [back, front]; [all, books, all + 1, all - 2].filter(function (v, i, a) { return a.indexOf(v) === i; }).sort(function (a, b) { return a - b; }).forEach(function (v) { var b = button(String(v), function () { if (list.done) return; if (v !== all) { miss++; b.classList.add('no'); Sound.play('bad'); tip.textContent = v === books ? 'That is what the books say. Count again.' : 'Not quite. Every stack goes to the floor.'; tip.className = 'bad'; return; } list.done = 1; b.classList.add('ok'); Sound.play('ok'); tip.textContent = 'The books were off by ' + Math.abs(all - books) + '. Good count.'; tip.className = 'good'; setTimeout(function () { if (!card || card.stop !== o) return; n++; if (n < 2) next(); else finished(o, !miss, miss ? 'Counted twice, both right' : 'Both counts, first try'); }, 900); }); b.right = v === all; list.appendChild(b); });
          fill(head.concat([para('The books say ' + books + ' boxes.', 'qt'), tip, list])); $('.gm-list button', card.el).focus({ preventScroll: true });
        })();
      }
    };

    /* =====================================================
       The casino. Chips are pretend: free to get, worth nothing
       ===================================================== */
    var LX = 60, inside = false, wheel = { a: 0, n: 0, t: 9, from: 0 }, twinkle = [];
    var TABLES = [
      { id: 'cage', name: 'Cashier', cta: 'Get your chips', x: 6.7, z: 1.95, r: 1.1, at: [5.95, 1.72, 2.8], eye: [6.7, 1.15, 0.8, 4.6, 0.26], go: cashier },
      { id: 'slots', name: 'Slots', cta: 'Play the slots', x: 2.75, z: 1.75, r: 1.7, at: [2.75, 1.45, Math.PI], eye: [2.75, 1.25, 0.6, 5.2, 0.3], go: slots },
      { id: 'cards', name: 'Blackjack', cta: 'Sit down for blackjack', x: 9.6, z: 4.1, r: 1.5, at: [9.6, 4.0, Math.PI, 'sit'], eye: [9.6, 0.95, 2.9, 5.4, 0.62], go: blackjack },
      { id: 'wheel', name: 'Roulette', cta: 'Play roulette', x: 4, z: 6.7, r: 1.6, at: [4.3, 6.45, Math.PI], eye: [3.4, 0.9, 5.4, 4.6, 0.86], go: roulette },
      { id: 'poker', name: 'Poker', cta: 'Sit down for poker', x: 11.6, z: 7.5, r: 1.5, at: [11.6, 7.45, Math.PI, 'sit'], eye: [11.6, 0.95, 6.1, 5.4, 0.62], go: poker }
    ];
    /* who is at the tables: which person, where, which way they face, what they are doing */
    var CROWD = [[3, 6.7, 0.3, 0, 'deal'], [4, 9.6, 1.75, 0, 'deal'], [5, 8.4, 3.42, 2.2, 'sit'], [6, 10.8, 3.42, -2.2, 'sit'], [4, 3.7, 4.35, 0, 'deal'], [7, 5.2, 4.4, 0.1, 'talk'], [1, 2.05, 6.45, 2.6, ''], [5, 11.6, 4.85, 0, 'sit'], [6, 9.8, 6.1, 1.57, 'sit'], [7, 13.4, 6.1, -1.57, 'sit'], [2, 1.35, 1.75, 3.0, 'talk'], [3, 4.15, 1.75, -3.0, '']];
    var indoors = [[-1, -1, 15.5, 0.05], [-1, -1, 0.05, 11], [14.95, -1, 16, 11], [-1, 9.35, 16, 11], [0.7, 0, 4.8, 1.05], [5.6, 0, 7.8, 1.15], [8.25, 1.3, 10.95, 3.55], [7.9, 3.0, 8.75, 3.8], [10.45, 3.0, 11.3, 3.8], [2.3, 4.65, 5.7, 6.1], [3.2, 3.9, 5.7, 4.7], [1.7, 6.1, 2.4, 6.8], [9.9, 5.1, 13.3, 7.05], [9.3, 5.6, 10, 6.6], [13.2, 5.6, 13.9, 6.6], [11.1, 4.4, 12.1, 5.2]].map(function (b) { return [b[0] + LX, b[1], b[2] + LX, b[3]]; });
    function raiseCasino() {
      var m = new Mesh(); B.casino(m); things.casino = gl.load(m);
      ['#fff3c4', '#ffb84a'].forEach(function (c, i) { m = new Mesh(); m.ball(0.036, 0.036, 0.036, c, i ? 4 : 3, 7); things['bulb' + i] = gl.load(m); });
      m = new Mesh(); [0, 1].forEach(function (r) { m.push(turn(m.m, 'z', r * Math.PI / 2)); m.slab([[-0.5, 0], [0, -0.05], [0.5, 0], [0, 0.05]], 0.01, '#ffffff', 3); m.pop(); }); things.star = gl.load(m);
      m = new Mesh(); B.lounge(m); things.lounge = gl.load(m);
      m = new Mesh(); B.wheel(m); things.wheel = gl.load(m);
      m = new Mesh(); m.ball(0.024, 0.024, 0.024, '#ffffff', 4, 10); things.marble = gl.load(m);
      things.lights = B.bulbs(); for (var i = 0; i < 9; i++) twinkle.push({ k: i * 0.37, x: 0, y: 0 });
    }
    function sparkle(x, y, z, w, h) { twinkle.forEach(function (s, i) { var k = (t * 0.9 + s.k) % 1.6, n = Math.floor((t * 0.9 + s.k) / 1.6), g = Math.sin(clamp(k, 0, 1) * Math.PI) * 0.3; if (g > 0.02 && !calm()) { var r = Math.sin((n * 13 + i) * 78.2) * 43758.5, q = Math.sin((n * 7 + i) * 31.7) * 24634.6; gl.draw(things.star, scale(turn(move(unit(), x + (r - Math.floor(r) - 0.5) * w, y + (q - Math.floor(q) - 0.5) * h, z), 'z', t * 0.5), g)); } }); }
    function paintCasino(deep) {
      if (!deep && !inSight(CASINO[0], CASINO[1])) return;
      var o = things.front; if (!deep) gl.hide(o.hide); gl.draw(things.casino, move(unit(), CASINO[0], 0, CASINO[1]));
      if (!deep) { things.lights.forEach(function (p, i) { gl.draw(things['bulb' + (Math.floor(t * 3 + i * 0.5) % 2)], move(unit(), CASINO[0] + p[0], p[1], CASINO[1] + 0.5)); }); sparkle(CASINO[0], 2.42, CASINO[1] + 0.62, 2.8, 0.9); gl.hide(0); }
    }
    function paintInside(deep) {
      gl.draw(things.lounge, move(unit(), LX, 0, 0));
      gl.draw(things.wheel, turn(move(unit(), LX + 2.95, 0.86, 5.4), 'y', wheel.a));
      var k = clamp(1 - wheel.t / 4.2, 0, 1), b = wheel.a + WHEEL.indexOf(wheel.n) / 37 * Math.PI * 2 - k * k * 26, r = mix(0.385, 0.485, ease(k * 2.4)), hop = k > 0 && k < 0.25 ? Math.abs(Math.sin(k * 60)) * 0.03 : 0;
      gl.draw(things.marble, move(unit(), LX + 2.95 + Math.sin(b) * r, 0.955 + k * 0.03 + hop, 5.4 + Math.cos(b) * r));
      CROWD.forEach(function (p, i) { figure(gl, folks[p[0]], LX + p[1], 0, p[2], p[3], pose(things.cheer > t && p[0] !== 4 && p[0] !== 3 && i % 2 ? 'cheer' : p[4], t + i * 1.3, 0), 0.97); });
      if (S && S.chips < 5 && !card) gl.draw(things.pin, turn(move(unit(), LX + 6.7, 2.95 + Math.sin(t * 2.4) * 0.08, 0.95), 'y', t * 1.4));
      if (!deep) sparkle(LX + 10.5, 2.36, 0.3, 4.4, 1);
    }
    function goIn() { dark(function () { inside = true; if (zoneEl) zoneEl.remove(); me.path = null; me.x = LX + 7.5; me.z = 8.2; me.face = Math.PI; Sound.root = 4; cam = null; if (say0) { say0.remove(); say0 = null; } hud(); toast('The casino', S.chips < 5 ? 'Start at the cashier, straight ahead' : 'Pick a table', pics.reel[4]); live.textContent = 'The casino. Slots, blackjack, roulette and poker.'; }); }
    function goOut() { dark(function () { inside = false; me.path = null; me.x = CASINO[0]; me.z = CASINO[1] + 1.7; me.face = 0; Sound.root = Math.max(zone, 0); cam = null; if (say0) { say0.remove(); say0 = null; } hud(); save(); }); }

    /* ---- sitting down, and getting up again ---- */
    function pip(r) { return ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'][r]; }
    function cardEl(c, back) { var red = c.s === 1 || c.s === 2, e = make('span', 'gm-cd' + (back ? ' bk' : red ? ' rd' : '')); if (!back) { e.appendChild(make('b', '', pip(c.r))); e.appendChild(make('i', '', ['♠', '♥', '♦', '♣'][c.s] + '\uFE0E')); } return e; }
    function saidCard(c) { return ['', 'ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'jack', 'queen', 'king'][c.r] + ' of ' + ['spades', 'hearts', 'diamonds', 'clubs'][c.s]; }
    function chance(n) { var r = new Uint32Array(1); if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(r); else r[0] = Math.random() * 4294967296; return Math.floor(r[0] / 4294967296 * n); }
    function deck() { var d = [], i, j, k; for (i = 0; i < 52; i++) d.push({ r: i % 13 + 1, s: i / 13 | 0 }); for (i = 51; i > 0; i--) { j = chance(i + 1); k = d[i]; d[i] = d[j]; d[j] = k; } return d; }
    function hand(list, hide, name) { var h = make('div', 'gm-hand', list.map(function (c, i) { return cardEl(c, i === hide); })); h.setAttribute('role', 'img'); h.setAttribute('aria-label', name + ': ' + list.map(function (c, i) { return i === hide ? 'one face down' : saidCard(c); }).join(', ')); return h; }
    function sit(o, kids) {
      var tall = W / H < 0.9, e = o.eye; me.x = LX + o.at[0]; me.z = o.at[1]; me.face = o.at[2]; me.path = null; me.speed = 0; me.sit = o.at[3]; Sound.play('open');
      open({ name: o.name, leaveText: o.id === 'cage' ? 'Close' : 'Leave the table', closed: function () { me.sit = null; me.x = LX + o.x; me.z = o.z + (o.at[3] ? 0.6 : 0.25); if (S) save(); } });
      want = view({ x: LX + e[0], y: e[1], z: e[2], d: e[3] * (tall ? clamp(0.62 / (W / H), 1, 1.5) * 1.1 : 1), pitch: e[4], yaw: -0.24, sx: tall ? 0 : clamp(372 / W, 0, 0.42), sy: tall ? -0.46 : 0 });
      if (kids) fill(kids);
    }
    function bank(el) { el.textContent = S.chips + ' chips'; }
    /* true if there is enough to play; if not, back to the cashier */
    function afford(n, line, el) { if (S.chips >= n) { S.chips -= n; bank(el); return true; } shut(); cashier(); return false; }
    /* free chips, as many as they like. They can't be bought, sold or cashed in */
    function cashier() {
      var line = para(S.chips ? 'You have ' + S.chips + '. How many would you like?' : 'Welcome in. How many would you like?', 'qt'), list = make('div', 'gm-list');
      [100, 250, 500].forEach(function (n) { list.appendChild(button(n + ' chips', function () { S.chips += n; Sound.play('plan'); burst(me.x, 1.3, me.z - 0.7, 18, 0.6); save(); fill([make('h2', '', 'Cashier'), para(S.chips + ' chips', 'eb'), para('Here you go. Good luck out there.', 'qt'), button('Pick a table', function () { Sound.play('ok'); shut(); }, 'go')]); live.textContent = 'You have ' + S.chips + ' chips.'; })); });
      sit(TABLES[0]); fill([make('h2', '', 'Cashier'), line, list, para('Chips are free. They’re just for play and can’t be cashed in.', 'dim')]); list.firstChild.focus({ preventScroll: true });
    }
    function result(line, text, good) { line.textContent = text; line.className = 'qt ' + (good > 0 ? 'good' : good < 0 ? 'bad' : ''); live.textContent = text + ' ' + S.chips + ' chips.'; Sound.play(good > 1 ? 'big' : good > 0 ? 'win' : good < 0 ? 'bad' : 'move'); if (good > 0) { things.cheer = t + 2.2; burst(me.x, 1.9, me.z - 0.8, good > 1 ? 60 : 18, 1); } save(); }
    function row(name, note, h, small) { return make('div', 'gm-who' + (small ? ' sm' : ''), [make('div', '', [make('b', '', name), note]), h]); }

    /* ---- blackjack: dealer stands on 17, blackjack pays 3 to 2 ---- */
    function total(h) { var n = 0, a = 0; h.forEach(function (c) { n += Math.min(c.r, 10); if (c.r === 1) a++; }); return { n: a && n < 12 ? n + 10 : n, soft: a > 0 && n < 12 }; }
    function blackjack() {
      var d, you = [], him = [], bet = 10, busy = false, turn0 = false, seats, line = para('Closest to 21 wins. Dealer stands on 17.', 'dim'), chips = para('', 'eb'), table = make('div', 'gm-felt'), acts = make('div', 'gm-row');
      function score(h) { var q = total(h); return q.n > 21 ? 'Bust' : h.length === 2 && q.n === 21 ? 'Blackjack' : String(q.n); }
      function lay() {
        table.textContent = ''; if (!you.length) return; var up = turn0;
        table.appendChild(row('Dealer', make('span', '', up ? String(total([him[1]]).n) : score(him)), hand(him, up ? 0 : -1, 'Dealer')));
        table.appendChild(row('You', make('span', '', score(you)), hand(you, -1, 'You')));
        table.appendChild(make('p', 'dim', seats.map(function (s) { return s.name + ' ' + (total(s.h).n > 21 ? 'busts' : 'has ' + total(s.h).n); }).join('. ') + '.'));
      }
      function buttons(list) { acts.textContent = ''; list.forEach(function (b) { acts.appendChild(b); }); list[0].focus({ preventScroll: true }); if (card) card.el.scrollTop = 9999; }
      function deal() {
        if (busy || !afford(10, line, chips)) return; bet = 10; d = deck(); you = [d.pop(), d.pop()]; him = [d.pop(), d.pop()]; Sound.play('stop');
        seats = ['Dale', 'Rosa'].map(function (n) { var h = [d.pop(), d.pop()]; while (total(h).n < (n === 'Dale' ? 17 : 15)) h.push(d.pop()); return { name: n, h: h }; });
        turn0 = true; line.textContent = 'Your move.'; line.className = 'qt'; lay(); if (total(you).n === 21 || total(him).n === 21) { stand(); return; }
        choices();
      }
      function choices() { buttons([button('Hit', hit, 'go'), button('Stand', stand), you.length === 2 && S.chips >= bet ? button('Double', function () { afford(bet, line, chips); bet *= 2; you.push(d.pop()); Sound.play('stop'); lay(); stand(); }) : null].filter(Boolean)); }
      function hit() { you.push(d.pop()); Sound.play('stop'); lay(); var n = total(you).n; if (n >= 21) stand(); else choices(); }
      function stand() {
        turn0 = false; busy = true; buttons([button('Dealer’s turn', function () {})]); lay(); var y = total(you).n, bust = y > 21, nat = you.length === 2 && y === 21;
        (function draw() { if (!card || !card.el.contains(table)) return; if (!bust && !nat && total(him).n < 17) { setTimeout(function () { if (!card || !card.el.contains(table)) return; him.push(d.pop()); Sound.play('stop'); lay(); draw(); }, 520); return; }
          var h = total(him).n, hisNat = him.length === 2 && h === 21; busy = false;
          if (bust) result(line, 'Bust. The house takes it.', -1); else if (nat && !hisNat) { S.chips += 25; S.awards.cards = 1; result(line, 'Blackjack! You win 15.', 2); } else if (hisNat && !nat) result(line, 'Dealer has blackjack.', -1); else if (h > 21 || y > h) { S.chips += bet * 2; S.awards.cards = 1; result(line, (h > 21 ? 'Dealer busts. ' : y + ' beats ' + h + '. ') + 'You win ' + bet + '.', 1); } else if (y === h) { S.chips += bet; result(line, 'Push. Your bet comes back.', 0); } else result(line, h + ' beats ' + y + '.', -1);
          bank(chips); lay(); buttons([button('Deal again, 10 chips', deal, 'go')]); })();
      }
      sit(TABLES[2]); bank(chips); fill([make('h2', '', 'Blackjack'), chips, table, line, acts]); buttons([button('Deal, 10 chips', deal, 'go')]);
    }

    /* ---- roulette: one zero, thirty-six numbers ---- */
    function roulette() {
      var pickN = 17, bet = 'Red', busy = false, last5 = [], line = para('Pick a bet, then spin. 10 chips.', 'dim'), chips = para('', 'eb'), grid = make('div', 'gm-list two'), past = make('div', 'gm-past'), go, others = [], num;
      var BETS = [['Red', 2, function (n) { return RED[n]; }], ['Black', 2, function (n) { return n && !RED[n]; }], ['Odd', 2, function (n) { return n % 2; }], ['Even', 2, function (n) { return n && n % 2 === 0; }], ['1 to 18', 2, function (n) { return n && n < 19; }], ['19 to 36', 2, function (n) { return n > 18; }], ['Number', 36, function (n) { return n === pickN; }]];
      function mark() { Array.from(grid.children).forEach(function (b) { if (b.bet) b.setAttribute('aria-pressed', b.bet === bet); }); num.textContent = 'Number ' + pickN; }
      function choose(n) { if (busy) return; bet = n; Sound.play('move'); mark(); }
      BETS.forEach(function (b) { var e = button(b[0], function () { choose(b[0]); }); e.bet = b[0]; if (b[0] === 'Number') num = e; grid.appendChild(e); });
      grid.appendChild(make('div', 'gm-row', [[-1, 'prev', 'Lower number'], [1, 'next', 'Higher number']].map(function (q) { return iconButton(q[1], q[2], function () { if (busy) return; pickN = (pickN + q[0] + 37) % 37; bet = 'Number'; Sound.play('move'); mark(); }, 'gm-b'); })));
      function spin() {
        if (busy || !afford(10, line, chips)) return; busy = true; go.disabled = true; others = ['Walt', 'Rosa'].map(function (n) { return { name: n, bet: BETS[chance(6)] }; });
        line.textContent = others.map(function (o) { return o.name + ' has ' + o.bet[0].toLowerCase(); }).join(', ') + '. No more bets.'; line.className = 'dim'; wheel.n = chance(37); wheel.t = calm() ? 3.8 : 0; Sound.play('open');
      }
      go = button('Spin, 10 chips', spin, 'go'); sit(TABLES[3]); bank(chips); fill([make('h2', '', 'Roulette'), chips, grid, line, go, past]); mark();
      card.tick = function () {
        if (!busy) return; if (wheel.t < 3.4 && Math.random() < 0.3) Sound.play('reel'); if (wheel.t < 4.4) return;
        busy = false; go.disabled = false; var n = wheel.n, b = BETS.find(function (q) { return q[0] === bet; }), won = b[2](n), name = n + (n ? RED[n] ? ' red' : ' black' : ' green'), wins = others.filter(function (o) { return o.bet[2](n); }).map(function (o) { return o.name; });
        if (won) S.chips += 10 * b[1]; result(line, name + '. ' + (won ? 'You win ' + 10 * (b[1] - 1) + '.' : wins.length ? wins.join(' and ') + (wins.length > 1 ? ' win.' : ' wins.') : 'The house wins.'), won ? b[1] > 2 ? 2 : 1 : -1);
        bank(chips); last5.unshift(n); last5 = last5.slice(0, 6); past.textContent = ''; last5.forEach(function (q) { past.appendChild(make('span', q ? RED[q] ? 'rd' : '' : 'gr', String(q))); }); go.focus({ preventScroll: true });
      };
    }

    /* ---- five-card draw against Dale, Rosa and Walt ---- */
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
    function poker() {
      var d, you = [], held = {}, them = [], pot = 0, line = para('Five-card draw. Best hand takes the pot.', 'dim'), chips = para('', 'eb'), table = make('div', 'gm-felt'), acts = make('div', 'gm-row'), stageN = 0;
      function buttons(list) { acts.textContent = ''; list.forEach(function (b) { acts.appendChild(b); }); (list.find(function (b) { return b.classList.contains('go'); }) || list[0]).focus({ preventScroll: true }); if (card) card.el.scrollTop = 9999; }
      function lay() {
        table.textContent = ''; if (!you.length) return;
        if (stageN === 1) { var h = make('div', 'gm-hand pick', you.map(function (c, i) { var b = make('button', '', cardEl(c)); b.type = 'button'; b.setAttribute('aria-pressed', !!held[i]); b.setAttribute('aria-label', 'Hold ' + saidCard(c)); b.addEventListener('click', function () { held[i] = !held[i]; b.setAttribute('aria-pressed', held[i]); Sound.play('move'); }); return b; })); table.appendChild(row('You', make('span', '', HANDS[worth(you).k]), h)); }
        else table.appendChild(row('You', make('span', '', HANDS[worth(you).k]), hand(you, -1, 'You')));
        if (stageN === 3) them.forEach(function (p) { table.appendChild(row(p.name, make('span', '', p.out ? 'Folded' : HANDS[worth(p.h).k]), p.out ? null : hand(p.h, -1, p.name), true)); });
      }
      function deal() { if (!afford(5, line, chips)) return; d = deck(); held = {}; pot = 20; you = [0, 0, 0, 0, 0].map(function () { return d.pop(); }); them = ['Dale', 'Rosa', 'Walt'].map(function (n) { return { name: n, h: [0, 0, 0, 0, 0].map(function () { return d.pop(); }) }; }); stageN = 1; Sound.play('stop'); line.textContent = 'Tap the cards to keep, then draw.'; line.className = 'dim'; keepers(you).forEach(function (c) { if (worth(you).k) held[you.indexOf(c)] = true; }); lay(); buttons([button('Draw', draw, 'go')]); }
      function draw() { var said = []; you = you.map(function (c, i) { return held[i] ? c : d.pop(); }); them.forEach(function (p) { var k = keepers(p.h), n = 5 - k.length; while (k.length < 5) k.push(d.pop()); p.h = k; said.push(p.name + ' draws ' + (n || 'none')); }); stageN = 2; Sound.play('stop'); line.textContent = said.join(', ') + '. The pot is ' + pot + '.'; lay(); buttons([button('Bet 10', function () { bet(true); }, 'go'), button('Check', function () { bet(false); }), button('Fold', fold)]); }
      function fold() { stageN = 3; them.forEach(function (p) { p.out = false; }); done(false, 'You fold. '); }
      function bet(on) { if (on && S.chips < 10) on = false; if (on) { afford(10, line, chips); pot += 10; them.forEach(function (p) { p.out = worth(p.h).k === 0 && chance(10) < 8; if (!p.out) pot += 10; }); } stageN = 3; done(true, ''); }
      function done(mineToo, pre) {
        var live0 = them.filter(function (p) { return !p.out; }).map(function (p) { return { name: p.name, w: worth(p.h) }; }); if (mineToo) live0.push({ name: 'You', w: worth(you) });
        var top = live0.reduce(function (a, b) { return beats(b.w, a.w) > 0 ? b : a; }), ties = live0.filter(function (p) { return beats(p.w, top.w) === 0; }), me0 = ties.some(function (p) { return p.name === 'You'; }), share = Math.floor(pot / ties.length);
        lay(); if (me0) { S.chips += share; S.awards.cards = 1; result(line, live0.length === 1 ? 'Everyone folds. You take ' + share + '.' : HANDS[top.w.k] + '. You take ' + (ties.length > 1 ? 'a share, ' : 'the pot, ') + share + '.', top.w.k > 3 ? 2 : 1); } else result(line, pre + top.name + ' wins with ' + (top.w.k === 0 || top.w.k === 4 || top.w.k === 5 || top.w.k === 6 || top.w.k === 8 || top.w.k === 1 ? 'a ' : '') + HANDS[top.w.k].toLowerCase() + '.', -1);
        bank(chips); buttons([button('Deal again, 5 chips', deal, 'go')]);
      }
      sit(TABLES[4]); bank(chips); fill([make('h2', '', 'Poker'), chips, table, line, acts]); buttons([button('Deal, 5 chips', deal, 'go')]);
    }

    /* ---- slots ---- */
    function slots() {
      var N = pics.reel.length, box = make('div', 'gm-reels'), line = para('Match three to win big. A pair returns your bet.', 'dim'), chips = para('', 'eb'), spinB = button('Spin, 5 chips', spin, 'go'), busy = false, reels = [0, 1, 2].map(function (n) { var d = make('div'), im = [0, 1, 2].map(function () { var e = make('img'); e.alt = ''; d.appendChild(e); return e; }); box.appendChild(d); return { im: im, at: n * 2, want: [0, 4, 5][n], left: null }; });
      box.setAttribute('role', 'img');
      function lay(r) { r.im.forEach(function (e, i) { var f = r.left === null ? 0 : r.at % 1, k = r.left === null ? (r.want + i - 1 + N) % N : ((i - 1 - Math.floor(r.at)) % N + N) % N; if (e.k !== k) { e.k = k; e.src = pics.reel[k]; } e.style.transform = 'translateY(' + ((i - 1 + f) * 84) + 'px) scale(' + (1 - Math.abs(i - 1 + f) * 0.22) + ')'; }); }
      function spin() { if (busy || !afford(5, line, chips)) return; busy = true; line.textContent = 'Good luck.'; line.className = 'dim'; box.classList.remove('win'); Sound.play('stop'); reels.forEach(function (r, i) { r.want = STRIP[chance(STRIP.length)]; r.left = (calm() ? 0.2 : 0.8) + i * (calm() ? 0.1 : 0.45); }); }
      function settle() {
        busy = false; var a = reels.map(function (r) { return r.want; }), three = a[0] === a[1] && a[1] === a[2], won = three ? PAYS[a[0]] : a[0] === a[1] || a[1] === a[2] || a[0] === a[2] ? 5 : 0; S.chips += won; if (three) { box.classList.add('win'); S.awards.slot = 1; }
        result(line, three ? (won > 200 ? 'Jackpot! ' : 'Three of a kind! ') + won + ' chips.' : won ? 'A pair. Bet returned.' : ['So close.', 'Not this time.', 'The house shrugs.'][chance(3)], three ? 2 : won ? 0 : -1); bank(chips); spinB.textContent = 'Spin again, 5 chips';
      }
      var names = ['hard hats', 'hammers', 'houses', 'calculators', 'coins', 'diamonds']; box.setAttribute('aria-label', 'Three reels'); reels.forEach(lay); bank(chips);
      var pays = make('div', 'gm-pays', PAYS.map(function (p, i) { var e = make('img'); e.src = pics.reel[i]; e.alt = 'Three ' + names[i]; return make('span', '', [e, String(p)]); }));
      sit(TABLES[1]); fill([make('h2', '', 'Slots'), chips, box, line, spinB, pays]);
      card.tick = function (dt) { var stop0 = false, all = true; reels.forEach(function (r) { if (r.left === null) return; r.left -= dt; r.at += dt * 15; if (Math.random() < 0.25) Sound.play('reel'); if (r.left <= 0) { r.left = null; Sound.play('stop'); stop0 = true; } else all = false; lay(r); }); if (stop0 && all && busy) settle(); };
    }


    /* =====================================================
       Out the other side
       ===================================================== */
    var endEl = null;
    function finish() {
      if (mode !== 'play') return; mode = 'end'; S.over = true; me.path = null; drop(); Sound.play('big'); me.x = (EXIT[0] + 0.5) * SQ; me.z = -11; me.face = -0.12; me.act = null; me.cheer = true; wrap.classList.add('busy'); if (say0) { say0.remove(); say0 = null; }
      var a = W / H; want = view({ x: me.x, y: a > 1 ? 1.5 : 1.9, z: me.z, d: a > 1 ? 8.4 : 9.6, pitch: 0.1, yaw: 0, sy: a > 1 ? -0.1 : -0.05 });
      var min = Math.floor(S.time / 60), sec = Math.floor(S.time % 60); save(); try { localStorage.removeItem('ll.hedges'); } catch (e) { /* nothing kept */ }
      var back = button('Return to site', function () { leave(); }, 'go');
      endEl = make('div', 'gm-end', [make('div', '', [make('h2', '', 'You made it to the end!'), para('Next chapter: audit intern, Dallas, January to March 2027. Then the Master of Accountancy, August 2027.')]), make('div', '', [para(CREW[who].name + ' · ' + percent() + '% in ' + min + ':' + (sec < 10 ? '0' : '') + sec + ' · ' + count(S.awards) + ' of ' + count(AWARDS) + ' achievements'), make('div', 'gm-row', [button('Play again', again), back])])]); endEl.setAttribute('role', 'dialog'); endEl.setAttribute('aria-label', 'You made it to the end!');
      setTimeout(function () { if (gone || mode !== 'end') return; wrap.appendChild(endEl); back.focus({ preventScroll: true }); live.textContent = 'You made it to the end!'; }, calm() ? 0 : 1500);
    }
    function leave() { Sound.play('ok'); stop(); home(); }
    function stop() { if (gone) return; gone = true; document.removeEventListener('keydown', down, true); document.removeEventListener('keyup', up, true); window.removeEventListener('blur', idle); if (ro) ro.disconnect(); gl.drop(); wrap.remove(); el.classList.remove('playing'); el.resting = false; }

    /* =====================================================
       Moving
       ===================================================== */
    function blockers() { if (inside) return indoors; return walls.concat(doors.filter(function (d) { return d.open < 0.5; }).map(function (d) { return d.box; })); }
    function bump(x, z, r) { for (var pass = 0; pass < 2; pass++) blockers().forEach(function (b) { var cx = clamp(x, b[0], b[2]), cz = clamp(z, b[1], b[3]), dx = x - cx, dz = z - cz, d = Math.sqrt(dx * dx + dz * dz); if (d >= r) return; if (d > 0.0001) { x = cx + dx / d * r; z = cz + dz / d * r; } else { var e = [x - b[0], b[2] - x, z - b[1], b[3] - z], m = Math.min.apply(null, e), k = e.indexOf(m); if (k === 0) x = b[0] - r; else if (k === 1) x = b[2] + r; else if (k === 2) z = b[1] - r; else z = b[3] + r; } }); return [x, z]; }
    function cell(x, z) { return [clamp(Math.floor(x / SQ), 0, CW - 1), clamp(Math.floor(z / SQ), 0, CH - 1)]; }
    function passable(a, b) { if (P.top[b[1] * CW + b[0]]) return false; return P.open[P.key(a, b)] || doors.some(function (d) { return d.open >= 0.5 && P.key(d.g.a, d.g.b) === P.key(a, b); }); }
    function walkTo(x, z) { if (inside) { me.path = [[x, z]]; me.stuck = 0; return; } var c = cell(x, z); if (P.top[c[1] * CW + c[0]]) { c[1]++; z = c[1] * SQ + 0.8; } var r = route(P, passable, cell(me.x, me.z), c); if (!r) return; me.path = r.map(function (q) { return [(q[0] + 0.5) * SQ, (q[1] + 0.5) * SQ]; }); if (z < 0) me.path.push([(EXIT[0] + 0.5) * SQ, -2]); else { me.path.pop(); me.path.push([clamp(x, c[0] * SQ + 0.8, c[0] * SQ + 2.2), clamp(z, c[1] * SQ + 0.8, c[1] * SQ + 2.2)]); } me.stuck = 0; }

    function update(dt) {
      var dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), dz = (keys.down ? 1 : 0) - (keys.up ? 1 : 0), i, k, d;
      S.time += dt; if (me.wait > 0) me.wait -= dt;
      if (stick && stick.on) { dx = stick.x; dz = stick.y; }
      if (dx || dz) me.path = null;
      else if (me.path && me.path.length) { k = me.path[0]; dx = k[0] - me.x; dz = k[1] - me.z; d = Math.sqrt(dx * dx + dz * dz); if (d < (me.path.length > 1 ? 0.5 : 0.2)) { me.path.shift(); if (!me.path.length) me.path = null; dx = dz = 0; }
        /* when walking to a tapped spot, give ghosts room */
        else if (!inside) { dx /= d; dz /= d; mowers.forEach(function (o) { var ax = me.x - o.x, az = me.z - o.z, far = Math.sqrt(ax * ax + az * az), side = -dz * ax + dx * az; if (far > 1.9 || ax * dx + az * dz > 0.3) return; side = (side < 0 ? -1 : 1) * 1.3 * (1 - far / 2.1); dx += -dz * side; dz += dx * side; }); } }
      d = Math.sqrt(dx * dx + dz * dz); var far = 4.3 * (d ? Math.min(1, stick && stick.on ? d : 1) : 0); if (d) { dx /= d; dz /= d; }
      if (me.push > 0) { me.push -= dt; me.x += me.px * dt * 5; me.z += me.pz * dt * 5; }
      var ox = me.x, oz = me.z, p = bump(me.x + dx * far * dt, me.z + dz * far * dt, 0.36); me.x = p[0]; me.z = p[1];
      var went = Math.sqrt((me.x - ox) * (me.x - ox) + (me.z - oz) * (me.z - oz)) / Math.max(dt, 0.001); me.speed = mix(me.speed, far ? Math.max(went, 0.5) : 0, 1 - Math.exp(-dt * 14));
      if (me.path) { me.stuck = went < 0.6 ? (me.stuck || 0) + dt : 0; if (me.stuck > 0.6) me.path = null; }
      if (d) { var a = Math.atan2(dx, dz), e = Math.atan2(Math.sin(a - me.face), Math.cos(a - me.face)); me.face += e * (1 - Math.exp(-dt * 13)); }
      var w0 = me.walk; me.walk += dt * me.speed * 2.5; if (me.speed > 0.6 && Math.floor(w0 / Math.PI) !== Math.floor(me.walk / Math.PI)) Sound.play('step');
      if (inside) { if (me.z > 8.75 && Math.abs(me.x - LX - 7.5) < 0.9) { me.z = 8.7; me.path = null; goOut(); return; } find(); return; }
      if (me.z < -0.9) { finish(); return; }
      i = P.zone[cell(me.x, me.z)[1] * CW + cell(me.x, me.z)[0]]; if (i !== zone && !(me.wait > 0)) enter(i);
      tokens.forEach(function (q) { if (S.skills[q.n] || Math.abs(q.x - me.x) + Math.abs(q.z - me.z) > 0.95) return; S.skills[q.n] = 1; Sound.play('plan'); burst(q.x, 0.9, q.z, 22); toast(SKILLS[q.n][0], 'Skill ' + count(S.skills) + ' of 5', pics['s' + q.n]); save(); if (count(S.skills) === 5) setTimeout(function () { if (!gone && S) award('skills'); }, 2600); });
      if (!S.awards.bba && Math.abs(SQ - me.x) < 2.6 && Math.abs(1.5 * SQ + 1 - me.z) < 1.9) { S.awards.bba = 1; Sound.play('flag'); burst(SQ, 1.9, 1.5 * SQ, 40, 1); toast('BBA in Accounting', 'Baylor University, December 2026. Dean’s List, six semesters.', 0, 5); save(); }
      doors.forEach(function (q) { if (passed(q) && q.open < 1) { if (!q.open) Sound.play('open'); q.open = Math.min(1, q.open + dt * 0.9); } });
      mowers.forEach(function (o) { k = [me.x - o.x, 0, me.z - o.z]; if (me.push > 0 || k[0] * k[0] + k[2] * k[2] > 0.3) return; k = norm(k); me.px = k[0]; me.pz = k[2]; me.push = 0.34; me.path = null; o.boo = t + 0.5; Sound.play('hurt'); burst(me.x, 0.5, me.z, 8); if (!S.boo) S.boo = {}; if (!S.boo[o.n]) { S.boo[o.n] = 1; toast('Boo', 'The ghost of ' + HAUNTS[o.n] + '. Slip past on the open side.'); } });
      find(); if (!me.savedAt || t - me.savedAt > 4) { me.savedAt = t; save(); }
    }
    function find() {
      var n = null; if (inside) { TABLES.forEach(function (q) { if (Math.abs(LX + q.x - me.x) < q.r && Math.abs(q.z - me.z) < 1.35) n = q.id !== 'cage' && S.chips < 5 ? { key: 'broke', text: 'Get chips at the cashier first', go: null } : { key: q.id, text: q.cta, go: q.go }; }); if (me.z > 8 && Math.abs(me.x - LX - 7.5) < 1.2) n = { key: 'out', text: 'Back to the maze', go: goOut }; } else stops.forEach(function (o) { if (!S.done[o.s.id] && Math.abs(o.x - me.x) < o.near && Math.abs(o.z - me.z) < o.near && P.zone[cell(me.x, me.z)[1] * CW + cell(me.x, me.z)[0]] === o.s.zone && (!o.s.cell || cell(me.x, me.z) + '' === o.s.cell + '')) n = { key: o.s.id, text: o.s.cta, go: function () { work(o); } }; });
      if (!inside && cell(me.x, me.z) + '' === '1,7' && Math.abs(CASINO[0] - me.x) < 1.2) n = { key: 'door', text: 'Enter the casino', go: goIn };
      if (!inside) doors.forEach(function (d) { if (n || d.open || Math.abs(d.x - me.x) > 1.6 || Math.abs(d.z - me.z) > 1.6) return; var k = left(d.g.zone); n = { key: 'gate' + d.n + k, text: 'Locked. ' + k + (k === 1 ? ' game' : ' games') + ' to go in this zone', go: null }; });
      near = n; if ((n && n.key) === (say0 && say0.key)) return; if (say0) say0.remove(); say0 = null; if (!n) return;
      var touch = window.matchMedia('(pointer: coarse)').matches, b = n.go ? button(n.text, function () { use(); }, 'go') : make('div', 'gm-b gm-glass', n.text); if (n.go && !touch) b.appendChild(make('kbd', '', 'Space')); say0 = make('div', 'gm-say', b); say0.key = n.key; wrap.appendChild(say0);
    }
    var say0 = null;
    function use() { if (card || mode !== 'play' || !near || !near.go) return; var g = near.go; near = null; if (say0) { say0.remove(); say0 = null; } g(); }

    /* =====================================================
       Fingers and keys
       ===================================================== */
    function drop() { if (stick) { stick.el.remove(); stick = null; } }
    cv.addEventListener('pointerdown', function (e) { if (e.button) return; Sound.wake(); if (mode === 'pick') { var r0 = cv.getBoundingClientRect(), x0 = (e.clientX - r0.left) / r0.width; if (x0 < 0.38) picker.choose(who - 1); else if (x0 > 0.62) picker.choose(who + 1); return; } if (mode !== 'play' || card) return; wrap.focus({ preventScroll: true }); drop(); var r = cv.getBoundingClientRect(); stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0, on: false, el: make('div', 'gm-stick', make('i')) }; stick.el.style.left = e.clientX - r.left + 'px'; stick.el.style.top = e.clientY - r.top + 'px'; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* already gone */ } });
    cv.addEventListener('pointermove', function (e) { if (!stick || e.pointerId !== stick.id) return; var x = e.clientX - stick.x0, y = e.clientY - stick.y0, d = Math.sqrt(x * x + y * y); if (!stick.on && d < 12) return; if (!stick.on) { stick.on = true; wrap.appendChild(stick.el); } var k = Math.min(1, d / 40) / d; stick.x = x * k; stick.y = y * k; stick.el.firstChild.style.transform = 'translate(' + stick.x * 30 + 'px,' + stick.y * 30 + 'px)'; });
    function lift(e) { if (!stick || e.pointerId !== stick.id) return; var tap = !stick.on; drop(); if (tap && e.type === 'pointerup' && mode === 'play' && !card) { var r = cv.getBoundingClientRect(), p = under(e.clientX - r.left, e.clientY - r.top); if (p) walkTo(p[0], p[1]); } }
    cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
    var KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
    function mine(e) { var win = el.closest('.window'), n = e.target; return !gone && el.isConnected && !(win && (win.classList.contains('inactive') || win.classList.contains('is-min'))) && !(n && n.matches && n.matches('input, textarea')) && !e.metaKey && !e.ctrlKey && !e.altKey && (n === document.body || n === document.documentElement || el.contains(n) || n.classList && n.classList.contains('f-content')); }
    function down(e) {
      if (!mine(e)) return; var k = e.key.length === 1 ? e.key.toLowerCase() : e.key, dir = KEYS[k], go = k === 'Enter' || k === ' ' || k === 'e', eat = function () { e.preventDefault(); e.stopPropagation(); };
      if (mode === 'pick') { if (dir === 'left' || dir === 'right') { picker.choose(who + (dir === 'left' ? -1 : 1)); if (picker.tabs.contains(document.activeElement)) picker.tabs.children[who].focus(); eat(); } else if (go) e.stopPropagation(); return; }
      var host = card ? card.el : endEl;
      if (host && host.isConnected) {
        if (card && card.steer && (dir === 'left' || dir === 'right')) { card.steer(dir, true); eat(); return; }
        if (card && card.hold && go && !e.target.closest('.gm-x')) { if (!e.repeat) card.hold(true); eat(); return; }
        if (k === 'Escape') { if (card) { Sound.play('move'); shut(); } eat(); return; }
        var all = Array.from(host.querySelectorAll('button:not(:disabled), a')), i = all.indexOf(document.activeElement);
        if (dir) { var n = all[(i + (dir === 'up' || dir === 'left' ? -1 : 1) + all.length) % all.length]; if (n) n.focus(); eat(); return; }
        if (k === 'Tab' && all.length) { if (e.shiftKey && i <= 0) { all[all.length - 1].focus(); e.preventDefault(); } else if (!e.shiftKey && i === all.length - 1) { all[0].focus(); e.preventDefault(); } return; }
        if (go && e.repeat) e.preventDefault(); if (go && i < 0 && card && card.press && !e.repeat) { card.press(); e.preventDefault(); } e.stopPropagation(); return;
      }
      if (mode !== 'play') return;
      if (dir) { keys[dir] = true; Sound.wake(); eat(); } else if (go) { if (e.target.closest && e.target.closest('button')) { e.stopPropagation(); return; } if (!e.repeat) use(); eat(); } else if ((k === 'p' || k === 'Escape') && !e.repeat) { rest(); eat(); } else if (k === 'm' && !e.repeat) { mute(); eat(); }
    }
    function up(e) { var d = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (d) keys[d] = false; if (card && card.steer && d) card.steer(d, false); if (card && card.hold && (e.key === ' ' || e.key === 'Enter' || e.key === 'e')) card.hold(false); }
    function idle() { keys = {}; drop(); }
    document.addEventListener('keydown', down, true); document.addEventListener('keyup', up, true); window.addEventListener('blur', idle);

    /* =====================================================
       Every frame
       ===================================================== */
    function size() { var w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; W = w; H = h; wrap.classList.toggle('tall', W / H < 0.9); var x = Math.round(W * quality), y = Math.round(H * quality); if (cv.width !== x || cv.height !== y) { cv.width = x; cv.height = y; } frameFor(); }
    var ro = window.ResizeObserver ? new ResizeObserver(function () { if (!gone) size(); }) : null; if (ro) ro.observe(el);
    function step(dt) {
      t += dt; var k;
      wheel.t += dt; wheel.a = (wheel.a + dt * 0.7) % (Math.PI * 2);
      mowers.forEach(function (o, n) { var span = o.len * 2, u = (t * [1.15, 1.35, 1.5, 1][o.n] + n * 2) % span, back = u > o.len, f = (back ? span - u : u) / o.len, w = Math.sin(t * 1.1 + n) * 0.52; o.x = mix(o.x0, o.x1, f) + (o.a ? w : 0); o.z = mix(o.z0, o.z1, f) + (o.a ? 0 : w); k = Math.atan2(o.x1 - o.x0, o.z1 - o.z0) + (back ? Math.PI : 0); o.face = o.face + Math.atan2(Math.sin(k - o.face), Math.cos(k - o.face)) * Math.min(1, dt * 5); });
      if (mode === 'pick') me.ring = calm() ? me.turnTo : mix(me.ring, me.turnTo, 1 - Math.exp(-dt * 6));
      if (mode === 'play') { if (!card) { update(dt); if (mode === 'play') want = follow(); } else if (card.tick) card.tick(dt); }
      if (mode === 'end' && Math.random() < dt * 14 && !calm()) bits.push({ x: me.x + (Math.random() - 0.5) * 9, y: 6, z: me.z + (Math.random() - 0.5) * 5, vx: 0, vy: 0, vz: 0, c: Math.floor(Math.random() * 6), s: 4, t: 0, slow: 1 });
      bits.forEach(function (b) { b.t += dt; b.vy = b.slow ? -1.2 : b.vy - 7 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; }); bits = bits.filter(function (b) { return b.y > 0 && b.t < 6; });
      stops.concat(things.front).forEach(function (o) { if (o.s && o.s.cell) return; k = mode === 'play' && !card && !inside && me.z < o.z - 2.2 && me.z > o.z - 8.2 && Math.abs(me.x - o.x + (o.z - me.z) * -0.28) < 2.9 ? 0.72 : 0; o.hide = mix(o.hide, k, 1 - Math.exp(-dt * 9)); });
      if (hudEl && S && mode === 'play') { var g = target(); arrow.style.transform = 'rotate(' + Math.round((Math.atan2(g.x - me.x, -(g.z - me.z)) - YAW) * 57.3) + 'deg)'; }
      Sound.music(dt); if (want) glide(dt, card || mode === 'end' ? 3.4 : me.wait > 0 ? 2.2 : 5.5);
    }
    function render() { if (!cam) return; var s = shot(), pickNow = mode === 'pick', f = pickNow ? [15, 0.5, 30] : [cam.x, 0, cam.z - (card || mode === 'end' ? 0 : 1.6)], far = pickNow ? 7 : card ? 8 : mode === 'end' ? 11 : clamp(cam.d * 0.66, 9, 15); wrap.style.background = inside ? '#170d1c' : ''; sight = { v: s.view, x: f[0], z: f[2], r: far * 2 + 3 }; gl.shoot({ w: cv.width, h: cv.height, view: s.view, eye: s.eye, focus: f, reach: far, t: calm() ? 0 : t, haze: inside ? 200 : mode === 'play' ? 34 : 30, lamps: inside }, paint); }
    function frame(now) {
      if (gone) return; if (!el.isConnected) { stop(); return; }
      var dt = clamp((now - last) / 1000, 0, 0.05), raw = now - last; last = now;
      if (el.clientWidth && mode !== 'load' && !document.hidden) { step(dt); render(); if (adapt && raw < 400) { slow += raw; if (++seen === 45) { if (slow / 45 > 24 && quality > 0.8) { quality = Math.max(0.8, quality * 0.8); size(); } slow = seen = 0; } } }
      requestAnimationFrame(frame);
    }
    var adapt = true;
    self.close = stop;
    try { saved = JSON.parse(localStorage.getItem('ll.hedges')); if (!saved || !saved.done || !saved.awards || !CREW[saved.who] || !saved.at || saved.over) saved = null; } catch (e) { saved = null; }
    /* fade out of the sign, plant the garden, fade into it */
    if (!calm()) veil.style.opacity = 1;
    setTimeout(function () {
      if (gone) return; el.resting = true; wrap.style.background = ''; if (saved) who = saved.who;
      size(); build(); pictures(); size(); pick(); step(0); render(); cv.style.opacity = 1; last = performance.now(); requestAnimationFrame(frame); setTimeout(function () { veil.style.opacity = 0; }, 60);
    }, calm() ? 0 : 580);
  }
  /* how often each reel picture comes up, and what three of it pay */
  var STRIP = [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 4, 4, 5], PAYS = [20, 25, 35, 60, 120, 250];


  window.Maze = {
    start: function (el, home) { if (!document.getElementById('gm-css')) { var s = make('style'); s.id = 'gm-css'; s.textContent = CSS; document.head.appendChild(s); } Sound.init(); Sound.wake(); Sound.play('start'); el.game = new Game(el, home); },
    plan: plan
  };
})();
