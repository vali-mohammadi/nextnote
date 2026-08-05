/**
 * The class list for a long-form rich-text body — post `content`, case-study `body`,
 * service `body` — passed to the existing `<RichText>` component from `@/blocks`.
 *
 * ---------------------------------------------------------------------------
 * WHAT `prose` IS AND IS NOT DOING HERE — read before "simplifying" this
 * ---------------------------------------------------------------------------
 * `@tailwindcss/typography` is attached in `globals.css` and **tuned to the Halyard
 * `@theme` tokens** there (`--tw-prose-*`), so none of its stock slate-on-white defaults
 * ship. It is not a second styling system: it is the same palette, applied to the long
 * tail of elements nobody hand-wrote rules for — tables, figures and captions, `<dl>`,
 * `<kbd>`, `<pre>`, `h1`, `h5`/`h6`, `lead`.
 *
 * `<RichText>` also applies its own hand-written prose constant, whose arbitrary
 * descendant variants (`[&_p]:mt-4`) carry specificity `(0,1,1)` against the plugin's
 * `:where()`-wrapped `(0,1,0)`. So for the dozen elements that constant covers, the
 * hand-written rules still win.
 *
 * ⚠️ This docblock used to call that constant "a stopgap" and "a one-line follow-up",
 * on the assumption that both systems encode the same tokens and the page looks the same
 * either way. **Ticket 17 measured it and that was wrong.** With `getComputedStyle` across
 * 21 properties against the built CSS, **all thirteen element types differ** — body
 * line-height 26.4 → 28px, `h2` loses its `--text-h2` clamp, the blockquote rule goes
 * 1px → 4px, inline `code` loses its chip entirely. And `TwoColumnText`/`Faq` pass no
 * `prose` class at all, so for them the constant is the only prose styling there is.
 * It is load-bearing, not duplication. The full measurement is in `src/blocks/RichText.tsx`;
 * do not delete it, and do not re-open this on the strength of "they look the same".
 *
 * `max-w-none` turns off the plugin's `65ch`: the site already has exactly one prose
 * measure (`--container-measure`, 42rem, via `<Measure>`), and two competing measures is
 * worse than either.
 */
export const LONG_FORM = 'prose max-w-none'
