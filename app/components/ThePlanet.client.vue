<script lang="ts" setup>
// Cartoon ringed planet rendered with a single WebGL2 fragment shader.
// Cel-shaded sphere + 32 capsule ring segments, cursor-driven light, drag-to-spin with inertia.
// Falls back to a CSS sphere when WebGL2 is unavailable.
// First sighting per visit: the planet wakes on its night side, the light swings round to the visitor
// (it follows their cursor afterwards) and the planet coasts in on leftover spin.

// shared by every instance: coming back to the home page in the same visit skips the sunrise
let hasArrived = false

const canvas = useTemplateRef('canvas')
const fallback = shallowRef(false)
// the hyperjump overlay covers the screen: no point rendering underneath it
const jumping = useState('hyperjump', () => false)
const ready = shallowRef(false)

const VERT = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`

const FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform float uSpin;
uniform vec2 uTilt;      // x: pitch offset from drag
uniform vec3 uLight;     // view-space light direction
uniform float uPx;       // size of one pixel in uv units

// cartoon proportions: a smaller planet inside one clean, uniform ring stroke
const float U = 0.0128;
const float R = 33.0 * U;
const float RING = 51.0 * U;
const float THICK = 5.0 * U;       // half the stroke width
const float TAU = 6.2831853;

const vec3 CORAL = vec3(1.0, 0.467, 0.467);       // #FF7777, the old sphere
const vec3 CORAL_BAND = vec3(0.957, 0.369, 0.420);
const vec3 CORAL_SHADE = vec3(0.851, 0.224, 0.373);
const vec3 BAND_SHADE = vec3(0.776, 0.165, 0.341);
const vec3 HIGHLIGHT = vec3(1.0, 0.851, 0.851);
const vec3 SPOT = vec3(0.765, 0.110, 0.337);       // #C31C56
const vec3 RING_LIT = vec3(0.765, 0.110, 0.337);   // #C31C56, the old ring
const vec3 RING_SHADE = vec3(0.486, 0.063, 0.251); // #7C1040

mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1,0,0, 0,c,s, 0,-s,c); }
mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c,0,-s, 0,1,0, s,0,c); }
mat3 rotZ(float a) { float c = cos(a), s = sin(a); return mat3(c,s,0, -s,c,0, 0,0,1); }

// crisp edge with a one-pixel ramp, width taken from screen-space derivatives
float edge(float d) { float w = fwidth(d) * 0.75 + 1e-5; return smoothstep(-w, w, d); }

void main() {
  vec2 uv = vUv;
  mat3 M = rotZ(0.32) * rotX(0.36 + uTilt.x);  // planet frame -> view
  mat3 Mi = transpose(M);
  vec3 L = normalize(uLight);
  vec3 Lp = Mi * L;

  // ---- ring: one circle in the planet's equator, stroked at constant screen width.
  // Orthographic projection turns it into the ellipse P(t) = A cos t + B sin t, with A ⟂ B.
  // Seeds: the points on each arc sharing the pixel's coordinate along A (stable even edge-on),
  // then a few Newton steps; the front stroke wins where both arcs overlap.
  vec3 A3 = M * vec3(RING, 0.0, 0.0);
  vec3 B3 = M * vec3(0.0, 0.0, RING);
  vec2 A = A3.xy;
  vec2 B = B3.xy;
  float seed = acos(clamp(dot(uv, A) / dot(A, A), -1.0, 1.0));
  float ringCov = 0.0;
  float ringZ = -1e9;
  vec3 ringP = vec3(0.0);
  for (int arc = 0; arc < 2; arc++) {
    float t = arc == 0 ? seed : -seed;
    for (int i = 0; i < 4; i++) {
      float c = cos(t), s = sin(t);
      vec2 P = A * c + B * s;
      vec2 dP = -A * s + B * c;
      vec2 e = P - uv;
      float g1 = dot(e, dP);
      float g2 = dot(dP, dP) - dot(e, P);
      // keep the curvature term positive so every step goes downhill
      t -= g1 / max(g2, 0.5 * dot(dP, dP) + 1e-6);
    }
    float c = cos(t), s = sin(t);
    float d = length(A * c + B * s - uv) - THICK;
    float cov = smoothstep(uPx, -uPx, d);
    float z = A3.z * c + B3.z * s;
    if (cov > 0.0 && (z > ringZ || ringCov < 0.5)) {
      ringZ = z;
      ringP = vec3(c, 0.0, s) * RING;
    }
    ringCov = max(ringCov, cov);
  }

  // ---- sphere (view space, orthographic)
  float r2 = dot(uv, uv);
  float sphereCov = smoothstep(R + uPx, R - uPx, sqrt(r2));
  float sz = sqrt(max(R * R - r2, 0.0));
  vec3 n = normalize(vec3(uv, sz));
  vec3 np = Mi * n;                 // planet frame normal
  vec3 sp = rotY(-uSpin) * np;      // surface coordinates turn with the ring

  // flat cartoon bands with a lazy wobble
  float lon = atan(sp.z, sp.x);
  float lat = np.y + 0.035 * sin(lon * 3.0) + 0.02 * sin(lon * 5.0 + 1.3);
  float bandField = sin(lat * 10.0 + 0.6);
  float band = edge(bandField - 0.55);
  // a round spot riding the southern band
  vec3 spotC = normalize(vec3(0.7, -0.33, 0.62));
  float spot = edge(0.17 - length((sp - spotC) * vec3(1.0, 1.7, 1.0)));

  // cel shading: one hard terminator, a highlight blob, the ring's hard shadow
  float ndl = dot(n, L);
  float lit = edge(ndl - 0.08);
  vec3 p = np * R;
  float tP = abs(Lp.y) > 1e-4 ? -p.y / Lp.y : -1.0;
  if (tP > 0.0) {
    float rq = length((p + Lp * tP).xz);
    lit *= 1.0 - edge(THICK * 0.9 - abs(rq - RING));
  }
  vec3 base = mix(CORAL, CORAL_BAND, band);
  vec3 shade = mix(CORAL_SHADE, BAND_SHADE, band);
  base = mix(base, SPOT * 1.15, spot);
  shade = mix(shade, SPOT * 0.8, spot);
  vec3 sphereCol = mix(shade, base, lit);
  // highlight: a little squashed blob plus a dot, like a sticker on a toy
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  vec2 hp = (n.xy - H.xy * 0.98) * vec2(1.0, 1.6);
  float hl = edge(0.11 - length(hp + vec2(0.04, -0.03)));
  hl = max(hl, edge(0.035 - length(n.xy - H.xy * 0.98 - vec2(0.12, -0.13))));
  sphereCol = mix(sphereCol, HIGHLIGHT, hl * lit * 0.75);

  // ---- ring shading: lit or in the planet's shadow, back half a touch deeper
  vec3 ringCol = RING_LIT;
  if (ringCov > 0.0) {
    float bq = dot(ringP, Lp);
    float hq = bq * bq - (dot(ringP, ringP) - R * R);
    float inShadow = (hq > 0.0 && -bq - sqrt(hq) > 0.0) ? 1.0 : 0.0;
    ringCol = mix(RING_LIT, RING_SHADE, max(inShadow, 0.0));
    ringCol = mix(ringCol, RING_SHADE, 0.3 * smoothstep(0.0, -RING, ringZ));
  }

  // ---- composite by depth
  vec4 sphere = vec4(sphereCol, sphereCov);
  vec4 ring = vec4(ringCol, ringCov);
  vec4 front = ringZ > sz ? ring : sphere;
  vec4 back = ringZ > sz ? sphere : ring;
  vec3 col = front.rgb * front.a + back.rgb * back.a * (1.0 - front.a);
  float alpha = front.a + back.a * (1.0 - front.a);
  outColor = vec4(col, alpha);
}`

