# 琥比遊戲間 HOOBE

免費分享用的遊戲入口頁。一個網址、兩台機台。

線上網址：https://casalinpda-tech.github.io/hoobe/

## 目錄結構

```
index.html            入口首頁（遊戲卡片）
roulette/             完整版輪盤
slot/                 琥比水果盤・單機版
slot-online/          琥比水果盤・連線版
poker/                琥比撲克・幸運翻牌
7pk/                  HOOBE 7PK・電子撲克
xiangqi/              象棋棋力鑑定（單機；voices/ 是將軍配音，不能刪）
vr/                   3D 虛擬實境房間
assets/               首頁圖示、展示圖（含 xiangqi-cover.webp）
```

## 之後怎麼更新

- **水果盤做好**：把做好的單一 HTML 覆蓋掉 `slot/index.html`，並把 `index.html` 裡那張卡的
  `<div class="tag soon">施工中</div>` 改成 `<div class="tag live">可以玩了</div>`、
  說明文字與按鈕文字一起改，其餘不用動。
- **輪盤改版**：用新版覆蓋 `roulette/index.html`（記得更新的版本要保留 `<title>` 那一段 head 設定）。
  原稿在 `D:\AI\roulette-lcd\table.html`。
- 推送後 GitHub Pages 約 1 分鐘生效，可用 `Ctrl+F5` 強制更新快取。

## 技術備註

- 純靜態，無任何外部 CDN 依賴，離線也能開。
- `.nojekyll`：避免 Pages 的 Jekyll 處理動到檔案（含底線開頭的檔名）。
- 圖示與展示圖都是用 HTML/CSS/SVG 畫的，沒有用 AI 生圖當介面。

© 琥比 HOOBE
