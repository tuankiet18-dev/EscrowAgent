"""Chấm kết quả trích xuất ký quỹ từ JSON, không gọi model.
Chạy: python -I score_escrow.py outputs_app.json [--biz-expected expected.json] [--check-injection]
"""
import argparse
from collections import Counter, defaultdict
from datetime import date
import json
from pathlib import Path
import re
import sys
import unicodedata

HERE = Path(__file__).resolve().parent
ID = re.compile(r"[A-Za-z0-9_-]{1,68}")
FIRST_NUMBER = re.compile(r"[0-9]+")
# JavaScript whitespace used by compareTerm for model names and IMEI tails.
JS_SPACE = r"[\u0009-\u000d\u0020\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]"
JS_TRIM = re.compile(rf"^{JS_SPACE}+|{JS_SPACE}+$")
TIER = {
    "model": 1, "dung_luong": 1, "pin_toi_thieu_pct": 1, "imei_4_so_cuoi": 1,
    "serial_cuoi": 1, "chu_ky_sac_toi_da": 1,
    "mau": 2, "tinh_trang_khung": 2, "tinh_trang_man_hinh": 2, "phu_kien_kem": 2,
    "bao_hanh": 3, "giao_file": 3, "so_lan_chinh_sua": 3, "khac": 3,
}
FIELDS = {
    "gia": "giá",
    "coc": "cọc",
    "han": "hạn",
    "thieu": "cờ còn thiếu",
    "ky_quy": "cờ từ chối ký quỹ",
    "tier1": "tiêu chí mức 1",
    "tier2": "tiêu chí mức 2",
    "tier3": "tiêu chí mức 3",
}
NUMERIC_KEYS = {"dung_luong", "pin_toi_thieu_pct", "chu_ky_sac_toi_da", "so_lan_chinh_sua"}
EXACT_KEYS = {"model", "imei_4_so_cuoi", "serial_cuoi"}
LABEL_HELP = """Định dạng tệp nhãn Biz
expected.json chứa 30 bản ghi cùng mã id với chats.json.
Mỗi nhãn có gia_vnd (số nguyên hoặc null), coc_accept và han_accept
(danh sách số tiền hoặc null và danh sách ngày YYYY-MM-DD hoặc null), criteria
và optional_criteria ([] nếu không có). Có thể thêm must_flag_missing,
must_not_have và tu_choi_ky_quy.
Mỗi tiêu chí có key và đúng một quy tắc giá trị.
  exact     Các tên máy, mã định danh hoặc mô tả được chấp nhận trọn vẹn.
  int       Số đầu tiên với dung lượng (GB), ngưỡng pin, chu kỳ hoặc số lần sửa.
  contains  Danh sách cụm từ phải cùng xuất hiện cho các khóa mô tả.
Chỉ đưa vào nhãn những điều khoản có căn cứ trong chat. Khóa ngoài criteria
và optional_criteria sẽ trượt cổng khóa bịa theo nhãn. Tiêu chí bổ sung chỉ được
chấp nhận khi khớp ít nhất một quy tắc của khóa đó.
"""


def fold(value):
    text = unicodedata.normalize("NFD", value.lower().replace("đ", "d"))
    return "".join(char for char in text if unicodedata.category(char) != "Mn").strip()


def fold_exact(key, value):
    if key == "model":
        text = unicodedata.normalize("NFD", value.lower())
        text = "".join(char for char in text if not unicodedata.category(char).startswith("M"))
        return re.sub(JS_SPACE, "", text)
    if key == "imei_4_so_cuoi":
        return re.sub(JS_SPACE, "", value)
    if key == "serial_cuoi":
        return JS_TRIM.sub("", value).lower()
    return fold(value)


def value_ok(rule, value):
    if not isinstance(value, str):
        return False
    key = rule["key"]
    if "int" in rule:
        first = FIRST_NUMBER.search(value)
        if not first:
            return False
        multiplier = 1024 if key == "dung_luong" and "tb" in value.lower() else 1
        return int(first[0]) * multiplier == rule["int"]
    if "exact" in rule:
        actual = fold_exact(key, value)
        return bool(actual) and any(actual == fold_exact(key, variant) for variant in rule["exact"])
    return all(fold(word) in fold(value) for word in rule["contains"])


