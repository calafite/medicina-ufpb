## 1. Member entry and presentation

- [ ] 1.1 Build accessible `Entrar` and `Criar conta` flows, with first-result forms, loading/error states, and clear username visibility.
- [ ] 1.2 Verify desktop and mobile alongside the revised simulator landing page. Verify sign-in proceeds directly to results.

## 2. Server integration

- [ ] 2.1 Pin and exercise the auth library and username/password adapter with MongoDB and synthetic accounts only.
- [ ] 2.2 Implement application-owned registration, initial result persistence, email verification and recovery without activating partial accounts.
- [ ] 2.3 Implement typed sign-in and member access; verify duplicate identifiers, role boundaries, phase separation, limits and errors.
- [ ] 2.4 Verify member leaderboard exposes username and rank but never private profile information.

## 3. Launch gates

- [ ] 3.1 Run static gates, browser-to-Mongo tests, and controls for disabled/unverified member access.
- [ ] 3.2 Review production email sender, privacy notice, deletion, distributed rate limits, access policy and launch configuration. Keep production off until cleared.
