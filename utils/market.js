// =============================================================
// utils/market.js：今日菜價（農產品批發市場交易行情）
// -------------------------------------------------------------
// 資料來源：農業部農業資料開放平臺「農產品交易行情」，免費、不用申請金鑰
//   https://data.moa.gov.tw/open_detail.aspx?id=037
// 直接打開下面的網址，會拿到最近幾個交易日、全台各批發市場的行情（JSON 陣列）：
//   https://data.moa.gov.tw/Service/OpenData/FromM/FarmTransData.aspx
// 每一筆長這樣（欄位名稱是中文）：
//   { "交易日期": "115.12.29", "作物代號": "LA1", "作物名稱": "甘藍-初秋",
//     "市場名稱": "台北一", "平均價": 25.3, "交易量": 12345, ... }
//   交易日期是民國年；價格單位是「元/公斤」；交易量單位是「公斤」
//
// 做法：一次把整份資料抓下來放在記憶體裡（快取），每 3 小時更新一次，
// 使用者查詢時直接從記憶體找，不用每次都等政府的伺服器。
// =============================================================

import { taipeiNow, rocDate } from './text.js'

// 兩個網址是同一份資料：農業部改名前的舊網域（coa）也還能用，第一個連不上就試第二個
const API_URLS = [
  'https://data.moa.gov.tw/Service/OpenData/FromM/FarmTransData.aspx',
  'https://data.coa.gov.tw/Service/OpenData/FromM/FarmTransData.aspx'
]
const REFRESH_HOURS = 3

// 知識庫的名字跟批發市場的名字不一樣時，寫在這裡。沒寫的就直接用食材名稱。
// 批發市場的名字是「作物-品種」，例如「甘藍-初秋」。寫法有三種：
//   '甘藍'         → 「甘藍」和所有「甘藍-xxx」都算
//   '玉米-甜'      → 有「-」的話，連品種一起比對：「玉米-甜硬殼」「玉米-甜軟殼」算，「玉米-玉米筍」不算
//   '=釋迦'        → 開頭是「=」代表名字要完全一樣
// 名稱依照「台北農產運銷公司果菜品名代碼表」整理；
// 想確認市場上叫什麼名字，執行：npm run market -- 花椰菜
const MARKET_NAMES = {
  // 蔬菜
  cabbage: ['甘藍'],
  'sweet-potato-leaves': ['甘藷葉', '甘薯葉', '地瓜葉'],   // 「藷」「薯」兩種寫法都放
  'water-spinach': ['蕹菜'],
  'bok-choy': ['青江白菜'],
  broccoli: ['青花苔'],                      // 青花菜在市場上叫「青花苔」
  cauliflower: ['花椰菜'],                   // 「花椰菜-青梗」「花椰菜-白梗」都是白花椰菜（梗的顏色不同）
  carrot: ['胡蘿蔔'],
  tomato: ['番茄', '小番茄'],
  pumpkin: ['南瓜-木瓜形', '南瓜-圓形', '南瓜-東昇', '南瓜-栗子'],
  zucchini: ['南瓜-黃如意', '南瓜-青如意'],  // 櫛瓜在市場上歸在南瓜底下
  'bamboo-shoot': ['竹筍-綠竹筍'],
  'sweet-potato': ['甘藷', '甘薯', '地瓜'],
  'sweet-corn': ['玉米-甜', '玉米-超甜'],
  taro: ['芋-麵芋', '芋-檳榔心芋', '芋-里芋'],
  lettuce: ['萵苣菜'],
  'chayote-shoots': ['隼人瓜-瓜苗'],         // 龍鬚菜是佛手瓜（隼人瓜）的嫩芽
  cucumber: ['花胡瓜'],                      // 小黃瓜叫「花胡瓜」；「胡瓜」是大黃瓜、刺瓜
  'napa-cabbage': ['包心白菜', '包心白'],
  'chinese-kale': ['芥藍菜'],
  daikon: ['蘿蔔'],
  yam: ['薯蕷-紅薯蕷', '薯蕷-白薯蕷'],
  'mustard-greens': ['芥菜'],
  okra: ['黃秋葵'],
  daylily: ['金針花'],
  'yardlong-bean': ['菜豆'],                 // 長豆（豇豆）叫「菜豆」
  'green-bean': ['敏豆'],                    // 四季豆叫「敏豆」
  shiitake: ['濕香菇'],
  enoki: ['金絲菇'],
  'wood-ear': ['濕木耳'],
  // 辛香料
  garlic: ['大蒜-蒜頭', '大蒜-蒜瓣', '大蒜-蒜仁'],
  // 水果
  guava: ['番石榴'],
  orange: ['甜橙'],
  persimmon: ['柿子-紅柿', '柿子-水柿', '柿子-甜柿', '柿子-筆柿', '柿子-秋柿'],   // 不含柿餅
  lemon: ['雜柑-檸檬', '雜柑-無子檸檬', '雜柑-黃金檸檬'],
  'indian-jujube': ['棗子'],
  'sugar-apple': ['=釋迦', '釋迦-其他'],     // 不含鳳梨釋迦
  atemoya: ['釋迦-鳳梨釋迦'],
  kumquat: ['雜柑-金棗'],
  'oriental-melon': ['甜瓜-美濃'],
  pomelo: ['柚子-文旦', '文旦'],
  plum: ['李'],                              // 李子在市場上叫「李」，例如「李-紅肉李」
  pear: ['梨']                               // 水梨叫「梨」，例如「梨-新興梨」
}
// 批發市場沒有、或不適合查批發價的食材
const NO_MARKET = ['nori', 'red-jujube']
const MARKET_CATEGORIES = ['蔬菜', '辛香料', '水果']   // 蛋、肉、魚不在這份資料裡

