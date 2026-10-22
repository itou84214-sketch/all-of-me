/* ============================================================
   CloudFront Function: パスワード確認 ＋ フォルダ URL の補完
   ------------------------------------------------------------
   これは「サイトのコード」ではなく、CloudFront 側に登録して動かす
   関数です。AWS のマネジメントコンソールにも同じ内容が入っています。
   手元に置いてあるのは、後から中身を確認・修正できるようにするためです。

   この関数は 2 つの仕事をします。

   【1】 パスワードの確認（PROTECT に書いたパスだけ）

     本名・メールアドレス・大学名などが載っているページを、
     URL を知っているだけの人に見られないようにします。
     パスワードが違えば 401 を返し、中身は 1 文字も渡しません。

     ※ ランダムな URL は「鍵」ではありません。URL は転送できてしまいます。
        ここで初めて、本当の意味での鍵がかかります。

   【2】 フォルダの URL に index.html を補う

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
   ============================================================ */


/* ---- 設定 ---------------------------------------------------

   PROTECT … パスワードを求めるパス。ここに書いた文字で始まる
             URL だけが対象です。

             今は /portfolio/ だけを守っています。
             理由: 本名やメールアドレスが載っているのはここだけで、
                   トップページ（/）とラテアート（/latte-art/）には
                   個人情報が入っていないためです。
                   ラテアートは GitHub から動作デモとして
                   リンクしているので、開けるままにしてあります。

             サイト全部にパスワードをかけたくなったら
                 var PROTECT = ["/"];
             に書き換えて、関数を発行し直してください。

   CREDENTIAL … "ユーザー名:パスワード" を Base64 にした文字列です。
             作り直すときは、手元で次を実行して置き換えます。
                 node -e "console.log(Buffer.from('ユーザー名:新しいパスワード').toString('base64'))"
   ------------------------------------------------------------ */

var PROTECT = ["/portfolio/"];

var CREDENTIAL = "aGluYW1pOmFCQnRtMXg5MzRQWWpGbW1TQmxn";


function needsPassword(uri) {
  for (var i = 0; i < PROTECT.length; i++) {
    if (uri.indexOf(PROTECT[i]) === 0) return true;
  }
  return false;
}


function handler(event) {
  var request = event.request;
  var uri = request.uri;

  /* ---- 【1】 パスワードの確認 ---- */
  if (needsPassword(uri)) {
    var auth = request.headers.authorization;

    if (!auth || auth.value !== "Basic " + CREDENTIAL) {
      return {
        statusCode: 401,
        statusDescription: "Unauthorized",
        headers: {
          /* これがあるとブラウザが入力欄を出します。
             realm の文字は入力欄の説明として表示されます */
          "www-authenticate": { value: 'Basic realm="Private portfolio"' },
          /* 認証前のページを保存させない。共用パソコンで
             戻るボタンから中身が見えてしまうのを防ぎます */
          "cache-control": { value: "no-store" },
        },
      };
    }
  }

  /* ---- 【2】 フォルダの URL に index.html を補う ---- */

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
