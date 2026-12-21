# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Delegated framework choice: Next.js App Router and TypeScript; Node.js route handlers deployed on Vercel; MongoDB persistence.

## Users

Applicants who want to study Medicine at UFPB and compare their progress with participating applicants. Current UFPB Medicine students can log in to a restricted area to see applicant records and add photos to the UFPB section. No student onboarding portal.

## Product Purpose

Let applicants register and see how they compare so far. Let authorized veteran students follow registrations and understand the incoming cohort for potential future student projects. The site is not an admissions authority and cannot predict official results.

## Capabilities and Constraints

Applicants enter correct-answer counts for Linguagens, Ciências Humanas, Ciências da Natureza and Matemática in the member area. The simulator shows historical estimates and ranges for the four objective scores, not an official TRI calculation. Applicants can see a separate historical Redação range for participants with similar objective totals. This is context, not an estimate of their own essay, and it does not affect the estimates leaderboard. Applicants can later enter their official results, including Redação. Do not mix official scores and estimates or claim an admissions probability. The synthetic preview leaderboard stays identity-free. For real member accounts, registration collects email, username, password, full name, phone, and a first ENEM result (counts or official scores). Sign in with username or email and password. The signed-in leaderboard shows usernames, never full names or contact details. The first local build uses synthetic records and calibration and must not accept real applicants in production. Live cutoff methodology and access and retention policy are still open.

## Brand Commitments

Independent student initiative, not an official UFPB or SISU service. Brazilian Portuguese. Simple white concrete with one ember accent. Brex is a craft reference, not a brand or a template. The supplied UFRN screenshots are functional references only; do not publish them or copy any visible personal data.

## Product Principles

- Show rank and participation together; never present an unofficial cutoff as admission.
- Collect only data needed for the stated purpose and keep personal records out of rankings.
- Separate applicant and authorized veteran access on the server.
