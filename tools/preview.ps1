# =============================================================
#  ローカルで表示を確認するスクリプト
#
#  使い方: このファイルを右クリック →「PowerShell で実行」
#          または PowerShell で   .\tools\preview.ps1
#
#  なぜ必要か:
#    このサイトの作品ページは works/<slug>/ という「フォルダの URL」
#    でリンクしています。index.html をダブルクリックして開く方式
#    （file:// ）だと、フォルダの URL から index.html を探してくれず、
#    リンクを押したときにフォルダの中身が出てしまいます。
#    簡易サーバー越しに見れば、公開したときと同じ挙動になります。
#
#  止めるとき: この黒い画面で Ctrl + C
# =============================================================

$ErrorActionPreference = "Stop"

# スクリプトの場所から見て 1 つ上が portfolio フォルダ
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

$Port = 8000

# 先に組み立て直しておく（データを変えたまま確認するのを防ぐため）
if (Get-Command node -ErrorAction SilentlyContinue) {
    Write-Host "サイトを組み立て直しています..."
    node tools/build.mjs
} else {
    Write-Host "※ node が見つからないので、組み立てはとばして今のファイルを表示します。"
}

$Url = "http://localhost:$Port/"
Write-Host ""
Write-Host "簡易サーバーを起動します: $Url"
Write-Host "止めるときは Ctrl + C を押してください。"
Write-Host ""

Start-Process $Url

# Python の簡易サーバー。フォルダの URL に index.html を返してくれます
python -m http.server $Port --bind 127.0.0.1
