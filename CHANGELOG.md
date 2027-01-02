# Changelog

## 0.3.0 (release candidate)

- Reset individual groups and require repeated drift with opt-in confirmations. Existing defaults remain unchanged.
- Generate contracts and compare sample responses using the optional tools entry point.
- Run driftwatch-check in CI, save an offline HTML report and benchmark in-memory observations.
- Custom stores only need a delete method when using targeted reset.

## [0.2.2](https://github.com/piyushh62/driftwatch/releases/tag/v0.2.2)

- Preserve learned value types when an object becomes a dictionary.
- Add seeded JSON fuzz tests and a staged release workflow.

- Expanded the documentation with searchable guides, CLI examples and a responsive JSON comparison playground.
- Added CI checks for documentation links, runnable examples and the playground.

## [0.2.1](https://www.npmjs.com/package/@piyushh62/driftwatch/v/0.2.1)

- Added a self-contained npm guide with an offline example, configuration reference and troubleshooting steps.
- Added a prepack build and an isolated consumer test for the packaged README example.

## [0.2.0](https://www.npmjs.com/package/@piyushh62/driftwatch/v/0.2.0)

- Added Axios monitoring, direct JSON observations, named GraphQL operations, query variants and optional field paths.
- Added the optional impact CLI for finding candidate JavaScript and TypeScript property reads.
- Improved handling of metadata fields, initially null values and malformed baseline files. Bounded endpoint admission.

## [0.1.0](https://www.npmjs.com/package/@piyushh62/driftwatch/v/0.1.0)

- Introduced Fetch response monitoring, in-memory baselines and a Node file store.