// 這個食材能不能查菜價
export const hasMarket = (item) => MARKET_CATEGORIES.includes(item.category) && !NO_MARKET.includes(item.id)

// 市場上的作物名稱，算不算這個食材
// 例如「甘藍-初秋」算高麗菜；「金針菇」不算金針（因為不是「金針-」開頭）
const nameMatches = (marketName, prefixes) => prefixes.some(p => {
  if (p.startsWith('=')) return marketName === p.slice(1)      // =開頭：要完全一樣
  return marketName === p || marketName.startsWith(`${p}-`) || (p.includes('-') && marketName.startsWith(p))
})
export const marketNamesOf = (item) => MARKET_NAMES[item.id] || [item.name]

// ---------- 抓資料、存在記憶體 ----------

let cache = { rows: [], fetchedAt: 0 }   // let：之後會換成新的值，所以不用 const
let loading = null                        // 正在抓的話，大家一起等同一次，不要重複抓

// 從一個網址抓資料。timeoutMs：最多等幾毫秒（1000 毫秒 = 1 秒）
const downloadFrom = async (url, timeoutMs) => {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 food-helper-linebot' },
    signal: AbortSignal.timeout(timeoutMs)     // 等太久就放棄
  })
  if (!res.ok) throw new Error(`回應 ${res.status}`)
  // 有些政府網站的檔案開頭會多一個看不見的 BOM 字元，先拿掉再解析 JSON
  const text = (await res.text()).replace(/^\uFEFF/, '')
  const rows = JSON.parse(text)
  if (!Array.isArray(rows) || !rows.length) throw new Error('回傳的不是行情資料')
  return rows
}

// 依序試每個網址，有一個成功就好；全部失敗就把每個網址的錯誤原因一起丟出去
const download = async (timeoutMs) => {
  const reasons = []
  for (const url of API_URLS) {
    try {
      return await downloadFrom(url, timeoutMs)
    } catch (error) {
      // error.cause?.code 是比較詳細的原因，例如 ENOTFOUND（找不到網站）、ECONNRESET（連線被切斷）
      reasons.push(`${new URL(url).host}：${error.cause?.code || error.name}｜${error.message}`)
    }
  }
  throw new Error(reasons.join('；'))
}

let retryTimer = null   // 失敗後「1 分鐘後再試」的計時器

// 在背景開始下載（已經在下載就不重複）。失敗的話 1 分鐘後自動再試一次
const startDownload = (timeoutMs) => {
  if (loading) return loading
  loading = download(timeoutMs)
    .then(rows => {
      cache = { rows, fetchedAt: Date.now() }
      console.log(`菜價更新完成：${rows.length} 筆`)
      return rows
    })
    .catch(error => {
      console.log('抓菜價失敗：', error.message)
      if (!retryTimer) {
        retryTimer = setTimeout(() => { retryTimer = null; startDownload(45000) }, 60 * 1000)
        retryTimer.unref?.()   // unref：這個計時器不會讓程式停不下來（例如跑測試、小工具時）
      }
      return cache.rows      // 抓失敗時，有舊資料就先用舊的（可能是空陣列）
    })
    .finally(() => { loading = null })   // finally：不管成功失敗都會執行
  return loading
}

