// =============================================================
// commands/handlePostback.js：使用者「點按鈕」時要回什麼
// -------------------------------------------------------------
// 按鈕被點時，機器人收到的是按鈕裡藏的 data，例如：
//   i=banana&a=storage    → 看香蕉（i）的保存方法（a）
//   i=banana&a=price      → 看香蕉的今日菜價
//   c=banana&k=2.1        → 香蕉問答，目前的答案是 2、1
//   m=menu&v=list         → 圖文選單的「食材清單」
//   m=menu&v=selection&p=1 → 「怎麼挑」食材清單的第 2 頁
//   m=cat&v=水果&p=1      → 水果分類的第 2 頁
// 這種 key=value&key=value 的格式叫 query string，
// 用 JavaScript 內建的 URLSearchParams 就能拆開。
// =============================================================

import { byId } from '../utils/knowledge.js'
import { decodeAnswers } from '../utils/selfCheck.js'
import { textCard } from '../templates/cards.js'
import { aspectMessages, startCheck, menuAction, categoryItems, priceMessages } from './common.js'

// async：查菜價要等網路，所以整個函式變成 async，回傳的是 Promise
const handlePostback = async (data) => {
  const params = new URLSearchParams(data)
  // params.get('i') 取出 i= 後面的值，沒有的話是 null

  // 食材的某個項目
  if (params.get('i')) {
    const item = byId[params.get('i')]
    if (item && params.get('a') === 'price') return await priceMessages(item)   // 今日菜價要連網路
    if (item) return aspectMessages(item, params.get('a') || 'menu')
  }

  // 熟了沒問答：帶著目前的答案，問下一題（或給結果）
  if (params.get('c')) {
    const item = byId[params.get('c')]
    if (item) return startCheck(item, decodeAnswers(params.get('k')))
  }

  // 圖文選單、分類清單
  if (params.get('m') === 'menu') return menuAction(params.get('v'), Number(params.get('p')) || 0)
  if (params.get('m') === 'cat') return categoryItems(params.get('v'), Number(params.get('p')) || 0)

  return [textCard('這個選項已經失效了，請重新輸入食材名稱 🙏')]
}

export default handlePostback
