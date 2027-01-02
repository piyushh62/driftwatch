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

For classic branch protection visibility, a maintainer can configure the optional Actions secret `SCORECARD_TOKEN` following [OpenSSF guidance](https://github.com/ossf/scorecard-action/blob/main/docs/authentication/fine-grained-auth-token.md). Restrict it to this repository with read-only Administration and Metadata. Set an expiration and rotate it before expiry. Without it, the workflow uses the default GitHub token and some checks may be unavailable.

## Fuzzing and releases

Run `DRIFT_SEED=20270101 DRIFT_ROUNDS=10000 npm test -- test/fuzz.test.ts test/properties.test.ts` to replay the original fuzz cases. The fast-check properties exercise both observation orders and shrink failures to a smaller example. The weekly job uses the run ID as seed.

Merge a reviewed stable version bump into main. The Release workflow rehearses the package build and uploads a candidate without contacting the npm staging endpoint for a write. To stage, run Release on main and type the exact unpublished version. Leaving the field empty repeats the rehearsal. The npm environment is restricted to main. Only the stage job gets OIDC access.

After staging, review the npm staged package and the GitHub draft. Check the version, SHA256SUMS, contents and signing workflow before approval.

```sh
sha256sum -c SHA256SUMS
gh attestation verify ./*.tgz --repo piyushh62/driftwatch --signer-workflow piyushh62/driftwatch/.github/workflows/release.yml
```

Only the maintainer approves the staged package on npm. Verify the registry tarball matches the candidate before publishing the GitHub draft. Starting with the release after 0.2.2, verify SHA256SUMS with the same gh command as the tarball. Both files share a signed Sigstore bundle. The in-toto JSONL contains its signed envelope. Git tags are outside the scope of this signature. If the draft step fails after staging, recover the candidate and signature artifacts from the same run instead of staging a duplicate.

## Security practice review

Track the [OpenSSF Best Practices assessment](https://www.bestpractices.dev/en/projects/19141) and propose corrections with links to reproducible evidence. This assessment is in progress.

## Tests and independent review

Include automated tests with every new feature or significant behavior change. Exercise a normal input, a boundary case and a failure case. For a fix, show that a regression test fails before the fix and passes afterward. Run the coverage suite and the packaged consumer test above. Resolve compiler diagnostics before merging. Explain any unavoidable exception in the PR.

For a first contribution, pick a documented integration and reproduce its example with synthetic data. Search for an existing test before adding a missing case. Include the smallest reproducer and the expected event path. Reviewers can help without writing code by reproducing a report and checking the proposed test independently.

Ask a reviewer other than the author to check changes to release permissions, dependency installation, file storage and handling of response data. Review the diff and test results on the latest commit. Record findings in a GitHub review. Automated checks and self-review do not count as independent approval.

## Release checks

Use semantic versioning and tag each new release with v followed by the package version. Describe incompatible changes and migration steps. List any public identifiers for fixed runtime vulnerabilities in the changelog and release notes.

Before staging, verify CodeQL and CI passed on the exact main commit, review security findings and run the JSON fuzz suite. Resolve confirmed exploitable findings before release. The package smoke test checks the file list, installation hooks, dependency policy and a runnable example. Review any changes to these checks separately from generated build output.

The docs checker executes only examples marked with `<pre data-test="offline">`. Keep these examples self-contained, use synthetic responses and review changes to the expected count in scripts/check-docs.mjs. The fetch guard catches accidental network calls. It is not a sandbox for untrusted code.
