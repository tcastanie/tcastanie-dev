/**
 * Toggles party mode through a warp-speed jump.
 * On:  a dark portal opens from the trigger, stars streak past, a flash, and you land in the party.
 * Off: the screen goes dark, stars rush back into the trigger and the portal closes behind them.
 * Reduced motion (or no canvas) simply toggles.
 */

interface Star { x: number, y: number, z: number, pz: number, hue: number }

const SKY = '#120610'
const STAR_COLORS = [
  '#ffffff',
  '#FEDCE2',
  '#FBBBC6',
  '#F58499',
]

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const easeInCubic = (t: number) => t * t * t
function easeOutExpo(t: number) {
  return t >= 1
    ? 1
    : 1 - 2 ** (-10 * t)
}
function easeInOutCubic(t: number) {
  return t < 0.5
    ? 4 * t * t * t
    : 1 - (-2 * t + 2) ** 3 / 2
}
const span = (t: number, a: number, b: number) => clamp01((t - a) / (b - a))

function centerOf(el: Element | null | undefined): [number, number] {
  if (!el)
    return [window.innerWidth / 2, window.innerHeight / 2]
  const r = el.getBoundingClientRect()
  return [r.left + r.width / 2, r.top + r.height / 2]
}

export function useHyperjump() {
  const { partyMode } = usePartyMode()
  const jumping = useState('hyperjump', () => false)
  const colorMode = useColorMode()
  // color preference before the party, restored on the way out
  const preferenceBefore = useState<string | null>('party-color-before', () => null)

  // the party happens at night
  function setParty(on: boolean) {
    if (on) {
      preferenceBefore.value = colorMode.preference
      colorMode.preference = 'dark'
    }
    else if (preferenceBefore.value) {
      colorMode.preference = preferenceBefore.value
      preferenceBefore.value = null
    }
    partyMode.value = on
  }

  async function hyperjump(trigger?: EventTarget | null) {
    if (jumping.value)
      return
    const origin = trigger instanceof Element
      ? trigger
      : null
    const entering = !partyMode.value

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (reduced || !ctx) {
      setParty(entering)
      return
    }

    jumping.value = true
    // streaks and flashes are soft: 1.5x is visually identical and far cheaper full-screen
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    const W = window.innerWidth
    const H = window.innerHeight
    canvas.width = W * dpr
    canvas.height = H * dpr
    canvas.setAttribute('aria-hidden', 'true')
    Object.assign(canvas.style, {
      position: 'fixed',
      inset: '0',
      width: '100vw',
      height: '100vh',
      zIndex: '2147483646',
      pointerEvents: 'none',
    })
    document.body.appendChild(canvas)
    ctx.scale(dpr, dpr)

    let [ox, oy] = centerOf(origin)
    const maxR = Math.hypot(Math.max(ox, W - ox), Math.max(oy, H - oy)) + 40
    const focal = Math.max(W, H) * 0.45

    const count = Math.round(Math.min(700, (W * H) / 2200))
    const stars: Star[] = Array.from({ length: count }, () => {
      const z = Math.random()
      return {
        x: (Math.random() - 0.5) * 2.4,
        y: (Math.random() - 0.5) * 2.4,
        z,
        pz: z,
        hue: Math.floor(Math.random() * STAR_COLORS.length),
      }
    })

    const DEPTHS = [0.2, 0.575, 0.875]
    const buckets: number[][] = Array.from({ length: STAR_COLORS.length * DEPTHS.length }, () => [])

    const DURATION = entering ? 1350 : 1050
    const SWITCH_AT = entering ? 860 : 300
    let switched = false
    const t0 = performance.now()
    let last = t0

    function drawStars(dt: number, speed: number, alpha: number, clipR: number) {
      ctx!.save()
      ctx!.beginPath()
      ctx!.arc(ox, oy, Math.max(clipR, 0.01), 0, Math.PI * 2)
      ctx!.clip()
      ctx!.globalCompositeOperation = 'lighter'
      ctx!.lineCap = 'round'
      // batch streaks by color and depth: 12 strokes per frame instead of one per star
      for (const bucket of buckets)
        bucket.length = 0
      for (const s of stars) {
        s.pz = s.z
        s.z -= speed * dt
        // respawn: far plane when flying in, near plane when flying back out
        if (s.z <= 0.02) {
          s.z = 1
          s.pz = 1
          s.x = (Math.random() - 0.5) * 2.4
          s.y = (Math.random() - 0.5) * 2.4
        }
        else if (s.z > 1) {
          s.z = 0.03 + Math.random() * 0.1
          s.pz = s.z
          s.x = (Math.random() - 0.5) * 2.4
          s.y = (Math.random() - 0.5) * 2.4
        }
        // streak length follows speed; clamp so slow stars are still dots
        const tail = Math.min(s.pz, s.z + Math.abs(speed) * 0.045)
        const depth = 1 - s.z
        const layer = depth < 0.4
          ? 0
          : depth < 0.75
            ? 1
            : 2
        buckets[s.hue * DEPTHS.length + layer]!.push(
          ox + (s.x / tail) * focal,
          oy + (s.y / tail) * focal,
          ox + (s.x / s.z) * focal,
          oy + (s.y / s.z) * focal,
        )
      }
      buckets.forEach((pts, i) => {
        if (!pts.length)
          return
        const depth = DEPTHS[i % DEPTHS.length]!
        ctx!.strokeStyle = STAR_COLORS[Math.floor(i / DEPTHS.length)]!
        ctx!.globalAlpha = alpha * (0.25 + 0.75 * depth)
        ctx!.lineWidth = 0.6 + depth * 2.4
        ctx!.beginPath()
        for (let j = 0; j < pts.length; j += 4) {
          ctx!.moveTo(pts[j]!, pts[j + 1]!)
          ctx!.lineTo(pts[j + 2]!, pts[j + 3]!)
        }
        ctx!.stroke()
      })
      ctx!.restore()
    }

    function portal(r: number, alpha = 1) {
      if (r <= 0)
        return
      const g = ctx!.createRadialGradient(ox, oy, 0, ox, oy, r)
      g.addColorStop(0, '#2a0a1d')
      g.addColorStop(0.7, SKY)
      g.addColorStop(1, SKY)
      ctx!.globalAlpha = alpha
      ctx!.fillStyle = g
      ctx!.beginPath()
      ctx!.arc(ox, oy, r, 0, Math.PI * 2)
      ctx!.fill()
      // hot pink event horizon: a wide soft stroke under a crisp one (shadowBlur is far too slow full-screen)
      ctx!.strokeStyle = '#F58499'
      ctx!.globalAlpha = alpha * 0.22
      ctx!.lineWidth = 18
      ctx!.stroke()
      ctx!.strokeStyle = '#E6375A'
      ctx!.globalAlpha = alpha * 0.9
      ctx!.lineWidth = 3
      ctx!.stroke()
      ctx!.globalAlpha = 1
    }

    function flash(alpha: number) {
      if (alpha <= 0)
        return
      const g = ctx!.createRadialGradient(ox, oy, 0, ox, oy, maxR)
      g.addColorStop(0, '#ffffff')
      g.addColorStop(0.35, '#FEDCE2')
      g.addColorStop(1, '#F58499')
      ctx!.globalAlpha = alpha
      ctx!.fillStyle = g
      ctx!.fillRect(0, 0, W, H)
      ctx!.globalAlpha = 1
    }

    async function flip() {
      switched = true
      setParty(entering)
      await nextTick()
      // the trigger may have moved (party mode changes the layout); follow it home
      if (!entering && origin?.isConnected)
        [ox, oy] = centerOf(origin)
    }

    await new Promise<void>((resolve) => {
      function frame(now: number) {
        const t = now - t0
        const dt = Math.min((now - last) / 1000, 1 / 20)
        last = now
        ctx!.clearRect(0, 0, W, H)

        if (entering) {
          // 0–420 portal opens · 120–900 stars accelerate · 700–900 flash builds · 900+ flash clears
          const open = easeInOutCubic(span(t, 0, 420))
          const r = open * maxR
          const speed = 0.08 + easeInCubic(span(t, 120, 860)) * 3.2
          if (t < SWITCH_AT + 40) {
            portal(r)
            drawStars(dt, speed, span(t, 80, 260), r)
          }
          const build = easeInCubic(span(t, 640, SWITCH_AT))
          const fade = 1 - easeOutExpo(span(t, SWITCH_AT + 60, DURATION))
          flash(t < SWITCH_AT + 60
            ? build
            : fade)
        }
        else {
          // 0–300 sky fades in over everything · stars stream back toward the trigger · 300+ portal closes into it
          const cover = easeInOutCubic(span(t, 0, SWITCH_AT))
          const close = easeInOutCubic(span(t, SWITCH_AT + 80, DURATION - 120))
          const r = (1 - close) * maxR
          const speed = -(0.4 + (1 - span(t, SWITCH_AT, DURATION)) * 1.6)
          if (t < SWITCH_AT + 80) {
            ctx!.globalAlpha = cover
            ctx!.fillStyle = SKY
            ctx!.fillRect(0, 0, W, H)
            ctx!.globalAlpha = 1
            drawStars(dt, speed, cover, maxR)
          }
          else {
            portal(r)
            drawStars(dt, speed, 1, r)
            // a last spark where the portal seals
            const spark = span(t, DURATION - 220, DURATION - 60)
            if (spark > 0 && spark < 1) {
              ctx!.globalAlpha = Math.sin(spark * Math.PI)
              ctx!.fillStyle = '#FEDCE2'
              ctx!.beginPath()
              ctx!.arc(ox, oy, 4 + 10 * Math.sin(spark * Math.PI), 0, Math.PI * 2)
              ctx!.fill()
              ctx!.globalAlpha = 1
            }
          }
        }

        if (!switched && t >= SWITCH_AT)
          flip()
        if (t < DURATION)
          requestAnimationFrame(frame)
        else resolve()
      }
      requestAnimationFrame(frame)
    })

    if (!switched)
      setParty(entering)
    canvas.remove()
    jumping.value = false
  }

  return { hyperjump, jumping }
}
