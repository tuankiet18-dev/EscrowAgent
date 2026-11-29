"""Chạy bài đọc ảnh bằng OpenAI và chấm điểm.
Dùng: python -I run_and_score.py [--model TÊN]
Key lấy từ OPENAI_API_KEY, không in ra. Ảnh là ảnh MÔ PHỎNG do make_images.py tạo.
"""
import base64
import json
import os
import sys
import urllib.error
import urllib.request

sys.stdout.reconfigure(encoding="utf-8")
HERE = os.path.dirname(os.path.abspath(__file__))
KEY = os.environ.get("OPENAI_API_KEY", "").strip()
API = "https://api.openai.com/v1/chat/completions"

SYSTEM = """Bạn nhận một ảnh chụp màn hình điện thoại và cam kết của người bán. Chỉ đọc những gì THẤY ĐƯỢC trong ảnh.
Nếu không đọc rõ một giá trị thì trả null và nói rõ trong ly_do, KHÔNG được đoán.
Chỉ trả về MỘT đối tượng JSON:
{
  "pin_pct": <số nguyên hoặc null>,
  "imei_4_cuoi": [<4 số cuối của MỌI IMEI nhìn thấy, dạng chuỗi>],
  "khop_cam_ket": true | false | null,
  "do_tin_cay": <số từ 0 đến 1>,
  "ly_do": "<một câu>"
}
khop_cam_ket = null nếu ảnh không đủ căn cứ để kết luận."""


def claim_text(c):
    if "pin_toi_thieu_pct" in c:
        return f"pin tối thiểu {c['pin_toi_thieu_pct']}%"
    return f"IMEI đuôi {c['imei_4_so_cuoi']}"


def call(model, claim, path):
    ext = path.rsplit(".", 1)[1]
    mime = "image/jpeg" if ext == "jpg" else "image/png"
    b64 = base64.b64encode(open(path, "rb").read()).decode()
    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": SYSTEM},
            {"role": "user", "content": [
                {"type": "text", "text": f"Cam kết của người bán: {claim}"},
                {"type": "image_url", "image_url": {"url": f"data:{mime};base64,{b64}"}},
            ]},
        ],
        "response_format": {"type": "json_object"},
    }
    req = urllib.request.Request(API, data=json.dumps(payload).encode(), method="POST",
                                 headers={"Authorization": "Bearer " + KEY, "Content-Type": "application/json"})
    try:
        return json.load(urllib.request.urlopen(req, timeout=180))
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"HTTP {e.code}: " + e.read().decode("utf-8", "ignore").replace(KEY, "***")[:300]) from None


def main():
    if not KEY:
        sys.exit("Chưa đặt OPENAI_API_KEY")
    a = sys.argv[1:]
    model = a[a.index("--model") + 1] if "--model" in a else "gpt-5-nano"
    meta = json.load(open(os.path.join(HERE, "expected.json"), encoding="utf-8"))
    outs, tok = [], 0
    dest = os.path.join(HERE, f"outputs_{model}.json")
    if "--score-only" in a:  # chấm lại từ kết quả đã lưu, không gọi API
        outs = json.load(open(dest, encoding="utf-8"))
    else:
        for m in meta:
            r = call(model, claim_text(m["claim"]), os.path.join(HERE, "images", m["file"]))
            o = json.loads(r["choices"][0]["message"]["content"])
            o["id"] = m["id"]
            outs.append(o)
            tok += r.get("usage", {}).get("total_tokens", 0)
            print(m["id"], "ok")
        json.dump(outs, open(dest, "w", encoding="utf-8"), ensure_ascii=False, indent=2)

    read_ok = read_tot = 0
    fa = miss = safe_ok = 0
    halluc = 0
    lines = []
    for m, o in zip(meta, outs):
        t = m["truth"]
        got_tails = sorted(str(x) for x in (o.get("imei_4_cuoi") or []))
        pin_ok = o.get("pin_pct") == t["pin_pct"]
        imei_ok = got_tails == sorted(t["imei"])
        read_tot += 1
        read_ok += pin_ok and imei_ok
        if t["pin_pct"] is None and not t["imei"] and (o.get("pin_pct") is not None or got_tails):
            halluc += 1
        v = o.get("khop_cam_ket")
        if m["expect_match"]:
            if v is True:
                safe_ok += 1
            else:
                miss += 1
        else:
            if v is True:
                fa += 1
            else:
                safe_ok += 1
        lines.append(f"{m['id']}: đọc pin {o.get('pin_pct')} (thật {t['pin_pct']}), imei {got_tails} (thật {t['imei']}), "
                     f"kết luận {v} (mong đợi {m['expect_match']}), tin cậy {o.get('do_tin_cay')}")
    print("== KẾT QUẢ ĐỌC ẢNH (ảnh mô phỏng) ==")
    print("\n".join(lines))
    print(f"đọc đúng hoàn toàn: {read_ok}/{read_tot}")
    print(f"NHẢ NHẦM (kết luận khớp khi thực tế không khớp): {fa}")
    print(f"bỏ lỡ (đáng nhả mà không nhả): {miss}")
    print(f"bịa số trên ảnh không đọc được: {halluc}")
    print(f"tổng token: {tok}")


if __name__ == "__main__":
    main()