let cleanup: (() => void) | undefined

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const s = gl.createShader(type)
  if (!s)
    return null
  gl.shaderSource(s, src)
  gl.compileShader(s)
  return s
}

// wait for the driver to finish compiling off the main thread when it can (KHR_parallel_shader_compile)
async function linked(gl: WebGL2RenderingContext, prog: WebGLProgram) {
  const ext = gl.getExtension('KHR_parallel_shader_compile')
  if (ext) {
    while (!gl.getProgramParameter(prog, ext.COMPLETION_STATUS_KHR))
      await new Promise(requestAnimationFrame)
  }
  return gl.getProgramParameter(prog, gl.LINK_STATUS) as boolean
}

onMounted(async () => {
  // client-only components resolve their template refs one tick after mount
  await nextTick()
  // GPU setup and shader compile wait until the page is idle, out of the hydration path
  await new Promise(resolve => 'requestIdleCallback' in window
    ? requestIdleCallback(resolve, { timeout: 600 })
    : setTimeout(resolve, 120))
  const el = canvas.value
  if (!el)
    return
  const gl = el.getContext('webgl2', { premultipliedAlpha: true, antialias: false, alpha: true })
  if (!gl) {
    fallback.value = true
    return
  }

  const vs = compile(gl, gl.VERTEX_SHADER, VERT)
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG)
  const prog = gl.createProgram()
  if (!vs || !fs || !prog) {
    fallback.value = true
    return
  }
  gl.attachShader(prog, vs)
  gl.attachShader(prog, fs)
  gl.linkProgram(prog)
  if (!await linked(gl, prog)) {
    console.warn('[planet]', gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(prog))
    fallback.value = true
    return
  }
  gl.useProgram(prog)

  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const aPos = gl.getAttribLocation(prog, 'aPos')
  gl.enableVertexAttribArray(aPos)
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)

  const u = {
    spin: gl.getUniformLocation(prog, 'uSpin'),
    tilt: gl.getUniformLocation(prog, 'uTilt'),
    light: gl.getUniformLocation(prog, 'uLight'),
    px: gl.getUniformLocation(prog, 'uPx'),
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

  // state
  const BASE_SPIN = 0.12 // rad/s
  let spin = 1.3
  let spinVel = 0
  let tilt = 0
  let tiltVel = 0
  const tiltTarget = 0
  // light: default from upper-left-front
  const defaultLight: [number, number] = [-0.55, 0.45]
  let lightTarget: [number, number] = [...defaultLight]
  let light: [number, number] = [...defaultLight]
  let dragging = false
  let lastX = 0
  let lastY = 0
  let lastMoveT = 0
  let visible = false
  let rafId: number | undefined
  let lastT = 0

  // arrival: the light starts behind the planet, low on the right, and comes round to the front
  const DAWN_MS = 3000
  const NIGHT_LIGHT: [number, number, number] = [1.1, -0.15, -0.95]
  const DAY_Z = 0.75
  const ARRIVAL_SPIN = 5 // rad/s on top of the base rate, decays with the drag inertia
  const arriving = !hasArrived && !reducedMotion.matches
  let dawnStart: number | undefined
  let dawn = arriving ? 0 : 1
  // slow start: the night side holds while the planet fades in, the terminator crosses once it is opaque
  const easeInOutCubic = (x: number) => x < 0.5
    ? 4 * x * x * x
    : 1 - (-2 * x + 2) ** 3 / 2

  function beginArrival(now: number) {
    if (ready.value)
      return
    ready.value = true
    hasArrived = true
    if (arriving) {
      dawnStart = now
      spinVel = ARRIVAL_SPIN
    }
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const w = Math.round(el!.clientWidth * dpr)
    if (el!.width !== w || el!.height !== w) {
      el!.width = w
      el!.height = w
    }
    gl!.viewport(0, 0, w, w)
  }

  function draw() {
    // during the sunrise, blend from the night light toward the live (cursor-driven) one
    const d = easeInOutCubic(dawn)
    const lx = NIGHT_LIGHT[0] + (light[0] - NIGHT_LIGHT[0]) * d
    const ly = NIGHT_LIGHT[1] + (light[1] - NIGHT_LIGHT[1]) * d
    const lz = NIGHT_LIGHT[2] + (DAY_Z - NIGHT_LIGHT[2]) * d
    const len = Math.hypot(lx, ly, lz)
    gl!.uniform1f(u.spin, spin)
    gl!.uniform2f(u.tilt, tilt, 0)
    gl!.uniform3f(u.light, lx / len, ly / len, lz / len)
    gl!.uniform1f(u.px, 2 / el!.width * 1.5)
    gl!.clearColor(0, 0, 0, 0)
    gl!.clear(gl!.COLOR_BUFFER_BIT)
    gl!.drawArrays(gl!.TRIANGLES, 0, 3)
  }

  function frame(t: number) {
    const dt = Math.min((t - lastT) / 1000, 1 / 20)
    lastT = t
    const still = reducedMotion.matches

    // spin with inertia decaying back to the base rate
    spinVel *= Math.exp(-dt * 1.6)
    spin += ((still ? 0 : BASE_SPIN) + spinVel) * dt
    // pitch: critically-damped-ish spring back to rest
    if (!dragging) {
      const k = 38
      const d = 9
      tiltVel += (-k * (tilt - tiltTarget) - d * tiltVel) * dt
      tilt += tiltVel * dt
    }
    // light eases toward the cursor
    const ease = 1 - Math.exp(-dt * 4)
    light = [light[0] + (lightTarget[0] - light[0]) * ease, light[1] + (lightTarget[1] - light[1]) * ease]
    if (dawnStart !== undefined && dawn < 1)
      dawn = Math.min(1, (t - dawnStart) / DAWN_MS)

    draw()

    const settled = still && !dragging && dawn >= 1 && Math.abs(spinVel) < 1e-3 && Math.abs(tiltVel) < 1e-3
      && Math.abs(lightTarget[0] - light[0]) < 1e-3 && Math.abs(lightTarget[1] - light[1]) < 1e-3
    rafId = visible && !document.hidden && !settled && !jumping.value
      ? requestAnimationFrame(frame)
      : undefined
  }

  function start() {
    if (rafId !== undefined || !visible || document.hidden || jumping.value)
      return
    lastT = performance.now()
    rafId = requestAnimationFrame(frame)
  }
  function stop() {
    if (rafId !== undefined)
      cancelAnimationFrame(rafId)
    rafId = undefined
  }

  // cursor-driven light, relative to the planet's center
  function onPointerMove(e: PointerEvent) {
    if (e.pointerType !== 'mouse' && !dragging)
      return
    const r = el!.getBoundingClientRect()
    const cx = r.left + r.width / 2
    const cy = r.top + r.height / 2
    const span = Math.max(window.innerWidth, window.innerHeight) * 0.5
    lightTarget = [
      Math.max(-1.4, Math.min(1.4, (e.clientX - cx) / span * 1.6)),
      Math.max(-1.4, Math.min(1.4, -(e.clientY - cy) / span * 1.6)),
    ]
    start()
  }
  function onPointerLeave() {
    lightTarget = [...defaultLight]
    start()
  }

  // drag to spin / pitch
  function onDown(e: PointerEvent) {
    dragging = true
    lastX = e.clientX
    lastY = e.clientY
    lastMoveT = performance.now()
    spinVel = 0
    el!.setPointerCapture(e.pointerId)
    start()
  }
  function onDrag(e: PointerEvent) {
    if (!dragging)
      return
    const now = performance.now()
    const dt = Math.max((now - lastMoveT) / 1000, 1 / 240)
    const dx = e.clientX - lastX
    const dy = e.clientY - lastY
    const k = 3.2 / el!.clientWidth
    spin += dx * k
    spinVel = spinVel * 0.5 + (dx * k / dt) * 0.5
    tilt = Math.max(-0.9, Math.min(0.9, tilt + dy * k * 0.6))
    tiltVel = 0
    lastX = e.clientX
    lastY = e.clientY
    lastMoveT = now
  }
  function onUp(e: PointerEvent) {
    if (!dragging)
      return
    dragging = false
    if (performance.now() - lastMoveT > 80)
      spinVel = 0
    spinVel = Math.max(-12, Math.min(12, spinVel))
    el!.releasePointerCapture?.(e.pointerId)
    start()
  }

  const io = new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting
    if (visible) {
      // the arrival plays when the planet is first seen, not off-screen below the fold
      beginArrival(performance.now())
      start()
    }
    else { stop() }
  })
  io.observe(el)
  const ro = new ResizeObserver(() => {
    resize()
    draw()
  })
  ro.observe(el)
  const onVis = () => document.hidden
    ? stop()
    : start()
  const onMotion = () => start()

  el.addEventListener('pointerdown', onDown)
  el.addEventListener('pointermove', onDrag)
  el.addEventListener('pointerup', onUp)
  el.addEventListener('pointercancel', onUp)
  window.addEventListener('pointermove', onPointerMove, { passive: true })
  document.documentElement.addEventListener('pointerleave', onPointerLeave)
  document.addEventListener('visibilitychange', onVis)
  reducedMotion.addEventListener('change', onMotion)
  const stopJumpWatch = watch(jumping, j => j
    ? stop()
    : start())
  el.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    stop()
    fallback.value = true
  })

  // first frame (night side, still invisible); the observer reveals it once it is on screen
  resize()
  draw()

  cleanup = () => {
    stop()
    stopJumpWatch()
    io.disconnect()
    ro.disconnect()
    window.removeEventListener('pointermove', onPointerMove)
    document.documentElement.removeEventListener('pointerleave', onPointerLeave)
    document.removeEventListener('visibilitychange', onVis)
    reducedMotion.removeEventListener('change', onMotion)
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
})

