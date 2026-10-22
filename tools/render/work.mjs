/* ============================================================
   作品の詳細ページ（works/<slug>/index.html）の中身
   ------------------------------------------------------------
   「何をつくったか」だけでなく
   「なぜつくったか」「何につまずいて、どう解けたか」を
   順番に読めるようにしています。
   ============================================================ */
import { esc, escAttr, each, thumbSvg } from "./layout.mjs";

/* 中身のある配列のときだけ、入れ物（<ul> や <ol>）ごと作ります。
   データが空のときに空の入れ物だけが残ると、
   CSS の枠線や区切り線が何も無い所に引かれてしまうためです。 */
function wrap(open, close, arr, fn) {
  if (!arr || !arr.length) return "";
  return `${open}\n${arr.map(fn).join("\n")}\n${close}`;
}

/* 見出し付きのブロック。中身が空なら、そのブロックごと出しません */
function block(id, en, ja, inner) {
  if (!inner || !inner.trim()) return "";
  return `
  <section class="detail__block" id="${escAttr(id)}" aria-labelledby="h-${escAttr(id)}">
    <h2 class="detail__h2" id="h-${escAttr(id)}">
      <span class="detail__h2-en">${esc(en)}</span>
      <span class="detail__h2-ja">${esc(ja)}</span>
    </h2>
${inner}
  </section>`;
}

