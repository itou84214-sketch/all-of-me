# assets/thumbs

作品のサムネイル画像を置く場所です。

**ファイル名は `<slug>.jpg` にしてください。**
slug は `data/works.js` に書いた値です。

例: `latte-art-breaker.jpg`

- 拡張子は `.webp` `.jpg` `.jpeg` `.png` に対応しています（この順で探します）
- 推奨は 横 1200px 前後 / 比率 4:3
- 置いて `node tools/build.mjs` を実行すると、一覧カード・詳細ページ・
  SNS のシェア画像（og:image）に自動で反映されます
- 置かない間は、コードで描いた図案が代わりに表示されます。
  壊れた画像アイコンは出ません
