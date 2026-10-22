# ポートフォリオサイト
<img width="1375" height="666" alt="スクリーンショット 2026-10-21 200449" src="https://github.com/user-attachments/assets/4723cf16-9ab5-496f-b241-410347d85f0f" />

作品と、そのつくり方をまとめた 1 ページ + 作品詳細ページのサイトです。
フレームワークは使っていません。`node tools/build.mjs` で静的な HTML を書き出す方式です。

---

## いちばん大事なこと

**編集するのは `data/` の 3 ファイルだけです。**

| ファイル | 中身 |
|---|---|
| `data/site.js` | 自己紹介・スキル・開発の進め方（名義によらない文章） |
| `data/works.js` | 作品 |
| `data/profiles.js` | 名義 2 種類（名前・メール・SNS・大学名） |

`index.html` と `works/*/index.html` は **自動生成されるので直接編集しないでください**。
編集しても、次に組み立て直したときに上書きされます。
見た目そのものを変えたいときは `assets/style.css`、
並べ方を変えたいときは `tools/render/` を触ります。

---

## 公開される URL

このサイトは **1 つの URL** に公開されます。

```
https://dcebidtk8d28l.cloudfront.net/portfolio/r-8135514a6cf6e176/
```

`r-8135514a6cf6e176` の部分は、`data/profiles.js` の `out` に書いてある文字列が
そのまま使われます。推測されないようランダムに作った文字列です。

本名を載せるページなので、検索エンジンには載りません
（全ページ `noindex`。`private` を `false` にしても `build.mjs` が戻します）。

### ⚠ ランダムな URL は「鍵」ではありません

**認証ではありません。**

- URL を知っている人は誰でも見られます
- 渡した相手が誰かに転送すれば、止められません
- ブラウザの履歴や共有 PC からも漏れます

守れるのは「検索に出ない」「推測されない」ところまでです。
それでは足りない相手に渡すなら、URL を渡すのではなく
PDF を直接送るなど、別の手段を考えてください。

URL が漏れたと思ったら、`data/profiles.js` の `out` を新しい文字列に変えて
組み立て直し、デプロイしてください。同期は `--delete` 付きなので、
**古いフォルダは S3 から自動で消えます。**

新しい文字列は次のコマンドで作れます。

```powershell
node -e "console.log('r-'+require('crypto').randomBytes(8).toString('hex'))"
```

### 名義をもう 1 つ増やしたいとき

`data/profiles.js` の配列に 2 つ目を足すと、名義違いのサイトをもう 1 つ書き出せます
（たとえば SNS で共有するペンネーム版）。`out` を別の文字列にしてください。

名義が 2 つ以上になると、`build.mjs` が **漏洩チェック** を自動で行います。
`out: ""`（= `/portfolio/` 直下）に置いた版の出力に、
他の名義にしか無い文字列（名前・メールアドレス・SNS の ID・フォルダ名）が
混ざっていたら、ビルドを失敗させます。

いまは名義が 1 つだけなので、混ざる相手がおらず、このチェックは動きません。

---

## ファイル構成

```
portfolio/
├── works-src/           ★ 作品を足す場所。ここにフォルダを置きます
│   ├── はじめに.txt      迷ったらこれを読む
│   ├── _テンプレート1-画像だけ/   絵だけ見せるとき
│   ├── _テンプレート2-くわしく/   制作の過程も見せるとき
│   └── <作品名>/
│       ├── work.txt     文章
│       ├── cover.jpg    一覧カードに出る画像
│       └── process/     制作プロセスの資料（任意）
│
├── data/
│   ├── site.js          ← 名義によらない文章（ここを編集）
│   ├── works.js         ← 作品データ（手で書くぶん）
│   └── profiles.js      ← 名前・連絡先（ここを編集）
│
├── assets/
│   ├── style.css        色・レイアウト（色は先頭の :root で一括変更）
│   ├── main.js          メニュー開閉・配色切替・スクロール表示
│   ├── thumbs/          サムネイル画像（手で置くことも、自動生成も可）
│   └── works/           プロセス画像（import-works.py が作ります）
│
├── tools/
│   ├── import-works.py  ★ works-src/ を読み取ってデータと画像を作る
│   ├── build.mjs        組み立てスクリプト（node tools/build.mjs）
│   ├── preview.ps1      ローカル確認用の簡易サーバー
│   ├── make-thumb.py    サムネイル 1 枚だけを手で整えたいとき
│   ├── cloudfront-dir-index.js   CloudFront に登録してある関数の控え
│   └── render/
│       ├── layout.mjs   ページの外枠（head / ヘッダー / フッター）
│       ├── home.mjs     トップページの各セクション
│       └── work.mjs     作品詳細ページ
│
│   ── ここから下は自動生成。手で編集しないでください ──
│
├── data/works.generated.js   works-src/ から作られる作品データ
└── r-8135514a6cf6e176/  公開されるサイト本体
    ├── index.html
    ├── works/<slug>/
    └── assets/          （assets/ のコピー）
```