// 現在是不是正在下載（給卡片顯示「下載中」用）
export const isLoading = () => loading !== null

// 取得行情資料：記憶體裡的還新鮮就直接用，太舊或沒有才去抓
// waitMs：使用者在等的時候，最多等幾毫秒；時間到了下載還沒好，就先回答，下載繼續在背景跑
export const loadRows = async (waitMs = 9000) => {
  const fresh = Date.now() - cache.fetchedAt < REFRESH_HOURS * 60 * 60 * 1000
  if (cache.rows.length && fresh) return cache.rows
  const job = startDownload(45000)    // 政府網站有時候很慢，下載本身最多等 45 秒
  // Promise.race：兩個裡面先完成的那個算數 → 下載好了就用新資料，等太久就先用目前有的
  const timeout = new Promise(resolve => setTimeout(() => resolve(cache.rows), waitMs).unref?.())
  return Promise.race([job, timeout])
}

// 行情每天上午 10:30 左右更新。這段時間內，還沒拿到「今天」的資料就每 15 分鐘試一次
const UPDATE_START = 10 * 60 + 30   // 10:30（換算成「一天的第幾分鐘」比較好比大小）
const UPDATE_END = 12 * 60 + 30     // 12:30
const CHECK_MINUTES = 15

// 資料裡最新的交易日期，例如 '115.12.30'
export const latestDate = (rows) => rows.reduce((max, r) => (dateKey(r['交易日期']) > dateKey(max) ? String(r['交易日期']) : max), '0.0.0')

// 現在要不要重新抓？
export const shouldRefresh = (now = new Date()) => {
  const age = now.getTime() - cache.fetchedAt          // 距離上次抓過了幾毫秒
  if (age >= REFRESH_HOURS * 60 * 60 * 1000) return true // 超過 3 小時一定要抓
  const t = taipeiNow(now)
  const minutes = t.hour * 60 + t.minute
  const inWindow = minutes >= UPDATE_START && minutes <= UPDATE_END
  const hasToday = latestDate(cache.rows) === rocDate(t)
  return inWindow && !hasToday && age >= CHECK_MINUTES * 60 * 1000
}

// 啟動時先抓一次，之後每 15 分鐘檢查「要不要重新抓」（index.js 會呼叫）
export const startMarketRefresh = () => {
  startDownload(45000)
  setInterval(() => {
    if (shouldRefresh()) startDownload(45000)
  }, CHECK_MINUTES * 60 * 1000)
}

// 給測試用：直接放假資料進記憶體，就不用真的連網路
export const setRowsForTest = (rows, fetchedAt = Date.now()) => { cache = { rows, fetchedAt: rows.length ? fetchedAt : 0 } }

// ---------- 算價格 ----------

// 一組資料的「加權平均價」：交易量大的市場影響比較大
// 例如 A 市場 10 元賣 900 公斤、B 市場 30 元賣 100 公斤 → (10×900 + 30×100) ÷ 1000 = 12 元
const weightedAverage = (rows) => {
  const volume = rows.reduce((sum, r) => sum + r.volume, 0)
  if (!volume) return 0
  return rows.reduce((sum, r) => sum + r.price * r.volume, 0) / volume
}

// 「今天」「昨天」「週六」：讓使用者知道價格是哪一天的
const WEEK = ['日', '一', '二', '三', '四', '五', '六']
export const dayLabel = (roc, now = new Date()) => {
  const today = taipeiNow(now)
  if (roc === rocDate(today)) return '今天'
  const yesterday = taipeiNow(new Date(now.getTime() - 24 * 60 * 60 * 1000))
  if (roc === rocDate(yesterday)) return '昨天'
  const [y, m, d] = String(roc).split('.').map(Number)
  return `週${WEEK[new Date(Date.UTC(y + 1911, m - 1, d)).getUTCDay()]}`
}

