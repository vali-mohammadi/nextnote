'use client'

import React, { useActionState, useEffect, useRef, useState } from 'react'

import { buttonClassName, cn } from '@/components'

import { submitEnquiry } from './actions'
import {
  ENQUIRY_LIMITS,
  type EnquiryField,
  type EnquiryState,
  IDLE_ENQUIRY,
  MESSAGE_MINIMUM,
} from './enquiry'

/**
 * The site's ONE interactive surface, and the only client component outside
 * `src/blocks/TestimonialSlider/Carousel.tsx` and `<Reveal>`.
 *
 * `useActionState` needs a client component, so this file is `"use client"` — but the scope
 * stops at the form: everything around it on `/contact` is the page's blocks, rendered on
 * the server. It imports only `buttonClassName`/`cn` from the design system (two pure
 * string helpers) rather than the `<Button>`/`<Link>` primitives, so no icon set and no
 * `next/link` follow it into the client bundle.
 *
 * ---------------------------------------------------------------------------
 * PROGRESSIVE ENHANCEMENT
 * ---------------------------------------------------------------------------
 * The `<form action={…}>` is a real server action, so this works with JavaScript disabled:
 * the browser posts the form, the action runs, the page re-renders with the returned state.
 * `useActionState` adds the pending state and keeps the typed values on a rejection; it
 * does not create the behaviour.
 *
 * ---------------------------------------------------------------------------
 * HOW THE STATES FEEL (ticket 06) — all numbers are the @theme motion tokens
 * ---------------------------------------------------------------------------
 * - PENDING: the submit pill dims, the cursor says progress, and the label cross-fades
 *   "Send it" → "Sending…" inside a one-cell grid so the pill never changes width
 *   mid-submit. A visually-hidden live region says the same thing to a screen reader.
 * - ERROR: the summary is wrapped in a permanently-mounted `aria-live="polite"` region —
 *   a live region only announces content that CHANGES inside it, so the region must exist
 *   before the message does. The summary is keyed per submission, so a second rejection
 *   re-runs its entrance (fade + rise on `--reveal-distance`) and re-announces even when
 *   the message text is identical. Field errors stay wired to their inputs with
 *   `aria-invalid` + `aria-describedby`.
 * - SUCCESS: a designed panel (eyebrow, display-face thanks, the promise, a way to add
 *   more) that rises in on the same tokens and TAKES FOCUS — the submit button it
 *   replaced is gone, so focus would otherwise fall back to <body> and a keyboard or
 *   screen-reader user would be left nowhere.
 *
 * Every translate here rides `--reveal-distance` and every duration/curve is a token, so
 * `prefers-reduced-motion` collapses all of it to plain fades structurally — see the
 * motion contract in ticket 02.
 */
export function EnquiryForm() {
  const [state, action, pending] = useActionState<EnquiryState, FormData>(
    submitEnquiry,
    IDLE_ENQUIRY,
  )

  /**
   * One key per action result: `useActionState` hands back a fresh state object each
   * submission, so a reference change means "a new answer arrived". Keying the summary on
   * it remounts the node — which is what makes a repeated identical rejection re-announce
   * and re-enter. The set-during-render is React's sanctioned "adjust state when a prop
   * changes" pattern (the render restarts immediately, before any DOM work), used here
   * because the ref version of the same bookkeeping is a `react-hooks/refs` lint error.
   */
  const [submission, setSubmission] = useState<{ key: number; state: EnquiryState }>({
    key: 0,
    state,
  })

  if (submission.state !== state) {
    setSubmission({ key: submission.key + 1, state })
  }

  if (state.status === 'success') {
    return <SuccessPanel name={state.name} />
  }

  const errors = state.status === 'error' ? state.errors : {}
  const values = state.status === 'error' ? state.values : null

  return (
    <form action={action} className="grid gap-6">
      {/* The live region exists from first render — see the docblock. */}
      <div aria-live="polite">
        {state.status === 'error' ? (
          <ErrorSummary key={submission.key} message={state.message} />
        ) : null}
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <Field
          autoComplete="name"
          error={errors.name}
          label="Your name"
          name="name"
          required
          value={values?.name}
        />
        <Field
          autoComplete="email"
          error={errors.email}
          label="Email"
          name="email"
          required
          type="email"
          value={values?.email}
        />
      </div>

      <Field
        autoComplete="organization"
        error={errors.company}
        hint="Optional."
        label="Company"
        name="company"
        value={values?.company}
      />

      <Field
        error={errors.message}
        hint={`What isn't landing? ${MESSAGE_MINIMUM} characters is enough to start.`}
        label="What is the problem?"
        name="message"
        required
        rows={7}
        value={values?.message}
      />

      <div className="flex flex-col items-start gap-4 xs:flex-row xs:items-center">
        {/* A real <button>, wearing the design system's accent pill through the exported
            class helper — `buttonClassName` exists for exactly this case. */}
        <button
          className={cn(
            buttonClassName({ variant: 'accent' }),
            'w-full justify-center xs:w-auto',
            pending && 'cursor-progress opacity-60',
          )}
          disabled={pending}
          type="submit"
        >
          {/* Both labels share one grid cell: the pill keeps the width of the wider one,
              so nothing reflows when they cross-fade at the fast token. `aria-hidden`
              flips with them so assistive tech reads exactly one. */}
          <span className="grid justify-items-center">
            <span
              aria-hidden={pending}
              className={cn(
                'col-start-1 row-start-1 transition-opacity duration-fast',
                pending && 'opacity-0',
              )}
            >
              Send it
            </span>
            <span
              aria-hidden={!pending}
              className={cn(
                'col-start-1 row-start-1 transition-opacity duration-fast',
                !pending && 'opacity-0',
              )}
            >
              Sending&hellip;
            </span>
          </span>
        </button>

        <p className="text-small text-faint">
          No newsletter, no CRM sequence. It lands in the studio inbox.
        </p>
      </div>

      {/* The pending state, said out loud. Visually the button already says it. */}
      <p aria-live="polite" className="sr-only">
        {pending ? 'Sending your enquiry.' : ''}
      </p>
    </form>
  )
}

