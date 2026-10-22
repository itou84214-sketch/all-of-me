/* ============================================================
   ページの外枠（<head> / ヘッダー / フッター）と、共通の小道具
   ------------------------------------------------------------
   ここを直すと全ページに反映されます。
   ============================================================ */

/* ---- HTML に流し込む文字列を安全にする ------------------
   データに < や & が入っていてもページが壊れないようにします */
export function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/* 属性値の中に入れる用（' も潰す） */
export function escAttr(value) {
  return esc(value).replace(/'/g, "&#39;");
}

/* URL を結合する。base の末尾スラッシュ有無を気にしなくてよくする */
export function joinUrl(base, path) {
  return String(base).replace(/\/+$/, "") + "/" + String(path).replace(/^\/+/, "");
}

/* 配列を並べる小道具 */
export const each = (arr, fn) => (arr || []).map(fn).join("\n");

/* ============================================================
   カードのサムネイル
   ------------------------------------------------------------
   実際のスクリーンショットを assets/thumbs/<slug>.jpg に置くと、
   build.mjs がそれを見つけて、そちらを優先して表示します。
   置いていない間は、下の図案を SVG で描きます。
   壊れた画像アイコンが出ないので、作品を足した直後でも見た目が保てます。
   ============================================================ */
const THUMBS = {
  /* ラテアート風。カップの円と、重なった葉のかたち */
  latte: `
    <circle cx="200" cy="110" r="92" fill="currentColor" opacity=".06"/>
    <circle cx="200" cy="110" r="76" fill="none" stroke="currentColor" stroke-width="1" opacity=".3"/>
    <g fill="currentColor">
      <path d="M200 44c12 20 17 37 17 52s-5 31-17 46c-12-15-17-31-17-46s5-32 17-52z" opacity=".5"/>
      <path d="M200 82c17 15 25 28 25 40s-8 23-25 36c-17-13-25-24-25-36s8-25 25-40z" opacity=".36"/>
      <path d="M200 118c20 12 30 21 30 30s-10 18-30 28c-20-10-30-19-30-28s10-18 30-30z" opacity=".24"/>
    </g>
    <path d="M200 152v30" fill="none" stroke="currentColor" stroke-width="2" opacity=".4"/>`,

  /* グリッド。レイアウト・サイト系の作品向け */
  grid: `
    <g fill="none" stroke="currentColor" opacity=".28">
      <rect x="72" y="36" width="256" height="148"/>
      <path d="M72 76h256M72 136h256M168 36v148"/>
    </g>
    <rect x="84" y="46" width="72" height="22" fill="currentColor" opacity=".45"/>
    <rect x="180" y="86" width="136" height="9" fill="currentColor" opacity=".3"/>
    <rect x="180" y="104" width="96" height="9" fill="currentColor" opacity=".2"/>`,

  /* 波。アニメーション・インタラクション系向け */
  wave: `
    <g fill="none" stroke="currentColor">
      <path d="M56 92q36-34 72 0t72 0 72 0 72 0" opacity=".3"/>
      <path d="M56 110q36-42 72 0t72 0 72 0 72 0" opacity=".5"/>
      <path d="M56 128q36-34 72 0t72 0 72 0 72 0" opacity=".2"/>
    </g>`,

  /* 文字。読みもの・テキスト中心の作品向け */
  type: `
    <text x="200" y="144" text-anchor="middle" font-family="Georgia, serif"
          font-size="98" fill="currentColor" opacity=".25">Aa</text>
    <path d="M100 166h200" fill="none" stroke="currentColor" opacity=".3"/>`,

  /* 工程。自動化・パイプライン系の作品向け。
     ひとつ押すと、あとが順につながって流れていく形 */
  flow: `
    <g fill="none" stroke="currentColor" stroke-width="1.5">
      <rect x="46" y="88" width="76" height="44" rx="3" opacity=".4"/>
      <rect x="162" y="88" width="76" height="44" rx="3" opacity=".4"/>
      <rect x="278" y="88" width="76" height="44" rx="3" opacity=".4"/>
      <path d="M122 110h40M238 110h40" opacity=".45"/>
      <path d="M156 104l6 6-6 6M272 104l6 6-6 6" opacity=".45"/>
    </g>
    <g fill="currentColor">
      <circle cx="84" cy="52" r="8" opacity=".55"/>
      <rect x="70" y="104" width="28" height="4" rx="2" opacity=".4"/>
      <rect x="186" y="104" width="28" height="4" rx="2" opacity=".3"/>
      <rect x="302" y="104" width="28" height="4" rx="2" opacity=".3"/>
    </g>
    <path d="M84 60v24" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".4"/>`,
};

/* サムネイルの図案を 1 枚の SVG にして返す */
export function thumbSvg(kind) {
  const art = THUMBS[kind] || THUMBS.grid;
  return `<svg class="thumb__art" viewBox="0 0 400 220" aria-hidden="true" focusable="false">${art}</svg>`;
}

/* ============================================================
   ページ全体
   ------------------------------------------------------------
   opts:
     title / description  … <title> と meta description
     canonical            … このページの絶対 URL
     head                 … <head> に足したいもの（JSON-LD など）
     content              … <main> の中身
     activeNav            … ヘッダーで現在地扱いにする nav の id
     isHome               … トップページかどうか（リンクの張り方が変わる）
   ============================================================ */
export function page(site, opts) {
  const {
    title,
    description,
    canonical,
    bodyClass = "",
    head = "",
    content,
    activeNav = "",
    isHome = false,
    image = null,   // SNS でシェアされたときの画像（絶対 URL）
  } = opts;

  /* トップページ内では "#works"、詳細ページからは "../../#works" になる */
  const homeHref = isHome ? "#top" : "../../";
  const anchor = (id) => (isHome ? `#${id}` : `../../#${id}`);
  const asset = (path) => (isHome ? path : `../../${path}`);

  const navHtml = site.nav
    .map((item) => {
      const current = item.id === activeNav ? ' aria-current="page"' : "";
      return `        <li><a class="nav__link" href="${escAttr(anchor(item.id))}"${current}>${esc(item.label)}</a></li>`;
    })
    .join("\n");

  /* 内容が仮のうちは検索エンジンに載せない（site.private で切り替え） */
  const robots = site.private ? '\n<meta name="robots" content="noindex, nofollow">' : "";

  /* サムネイル画像を assets/thumbs/ に置くと、SNS のカードにも出るようになります。
     画像が無いうちに og:image を書くと空のカードになるので、あるときだけ出します */
  const ogImage = image
    ? `\n<meta property="og:image" content="${escAttr(image)}">` +
      `\n<meta name="twitter:card" content="summary_large_image">`
    : `\n<meta name="twitter:card" content="summary">`;

  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${escAttr(description)}">${robots}
<link rel="canonical" href="${escAttr(canonical)}">

<meta property="og:type" content="${isHome ? "website" : "article"}">
<meta property="og:title" content="${escAttr(title)}">
<meta property="og:description" content="${escAttr(description)}">
<meta property="og:url" content="${escAttr(canonical)}">
<meta property="og:locale" content="ja_JP">${ogImage}

<!-- 端末のダーク/ライト設定に追従します。ヘッダーのボタンで手動切り替えも可 -->
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#f7f5f0" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#15141a" media="(prefers-color-scheme: dark)">

<!-- ファビコン（タブに出る小さなアイコン）。
     タブ用は縮小専用の 32px を使っています。大きい画像をそのまま縮めると
     細い線がつぶれて、何の絵か分からなくなるためです。
     差し替えるときは assets/icon.png を入れ替えてください。 -->
<link rel="icon" sizes="32x32" href="${escAttr(asset("assets/icon-32.png"))}">
<link rel="icon" sizes="400x400" href="${escAttr(asset("assets/icon.png"))}">
<link rel="apple-touch-icon" href="${escAttr(asset("assets/icon.png"))}">

<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&amp;family=Zen+Kaku+Gothic+New:wght@400;500;700&amp;family=Zen+Old+Mincho:wght@500;700&amp;display=swap">
<link rel="stylesheet" href="${escAttr(asset("assets/style.css"))}">

<!-- 保存済みの配色を、描画される前に当てます（切り替え時に白く光るのを防ぐため） -->
<script>
try {
  var t = localStorage.getItem("theme");
  if (t === "dark" || t === "light") document.documentElement.dataset.theme = t;
} catch (e) {}
</script>
${head}
<script src="${escAttr(asset("assets/main.js"))}" defer></script>
</head>
<body class="${escAttr(bodyClass)}" id="top">

<a class="skip-link" href="#main">本文へスキップ</a>

<header class="site-header" data-header>
  <div class="site-header__inner">
    <a class="brand" href="${escAttr(homeHref)}">
      <span class="brand__mark" aria-hidden="true"></span>
      <span class="brand__name">${esc(site.nameLatin || "（未入力）")}</span>
    </a>

    <nav class="nav" id="globalNav" aria-label="メインナビゲーション" data-nav>
      <ul class="nav__list">
${navHtml}
      </ul>
    </nav>

    <div class="site-header__tools">
      <button class="theme-toggle" type="button" data-theme-toggle
              aria-label="配色を切り替える" title="配色を切り替える">
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false">
          <circle class="theme-toggle__sun" cx="10" cy="10" r="4.2" fill="none" stroke="currentColor" stroke-width="1.5"/>
          <g class="theme-toggle__rays" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
            <path d="M10 1.6v2.2M10 16.2v2.2M18.4 10h-2.2M3.8 10H1.6M15.9 4.1l-1.6 1.6M5.7 14.3l-1.6 1.6M15.9 15.9l-1.6-1.6M5.7 5.7L4.1 4.1"/>
          </g>
          <path class="theme-toggle__moon" d="M14.6 12.4A5.6 5.6 0 0 1 7.6 5.4a5.8 5.8 0 1 0 7 7z" fill="currentColor"/>
        </svg>
      </button>

      <button class="nav-toggle" type="button"
              aria-expanded="false" aria-controls="globalNav" data-nav-toggle>
        <span class="nav-toggle__bars" aria-hidden="true"><i></i><i></i></span>
        <span class="u-visually-hidden">メニューを開く</span>
      </button>
    </div>
  </div>
</header>

<main id="main">
${content}
</main>

<footer class="site-footer">
  <div class="shell site-footer__inner">
    <p class="site-footer__name">${esc(site.nameLatin || "（未入力）")}</p>
    <p class="site-footer__note">${esc(site.role)}</p>
    <p class="site-footer__copy">&copy; ${new Date().getFullYear()}${site.name ? " " + esc(site.name) : ""}</p>
  </div>
</footer>

</body>
</html>
`;
}
