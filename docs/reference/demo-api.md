# Demo API reference

This API is for a local synthetic preview only. It accepts no real applicant identity or contact information. Every route is served by the Next.js Node runtime and uses MongoDB; demo access and writes fail closed unless `DEMO_MODE=local` and the process is not running on Vercel. The demo database must be disposable. Nothing here enables production intake or deployment.

## Configuration

- `DEMO_MODE=local` explicitly enables synthetic routes. Unset or any other value disables them.
- `MONGODB_URI` and `MONGODB_DB` identify the disposable local MongoDB database. The URI must use `mongodb:` and a loopback host (`localhost`, `127.0.0.1`, or `::1`); remote MongoDB and SRV hosts are rejected.
- `DEMO_VETERAN_SECRET` is an operator-provided secret used only for the local veteran test login. It has no default and must never be logged.
- `DEMO_SEAT_COUNT` is a positive integer for the fictional cohort boundary.
- `DEMO_ENEM_YEARS` is an explicit comma-separated allowlist of supported years.

Unknown configuration keys and invalid values must stop startup. Vercel environment detection always disables demo mode even when `DEMO_MODE=local` is set. Do not put secrets in tracked configuration.

## Sessions and request protections

`POST /api/demo/session` creates a server-owned, `HttpOnly`, `SameSite=Strict` local session. Applicant sessions select only `demo-applicant-01` through `demo-applicant-12`; the server derives the role and profile. Veteran sessions require the configured operator secret. No request may choose a role or supply a real person's details. Session identifiers are opaque, short-lived, and stored server-side; the browser cookie is not an authorization claim. Mutating routes require a same-origin `Origin` and a valid session. Disabled mode returns `404` without creating or reading demo records.

All JSON request bodies are capped at 16 KiB. Image bodies use the smaller upload-specific limit below. Errors are safe and do not include database diagnostics, credentials, submitted values, or stack traces.

## Applicant operations

### Create a local session

`POST /api/demo/session`

Applicant request:

```json
{"kind":"applicant","profile":"demo-applicant-01"}
```

Veteran request:

```json
{"kind":"veteran","secret":"operator-provided-local-secret"}
```

Response: `204 No Content` and a secure-on-production, HTTP-only local session cookie. Invalid, disabled, or unauthorized requests return a generic `404` or `401`; the route never accepts identity fields.

### Submit results and read standing

`PUT /api/applicant/submission`

Requires an applicant session. The applicant profile and role come only from the session. One record is allowed per synthetic applicant, ENEM year, and phase. The exact request fields are `year`, `phase`, `counts`, and optional `scores`. The exact phase literals are `counts` and `scores`. A `counts`-phase record requires exactly four integer counts from 0 through 45 and must omit `scores`. A `scores`-phase record requires exactly five official integer-hundredths values: the first four objective areas accept 0 through 120000, and Redação accepts 0 through 100000. The objective ceiling is a generous synthetic demo input limit, not an official ENEM maximum; objective score bounds vary with the exam. INEP's participant guide describes the Redação scale through 1000 points and the objective TRI scale by exam item set ([Redação calculation FAQ](https://www.gov.br/inep/pt-br/acesso-a-informacao/perguntas-frequentes/exame-nacional-do-ensino-medio-enem/depois-do-exame-correcao-e-resultados/calculo-da-nota-da-redacao), [participant guide](https://download.inep.gov.br/publicacoes/institucionais/avaliacoes_e_exames_da_educacao_basica/entenda_a_sua_nota_no_enem_guia_do_participante.pdf)). `counts` may be omitted for a new applicant or supplied as the legacy four-count tuple. Omitted scores-phase `counts` are stored and projected as `null`; a supplied invalid tuple is rejected. Counts are never converted into official scores. Unknown fields are rejected.

Calibration version `demo-synthetic-v2` scales every score value from the previous synthetic fixture by ten while preserving its count buckets and rank ordering. Use a fresh disposable `MONGODB_DB=medicina_demo_local_v2`; never mix earlier `demo-synthetic-v1` records into the v2 preview, and do not migrate old demo data. The fixture remains an in-code synthetic set and is not loaded from INEP or any live source. Its objective estimates and Redação context are integer hundredths displayed as points by dividing by 100. The objective input ceiling of 120000 hundredths is only a generous synthetic validation ceiling, not an official TRI maximum. Any missing objective-area bucket makes the whole estimate unavailable without deleting submitted counts. The separate Redação context uses synthetic total-hit bins and can be null even when all four objective estimates are available. The `estimate` property is `null` when any area has no supported calibration. Otherwise `areas` contains integer-hundredths median, P10, and P90 values per area. The `essayContext` field contains a separate historical Redação range when its total-hit bin is supported, or `null` when it is not. It is explicitly synthetic cohort context based on binned total objective hits, not an assessment or score for the caller's essay. Estimated rank uses only the four objective-area medians; `essayContext` never contributes to standing or leaderboard scores. These ranges describe synthetic observed variation, not official scores or confidence intervals. Ineligible estimates have `rank:null`, `score:null`, `boundary:null`, and do not contribute to `cohortSize`.

A `scores` phase returns the caller's five supplied official integer-hundredths scores, including official Redação, and sets `estimate:null`. It ranks only complete five-score records for the selected year and phase. There is no fallback between counts estimates and official scores. Counts and scores cohorts never mix. `score` is the rounded displayed average in integer hundredths; ranking uses the exact score sum. Ties share competition rank, and a tie crossing the fictional seat count has an inconclusive boundary. Neither response includes other applicants' identifiers or submissions. Every response labels the result as fictional and not an admission result or prediction.

