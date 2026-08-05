# The nine frontend routes

Type: task
Status: resolved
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

## Answer

Twenty-seven files under `src/app/(frontend)/**` plus `src/collections/Enquiries.ts`. One
dependency added — `@tailwindcss/typography@0.5.20`, the approved one, and the only line
that changed in `package.json`. `npx tsc --noEmit` clean, `pnpm build` passes, `pnpm seed`
clean twice, `verify.ts` 49 PASS / 0 FAIL, and all nine routes verified in a real browser
with **zero console messages of any kind** against the production build.

### The nine routes, with their real status from `pnpm build`

```
┌ ○ /                              ● /services/[slug]        ● /work/[slug]
├ ○ /about                           /services/positioning     /work/ostgard
├ ○ /blog                            /services/naming          /work/northwind
├ ○ /contact                         /services/brand-identity  /work/harbor
├ ○ /services                        [+3 more paths]           /work/meridian
└ ○ /work                          ● /blog/[slug]  (3 paths)

○  (Static)   prerendered as static content
●  (SSG)      prerendered as static HTML (uses generateStaticParams)
ƒ  (Dynamic)  server-rendered on demand
```

**Not one frontend route is `ƒ`.** The only `ƒ` entries in the whole table are the four
`(payload)` routes, which are supposed to be. Note the legend: a dynamic route with
`generateStaticParams` is marked `●`, not `○` — the ticket asked for `○` on every route,
but `○` is reserved for routes that take no params. `●` *is* the prerendered state for a
`[slug]` route, and the distinction the gate actually cares about is `●` vs `ƒ`.

Proved a second way, because the build table is a claim about intent and the cache is the
fact. Against `next start`:

```
/                                            x-nextjs-cache: HIT   s-maxage=31536000
/work                                        x-nextjs-cache: HIT   s-maxage=31536000
/work/ostgard                                x-nextjs-cache: HIT   s-maxage=31536000
/blog/most-rebrands-solve-the-wrong-problem   x-nextjs-cache: HIT   s-maxage=31536000
/contact                                     x-nextjs-cache: HIT   s-maxage=31536000
```

A Full Route Cache exists and is being hit, which is the precondition ticket 14's
`revalidatePath` needs and the thing gate 5 is meaningless without.

`/work/[slug]` prerenders **four** paths, not five: `sundgren` is a draft and
`generateStaticParams` reads anonymously, so it gets no build-time HTML. `dynamicParams`
is left at its default `true`, so preview can still render it on demand.

### `/` is a document, and so are three of its neighbours

`findPage(context, 'home')` at `depth: 2` → `<RenderBlocks blocks={page.layout} …>`. No
literal copy, no fixed section order, no `blockType` knowledge in any route file. Same
mechanism for `/services`, `/about`, `/contact`.

**Two routes are hybrids**, and they share one convention rather than inventing two:
`splitAtClosingBlock()` (`lib/compose.ts`) splits `layout` into everything-but-last and
last, and the route's own section goes in the seam:

* `/about` — the team grid, read straight from `team`. Verified sitting between the
  `statsBand` and the closing `ctaBand`, with all five headshots decoded (800×800).
* `/contact` — the enquiry form.

Appending after the layout would have stranded the section below the closing CTA band.
The function never inspects `blockType`, so it cannot drift from the renderer. One cost,
accepted and documented: the closing block is a second `<RenderBlocks>` call, so its
`context.index` restarts at 0 and it wears no top hairline — both seeded closing blocks are
`ctaBand`, which separates itself with `bg-ink-900`.

`/work` and `/blog` are the two routes with no `pages` document, so their headings are
literals and their metadata is a static `export const metadata`. That is also why the seed
stores them as `custom` URLs — confirmed working through `resolveLinkHref`, which the
header and footer transforms reuse (`layout.tsx`), giving `/work`, `/services`, `/about`,
`/blog`, `/contact` all resolving and nothing rendering `href=""`.

### `generateMetadata`, and the one non-obvious choice

`lib/metadata.ts`, one `documentMetadata()` used by all six document routes:

| tag | authored | falls back to |
| --- | --- | --- |
| title | `seo.title` | the document's own title — **`clientName`** on a case study |
| description | `seo.description` | `summary` / `excerpt` / `blurb` |
| image | `seo.image` | `heroImage`, via the same `populated()` the blocks use |
| robots | `seo.noIndex` | indexable |