`portfolio/` の直下に `index.html` はありません。
生成物はすべて `r-________/` の中に入ります。

---

## 1. 表示を確認する

```powershell
.\tools\preview.ps1
```

組み立て直したうえで簡易サーバーが起動します。ブラウザで次を開いてください。

```
http://localhost:8000/r-8135514a6cf6e176/
```

`localhost` は「自分のパソコンの中」という意味です。まだインターネットには出ていません。
止めるときは Ctrl + C。

> `index.html` をダブルクリックして開く方法だと、作品カードのリンクが
> `works/<slug>/` という**フォルダの URL** なので、フォルダの中身が表示されてしまいます。
> リンクまで含めて確認するときは上のスクリプトを使ってください。

---

## 2. 作品を追加する

やり方は 2 通りあります。**これから増やすぶんは A をおすすめします。**

| | 向いている場面 |
|---|---|
| **A. フォルダを置く**（推奨） | 作品をたくさん入れるとき。画像を放り込むだけで済みます |
| B. `data/works.js` に書く | 既にある 2 件のように、文章を細かく作り込むとき |

どちらで足した作品も、一覧には混ざって **年の新しい順** に並びます。

---

### A. フォルダを置いて追加する

#### 手順

1. テンプレートのフォルダを**まるごとコピー**する

   | 作りたいもの | コピーするフォルダ |
   |---|---|
   | 絵だけ見せる | `works-src/_テンプレート1-画像だけ` |
   | 制作の過程も見せる | `works-src/_テンプレート2-くわしく` |

2. コピーしたフォルダの名前を、作品の名前に変える
   （半角の英小文字・数字・ハイフンだけ。例: `yoru-no-mizuumi`）
   このフォルダ名が、そのまま作品ページの URL になります
3. 中の `work.txt` を書き換える
4. 画像を入れる（下の「画像の入れ方」を参照）
5. 次の 2 つを順番に実行する

```powershell
python tools/import-works.py
node tools/build.mjs
```

`import-works.py` が画像を整えてデータに変換し、`build.mjs` がページを組み立てます。

#### 画像の入れ方

作品フォルダの中は、こうなります。

```
works-src/
  はじめに.txt            ← 迷ったらこれを読む
  _テンプレート1-画像だけ/   ← コピー元（そのまま置いておく）
  _テンプレート2-くわしく/   ← コピー元（そのまま置いておく）

  yoru-no-mizuumi/        ← コピーして名前を変えたもの
    work.txt              ← 文章
    cover.jpg             ← 一覧カードに出る画像（1 枚）
    process/              ← 制作プロセスの資料（無くてもよい）
      01-最初のラフ.jpg
      02-配色を試す.png
      03-失敗した試作.jpg
```

> `はじめに.txt` と、`_` で始まるフォルダは作品として扱われません。
> 消さずに置いておいてください。

- **`cover`** … 大きさや比率は何でもかまいません。**1600 x 881 に自動で整えます。**
  `cover.png` `cover.webp` でも大丈夫です。
- **`process/`** … **あってもなくてもよい**フォルダです。
  入れた画像は、**ファイル名の順に縦に並びます。**

#### 説明文はファイル名で書きます

`process/` の画像の説明文は、**ファイル名の「番号-」より後ろ**がそのまま使われます。

| ファイル名 | ページに出る説明文 |
|---|---|
| `01-最初のラフ.jpg` | 最初のラフ |
| `02-配色を試す.png` | 配色を試す |
| `03.jpg` | （説明文なし。画像だけ並びます） |

番号は並び順を決めるためのものです。`01` `02` … と振ってください。

#### 2 種類の作品の作り分け

**作品画像だけの作品**

`cover.jpg` と、`work.txt` の「タイトル / 年 / 分類 / ## 一覧に出す説明」だけ書けば十分です。
この場合 **詳細ページは作られず、一覧にカードだけが並びます**（カードは押せません）。

**制作プロセスも見せる作品**