Representative estimated-standing response:

```json
{"year":2026,"phase":"counts","counts":[35,34,33,32],"rank":2,"cohortSize":4,"score":70250,"demoSeatLine":1,"boundary":"clear","official":false,"disclaimer":"fictional comparison only; not an admission result or prediction","estimate":{"calibrationVersion":"demo-synthetic-v2","source":"synthetic","areas":[{"median":65000,"p10":60000,"p90":71000},{"median":68000,"p10":63000,"p90":73000},{"median":72000,"p10":66000,"p90":78000},{"median":76000,"p10":69000,"p90":82000}],"essayContext":{"median":67000,"p10":61000,"p90":74000}}}
```

Representative unavailable-estimate response:

```json
{"year":2026,"phase":"counts","counts":[44,38,42,39],"rank":null,"cohortSize":4,"score":null,"demoSeatLine":1,"boundary":null,"official":false,"disclaimer":"fictional comparison only; not an admission result or prediction","estimate":null}
```

Representative official-standing response:

```json
{"year":2026,"phase":"scores","counts":[40,38,42,39],"scores":[95000,90000,91000,92000,93000],"rank":1,"cohortSize":2,"score":92200,"demoSeatLine":1,"boundary":"clear","official":false,"disclaimer":"fictional comparison only; not an admission result or prediction","estimate":null}
```

A fresh scores-phase applicant may omit `counts` entirely:

```json
{"year":2027,"phase":"scores","scores":[70000,71000,72000,73000,90000]}
```

After the write, applicant standing keeps the official scores and projects missing objective counts as `null`:

```json
{"year":2027,"phase":"scores","counts":null,"scores":[70000,71000,72000,73000,90000],"rank":1,"cohortSize":1,"score":75200,"demoSeatLine":1,"boundary":"clear","official":false,"disclaimer":"fictional comparison only; not an admission result or prediction","estimate":null}
```

The veteran list uses the same null projection and preserves all five official values:

```json
{"year":2027,"phase":"scores","submissions":[{"profile":"demo-applicant-12","counts":null,"scores":[70000,71000,72000,73000,90000],"rank":1,"score":376000}]}
```

### Read the member leaderboard

`GET /api/applicant/leaderboard?year=<year>&phase=<phase>&page=1` requires an applicant session. It includes every eligible record in the selected year and phase, ranks against the complete eligible cohort before paging, and returns only each row's competition rank, aggregate score in integer hundredths, and caller-relative `isMine`. It never returns third-party identifiers, counts, official score arrays, per-area estimates, or dates. Estimated rows require four supported area estimates; official rows require all five supplied scores. Counts estimates and official scores never fall back to each other. Display order within ties is stable but does not change shared rank.

Pages are 10 rows, with a 100-page/1000-record safety ceiling. Omitted `page` means page 1; non-positive, non-integer, or above-ceiling page values return `400`. A valid page beyond the end returns an empty `rows` array while preserving `sampleSize`.

Representative response:

```json
{"rows":[{"rank":1,"score":92200,"isMine":true},{"rank":2,"score":91800,"isMine":false}],"sampleSize":12,"page":1,"pageSize":10}
```

## Veteran operations

### List submissions

`GET /api/veteran/submissions?year=<year>&phase=<phase>` requires a veteran session. The response contains synthetic profile labels, year, phase, separate counts, official scores or `null`, and the computed standing. It contains no contact or free-form applicant fields.

Representative response:

```json
{"year":2026,"phase":"counts","submissions":[{"profile":"demo-applicant-01","counts":[40,38,42,39],"scores":null,"rank":1,"score":159}]}
```

### Add a gallery image

`POST /api/veteran/gallery` requires a veteran session and same-origin request. Send one multipart `image` field with JPEG, PNG, or WebP bytes, `alt` text, and `rightsConfirmed=true`. The complete request is capped at 2 MiB; the decoded image is limited to 3 million pixels and 1600 pixels per side. The server decodes and re-encodes the image as metadata-free WebP, then stores only sanitized bytes and alt text in MongoDB. Malformed, unsupported, oversized, or unattested uploads create no gallery record. Success returns `201` with `{"id":"<opaque-id>"}`.

`GET /api/gallery` returns at most 25 sanitized images, each with `id`, `alt`, `mediaType`, and base64 `data`. It never returns uploader identity or submission data. Gallery reads do not require a session.

Representative public response:

```json
[{"id":"<opaque-id>","alt":"synthetic garden group","mediaType":"image/webp","data":"<base64-webp>"}]
```

## Status codes and limits

- `200` successful reads; `204` successful session creation; `201` successful submission and gallery creation.
- `400` malformed or invalid input; `401` missing/invalid session or insufficient role; `403` origin denied; `404` demo disabled or resource absent; `413` body exceeds its limit; `415` unsupported media; `500` sanitized internal failure; `503` cohort exceeds the fixed safety ceiling.
- Veteran submissions are capped at 100, public gallery reads at 25, and applicant leaderboard cohorts at 1000 records. All writes enforce MongoDB uniqueness and size limits at the storage boundary.

The API is deliberately a local verification interface, not a stable public or production contract. Production authentication, consent, retention, ranking methodology, data ownership, and access approval remain unresolved and block activation. For local startup and verification commands, see the [local demo guide](../how-to/local-demo.md).
