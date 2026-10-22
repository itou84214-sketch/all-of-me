#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
works-src/ の作品フォルダを読み取って、サイトのデータに変換するスクリプト

使い方（portfolio フォルダの中で）:

    python tools/import-works.py
    node tools/build.mjs

やること:
    1. works-src/<slug>/work.txt を読む
    2. cover 画像を 1600x881 に整えて assets/thumbs/<slug>.jpg に保存する
    3. process/ の画像を軽くして assets/works/<slug>/01.jpg … に保存する
       （説明文はファイル名から取ります）
    4. 以上を data/works.generated.js に書き出す

元の画像は works-src/ に置いたまま触りません。
assets/ に入るのは、サイト用に軽くしたコピーです。

必要なもの: Python と Pillow
    python -m pip install Pillow
"""

import json
import re
import sys
import unicodedata
from pathlib import Path

try:
    from PIL import Image, ImageOps
except ImportError:
    sys.exit(
        "Pillow が入っていません。次を実行してから、もう一度試してください。\n"
        "    python -m pip install Pillow"
    )

# Windows のコンソールでも日本語が化けにくいように
for _s in (sys.stdout, sys.stderr):
    try:
        _s.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = ROOT / "works-src"
THUMB_DIR = ROOT / "assets" / "thumbs"
WORKS_DIR = ROOT / "assets" / "works"
OUT_FILE = ROOT / "data" / "works.generated.js"

# サムネイルの比率。assets/style.css の --thumb-ratio と合わせています
THUMB_W, THUMB_H = 1600, 881

# プロセス画像の最大の横幅。これより大きい画像は縮めます
PROCESS_MAX_W = 1600
JPEG_QUALITY = 82

IMAGE_EXTS = (".jpg", ".jpeg", ".png", ".webp", ".bmp", ".gif", ".tif", ".tiff")

# work.txt の「キー: 値」で書ける項目
HEADER_KEYS = {
    "タイトル": "title",
    "よみ": "titleJa",
    "年": "year",
    "分類": "category",
    "技術": "tech",
    "公開url": "live",
    "github": "github",
    "図案": "thumb",
    "ひとこと": "lede",
}

# work.txt の「## 見出し」で書ける項目
#   kind="text"   … 自由文（段落をそのまま 1 つの文字列に）
#   kind="list"   … 「- 」ごとに 1 項目の文字列
#   kind="pairs"  … 「- 見出し」＋インデントした本文の組
SECTIONS = {
    "一覧に出す説明": ("summary", "text"),
    "概要": ("overview", "text"),
    "つくった理由": ("why", "list"),
    "機能": ("features", "pairs"),
    "技術構成": ("stack", "pairs"),
    "つまずいたこと": ("challenges", "pairs"),
    "学んだこと": ("learned", "list"),
}

PAIR_FIELDS = {
    "features": ("title", "body"),
    "stack": ("label", "value"),
    "challenges": ("title", "body"),
}


class WorkError(Exception):
    """利用者に見せる、原因のわかるエラー"""


def norm_key(s):
    """全角・半角と大文字小文字のゆれを吸収する"""
    return unicodedata.normalize("NFKC", s).strip().lower()


def parse_work_txt(path):
    """work.txt を読んで（ヘッダ, セクション）にする"""
    text = path.read_text(encoding="utf-8-sig")
    header, sections = {}, {}
    current = None   # いま読んでいるセクション名
    buf = []

    def flush():
        if current is not None:
            sections[current] = buf[:]

    for raw in text.splitlines():
        line = raw.rstrip()
        stripped = line.lstrip()

        # コメント行（# で始まるが ## ではないもの）は読み飛ばす
        if stripped.startswith("#") and not stripped.startswith("##"):
            continue

        if stripped.startswith("##"):
            flush()
            current = stripped.lstrip("#").strip()
            buf = []
            continue

        if current is None:
            # まだセクションに入っていない間は「キー: 値」として読む
            m = re.match(r"^\s*([^:：]+)[：:]\s*(.*)$", line)
            if m:
                key = norm_key(m.group(1))
                if key in HEADER_KEYS:
                    header[HEADER_KEYS[key]] = m.group(2).strip()
                else:
                    known = "／".join(HEADER_KEYS.keys())
                    raise WorkError(
                        path.parent.name + "/work.txt の「" + m.group(1).strip()
                        + ":」は知らない項目です。\n"
                        "      使えるのは " + known + " です。\n"
                        "      本文を書きたいときは「## 概要」のように ## で始めてください。"
                    )
        else:
            buf.append(line)

    flush()
    return header, sections


def block_text(lines):
    """自由文。空行で段落を分けつつ、1 つの文字列にまとめる"""
    out, para = [], []
    for ln in lines:
        if ln.strip():
            para.append(ln.strip())
        elif para:
            out.append("".join(para))
            para = []
    if para:
        out.append("".join(para))
    return "\n".join(out).strip()


def block_list(lines):
    """「- 」ごとに 1 項目。続きのインデント行は同じ項目につなげる"""
    items, cur = [], None
    for ln in lines:
        if not ln.strip():
            continue
        m = re.match(r"^\s*[-・*]\s+(.*)$", ln)
        if m:
            if cur is not None:
                items.append(cur.strip())
            cur = m.group(1)
        elif cur is not None:
            cur += ln.strip()
    if cur is not None:
        items.append(cur.strip())
    return [i for i in items if i]


def block_pairs(lines, field_names):
    """「- 見出し」＋ インデントした本文 の組"""
    key_name, val_name = field_names
    items, cur = [], None
    for ln in lines:
        if not ln.strip():
            continue
        m = re.match(r"^\s*[-・*]\s+(.*)$", ln)
        if m:
            if cur is not None:
                items.append(cur)
            cur = {key_name: m.group(1).strip(), val_name: ""}
        elif cur is not None:
            cur[val_name] += ln.strip()
    if cur is not None:
        items.append(cur)
    return [i for i in items if i[key_name]]


def open_fixed(path):
    """画像を開いて、スマホ写真の向き情報を反映し、RGB にする"""
    im = Image.open(path)
    im = ImageOps.exif_transpose(im)
    if im.mode in ("RGBA", "LA", "P"):
        bg = Image.new("RGB", im.size, (255, 255, 255))
        im = im.convert("RGBA")
        bg.paste(im, mask=im.split()[-1])
        return bg
    return im.convert("RGB")


def make_cover(src, slug):
    """cover 画像を 1600x881 に切り抜いて assets/thumbs/<slug>.jpg に保存"""
    THUMB_DIR.mkdir(parents=True, exist_ok=True)
    im = open_fixed(src)
    im = ImageOps.fit(im, (THUMB_W, THUMB_H), method=Image.LANCZOS, centering=(0.5, 0.5))
    out = THUMB_DIR / (slug + ".jpg")
    im.save(out, "JPEG", quality=JPEG_QUALITY, optimize=True, progressive=True)
    return out


def caption_from_name(stem):
    """「01-最初のラフ」→「最初のラフ」。番号だけなら説明文なし"""
    s = re.sub(r"^[0-9]+[\s._\-]*", "", stem)
    return s.replace("_", " ").strip()


def make_process(folder, slug):
    """process/ の画像を軽くして assets/works/<slug>/ に並べる"""
    files = sorted(
        (p for p in folder.iterdir()
         if p.is_file() and p.suffix.lower() in IMAGE_EXTS),
        key=lambda p: p.name,
    )
    if not files:
        return []

    out_dir = WORKS_DIR / slug
    out_dir.mkdir(parents=True, exist_ok=True)
    # 前回の出力が残っていると、消した画像がページに残り続けるので消しておく
    for old in out_dir.glob("*.jpg"):
        old.unlink()

    items = []
    for i, src in enumerate(files, start=1):
        im = open_fixed(src)
        if im.width > PROCESS_MAX_W:
            h = round(im.height * PROCESS_MAX_W / im.width)
            im = im.resize((PROCESS_MAX_W, h), Image.LANCZOS)
        name = "%02d.jpg" % i
        im.save(out_dir / name, "JPEG", quality=JPEG_QUALITY, optimize=True, progressive=True)
        items.append({
            "src": "assets/works/" + slug + "/" + name,
            "caption": caption_from_name(src.stem),
            "w": im.width,
            "h": im.height,
        })
    return items


def build_one(folder):
    slug = folder.name
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", slug):
        raise WorkError(
            "フォルダ名「" + slug + "」は URL に使えません。\n"
            "      半角の英小文字・数字・ハイフンだけで付け直してください（例: my-new-work）。"
        )

    txt = folder / "work.txt"
    if not txt.exists():
        raise WorkError(slug + "/work.txt がありません。_テンプレート をコピーしてください。")

    header, sections = parse_work_txt(txt)

    for key, label in (("title", "タイトル"), ("year", "年"), ("category", "分類")):
        if not header.get(key):
            raise WorkError(slug + "/work.txt に「" + label + ":」が書かれていません。")

    try:
        year = int(unicodedata.normalize("NFKC", header["year"]))
    except ValueError:
        raise WorkError(
            slug + "/work.txt の「年: " + header["year"] + "」は数字で書いてください（例: 2026）。"
        )

    # 本文のセクションを取り出す
    parsed = {}
    for name, lines in sections.items():
        key = norm_key(name)
        match = next((v for k, v in SECTIONS.items() if norm_key(k) == key), None)
        if match is None:
            known = "／".join(SECTIONS.keys())
            raise WorkError(
                slug + "/work.txt の「## " + name + "」は知らない見出しです。\n"
                "      使えるのは " + known + " です。"
            )
        field, kind = match
        if kind == "text":
            parsed[field] = block_text(lines)
        elif kind == "list":
            parsed[field] = block_list(lines)
        else:
            parsed[field] = block_pairs(lines, PAIR_FIELDS[field])

    summary = parsed.pop("summary", "")
    if not summary:
        raise WorkError(
            slug + "/work.txt に「## 一覧に出す説明」がありません。\n"
            "      一覧カードに出る 1〜2 文を書いてください。"
        )

    # 画像
    covers = [p for p in folder.iterdir()
              if p.is_file() and p.stem.lower() == "cover" and p.suffix.lower() in IMAGE_EXTS]
    if covers:
        make_cover(covers[0], slug)

    proc_dir = folder / "process"
    process = make_process(proc_dir, slug) if proc_dir.is_dir() else []

    work = {
        "slug": slug,
        "title": header["title"],
        "year": year,
        "category": header["category"],
        "summary": summary,
        "tech": [t.strip() for t in re.split(r"[,、]", header.get("tech", "")) if t.strip()],
    }
    for k in ("titleJa", "live", "github"):
        if header.get(k):
            work[k] = header[k]
    work["thumb"] = header.get("thumb") or "grid"

    # 詳細ページは「本文がある」か「プロセス画像がある」ときだけ作ります。
    # ひとこと だけでは詳細ページを作りません（中身が 1 行だけのページになるため）。
    detail = {k: v for k, v in parsed.items() if v}
    has_body = bool(detail)
    if process:
        detail["process"] = process
    if header.get("lede"):
        detail["lede"] = header["lede"]
    if has_body or process:
        work["detail"] = detail

    return work, bool(covers), len(process)


def main():
    if not SRC_DIR.is_dir():
        SRC_DIR.mkdir(parents=True, exist_ok=True)
        print("works-src/ を作りました。ここに作品フォルダを入れてください。")
        return 0

    folders = sorted(
        p for p in SRC_DIR.iterdir()
        if p.is_dir() and not p.name.startswith(("_", "."))
    )

    if not folders:
        print("works-src/ に作品フォルダがまだありません。")
        print("_テンプレート をコピーして、フォルダ名を作品の slug にしてください。")

    works, errors = [], []
    for folder in folders:
        try:
            w, has_cover, n_proc = build_one(folder)
            works.append(w)
            bits = ["cover あり" if has_cover else "cover なし（図案で表示）"]
            bits.append(("プロセス %d 枚" % n_proc) if n_proc else "プロセスなし")
            detail = "詳細ページあり" if "detail" in w else "カードのみ"
            print("  OK  " + w["slug"].ljust(28) + detail + " / " + " / ".join(bits))
        except WorkError as e:
            errors.append(str(e))
        except Exception as e:
            errors.append(folder.name + ": 読み取れませんでした（"
                          + type(e).__name__ + ": " + str(e) + "）")

    if errors:
        print("\n=== 直してほしいところ ===")
        for e in errors:
            print("  - " + e)
        print("\n中断しました。data/works.generated.js は書き換えていません。")
        return 1

    works.sort(key=lambda w: (-w["year"], w["slug"]))

    body = json.dumps(works, ensure_ascii=False, indent=2)
    OUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    OUT_FILE.write_text(
        "/* ============================================================\n"
        "   works-src/ から自動で作られるファイルです。\n"
        "   ここを手で書き換えても、次に import-works.py を実行すると消えます。\n"
        "   直したいときは works-src/<作品>/work.txt を編集してください。\n"
        "   ============================================================ */\n"
        "export const generatedWorks = " + body + ";\n",
        encoding="utf-8",
    )

    print("\n" + str(len(works)) + " 件を書き出しました → data/works.generated.js")
    print("続けて次を実行すると、ページに反映されます。")
    print("    node tools/build.mjs")
    return 0


if __name__ == "__main__":
    sys.exit(main())
