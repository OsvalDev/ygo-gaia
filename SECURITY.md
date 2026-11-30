# Security policy

## Reporting a vulnerability

Please **do not open a public issue**. Use GitHub's [private vulnerability reporting](https://docs.github.com/en/code-security/security-advisories/guidance-on-reporting-and-writing-information-about-vulnerabilities/privately-reporting-a-security-vulnerability) on this repository.

We aim to acknowledge reports within 7 days.

## Scope

The app is a static client-side SPA. Relevant areas: parsing of imported `.ydk` / `ydke://` data, rendering of card text, the card-data build pipeline and CI secrets. See the security principle in the [constitution](docs/constitution.md).

## Supported versions

Only the latest release on `master` is supported.
