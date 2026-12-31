// =============================================================
// commands/common.js：打字和點按鈕都會用到的共同功能
// -------------------------------------------------------------
// 每個函式都「回傳一個陣列」，陣列裡是要傳給使用者的訊息（最多 5 則）。
// =============================================================

import { items, byId, inSeason, washing, DEFAULT_ASPECTS, suggest, cleanQuery, detectAspects } from '../utils/knowledge.js'
import { formatMonths, currentMonth } from '../utils/text.js'
import { questionsOf, evaluate, ripenessLabel } from '../utils/selfCheck.js'
// 一次引用 cards.js 的所有具名匯出，取名叫 cards（課堂 index.js 第 9 行的寫法）
// 之後用 cards.listCard()、cards.textCard() 這樣呼叫
import * as cards from '../templates/cards.js'
import icons from '../utils/icons.js'
import { hasMarket, loadRows, priceOf, isLoading } from '../utils/market.js'

// ---------- 使用說明 ----------
export const HELP_TEXT = [
  '嗨！我是鮮知道 🥬',
  '點下方選單就能開始：',
  '🥕 食材清單：照類別找食材',
  '📅 當季食材：這個月盛產什麼',
  '🍌 熟了沒：回答幾個問題，幫你判斷熟度或新鮮度',
  '🛒 怎麼挑：買菜時的挑選重點',
  '🤝 搭配好夥伴：怎麼搭配吃更營養',
  '🚿 怎麼洗：蔬果清洗與農藥殘留的正確觀念',
  '💰 今日菜價：批發市場最近的價格和漲跌',
  '',
  '也可以直接打字：',
  '・輸入食材名稱，例如「芒果」',
  '・或直接問，例如「酪梨熟了沒」「高麗菜多少錢」',
  '・想再看這段說明，打「使用說明」'
].join('\n')    // 陣列用 join('\n') 接起來，每個元素一行

// 圖文選單（畫面下方的大按鈕）按下去會送出這些文字 → 對應到要做的事
export const MENU_TEXTS = {
  食材清單: 'list', 查食材: 'list', 所有食材: 'list',
  當季: 'season', 當季食材: 'season', 這個月吃什麼: 'season',
  熟了沒: 'ripeness', 新不新鮮: 'ripeness',
  怎麼挑: 'selection', 搭配好夥伴: 'absorption',
  今日菜價: 'price', 菜價: 'price', 行情: 'price',
  怎麼洗: 'wash', 清洗: 'wash', 農藥殘留: 'wash',
  使用說明: 'help', 說明: 'help', help: 'help', 你好: 'help', 嗨: 'help', hi: 'help'
}

const CATEGORY_ORDER = ['蔬菜', '辛香料', '水果', '蛋類', '肉類', '魚類']
const POPULAR = ['cabbage', 'tomato', 'sweet-potato', 'spinach', 'broccoli', 'banana', 'mango', 'pineapple', 'avocado', 'guava', 'egg', 'fish']
const PAGE = 12   // Quick Reply 最多 13 個，留 1 個給「下一頁」

// ---------- 今日菜價 ----------
// async：要等網路抓資料，所以這個函式會回傳 Promise，呼叫的地方要用 await 等它
export const priceMessages = async (item) => {
  if (!hasMarket(item)) return [cards.textCard(`${item.name}不在農產品批發市場的行情裡，查不到菜價喔 🙏`, item)]
  const rows = await loadRows()          // 從記憶體（或網路）拿行情資料
  const month = currentMonth()
  const info = priceOf(item, rows)
  // 沒查到、而且還在下載 → 卡片會說「下載中，1 分鐘後再問」
  return [cards.priceCard(item, info, item.season.months.includes(month), formatMonths(item.season.months), !info && isLoading())]
}

// ---------- 食材的某個項目 ----------
// 例如使用者點了「香蕉 → 保存方法」，aspect 就是 'storage'
export const aspectMessages = (item, aspect) => {
  if (aspect === 'menu') return [cards.introCard(item, formatMonths(item.season.months))]
  if (aspect === 'ripeness') return startCheck(item)                       // 熟了沒 → 開始問答
  if (aspect === 'ripeness_tips') return [cards.listCard(item, ['ripeness'], 'ripeness')]  // 直接看判斷重點
  if (aspect === 'all') return [cards.listCard(item, DEFAULT_ASPECTS, 'all')]
  const messages = []
  if (aspect === 'selection') {
    const photos = cards.photoCarousel(item, 'selection')   // 怎麼挑 → 有照片就先傳照片
    if (photos) messages.push(photos)
  }
  messages.push(cards.listCard(item, [aspect], aspect))
  return messages
}

// ---------- 熟了沒／新不新鮮問答 ----------
// answers：目前為止的答案，例如 [2, 1]；空陣列代表剛開始
export const startCheck = (item, answers = []) => {
  const { mode, questions } = questionsOf(item)
  // 答案不合理（例如有人亂改按鈕資料）就從第 1 題重來
  if (answers.some((a, i) => !questions[i] || !(a >= 0 && a < questions[i].options.length))) answers = []
  // 全部答完 → 回傳結果卡片
  if (answers.length >= questions.length) return [cards.resultCard(item, evaluate(item, answers))]

  const i = answers.length
  const q = questions[i]
  const head = i === 0 ? `【${item.name}】${mode === 'ripeness' ? '熟了沒' : '新不新鮮'}？回答 ${questions.length} 個問題幫你判斷 👇\n\n` : ''
  // 每個選項一個按鈕，按鈕裡帶著「之前的答案＋這一題選第幾個」
  const buttons = q.options.map(([label], k) => [label, `c=${item.id}&k=${[...answers, k].join('.')}`, label])
  buttons.push(['📖 直接看判斷重點', `i=${item.id}&a=ripeness_tips`, `${item.name}判斷重點`])
  return [cards.textCard(`${head}第 ${i + 1}/${questions.length} 題：${q.q}`, item, buttons)]
}

