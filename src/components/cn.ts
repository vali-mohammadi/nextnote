export type ClassValue = string | number | null | undefined | false

/**
 * Joins class names, dropping anything falsy.
 *
 * Deliberately NOT `clsx` + `tailwind-merge` — both would be new dependencies,
 * and the brief requires the user's sign-off for anything it doesn't imply.
 * The consequence: conflicting utilities are resolved by CSS source order, not
 * by last-wins semantics. Every primitive therefore places its own base classes
 * FIRST and the caller's `className` LAST, so a caller override at least sits
 * later in the class attribute. For a genuine conflict (e.g. overriding
 * `max-w-page`), pass the variant prop instead of fighting it with a class.
 */
export function cn(...values: ClassValue[]): string {
  return values.filter(Boolean).join(' ')
}
