import json
import tempfile
import unittest
from pathlib import Path

from governance.verify import evaluate, read_json, registry


class GovernanceTests(unittest.TestCase):
    def setUp(self):
        self.policies, self.profiles = registry()
        self.commit = "a" * 40
        self.record = {"schema_version": 1, "project": "fixture", "profile": "general",
                       "commit": self.commit, "checks": []}

    def check(self):
        return evaluate(self.record, self.policies, self.profiles)

    def test_missing_is_not_demonstrated(self):
        result = self.check()
        self.assertEqual(result["status"], "review-required")
        self.assertTrue(all(x["reported_status"] == "not-demonstrated" for x in result["checks"]))

    def test_complete_is_only_declared(self):
        self.record["checks"] = [
            {"policy": key, "status": "passed", "commit": self.commit, "evidence": "synthetic fixture"}
            for key in self.profiles["general"]["required"]]
        self.assertEqual(self.check()["status"], "reported-complete")
        self.record["checks"][0]["status"] = "failed"
        self.assertEqual(self.check()["status"], "review-required")

    def test_stale_unknown_duplicate_or_missing_evidence_rejected(self):
        base = {"policy": "NG-01", "status": "passed", "commit": self.commit, "evidence": "fixture"}
        for changes in [{"policy": "NG-99"}, {"commit": "b" * 40}, {"evidence": ""},
                        {"status": "waived"}]:
            with self.subTest(changes=changes):
                self.record["checks"] = [base | changes]
                with self.assertRaises(ValueError):
                    self.check()
        self.record["checks"] = [base, base]
        with self.assertRaises(ValueError):
            self.check()

    def test_json_duplicate_keys_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            p = Path(directory) / "record.json"
            p.write_text('{"profile":"general","profile":"backend"}', encoding="utf-8")
            with self.assertRaises(ValueError):
                read_json(p)

    def test_all_profiles_have_valid_policies(self):
        for name, profile in self.profiles.items():
            self.assertTrue(set(profile["required"]) <= self.policies.keys(), name)


if __name__ == "__main__":
    unittest.main()
