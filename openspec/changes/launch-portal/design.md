## Context

Independent Medicina UFPB student initiative. The applicant workflow is the primary public action. The verified-veteran workflow is a tool, not onboarding.

## Goals / Non-Goals

Working synthetic preview through the real Node and MongoDB path. No production intake, public raw submissions, demographics, social data, institutional branding, automatic veteran promotion, or deployment to an unspecified Vercel account.

## Decisions

- One Next.js App Router app with Node route handlers and the official MongoDB driver. Business logic and persistence live outside React. Role decisions must be server-side.
- Demo only: opt-in local execution, no shared external preview credentials, real registration disabled. Use documented synthetic applicant sessions and an operator-provisioned veteran test identity. No custom password cryptography. Decide production auth and veteran verification before activation.
- Store one current submission per applicant, ENEM year and phase. Counts: four 0–45 integers, in order Linguagens, Humanas, Natureza, Matemática. Official phase: five official self-reported scores in integer hundredths, including Redação. In the simulator also show a separate historical Redação range for comparable participants, based on binned total objective hits. It is cohort context, not a TRI result or a score for the applicant's essay. Keep it out of the estimates leaderboard. Preserve official and estimated sources separately.
- Resolve estimates server-side. Use a versioned count-to-score calibration table per objective area with median and empirical lower/upper quantiles (P10/P90); ranges describe observed variation, not official scores or confidence intervals. Demo uses a distinctly labeled synthetic fixture; live requires a versioned source year/exam subset, verified INEP microdata, minimum per-bucket sample, and holdout validation. Missing or unsupported calibration returns not available, never fabricated live estimates.
- The sign-in-only leaderboard covers every eligible current submission, with bounded pages and rank/cohort size derived across the full cohort. Scope by ENEM year and phase, and one calibration version per estimated board. In demo, order estimated rows by four median objective scores' unweighted average, official rows by five submitted scores' unweighted average. Ties share competition rank; stable display order within ties does not break rank. Rank by exact score sums, round only displayed averages. Eligible estimated rows require all four estimates; official rows require all five official scores. No counts-only or cross-source fallback. Return ordinal rank, aggregate score and only a caller-relative `isMine` flag; no stable identity, names, counts, area scores or dates in board rows. Do not expose member board to public routes. A labeled demo seat line may show the cutoff and ties crossing it as inconclusive; no official status or numeric admission probability.
- Gallery: public reads of sanitized published images and captions only; veteran-only upload. Accept bounded JPEG/PNG/WebP, decode and re-encode to remove metadata, reject malformed/oversized files and require rights confirmation. Local preview may store bounded sanitized image bytes in MongoDB; no storage on local serverless disk. Validate operator policy before opening real uploads.
- Plan/deployment: no real collection until controller, disclosures/retention, access approval, and authorized ranking parameters are decided. No actual Vercel or Atlas writes in current local preview scope.

## Risks / Trade-offs

A self-selected cohort has coverage and reporting bias. Demo positions must not resemble official admission status. Photos and applicant records have different readers. Vercel runtime is an intended deployment target, not evidence of deployment.
