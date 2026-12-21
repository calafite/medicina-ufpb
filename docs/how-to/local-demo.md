# Run the local synthetic demo

This recipe starts the backend against a fresh, disposable loopback MongoDB database named `medicina_demo_local_v2`. Never reuse a database containing `demo-synthetic-v1` or values on the old 0 to 100-point scale; this score-scale correction has no data migration. It never configures a remote database or enables the demo on Vercel.

## Start MongoDB and Next.js

From the API repository root:

```sh
npm ci
docker compose up -d --wait
export DEMO_MODE=local
export MONGODB_URI=mongodb://127.0.0.1:27019
export MONGODB_DB=medicina_demo_local_v2
export DEMO_VETERAN_SECRET="$(node -e 'process.stdout.write(require("node:crypto").randomBytes(32).toString("base64url"))')"
export DEMO_SEAT_COUNT=1
export DEMO_ENEM_YEARS=2022,2023,2024,2025,2026
npm run dev -- --hostname 127.0.0.1 --port 3000
```

Keep the server process running in that terminal. The generated veteran secret is local process state and must not be copied into logs, chat, or tracked files. The only applicant identities accepted are the synthetic identifiers documented in the API reference.

## Exercise the real HTTP and MongoDB paths

In a second terminal, set the local URL and the same operator secret in the environment, then run:

```sh
export DEMO_BASE_URL=http://127.0.0.1:3000
npm test
npm run format:check
npm run lint
npx tsc --noEmit --pretty false
npm run build
```

`npm test` exercises HTTP sessions, result persistence and ranking, phase isolation, veteran-only listing, image rights confirmation, MIME validation, re-encoding, and public gallery reads against the running MongoDB service. `npm run test:disabled` is a separate check and must be run against the disabled server described below.

## Run a browser fixture

Browser fixtures load Playwright 1.56.1 through `tests/ui/playwright.mjs`. Set `PLAYWRIGHT_MODULE_PATH` to the absolute path of the installed `playwright/index.mjs`; no machine-specific module path is stored in the repository. For example:

```sh
PLAYWRIGHT_MODULE_PATH=/absolute/path/to/playwright/index.mjs node --test tests/ui/candidate-scores.test.mjs
```

The fixture uses `DEMO_BASE_URL` to reach the local app and intercepts the applicant API responses. Install Playwright with browser downloads disabled, then provision the Chromium runtime separately where needed.

## Verify the fail-closed Vercel boundary

Stop the local server, then start a second process without MongoDB settings or the veteran secret:

```sh
VERCEL=1 DEMO_MODE=local npm run dev -- --hostname 127.0.0.1 --port 3001
```

In another terminal, run:

```sh
DEMO_BASE_URL=http://127.0.0.1:3001 npm run test:disabled
```

Every synthetic session, applicant write, and gallery read must return `404`; no session cookie may be created. Vercel detection overrides `DEMO_MODE=local`.

## Shut down

Stop the Next.js process and remove the disposable MongoDB container:

```sh
docker compose down
```

The compose service has no persistent volume. Removing the container removes the local preview database.
