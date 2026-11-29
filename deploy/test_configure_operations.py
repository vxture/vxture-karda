"""Focused checks for operational configuration boundaries, no real credentials."""
import unittest
from configure_operations import KEYS, merge_config, validate, assert_version

class ConfigurationTest(unittest.TestCase):
    def setUp(self):
        self.values = dict(zip(KEYS, ["fixture-workforce", "fixture-secret", "61d15a1d-2583-4fde-8d70-eb8368319d07", "on"]))
    def test_preserves_unrelated_and_removes_duplicate_keys(self):
        original = "# Keep\nOIDC_CLIENT_ID=karda\nDATABASE_URL=fixture\nKARDA_OPS_ENABLED=off\nexport KARDA_OPS_ENABLED=off\n"
        merged = merge_config(original, self.values)
        self.assertIn("OIDC_CLIENT_ID=karda\nDATABASE_URL=fixture\n", merged)
        self.assertEqual(merged.count("KARDA_OPS_ENABLED="), 1)
        self.assertIn("KARDA_OPS_ENABLED='on'", merged)
    def test_rejects_extra_fields_controls_and_tenant_reuse(self):
        for values in [{**self.values, "OIDC_CLIENT_ID": "wrong"}, {**self.values, KEYS[0]: "karda"}, {**self.values, KEYS[1]: "line\nbreak"}, {**self.values, KEYS[3]: "off"}, {**self.values, KEYS[2]: "invalid"}]:
            with self.assertRaises(ValueError):
                validate(values)
    def test_version_pin(self):
        sha = "a" * 40
        assert_version({"product": "karda", "gitSha": sha[:8]}, sha)
        for health in [{"product": "arda", "gitSha": sha[:8]}, {"product": "karda", "gitSha": "b" * 8}, {"product": "karda", "gitSha": ""}]:
            with self.assertRaises(ValueError):
                assert_version(health, sha)

if __name__ == "__main__":
    unittest.main()
