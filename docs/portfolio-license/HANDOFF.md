# Portfolio License Handoff

Checkpoint: 2026-12-02 (America/Sao_Paulo). Evidence ledger: private issue #26. Base development: 9cc408d4ef5bfc4332f1813b6c5d10d9bc50ac82.

| Repository | Default-branch SHA | Verified metadata / tree evidence | Next step |
|---|---|---|---|
| arkane-kosmos | b52bce683d4e4d15c8a8bcb7312cfc7516e5ec39 | Private, active, non-fork; backend/LICENSE text says MIT License / Proprietary Core Engine; existing .github/workflows/license-policy.yml scans runtime dependencies and blocks AGPL | Ambiguous terms: inspect history and scope; preserve existing grants; assess workflow coverage, development triggers and untrusted dependency installation risks |
| PoseCloneSystem | 65666780ecb3b784ca699ba2ffa4bfcac3a56bf6 | Private, active, non-fork; no license-like path in returned non-truncated tree | Check README, source provenance, assets and prior grants; candidate scoped proprietary terms only after proof |
| codex-config-bootstrap-private | f299350491e8dfd96dd37bb5ac02fec843bc7fb0 | Private, active, non-fork; no license-like path in returned non-truncated tree | Check imported configurations, author rights and upstream terms; candidate scoped proprietary notice only after proof |
| chad-bot | 6f752e05a378ea66c87974763abe49226d68a783 | Private, active fork; parent and source Chads-Devs/chad-bot; package.json and package-lock.json; no license-like path found | Upstream history and dependency inspection; no write |
| Navi-OS | b777d1200adf5fc061680686a918f6db91f9d5be | Private, active, non-fork; docs/history/LICENSE_ADMISSION.md, root manifests; no root license-like path | Existing provenance review remains open; no blanket proprietary grant |

Listing coverage: offset 0 = 100, offset 100 = 0. NAVI-OS was not among the first page results yet is separately accessible; true total unknown. No full scanner or CI run, no contributor-rights verification, no LICENSE change. GitHub metadata does not establish copyright ownership. Existing PRs #24, #21, #20, #17, #16 and #8 do not touch these new documentation paths. No administrative settings changed.

Proposed notice for verified original private materials ONLY (not effective): Copyright (c) [year] [verified rights holder]. All rights reserved. Access and use of the proprietary materials expressly identified in an approved scope document are limited to written authorization; no permission to redistribute, sublicense, commercially exploit or disclose is granted by this notice. Existing third-party licenses, prior lawful grants and mandatory statutory rights remain unaffected. Obtain exact per-project owner approval before application.

Next run: update issue #26, verify upstream, reconcile portfolio listing, prioritize blockers, preserve prior automation gates.