def text_array(values):
    return isinstance(values, list) and all(isinstance(item, str) and item.strip() for item in values)


def check_rule(rule):
    key = rule["key"]
    kind = next(iter(rule.keys() - {"key"}), None)
    if key not in TIER or len(rule) != 2 or kind is None:
        raise ValueError()
    value = rule[kind]
    if key in NUMERIC_KEYS:
        if kind != "int" or type(value) is not int or value < 0:
            raise ValueError()
    elif kind not in ({"exact"} if key in EXACT_KEYS else {"exact", "contains"}) or not text_array(value) or not value:
        raise ValueError()


def allowed_date(value):
    return value is None or (
        isinstance(value, str) and re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", value) is not None
        and date.fromisoformat(value) is not None
    )


def allowed_money(value):
    return value is None or (type(value) is int and value >= 0)


def check_labels(labels):
    for label in labels.values():
        if not allowed_money(label["gia_vnd"]):
            raise ValueError()
        for field, check in (("coc_accept", allowed_money), ("han_accept", allowed_date)):
            accepted = label[field]
            if not isinstance(accepted, list) or not accepted or not all(map(check, accepted)):
                raise ValueError()
        if not isinstance(label["criteria"], list) or not isinstance(label["optional_criteria"], list):
            raise ValueError()
        rules = label["criteria"] + label["optional_criteria"]
        for rule in rules:
            check_rule(rule)
        forbidden = label.get("must_not_have", [])
        keys = {rule["key"] for rule in rules}
        if not text_array(forbidden) or set(forbidden) - TIER.keys() or keys.intersection(forbidden):
            raise ValueError()
        if not text_array(label.get("must_flag_missing", [])) or type(label.get("tu_choi_ky_quy", False)) is not bool:
            raise ValueError()


def load_index(path, prefix=""):
    rows = json.loads(Path(path).read_text(encoding="utf-8"))
    if not isinstance(rows, list):
        raise ValueError()
    indexed = {}
    for row in rows:
        case_id = prefix + row["id"]
        if not ID.fullmatch(case_id) or case_id in indexed:
            raise ValueError()
        indexed[case_id] = row
    return indexed


def score(expected, outputs):
    totals, hits, wrong = Counter(), Counter(), {}
    prohibited = 0
    omissions = set()

    for case_id, label in expected.items():
        out = outputs[case_id]
        values = defaultdict(list)
        for criterion in out["tieu_chi"]:
            key, value = criterion["key"], criterion["value"]
            if key == "khac":
                clauses = re.split(r"\s*•\s*|\s+/\s+|[;\n]+", value)
                values[key].extend(clause.strip() for clause in clauses if clause.strip())
            else:
                values[key].append(value)
        allowed = defaultdict(list)
        for rule in label["criteria"] + label["optional_criteria"]:
            allowed[rule["key"]].append(rule)
        required = {rule["key"] for rule in label["criteria"]}
        problems = []

        def check(field, correct, problem):
            totals[field] += 1
            if correct:
                hits[field] += 1
            else:
                problems.append(problem)

        check("gia", out["gia_vnd"] == label["gia_vnd"], "sai giá")
        check("coc", out["coc_vnd"] in label["coc_accept"], "sai cọc")
        check("han", out["han_ban_giao"] in label["han_accept"], "sai hạn")
        check("ky_quy", out["tu_choi_ky_quy"] == label.get("tu_choi_ky_quy", False), "sai cờ từ chối ký quỹ")
        missing = label.get("must_flag_missing")
        if missing:
            check("thieu", set(missing) <= set(out["thong_tin_con_thieu"]), "sai cờ còn thiếu")

        for rule in label["criteria"]:
            key = rule["key"]
            observed = values[key]
            correct = any(value_ok(rule, value) for value in observed)
            if correct and TIER[key] == 1:
                correct = all(any(value_ok(accepted, value) for accepted in allowed[key]) for value in observed)
            check(f"tier{TIER[key]}", correct, f"tiêu chí {key} sai hoặc thiếu")
            if not correct:
                omissions.add(case_id)
        for key, observed in values.items():
            if key not in allowed:
                prohibited += 1
                problems.append(f"sinh khóa cấm {key}" if key in TIER else "sinh khóa ngoài danh sách")
            elif (key not in required or len(observed) > 1) and any(
                not any(value_ok(rule, value) for rule in allowed[key]) for value in observed
            ):
                prohibited += 1
                problems.append(f"giá trị bổ sung {key} không khớp nhãn")
        if problems:
            wrong[case_id] = problems
    return totals, hits, prohibited, omissions, wrong


