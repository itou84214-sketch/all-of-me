/* ============================================================
   ふるまい
   ------------------------------------------------------------
   ライブラリは使っていません。やっていることは 5 つだけです。

     1. スクロールしたらヘッダーに境界線を出す
     2. 狭い画面のメニュー開閉
     3. 配色（ライト / ダーク）の切り替えと記憶
     4. スクロールに合わせて要素をふわっと出す
     5. いま見ているセクションをナビで示す

   JavaScript が動かなくても、内容はすべて読めます。
   （4 の初期状態は CSS ではなく、この中で付けています）
   ============================================================ */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ==========================================================
     1. ヘッダー
     ========================================================== */
  var header = document.querySelector("[data-header]");

  if (header) {
    var onScroll = function () {
      header.classList.toggle("is-scrolled", window.scrollY > 8);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* ==========================================================
     2. メニュー開閉（狭い画面のみ使われます）
     ========================================================== */
  var navToggle = document.querySelector("[data-nav-toggle]");
  var nav = document.querySelector("[data-nav]");

  function setNav(open) {
    if (!navToggle || !nav) return;
    navToggle.setAttribute("aria-expanded", String(open));
    nav.dataset.open = String(open);
  }

  if (navToggle && nav) {
    navToggle.addEventListener("click", function () {
      setNav(navToggle.getAttribute("aria-expanded") !== "true");
    });

    /* リンクを押したら閉じる */
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) setNav(false);
    });

    /* Esc で閉じて、ボタンにフォーカスを戻す */
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && navToggle.getAttribute("aria-expanded") === "true") {
        setNav(false);
        navToggle.focus();
      }
    });

    /* 画面が広がったら、開きっぱなしの状態を解除する */
    var wide = window.matchMedia("(min-width: 46.01rem)");
    (wide.addEventListener ? wide.addEventListener.bind(wide, "change") : wide.addListener.bind(wide))(
      function (e) {
        if (e.matches) setNav(false);
      }
    );
  }

  /* ==========================================================
     3. 配色の切り替え
     ------------------------------------------------------------
     何も選んでいない間は端末の設定に従います。
     ボタンを押した時点で、その選択を localStorage に覚えます。
     （最初の適用は <head> のインラインスクリプトで済ませています）
     ========================================================== */
  var themeToggle = document.querySelector("[data-theme-toggle]");

  function currentTheme() {
    if (document.documentElement.dataset.theme) return document.documentElement.dataset.theme;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function describeTheme() {
    if (!themeToggle) return;
    var next = currentTheme() === "dark" ? "ライト" : "ダーク";
    themeToggle.setAttribute("aria-label", next + "モードに切り替える");
    themeToggle.setAttribute("title", next + "モードに切り替える");
  }

  if (themeToggle) {
    describeTheme();

    themeToggle.addEventListener("click", function () {
      var next = currentTheme() === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem("theme", next);
      } catch (e) {
        /* プライベートモードなどで保存できないことがある。表示は切り替わるので黙って続ける */
      }
      describeTheme();
    });
  }

  /* ==========================================================
     4. スクロールで少しだけ持ち上げる
     ------------------------------------------------------------
     ・最初から画面に入っている要素には何もしません（読み込み直後にちらつかせないため）
     ・「動きを減らす」設定のときは、そもそも何もしません
     ========================================================== */
  if (!reduceMotion && "IntersectionObserver" in window) {
    var targets = document.querySelectorAll(
      ".section__head, .card, .about__lead, .about__p, .about__side, " +
        ".legend, .skills__group, .step, .process__note, .contact, " +
        ".detail__head, .detail__hero, .detail__block"
    );

    var revealables = [];
    Array.prototype.forEach.call(targets, function (el) {
      /* 画面より下にあるものだけを対象にする */
      if (el.getBoundingClientRect().top > window.innerHeight * 0.9) {
        el.setAttribute("data-reveal", "");
        revealables.push(el);
      }
    });

    if (revealables.length) {
      var observer = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("is-in");
            observer.unobserve(entry.target);
          });
        },
        { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
      );

      revealables.forEach(function (el) {
        observer.observe(el);
      });
    }
  }

  /* ==========================================================
     5. いま見ているセクションをナビで示す
     ------------------------------------------------------------
     トップページだけの機能です（詳細ページには対象がありません）。
     aria-current はサーバー側で付けているので、ここでは
     見た目用のクラスだけを付け外しします。
     ========================================================== */
  var sections = document.querySelectorAll("main section[id]");
  var navLinks = document.querySelectorAll(".nav__link");

  if (sections.length && navLinks.length && "IntersectionObserver" in window) {
    var linkFor = {};
    Array.prototype.forEach.call(navLinks, function (link) {
      var hash = (link.getAttribute("href") || "").split("#")[1];
      if (hash) linkFor[hash] = link;
    });

    var visible = {};

    var spy = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          visible[entry.target.id] = entry.isIntersecting ? entry.intersectionRatio : 0;
        });

        /* いちばん多く見えているセクションを現在地とする */
        var top = "";
        var best = 0;
        Object.keys(visible).forEach(function (id) {
          if (visible[id] > best) {
            best = visible[id];
            top = id;
          }
        });

        Array.prototype.forEach.call(navLinks, function (link) {
          link.classList.remove("is-active");
        });
        if (top && linkFor[top]) linkFor[top].classList.add("is-active");
      },
      { threshold: [0, 0.15, 0.4, 0.75], rootMargin: "-20% 0px -35% 0px" }
    );

    Array.prototype.forEach.call(sections, function (section) {
      spy.observe(section);
    });
  }
})();
