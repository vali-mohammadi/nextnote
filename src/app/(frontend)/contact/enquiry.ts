/**
 * The contract between the contact form and its server action.
 *
 * Separate from `actions.ts` because a `'use server'` module may export **async functions
 * only** — a `const` in there is a build error, and the initial `useActionState` value has
 * to be a value. Types would have been erased and allowed either way; keeping them here
 * with the constant puts the whole shape in one place.
 */

/** The fields the form posts. `company` is the only optional one. */
export type EnquiryField = 'company' | 'email' | 'message' | 'name'

export type EnquiryValues = Record<EnquiryField, string>

export type EnquiryState =
  | {
      /** Field-level messages, rendered next to the input that produced them. */
      errors: Partial<Record<EnquiryField, string>>
      /** The one-line summary above the form. */
      message: string
      status: 'error'
      /** Echoed back so a rejected submission does not lose what was typed. */
      values: EnquiryValues
    }
  | { status: 'idle' }
  | { name: string; status: 'success' }

/** `useActionState`'s starting point: nothing submitted, nothing to say. */
export const IDLE_ENQUIRY: EnquiryState = { status: 'idle' }

/**
 * Length ceilings, shared so the browser's `maxLength` hint and the server's rejection
 * cannot disagree. The server is the authority; these are the numbers it enforces.
 */
export const ENQUIRY_LIMITS = {
  company: 120,
  email: 200,
  message: 4000,
  name: 120,
} as const satisfies Record<EnquiryField, number>

/** A message shorter than this is not a brief. */
export const MESSAGE_MINIMUM = 10
