import copy
import random
import unittest
from project import project, read_inputs, outputs


class Pilot(unittest.TestCase):
    def setUp(self):
        self.rows, self.t, self.p, self.h = read_inputs()

    def project(self):
        return project(self.rows, self.t, self.p, self.h)

    def test_baselines(self):
        s = self.project()["summary"]
        self.assertEqual((s["exhibits"], len(s["legacyCategories"]), s["unknownOccurrences"], s["visualizeExhibits"]), (171, 11, 743, 73))
        self.assertEqual(s["relations"], {"uses": 617, "contains": 81, "shares-key": 2})
        self.assertEqual(s["definitions"], {"basic":17,"composite":14,"pattern":19,"ai":7,"visualize":12})
        self.assertEqual(s["observedKinds"]["basic"],16)
        self.assertEqual(s["observedKinds"]["ai"],6)
        self.assertEqual((s["pilotExhibits"],s["undecidedExhibits"],s["pilotFamilies"],s["pilotFamilySubtypePairs"]),(20,151,5,12))

    def test_lossless_id_status_and_source(self):
        p = self.project()
        for i,original in enumerate(self.rows):
            r = p["inventory"][i]
            for k in ("id","name","legacyCategory","classification","source","status","unknowns"):
                self.assertEqual(original[k], r[k])
            for k,v in r["implementation"].items():
                self.assertEqual(original["implementation"][k],v)
        for category,mapping in p["summary"]["crosswalk"].items():
            self.assertEqual(sum(mapping.values()),p["summary"]["legacyCategories"][category])

    def test_deterministic(self):
        expected = outputs(self.project())
        random.Random(89).shuffle(self.rows)
        self.assertEqual(outputs(self.project()),expected)

    def test_styles_roles_and_state_not_types(self):
        p = {r["id"]: (r["family"],r["subtype"]) for r in self.project()["rows"]}
        self.assertEqual(len({p[i] for i in (1,2,3,4,5,8,12,82)}),1)
        self.assertEqual(p[6],p[7])
        self.assertNotEqual(p[1],p[6])
        self.assertNotEqual(p[1],p[10])
        for a,b in ((14,85),(16,95),(47,101),(62,64)):
            self.assertEqual(p[a][0],p[b][0])
            self.assertNotEqual(p[a][1],p[b][1])

    def test_alias_does_not_increase_counts(self):
        before = self.project()["summary"]
        self.p["aliases"]["command-button alternate"] = "button"
        self.assertEqual(self.project()["summary"],before)

    def test_normalized_duplicate_alias_rejected(self):
        self.p["aliases"]["  ＰＵＳＨ  ＢＵＴＴＯＮ "] = "button"
        with self.assertRaises(ValueError): self.project()

    def test_unresolved_alias_rejected(self):
        self.p["aliases"]["unknown"] = "not-a-family"
        with self.assertRaises(ValueError): self.project()

    def test_duplicate_exhibit_id_rejected(self):
        self.rows[-1]["id"] = 1
        with self.assertRaises(ValueError): self.project()

    def test_duplicate_pilot_id_rejected(self):
        self.p["rows"][-1]["id"] = 1
        with self.assertRaises(ValueError): self.project()

    def test_unproven_observation_rejected(self):
        self.p["sources"]["R1"]["axis"] = "chatgpt-observed"
        with self.assertRaises(ValueError): self.project()

    def test_unknown_source_reference_rejected(self):
        self.p["rows"][-1]["refs"].append("unknown")
        with self.assertRaises(ValueError): self.project()

    def test_unknown_candidate_status_rejected(self):
        self.p["candidates"][0]["state"] = "PASS"
        with self.assertRaises(ValueError): self.project()

    def test_unproven_primary_rejected(self):
        self.p["rows"][-1]["scope"] = "primary"
        with self.assertRaises(ValueError): self.project()


if __name__ == "__main__":
    unittest.main()
