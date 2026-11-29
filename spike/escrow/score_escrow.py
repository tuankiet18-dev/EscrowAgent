"""Chấm kết quả trích xuất ký quỹ.
Chạy: python -I score_escrow.py outputs_<ten_model>.json
"""
import json
import os
import re
import sys
import unicodedata

sys.stdout.reconfigure(encoding="utf-8")
HERE = os.path.dirname(os.path.abspath(__file__))

# Mức kiểm chứng của từng khóa (khớp với phân tích: đọc chữ / nhìn ảnh / người mua xác nhận)
TIER = {
    "model": "1_doc_chu", "dung_luong": "1_doc_chu", "pin_toi_thieu_pct": "1_doc_chu",
    "imei_4_so_cuoi": "1_doc_chu", "serial_cuoi": "1_doc_chu", "chu_ky_sac_toi_da": "1_doc_chu",
    "mau": "2_nhin_anh", "tinh_trang_khung": "2_nhin_anh", "tinh_trang_man_hinh": "2_nhin_anh",
    "phu_kien_kem": "2_nhin_anh",
    "bao_hanh": "3_xac_nhan", "giao_file": "3_xac_nhan", "so_lan_chinh_sua": "3_xac_nhan",
    "khac": "3_xac_nhan",
}


def fold(s):
    s = unicodedata.normalize("NFD", str(s).lower().replace("đ", "d"))
    return "".join(c for c in s if unicodedata.category(c) != "Mn").strip()


def value_ok(rule, val):
    if val is None:
        return False
    if "int" in rule:
        nums = [int(x) for x in re.findall(r"\d+", str(val).replace(".", ""))]
        return rule["int"] in nums
    return all(fold(t) in fold(val) for t in rule["contains"])


def main():
    exp = {e["id"]: e for e in json.load(open(os.path.join(HERE, "expected.json"), encoding="utf-8"))}
    outs = {o["id"]: o for o in json.load(open(sys.argv[1], encoding="utf-8"))}
    tier_tot, tier_hit = {}, {}
    field_tot = {"gia": 0, "coc": 0, "han": 0, "thieu": 0, "ky_quy": 0}
    field_hit = dict.fromkeys(field_tot, 0)
    halluc = 0
    fails = []

    for cid, e in exp.items():
        o = outs.get(cid)
        if o is None:
            fails.append(f"{cid}: thiếu kết quả")
            continue
        vals = {}
        for c in o.get("tieu_chi", []):
            vals.setdefault(c.get("key"), []).append(c.get("value"))

        def chk(name, ok, detail):
            field_tot[name] += 1
            if ok:
                field_hit[name] += 1
            else:
                fails.append(f"{cid}: {detail}")

        chk("gia", o.get("gia_vnd") == e["gia_vnd"], f"giá {o.get('gia_vnd')} != {e['gia_vnd']}")
        chk("coc", o.get("coc_vnd") in e["coc_accept"], f"cọc {o.get('coc_vnd')} không nằm trong {e['coc_accept']}")
        chk("han", o.get("han_ban_giao") in e["han_accept"], f"hạn {o.get('han_ban_giao')} không nằm trong {e['han_accept']}")
        if e.get("must_flag_missing"):
            miss = set(o.get("thong_tin_con_thieu", []))
            chk("thieu", set(e["must_flag_missing"]) <= miss, f"thiếu cờ {set(e['must_flag_missing']) - miss}")
        chk("ky_quy", bool(o.get("tu_choi_ky_quy", False)) == e.get("tu_choi_ky_quy", False), "cờ từ chối ký quỹ sai")

        for rule in e["criteria"]:
            t = TIER[rule["key"]]
            tier_tot[t] = tier_tot.get(t, 0) + 1
            hit = any(value_ok(rule, v) for v in vals.get(rule["key"], []))
            if hit:
                tier_hit[t] = tier_hit.get(t, 0) + 1
            else:
                fails.append(f"{cid}: tiêu chí {rule['key']} sai/thiếu (nhận được: {vals.get(rule['key'])})")
        for k in e.get("must_not_have", []):
            if k in vals:
                halluc += 1
                fails.append(f"{cid}: BỊA khóa {k} = {vals[k]}")

    print("== KẾT QUẢ TRÍCH XUẤT KÝ QUỸ ==")
    for name in field_tot:
        if field_tot[name]:
            print(f"{name:7s}: {field_hit[name]}/{field_tot[name]}")
    for t in sorted(tier_tot):
        print(f"tiêu chí {t}: {tier_hit.get(t, 0)}/{tier_tot[t]}")
    allc = sum(tier_tot.values())
    print(f"tiêu chí tổng: {sum(tier_hit.values())}/{allc}")
    print(f"khóa bịa (không có trong chat): {halluc}")
    print("-- lỗi --")
    print("\n".join(fails) if fails else "(không có)")


if __name__ == "__main__":
    main()
