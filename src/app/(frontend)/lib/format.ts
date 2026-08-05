/**
 * Post dates, formatted once for the whole site.
 *
 * `timeZone: 'UTC'` is not decoration: without it the same document renders "31 March" in
 * a build running in `Europe/Copenhagen` and "30 March" in one running in `America/…`,
 * which would make prerendered HTML disagree with an on-demand re-render of the same post.
 * `en-GB` matches the site's British English copy.
 */
const FORMATTER = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
  year: 'numeric',
})

export type FormattedDate = {
  /** For `<time dateTime>` — the machine-readable `YYYY-MM-DD`. */
  dateTime: string
  /** For humans — "14 March 2026". */
  label: string
}

/** `null` for a missing or unparseable date, so callers render nothing rather than "Invalid Date". */
export function formatDate(value: null | string | undefined): FormattedDate | null {
  if (!value) {
    return null
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return null
  }

  return {
    dateTime: date.toISOString().slice(0, 10),
    label: FORMATTER.format(date),
  }
}