// ---------- 你是要查哪一個？ ----------
export const suggestionMessage = (text) => {
  const found = suggest(text)
  const aspects = detectAspects(text)
  const aspect = aspects.length === 1 ? aspects[0] : 'menu'     // 有問明確的項目就帶過去
  const q = cleanQuery(text) || text
  if (!found.length) {
    return [cards.textCard(`抱歉，我找不到和「${q}」有關的食材 🙏\n目前收錄的是蔬菜、水果、蛋、肉類和魚。\n可以點下方選單的「食材清單」看看有哪些，或換個說法再試一次。`)]
  }
  const buttons = found.map(item => [item.name, `i=${item.id}&a=${aspect}`, aspect === 'menu' ? item.name : `${item.name}${cards.menuLabel(item, aspect)}`])
  buttons.push(['🥕 食材清單', 'm=menu&v=list', '食材清單'])
  return [cards.textCard(`你是要查哪一個呢？和「${q}」有關的有這些 👇`, null, buttons)]
}

// ---------- 圖文選單的功能 ----------
// page：第幾頁（從 0 開始），預設是 0
export const menuAction = (key, page = 0) => {
  if (key === 'help') return [cards.helpCard(HELP_TEXT)]
  if (key === 'season') return [seasonCard()]
  if (key === 'wash') return [washCard()]
  if (key === 'list') {
    // 先選分類
    const buttons = CATEGORY_ORDER
      .filter(cat => items.some(i => i.category === cat))
      .map(cat => [`${cat}（${items.filter(i => i.category === cat).length}）`, `m=cat&v=${cat}&p=0`, cat])
    return [cards.textCard('想找哪一類？👇', null, buttons)]
  }
  // 熟了沒／怎麼挑／搭配好夥伴：列出有這項資料的食材讓使用者選
  const prompts = { ripeness: '想檢查哪一種？', selection: '想知道哪一種怎麼挑？', absorption: '想知道哪一種怎麼搭配？', price: '想查哪一種的菜價？' }
  if (prompts[key]) {
    // 有這項資料的食材才列出來；常見的（POPULAR）排前面，其他照原本順序
    // (陣列).length > 0 代表「有內容」；?. 是「如果有才取」，避免沒有這欄時出錯
    // 菜價看的是「批發市場有沒有賣」，其他看資料裡有沒有寫
    const has = items.filter(item => (key === 'price' ? hasMarket(item) : item[key]?.length > 0))
    const popular = has.filter(item => POPULAR.includes(item.id))
    const others = has.filter(item => !POPULAR.includes(item.id))
    const list = [...popular, ...others]   // [...a, ...b]：把兩個陣列接成一個

    const start = page * PAGE
    const buttons = list.slice(start, start + PAGE).map(item => [
      item.name,
      `i=${item.id}&a=${key}`,
      `${item.name}${key === 'ripeness' ? ripenessLabel(item) : cards.menuLabel(item, key)}`
    ])
    // 還有下一頁的話，最後放一個「下一頁」按鈕（Quick Reply 最多 13 個：12 個食材＋1 個下一頁）
    if (start + PAGE < list.length) buttons.push(['下一頁 ▶', `m=menu&v=${key}&p=${page + 1}`, '下一頁'])
    const pageText = page > 0 ? `（第 ${page + 1} 頁）` : ''
    return [cards.textCard(`${prompts[key]}${pageText}\n點下面的食材，或直接輸入名稱 👇`, null, buttons)]
  }
  return [cards.helpCard(HELP_TEXT)]
}

// 某個分類的食材，一頁 12 個
export const categoryItems = (cat, page) => {
  const list = items.filter(i => i.category === cat)
  const start = page * PAGE
  const buttons = list.slice(start, start + PAGE).map(item => [item.name, `i=${item.id}&a=menu`, item.name])
  if (start + PAGE < list.length) buttons.push(['下一頁 ▶', `m=cat&v=${cat}&p=${page + 1}`, `${cat}下一頁`])
  return [cards.textCard(`${cat}（第 ${page + 1} 頁）\n點選想查的食材 👇`, null, buttons)]
}

// 這個月的當季食材
const seasonCard = () => {
  const month = currentMonth()
  const lines = [`📅 ${month} 月當季食材`]
  for (const cat of CATEGORY_ORDER) {
    const names = inSeason(month).filter(i => i.category === cat).map(i => i.name)
    if (names.length) lines.push(`${cat}：${names.join('、')}`)
  }
  return cards.textCard(lines.join('\n'))
}

// 蔬果怎麼洗（通用說明）
const washCard = () => {
  const lines = washing.general.map(line => `${icons.bulletIcon(line, 'washing')} ${line}`)
  const src = washing.source
  return cards.textCard([
    '🚿 蔬果怎麼洗？',
    ...lines,             // 展開運算子：把 lines 陣列的每一行放進來
    '',
    `📚 參考資料：${src.publisher}「${src.title.split('：').at(-1)}」`,
    '想知道某個食材怎麼洗，直接輸入例如「高麗菜怎麼洗」'
  ].join('\n'))
}
