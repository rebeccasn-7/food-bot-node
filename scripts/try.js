// =============================================================
// scripts/try.js：不用連 LINE，在電腦上直接試機器人會回什麼
// -------------------------------------------------------------
// 用法：
//   npm run try -- 芒果
//   npm run try -- 香蕉怎麼保存
//   npm run try -- postback "i=banana&a=storage"
// 會印出機器人要回的訊息（純文字版），方便確認邏輯對不對。
// 想看卡片的完整 JSON，最後加上 --json，可以貼到 Flex Message Simulator 看長相：
//   npm run try -- 芒果 --json
// =============================================================

import handleText from '../commands/handleText.js'
import handlePostback from '../commands/handlePostback.js'

// process.argv 是執行時打的參數：[node 路徑, 這個檔案路徑, 第1個參數, 第2個參數, ...]
const args = process.argv.slice(2)
const showJson = args.includes('--json')
const words = args.filter(a => a !== '--json')

if (!words.length) {
  console.log('請在後面加上要測試的文字，例如：npm run try -- 芒果')
  process.exit()
}

// 第一個字是 postback 的話，就模擬點按鈕；否則模擬打字
// 兩個函式都是 async，用 await 等結果（ESM 檔案最外層可以直接用 await）
const messages = words[0] === 'postback' ? await handlePostback(words[1]) : await handleText(words.join(' '))

messages.forEach((m, n) => {
  console.log(`\n===== 第 ${n + 1} 則（${m.type}）=====`)
  // flex 訊息的 altText 就是純文字版內容
  console.log(m.text || m.altText)
  // 有 Quick Reply 按鈕的話，列出按鈕文字和按下去會送出的資料
  if (m.quickReply) {
    console.log('\n[輸入框上方的按鈕]')
    for (const { action } of m.quickReply.items) console.log(`  ${action.label}  →  ${action.data}`)
  }
  // 卡片下方的格子按鈕
  const footer = m.contents && m.contents.footer
  if (footer) {
    const cells = footer.contents.flatMap(row => row.contents).filter(c => c.action)
    console.log('\n[卡片下方的按鈕]')
    for (const c of cells) console.log(`  ${c.action.label}  →  ${c.action.data}`)
  }
  if (showJson) console.log('\n' + JSON.stringify(m.contents || m, null, 2))
})