/* ----------------------------------------------------------- entrance flip -- */

/**
 * `false` on the mounting render, `true` one frame later — the two-phase flip that lets a
 * freshly-mounted element transition in with plain Tailwind utilities. The rAF guarantees
 * the hidden state is committed and painted before the shown state lands; without it the
 * browser may coalesce both into one style resolution and skip the transition.
 */
function useEntered(): boolean {
  const [entered, setEntered] = useState(false)

  useEffect(() => {
    const frame = requestAnimationFrame(() => setEntered(true))

    return () => cancelAnimationFrame(frame)
  }, [])

  return entered
}

/** Shared by the summary and the success panel: fade + rise on the motion tokens. */
const ENTRANCE = 'transition-[opacity,translate] duration-base ease-out'
const ENTRANCE_FROM = 'translate-y-(--reveal-distance) opacity-0'

/* ------------------------------------------------------------ error summary -- */

function ErrorSummary({ message }: { message: string }) {
  const entered = useEntered()

  return (
    <p
      className={cn(
        'border-l-2 border-signal bg-ink-850 px-5 py-4 text-small text-paper',
        ENTRANCE,
        !entered && ENTRANCE_FROM,
      )}
    >
      {message}
    </p>
  )
}

/* ------------------------------------------------------------ success panel -- */

/**
 * The designed terminal state. `tabIndex={-1}` + the effect move focus here because the
 * control the visitor just used no longer exists; `role="status"` covers screen readers
 * that treat the focus move alone as silence.
 */
function SuccessPanel({ name }: { name: string }) {
  const entered = useEntered()
  const panelRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    panelRef.current?.focus()
  }, [])

  return (
    <div
      className={cn('rounded-2xl border border-ink-700 bg-ink-850 p-8 sm:p-10', ENTRANCE, !entered && ENTRANCE_FROM)}
      ref={panelRef}
      role="status"
      tabIndex={-1}
    >
      <p className="text-eyebrow text-signal uppercase">Received</p>
      <p className="mt-6 font-display text-h2 text-paper">Thank you, {name}.</p>
      <p className="mt-4 text-body text-muted">
        It is in. Someone here reads these every morning and you will get a real reply,
        usually within two working days — including if the answer is that we are not the
        right studio for it.
      </p>
      {/* `text-muted`, not `text-faint`: this line sits on the panel's ink-850, where
          faint measures 4.25:1 — under the AA floor for small text (ticket 08, M3).
          Muted is ≈6.6:1 on ink-850. Faint is only safe on ink-950. */}
      <p className="mt-8 text-small text-muted">
        Forgot something?{' '}
        <a
          className="text-signal transition-colors hover:text-signal-hi"
          href="mailto:hello@halyard.studio"
        >
          hello@halyard.studio
        </a>{' '}
        reaches the same inbox.
      </p>
    </div>
  )
}

/* -------------------------------------------------------------------- one field -- */

type FieldProps = {
  autoComplete?: string
  error?: string
  hint?: string
  label: string
  name: EnquiryField
  required?: boolean
  /** Present ⇒ a `<textarea>` with this many rows. Absent ⇒ an `<input>`. */
  rows?: number
  type?: 'email' | 'text'
  /** Echoed back after a rejection, so nothing typed is lost. */
  value?: string
}

/**
 * No `focus:outline-none` here (ticket 08, M5): an errored field already wears the signal
 * border at rest, so the border swap alone left rest and focused computed-identical —
 * a keyboard user sent back to fix a field got zero confirmation of where they were.
 * The fields wear the global 2px `:focus-visible` ring like every other stop, on top of
 * the ink-700 → signal border swap.
 */
const INPUT =
  'w-full rounded-lg border border-ink-700 bg-ink-900 px-4 py-3 text-body text-paper transition-colors placeholder:text-faint hover:border-faint focus:border-signal'

function Field({
  autoComplete,
  error,
  hint,
  label,
  name,
  required,
  rows,
  type = 'text',
  value,
}: FieldProps) {
  const describedBy = [error ? `${name}-error` : null, hint ? `${name}-hint` : null]
    .filter(Boolean)
    .join(' ')

  const shared = {
    'aria-describedby': describedBy.length > 0 ? describedBy : undefined,
    'aria-invalid': error ? true : undefined,
    autoComplete,
    className: cn(INPUT, error && 'border-signal'),
    defaultValue: value,
    id: name,
    maxLength: ENQUIRY_LIMITS[name],
    name,
    required,
  }

  return (
    <div>
      <label className="text-eyebrow text-faint uppercase" htmlFor={name}>
        {label}
      </label>

      {rows === undefined ? (
        <input {...shared} className={cn('mt-3', shared.className)} type={type} />
      ) : (
        <textarea {...shared} className={cn('mt-3 resize-y', shared.className)} rows={rows} />
      )}

      {hint ? (
        <p className="mt-2 text-small text-faint" id={`${name}-hint`}>
          {hint}
        </p>
      ) : null}

      {error ? (
        <p className="mt-2 text-small text-signal" id={`${name}-error`}>
          {error}
        </p>
      ) : null}
    </div>
  )
}
