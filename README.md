# 鮮知道：食材小幫手 LINE 機器人（Node.js 版）

> 機器人的名字是「鮮知道」（買菜前，先問鮮知道）。在 LINE 官方帳號後台把帳號名稱改成「鮮知道」，使用者看到的名字就會一致。

在 LINE 上問「香蕉怎麼保存」「酪梨熟了沒」「高麗菜怎麼挑」，機器人會用有圖示、有色塊的卡片回答。收錄 86 種蔬菜、水果、蛋、肉類和魚。

這個版本照著課程講義〈LINE 機器人〉的做法寫：用 `linebot` 套件建立機器人（再用 `express` 架伺服器，原因見第三節第 4 步）、用 `dotenv` 讀取 `.env` 裡的密碼、用 `import` / `export` 把程式拆成好幾個檔案。每個檔案都有給初學者看的註解。

---

## 一、資料夾裡有什麼

```
food-bot-node/
├── index.js                ← 程式入口：建立機器人、決定收到訊息時要做什麼
├── package.json            ← 專案設定：用了哪些套件、npm run 指令
├── .env.example            ← 密碼範本（複製成 .env 再填）
├── .gitignore              ← 不要上傳到 GitHub 的檔案（.env、node_modules）
│
├── commands/               ← 「要回什麼」的邏輯
│   ├── handleText.js       ← 使用者打字時
│   ├── handlePostback.js   ← 使用者點按鈕時
│   └── common.js           ← 兩邊都會用到的功能（問答、選單、猜你想查）
│
├── templates/
│   └── cards.js            ← 組出 LINE 卡片（Flex Message）的格式
│
├── utils/                  ← 小工具
│   ├── knowledge.js        ← 讀取食材資料、找食材、判斷使用者在問什麼
│   ├── selfCheck.js        ← 熟了沒／新不新鮮的問答與判斷
│   ├── market.js           ← 今日菜價：抓農業部批發行情、算平均價和漲跌
│   ├── icons.js            ← 每個要點前面的彩色圖示
│   ├── themes.js           ← 各分類的卡片配色
│   └── text.js             ← 處理文字（統一寫法、月份顯示）
│
├── data/                   ← 食材資料（JSON 檔）
│   ├── ingredients.json    ← 86 種食材的挑選、熟度、保存、搭配、禁忌……
│   ├── self_check.json     ← 熟了沒／新不新鮮的問答題目
│   ├── washing.json        ← 怎麼洗
│   └── nutrition.json      ← 食藥署營養成分
│
├── photos/                 ← 「怎麼挑」的對照照片
├── richmenu.png            ← 圖文選單的圖片（scripts/draw_richmenu.py 畫的）
├── scripts/
│   ├── try.js              ← 不用連 LINE，在電腦上試機器人會回什麼
│   └── market.js           ← 查批發市場上的作物名稱（npm run market）
└── test/
    └── bot.test.js         ← 自動測試（npm test）
```

### 程式怎麼串起來

```
使用者在 LINE 打「香蕉怎麼保存」
        ↓  LINE 把訊息送到你的伺服器
index.js   express 收到、確認有 LINE 簽章 → bot.on('message') 處理
        ↓
commands/handleText.js   判斷：找到「香蕉」、在問「保存」
        ↓
templates/cards.js   用 utils/knowledge.js 的資料組成卡片
        ↓
index.js   event.reply(卡片) 回傳給使用者
```

---

## 二、課堂學到的 import / export，在這個專案怎麼用

| 課堂範例 | 寫法 | 專案裡的例子 |
|---|---|---|
| `a.js` 預設匯出 | `export default { ... }` | `utils/icons.js` 匯出 `{ bulletIcon, iconBg }`；`commands/handleText.js` 匯出一個函式 |
| `b.js` 具名匯出 | `export const xxx = ...` | `utils/knowledge.js`、`utils/text.js`、`templates/cards.js` |
| `import apple from './a.js'` | 引用預設匯出，名字自己取 | `import icons from '../utils/icons.js'` |
| `import * as banana from './b.js'` | 一次引用全部具名匯出 | `import * as cards from '../templates/cards.js'`（在 `commands/common.js`） |
| `import { b1, b2 } from './b.js'` | 只引用需要的 | `import { normalize, formatMonths } from './text.js'` |
| `import linebot from 'linebot'` | 沒有 `./` 開頭 → 引用套件 | `index.js` |

課堂提醒過「盡量不要修改匯入的變數」：這個專案從 `knowledge.js` 匯入的食材資料（`items`）只拿來讀，從來不修改。