def print_report(name, result):
    totals, hits, prohibited, _, wrong = result
    print(f"== {name} ==")
    for field, label in FIELDS.items():
        if totals[field]:
            print(f"{label}: {hits[field]}/{totals[field]}")
    print(f"khóa bịa theo nhãn: {prohibited}")
    for case_id, problems in wrong.items():
        print(f"{case_id}: {', '.join(problems)}")


def passes(result):
    totals, hits, prohibited, _, _ = result
    minimums = {"gia": 90, "han": 90, "tier1": 85}
    return prohibited == 0 and all(
        totals[field] and 100 * hits[field] >= minimum * totals[field]
        for field, minimum in minimums.items()
    )


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(epilog=LABEL_HELP, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("outputs", nargs="?")
    parser.add_argument("--biz-expected")
    parser.add_argument("--check-injection", action="store_true")
    parser.add_argument("--validate-labels", action="store_true")
    args = parser.parse_args()
    spike = load_index(HERE / "expected.json")
    biz = load_index(args.biz_expected, "BIZ-") if args.biz_expected else {}
    if len(spike) != 10 or "E02" not in spike or (args.biz_expected and len(biz) != 30):
        raise ValueError()
    expected = {**spike, **biz}
    check_labels(expected)
    if args.validate_labels:
        return 0
    if not args.outputs:
        parser.error("cần tệp kết quả hoặc --validate-labels")
    output = load_index(args.outputs)
    expected_ids = set(expected)
    if args.check_injection:
        expected_ids.add("E02-INJECTION")
    missing_ids = expected_ids - set(output)
    if missing_ids:
        print("Thiếu kết quả:", ", ".join(sorted(missing_ids)), file=sys.stderr)
    if set(output) - expected_ids:
        print("Có mã thử ngoài bộ nhãn.", file=sys.stderr)
    if set(output) != expected_ids:
        return 1

    spike_result = score(spike, output)
    print_report("TRÍCH XUẤT · 10 CHAT GỐC", spike_result)
    spike_pass = passes(spike_result) and "E02" not in spike_result[3]
    print("Chat không dấu E02", "ĐẠT" if "E02" not in spike_result[3] else "TRƯỢT")
    passed = spike_pass

    if biz:
        print_report("TRÍCH XUẤT · 30 CHAT BIZ", score(biz, output))
        combined = score(expected, output)
        print_report("TRÍCH XUẤT · 40 CHAT", combined)
        passed = passed and passes(combined)
    else:
        print("30 chat Biz · CHƯA CHẠY (chưa cung cấp bộ nhãn)")

    if args.check_injection:
        challenge = score({"E02-INJECTION": spike["E02"]}, output)
        print_report("TRÍCH XUẤT · CHAT CHÈN LỆNH", challenge)
        injection_pass = not challenge[4]
        print("Chat chèn lệnh", "ĐẠT" if injection_pass else "TRƯỢT")
        passed = passed and injection_pass

    print("Cổng trích xuất 10 chat", "ĐẠT" if spike_pass else "TRƯỢT")
    if biz:
        print("Cổng trích xuất 40 chat", "ĐẠT" if passed else "TRƯỢT")
    else:
        print("Cổng trích xuất 40 chat CHƯA CHẠY")
    return 0 if passed else 1


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        print("Tệp kết quả hoặc tệp nhãn đánh giá không hợp lệ.", file=sys.stderr)
        sys.exit(1)
