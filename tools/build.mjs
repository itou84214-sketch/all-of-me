/* ============================================================
   サイトを組み立てるスクリプト
   ------------------------------------------------------------
   使い方（portfolio フォルダの中で）:

       node tools/build.mjs

   やること:
     1. data/site.js / works.js / profiles.js を読む
     2. 名義ごとに 1 つずつサイトを書き出す
          public →  portfolio/            （SNS で共有する用）
          real   →  portfolio/<out>/      （本名。渡したい相手にだけ）
     3. 公開用の出力に本名が混ざっていないか全文検索して確かめる
        （混ざっていたらビルドを失敗させます）
     4. sitemap.xml と robots.txt を書き出す（public のぶんだけ）
     5. 埋め忘れのプレースホルダがあれば警告を出す

   Node だけで動きます。npm install は要りません。
   ============================================================ */
import { readFile, writeFile, mkdir, readdir, access, cp, rm } from "node:fs/promises";
import { constants } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

import { site } from "../data/site.js";
import { works as handWritten } from "../data/works.js";
import { profiles } from "../data/profiles.js";
import { page, joinUrl } from "./render/layout.mjs";
import { home, workCard } from "./render/home.mjs";
import { workPage } from "./render/work.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rel = (...p) => path.join(ROOT, ...p);

/* ---- 作品データは 2 か所から集めます ------------------------
   data/works.js            … 手で書いたもの
   data/works.generated.js  … works-src/ から自動で作られたもの
                              （python tools/import-works.py で作ります）

   自動生成のファイルはまだ無いことがあるので、読めなければ
   「0 件」として静かに続けます。ここで止める必要はありません。 */
let generated = [];
try {
  ({ generatedWorks: generated } = await import("../data/works.generated.js"));
} catch {
  generated = [];
}
const works = [...handWritten, ...generated].sort(
  (a, b) => b.year - a.year || a.slug.localeCompare(b.slug)
);

/* ファイルがあるか調べる（無くてもエラーにしない） */
async function exists(p) {
  try {
    await access(p, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

/* assets/thumbs/<slug>.(webp|jpg|jpeg|png) を探す。
   置いてあればそれを使い、無ければ SVG の図案にフォールバックします */
async function findThumb(slug) {
  for (const ext of ["webp", "jpg", "jpeg", "png"]) {
    if (await exists(rel("assets", "thumbs", `${slug}.${ext}`))) {
      return `assets/thumbs/${slug}.${ext}`;
    }
  }
  return null;
}

/* ---- 画像の実寸を読む --------------------------------------
   <img> に本当の width / height を書いておくと、ブラウザが
   読み込む前に場所を確保できるので、表示がガタつきません。
   ファイルの先頭だけを見て判断します（ライブラリは使いません）。 */
async function imageSize(relPath) {
  const buf = await readFile(rel(relPath));

  /* PNG: 先頭 8 バイトが署名、そのあとの IHDR に幅と高さが入っている */
  if (buf.length > 24 && buf.toString("ascii", 1, 4) === "PNG") {
    return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  }

  /* JPEG: 0xFFD8 で始まる。区切り記号をたどって SOF（画像の大きさ）を探す */
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i < buf.length - 9) {
      if (buf[i] !== 0xff) { i++; continue; }
      const marker = buf[i + 1];
      // SOF0-3, SOF5-7, SOF9-11, SOF13-15 が大きさを持つ区画
      const isSOF =
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf);
      if (isSOF) return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
      if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
      i += 2 + buf.readUInt16BE(i + 2);
    }
  }

  /* WebP など、ここで読めない形式は null を返します。
     その場合 width / height は書かれませんが、表示そのものは
     CSS の aspect-ratio が決めるので崩れません。 */
  return null;
}

/* ---- 書き出したページのリンク切れを調べる ------------------
   ページごとに階層が違うので、src / href に書いた相対パスは
   書き間違えやすい場所です（../../ の付け忘れなど）。
   実際にそのファイルがあるかを、書き出した直後に確かめます。
   見つからなければビルドを失敗させます。 */
