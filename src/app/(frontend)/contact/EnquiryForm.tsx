'use client'

import React, { useActionState } from 'react'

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
 * `src/blocks/TestimonialSlider/Carousel.tsx`.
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
 * Field errors are wired with `aria-invalid` + `aria-describedby` so the message is read
 * out with the input rather than sitting next to it decoratively, and the summary is a
 * `role="status"` live region so a rejection is announced without moving focus.
 */
export function EnquiryForm() {
  const [state, action, pending] = useActionState<EnquiryState, FormData>(
    submitEnquiry,
    IDLE_ENQUIRY,
  )

  if (state.status === 'success') {
    return (
      <div className="border border-ink-700 bg-ink-850 p-8" role="status">
        <p className="font-display text-h2 text-paper">Thank you, {state.name}.</p>
        <p className="mt-4 text-body text-muted">
          It is in. Someone here reads these every morning and you will get a real reply,
          usually within two working days — including if the answer is that we are not the
          right studio for it.
        </p>
      </div>
    )
  }

  const errors = state.status === 'error' ? state.errors : {}
  const values = state.status === 'error' ? state.values : null

  return (
    <form action={action} className="grid gap-6">
      {state.status === 'error' ? (
        <p
          className="border-l-2 border-signal bg-ink-850 px-5 py-4 text-small text-paper"
          role="status"
        >
          {state.message}
        </p>
      ) : null}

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
          {pending ? 'Sending…' : 'Send it'}
        </button>

        <p className="text-small text-faint">
          No newsletter, no CRM sequence. It lands in the studio inbox.
        </p>
      </div>
    </form>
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

const INPUT =
  'w-full border border-ink-700 bg-ink-950 px-4 py-3 text-body text-paper transition-colors placeholder:text-faint hover:border-faint focus:border-signal focus:outline-none'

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
