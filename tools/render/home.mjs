/* ============================================================
   トップページ（index.html）の中身
   ------------------------------------------------------------
   Hero → Works → About → Skills → Development → Contact
   文章そのものは data/site.js と data/works.js にあります。
   ここにあるのは「どう並べるか」だけです。
   ============================================================ */
import { esc, escAttr, each, thumbSvg } from "./layout.mjs";

/* スキルの状態表示。ラベルと説明をここで一元管理します */
const LEVELS = {
  using:    { label: "作品で使用", hint: "公開した作品で実際に使っている" },
  basic:    { label: "基本", hint: "基本は書ける。込み入った部分は調べながら" },
  learning: { label: "学習中", hint: "学習中。まだ作品には使っていない" },
};

/* ------------------------------------------------------------
   作品カード 1 枚
   detail がある作品はカード全体がリンクになります。
   ------------------------------------------------------------ */
export function workCard(work, { href, thumbImage, thumbSize }) {
  /* 画像の実寸が分かるときだけ width / height を書きます。
     本当の大きさを書いておくと、読み込む前に場所が確保されて
     表示がガタつきません（間違った値を書くほうが害になります）。 */
  const size = thumbSize ? ` width="${thumbSize.w}" height="${thumbSize.h}"` : "";

  const media = thumbImage
    ? `<img class="thumb__img" src="${escAttr(thumbImage)}"${size} alt="" loading="lazy" decoding="async">`
    : thumbSvg(work.thumb);

  const tech = each(
    work.tech.slice(0, 5),
    (t) => `        <li class="tag">${esc(t)}</li>`
  );

  const title = work.titleJa
    ? `${esc(work.title)}<span class="card__title-ja">${esc(work.titleJa)}</span>`
    : esc(work.title);

  const inner = `
      <div class="thumb">${media}</div>
      <div class="card__body">
        <p class="card__meta">
          <span class="card__category">${esc(work.category)}</span>
          <span class="card__year">${esc(work.year)}</span>
        </p>
        <h3 class="card__title">${title}</h3>
        <p class="card__summary">${esc(work.summary)}</p>
        <ul class="tags">
${tech}
        </ul>
      </div>`;

  /* 詳細ページがあるときだけ、カード全体をリンクにします */
  if (href) {
    return `    <li class="card">
      <a class="card__link" href="${escAttr(href)}">
${inner}
        <span class="card__more">詳しく見る<span class="card__arrow" aria-hidden="true">→</span></span>
      </a>
    </li>`;
  }
  return `    <li class="card card--static">
${inner}
    </li>`;
}

/* ------------------------------------------------------------
   ページ本体
   ------------------------------------------------------------ */