async function checkLinks(writtenPaths) {
  const missing = [];

  for (const relPath of writtenPaths) {
    if (!relPath.endsWith(".html")) continue;
    const html = await readFile(rel(relPath), "utf8");
    const pageDir = path.dirname(relPath);

    for (const m of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
      const target = m[1];
      /* 外部・データ・ページ内リンク・メールは対象外 */
      if (/^(https?:|data:|mailto:|#|\/\/)/.test(target)) continue;

      /* 問い合わせ文字列と # 以降を落とす */
      const clean = target.split(/[?#]/)[0];
      if (!clean) continue;

      /* フォルダ指定（末尾 /）は index.html を見る */
      const asFile = clean.endsWith("/") ? clean + "index.html" : clean;
      const full = path.resolve(rel(pageDir), asFile);

      if (!(await exists(full))) {
        missing.push({ page: relPath.replace(/\\/g, "/"), target });
      }
    }
  }
  return missing;
}

/* ---- サムネイルの比率が CSS と合っているか確かめる ----------
   assets/style.css の --thumb-ratio が、置いた画像の比率と
   食い違っていると、画像の上下（または左右）が切れます。
   別の比率の画像に差し替えたときに気づけるよう、ここで知らせます。 */
let cssThumbRatio = null;
async function loadCssThumbRatio() {
  try {
    const css = await readFile(rel("assets", "style.css"), "utf8");
    const m = css.match(/--thumb-ratio:\s*([\d.]+)\s*\/\s*([\d.]+)\s*;/);
    if (m) cssThumbRatio = Number(m[1]) / Number(m[2]);
  } catch {
    /* 読めなくてもビルドは続けます */
  }
}

function checkThumbRatio(slug, size) {
  if (!size || !cssThumbRatio) return;
  const imgRatio = size.w / size.h;
  const diff = Math.abs(imgRatio - cssThumbRatio) / cssThumbRatio;
  if (diff > 0.02) {
    console.log(`  ※ ${slug} の画像（${size.w}×${size.h}・比率 ${imgRatio.toFixed(3)}）は`);
    console.log(`     assets/style.css の --thumb-ratio（${cssThumbRatio.toFixed(3)}）と違います。`);
    console.log(`     このままだと画像の端が切れます。--thumb-ratio を ${size.w} / ${size.h} に直すか、`);
    console.log(`     画像のほうを合わせてください。`);
  }
}

/* 書き出し。フォルダが無ければ作ります。書いたパスを返します */
async function emit(relPath, content) {
  const full = rel(relPath);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, content, "utf8");
  return relPath.replace(/\\/g, "/");
}

/* ---- slug の妥当性チェック。URL とフォルダ名になるので厳しめに ---- */
function checkSlugs(list) {
  const seen = new Set();
  for (const w of list) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(w.slug || "")) {
      throw new Error(
        `slug が不正です: "${w.slug}"（半角英小文字・数字・ハイフンのみで書いてください）`
      );
    }
    if (seen.has(w.slug)) throw new Error(`slug が重複しています: "${w.slug}"`);
    seen.add(w.slug);
  }
}

/* ---- profiles.js の形をチェック ---------------------------- */
function checkProfiles(list) {
  if (!list.length) throw new Error("profiles.js に名義が 1 つも書かれていません。");

  /* out: "" （= /portfolio/ 直下）に置く版は 1 つまで */
  if (list.filter((p) => p.out === "").length > 1) {
    throw new Error('out: "" の名義は 1 つまでです。');
  }

  const outs = new Set();
  for (const p of list) {
    if (p.out !== "" && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.out)) {
      throw new Error(`out が不正です: "${p.out}"（半角英小文字・数字・ハイフンのみ）`);
    }
    if (outs.has(p.out)) throw new Error(`out が重複しています: "${p.out}"`);
    outs.add(p.out);
  }
}

/* ============================================================
   名義を site に重ねて、1 つの「見え方」をつくる
   ------------------------------------------------------------
   これで render 側は今までどおり site.name / site.contact.email
   を読むだけで済みます。
   ============================================================ */
function makeView(profile) {
  return {
    ...site,
    name: profile.name,
    nameLatin: profile.nameLatin,
    url: profile.out ? joinUrl(site.baseUrl, profile.out) + "/" : site.baseUrl,

    /* 隠した URL（out が空でない）に置く版は、必ず noindex にします。
       profiles.js で private: false にしても、ここで true に戻します。
       隠しているページが検索結果に出てしまっては意味がないためです。 */
    private: profile.out === "" ? profile.private !== false : true,

    about: { ...site.about, facts: profile.facts },
    contact: { ...site.contact, ...profile.contact },
  };
}

