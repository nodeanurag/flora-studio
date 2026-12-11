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

}
