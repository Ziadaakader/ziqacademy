"use client";

import { useEffect, useRef } from "react";

// A calm WebGL backdrop for the admin and form pages: slow blue aurora, a faint dot grid, and a soft glow that
// follows the cursor. It sits behind everything, never takes clicks, pauses when the tab is hidden, runs at a low
// resolution, and falls back to a plain gradient when WebGL or motion is not available.
const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;
const FRAG = `
precision mediump float;
uniform vec2 R; uniform float T; uniform vec2 M; uniform float S;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for(int i=0;i<5;i++){ v += a*n(p); p = p*2.02 + 7.3; a *= 0.5; } return v; }
void main(){
  vec2 uv = gl_FragCoord.xy / R.xy;
  float asp = R.x / R.y;
  vec2 q = vec2(uv.x * asp, uv.y);
  float t = T * 0.045;
  vec2 w = vec2(fbm(q * 1.4 + vec2(t, -t)), fbm(q * 1.4 + vec2(-t * 0.8, t) + 4.0));
  float f = fbm(q * 1.1 + w * 1.7 + t);
  vec3 base = vec3(0.020, 0.043, 0.102);
  vec3 mid  = vec3(0.045, 0.100, 0.290);
  vec3 hi   = vec3(0.200, 0.290, 0.860);
  vec3 gold = vec3(1.000, 0.846, 0.300);
  vec3 col = mix(base, mid, smoothstep(0.25, 0.85, f));
  col = mix(col, hi, smoothstep(0.62, 1.0, f) * 0.42);
  col += gold * smoothstep(0.86, 1.0, w.x * f * 1.9) * 0.05;
  // cursor glow
  vec2 m = vec2(M.x * asp, M.y);
  float d = distance(q, m);
  col += hi * exp(-d * d * 7.0) * 0.20 * S;
  // dot grid that lights up near the cursor
  vec2 g = gl_FragCoord.xy / 30.0;
  float dot = smoothstep(0.17, 0.05, length(fract(g) - 0.5));
  col += vec3(0.55, 0.65, 1.0) * dot * (0.030 + 0.20 * exp(-d * d * 12.0) * S);
  // vignette
  col *= 1.0 - 0.45 * distance(uv, vec2(0.5, 0.45));
  gl_FragColor = vec4(col, 1.0);
}`;

export default function Backdrop() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const gl = cv.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
    if (!gl) return; // the CSS gradient behind the canvas is the fallback
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram()!;
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
    gl.useProgram(pr);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uR = gl.getUniformLocation(pr, "R"), uT = gl.getUniformLocation(pr, "T"), uM = gl.getUniformLocation(pr, "M"), uS = gl.getUniformLocation(pr, "S");

    const scale = Math.min(window.devicePixelRatio || 1, 1.5) * 0.6; // soft is fine: it is a backdrop
    const size = () => {
      cv.width = Math.max(2, Math.floor(window.innerWidth * scale));
      cv.height = Math.max(2, Math.floor(window.innerHeight * scale));
      gl.viewport(0, 0, cv.width, cv.height);
    };
    size();
    window.addEventListener("resize", size);

    const mouse = { x: 0.7, y: 0.6, tx: 0.7, ty: 0.6, s: 0 };
    const move = (e: PointerEvent) => { mouse.tx = e.clientX / window.innerWidth; mouse.ty = 1 - e.clientY / window.innerHeight; mouse.s = 1; };
    window.addEventListener("pointermove", move, { passive: true });

    let raf = 0, last = 0, t0 = performance.now(), alive = true;
    const frame = (now: number) => {
      if (!alive) return;
      raf = requestAnimationFrame(frame);
      if (document.hidden || now - last < 33) return; // about 30 frames a second is plenty
      last = now;
      mouse.x += (mouse.tx - mouse.x) * 0.08; mouse.y += (mouse.ty - mouse.y) * 0.08;
      gl.uniform2f(uR, cv.width, cv.height);
      gl.uniform1f(uT, calm ? 12 : (now - t0) / 1000);
      gl.uniform2f(uM, mouse.x, mouse.y);
      gl.uniform1f(uS, calm ? 0 : mouse.s);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (calm) { alive = false; }
    };
    raf = requestAnimationFrame(frame);
    return () => { alive = false; cancelAnimationFrame(raf); window.removeEventListener("resize", size); window.removeEventListener("pointermove", move); };
  }, []);

  return <canvas ref={ref} className="backdrop" aria-hidden="true" />;
}
