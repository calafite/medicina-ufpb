# Changelog

All notable changes are tracked here. The repository does not have a released version yet.

## [Unreleased]

### Added

- local-only synthetic applicant and veteran API backed by disposable MongoDB, with the demo disabled on Vercel
- a fixed, versioned synthetic calibration for four objective-area quantiles and a separate historical Redação context band based on total objective hits
- an applicant-only leaderboard with full-cohort competition ranks, bounded pagination, and anonymized rows
- API reference and local runtime verification instructions
- scores-phase submissions without objective counts, with a null-safe applicant standing and veteran list projection

### Changed

- official scores now preserve integer hundredths across the point scale; objective inputs use a documented 1200-point synthetic ceiling and Redação remains capped at 1000 points
- synthetic calibration values are scaled by ten under `demo-synthetic-v2`; use a fresh disposable local database because no migration is provided
- applicant, bulletin, and veteran labels describe results and the simulator instead of candidatures
- browser fixtures require an explicit `PLAYWRIGHT_MODULE_PATH` for Playwright 1.56.1
