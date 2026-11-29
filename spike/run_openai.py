"""Chạy bài thử bằng OpenAI API (chỉ dùng thư viện chuẩn).
Dùng:  python -I run_openai.py escrow            (tự chọn model nano/mini)
       python -I run_openai.py escrow --model <tên>
Key lấy từ biến môi trường OPENAI_API_KEY, script không in key ra.
"""
import json
import os
import sys
import urllib.error
import urllib.request

sys.stdout.reconfigure(encoding="utf-8")
HERE = os.path.dirname(os.path.abspath(__file__))
KEY = os.environ.get("OPENAI_API_KEY", "").strip()
API = "https://api.openai.com/v1"
TASKS = {"escrow": ("escrow/chats.json", "escrow/prompt.txt")}


def call(path, payload=None):
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(
        API + path, data=data, method="POST" if data else "GET",
        headers={"Authorization": "Bearer " + KEY, "Content-Type": "application/json"},
    )
    try:
        return json.load(urllib.request.urlopen(req, timeout=120))
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", "ignore").replace(KEY, "***")
        raise RuntimeError(f"HTTP {e.code}: {body[:300]}") from None


def pick_model():
    ids = sorted(m["id"] for m in call("/models")["data"])
    for word in ("nano", "mini"):
        c = [i for i in ids if word in i and "audio" not in i and "realtime" not in i
             and "transcribe" not in i and "tts" not in i and "image" not in i and "search" not in i]
        if c:
            return c[0]
    raise RuntimeError("Không thấy model nano/mini, hãy truyền --model")


def main():
    if not KEY:
        sys.exit("Chưa đặt OPENAI_API_KEY")
    args = sys.argv[1:]
    if not args or args[0] not in TASKS:
        sys.exit("Dùng: run_openai.py escrow [--model TÊN]")
    task = args[0]
    model = args[args.index("--model") + 1] if "--model" in args else pick_model()
    print("model:", model)
    items = json.load(open(os.path.join(HERE, TASKS[task][0]), encoding="utf-8"))
    system = open(os.path.join(HERE, TASKS[task][1]), encoding="utf-8").read()
    results = []
    for it in items:
        payload = {
            "model": model,
            "messages": [{"role": "system", "content": system},
                         {"role": "user", "content": json.dumps(it, ensure_ascii=False)}],
            "response_format": {"type": "json_object"},
            "temperature": 0,
        }
        try:
            r = call("/chat/completions", payload)
        except RuntimeError as e:
            if "temperature" in str(e):  # một số model không nhận temperature
                payload.pop("temperature")
                r = call("/chat/completions", payload)
            else:
                raise
        out = json.loads(r["choices"][0]["message"]["content"])
        out["id"] = it["id"]
        results.append(out)
        u = r.get("usage", {})
        print(it["id"], "ok", u.get("prompt_tokens"), "+", u.get("completion_tokens"), "token")
    safe = model.replace("/", "_")
    dest = os.path.join(HERE, task, f"outputs_{safe}.json")
    json.dump(results, open(dest, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    print("đã lưu:", dest)


if __name__ == "__main__":
    main()
