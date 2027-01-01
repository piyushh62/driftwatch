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