`process/` に画像を入れるか、`work.txt` に「## 概要」などの本文を書くと、
**詳細ページが作られて、カードが押せるようになります。**
プロセスの画像は、詳細ページの「Process ／ 制作プロセス」に縦に並びます。

#### 元の画像はどうなる？

`works-src/` に置いた画像は**そのまま残ります。触りません。**
サイトに置かれるのは、軽くしたコピー（`assets/` の中）です。

- `cover` → `assets/thumbs/<フォルダ名>.jpg`
- `process/` → `assets/works/<フォルダ名>/01.jpg, 02.jpg …`

`works-src/` は**公開されません**（`tools/deploy.ps1` で除外しています）。
スマホで撮った数 MB の資料をそのまま置いても、サイトは重くなりません。

> `works-src/` の原本を GitHub に上げるかどうかはお好みです。
> 容量が大きくなりすぎるようなら、`.gitignore` に `works-src/` を足してください。

#### うまくいかないとき

`import-works.py` は、書き間違いを見つけると**何がおかしいか日本語で教えて止まります。**
そのとき `data/works.generated.js` は書き換えないので、前の状態のまま安全です。

よくあるもの:

- フォルダ名に大文字や日本語が入っている → 半角の英小文字・数字・ハイフンに直す
- `## 一覧に出す説明` が無い → 一覧カードに出る文なので必ず書く
- `年: 令和8年` のように数字でない → `年: 2026` と書く

---

### B. `data/works.js` に直接書く

`data/works.js` の配列の先頭に、1 つオブジェクトを足します。
ファイルの下のほうにコメントアウトしたひな形があるので、それをコピーしてください。

```js
{
  slug: "my-new-app",          // URL とフォルダ名。半角英小文字・数字・ハイフンのみ
  title: "My New App",
  year: 2026,
  category: "Web App",
  summary: "一覧カードに出る短い説明。",
  tech: ["HTML", "CSS", "JavaScript"],
  live: "https://example.com/",   // 無ければ書かなくてよい（ボタンが出ないだけ）
  github: null,                   // 同上
  thumb: "grid",                  // latte / grid / wave / type
  detail: { ... }                 // 書かなければ詳細ページは作られない
}
```

足したら組み立て直します。

```powershell
node tools/build.mjs
```

これだけで **一覧カードと詳細ページがまとめて作り直されます。**
HTML を手で書き足す必要はありません。`year` の新しい順に自動で並びます。

### サムネイル画像

**スクリプトに渡すのがいちばん簡単です。** どんな大きさの画像でも、
サイトに合う比率（1600 x 881）に整えて、正しい場所に保存してくれます。

```powershell
python tools/make-thumb.py "画像のパス" 作品のslug
```

パスは手で打たなくて構いません。**エクスプローラーで画像を
`Shift` を押しながら右クリック → 「パスのコピー」** を選ぶと、
引用符が付いた状態でコピーされます。それを貼り付けてください。

```powershell
python tools/make-thumb.py "C:\Users\itou8\Pictures\channel.png" yuru-asa-cafe
```

> ⚠ **引用符を開いたまま Enter を押さないでください。**
> `python tools/make-thumb.py "` のように `"` が閉じていない状態で Enter を押すと、
> PowerShell が「続きを待つ」状態になり、`>>` が出たまま戻れなくなります。
> そうなったら `Ctrl` + `C` で抜けてください。
>
> また、ターミナルへのドラッグ＆ドロップは `& 'パス'` という形で
> 貼り付けられるため、このコマンドには使えません。
> （`&` は「これを実行せよ」という意味の記号です）

そのあと `node tools/build.mjs` を実行すれば、ページに反映されます。

**端が切れるのが嫌なとき**は `--mode contain` を付けてください。
切らずに全体を収めて、余った所を画像の隅の色で埋めます。

```powershell
python tools/make-thumb.py "画像のパス" yuru-asa-cafe --mode contain
```

背景色を自分で決めたいときは `--bg "#111111"` のように足します。

#### 手で置く場合

`assets/thumbs/<slug>.jpg`（`.webp` `.png` `.jpeg` も可）に置けば認識されます。
そのときは **1600 x 881**（比率 1.816）にそろえてください。
ずれているとビルドが知らせます。

```
※ yuru-asa-cafe の画像（1920×1080・比率 1.778）は
   assets/style.css の --thumb-ratio（1.816）と違います。
```

画像を置かない間は、コードで描いた図案（`thumb` で選んだもの）が表示されます。
**画像が無くても崩れません。** 壊れた画像アイコンも出ません。