// 不是今天的價格時，說明為什麼（沒有的話回傳空字串）
export const notTodayNote = (roc, now = new Date()) => {
  const t = taipeiNow(now)
  if (roc === rocDate(t)) return ''
  if (t.hour * 60 + t.minute < UPDATE_START + 30) return '今天的行情大約上午 10:30 後更新，先顯示最近一個交易日的價格。'
  return '今天還沒有交易資料（可能是休市日），先顯示最近一個交易日的價格。'
}

// 民國日期 '115.12.29' → '12/29'
export const shortDate = (roc) => {
  const [, m, d] = String(roc).split('.')
  return `${Number(m)}/${Number(d)}`
}

// 民國日期變成可以比大小的數字，例如 '115.12.29' → 1151229
const dateKey = (roc) => {
  const [y, m, d] = String(roc).split('.').map(Number)
  return y * 10000 + m * 100 + d
}

// 整理出一種食材的行情；找不到就回傳 null
export const priceOf = (item, rows) => {
  const prefixes = marketNamesOf(item)
  let mine = rows
    .filter(r => r['作物代號'] !== 'rest' && nameMatches(String(r['作物名稱'] || ''), prefixes))
    .map(r => ({
      date: String(r['交易日期']),
      name: String(r['作物名稱']),
      price: Number(r['平均價']),        // Number()：不管原本是數字還是文字，都變成數字
      volume: Number(r['交易量'])
    }))
    .filter(r => r.price > 0 && r.volume > 0)
  if (!mine.length) return null
  // 有國產的就只算國產；只有進口的（例如奇異果）才用進口的價格
  const local = mine.filter(r => !r.name.includes('進口'))
  if (local.length) mine = local

  // 依交易日期分組，新的排前面
  const dates = [...new Set(mine.map(r => r.date))].sort((a, b) => dateKey(b) - dateKey(a))
  const latest = dates[0]
  const oldest = dates[dates.length - 1]
  const today = mine.filter(r => r.date === latest)
  const avg = weightedAverage(today)

  // 和資料裡最早的那天比，漲還是跌（只有一天的資料就不比）
  let change = null
  if (oldest !== latest) {
    const before = weightedAverage(mine.filter(r => r.date === oldest))
    if (before > 0) change = { from: oldest, percent: (avg - before) / before * 100 }
  }

  // 交易量最大的 3 個品種
  const byName = {}
  for (const r of today) (byName[r.name] ??= []).push(r)   // ??=：還沒有這個 key 才建立空陣列
  const varieties = Object.entries(byName)
    .map(([name, list]) => ({ name, avg: weightedAverage(list), volume: list.reduce((s, r) => s + r.volume, 0) }))
    .sort((a, b) => b.volume - a.volume)
    .slice(0, 3)

  // 市場上的品名（「-」前面的部分），例如青花菜 → 「青花苔」，卡片上會註明
  const marketNames = [...new Set(today.map(r => r.name.split('-')[0]))]

  return { date: latest, avg, change, varieties, marketNames, volume: today.reduce((s, r) => s + r.volume, 0) }
}

// 把行情變成一行一行的文字，給卡片用
export const priceLines = (info, item, now = new Date()) => {
  const lines = [
    `${shortDate(info.date)}（${dayLabel(info.date, now)}）全台批發平均 ${info.avg.toFixed(1)} 元/公斤（約 ${(info.avg * 0.6).toFixed(1)} 元/台斤）`
  ]
  if (info.change) {
    const p = info.change.percent
    const word = Math.abs(p) < 3 ? '差不多' : p > 0 ? `漲了 ${p.toFixed(0)}%` : `跌了 ${Math.abs(p).toFixed(0)}%`
    lines.push(`和 ${shortDate(info.change.from)} 比${word}`)
  }
  // 只有一個品種時，價格跟第一行一樣，就不用再列一次
  if (info.varieties.length > 1) {
    for (const v of info.varieties) {
      // 「甘藍-初秋」只顯示品種「初秋」；沒有品種的（例如「青花苔」）就顯示食材名稱
      const variety = v.name.includes('-') ? v.name.split('-').slice(1).join('-') : item.name
      lines.push(`${variety}：${v.avg.toFixed(1)} 元/公斤`)
    }
  }
  return lines
}
