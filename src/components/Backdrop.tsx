'use client'

import React, { useEffect, useRef } from 'react'

/**
 * The fixed, full-bleed scene behind every page. It is drawn on a canvas and it
 * moves only when the page scrolls: hanging cables with warm tips gather into a
 * sphere with a glowing core as the reader goes down the page. Nothing loops.
 *
 * It is generated, not a video, so there is no media file to host or license.
 * Scroll progress is smoothed with a lerp (0.12 per frame) and the loop stops
 * as soon as the scene has caught up, so an idle page costs nothing.
 */

const CABLES = 26
const POINTS = 22
const BOKEH = 34
const SMOOTHING = 0.12

/** Deterministic pseudo-random in [0, 1): the scene must look the same on every load. */
const rand = (seed: number): number => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453

  return x - Math.floor(x)
}

const ease = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

function draw(ctx: CanvasRenderingContext2D, width: number, height: number, progress: number) {
  const t = ease(progress)
  const unit = Math.min(width, height)

  // Mist: a cool blue-grey field that warms slightly as the core lights up.
  const mist = ctx.createLinearGradient(0, 0, 0, height)
  mist.addColorStop(0, '#27313d')
  mist.addColorStop(0.55, '#161b23')
  mist.addColorStop(1, '#0a0a0a')
  ctx.fillStyle = mist
  ctx.fillRect(0, 0, width, height)

  const cx = width * (0.74 - 0.04 * t)
  const cy = height * (0.46 + 0.04 * t)
  const radius = unit * 0.27

  const haze = ctx.createRadialGradient(cx, cy, 0, cx, cy, unit * 0.9)
  haze.addColorStop(0, `rgba(150, 170, 195, ${0.22 + 0.08 * t})`)
  haze.addColorStop(1, 'rgba(150, 170, 195, 0)')
  ctx.fillStyle = haze
  ctx.fillRect(0, 0, width, height)

  // Bokeh behind the cables, drifting up with the scroll.
  for (let i = 0; i < BOKEH; i += 1) {
    const depth = 0.3 + rand(i + 900) * 0.7
    const x = rand(i + 500) * width
    const y = (((rand(i + 700) - progress * depth * 0.6) % 1) + 1) % 1 * height
    const r = unit * (0.004 + rand(i + 300) * 0.016) * depth
    const dot = ctx.createRadialGradient(x, y, 0, x, y, r)
    dot.addColorStop(0, `rgba(255, 236, 200, ${0.5 * depth})`)
    dot.addColorStop(1, 'rgba(255, 236, 200, 0)')
    ctx.fillStyle = dot
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }

  // The core: nothing at the top of the page, a warm light at the bottom.
  if (t > 0.02) {
    const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 1.25)
    core.addColorStop(0, `rgba(255, 170, 80, ${0.75 * t})`)
    core.addColorStop(0.4, `rgba(255, 120, 40, ${0.28 * t})`)
    core.addColorStop(1, 'rgba(255, 120, 40, 0)')
    ctx.fillStyle = core
    ctx.beginPath()
    ctx.arc(cx, cy, radius * 1.25, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  for (let i = 0; i < CABLES; i += 1) {
    const a = rand(i + 1)
    const b = rand(i + 50)
    const c = rand(i + 100)

    // Hanging: a slightly swaying line from the top edge.
    const hangX = width * (0.46 + 0.52 * (i / (CABLES - 1))) + (a - 0.5) * unit * 0.05
    const hangLength = height * (0.3 + b * 0.5)
    const sway = (c - 0.5) * unit * 0.07

    // Gathered: one fold of the sphere, an ellipse tilted by its own angle.
    const tilt = a * Math.PI
    const squash = 0.25 + b * 0.75
    const start = c * Math.PI * 2
    const sweep = Math.PI * (1.1 + b * 0.8)

    ctx.beginPath()

    let tipX = 0
    let tipY = 0

    for (let j = 0; j < POINTS; j += 1) {
      const s = j / (POINTS - 1)

      const hx = hangX + sway * s * s
      const hy = hangLength * s - 4

      const angle = start + sweep * s
      const ex = Math.cos(angle) * radius
      const ey = Math.sin(angle) * radius * squash
      const sx = cx + ex * Math.cos(tilt) - ey * Math.sin(tilt)
      const sy = cy + ex * Math.sin(tilt) + ey * Math.cos(tilt)

      // Each cable leaves a little after the one before it.
      const local = Math.min(1, Math.max(0, t * 1.35 - a * 0.35))
      const k = ease(local)
      const x = hx + (sx - hx) * k
      const y = hy + (sy - hy) * k

      if (j === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)

      tipX = x
      tipY = y
    }

    // On a narrow screen the cables run behind the copy, so they are drawn fainter.
    ctx.strokeStyle = `rgba(240, 243, 248, ${(0.3 + b * 0.35) * (width < 640 ? 0.45 : 1)})`
    ctx.lineWidth = unit * (0.0035 + c * 0.0055)
    ctx.shadowColor = 'rgba(255, 255, 255, 0.35)'
    ctx.shadowBlur = unit * 0.012
    ctx.stroke()
    ctx.shadowBlur = 0

    const tipRadius = unit * 0.022
    const tip = ctx.createRadialGradient(tipX, tipY, 0, tipX, tipY, tipRadius)
    tip.addColorStop(0, 'rgba(255, 226, 150, 0.95)')
    tip.addColorStop(0.25, 'rgba(255, 190, 90, 0.55)')
    tip.addColorStop(1, 'rgba(255, 190, 90, 0)')
    ctx.fillStyle = tip
    ctx.beginPath()
    ctx.arc(tipX, tipY, tipRadius, 0, Math.PI * 2)
    ctx.fill()
  }

  // A veil so white type stays readable over the brightest parts.
  const veil = ctx.createLinearGradient(0, 0, 0, height)
  veil.addColorStop(0, 'rgba(10, 10, 10, 0.4)')
  veil.addColorStop(0.5, 'rgba(10, 10, 10, 0.3)')
  veil.addColorStop(1, 'rgba(10, 10, 10, 0.65)')
  ctx.fillStyle = veil
  ctx.fillRect(0, 0, width, height)

  // Copy runs down the left of every page, so that side is held darker.
  const side = ctx.createLinearGradient(0, 0, width, 0)
  side.addColorStop(0, 'rgba(10, 10, 10, 0.55)')
  side.addColorStop(0.6, 'rgba(10, 10, 10, 0)')
  ctx.fillStyle = side
  ctx.fillRect(0, 0, width, height)
}

export function Backdrop() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')

    if (!canvas || !ctx) return

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let smoothed = 0
    let frame = 0
    let width = 0
    let height = 0

    const target = (): number => {
      const range = document.documentElement.scrollHeight - window.innerHeight

      return range > 0 ? Math.min(1, Math.max(0, window.scrollY / range)) : 0
    }

    const paint = () => draw(ctx, width, height, smoothed)

    const tick = () => {
      const goal = target()

      smoothed = reduce ? goal : smoothed + (goal - smoothed) * SMOOTHING
      paint()

      if (!reduce && Math.abs(goal - smoothed) > 0.0005) frame = requestAnimationFrame(tick)
      else frame = 0
    }

    const wake = () => {
      if (!frame) frame = requestAnimationFrame(tick)
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)

      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      paint()
      wake()
    }

    smoothed = target()
    resize()
    window.addEventListener('scroll', wake, { passive: true })
    window.addEventListener('resize', resize)

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', wake)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-ink-950">
      <canvas className="h-full w-full" ref={ref} />
    </div>
  )
}