### 作品を削除したとき

`works/<slug>/` フォルダは自動では消えません。
組み立て時に「対応していません」と表示されるので、手で削除してください。

---

## 3. 公開前チェック

`node tools/build.mjs` を実行すると、埋め忘れが最後に一覧で出ます。

```
  未入力 6 件 - data/profiles.js の id: "main" を直してください
    ・name（本名・日本語）
    ・nameLatin（ローマ字）
    ・contact.email（メールアドレス）
    ・facts の「専攻」
    ・facts の「拠点」
    ・contact.links（GitHub などの URL が 1 つもありません）
```

全部埋まると `未入力: なし` に変わります。
**`★`** が付いたコメントの行が、差し替えが要る場所です。

**`data/profiles.js`**（行番号は 2026-10-21 時点）

- [ ] `name` - 本名・日本語（48 行目）
- [ ] `nameLatin` - 本名・ローマ字（49 行目）
- [ ] `facts` の「専攻」- 大学・学部・専攻（52 行目）
- [ ] `facts` の「拠点」- 住んでいる地域（53 行目）
- [ ] `contact.email` - 連絡先メールアドレス（61 行目）
- [ ] `contact.links` の `href` と `handle` - GitHub（69 行目）
- [ ] `out` - URL になる文字列。変えたければ変えてください（36 行目）

VSCode なら `Ctrl + G` で行番号を打つと、その行に直接飛べます。

**`data/site.js`**

- [ ] `baseUrl` - 独自ドメインにしたら差し替え
- [ ] `description` - SNS のカードに出る説明文（120 文字程度まで）

**`data/works.js`**

- [ ] `live` / `github` の URL が実際に開けるか

### 検索エンジンについて

このサイトは**常に `noindex`**（検索エンジンに載せない）です。
本名を載せるページなので、`private` を `false` にしても
`build.mjs` が `true` に戻します。

検索に載せたい場合は、本名を出さない名義をもう 1 つ作り、
その `out` を `""` にして `/portfolio/` 直下に置いてください
（「名義をもう 1 つ増やしたいとき」の項を参照）。
その場合、クローラーが読むのは**サイト直下の `robots.txt` だけ**なので、
1 つ上のフォルダの `robots.txt`（いま全面 `Disallow: /`）も直す必要があります。

---


## 4. 公開する

このフォルダの中身をそのままアップロードするだけです。ビルド成果物は `.html` なので、
S3 / Netlify / GitHub Pages / レンタルサーバー、どれでも動きます。

いまのプロジェクトは 1 つ上の階層に S3 + CloudFront 用の
`tools/deploy.ps1` があります。**更新したら、これを 1 回実行するだけです。**

```powershell
cd "..\"          # テスト フォルダへ
.\tools\deploy.ps1
```

やっていること:

1. プロジェクト全体を S3 に同期（`--delete` 付き。ローカルで消したものは S3 からも消える）
2. CloudFront のキャッシュを全削除（これをしないと数時間古いままになる）

`deploy.ps1` には、公開する必要のないものを除外する設定を入れてあります。

- `tools/` と各 `README.md`（開発用のファイル）
- `portfolio/data/`（文章の元データ。ページ側に出力済みなので不要）
- `latte-art/雨音喫茶.mp3`（`bgm.mp3` と中身が同じ未使用ファイル・約 6MB）

**注意:** `portfolio/` の中身を更新したときは、
先に `node tools/build.mjs` を実行してからデプロイしてください。
`index.html` は生成物なので、データだけ直してもアップロードには反映されません。

### 現在の配置

```
https://dcebidtk8d28l.cloudfront.net/
├── /                        → 以前つくったゴッホ風サイト（そのまま）
├── /portfolio/r-________/   → このポートフォリオ
└── /latte-art/              → Latte Art Breaker（作品ページからリンク）
```

`/portfolio/` 自体は中身が無いので、開くとエラーになります。
これは意図した状態です（サイト本体は `r-________/` の中だけにあります）。

ポートフォリオをトップページにしたくなったら、同期元のフォルダ構成を変えて
`r-________/` の中身をバケット直下に置いてください。
ただしその場合、URL が推測しやすくなる点にご注意ください。

### 現在の公開構成（2026-09-09 時点で確認済み）

