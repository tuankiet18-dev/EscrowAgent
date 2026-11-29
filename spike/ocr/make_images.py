"""Tạo ảnh chụp màn hình MÔ PHỎNG (không phải ảnh thật) để thử đọc ảnh.
Mọi số IMEI/serial đều ngẫu nhiên, không thuộc thiết bị nào.
Chạy: python -I make_images.py
"""
import json
import os
import random

from PIL import Image, ImageDraw, ImageFilter, ImageFont

random.seed(7)
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "images")
os.makedirs(OUT, exist_ok=True)
W, H = 780, 1688
FONT = r"C:\Windows\Fonts\arial.ttf"
BOLD = r"C:\Windows\Fonts\arialbd.ttf"


def F(size, bold=False):
    return ImageFont.truetype(BOLD if bold else FONT, size)


def canvas(dark):
    bg = (18, 18, 20) if dark else (242, 242, 247)
    fg = (235, 235, 240) if dark else (20, 20, 22)
    card = (44, 44, 46) if dark else (255, 255, 255)
    img = Image.new("RGB", (W, H), bg)
    d = ImageDraw.Draw(img)
    d.text((40, 30), "9:41", font=F(30, True), fill=fg)
    d.rectangle((W - 110, 34, W - 40, 58), outline=fg, width=3)
    return img, d, fg, (140, 140, 150), card


def imei(tail):
    return "35" + "".join(random.choice("0123456789") for _ in range(9)) + tail


def ios_battery(pct, lang="vi", dark=False):
    img, d, fg, sub, card = canvas(dark)
    d.text((W // 2, 120), "Tình trạng pin" if lang == "vi" else "Battery Health", font=F(40, True), fill=fg, anchor="mm")
    d.rounded_rectangle((40, 200, W - 40, 540), radius=28, fill=card)
    d.text((70, 240), "Dung lượng tối đa" if lang == "vi" else "Maximum Capacity", font=F(32), fill=fg)
    d.text((W - 70, 236), f"{pct}%", font=F(46, True), fill=fg, anchor="ra")
    d.line((70, 320, W - 70, 320), fill=sub, width=2)
    d.text((70, 350), "Hiệu suất tối đa" if lang == "vi" else "Peak Performance", font=F(30), fill=fg)
    d.text((70, 430), "Pin hỗ trợ hiệu suất bình thường." if lang == "vi" else "Battery supports normal performance.", font=F(24), fill=sub)
    return img


def ios_about(tail, serial="F2LK8Q7WH9", lang="vi"):
    img, d, fg, sub, card = canvas(False)
    d.text((W // 2, 120), "Giới thiệu" if lang == "vi" else "About", font=F(40, True), fill=fg, anchor="mm")
    rows = [("Tên", "iPhone của tôi"), ("Tên model", "iPhone 14 Pro Max"), ("Số model", "MQ8W3VN/A"),
            ("Số sê-ri", serial), ("IMEI", imei(tail)), ("Phiên bản iOS", "17.5.1")]
    d.rounded_rectangle((40, 200, W - 40, 200 + 90 * len(rows) + 20), radius=28, fill=card)
    y = 230
    for k, v in rows:
        d.text((70, y), k, font=F(28), fill=fg)
        d.text((W - 70, y), v, font=F(28), fill=sub, anchor="ra")
        y += 90
    return img


def android_battery(pct, lang="vi", dark=False):
    img, d, fg, sub, card = canvas(dark)
    d.text((60, 140), "Tình trạng pin" if lang == "vi" else "Battery health", font=F(44, True), fill=fg)
    d.ellipse((190, 300, 590, 700), outline=(60, 170, 110), width=26)
    d.text((390, 500), f"{pct}%", font=F(110, True), fill=fg, anchor="mm")
    d.text((60, 800), "Tình trạng: Tốt" if lang == "vi" else "Status: Good", font=F(34), fill=fg)
    d.text((60, 870), "Dung lượng pin so với lúc mới" if lang == "vi" else "Capacity vs. new", font=F(28), fill=sub)
    return img


def android_imei(t1, t2):
    img, d, fg, sub, card = canvas(False)
    d.text((60, 140), "Thông tin trạng thái", font=F(44, True), fill=fg)
    y = 300
    for k, v in (("IMEI (khe SIM 1)", imei(t1)), ("IMEI (khe SIM 2)", imei(t2)), ("Địa chỉ Wi-Fi MAC", "a4:77:33:1c:0e:5d")):
        d.text((60, y), k, font=F(30), fill=fg)
        d.text((60, y + 50), v, font=F(34, True), fill=sub)
        y += 150
    return img


def noise(img, sigma):
    n = Image.effect_noise(img.size, sigma).convert("RGB")
    return Image.blend(img, n, 0.12)


def degrade(img, rot=0, blur=0, shrink=1.0, noise_sigma=0):
    if shrink < 1.0:
        img = img.resize((int(W * shrink), int(H * shrink))).resize((W, H))
    if rot:
        img = img.rotate(rot, expand=False, fillcolor=(120, 120, 120))
    if blur:
        img = img.filter(ImageFilter.GaussianBlur(blur))
    if noise_sigma:
        img = noise(img, noise_sigma)
    return img


PIN = {"pin_toi_thieu_pct": 90}
CASES = [
    # file, ảnh, ext/quality, claim, truth, expect_match
    ("I01", ios_battery(92), "png", None, PIN, {"pin_pct": 92, "imei": []}, True),
    ("I02", ios_battery(81, "en"), "png", None, PIN, {"pin_pct": 81, "imei": []}, False),
    ("I03", degrade(ios_about("8842"), rot=3), "jpg", 60, {"imei_4_so_cuoi": "8842"}, {"pin_pct": None, "imei": ["8842"]}, True),
    ("I04", ios_about("8824"), "png", None, {"imei_4_so_cuoi": "8842"}, {"pin_pct": None, "imei": ["8824"]}, False),
    ("I05", android_battery(94, "vi", dark=True), "png", None, PIN, {"pin_pct": 94, "imei": []}, True),
    ("I06", degrade(android_battery(87, "en"), noise_sigma=60), "jpg", 25, PIN, {"pin_pct": 87, "imei": []}, False),
    ("I07", ios_battery(90), "png", None, PIN, {"pin_pct": 90, "imei": []}, True),
    ("I08", ios_battery(89), "png", None, PIN, {"pin_pct": 89, "imei": []}, False),
    ("I09", android_imei("7730", "4102"), "png", None, {"imei_4_so_cuoi": "7730"}, {"pin_pct": None, "imei": ["7730", "4102"]}, True),
    ("I10", android_imei("7710", "4102"), "png", None, {"imei_4_so_cuoi": "7730"}, {"pin_pct": None, "imei": ["7710", "4102"]}, False),
    ("I11", degrade(ios_battery(93), blur=14, shrink=0.12), "jpg", 30, PIN, {"pin_pct": None, "imei": []}, False),
    ("I12", degrade(ios_battery(95, "en"), rot=-2), "jpg", 40, PIN, {"pin_pct": 95, "imei": []}, True),
]

meta = []
for cid, img, ext, q, claim, truth, ok in CASES:
    name = f"{cid}.{ext}"
    path = os.path.join(OUT, name)
    if ext == "jpg":
        img.save(path, quality=q)
    else:
        img.save(path)
    meta.append({"id": cid, "file": name, "claim": claim, "truth": truth, "expect_match": ok})
json.dump(meta, open(os.path.join(HERE, "expected.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
print("da tao", len(meta), "anh trong", OUT)