export function workPage(site, work, { thumbImage, thumbSize }) {
  const d = work.detail;

  /* 画像の実寸が分かるときだけ width / height を書きます */
  const size = thumbSize ? ` width="${thumbSize.w}" height="${thumbSize.h}"` : "";

  /* thumbImage は「サイトの入口から見たパス」（例: assets/thumbs/x.jpg）で渡ってきます。
     このページは works/<slug>/ の 2 階層下にあるので、../../ を足さないと
     works/<slug>/assets/... という存在しない場所を見に行ってしまいます。
     （layout.mjs が style.css や main.js に ../../ を付けているのと同じ理由） */
  const mediaSrc = thumbImage ? `../../${thumbImage}` : null;

  const media = thumbImage
    ? `<img class="thumb__img" src="${escAttr(mediaSrc)}"${size} alt="${escAttr(work.title + " の画面")}" fetchpriority="high" decoding="async">`
    : thumbSvg(work.thumb);

  /* 外部リンク。データに書かれていないものはボタンごと出しません */
  const links = [
    work.live && `      <a class="btn btn--primary" href="${escAttr(work.live)}" target="_blank" rel="noopener">サイトを見る<span class="btn__arrow" aria-hidden="true">↗</span></a>`,
    work.github && `      <a class="btn" href="${escAttr(work.github)}" target="_blank" rel="noopener">GitHub<span class="btn__arrow" aria-hidden="true">↗</span></a>`,
  ]
    .filter(Boolean)
    .join("\n");

  const content = `
<article class="detail">
  <div class="shell">

    <p class="detail__back">
      <a class="backlink" href="../../#works"><span aria-hidden="true">←</span> Works へ戻る</a>
    </p>

    <header class="detail__head">
      <p class="detail__meta">
        <span class="detail__category">${esc(work.category)}</span>
        <span class="detail__year">${esc(work.year)}</span>
      </p>

      <h1 class="detail__title">
        ${esc(work.title)}${work.titleJa ? `<span class="detail__title-ja">${esc(work.titleJa)}</span>` : ""}
      </h1>

      <p class="detail__lede">${esc(d.lede || work.summary)}</p>

${wrap('      <ul class="tags tags--lg">', "      </ul>", work.tech,
        (t) => `        <li class="tag">${esc(t)}</li>`)}

${links ? `      <p class="detail__actions">\n${links}\n      </p>` : ""}
    </header>

    <figure class="detail__hero">
      <div class="thumb thumb--hero">${media}</div>
${thumbImage ? "" : `      <figcaption class="detail__caption">図案はこのページのために描いたものです。実際の画面は「サイトを見る」から確認できます。</figcaption>`}
    </figure>
${block(
  "overview",
  "Overview",
  "概要",
  /* 概要は 1 つの文字列ですが、改行で区切られていれば段落に分けます。
     work.txt で空の行を入れたときに、ちゃんと段落が変わるようにするためです。 */
  each(
    String(d.overview || "").split("\n").map((t) => t.trim()).filter(Boolean),
    (p) => `    <p class="detail__p">${esc(p)}</p>`
  )
)}
${block(
  "why",
  "Why I made it",
  "つくった理由",
  each(d.why, (p) => `    <p class="detail__p">${esc(p)}</p>`)
)}
${block(
  "features",
  "Features",
  "しくみと機能",
  wrap('    <ul class="features">', "    </ul>", d.features,
    (f) => `      <li class="feature-item">
        <h3 class="feature-item__title">${esc(f.title)}</h3>
        <p class="feature-item__body">${esc(f.body)}</p>
      </li>`)
)}
${block(
  "stack",
  "Tech Stack",
  "技術構成",
  wrap('    <dl class="stack">', "    </dl>", d.stack,
    (s) => `      <div class="stack__row">
        <dt class="stack__label">${esc(s.label)}</dt>
        <dd class="stack__value">${esc(s.value)}</dd>
      </div>`)
)}
${block(
  "challenges",
  "Challenges",
  "つまずいたところ",
  wrap('    <ol class="challenges">', "    </ol>", d.challenges,
    (c) => `      <li class="challenge">
        <h3 class="challenge__title">${esc(c.title)}</h3>
        <p class="challenge__body">${esc(c.body)}</p>
      </li>`)
)}
${block(
  "process",
  "Process",
  "制作プロセス",
  wrap('    <ol class="process">', "    </ol>", d.process, (img, i) => {
    /* 画像は「サイトの入口から見たパス」で渡ってくるので、
       2 階層下のこのページからは ../../ を足します（サムネと同じ理由） */
    const src = `../../${img.src}`;
    /* 実寸を書いておくと、読み込み前に場所が確保されて画面が跳ねません */
    const size = img.w && img.h ? ` width="${img.w}" height="${img.h}"` : "";
    /* 最初の1枚だけは先に読み込みます。残りは見えたときで十分です */
    const lazy = i === 0 ? "" : ` loading="lazy"`;
    /* 説明文が無い画像は <figcaption> ごと出しません。
       空の枠だけが残って、下線が宙に浮くのを防ぐためです */
    const caption = img.caption
      ? `\n          <figcaption class="process__caption">${esc(img.caption)}</figcaption>`
      : "";
    /* 説明文があるならそれが説明になるので、alt は空にして
       読み上げの重複を避けます（無いときだけ順番を伝えます） */
    const alt = img.caption ? "" : `制作途中の資料 ${i + 1}`;
    return `      <li class="process__step">
        <figure class="process__figure">
          <img class="process__img" src="${escAttr(src)}"${size}${lazy} decoding="async" alt="${escAttr(alt)}">${caption}
        </figure>
      </li>`;
  })
)}
${block(
  "learned",
  "What I learned",
  "学んだこと",
  each(d.learned, (p) => `    <p class="detail__p">${esc(p)}</p>`)
)}

    <nav class="detail__foot" aria-label="ページ内の移動">
      <a class="backlink" href="../../#works"><span aria-hidden="true">←</span> ほかの作品を見る</a>
      <a class="backlink" href="../../#contact">連絡する <span aria-hidden="true">→</span></a>
    </nav>

  </div>
</article>
`;

  /* 検索エンジン向けの構造化データ。作品を CreativeWork として説明します */
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: work.title,
    description: work.summary,
    dateCreated: String(work.year),
    keywords: work.tech.join(", "),
    author: { "@type": "Person", name: site.name },
    ...(work.live ? { url: work.live } : {}),
  };

  return {
    content,
    head: `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`,
    /* 名前が未入力のうちは、末尾が " — " で終わる変なタイトルにしません */
    title: site.nameLatin ? `${work.title} — ${site.nameLatin}` : work.title,
    description: work.summary,
  };
}