export function home(site, cards, featured) {
  const { hero, about, skills, process, contact } = site;

  /* ---- Hero の右側に出す「いちばん新しい作品」 ---- */
  const featuredHtml = featured
    ? `
      <a class="feature" href="${escAttr(featured.href)}">
        <div class="feature__media">${
          featured.thumbImage
            ? `<img class="thumb__img" src="${escAttr(featured.thumbImage)}"${
                featured.thumbSize ? ` width="${featured.thumbSize.w}" height="${featured.thumbSize.h}"` : ""
              } alt="" fetchpriority="high" decoding="async">`
            : thumbSvg(featured.work.thumb)
        }</div>
        <div class="feature__body">
          <p class="feature__label">Latest work</p>
          <p class="feature__title">${esc(featured.work.title)}</p>
          <p class="feature__desc">${esc(featured.work.summary)}</p>
        </div>
      </a>`
    : "";

  return `
<!-- ============================================================
     Hero
     ============================================================ -->
<section class="hero" aria-labelledby="heroTitle">
  <div class="shell hero__inner">

    <div class="hero__text">
      <p class="hero__role">${esc(site.role)}</p>

      <h1 class="hero__name" id="heroTitle">
        <span class="hero__name-latin">${esc(site.nameLatin || "（名前未入力）")}</span>${
          site.name ? `\n        <span class="hero__name-ja">${esc(site.name)}</span>` : ""
        }
      </h1>

      <p class="hero__headline">
${each(hero.headline, (line, i) => `        <span class="hero__headline-line${i === 1 ? " is-italic" : ""}">${esc(line)}</span>`)}
      </p>

      <p class="hero__lead">${esc(hero.lead)}</p>

      <p class="hero__actions">
        <a class="btn btn--primary" href="#works">Works を見る<span class="btn__arrow" aria-hidden="true">→</span></a>
        <a class="btn" href="#about">About を見る</a>
      </p>
    </div>

    <div class="hero__feature">${featuredHtml}
    </div>

  </div>
</section>


<!-- ============================================================
     Works … 作品そのものを並べる場所。
     詳細ページを持たない作品（画像だけの作品）がここに入ります。
     ============================================================ -->
<section class="section" id="works" aria-labelledby="worksTitle">
  <div class="shell">
    <header class="section__head">
      <p class="section__no">01</p>
      <h2 class="section__title" id="worksTitle">Works</h2>
      <p class="section__sub">作品</p>
    </header>
${
  cards.galleryCount
    ? `
    <ul class="cards cards--gallery">
${cards.gallery}
    </ul>`
    : `
    <p class="section__empty">ここに作品が並びます。</p>`
}
  </div>
</section>


<!-- ============================================================
     Making … 制作の過程まで読める作品。
     詳細ページを持つ作品だけがここに入ります。
     ============================================================ -->
<section class="section section--tint" id="making" aria-labelledby="makingTitle">
  <div class="shell">
    <header class="section__head">
      <p class="section__no">02</p>
      <h2 class="section__title" id="makingTitle">Making</h2>
      <p class="section__sub">制作のきろく</p>
    </header>

    <p class="section__note">つくる過程やつまずいたところまで残している作品です。カードを押すと、くわしいページが開きます。</p>

    <ul class="cards">
${cards.stories}

      <!-- 次の作品ができたら works-src/ にフォルダを足してください。
           この枠を消したいときは、この <li> ごと削除して
           node tools/build.mjs を実行し直してください -->
      <li class="card card--next" aria-hidden="true">
        <div class="card__next-inner">
          <p class="card__next-label">Next</p>
          <p class="card__next-text">制作中</p>
        </div>
      </li>
    </ul>
  </div>
</section>


<!-- ============================================================
     About
     ============================================================ -->
<section class="section" id="about" aria-labelledby="aboutTitle">
  <div class="shell">
    <header class="section__head">
      <p class="section__no">03</p>
      <h2 class="section__title" id="aboutTitle">About</h2>
      <p class="section__sub">わたしについて</p>
    </header>

    <div class="about">
      <div class="about__main">
        <p class="about__lead">${esc(about.lead)}</p>
${each(about.body, (p) => `        <p class="about__p">${esc(p)}</p>`)}
      </div>

      <aside class="about__side" aria-label="プロフィールの概要">
        <dl class="facts">
${each(
  /* 中身が空の項目は出しません（空の行が並ぶと、作りかけに見えてしまうため） */
  about.facts.filter((f) => f.value),
  (f) => `          <div class="facts__row">
            <dt class="facts__label">${esc(f.label)}</dt>
            <dd class="facts__value">${esc(f.value)}</dd>
          </div>`
)}
        </dl>
      </aside>
    </div>
  </div>
</section>


<!-- ============================================================
     Skills
     ============================================================ -->
<section class="section section--tint" id="skills" aria-labelledby="skillsTitle">
  <div class="shell">
    <header class="section__head">
      <p class="section__no">04</p>
      <h2 class="section__title" id="skillsTitle">Skills</h2>
      <p class="section__sub">できること</p>
    </header>

    <p class="skills__note">
      習熟度を数字や棒グラフで出すのは主観になってしまうので、
      「実際にどこまで使っているか」の 3 段階で書いています。
    </p>

    <ul class="legend">
${each(
  Object.entries(LEVELS),
  ([key, v]) => `      <li class="legend__item"><span class="level level--${key}">${esc(v.label)}</span><span class="legend__hint">${esc(v.hint)}</span></li>`
)}
    </ul>

    <div class="skills">
${each(
  skills,
  (group) => `      <section class="skills__group" aria-labelledby="skill-${escAttr(group.group.toLowerCase().replace(/[^a-z0-9]+/g, "-"))}">
        <h3 class="skills__group-title" id="skill-${escAttr(group.group.toLowerCase().replace(/[^a-z0-9]+/g, "-"))}">${esc(group.group)}</h3>
        <ul class="skills__list">
${each(
  group.items,
  (item) => `          <li class="skill">
            <p class="skill__head">
              <span class="skill__name">${esc(item.name)}</span>
              <span class="level level--${escAttr(item.level)}">${esc((LEVELS[item.level] || {}).label || item.level)}</span>
            </p>
            <p class="skill__note">${esc(item.note)}</p>
          </li>`
)}
        </ul>
      </section>`
)}
    </div>
  </div>
</section>


<!-- ============================================================
     Development / AI
     ============================================================ -->
<section class="section" id="development" aria-labelledby="devTitle">
  <div class="shell">
    <header class="section__head">
      <p class="section__no">05</p>
      <h2 class="section__title" id="devTitle">Development</h2>
      <p class="section__sub">AI とのつくり方</p>
    </header>

    <p class="process__lead">${esc(process.lead)}</p>

    <ol class="process">
${each(
  process.steps,
  (step, i) => `      <li class="step">
        <div class="step__head">
          <span class="step__no" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span>
          <div>
            <h3 class="step__title">${esc(step.title)}</h3>
            <p class="step__subtitle">${esc(step.subtitle)}</p>
          </div>
        </div>
        <div class="step__cols">
          <div class="step__col step__col--mine">
            <p class="step__who">自分がやること</p>
            <p class="step__text">${esc(step.mine)}</p>
          </div>
          <div class="step__col step__col--ai">
            <p class="step__who">Claude Code に任せること</p>
            <p class="step__text">${esc(step.ai)}</p>
          </div>
        </div>
      </li>`
)}
    </ol>

    <p class="process__note">${esc(process.note)}</p>
  </div>
</section>


<!-- ============================================================
     Contact
     ============================================================ -->
<section class="section section--contact" id="contact" aria-labelledby="contactTitle">
  <div class="shell">
    <header class="section__head">
      <p class="section__no">06</p>
      <h2 class="section__title" id="contactTitle">Contact</h2>
      <p class="section__sub">ご連絡</p>
    </header>

    <div class="contact">
      <p class="contact__lead">${esc(contact.lead)}</p>

${
  /* メールアドレスが未入力のうちは、空の mailto: リンクを出しません。
     押せないリンクが残るほうが、無いより不親切なので。 */
  contact.email
    ? `      <p class="contact__mail">
        <a class="contact__mail-link" href="mailto:${escAttr(contact.email)}">${esc(contact.email)}</a>
      </p>`
    : `      <p class="contact__mail contact__mail--empty">（メールアドレス未入力）</p>`
}

${(() => {
  /* href が空の行は出しません。
     使わない SNS を profiles.js から消さずに空にしておけるようにするためです。
     1 件も残らなかったときは <ul> ごと出しません。
     .contact__links に border-top を引いているので、
     空の <ul> を残すと何も無い場所に横線だけが出てしまいます。 */
  const links = contact.links.filter((l) => l.href);
  if (links.length === 0) return "";

  return `      <ul class="contact__links">
${each(
  links,
  (l) => `        <li>
          <a class="contact__link" href="${escAttr(l.href)}" rel="me noopener" target="_blank">
            <span class="contact__link-label">${esc(l.label)}</span>
            <span class="contact__link-handle">${esc(l.handle || l.label)}</span>
            <span class="contact__link-arrow" aria-hidden="true">↗</span>
          </a>
        </li>`
)}
      </ul>`;
})()}
    </div>
  </div>
</section>
`;
}
