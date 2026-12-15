# Security policy

Adiwarna is a client-side-only static PWA. Report security vulnerabilities privately through GitHub's private vulnerability reporting:

1. Open the repository's **Security** tab.
2. Choose **Report a vulnerability**.
3. Include the affected commit or URL, reproduction steps, and impact.

Do not open a public issue for an unpatched vulnerability, and do not include real camera captures, API tokens, or other secrets in a report.

## Scope

In scope:

- The published web app, service worker, build output, and `_headers` security policy.
- CI/CD workflows and repository configuration.
- Vulnerable dependencies reachable by the app or its tooling.

Out of scope:

- Vulnerabilities in third-party browsers, operating systems, or Cloudflare's hosting platform; report those to the upstream vendor.
- Social engineering, denial of service through bogus reports, or attacks requiring a compromised device or browser extension.

## Supported versions

The latest commit on `main` and the current Cloudflare Workers deployment are supported. Older commits are not patched separately.

## Hardening expectations for contributors

- No `pull_request_target` workflows or secrets exposed to pull request jobs.
- Third-party GitHub Actions are pinned to full commit SHAs.
- Workflow permissions are deny-by-default and granted per job.
- Dependency installs in CI use `--frozen-lockfile --ignore-scripts`, followed by `bun audit --audit-level=high`.
- Lint rules (including the vendored anti-slop rules) and tests must pass before merge.
