'use server'

import configPromise from '@payload-config'
import { getPayload } from 'payload'

import {
  ENQUIRY_LIMITS,
  type EnquiryField,
  type EnquiryState,
  type EnquiryValues,
  MESSAGE_MINIMUM,
} from './enquiry'

/**
 * The contact form's server action — the only write the public performs on this site.
 *
 * ---------------------------------------------------------------------------
 * WHY THE VALIDATION IS HERE AND NOT (ONLY) IN THE BROWSER
 * ---------------------------------------------------------------------------
 * `required` and `type="email"` on the inputs are a courtesy to the person filling the
 * form in. They are not a control: a server action is a public HTTP endpoint, and anyone
 * can POST to it with `curl` and no browser involved. So every rule is enforced again
 * here, on values treated as untrusted strings until they pass.
 *
 * Three layers, deliberately:
 *   1. the browser's own hints (`required`, `type="email"`, `maxLength`) — instant feedback;
 *   2. this function — the real gate, and the one that produces the field-level messages;
 *   3. the collection itself (`required`, `type: 'email'`) — the backstop that would still
 *      reject a bad write if a future call site forgot step 2.
 *
 * `overrideAccess: false` is passed even though `enquiries.create` is `anyone`. It is what
 * makes the access rule *run at all* — with the Local API's `true` default, tightening
 * `create` later would silently not apply to this call site, which is the only one.
 *
 * No `revalidatePath` here, and ticket 14 must not add a hook to `enquiries`: no route
 * renders an enquiry, so there is no cached page for a submission to invalidate.
 */

/**
 * Good enough, and deliberately not RFC 5322: one `@`, something either side, a dot in the
 * domain. Anything stricter rejects real addresses; anything looser is not a check. The
 * collection's `email` field validates independently, so this is belt and braces.
 */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** `FormData` entries are `string | File`; anything that is not a string is not an answer. */
const field = (data: FormData, name: EnquiryField): string => {
  const value = data.get(name)

  return typeof value === 'string' ? value.trim() : ''
}

export async function submitEnquiry(
  _previous: EnquiryState,
  formData: FormData,
): Promise<EnquiryState> {
  const values: EnquiryValues = {
    company: field(formData, 'company'),
    email: field(formData, 'email'),
    message: field(formData, 'message'),
    name: field(formData, 'name'),
  }

  const errors: Partial<Record<EnquiryField, string>> = {}

  if (values.name.length === 0) {
    errors.name = 'We need something to call you.'
  } else if (values.name.length > ENQUIRY_LIMITS.name) {
    errors.name = `Please keep this under ${ENQUIRY_LIMITS.name} characters.`
  }

  if (values.email.length === 0) {
    errors.email = 'We need an address to reply to.'
  } else if (values.email.length > ENQUIRY_LIMITS.email || !EMAIL.test(values.email)) {
    errors.email = 'That does not look like an email address.'
  }

  if (values.company.length > ENQUIRY_LIMITS.company) {
    errors.company = `Please keep this under ${ENQUIRY_LIMITS.company} characters.`
  }

  if (values.message.length < MESSAGE_MINIMUM) {
    errors.message = `A sentence is plenty — at least ${MESSAGE_MINIMUM} characters.`
  } else if (values.message.length > ENQUIRY_LIMITS.message) {
    errors.message = `Please keep this under ${ENQUIRY_LIMITS.message} characters.`
  }

  if (Object.keys(errors).length > 0) {
    return {
      errors,
      message: 'That did not go through. Have a look at the fields below.',
      status: 'error',
      values,
    }
  }

  try {
    const payload = await getPayload({ config: configPromise })

    await payload.create({
      collection: 'enquiries',
      data: {
        email: values.email,
        message: values.message,
        name: values.name,
        // Stamped on the server: a browser-supplied timestamp is a browser-supplied
        // timestamp.
        submittedAt: new Date().toISOString(),
        ...(values.company.length > 0 ? { company: values.company } : {}),
      },
      // See the docblock. Required, not optional.
      overrideAccess: false,
      user: null,
    })
  } catch (error) {
    // The reason goes to the logs; the visitor gets something they can act on. Leaking a
    // Payload validation trace into the page would be both ugly and informative to the
    // wrong audience.
    console.error('[contact] enquiry create failed', error)

    return {
      errors: {},
      message:
        'Something broke on our side, which is embarrassing. Try again, or email hello@halyard.studio.',
      status: 'error',
      values,
    }
  }

  return { name: values.name, status: 'success' }
}
