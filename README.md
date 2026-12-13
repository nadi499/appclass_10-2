# 說走就走｜Project B 前端示範

本專案使用 HTML、CSS、JavaScript Modules 建置，沒有額外 npm 執行期相依套件。登入與資料層目前是模擬服務，不會連到 Firebase 或外部 API。

## 本機預覽

雙擊 `啟動本機預覽.cmd`，它會啟動靜態 HTTP 伺服器並開啟瀏覽器。若自行啟動伺服器，也可使用：

```powershell
python -m http.server 4173
```

不要只用檔案總管直接雙擊 `index.html`；ES Modules 需要透過 HTTP 網址載入。

## 示範模式

- 登入按鈕會建立本機示範登入狀態，不會呼叫 Google。
- 地點、標籤、行程會存入瀏覽器 `localStorage`，重新整理後仍保留。
- 不同瀏覽器或裝置不會共用資料；這不是 Firebase 雲端保存。
- 若要清除示範資料，可在瀏覽器網站資料中清除本網站的 Local Storage。

## 自動測試

需要 Node.js 內建測試執行器，不需安裝測試套件：

```powershell
npm test
```

## GitHub Pages

本機預覽不需要部署。要分享公開網址時，將整個專案提交至 GitHub，並從 Repository 的 Pages 設定部署網站根目錄。部署不會把模擬資料變成雲端共享資料；後續仍須另行串接 Firebase。
