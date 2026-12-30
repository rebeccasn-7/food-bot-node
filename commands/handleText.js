// =============================================================
// commands/handleText.js：使用者「打字」時要回什麼
// -------------------------------------------------------------
// 判斷順序（由上往下，符合就回覆，不再往下）：
//   1. 圖文選單的文字（例如「食材清單」）
//   2. 剛好是食材名稱（例如「芒果」）→ 食材小卡片
//   3. 只打一個字（例如「瓜」）→ 列出有這個字的食材
//   4. 句子裡找到食材（例如「香蕉怎麼保存」「高麗菜多少錢」）→ 回答那個項目
//   5. 都找不到 → 猜你想查哪一個，猜不到就道歉
// 這個檔案用預設匯出，一個檔案只放一個主要的函式。
// =============================================================

import { getExact, findInText, cleanQuery, suggest, detectAspects } from '../utils/knowledge.js'
import { formatMonths } from '../utils/text.js'
import { listCard, introCard } from '../templates/cards.js'
import { MENU_TEXTS, menuAction, aspectMessages, startCheck, suggestionMessage, priceMessages } from './common.js'

// async：問菜價時要等網路抓資料，所以整個函式是 async（回傳 Promise）
const handleText = async (text) => {
  const t = text.trim()

  // 1. 圖文選單
  if (MENU_TEXTS[t]) return menuAction(MENU_TEXTS[t])

  const q = cleanQuery(t)     // 拿掉「怎麼挑」「嗎」這類字後剩下的部分

  // 2. 剛好是食材名稱
  const exact = getExact(t)
  if (exact && q.length > 1) return [introCard(exact, formatMonths(exact.season.months))]

  // 3. 只打一個字：例如「蔥」可能是洋蔥或青蔥，讓使用者選
  if (q.length === 1) {
    const found = suggest(t)
    if (found.length === 1) {             // 只有一種可能，就直接回答
      const item = found[0]
      const aspects = detectAspects(t, item)
      if (aspects.includes('price')) return await priceMessages(item)
      if (aspects.length === 1) return aspectMessages(item, aspects[0])
      return [introCard(item, formatMonths(item.season.months))]
    }
    return suggestionMessage(t)
  }

  // 4. 句子裡有食材名稱
  const item = findInText(t)
  if (!item) return suggestionMessage(t)      // 5. 找不到 → 猜猜看

  const aspects = detectAspects(t, item)
  if (aspects.includes('price')) return await priceMessages(item)                  // 「高麗菜多少錢」→ 今日菜價
  if (aspects.length === 1 && aspects[0] === 'ripeness') return startCheck(item)   // 「酪梨熟了沒」→ 開始問答
  if (aspects.length === 1) return aspectMessages(item, aspects[0])               // 只問一個項目
  return [listCard(item, aspects)]                                                 // 問了好幾個，或沒說問什麼
}

export default handleText