/* ============================================================
   1 つの名義ぶんを書き出す
   ============================================================ */
async function buildVariant(profile, thumbs, thumbSizes) {
  const view = makeView(profile);
  const isRoot = profile.out === "";
  const written = [];

  /* ---- 作品カードと詳細ページ ---- */
  const sorted = [...works].sort((a, b) => (b.year || 0) - (a.year || 0));

  /* カードは 2 つに分けます。
       galleryCards … 作品そのものだけを見せるもの（詳細ページなし）
       storyCards   … 制作の過程まで読めるもの（詳細ページあり）
     トップページでは「まず作品を眺める」「次に過程を読む」の順に並べます。 */
  const galleryCards = [];
  const storyCards = [];
  const detailSlugs = [];
  let featured = null;

  for (const work of sorted) {
    const thumbImage = thumbs[work.slug];
    const thumbSize = thumbSizes[work.slug] || null;
    const href = work.detail ? `works/${work.slug}/` : null;

    const card = workCard(work, { href, thumbImage, thumbSize });
    if (href) storyCards.push(card);
    else galleryCards.push(card);

    if (!featured && href) featured = { work, href, thumbImage, thumbSize };

    if (work.detail) {
      const built = workPage(view, work, { thumbImage, thumbSize });
      const html = page(view, {
        title: built.title,
        description: built.description,
        canonical: joinUrl(view.url, `works/${work.slug}/`),
        head: built.head,
        content: built.content,
        activeNav: "works",
        isHome: false,
        image: thumbImage ? joinUrl(view.url, thumbImage) : null,
      });
      written.push(await emit(path.join(profile.out, "works", work.slug, "index.html"), html));
      detailSlugs.push(work.slug);
    }
  }

  /* ---- トップページ ---- */
  const personLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: view.name,
    alternateName: view.nameLatin,
    jobTitle: view.role,
    url: view.url,
    description: view.description,
    knowsAbout: [...new Set(works.flatMap((w) => w.tech))],
    sameAs: view.contact.links.map((l) => l.href),
  };

  const indexHtml = page(view, {
    /* 名前が未入力のうちは、先頭が " — " で始まる変なタイトルにならないようにします */
    title: view.nameLatin ? `${view.nameLatin} — ${view.role}` : view.role,
    description: view.description,
    canonical: view.url,
    head: `<script type="application/ld+json">${JSON.stringify(personLd)}</script>`,
    content: home(view, {
      gallery: galleryCards.join("\n\n"),
      stories: storyCards.join("\n\n"),
      galleryCount: galleryCards.length,
      storyCount: storyCards.length,
    }, featured),
    isHome: true,
    image: featured && featured.thumbImage ? joinUrl(view.url, featured.thumbImage) : null,
  });
  written.push(await emit(path.join(profile.out, "index.html"), indexHtml));

  /* ---- assets ----
     公開用は portfolio/assets/ をそのまま使います（元ファイルがそこにあるため）。
     本名版には、同じものをフォルダごとコピーします。
     こうしておくと、どちらの版も単体で完結し、
     ページから見た assets の場所も同じになります。 */
  if (!isRoot) {
    await cp(rel("assets"), rel(profile.out, "assets"), {
      recursive: true,
      filter: (src) => !src.endsWith("README.md"),
    });
    written.push(`${profile.out}/assets/ (コピー)`);
  }

  /* ---- sitemap.xml と robots.txt ----
     公開用にしか作りません。
     本名版を sitemap に載せてしまうと、隠している意味がなくなります。 */
  if (isRoot) {
    const today = new Date().toISOString().slice(0, 10);
    const urls = [view.url, ...detailSlugs.map((s) => joinUrl(view.url, `works/${s}/`))];
    const sitemap =
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      urls
        .map((u) => `  <url>\n    <loc>${u}</loc>\n    <lastmod>${today}</lastmod>\n  </url>`)
        .join("\n") +
      `\n</urlset>\n`;
    written.push(await emit(path.join(profile.out, "sitemap.xml"), sitemap));

    const robots = view.private
      ? `# 内容がまだ仮なので、検索エンジンには載せない設定です。\n` +
        `# 公開してよくなったら data/profiles.js の public 側の private を false にして\n` +
        `# node tools/build.mjs を実行し直してください。\n` +
        `User-agent: *\nDisallow: /\n`
      : `User-agent: *\nAllow: /\n\nSitemap: ${joinUrl(view.url, "sitemap.xml")}\n`;
    written.push(await emit(path.join(profile.out, "robots.txt"), robots));
  }

  return { view, written, detailSlugs };
}

