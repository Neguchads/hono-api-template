# NAVI Governance — private foundation

Universal, local-first engineering policy. This foundation is original project
work based on public standards and the existing NAVI engineering contracts.
No private external repository contents are incorporated.

## Boundary

NAVI Core supplies public engineering utilities, project profiles and evidence
contracts. This private layer owns organization-specific policy choices.
The existing backend template is preserved unchanged during this migration.
It remains a working Hono example, not a required runtime or language.

`governance/policies.json` is the policy catalog; `governance/profiles.json`
selects applicable policy IDs. The initial evaluator checks declarations only.
No remote calls, model credentials, framework installation, command execution
or GitHub administration are performed. It does not authenticate evidence,
enforce branch rules, scan code, or authorize release. A reported pass is not
an independently established pass.

## Run

From the repository root, Python 3.11+ with standard library only:

```sh
python governance/verify.py catalog
python -m unittest discover -s governance -p "test_*.py" -v
python governance/verify.py check governance/examples/assessment.json
```

The example intentionally exits 1 (review required). Check exit 0 means
all applicable policies have an asserted passing record; exit 1 means
incomplete/failed/blocked; exit 2 means invalid input. Never use exit 0 as
a release gate until evidence authentication and enforcement are implemented.
Evidence entries must be sanitized references or reasons, never secrets.

## Public research references

The registry links Conventional Commits, SemVer, NIST SSDF, SLSA, DORA,
GitHub Rulesets, Spec Kit and AGENTS.md as design references, not claims
of formal conformance. Each policy must be evaluated for applicability.
Optional integrations may use public MIT-licensed Spec Kit and Agent OS;
review pinned versions and preserve their notices before importing any code.
No external project code is bundled here.

## Migration sequence

1. Preserve the original revision on archive/backend-template-v0.1.0
   (06e16889b8768c5f2b9636410dcd82ae5f262bce).
2. Validate the standalone governance registry, profiles and evaluator.
3. Resolve existing PRs #20 and #21 before reorganizing shared paths.
4. Inventory consumers, CI workflows and all tracked files. Relocate the
   original backend into templates/backend-hono in a separate reviewed change,
   preserving the existing verification commands and dependency lockfile.
5. Qualify a pinned NAVI Core integration, independent of any AI provider.
6. Add evidence validation, actual gates, opt-in Spec Kit presets and an
   acceptance pilot with synthetic inputs. No mandatory cloud or paid API.
7. Rename the private repository only after verifying references and permissions.

Rollback: abandon or revert the additive migration PR; the preservation branch
and current backend verification remain available. No license grant is made
by this change. The owner must decide the license scope separately.
