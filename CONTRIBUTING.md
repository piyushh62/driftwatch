# Contributing to DriftWatch

Check [open issues](https://github.com/piyushh62/driftwatch/issues) and [pull requests](https://github.com/piyushh62/driftwatch/pulls) before starting. For a sensitive report, follow [SECURITY.md](SECURITY.md).

## Local setup

Use Node.js 22.12+ and npm. CI runs on Node 22 and 24.

```sh
npm ci
npm run typecheck
npm test
npm run build
node scripts/check-demo.mjs
node scripts/check-docs.mjs
npm run test:package
```

After changing the browser runtime, refresh the two files below after the build and before checking the demo. Review the generated diff.

```sh
cp dist/index.js dist/shape.js docs/runtime/
```

## Pull requests

- Describe what changed and how to reproduce it. For bug fixes, include a focused regression test using synthetic responses.
- Preserve the caller's original HTTP response. Keep Node-specific imports out of the browser entry point.
- For UI changes, check keyboard navigation, both themes and a narrow mobile screen. Include screenshots when helpful.
- List the checks you ran and any limitations. Keep release version changes separate from routine fixes.

## Coverage and security checks

Run `npm run test:coverage` on Node 24. Open `coverage/index.html` for the line report. The gate covers all TypeScript files under `src/`, including the CLI. Minimums are 95% for lines and 90% each for branches, statements and functions. The README coverage badge states the minimum. See the CI job summary for measured percentages and download the HTML artifact within 14 days.

The OpenSSF Scorecard workflow runs on main pushes, weekly and on manual dispatch. Its badge reports workflow status. Check the run summary for individual scores and the JSON artifact for supporting details. Artifacts expire after 30 days. Results are not submitted to the external Scorecard API.

## Fuzzing and releases

Run `DRIFT_SEED=20270101 DRIFT_ROUNDS=10000 npm test -- test/fuzz.test.ts` to replay the original fuzz cases. The weekly job uses the run ID as seed.

Merge a reviewed stable version bump into main. The Release workflow rehearses the package build and uploads a candidate without contacting the npm staging endpoint for a write. To stage, run Release on main and type the exact unpublished version. Leaving the field empty repeats the rehearsal. The npm environment is restricted to main. Only the stage job gets OIDC access.

After staging, review the npm staged package and the GitHub draft. Check the version, SHA256SUMS, contents and signing workflow before approval.

```sh
sha256sum -c SHA256SUMS
gh attestation verify ./*.tgz --repo piyushh62/driftwatch --signer-workflow piyushh62/driftwatch/.github/workflows/release.yml
```

Only the maintainer approves the staged package on npm. Verify the registry tarball matches the candidate before publishing the GitHub draft. The signature covers the tarball, not the Git tag. If the draft step fails after staging, recover the candidate and signature artifacts from the same run instead of staging a duplicate.
