# Upstream provenance

- Source: https://github.com/dmmulroy/anti-slop
- Source commit: `63dbb09f73438e550a6991dc6d778f979ffbf183` (2026-11-20)
- Copied from: `skills/install-anti-slop/assets/anti-slop/` in the source commit above.
- Snapshot check: every file under `tools/oxlint/anti-slop/` matched the upstream snapshot byte-for-byte with `diff -rq` at install time.
- Installed entry points:
  - `tools/oxlint/anti-slop/index.ts` (generic plugin; registered in `.oxlintrc.json`)
  - `tools/oxlint/anti-slop/effect/index.ts` (opt-in Effect plugin; vendored but not registered because this repo does not depend on Effect)
- Intentional deviations: none from the vendored rule source. `UPSTREAM.md` is local documentation added by the installer/update process and is not part of the upstream asset directory.