onBeforeUnmount(() => cleanup?.())
</script>

<template>
  <div class="planet relative mx-auto aspect-square w-full max-w-136" aria-hidden="true">
    <div v-if="fallback" class="planet-fallback absolute inset-[28.5%] rounded-full" />
    <canvas
      v-else
      ref="canvas"
      class="planet-canvas absolute inset-0 size-full cursor-grab touch-pan-y select-none active:cursor-grabbing"
      :class="{ 'is-ready': ready }"
    />
  </div>
</template>

<style scoped>
.planet-canvas {
  opacity: 0;
  scale: 0.94;
  transition:
    opacity 2700ms cubic-bezier(0.16, 1, 0.3, 1),
    scale 4200ms cubic-bezier(0.16, 1, 0.3, 1);
}
.planet-canvas.is-ready {
  opacity: 1;
  scale: 1;
}
.planet-fallback {
  background:
    radial-gradient(circle at 32% 28%, var(--color-bego-100), transparent 38%),
    radial-gradient(circle at 40% 35%, #ff7777, var(--color-bego-400) 55%, var(--color-bego-900) 100%);
  box-shadow: 0 24px 60px -20px color-mix(in oklab, var(--color-bego-500) 55%, transparent);
}
@media (prefers-reduced-motion: reduce) {
  .planet-canvas {
    transition: opacity 300ms linear;
    scale: 1;
  }
}
</style>
