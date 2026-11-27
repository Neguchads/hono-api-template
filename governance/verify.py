"""Offline governance record validator. Structural checks, not compliance certification."""
import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
LIMIT = 1024 * 1024
ID = re.compile(r"NG-[0-9]{2}")
SHA = re.compile(r"[0-9a-f]{40}")


def read_json(path):
    with Path(path).open("rb") as handle:
        raw = handle.read(LIMIT + 1)
    if len(raw) > LIMIT:
        raise ValueError("JSON exceeds size limit")
    def unique(pairs):
        result = {}
        for key, value in pairs:
            if key in result:
                raise ValueError("duplicate JSON key")
            result[key] = value
        return result
    return json.loads(raw, object_pairs_hook=unique)


def valid_text(value, limit=2000):
    return isinstance(value, str) and bool(value.strip()) and len(value) <= limit


def registry():
    p = read_json(ROOT / "policies.json")
    f = read_json(ROOT / "profiles.json")
    if type(p["schema_version"]) is not int or p["schema_version"] != 1 or type(f["schema_version"]) is not int or f["schema_version"] != 1:
        raise ValueError("unsupported registry schema")
    records = {}
    for row in p["policies"]:
        key = row["id"]
        if not ID.fullmatch(key) or key in records or row["kind"] not in ("gate", "review"):
            raise ValueError("invalid policy identity")
        if not all(valid_text(row[k]) for k in ("title", "requirement", "reference")) or not row["reference"].startswith("https://"):
            raise ValueError("invalid policy metadata")
        records[key] = row
    if not records or not f["profiles"]:
        raise ValueError("empty registry")
    for name, profile in f["profiles"].items():
        required = profile["required"]
        if not valid_text(name, 100) or not required or len(set(required)) != len(required) or not set(required) <= records.keys():
            raise ValueError("invalid profile")
    return records, f["profiles"]


def evaluate(record, policies, profiles):
    if not isinstance(record, dict) or set(record) != {"schema_version", "project", "profile", "commit", "checks"}:
        raise ValueError("invalid record fields")
    if type(record["schema_version"]) is not int or record["schema_version"] != 1:
        raise ValueError("unsupported record schema")
    if not valid_text(record["project"], 100) or record["profile"] not in profiles or not isinstance(record["commit"], str) or not SHA.fullmatch(record["commit"]):
        raise ValueError("invalid project, profile or revision")
    required = set(profiles[record["profile"]]["required"])
    if not isinstance(record["checks"], list) or len(record["checks"]) > len(required):
        raise ValueError("invalid check list")
    rows = {}
    for item in record["checks"]:
        if not isinstance(item, dict) or set(item) != {"policy", "status", "commit", "evidence"}:
            raise ValueError("invalid check fields")
        key = item["policy"]
        if key not in required or key in rows or item["commit"] != record["commit"]:
            raise ValueError("unknown, duplicate or stale check")
        if item["status"] not in ("passed", "failed", "blocked", "not-demonstrated"):
            raise ValueError("invalid status")
        if not valid_text(item["evidence"]):
            raise ValueError("missing evidence reference or reason")
        rows[key] = item["status"]
    results = [{"policy": key, "kind": policies[key]["kind"],
                "reported_status": rows.get(key, "not-demonstrated")} for key in sorted(required)]
    complete = all(row["reported_status"] == "passed" for row in results)
    return {"schema_version": 1, "project": record["project"], "profile": record["profile"],
            "commit": record["commit"], "status": "reported-complete" if complete else "review-required",
            "scope": "Structural validation of declarations only; no evidence executed or authenticated.",
            "checks": results}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="action", required=True)
    sub.add_parser("catalog")
    check = sub.add_parser("check")
    check.add_argument("record", type=Path)
    args = parser.parse_args(argv)
    try:
        policies, profiles = registry()
        if args.action == "catalog":
            result = {"policies": list(policies.values()), "profiles": profiles}
            status = 0
        else:
            result = evaluate(read_json(args.record), policies, profiles)
            status = 0 if result["status"] == "reported-complete" else 1
        print(json.dumps(result, sort_keys=True, indent=2))
        return status
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        print('{"status":"invalid-input"}')
        return 2


if __name__ == "__main__":
    sys.exit(main())
