import { LAYOUTS } from '../core/spec.js';

const VS = `
attribute vec3 aPos, aCol, aVec;
attribute vec2 aSF;
uniform mat3 uR;
uniform float uT, uF, uXOff, uYOff, uYShift, uAsp, uPs, uAlpha, uBias, uHair;
varying vec4 vC;
vec3 flow(vec3 p, float t) {
  return vec3(
    sin(p.y * 1.9 + t * 0.55) + 0.6 * sin(p.z * 3.1 + p.x * 1.3 + t * 0.37),
    sin(p.x * 2.2 + t * 0.47 + 1.7) + 0.6 * sin(p.z * 2.7 - t * 0.41 + p.y * 0.9),
    sin(p.x * 2.9 + p.y * 1.1 + t * 0.43) + 0.6 * sin(p.y * 2.5 - t * 0.52)
  );
}
void main() {
  float s = aSF.x, tip = aSF.y;
  vec3 p = aPos;
  p += 0.036 * flow(p, uT);
  p += 0.010 * flow(p * 3.7 + 4.0, uT * 1.9);
  p += 0.0030 * vec3(sin(uT * 2.3 + s * 90.0), cos(uT * 2.9 + s * 70.0), sin(uT * 1.7 + s * 50.0));
  vec3 hv = aVec * uHair * (0.7 + 0.5 * sin(uT * 1.4 + s * 40.0));
  hv += length(aVec) * 0.4 * vec3(sin(uT * 2.1 + s * 61.0), cos(uT * 1.7 + s * 47.0), sin(uT * 1.3 + s * 29.0));
  p += tip * hv;
  vec3 q = uR * p;
  float w = 6.0 - q.z;
  gl_Position = vec4(q.x * uF / uAsp + uXOff * w, (q.y + uYOff) * uF + uYShift * w, (-q.z * 0.15 - uBias) * w, w);
  gl_PointSize = uPs * 6.0 / w;
  vC = vec4(aCol, uAlpha * (1.0 - 0.45 * tip));
}`;

const FS = `precision mediump float; varying vec4 vC; void main() { gl_FragColor = vC; }`;

export class PointLineRenderer {
  constructor(canvas) {
    this.cv = canvas;
    this.gl = canvas.getContext('webgl', { antialias: true, alpha: false, preserveDrawingBuffer: true });
    if (!this.gl) throw new Error('WebGL unavailable');
    const gl = this.gl;

    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };

    this.prog = gl.createProgram();
    gl.attachShader(this.prog, compile(gl.VERTEX_SHADER, VS));
    gl.attachShader(this.prog, compile(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(this.prog);
    gl.useProgram(this.prog);

    this.loc = {};
    for (const n of ['aPos', 'aCol', 'aVec', 'aSF']) this.loc[n] = gl.getAttribLocation(this.prog, n);
    this.U = {};
    for (const n of ['uR', 'uT', 'uF', 'uXOff', 'uYOff', 'uYShift', 'uAsp', 'uPs', 'uAlpha', 'uBias', 'uHair']) {
      this.U[n] = gl.getUniformLocation(this.prog, n);
    }

    this.gpu = { slots: [], stems: null, fillers: null, ribbon: null, wrap: null, conn: null };
    this.resize();
  }

  _makeBuf(f32) {
    if (!f32 || f32.length === 0) return null;
    const gl = this.gl;
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, f32, gl.STATIC_DRAW);
    return { b, n: f32.length / 11 };
  }

  _freeBuf(entry) {
    if (entry && entry.b) this.gl.deleteBuffer(entry.b);
  }

