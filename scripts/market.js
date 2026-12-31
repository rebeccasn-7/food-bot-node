// =============================================================
// scripts/market.js：查批發市場上的作物名稱，確認菜價對照表有沒有寫對
// -------------------------------------------------------------
// 用法：
//   npm run market -- 花椰菜       → 列出名稱裡有「花椰菜」的作物、最新平均價
//   npm run market -- --check      → 檢查每種食材都找得到行情（找不到的列出來）
// 找不到的食材，到 utils/market.js 的 MARKET_NAMES 補上市場上的名字。
// 這個指令要連網路，所以要在你自己的電腦上執行。
// =============================================================

import { loadRows, priceOf, hasMarket, marketNamesOf, shortDate } from '../utils/market.js'
import { items } from '../utils/knowledge.js'

const keyword = process.argv[2]
if (!keyword) {
  console.log('請在後面加上關鍵字，例如：npm run market -- 花椰菜')
  process.exit()
}

const rows = await loadRows(60000)   // 第一次抓資料可能比較久，最多等 60 秒
if (!rows.length) {
  console.log('抓不到行情資料，請確認網路，或晚點再試')
  process.exit(1)
}
console.log(`共 ${rows.length} 筆行情，最新日期 ${shortDate(rows[0]['交易日期'])}\n`)

if (keyword === '--check') {
  // 每種能查菜價的食材都試一次
  for (const item of items.filter(hasMarket)) {
    const info = priceOf(item, rows)
    const names = marketNamesOf(item).join('、')
    console.log(info ? `✅ ${item.name}（${names}）${info.avg.toFixed(1)} 元/公斤` : `❌ ${item.name}（用「${names}」找不到）`)
  }
} else {
  // 列出名稱裡有關鍵字的作物，每種一行
  const names = [...new Set(rows.map(r => String(r['作物名稱'])).filter(n => n.includes(keyword)))]
  if (!names.length) console.log(`找不到名稱裡有「${keyword}」的作物，換個寫法試試看（例如高麗菜在市場上叫「甘藍」）`)
  for (const name of names) console.log(name)
}
process.exit()   // 背景的計時器不用等，直接結束
