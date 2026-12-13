# 說走就走｜Project B

本專案使用 HTML、CSS、JavaScript Modules 建置，沒有額外 npm 執行期相依套件。Google 登入使用 Firebase Authentication；登入使用者的地點、標籤、類別與行程會存於 Cloud Firestore。LINE 登入仍使用 LIFF 示範流程，尚未與 Firebase 身分合併。

## 本機預覽

雙擊 `啟動本機預覽.cmd`，它會啟動靜態 HTTP 伺服器並開啟瀏覽器。若自行啟動伺服器，也可使用：

```powershell
python -m http.server 4173
```

不要只用檔案總管直接雙擊 `index.html`；ES Modules 需要透過 HTTP 網址載入。

## 資料與登入

- Google 登入需要 Firebase Web App 設定，以及 Firebase Authentication 中啟用 Google 提供者。
- 初次以 Google 登入時，若該帳號在 Firestore 尚無資料，網站會將此瀏覽器原有的示範資料匯入一次。
- 雲端文件存於 `users/{uid}/places`、`tags`、`categories` 和 `itineraries`。Firestore 規則限定登入者只能讀寫自己的 `uid`。
- 非 Firebase 登入的示範帳號仍使用瀏覽器 `localStorage`；LINE 也尚未使用 Firebase Authentication。
- 地點封面圖會縮小後存在該地點文件中，沒有使用 Cloud Storage。

## Firestore 安全規則

將 [`firestore.rules`](./firestore.rules) 的內容貼到 Firebase Console → Cloud Firestore → 規則，並發布後，才能使用雲端資料。

## 自動測試

需要 Node.js 內建測試執行器，不需安裝測試套件：

```powershell
npm test
```

## GitHub Pages

Repository 的 Pages 設定需部署 `main` 分支的網站根目錄。Firebase Authentication 的授權網域需包含本機測試網域及 GitHub Pages 網域。
