# The nine frontend routes

Type: task
Status: open
Blocked by: 11, 12
Parent: [Map: nextnote agency site](../map.md)

## Question

Nothing to decide — build the routes.

`/`, `/services`, `/services/[slug]`, `/work`, `/work/[slug]`, `/about`, `/blog`, `/blog/[slug]`, `/contact`.

1. **`/` is not hardcoded.** Look up the page with slug `home` and render `RenderBlocks` over its `layout`. A change in `/admin` must change the homepage. Same mechanism serves About, Services and Contact pages where the brief composes them from blocks.
2. Index routes (`/services`, `/work`, `/blog`) list their collections; detail routes fetch by slug and `notFound()` on a miss.
3. `/work/[slug]` renders the three result metrics with real hierarchy, plus related services.
4. `/about` uses `team`; testimonials surface via their block. **Note: there is deliberately no `team` block among the nine** — the brief's block list is explicit and excludes one. So `/about` is a hybrid: its `layout` blocks render as normal, and the team grid is rendered **directly from the `team` collection** by the route itself. Only the homepage is required to be *entirely* block-composed; About may mix. Without this, the five seeded team bios have nowhere to appear.
5. **Static rendering.** `generateStaticParams` on every dynamic route, and confirm each route is actually static in the build output rather than accidentally dynamic — the on-demand revalidation in the next ticket depends on it.
6. `generateMetadata` per route from the SEO group, with the agreed fallbacks.
7. Rich text: render Lexical JSON through a styled converter (see the map's fog note on renderer strategy — resolve it here if it hasn't graduated into its own ticket).
8. Typed throughout from `payload-types.ts`. **No `any`.**
9. `not-found` and `loading` states for the dynamic routes.

Verify every route renders with no console errors — verification gate 3.

## Carried in from research

- **Rich text styling is an open dependency question.** `@tailwindcss/typography` is the obvious way to style Lexical output, but it is not in the blank template and so needs the user's sign-off per the map's Notes (see the map's Dependency queue). Ask before installing; hand-written prose styles against the `@theme` tokens are the fallback.
- **No `export const dynamic` or `revalidate` on any route.** [Draft Mode + live preview wiring](03-research-draft-mode-live-preview.md) established that draft mode does *not* force dynamic rendering, so `generateStaticParams` plus on-demand `revalidatePath` is the whole story. Correspondingly, keep any `await headers()` **inside** an `if (isDraft)` branch — at top level it silently makes every route dynamic and quietly destroys the static build that gate 4 is meant to prove.
- **Never call `payload.find` without `overrideAccess: false`.** It defaults to `true`, which bypasses access control and leaks drafts. Thread the real `user` from `payload.auth()`. Ticket 10 measured this leak and wrote the required call shape as a docblock in `src/access/publishedOrAuthenticated.ts` — read it.

From [Design system and layout shell](12-task-design-system-layout-shell.md), resolved:

- **Your `Header`/`Footer` wiring is two literals.** `HEADER` and `FOOTER` in `src/app/(frontend)/layout.tsx`, both marked `TODO(ticket 13)`. No component file changes needed — replace the literals with real global fetches. Note the generated `footer` global uses `navItems` with `type: 'custom' | 'reference'`, so it is a real transform, not a pass-through.
- **`@tailwindcss/typography` is APPROVED by the user** — install it. On Tailwind v4 it attaches via a `@config` escape hatch (see how Payload's website template does it). **Tune it to the Halyard `@theme` tokens; do not ship its defaults** — its stock colours and measure will not match the dark palette. It is the only dependency you may add.

**Two additions to this ticket's scope, both decided directly by the user:**

- **`/contact` gets a real working form** that writes to a **new `enquiries` collection** via a server action, readable in `/admin`. You own creating that collection, since ticket 10 is closed. Fields: name, email, company (optional), message, plus a `submittedAt`. Access rules: **`create: anyone`** (the public submits it) but `read`/`update`/`delete` are **`authenticated` only** — reuse the helpers in `src/access/`. Do **not** add revalidation hooks to it, and do not enable drafts/versions on it. Run `generate:types` after adding it. This is an acknowledged one-collection scope widen beyond the brief.
- Validate the form server-side, not just in the browser, and make the success and error states real — this is the one interactive surface on the site.
- `src/app/(frontend)/page.tsx` was a temporary showcase that ticket 11 replaces with the real block-composed homepage; do not treat whatever is there as final.
- `Button`/`Link` has four variants (accent, ghost, quiet, nav). `cn` is a plain join, so pass variant props rather than overriding colour via `className`.

From [Block configs and the typed renderer contract](11-task-blocks-schema-renderer-contract.md), resolved — read `src/blocks/` before writing a route:

- **`src/blocks` is fully type-checked but has never been rendered.** Nothing imports it into a route yet, so **your first render is its first runtime exercise** — in particular the server→client `slides` prop on the testimonial carousel. Expect to find things `tsc` could not.
- **Fetch pages at `depth: 2`.** Sourcing is owned by each block, so a block is *correct* at any depth and merely cheaper at 2. Do not hoist sourcing into the route — that would mean a second `blockType` switch drifting from the renderer's.
- **Reuse the exported `resolveLinkHref`** for the header and footer links, and **`RichText`** for every rich-text field. Do not write a second link resolver or a second Lexical converter.
- **Blocks use plain `<img>`, not `next/image`, deliberately** — Next's image optimiser returns 400 on the SVG placeholders the seed uploads. If you reach for `next/image` in a route, you will hit the same wall. Either keep `<img>` or configure `unoptimized` for SVG, and say which you did.
- `RenderBlocks` takes `draft`/`user` as props and nothing in a block reads cookies, which is what keeps blocks usable from both the public route and draft preview. Preserve that.
