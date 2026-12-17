# Security

## Secrets

`.env` and `*.db` files are git-ignored. Never commit one or paste one into an issue. `PAYLOAD_SECRET` signs auth tokens. `PREVIEW_SECRET` is only a handshake for the preview route (see below).

## Reporting a problem

Report security problems privately through a [GitHub security advisory](https://github.com/vali-mohammadi/nextnote/security/advisories/new). If that is not available to you, open an issue that says you have a security report, without the details, and you will be contacted.

## Scope

This is a demo site for a made-up studio. The local seed creates an admin login that is published in the docs, so it is for a local SQLite file only. `PREVIEW_SECRET` travels in the Preview button's link and is not a credential: the real gate for draft mode is a signed-in Payload session. Drafts must stay invisible to anonymous readers, so a way to read one without a session is in scope.
