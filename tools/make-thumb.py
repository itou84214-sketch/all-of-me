#!/usr/bin/env python3
"""
作品のサムネイルを作るスクリプト

使い方（portfolio フォルダの中で）:

    python tools/make-thumb.py "画像のパス" 作品のslug

例:

    python tools/make-thumb.py "C:\\Users\\itou8\\Pictures\\channel.png" yuru-asa-cafe

やること:
    1. どんな大きさの画像でも 1600 x 881（サイトの比率）に整える
    2. 容量を抑えた JPEG にする
    3. assets/thumbs/<slug>.jpg に保存する

整えかたは 2 通り選べます。

    （既定）--mode cover    …  切り抜いて全面を埋める。端が少し切れます
            --mode contain  …  切らずに収めて、余った所を背景色で埋めます

    背景色は --bg で変えられます（既定は画像の隅の色を自動で拾います）。

必要なもの: Python と Pillow。入っていなければ
    python -m pip install Pillow
"""
import argparse
import re
import sys
from pathlib import Path

try:
    from PIL import Image
except ImportError:
    sys.exit("Pillow が入っていません。  python -m pip install Pillow  を実行してください。")

ROOT = Path(__file__).resolve().parent.parent
CSS = ROOT / "assets" / "style.css"
OUT_DIR = ROOT / "assets" / "thumbs"

# 出力する横幅。詳細ページでの最大表示幅のおよそ 2 倍にしてあります
WIDTH = 1600


def target_size():
    """assets/style.css の --thumb-ratio を読んで、出力サイズを決める。
    CSS 側を変えたら、このスクリプトの出力も自動で追従します。"""
    try:
        text = CSS.read_text(encoding="utf-8")
        m = re.search(r"--thumb-ratio:\s*([\d.]+)\s*/\s*([\d.]+)\s*;", text)
        if m:
            ratio = float(m.group(1)) / float(m.group(2))
            return WIDTH, round(WIDTH / ratio)
    except OSError:
        pass
    return 1600, 881   # 読めなかったときの既定


def corner_color(im):
    """四隅の色の平均。余白を埋める色として使います"""
    w, h = im.size
    pts = [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]
    cols = [im.getpixel(p)[:3] for p in pts]
    return tuple(sum(c[i] for c in cols) // len(cols) for i in range(3))


def main():
    ap = argparse.ArgumentParser(add_help=True)
    ap.add_argument("src", help="元になる画像のパス")
    ap.add_argument("slug", help="作品の slug（data/works.js に書いた値）")
    ap.add_argument("--mode", choices=["cover", "contain"], default="cover",
                    help="cover=切り抜いて埋める / contain=切らずに収める")
    ap.add_argument("--bg", default=None, help="contain のときの背景色（例: #111111）")
    ap.add_argument("--quality", type=int, default=84, help="JPEG の品質（既定 84）")
    args = ap.parse_args()

    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", args.slug):
        sys.exit(f"slug が不正です: {args.slug}（半角英小文字・数字・ハイフンのみ）")

    src = Path(args.src).expanduser()
    if not src.exists():
        sys.exit(f"画像が見つかりません: {src}")

    tw, th = target_size()
    im = Image.open(src).convert("RGB")
    print(f"元画像: {im.size[0]} x {im.size[1]}")

    if args.mode == "cover":
        # 縦横比を保ったまま、足りないほうに合わせて拡大 → 中央を切り出す
        scale = max(tw / im.width, th / im.height)
        im2 = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
        left = (im2.width - tw) // 2
        top = (im2.height - th) // 2
        out = im2.crop((left, top, left + tw, top + th))
        cut = 100 - round(tw * th / (im2.width * im2.height) * 100)
        print(f"切り抜き: 約 {cut}% を切り落としました")
    else:
        # 全体が収まるように縮めて、余った所を背景色で埋める
        scale = min(tw / im.width, th / im.height)
        im2 = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
        bg = args.bg or corner_color(im)
        if isinstance(bg, str):
            bg = bg.lstrip("#")
            bg = tuple(int(bg[i:i + 2], 16) for i in (0, 2, 4))
        out = Image.new("RGB", (tw, th), bg)
        out.paste(im2, ((tw - im2.width) // 2, (th - im2.height) // 2))
        print(f"余白の色: rgb{bg}")

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    dst = OUT_DIR / f"{args.slug}.jpg"
    out.save(dst, "JPEG", quality=args.quality, optimize=True, progressive=True)

    kb = dst.stat().st_size / 1024
    print(f"書き出し: assets/thumbs/{args.slug}.jpg  {tw} x {th}  {kb:.0f} KB")
    if kb > 400:
        print("※ 少し重いです。--quality 78 くらいまで下げてもよいかもしれません。")
    print("")
    print("このあと  node tools/build.mjs  を実行すると、ページに反映されます。")


if __name__ == "__main__":
    main()
