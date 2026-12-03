# The Stemify Way

Standalone cinematic STEMIFY page with React, TypeScript, GSAP, Three.js and 1080p scroll-controlled videos.

## Development

Use Node.js 24, then run `npm ci` and `npm run dev`. Open the server's /thestemifyway/ path. Run `npm run build` for the production build in dist.

## Deployment

GitHub Pages publishes the main branch through the included Actions workflow. Set Settings → Pages → Source to GitHub Actions. The public address is https://stemifycanada-sketch.github.io/thestemifyway/.

## Contents

The repository includes the editable page source, fonts through npm dependencies, image and video assets under public, dependency lockfile and build configuration. The separate new STEMIFY homepage is maintained in another project flow and is not part of this standalone page.

Plan, review, contact and assessment integration placeholders remain as displayed in the approved preview; no testimonial or commercial details are fabricated.

## Family portal backend

The integrated `/portal` supports verified parent registration, separate child logins, class scheduling, preparation notes, teacher-reviewed lesson summaries, and signed Zoom AI Companion webhooks. Its learning hub adds worksheet/resource sharing, private homework submissions and attachments, teacher feedback and revision history, plus Wayground launch links and optional embeds. See [the setup and deployment guide](docs/portal-setup.md) for local demo accounts, staff access, PostgreSQL, email and integration configuration.

Homework scores are teacher-reviewed; Wayground scores do not sync automatically. Zoom summaries remain private drafts until staff publish them. A [mock lesson validation guide](docs/zoom-live-validation.md) separates webhook delivery tests from real transcript and summary accuracy checks.

Use `npm run dev:portal` for the complete local application and `npm run test:backend` for the backend checks. Production requires the environment settings in `.env.example` before this branch is deployed.

For local-only operation without hosting costs, use `scripts/start-local.command`. See [the local portal guide](docs/local-portal.md) for first-admin setup, local account emails, stopping the app, and private backups. The portal stays on this computer; parents on other devices and live Zoom webhooks cannot reach its loopback address.

## Stemify Play

`/play` adds math and science practice missions for Grades 1 to 12 on the same accounts and database as the portal: students play, parents turn practice on and see progress, and the teaching team can read each student's progress. The server issues every round and marks every answer itself. See [the Stemify Play guide](docs/stemify-play/README.md) for how to try it locally, the API and what is left before real families use it. `npm run test:engine` checks the question engine; the practice API is covered by `npm run test:backend`.