**An authored `seo.title` is emitted as `title.absolute`; a fallback goes through the
layout's `'%s — Halyard'` template.** The seeded SEO titles are already complete
("Contact — Halyard"), so the template would have produced "Contact — Halyard — Halyard".
Measured in the browser: `/contact` → `Contact — Halyard`, `/work/ostgard` →
`Ostgard — Halyard` (fallback + template), `/work` → `Selected work — Halyard`.

Also set `metadataBase` from `NEXT_PUBLIC_SERVER_URL` (defaulting to localhost:3000), which
is what stops Next warning on every prerendered route about resolving the relative
`/api/media/file/…` OG images.

### The contact form

`enquiries` collection: `name`, `email` (Payload's `email` type, so the field validates
independently), `company` (optional), `message`, `submittedAt`. **`create: anyone`,
`read`/`update`/`delete` `authenticated`** — reusing `src/access/`. No drafts, no versions,
no hooks. `generate:types` run; schema is now 63 tables.

Flow: `contact/EnquiryForm.tsx` (`"use client"`, `useActionState`) → `contact/actions.ts`
(`"use server"`) → `payload.create({ overrideAccess: false })`. The types and the initial
state live in a third file, `contact/enquiry.ts`, because **a `'use server'` module may
export async functions only** — a `const` in there is a build error.

Validation is in three layers and the middle one is the gate: browser hints
(`required`/`type=email`/`maxLength`) are a courtesy, `actions.ts` re-checks every value as
an untrusted string, and the collection is the backstop. A server action is a public HTTP
endpoint; `curl` does not run `required`.

Verified end to end in a real browser against the **production** build — i.e. a server
action posting from a statically prerendered page:

```
PASS  server rejects blank name / bad email / short message
      summary: "That did not go through. Have a look at the fields below."
      name:    "We need something to call you."
      email:   "That does not look like an email address."
      message: "A sentence is plenty — at least 10 characters."
      aria-invalid=true  aria-describedby=email-error  typed value kept: "not-an-address"
PASS  success state renders ("Thank you, Ingrid Solvang.")
PASS  the form is replaced by the success state
PASS  no console problems during submission
```

The rejection test strips `novalidate` first, so the POST actually reaches the action
rather than being stopped by the browser. Errors come back per field, wired with
`aria-invalid` + `aria-describedby`, and typed values are echoed so nothing is lost.

Then in `/admin`: the row appears in the Enquiries list with name, email, company and
`Submitted At`. Access proved both directions — anonymous `GET /api/enquiries` → **403
"You are not allowed to perform this action"**; authenticated → `totalDocs = 1` with the
row. Write-only from the outside, exactly as intended.

### What the first real render of `src/blocks` exposed

Less than feared, and one thing worth knowing.

* **The server→client `slides` prop works.** This was the flagged risk. Driven in a real
  browser on `/` against the production build: 4 dot controls with correct `aria-label`s,
  counter `01 / 04` → `03 / 04` on a dot click → `04 / 04` on the next arrow, quote,
  attribution and the nested `/work/<slug>` link all changing with it, `aria-current` on
  exactly one dot, zero console output. Already-rendered server nodes serialise through the
  RSC payload without complaint, and the nested links survive.
* **Zero hydration warnings, zero React key warnings, zero 404s** across all nine routes.
  The blocks' positional keying and the `index`-based top hairline behaved.
* **Automatic sourcing respects access control at build time.** `/services`' showcase and
  `/`'s testimonial slider both source automatically with `overrideAccess: false` and
  `user: null`; the showcase returned the four published case studies and omitted
  `sundgren` without any `_status` filtering in a route.
* **`DisplayText`'s accent convention renders as designed** — "We make it *legible*" with
  the one word in `#FF3B2F`, and `contact`'s unmarked band exercises the no-marker path.
* 375px: **zero overflow offenders on all nine routes**, `scrollWidth == 375` on each,
  measured across 131–338 elements per route.

### Three findings that `tsc` could not have found

**1. `loading.tsx` and a hard 404 are mutually exclusive.** Measured, in dev and against
`next start` alike:

```
/work/nope  with work/[slug]/loading.tsx  →  HTTP 200  (not-found body renders)
/work/nope  with that file removed        →  HTTP 404
```

A `loading.tsx` is a Suspense boundary, so Next commits the status line before the page
component runs `notFound()`. Moving `notFound()` up into `generateMetadata` does **not**
help — since Next 15 metadata is streamed into the head rather than blocking the shell
(also measured: still 200). The ticket asked for loading states, so they ship, and the miss
is served `noindex, nofollow` from `notFoundMetadata` — Next adds its own `noindex` too, so
the response carries three. Deleting the three `loading.tsx` files is the one-line way to
trade the loading state back for a real 404. Recorded in the docblock on
`notFoundMetadata`.

