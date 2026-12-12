'use client'

import React, { useEffect, useRef, useState } from 'react'

/**
 * The fixed, full-bleed film behind every page. It never plays on its own: the
 * page's scroll position is the playhead, smoothed with a lerp so the motion
 * feels weighted rather than jumpy.
 *
 * Two paths, best first:
 *   1. Frame cache. A hidden copy of the video is stepped through once, up to
 *      90 frames are kept as bitmaps (960px wide at most), and the canvas draws
 *      the one that matches the scroll. This is the smooth path.
 *   2. Seeking. Until the cache is ready (or if it cannot be built) the visible
 *      <video> is seeked to the matching time instead.
 *
 * A scrim sits over the film and thickens once the reader is past the first
 * screen, so long copy stays readable; it thins again on the last screen, where
 * the closing call to action sits over the final frames.
 *
 * If the film cannot load at all the page keeps its dark gradient and loses
 * nothing but the picture.
 */

const SOURCE =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260729_102822_0e6c87e8-c141-4744-bf32-ad30db296371.mp4'

const SMOOTHING = 0.12
const MAX_FRAMES = 90
const MAX_WIDTH = 960

const clamp = (value: number): number => Math.min(1, Math.max(0, value))

/** `object-fit: cover`, by hand, for a canvas. */
function cover(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  width: number,
  height: number,
) {
  const scale = Math.max(width / sourceWidth, height / sourceHeight)
  const w = sourceWidth * scale
  const h = sourceHeight * scale

  ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h)
}

const seekTo = (video: HTMLVideoElement, time: number): Promise<void> =>
  new Promise((resolve) => {
    const done = () => {
      video.removeEventListener('seeked', done)
      resolve()
    }

    video.addEventListener('seeked', done)
    video.currentTime = time
  })

export function Backdrop() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const scrimRef = useRef<HTMLDivElement>(null)
  const [hasFrame, setHasFrame] = useState(false)
  const [cached, setCached] = useState(false)

  useEffect(() => {
    const video = videoRef.current
    const canvas = canvasRef.current
    const scrim = scrimRef.current
    const ctx = canvas?.getContext('2d')

    if (!video || !canvas || !scrim || !ctx) return

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const frames: ImageBitmap[] = []
    let ready = false
    let cancelled = false
    let smoothed = 0
    let raf = 0
    let width = 0
    let height = 0

    const range = () => document.documentElement.scrollHeight - window.innerHeight
    const target = () => (range() > 0 ? clamp(window.scrollY / range()) : 0)

    const paint = () => {
      // The scrim: light on the first and last screens, heavier in between.
      const enter = clamp(window.scrollY / (window.innerHeight * 0.7))
      const exit = clamp((range() - window.scrollY) / (window.innerHeight * 0.8))

      scrim.style.opacity = String(0.42 + 0.4 * Math.min(enter, exit))

      if (ready && frames.length > 0) {
        const frame = frames[Math.round(smoothed * (frames.length - 1))]

        if (frame) cover(ctx, frame, frame.width, frame.height, width, height)

        return
      }

      if (video.duration && video.readyState >= 1) {
        const time = smoothed * (video.duration - 0.05)

        if (Math.abs(video.currentTime - time) > 0.04) video.currentTime = time
      }
    }

    const tick = () => {
      const goal = target()

      smoothed = reduce ? goal : smoothed + (goal - smoothed) * SMOOTHING
      paint()
      raf = !reduce && Math.abs(goal - smoothed) > 0.0005 ? requestAnimationFrame(tick) : 0
    }

    const wake = () => {
      if (!raf) raf = requestAnimationFrame(tick)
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

    /** Step a hidden copy of the film once and keep its frames. */
    const buildCache = async () => {
      await new Promise((resolve) => setTimeout(resolve, 300))

      const source = document.createElement('video')

      source.muted = true
      source.playsInline = true
      source.preload = 'auto'
      source.src = SOURCE

      await new Promise<void>((resolve, reject) => {
        source.addEventListener('loadeddata', () => resolve(), { once: true })
        source.addEventListener('error', () => reject(new Error('film failed to load')), {
          once: true,
        })
      })

      const count = Math.min(MAX_FRAMES, Math.max(24, Math.round(source.duration * 12)))
      const scale = Math.min(1, MAX_WIDTH / source.videoWidth)
      const options = {
        resizeHeight: Math.round(source.videoHeight * scale),
        resizeQuality: 'high' as const,
        resizeWidth: Math.round(source.videoWidth * scale),
      }

      for (let i = 0; i < count; i += 1) {
        if (cancelled) return

        await seekTo(source, (i / (count - 1)) * (source.duration - 0.05))
        frames.push(await createImageBitmap(source, options))
      }

      if (cancelled) return

      ready = true
      setCached(true)
      paint()
    }

    const onFrame = () => {
      setHasFrame(true)
      paint()
      buildCache().catch(() => {
        /* The seeking path keeps working; nothing to recover. */
      })
    }

    smoothed = target()
    resize()

    if (video.readyState >= 2) onFrame()
    else video.addEventListener('loadeddata', onFrame, { once: true })

    window.addEventListener('scroll', wake, { passive: true })
    window.addEventListener('resize', resize)

    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      video.removeEventListener('loadeddata', onFrame)
      window.removeEventListener('scroll', wake)
      window.removeEventListener('resize', resize)
      frames.forEach((frame) => frame.close())
    }
  }, [])

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-linear-to-b from-[#232b36] to-ink-950"
    >
      <video
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${hasFrame && !cached ? 'opacity-100' : 'opacity-0'}`}
        muted
        playsInline
        preload="auto"
        ref={videoRef}
        src={SOURCE}
      />
      <canvas
        className={`absolute inset-0 h-full w-full transition-opacity duration-500 ${cached ? 'opacity-100' : 'opacity-0'}`}
        ref={canvasRef}
      />
      <div className="absolute inset-0 bg-ink-950" ref={scrimRef} style={{ opacity: 0.42 }} />
    </div>
  )
}