/* ============================================================
   未入力チェック
   ------------------------------------------------------------
   profiles.js の "" を埋め忘れたまま公開してしまわないように、
   空の項目を名義ごとに一覧で出します。
   （ビルド自体は止めません。手元で見た目を確認したいことがあるので）
   ============================================================ */
function missingFields(profile) {
  const miss = [];

  if (!profile.name) miss.push('name（本名・日本語）');
  if (!profile.nameLatin) miss.push("nameLatin（ローマ字）");
  if (!profile.contact.email) miss.push("contact.email（メールアドレス）");

  for (const f of profile.facts) {
    if (!f.value) miss.push(`facts の「${f.label}」`);
  }

  const links = profile.contact.links.filter((l) => l.href);
  if (links.length === 0) miss.push("contact.links（GitHub などの URL が 1 つもありません）");
  for (const l of profile.contact.links) {
    if (l.href && !l.handle) miss.push(`contact.links の ${l.label} の handle（表示名）`);
  }

  return miss;
}

/* ============================================================
   漏洩チェック
   ------------------------------------------------------------
   公開用の出力を全文検索して、本名側にしか無い文字列が
   紛れ込んでいないかを確かめます。
   1 つでも見つかったらビルドを失敗させます。
   ============================================================ */
function secretStrings(publicProfile, otherProfiles) {
  /* その名義から、人を特定しうる文字列を集める */
  const collect = (p) => [
    p.name,
    p.nameLatin,
    p.out,
    p.contact.email,
    ...p.contact.links.flatMap((l) => [l.href, l.handle]),
    ...p.facts.map((f) => f.value),
  ];

  /* 公開用にも同じ文字列があるものは、隠す対象ではない
     （「興味」や「つくり方」など、両方で共通の項目） */
  const publicSet = new Set(collect(publicProfile).filter(Boolean));

  const secrets = new Set();
  for (const p of otherProfiles) {
    for (const s of collect(p)) {
      if (!s || s.length < 3) continue;      // 短すぎる文字列は誤検知のもと
      if (publicSet.has(s)) continue;        // 公開用と同じなら秘密ではない
      secrets.add(s);
    }
  }
  return [...secrets];
}

async function checkLeaks(publicFiles, secrets) {
  const hits = [];

  for (const relPath of publicFiles) {
    if (relPath.includes("(コピー)")) continue;
    let text;
    try {
      text = await readFile(rel(relPath), "utf8");
    } catch {
      continue;
    }
    for (const s of secrets) {
      if (text.includes(s)) hits.push({ file: relPath, found: s });
    }
  }

  /* 手書きの assets も一応見ておく（コメントに書いてしまう事故を拾うため） */
  for (const f of ["assets/style.css", "assets/main.js"]) {
    if (!(await exists(rel(f)))) continue;
    const text = await readFile(rel(f), "utf8");
    for (const s of secrets) {
      if (text.includes(s)) hits.push({ file: f, found: s });
    }
  }

  return hits;
}

/* ============================================================
   本体
   ============================================================ */
