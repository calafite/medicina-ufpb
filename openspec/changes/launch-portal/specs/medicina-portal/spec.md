## ADDED Requirements

### Requirement: Applicant submissions and comparative standing
The portal SHALL let a synthetic preview applicant submit ENEM counts and later supplied official scores through Node into MongoDB, see estimates with ranges using the selected calibration, and see an anonymized member leaderboard separated by year and score source.

#### Scenario: Counts produce a preview estimate
- **WHEN** a preview applicant saves valid counts across all four objective areas for a supported year
- **THEN** a fresh request shows the durable counts and separate median and range estimates for those areas, the calibration source, and a synthetic preview label; a clearly separate historical Redação range, when supported, describes similar historical totals, not the applicant's own essay score

#### Scenario: A leaderboard covers the full eligible cohort
- **WHEN** a signed-in applicant opens a leaderboard for one year and score source
- **THEN** the result lists ranked pages across all eligible records, distinguishes the caller's row, states cohort size, and contains no third-party identifiers or per-area results

#### Scenario: Official results are separate
- **WHEN** a submitted estimate exists without a full set of five official results
- **THEN** it is omitted from the official-results leaderboard and does not change its ranks or sample size

#### Scenario: Calibration is unavailable
- **WHEN** any objective count lacks a supported estimate in the selected version
- **THEN** the portal preserves valid counts, shows that no estimate is available, and excludes that record from the estimates leaderboard

#### Scenario: The leaderboard requires a session
- **WHEN** a visitor without a valid applicant session requests leaderboard rows
- **THEN** the server refuses the request and returns no cohort rows

#### Scenario: A tie crosses the configured demo boundary
- **WHEN** equal scores span the demo seat count
- **THEN** those applicants share a rank and see an inconclusive boundary

#### Scenario: Real intake is disabled
- **WHEN** a request is made outside explicitly enabled local demo configuration
- **THEN** demo sessions and applicant writes are refused

### Requirement: Restricted veteran operations
The portal SHALL allow verified veteran sessions to review submissions and contribute gallery photos without allowing an applicant to use those operations.

#### Scenario: Applicant cannot use veteran operations
- **WHEN** an applicant requests submission data or attempts a photo upload
- **THEN** the server refuses the operation and returns no private records

#### Scenario: Authorized gallery upload
- **WHEN** a veteran submits a valid bounded image with alt text and a rights attestation
- **THEN** the server stores a sanitized image and the public UFPB gallery displays it without uploader identity

#### Scenario: Invalid gallery upload
- **WHEN** an authorized veteran uploads a malformed or oversized image
- **THEN** no public gallery entry is created
