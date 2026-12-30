// =============================================================
// index.js：程式的入口，執行 npm run dev 或 npm start 時從這裡開始
// -------------------------------------------------------------
// 這個檔案只做三件事：
//   1. 讀取 .env 裡的設定（機器人的密碼）
//   2. 建立 LINE 機器人
//   3. 決定收到訊息、按鈕、加好友時要做什麼
// 真正「要回什麼」的邏輯放在 commands 資料夾，讓這個檔案保持簡短好讀。
// =============================================================

// import 'dotenv/config'：讀取 .env 檔，把裡面的設定放進 process.env
// 之後就能用 process.env.CHANNEL_ID 拿到值，密碼就不用寫死在程式碼裡
import 'dotenv/config'
// linebot 是用 npm install linebot 安裝的套件（沒有 ./ 開頭 = 引用套件）
import linebot from 'linebot'
// express 是最常用的網頁伺服器套件，用來接收 LINE 送來的訊息
import express from 'express'

// 自己寫的檔案（./ 開頭 = 引用同專案裡的檔案）
// 這兩個檔案都是 export default，所以名字可以自己取
import handleText from './commands/handleText.js'
import handlePostback from './commands/handlePostback.js'
import { HELP_TEXT } from './commands/common.js'
import { textCard, helpCard } from './templates/cards.js'
import { startMarketRefresh } from './utils/market.js'
import { checkPhotos } from './utils/photoCheck.js'

// ---------- 1. 建立機器人 ----------
const bot = linebot({
  channelId: process.env.CHANNEL_ID,
  channelSecret: process.env.CHANNEL_SECRET,
  channelAccessToken: process.env.CHANNEL_ACCESS_TOKEN
})

// 傳送回覆的小幫手：LINE 規定一次最多回 5 則訊息
// async / await：等 LINE 伺服器回應後再繼續，回應前程式不會卡住其他人
const reply = async (event, messages) => {
  try {
    const result = await event.reply(messages.slice(0, 5))
    // 回覆失敗時，result 裡會有 message 說明原因（例如訊息格式錯誤），印出來方便除錯
    if (result && result.message) {
      console.log('回覆失敗：', result.message, JSON.stringify(result.details || ''))
    }
  } catch (error) {
    // 連不上 LINE 伺服器等網路問題會跑到這裡；印出來就好，不要讓整個程式當掉
    console.log('傳送回覆時連線失敗：', error.message)
  }
}

// ---------- 2. 收到訊息 ----------
// bot.on('message', ...)：使用者傳訊息給機器人時，會執行後面的函式
// event 裡有這則訊息的所有資訊，例如 event.message.type、event.message.text
bot.on('message', async (event) => {
  try {
    if (event.message.type === 'text') {
      // 文字訊息 → 交給 handleText 決定要回什麼
      // handleText 是 async 函式，要用 await 等它算完，拿到訊息陣列
      await reply(event, await handleText(event.message.text))
    } else {
      // 貼圖、照片等其他訊息
      await reply(event, [textCard('目前只看得懂文字喔！\n請輸入食材名稱，例如「芒果」「香蕉怎麼保存」')])
    }
  } catch (error) {
    // try...catch：程式出錯時不會整個當掉，而是跑到這裡
    console.log('處理訊息時出錯：', error)
    await reply(event, [textCard('抱歉，我剛剛出了點問題 🙏\n請再試一次')])
  }
})

// ---------- 3. 使用者點了按鈕（postback） ----------
// event.postback.data 就是按鈕裡藏的資料，例如 'i=banana&a=storage'
bot.on('postback', async (event) => {
  try {
    await reply(event, await handlePostback(event.postback.data))
  } catch (error) {
    console.log('處理按鈕時出錯：', error)
    await reply(event, [textCard('抱歉，我剛剛出了點問題 🙏\n請再試一次')])
  }
})

// ---------- 4. 使用者剛加好友 ----------
bot.on('follow', async (event) => {
  // 歡迎訊息卡片；HELP_TEXT 是純文字版，給通知列顯示
  await reply(event, [helpCard(HELP_TEXT)])
})

// ---------- 5. 開始接收訊息 ----------
// 講義用 bot.listen() 最簡單，但 linebot 套件有個問題：
// 收到「沒有 LINE 簽章」的請求（例如有人用瀏覽器或掃描程式打你的網址）時會出錯，整個程式跟著停掉。
// 所以這裡改用 express 架伺服器，先檢查有沒有簽章，有才交給 linebot 處理。
const app = express()

// 先擋掉沒有簽章的請求：真的從 LINE 來的訊息一定會帶 X-Line-Signature
const requireSignature = (req, res, next) => {
  if (!req.get('X-Line-Signature')) return res.status(400).send('Bad request')
  next()   // next()：檢查通過，交給下一個處理函式
}

// LINE 會把訊息用 POST 送到「/」；bot.parser() 是 linebot 提供給 express 用的處理函式，
// 會檢查簽章是不是真的、再觸發上面寫的 bot.on('message') 等事件
app.post('/', requireSignature, bot.parser())

// 用瀏覽器打開網址時顯示這行，方便確認伺服器有在跑（Render 也會用它檢查服務是否正常）
app.get('/', (req, res) => res.send('食材小幫手運作中 🥬'))

// 雲端服務（例如 Render）會自己指定 port，放在 process.env.PORT，所以要優先用它
app.listen(process.env.PORT || 3000, () => {
  console.log('食材小幫手啟動了！')
  // 先把今日菜價抓下來放在記憶體，之後每 3 小時更新一次，使用者查的時候就不用等
  startMarketRefresh()
  // 檢查每張照片的網址打不打得開，打不開的就不傳（避免出現空白圖片框）
  checkPhotos()
})