async function build() {
  console.log("\nサイトを組み立てています…\n");
  checkSlugs(works);
  checkProfiles(profiles);
  await loadCssThumbRatio();

  /* サムネイルの有無は名義によらないので、先に 1 回だけ調べる */
  const thumbs = {};
  const thumbSizes = {};
  for (const w of works) {
    thumbs[w.slug] = await findThumb(w.slug);
    if (thumbs[w.slug]) {
      thumbSizes[w.slug] = await imageSize(thumbs[w.slug]);
      checkThumbRatio(w.slug, thumbSizes[w.slug]);
    }
  }

  const results = [];
  for (const profile of profiles) {
    const r = await buildVariant(profile, thumbs, thumbSizes);
    results.push({ profile, ...r });

    console.log(`■ ${profile.label}`);
    console.log(`  URL: ${r.view.url}`);
    for (const f of r.written) console.log(`    ${f}`);
    console.log(`  検索エンジン: ${r.view.private ? "載せない（noindex）" : "載せる"}`);

    const miss = missingFields(profile);
    if (miss.length) {
      console.log(`  未入力 ${miss.length} 件 — data/profiles.js の id: "${profile.id}" を直してください`);
      for (const m of miss) console.log(`    ・${m}`);
    } else {
      console.log("  未入力: なし");
    }
    console.log("");
  }

  /* ---- リンク切れの確認 ---- */
  const allWritten = results.flatMap((r) => r.written);
  const broken = await checkLinks(allWritten);

  if (broken.length) {
    console.error("リンク切れがあります:");
    for (const b of broken) console.error(`  ${b.page}  ->  ${b.target}`);
    console.error("");
    throw new Error("リンク切れが見つかりました。上の箇所を直してから、もう一度実行してください。");
  }
  console.log(`リンク切れ: なし（${allWritten.filter((f) => f.endsWith(".html")).length} ページを確認）`);

  /* ---- 漏洩チェック ----
     名義が 2 つ以上あるとき（たとえばペンネーム版と本名版を並べるとき）だけ
     意味を持つ確認です。いまのように名義が 1 つしかない場合は、
     混ざる相手がいないので行いません。 */
  const publicProfile = profiles.find((p) => p.out === "");

  if (publicProfile && profiles.length > 1) {
    const others = profiles.filter((p) => p !== publicProfile);
    const secrets = secretStrings(publicProfile, others);
    const publicFiles = results.find((r) => r.profile === publicProfile).written;

    const hits = await checkLeaks(publicFiles, secrets);

    if (hits.length) {
      console.error("公開用の出力に、隠しておきたい情報が混ざっています:\n");
      for (const h of hits) console.error(`  ${h.file}  ←  "${h.found}"`);
      console.error("");
      throw new Error("漏洩チェックに失敗しました。上の箇所を直してから、もう一度実行してください。");
    }
    console.log(`漏洩チェック: OK（${secrets.length} 個の文字列を ${publicFiles.length} ファイルで照合）`);
  } else {
    console.log("漏洩チェック: 対象なし（名義が 1 つだけなので、混ざる相手がいません）");
  }

  /* ---- 使われていないフォルダを知らせる ---- */
  const aliveVariants = new Set(profiles.map((p) => p.out).filter(Boolean));
  const aliveWorks = new Set(results[0].detailSlugs);

  for (const entry of await readdir(ROOT, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    /* works-src は作品の原本を置く場所で、生成物ではありません */
    if (["assets", "data", "tools", "works", "works-src"].includes(entry.name)) continue;
    /* .git や .vscode など、ドットで始まるフォルダは生成物ではないので触れない */
    if (entry.name.startsWith(".")) continue;
    if (!aliveVariants.has(entry.name)) {
      console.log(`  ※ ${entry.name}/ は今の profiles.js に対応していません。`);
      console.log(`     URL を変えたあとの古いフォルダなら、削除してからデプロイしてください。`);
    }
  }

  for (const v of [...aliveVariants, ""]) {
    const dir = rel(v, "works");
    if (!(await exists(dir))) continue;
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (entry.isDirectory() && !aliveWorks.has(entry.name)) {
        const p = path.join(v, "works", entry.name).replace(/\\/g, "/");
        console.log(`  ※ ${p}/ は今の作品データに対応していません。不要なら手で削除してください。`);
      }
    }
  }

  /* ---- 公開前チェック ---- */
  const raw = await readFile(rel("data", "profiles.js"), "utf8");
  const todo = [];
  for (const key of ["example.com", "example.net"]) {
    if (raw.includes(key)) todo.push(key);
  }

  console.log("\n完了しました。");
  if (todo.length) {
    console.log("\n--- 公開前にやること ---");
    console.log("  data/profiles.js に仮の値が残っています:");
    console.log("   ", todo.join(" / "));
    console.log("  ★ が付いたコメントの箇所を差し替えてください。");
  }
  console.log("");
}

build().catch((err) => {
  console.error("\n組み立てに失敗しました:", err.message, "\n");
  process.exitCode = 1;
});
