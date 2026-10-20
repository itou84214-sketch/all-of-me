/* ============================================================
   CloudFront Function: フォルダの URL に index.html を補う
   ------------------------------------------------------------
   これは「サイトのコード」ではなく、CloudFront 側に登録して動かす
   関数です。AWS のマネジメントコンソールにも同じ内容が入っています。
   手元に置いてあるのは、後から中身を確認・修正できるようにするためです。

   なぜ必要か:
     このバケットは S3 の「静的ウェブサイトホスティング」ではなく、
     REST エンドポイント + OAC で CloudFront に繋いでいます。
     この構成だと、/works/latte-art-breaker/ のような
     「フォルダの URL」に対して index.html を返してくれません。
     （CloudFront の Default root object は / にしか効きません）
     そこで、配信の入口でパスを書き換えます。

   変換の例:
     /                      → /index.html
     /portfolio/            → /portfolio/index.html
     /portfolio/works/a/    → /portfolio/works/a/index.html
     /portfolio/works/a     → /portfolio/works/a/index.html
     /portfolio/style.css   → そのまま（拡張子があるので触らない）

   ランタイムは cloudfront-js-2.0 ですが、
   念のため ES5 の書き方だけで書いてあります。

   更新のしかた:
     aws cloudfront create-function ...   （初回）
     aws cloudfront update-function ...   （2 回目以降）
     aws cloudfront publish-function ...  （LIVE に反映）
   ============================================================ */
function handler(event) {
  var request = event.request;
  var uri = request.uri;

  // 末尾が "/" のとき → index.html を足す
  if (uri.charAt(uri.length - 1) === "/") {
    request.uri = uri + "index.html";
    return request;
  }

  // 最後の "/" より後ろに "." が無い＝拡張子が無いとき
  // → フォルダ扱いにして /index.html を足す
  var last = uri.substring(uri.lastIndexOf("/") + 1);
  if (last.indexOf(".") === -1) {
    request.uri = uri + "/index.html";
  }

  return request;
}