| 項目 | 値 |
|---|---|
| 公開 URL | `https://dcebidtk8d28l.cloudfront.net/portfolio/r-________/` |
| S3 バケット | `vangogh-portfolio-d21e09`（ap-northeast-1） |
| CloudFront | `E3FFE81OAHKCWS` |
| オリジン | S3 の **REST エンドポイント + OAC**（静的ウェブサイトホスティングは無効） |
| フォルダ URL 対策 | CloudFront Function `dir-index-rewrite`（viewer-request） |

このバケットは静的ウェブサイトホスティングを使っていないため、
`/works/latte-art-breaker/` のような**フォルダの URL** に対して
S3 が `index.html` を返してくれません
（CloudFront の `Default root object` は `/` にしか効きません）。

そこで、配信の入口でパスを書き換える CloudFront Function を入れてあります。
中身は `tools/cloudfront-dir-index.js` に置いてあるので、
変更したくなったらそのファイルを直してから、以下を実行してください。

```powershell
# 関数を更新して LIVE に反映する
aws cloudfront update-function --name dir-index-rewrite `
    --function-config Comment="Append index.html to directory-style URIs",Runtime=cloudfront-js-2.0 `
    --function-code fileb://tools/cloudfront-dir-index.js `
    --if-match <describe-function で取れる ETag>

aws cloudfront publish-function --name dir-index-rewrite --if-match <同じ ETag>
```

反映前に、実際の URI で動きを試せます。

```powershell
aws cloudfront test-function --name dir-index-rewrite --stage DEVELOPMENT `
    --if-match <ETag> --event-object fileb://<テスト用のJSON>
```

### 独自ドメインにするとき

1. ACM（**us-east-1** で発行）で証明書を取る
2. CloudFront の Alternate domain name に追加して証明書を紐づける
3. `data/site.js` の `url` を新しいドメインに書き換えて `node tools/build.mjs`
4. `data/works.js` の `live`（latte-art のリンク）も書き換える

---

## 5. 見た目を変える

### 色

`assets/style.css` の先頭 `:root` にまとまっています。

```css
--paper:  #f7f5f0;   /* 背景 */
--ink:    #17161a;   /* 文字 */
--accent: #b0442a;   /* 差し色。バーントシエナ（油絵具の土色） */
```

ダークモードのぶんは同じファイルの
`@media (prefers-color-scheme: dark)` と `:root[data-theme="dark"]` の
2 か所にあります。**ライトを変えたら、この 2 か所も合わせて直してください。**

### 書体

`--font-display`（英文の見出し / Instrument Serif）と
`--font-sans`（本文 / Zen Kaku Gothic New）の 2 つだけです。
読み込みは `tools/render/layout.mjs` の Google Fonts の行を書き換えます。

### セクションの並び替え・追加

`tools/render/home.mjs` が上から順に組み立てています。
`<section>` ごと移動すれば並びが変わります。
ナビゲーションの並びは `data/site.js` の `nav` 配列です。
**セクションの `id` と `nav` の `id` を一致させてください。**

---

## 6. つくりのメモ

なぜこの構成にしたか、後から自分で読み返すための記録です。

**フレームワークを使っていない理由**
書いたコードがそのまま公開物になるので、半年後の自分でも直せます。
ビルドは HTML を書き出すだけで、ページの動作には一切関わりません。
JavaScript を切っても内容はすべて読めます。

**それでも組み立てスクリプトを置いた理由**
作品が増えるたびに、一覧カードと詳細ページの両方を
手で直していると、必ずどこかがずれます。
データを 1 か所にして、そこから生成する形にしました。

**アクセシビリティで気をつけたこと**
- 本文へのスキップリンク
- 見出しレベルを飛ばさない（h1 → h2 → h3）
- キーボード操作時だけ出るフォーカス枠（`:focus-visible`）
- 閉じているメニューにはフォーカスが入らない（`visibility: hidden`）
- `prefers-reduced-motion` で動きを止める
- 画像が無い場合の図案は `aria-hidden`（読み上げの邪魔をしない）

**パフォーマンスで気をつけたこと**
- 外部から読み込むのは Google Fonts のみ
- 画像は `loading="lazy"` と `width` / `height` 指定（レイアウトのずれ防止）
- スクロール表示は、最初から画面内にある要素には適用しない（読み込み直後のちらつき防止）

**SEO で気をつけたこと**
- ページごとに `title` / `description` / `canonical`
- 作品ページに `CreativeWork`、トップに `Person` の構造化データ
- `sitemap.xml` は出していません（検索に載せないページなので不要）
- 本名を載せるページなので、常に `noindex`（設定で解除できないようにしてあります）
