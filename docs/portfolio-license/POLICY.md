# Portfolio License Compliance Policy (proposed)

Status: draft for review; not a license grant or a change to any existing terms. Private repository only. Source of truth: issue #26 and exact Git commits. Do not publish this inventory.

## Admission and protection
- Identify ownership, fork/parent/source, archival status, exact commit, existing grants, contributor rights, and third-party components before proposing changes.
- Private original code: prefer scoped Proprietary and Confidential / All Rights Reserved when ownership is verified. No new license or substantive term without owner approval of exact text and scope. Prior lawful grants and third-party rights remain intact.
- Public original code: preserve existing grants; evaluate MIT, Apache-2.0, BSD, MPL, LGPL, GPL and AGPL against intended distribution and architecture.
- Forks and archived repositories: audit only. Unidentified, contradictory or incompatible licenses are blockers, not permission.
- Recompilation: distinguish tools and original code from game assets, ROMs, generated code and upstream components.
- No changes to main, permissions, visibility or release publication. Use scoped PRs against development; no automatic merge by License Automata.

## Evidence gates
1. Inventory exact SHA and license paths; inspect actual terms, file headers, dependencies, submodules, historical grants and contributor provenance.
2. Record detection separately from concluded license and reviewer approval. Use SPDX identifiers or documented LicenseRef for custom terms; do not invent a grant.
3. Require review for unknown, copyleft, noncommercial and source-available terms in the context of actual use. A package label is not a legal conclusion.
4. Reproduce scans in an authorized private checkout using version-pinned REUSE, ScanCode Toolkit and Syft (SPDX SBOM); optionally ORT. Keep raw reports private. Do not install project dependencies or run untrusted build scripts merely to inspect licenses.
5. Run existing CI and review scope before promotion. No paid CI or administrative ruleset changes without separate authorization. A missing scan or failed check must remain visible.

## References
- https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository
- https://docs.github.com/en/code-security/concepts/supply-chain-security/dependency-review
- https://spdx.org/licenses/
- https://reuse.software/
- https://github.com/aboutcode-org/scancode-toolkit
- https://github.com/anchore/syft
