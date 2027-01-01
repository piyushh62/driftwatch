# Reporting a security issue

Use [GitHub private vulnerability reporting](https://github.com/piyushh62/driftwatch/security/advisories/new) if available. If GitHub does not offer private reporting, open a [contact request](https://github.com/piyushh62/driftwatch/issues/new) asking the maintainer for a private reporting channel. Keep technical details out of public issues and pull requests.

In the private report, include the package version, runtime, affected entry point, impact and a minimal reproduction using synthetic JSON. Remove credentials, customer identifiers, internal hosts and baseline files. Test on a local fixture.

## Handling response data

- Treat paths, labels, operation names, query variants and field names as potentially sensitive. Use routes and maps to group dynamic identifiers.
- Keep file stores outside public directories and exclude them from Git. Use separate stores for separate environments.
- Review event fields before forwarding them to logs or external monitoring. Drift detection does not enforce authorization or validate business rules.
