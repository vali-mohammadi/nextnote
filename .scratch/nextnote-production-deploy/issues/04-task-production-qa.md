# Production QA — is it actually usable?

Type: task
Status: claimed
Blocked by: 03
Parent: [Map: nextnote production deploy](../map.md)

## Question

The user's goal in their words: *"test the functionalities on the production website — like editing contents and things like that."* A green deploy is not the destination; a working admin is.

Exercise each of these **against the live production URL**, with evidence:

1. **Public pages**: all nine routes render with seeded content, no console errors, at 375 and 1440. Images actually load (they now come from Blob, not local disk — a broken image here means the storage swap is wrong).
2. **Admin login** at `/admin` with the seeded credentials.
3. **Edit content and publish** — change a hero heading, publish, and confirm the live route updates. This is gate 5 in production, and it is the headline ask. Note: `x-nextjs-cache` behaves differently behind Vercel's CDN than behind `next start` — establish what the correct evidence *is* here (`x-vercel-cache`, age headers, a hard refresh) rather than copying the local method and mis-reading it.
4. **Upload an image** through the admin — this is the one that proves Blob and `clientUploads: true`. Confirm the resulting URL is a blob URL and the image renders on the public site.
5. **Contact form** — submit from the production site; confirm the row appears in the production admin. Record the id for cleanup.
6. **Draft preview** — set a document to draft, open it via the preview route, confirm it renders for an authenticated editor and 404s anonymously. The draft-leak defence must survive the adapter swap.
7. **Revalidation reach** — editing a team member should update `/blog`; editing a case study should update `/work`. Spot-check one.
8. Anything that behaves differently from local — record it, whether or not it is a defect.

Finish with an honest list of what passed, what failed, and what you could not verify. **A failure here is reported, not fixed** — the orchestrator decides.

**Owns:** this ticket file and production QA actions (including the test enquiry). Code READ-ONLY. No git commands. Never print a secret.
