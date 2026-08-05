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
 * hand-written rules still win — and they already encode the same tokens, so the page
 * looks the same either way. That constant is a stopgap its own docblock marks for
 * replacement now the plugin is approved; `src/blocks/**` is not this ticket's to edit,
 * so the replacement is left as a one-line follow-up rather than done here.
 *
 * `max-w-none` turns off the plugin's `65ch`: the site already has exactly one prose
 * measure (`--container-measure`, 42rem, via `<Measure>`), and two competing measures is
 * worse than either.
 */
export const LONG_FORM = 'prose max-w-none'