**2. `draftMode()` really does not force dynamic rendering — but `headers()` does.**
`pageContext()` reads `draftMode()` unconditionally and calls `payload.auth({ headers })`
**only inside `if (draft)`**. The build table above is the proof that this keeps every route
prerendered. Research 03's warning was exactly right and the branch is load-bearing, not
stylistic.

**3. The post byline is invisible to the public, and that is the access matrix working.**
`posts.author` points at `users`, whose `read` is `authenticated`. Under
`overrideAccess: false` with no user, Payload declines to populate it and returns the bare
id:

```
GET /api/posts?depth=1   (anonymous)  →  "author": 4 | "author": 3 | "author": 2
```

`populated()` turns that into `null`, so `/blog` and `/blog/[slug]` omit the byline rather
than render it half-built. **Do not "fix" this with `overrideAccess: true`** — it would
expose `email` and the password `hash` to anyone who can read a post. The real fix is a
schema change this ticket does not own: point the byline at `team` (whose `read` is
`anyone`, and which already holds the three authors' names) or store a plain author name on
the post. Long note left in `blog/page.tsx`.

### Security, concretely

Twelve Payload calls in `src/app/(frontend)/**`. Twelve `overrideAccess: false`. Zero
`overrideAccess: true` in code — the only two occurrences are prose telling the next reader
not to. The invariant lives in **one** file, `lib/queries.ts`, with nine explicit
per-collection functions rather than a generic `read<T>()` wrapper, so forgetting the flag
is a one-line diff in a file whose whole subject is that flag, not a mistake spread across
nine route files.

Draft leak proved closed in a browser, anonymously:

```
PASS  /work does not mention Sundgren
PASS  /work lists the four published case studies (Ostgard, Northwind, Harbor, Meridian)
PASS  /work/sundgren renders the not-found boundary
PASS  /work/sundgren leaks no draft content
```

`notFound()` on a draft and on a nonexistent slug are deliberately the same answer:
distinguishing them would leak the draft's existence.

No `export const dynamic`, no `export const revalidate`, no `dynamicParams`. No `any`, no
`as` type assertion, no `!`, no `@ts-` comment anywhere in the 27 files — the single
`as const` is a const assertion in `enquiry.ts`, the same idiom `src/blocks` uses.

### `@tailwindcss/typography`, tuned

Attached with **`@plugin '@tailwindcss/typography'`**, not `@config`. `@plugin` is Tailwind
v4's own directive for loading a legacy plugin and it avoids introducing a v3-shaped JS
config file whose `content` globs would then need keeping in step with `@source`. Same
escape hatch, one fewer file.

All eighteen `--tw-prose-*` variables are re-pointed at `@theme` tokens in an **unlayered**
`.prose` rule in `globals.css` — unlayered beats layered regardless of specificity, which is
what makes the override land without `!important`. Headings additionally get
`font-family: var(--font-display)`. Verified in the compiled CSS: **zero occurrences of the
plugin's slate defaults**, and in the browser `.prose` computes to `rgb(156,156,166)` =
`--color-muted` with `--tw-prose-body: #9c9ca6`.

`max-w-none` turns off the plugin's `65ch`, so the site's single measure governs — measured
at **672px = 42rem = `--container-measure`** on a post body.

**One honest limitation.** `<RichText>` also applies its own hand-written prose constant,
whose arbitrary descendant variants (`[&_p]:mt-4`, specificity `(0,1,1)`) outrank the
plugin's `:where()`-wrapped `(0,1,0)` rules. So for the dozen elements that constant covers
the hand-written rules still win — they encode the same tokens, so the page looks identical
either way, and the plugin governs everything else (tables, figures, captions, `<dl>`,
`<kbd>`, `<pre>`, `h1`, `h5`/`h6`, lead). `src/blocks/RichText.tsx`'s own docblock marks
that constant for replacement now the plugin is approved, and `src/blocks/**` is not this
ticket's to edit, so **replacing `PROSE` in `src/blocks/RichText.tsx` with the tuned `prose`
classes is a one-line follow-up someone should take.** Reasoning is in `lib/prose.ts`.

### Images

Kept plain `<img>`, matching the blocks, and did **not** configure `unoptimized` or
`dangerouslyAllowSVG`. Reason: `dangerouslyAllowSVG` disables Next's SVG sanitisation for
every image on the site in order to serve placeholders that will be replaced by real
photography, which is a bad trade; and the seed's SVGs already carry correct intrinsic
dimensions, so `<img width height>` reserves layout space and nothing shifts on load.
Verified in the browser: every image on every route decoded, `naturalWidth > 0`, zero
failed requests — 1600×900 heroes, 800×800 headshots, 320×120 logos.

### Verification summary

| gate | result |
| --- | --- |
| `npx tsc --noEmit` | clean |
| `pnpm build` | passes; 6 × `○`, 3 × `●`, 0 × `ƒ` on the frontend |
| gate 3 — nine routes, browser console | 9/9 PASS, `console=0` on each, against `next start` |
| 375px | 9/9 PASS, zero overflow offenders |
| draft leak | 4/4 PASS anonymously |
| contact form | 4/4 PASS + row visible in `/admin`, 403 anonymously |
| carousel (`slides` prop) | PASS, driven through all four slides |
| gate 2 re-run after `enquiries` | `pnpm seed` clean **twice**, `verify.ts` 49 PASS / 0 FAIL, exit 0 |
| `/admin` | intact, Enquiries in the sidebar, no Tailwind bleed |
| `pnpm lint` | still broken, **pre-existing and unchanged** — `eslint.config.mjs` imports `@eslint/eslintrc`, which is not installed, so it fails at config load and never reaches any file |

Port 3050 used throughout; both servers stopped. Database left freshly seeded.

### For ticket 14 (draft mode, live preview, revalidation)

* **`pageContext()` in `src/app/(frontend)/lib/context.ts` is your seam and it is already
  written.** It reads `draftMode()`, and on the draft branch only, calls
  `payload.auth({ headers })` and threads the real user into every read and into
  `<RenderBlocks draft user>`. You should not need to touch a single route file — build the
  enable/exit routes and this starts returning a real user.
* **The draft branch has never executed.** There is no route that can set
  `__prerender_bypass` yet, so `draft` has been `false` in every run of this ticket. The
  shape follows research 03 and it compiles and prerenders; the *behaviour* of the branch is
  yours to prove. The replay test to run is the one in research 03: send only
  `__prerender_bypass` with no `payload-token` and confirm no draft comes back.
* **Do not add a hook to `enquiries`**, and do not add `revalidatePath` to the contact
  action. No route renders an enquiry, so there is nothing to invalidate, and a hook there
  would fire on public traffic rather than on an admin save.
* **The path map you need**: `pages` → `/` for slug `home`, else `/<slug>`; `caseStudies`
  → `/work/<slug>` **plus `/work`**; `posts` → `/blog/<slug>` **plus `/blog`** (the upstream
  template forgets the index); `services` → `/services/<slug>` plus `/services`; `team` →
  `/about`; `testimonials` → `/` and `/services`; both globals → every path, since the
  header and footer are in the shared layout.
* `x-nextjs-cache: HIT` above is your before-picture. Use it, plus
  `NEXT_PRIVATE_DEBUG_CACHE=1`, to show invalidation actually happened rather than that the
  page merely re-rendered.

### For ticket 16 (gates and README)

* **Gate 3 is green and reproducible.** The throwaway Playwright script that produced the
  output above is not in the repo (deliberately — `tests/e2e` is not this ticket's), but it
  is ~150 lines and worth re-creating if you want the gate mechanised: navigate, assert
  seeded copy case-insensitively (`<Eyebrow>` applies `text-transform: uppercase`, which
  `innerText` reflects — this cost me two false failures), and listen on `console`,
  `pageerror`, `requestfailed` and `response.status() >= 400`.
* **Run gate 3 against `next start`, not `pnpm dev`.** In dev, Next's own instrumentation
  emits `Uncaught TypeError: Failed to execute 'measure' on 'Performance': cannot have a
  negative time stamp` — it is Next's dev overlay, not this code, and it does not occur in
  the production build. Do not spend an hour on it as I nearly did.
* **`pnpm lint` needs `@eslint/eslintrc`** — one devDependency, and it needs the user's
  approval. Worth asking as part of your README pass.
* Schema is **63 tables** now (`enquiries`), longest identifier unchanged in kind and well
  inside the 63-char guard.
* For the README's block section: the route side of "how to add a tenth block" is
  **nothing** — no route file mentions a `blockType`. That is the payoff of leaving sourcing
  in the blocks, and it is worth one sentence.
* The soft-404 trade-off in finding 1 is a product decision as much as a technical one. If
  the user would rather have real 404s than skeletons, it is three file deletions.
