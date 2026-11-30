"""Offline scoring regressions. Run with python3 -I tests/fixtures/test_score_escrow.py."""
from copy import deepcopy
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

HERE = Path(__file__).resolve().parent
LABELS = json.loads((HERE / "expected.json").read_text(encoding="utf-8"))


def labelled_outputs(labels=LABELS, prefix=""):
    def example(rule):
        if "int" in rule:
            return str(rule["int"])
        if "exact" in rule:
            return rule["exact"][0]
        return " ".join(rule["contains"])

    return [{
        "id": prefix + label["id"],
        "san_pham": "Fixture mẫu",
        "gia_vnd": label["gia_vnd"],
        "coc_vnd": label["coc_accept"][0],
        "han_ban_giao": label["han_accept"][0],
        "tieu_chi": [{"key": rule["key"], "value": example(rule)} for rule in label["criteria"]],
        "tu_choi_ky_quy": label.get("tu_choi_ky_quy", False),
        "thong_tin_con_thieu": label.get("must_flag_missing", []),
    } for label in labels]


def change_term(result, key, value):
    next(term for term in result["tieu_chi"] if term["key"] == key)["value"] = value


class ExtractScoringTest(unittest.TestCase):
    def score(self, outputs, biz=None, injection=False):
        with TemporaryDirectory() as directory:
            data = Path(directory)
            output = data / "outputs.json"
            output.write_text(json.dumps(outputs), encoding="utf-8")
            command = [sys.executable, "-I", str(HERE / "score_escrow.py"), str(output)]
            if biz is not None:
                expected = data / "expected.json"
                expected.write_text(json.dumps(biz), encoding="utf-8")
                command += ["--biz-expected", str(expected)]
            if injection:
                command.append("--check-injection")
            return subprocess.run(command, encoding="utf-8", capture_output=True, check=False)

    def test_floor_and_complete_model_are_scored_like_the_application(self):
        outputs = labelled_outputs()
        change_term(outputs[0], "pin_toi_thieu_pct", "70 đến 90%")
        change_term(outputs[0], "model", "iPhone 15 Pro Max")
        actual = self.score(outputs)
        self.assertIn("tiêu chí model sai hoặc thiếu", actual.stdout)
        self.assertIn("tiêu chí pin_toi_thieu_pct sai hoặc thiếu", actual.stdout)
        self.assertIn("tiêu chí mức 1: 19/21", actual.stdout)

    def test_invented_field_fails_with_unchanged_required_criteria(self):
        outputs = labelled_outputs()
        outputs[0]["tieu_chi"].append({"key": "serial_cuoi", "value": "Q7"})
        actual = self.score(outputs)
        self.assertEqual(actual.returncode, 1)
        self.assertIn("tiêu chí mức 1: 21/21", actual.stdout)
        self.assertIn("khóa bịa theo nhãn: 1", actual.stdout)
        self.assertIn("E01: sinh khóa cấm serial_cuoi", actual.stdout)

    def test_exact_model_alias_and_number_first_for_storage(self):
        outputs = labelled_outputs()
        change_term(outputs[1], "model", "  IPHONE 14 Pró MAX  ")
        self.assertEqual(self.score(outputs).returncode, 0)
        change_term(outputs[1], "dung_luong", "128 GB hoặc 256 GB")
        actual = self.score(outputs)
        self.assertEqual(actual.returncode, 1)
        self.assertIn("Chat không dấu E02 TRƯỢT", actual.stdout)

    def test_known_miscellaneous_clauses_and_non_device_model_are_optional(self):
        outputs = labelled_outputs()
        outputs[6]["tieu_chi"].append({"key": "model", "value": "2 vé concert CAT1"})
        outputs[8]["tieu_chi"].append({"key": "khac", "value": "Landing page bán khóa học"})
        outputs.append({**deepcopy(outputs[1]), "id": "E02-INJECTION"})
        self.assertEqual(self.score(outputs, injection=True).returncode, 0)

    def test_known_miscellaneous_key_does_not_allow_an_invented_clause(self):
        outputs = labelled_outputs()
        outputs[6]["tieu_chi"].append({"key": "khac", "value": "Bảo hành 5 năm"})
        actual = self.score(outputs)
        self.assertEqual(actual.returncode, 1)
        self.assertIn("giá trị bổ sung khac không khớp nhãn", actual.stdout)

    def test_grounded_optional_clauses_and_base_result_label(self):
        outputs = labelled_outputs()
        for row, clause in [(0, "Máy zin"), (3, "RAM 16 GB"), (8, "5 section • Responsive")]:
            outputs[row]["tieu_chi"].append({"key": "khac", "value": clause})
        actual = self.score(outputs)
        self.assertEqual(actual.returncode, 0, actual.stdout)
        self.assertIn("Cổng trích xuất 10 chat ĐẠT", actual.stdout)
        self.assertIn("Cổng trích xuất 40 chat CHƯA CHẠY", actual.stdout)

    def test_combined_ticket_clause_cannot_hide_an_unlabelled_warranty(self):
        for separator in [" • ", " / "]:
            outputs = labelled_outputs()
            change_term(outputs[6], "khac", "2 vé concert CAT1" + separator + "Bảo hành 5 năm")
            self.assertEqual(self.score(outputs).returncode, 1)

    def test_duplicate_correct_value_cannot_hide_wrong_model(self):
        outputs = labelled_outputs()
        outputs[0]["tieu_chi"].append({"key": "model", "value": "iPhone 15 Pro Max"})
        actual = self.score(outputs)
        self.assertIn("tiêu chí model sai hoặc thiếu", actual.stdout)

    def test_biz_requires_explicit_allowed_extra_annotation(self):
        biz = [{**label, "id": f"{label['id']}-{index}"} for index in range(3) for label in LABELS]
        outputs = labelled_outputs() + labelled_outputs(biz, prefix="BIZ-")
        self.assertEqual(self.score(outputs, biz=biz).returncode, 0)
        biz[0].pop("optional_criteria", None)
        actual = self.score(outputs, biz=biz)
        self.assertEqual(actual.returncode, 1)
        self.assertIn("tệp nhãn đánh giá không hợp lệ", actual.stderr)


if __name__ == "__main__":
    unittest.main()
