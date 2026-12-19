# 臺灣婚育地理觀測站 ｜ WENLAB v0.3

使用原生 HTML、CSS、JavaScript 的靜態互動網站，包含地圖尋寶、時空對決、時間預測、混合探險、XP 與探索護照，以及婚育資料的研究探索模式。無需後端伺服器或 Node.js 依賴。

## GitHub Pages 部署

1. 登入 GitHub，建立一個公開 Repository，建議名稱為 `wenlab-marriage-birth`。
2. 將本目錄內所有檔案（包含 index.html、stats.js、app.js、game.js、style.css、game.css、map.json、.nojekyll 和 README.md）上傳至 Repository 根目錄。
3. 提交變更（Commit changes），確認 main 分支存在且 index.html 位於頂層。
4. 前往 Settings → Pages → Build and deployment。
5. Source 選擇 Deploy from a branch；Branch 選擇 main 和 /(root)，再 Save。
6. 待部署完成，Pages 設定頁會顯示可分享的網站網址。

預設專案網站網址形式：`https://<GitHub使用者名稱>.github.io/wenlab-marriage-birth/`。

## 本機測試

若已安裝 Python，請切換到此目錄並執行：

```bash
python -m http.server 8000
```

開啟 http://localhost:8000/ 。不要直接雙擊 index.html，瀏覽器可能會阻擋本機 map.json 的載入。

## 資料與研究限制

- 內建 2015–2025 年的合成示範資料，並非臺灣的實際統計結果。
- 研究模式支援 CSV 匯入；欄位為 county、year、tfr、marriage_rate、predicted_tfr（預測值選填）。匯入資料只在當前頁面使用。
- 另支援鄉鎮市區原始資料（縣市、鄉鎮、年份、結婚對數、人口、各五歲年齡組出生數與女性人口）。在「資料與方法」下載範本。先加總各年齡組的分子與分母，計算總生育率與粗結婚率，不使用縣市率簡單平均。尚未匯入原始分子分母時不顯示總率。
- 未提供預測值時，使用 2015–2019 年至少三個年度的 TFR 線性迴歸，外推 2020 年及後續年份。匯入鄉鎮資料時需比較一致的地區涵蓋範圍；預測僅為方法示意，不是正式研究成果。
- 時間預測的判定採用絕對相對誤差，容許門檻為 10%。資料值若為零，便不會用於預測題目。
- 遊戲 XP 及探索護照儲存在玩家的瀏覽器中；不支援跨裝置同步或全站排行榜。
- 地圖行政界線：內政部國土測繪中心 2025 直轄市、縣（市）界線（1140318），透過 Geodata 圖資目錄（https://geo.maderaojen.me/）取得，政府資料開放授權條款第 1 版，已簡化為互動地圖形狀。離島分圖非同比例。
- 公開 Repository 的原始碼和內建資料可被他人查看。請先確認研究結果與任何私人資料可公開後再加入正式資料。

## 維護

直接修改對應檔案並提交到 main 分支即可重新部署。此匯出版本與原先 ChatGPT Sites 版本互相獨立；需要分別更新。

### 更新既有 GitHub Pages（不必重建 Repository）

解壓縮新版 ZIP，在既有 Repository 的 Code → Add file → Upload files 上傳所有新檔案（含新增的 stats.js），注意不要在 GitHub 再多一層資料夾。確認覆蓋舊檔後提交至原部署分支 main。若已配置 Pages，網站網址通常保持不變。
