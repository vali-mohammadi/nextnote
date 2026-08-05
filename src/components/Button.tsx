import NextLink from 'next/link'
import React from 'react'

import { cn } from './cn'

export type ButtonVariant = 'accent' | 'ghost' | 'nav' | 'quiet'
export type ButtonSize = 'md' | 'sm'

const BASE = 'inline-flex items-center justify-center gap-2 text-small transition-colors'

const VARIANT: Record<ButtonVariant, string> = {
  /**
   * The pill. `text-ink-950` on the red fill is deliberate and counterintuitive:
   * dark-on-signal measures 5.58:1 and PASSES AA, white-on-signal measures
   * 3.18:1 and FAILS. Never "fix" this to white text.
   */
  accent:
    'rounded-full bg-signal font-medium text-ink-950 hover:bg-signal-hi active:bg-signal-lo',
  /** The outlined pill: hairline border that lifts to `faint` on hover. */
  ghost: 'rounded-full border border-ink-700 text-paper hover:border-faint',
  /** Not a pill — a recessive nav/footer link that comes forward on hover. */
  nav: 'text-muted hover:text-paper',
  /** Not a pill — the inline accented text link (header CTA, "All work →"). */
  quiet: 'text-signal hover:text-signal-hi',
}

/** `nav` and `quiet` are text, not pills, so they take no padding. */
const UNPADDED: ReadonlySet<ButtonVariant> = new Set<ButtonVariant>(['nav', 'quiet'])

const SIZE: Record<ButtonSize, string> = {
  md: 'px-8 py-4',
  sm: 'px-5 py-2.5',
}

/**
 * The shared class string, exported so a one-off element (a form `<input
 * type="submit">`, say) can wear the same treatment without faking a Button.
 */
export function buttonClassName({
  className,
  size = 'md',
  variant = 'accent',
}: {
  className?: string
  size?: ButtonSize
  variant?: ButtonVariant
} = {}): string {
  return cn(BASE, VARIANT[variant], !UNPADDED.has(variant) && SIZE[size], className)
}

/* ----------------------------------------------------------------- Button -- */

export type ButtonProps = {
  children?: React.ReactNode
  className?: string
  disabled?: boolean
  /** Default `md`. Ignored by `nav`/`quiet`, which carry no padding. */
  size?: ButtonSize
  type?: 'button' | 'reset' | 'submit'
  /** Default `accent`. */
  variant?: ButtonVariant
}

/**
 * A real `<button>`, for things that act rather than navigate.
 *
 * Server component: no `onClick`. Anything needing a handler wraps this in its
 * own `"use client"` component — the primitive stays out of the client bundle.
 *
 * Full-width-then-auto is layout, not identity: pass `className="w-full sm:w-auto"`.
 */
export function Button({
  children,
  className,
  disabled,
  size = 'md',
  type = 'button',
  variant = 'accent',
}: ButtonProps) {
  return (
    <button
      className={cn(
        buttonClassName({ size, variant }),
        disabled && 'cursor-not-allowed opacity-50',
        className,
      )}
      disabled={disabled}
      type={type}
    >
      {children}
    </button>
  )
}

/* ------------------------------------------------------------------- Link -- */

export type LinkProps = {
  children?: React.ReactNode
  className?: string
  /**
   * Force a plain `<a>`. Set automatically for absolute URLs, `mailto:`, `tel:`
   * and bare fragments. Also set it manually for `/admin`: that route lives in
   * the other root layout, and a plain anchor guarantees the full document load
   * which keeps the frontend stylesheet from being carried across.
   */
  external?: boolean
  href: string
  /** Only used when a plain `<a>` is rendered. */
  rel?: string
  /** Default `md`. */
  size?: ButtonSize
  /** Only used when a plain `<a>` is rendered. */
  target?: string
  /** Default `quiet` — the common case for a link is text, not a pill. */
  variant?: ButtonVariant
}

const isPlainAnchor = (href: string): boolean =>
  /^(https?:)?\/\//.test(href) || /^(mailto|tel):/.test(href) || href.startsWith('#')

/**
 * A navigation link wearing the same three treatments as <Button>.
 *
 * Uses `next/link` for in-app paths and a plain `<a>` for anything that leaves
 * the app (or for `/admin`, via `external`).
 */
export function Link({
  children,
  className,
  external,
  href,
  rel,
  size = 'md',
  target,
  variant = 'quiet',
}: LinkProps) {
  const classes = buttonClassName({ className, size, variant })

  if (external || isPlainAnchor(href)) {
    return (
      <a
        className={classes}
        href={href}
        rel={rel ?? (target === '_blank' ? 'noopener noreferrer' : undefined)}
        target={target}
      >
        {children}
      </a>
    )
  }

  return (
    <NextLink className={classes} href={href}>
      {children}
    </NextLink>
  )
}
