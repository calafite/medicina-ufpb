## ADDED Requirements

### Requirement: Register and save a first result
The simulator SHALL require a unique email and username, a password, full name, phone number, and an initial ENEM result when real registration is enabled. The username is the display name shown to signed-in members. Store only the credential representation produced by the selected established authentication library; never return or log passwords.

#### Scenario: An applicant signs up with counts
- **WHEN** an applicant submits valid registration fields and all four correct-answer counts for an allowed ENEM year
- **THEN** one account and its counts submission are created, no official grades are invented, and the applicant is told the username is visible on the leaderboard

#### Scenario: An applicant signs up after results
- **WHEN** an applicant submits valid registration fields and their five official ENEM scores including Redação
- **THEN** one account and its official submission are created without a count lookup or invented counts

#### Scenario: One or more fields are invalid
- **WHEN** registration fails validation or the account and first result cannot both be stored
- **THEN** no partial registration is activated and a safe error identifies the recovery action

### Requirement: Authenticate with username or email
The simulator SHALL accept a single username-or-email identifier and password, with normalized unique identifiers and nonspecific invalid-login responses.

#### Scenario: Either identifier opens the results area
- **WHEN** a verified account signs in using its username or email and the correct password
- **THEN** the server creates an authorized member session and the interface takes the applicant to their results

#### Scenario: Real registration is disabled
- **WHEN** a real registration or login is attempted with member accounts disabled
- **THEN** the server stores no personal data, issues no real session and does not fall back to a demo identity

### Requirement: Protect private registration fields
The member leaderboard SHALL display the username, ordinal rank and aggregate score, marking the signed-in member's own row. Third-party email, full name, phone, per-area scores and internal IDs SHALL NOT appear in the leaderboard response. Public routes SHALL NOT expose member rows.

#### Scenario: A member sees another row
- **WHEN** a member reads the leaderboard for the selected ENEM year and score source
- **THEN** the response shows the other member's username and standing but not their private profile fields

#### Scenario: A visitor requests member standings
- **WHEN** a visitor without a member session requests leaderboard rows
- **THEN** the request is refused and no account data is returned