---

## 三、第一次執行

### 1. 申請 LINE 機器人

1. 到 [LINE Developers](https://developers.line.biz/) 登入，建立一個 Provider，再建立 **Messaging API** channel。
2. 在 **Basic settings** 找到 `Channel ID`、`Channel secret`。
3. 在 **Messaging API** 分頁最下面按 **Issue**，產生 `Channel access token`。
4. 在 LINE Official Account Manager 把「自動回應訊息」關掉，不然官方的罐頭訊息會跟機器人一起回。

### 2. 設定密碼

把 `.env.example` 複製一份改名成 `.env`，填入剛剛的三個值：

```
CHANNEL_ID=你的 Channel ID
CHANNEL_SECRET=你的 Channel secret
CHANNEL_ACCESS_TOKEN=你的 Channel access token
```

> ⚠️ `.env` 是機器人的密碼，不可以上傳到 GitHub，也不要寫進程式碼裡。`.gitignore` 已經幫你排除了。

### 3. 安裝套件、在電腦上試試看

```bash
npm install                          # 安裝 package.json 裡列的套件
npm run try -- 芒果                   # 不用連 LINE，直接看機器人會回什麼
npm run try -- 香蕉怎麼保存
npm run try -- postback "c=banana&k=2.1.0"   # 模擬點了按鈕
npm run try -- 芒果 --json            # 印出卡片的完整 JSON
```

改完程式後，執行自動測試，確認沒有改壞其他功能：

```bash
npm test         # 會檢查 86 種食材的每個選項、問答、翻頁……全部通過會顯示 pass
```

`--json` 印出來的內容，可以貼到 [Flex Message Simulator](https://developers.line.biz/flex-simulator/)（右上角 View as JSON）看卡片長什麼樣子。

### 4. 啟動機器人

```bash
npm run dev      # 開發時用：存檔後 nodemon 會自動重新啟動
npm start        # 正式執行
```

看到「食材小幫手啟動了！」就代表在等 LINE 送訊息過來了。用瀏覽器打開 `http://localhost:3000` 會看到「食材小幫手運作中」。

> **為什麼不是講義的 `bot.listen()`？** 講義用 `bot.listen('/', port)` 最簡單，但 linebot 套件收到「沒有 LINE 簽章」的請求（例如網路上的掃描程式打你的網址）時會出錯，整個程式跟著停掉。所以 `index.js` 改用 `express` 架伺服器，先擋掉沒有簽章的請求，再交給 linebot 提供的 `bot.parser()` 處理。其他寫法（`bot.on`、`event.reply`）都跟講義一樣。

---

## 四、部署到 Render

LINE 要能連到你的程式，所以程式要放在網路上。照講義的做法用 [Render](https://render.com/)：

1. 把專案上傳到 GitHub（`.env` 不會被上傳）。
2. 在 Render 建立 **Web Service**，選你的 GitHub 專案。
   - Build Command：`npm install`
   - Start Command：`npm start`
3. 在 **Environment** 加入 `CHANNEL_ID`、`CHANNEL_SECRET`、`CHANNEL_ACCESS_TOKEN`（和 `PHOTO_BASE_URL`，見下一節）。**不要**自己設定 `PORT`，Render 會自動給。
4. 部署完成後，複製 Render 給你的網址（例如 `https://food-helper.onrender.com`），貼到 LINE Developers → Messaging API → **Webhook URL**，按 Verify，再打開 **Use webhook**。

---

## 今日菜價

使用者打「高麗菜多少錢」，或在食材卡片點「今日菜價」，機器人會回最近一個交易日的全台批發平均價、跟幾天前比漲跌多少，以及交易量最大的品種。

- 資料來自農業部農業資料開放平臺的「農產品交易行情」，免費、不用金鑰。
- `utils/market.js` 會在伺服器啟動時抓一次，之後每 3 小時更新，使用者查詢時直接從記憶體找。
- 蛋、肉、魚、紫菜、紅棗不在這份資料裡，所以不顯示菜價按鈕。
- 知識庫的名字和市場上的名字不一樣時（例如高麗菜在市場上叫「甘藍」），寫在 `utils/market.js` 的 `MARKET_NAMES`。

上線前，在自己的電腦上（要有網路）檢查每種食材都找得到行情：

```bash
npm run market -- --check     # 每種食材 ✅ 找得到、❌ 找不到
npm run market -- 花椰菜       # 列出市場上名稱有「花椰菜」的作物
```

看到 ❌ 的，用第二個指令查市場上的名字，再補進 `MARKET_NAMES`。

---

## 五、照片

「怎麼挑」會先傳對照照片，照片放在 `photos/` 資料夾。LINE 只能顯示放在網路上（https）的照片，所以要告訴機器人照片的網址開頭：

- 專案上傳到 GitHub 後，照片的網址會是
  `https://raw.githubusercontent.com/你的帳號/你的專案/main/photos/檔名.jpg`
- 在 `.env`（或 Render 的 Environment）設定：
  ```
  PHOTO_BASE_URL=https://raw.githubusercontent.com/你的帳號/你的專案/main/photos
  ```
- 沒設定的話，機器人就不傳照片，其他功能照常。

照片取自農業部《國產農漁畜產品教材》和農業部網站，依農業部食農教育資訊整合平臺的著作權聲明，供非營利教育使用，每張照片都註明了出處（`data/ingredients.json` 裡的 `credit`）。如果要商業使用，請先向農業部取得授權。

---

## 六、圖文選單（畫面下方的大按鈕）

在 LINE Official Account Manager → 圖文選單，上傳 `richmenu.png`，選「大型、6 格」版型，每一格的動作設成「文字」，依序填：

| 位置 | 送出的文字 |
|---|---|
| 左上 | 食材清單 |
| 中上 | 當季 |
| 右上 | 熟了沒 |
| 左下 | 怎麼挑 |
| 中下 | 搭配好夥伴 |
| 右下 | 今日菜價 |

機器人收到這些文字時，會照 `commands/common.js` 裡的 `MENU_TEXTS` 做對應的事。

---

## 七、想改東西時看哪裡

| 想做的事 | 改哪裡 |
|---|---|
| 新增或修改食材內容 | `data/ingredients.json`（照現有的格式加一筆） |
| 新增熟了沒的題目 | `data/self_check.json` 的 `fruits` |
| 改圖示規則（例如「按壓」用 👆） | `utils/icons.js` 的 `ICON_RULES` |
| 改卡片顏色 | `utils/themes.js` |
| 改卡片排版 | `templates/cards.js` |
| 改使用說明、圖文選單的文字 | `commands/common.js` 的 `HELP_TEXT`、`MENU_TEXTS` |
| 改「打字時」的判斷順序 | `commands/handleText.js` |

新增食材時記得：`id` 要用英文且不能重複，名字和別名也不能跟別的食材重複；要有「怎麼洗」就把 `id` 加進 `data/washing.json` 的某一組。

---

## 八、常見問題

- **啟動時出現 `Cannot find package 'linebot'`**：還沒執行 `npm install`。
- **LINE 沒有回應**：檢查 Webhook URL 有沒有填對、有沒有打開 Use webhook；Render 免費方案閒置一陣子會休眠，第一則訊息可能要等幾十秒，沒回的話再傳一次。
- **Render 部署失敗，出現 `Cannot use import statement`**：Node.js 版本太舊。`package.json` 的 `engines` 已經指定要 18 版以上，Render 通常會照這個設定；如果沒有，在 Environment 加 `NODE_VERSION`＝`22`。
- **終端機印出「回覆失敗：…」**：通常是卡片格式不符合 LINE 的規定，後面會印出原因。可以用 `npm run try -- 文字 --json` 把卡片貼到 Flex Message Simulator 檢查。
- **照片沒出現**：確認 `PHOTO_BASE_URL` 有設定，而且把網址加上檔名後用瀏覽器打得開。機器人啟動時會檢查每張照片，打不開的照片不會傳（只傳文字說明），Render 的 Logs 會印出「有 N 張照片打不開」和檔名。

---

## 資料來源

- 挑選、熟度、保存、注意事項：農業部《國產農漁畜產品教材》（各改良場、試驗所編撰），內容經改寫。
- 營養成分：衛生福利部食品藥物管理署「食品營養成分資料庫」（政府資料開放授權條款第 1 版）。
- 怎麼洗：農業部農業藥物試驗所〈安心享用蔬果的正確知識〉〈蔬果幼苗的成長〉。

## 授權

- **程式碼**：採用 ISC 授權（見 `package.json`）。ISC 只適用程式碼，不含照片。
- **照片**（`photos/` 裡的對照照片）：來自農業部，只限非營利教育使用，出處註明在 `data/ingredients.json` 的 `credit`。如果要商業使用，請先向農業部取得授權。

---

本機器人提供一般飲食參考，有疾病或正在用藥，請諮詢醫師、藥師或營養師。