  _bind(entry) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, entry.b);
    const S = 44;
    gl.enableVertexAttribArray(this.loc.aPos); gl.vertexAttribPointer(this.loc.aPos, 3, gl.FLOAT, false, S, 0);
    gl.enableVertexAttribArray(this.loc.aCol); gl.vertexAttribPointer(this.loc.aCol, 3, gl.FLOAT, false, S, 12);
    gl.enableVertexAttribArray(this.loc.aVec); gl.vertexAttribPointer(this.loc.aVec, 3, gl.FLOAT, false, S, 24);
    gl.enableVertexAttribArray(this.loc.aSF); gl.vertexAttribPointer(this.loc.aSF, 2, gl.FLOAT, false, S, 36);
  }

  syncBuffers(store, dirty) {
    // Clean excess slots if layout shrank
    while (this.gpu.slots.length > store.slots.length) {
      const old = this.gpu.slots.pop();
      this._freeBuf(old?.pts);
      this._freeBuf(old?.hair);
    }

    for (const idx of dirty.slots) {
      const old = this.gpu.slots[idx];
      if (old) {
        this._freeBuf(old.pts);
        this._freeBuf(old.hair);
      }
      const src = store.slots[idx];
      this.gpu.slots[idx] = {
        pts: this._makeBuf(src.pts),
        hair: this._makeBuf(src.hair),
      };
    }

    if (dirty.stems) {
      this._freeBuf(this.gpu.stems?.pts);
      this.gpu.stems = { pts: this._makeBuf(store.stems.pts) };
    }
    if (dirty.fillers) {
      this._freeBuf(this.gpu.fillers?.pts);
      this._freeBuf(this.gpu.fillers?.hair);
      this.gpu.fillers = {
        pts: this._makeBuf(store.fillers.pts),
        hair: this._makeBuf(store.fillers.hair),
      };
    }
    if (dirty.ribbon) {
      this._freeBuf(this.gpu.ribbon?.pts);
      this._freeBuf(this.gpu.ribbon?.hair);
      this.gpu.ribbon = {
        pts: this._makeBuf(store.ribbon.pts),
        hair: this._makeBuf(store.ribbon.hair),
      };
    }
    if (dirty.wrap) {
      this._freeBuf(this.gpu.wrap?.pts);
      this._freeBuf(this.gpu.wrap?.hair);
      this.gpu.wrap = {
        pts: this._makeBuf(store.wrap.pts),
        hair: this._makeBuf(store.wrap.hair),
      };
    }
    if (dirty.conn) {
      this._freeBuf(this.gpu.conn);
      this.gpu.conn = this._makeBuf(store.conn);
    }
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.cv.clientWidth || window.innerWidth;
    const h = this.cv.clientHeight || window.innerHeight;
    this.cv.width = Math.max(1, Math.round(w * dpr));
    this.cv.height = Math.max(1, Math.round(h * dpr));
    this.gl.viewport(0, 0, this.cv.width, this.cv.height);
  }

  render(t, view, spec) {
    const gl = this.gl;
    const layout = LAYOUTS[spec.layout] || LAYOUTS.dome;
    const cy = Math.cos(view.ay), sy = Math.sin(view.ay);
    const cx = Math.cos(view.ax), sx = Math.sin(view.ax);
    const R = [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy];
    const asp = this.cv.width / this.cv.height;
    const fx = spec.fx || { pointScale: 1, hairAmp: 1, connAlpha: 0.15, flowSpeed: 1 };

    gl.useProgram(this.prog);
    gl.depthMask(true);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);

    const [divY, divX] = layout.fovDiv;
    gl.uniformMatrix3fv(this.U.uR, false, R);
    gl.uniform1f(this.U.uT, t * fx.flowSpeed);
    gl.uniform1f(this.U.uXOff, view.xOff || 0);
    gl.uniform1f(this.U.uYOff, layout.yOffset);
    gl.uniform1f(this.U.uYShift, view.yOff || 0);
    gl.uniform1f(this.U.uAsp, asp);
    gl.uniform1f(this.U.uF, Math.min(6 / divY, 6 * asp / divX) * view.zoom);
    gl.uniform1f(this.U.uPs, Math.max(1.8, Math.min(this.cv.height, this.cv.width * 1.2) / 900 * 2.8) * Math.pow(view.zoom, 0.65) * fx.pointScale);
    gl.uniform1f(this.U.uHair, (1.0 + 0.45 * Math.sin(t * 0.55)) * fx.hairAmp);

    // Pass 1: Opaque point surfaces
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.uniform1f(this.U.uAlpha, 1);
    gl.uniform1f(this.U.uBias, 0);

    const drawPts = entry => { if (entry) { this._bind(entry); gl.drawArrays(gl.POINTS, 0, entry.n); } };
    for (const s of this.gpu.slots) drawPts(s?.pts);
    drawPts(this.gpu.stems?.pts);
    drawPts(this.gpu.fillers?.pts);
    drawPts(this.gpu.ribbon?.pts);
    drawPts(this.gpu.wrap?.pts);

    // Pass 2: Constellation echo lines
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    if (this.gpu.conn && fx.connAlpha > 0.005) {
      gl.uniform1f(this.U.uAlpha, fx.connAlpha);
      this._bind(this.gpu.conn);
      gl.drawArrays(gl.LINES, 0, this.gpu.conn.n);
    }

    // Pass 3: Animated edge filaments
    gl.uniform1f(this.U.uAlpha, 0.7);
    gl.uniform1f(this.U.uBias, 0.004);
    const drawHair = entry => { if (entry) { this._bind(entry); gl.drawArrays(gl.LINES, 0, entry.n); } };
    for (const s of this.gpu.slots) drawHair(s?.hair);
    drawHair(this.gpu.fillers?.hair);
    drawHair(this.gpu.ribbon?.hair);
    drawHair(this.gpu.wrap?.hair);
  }
}
