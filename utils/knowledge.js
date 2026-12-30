// =============================================================
// utils/knowledge.js：食材知識庫
// -------------------------------------------------------------
// 負責：讀取食材資料、用名字找食材、猜使用者想查哪個食材、
//      判斷使用者在問哪個項目（怎麼挑？保存？）
// 這個檔案用「具名匯出」（export const），用的時候挑需要的匯入。
// =============================================================

// fs 是 Node.js 內建的「檔案系統」模組，用來讀寫電腦上的檔案（不用 npm install）
import fs from 'fs'
// 從同一個資料夾的 text.js 引用指定的具名匯出（課堂 index.js 第 11 行的寫法）
import { normalize, formatMonths } from './text.js'

// ---------- 1. 讀取資料 ----------
// readJSON：把 JSON 檔讀進來，變成 JavaScript 的物件或陣列
// new URL('../data/xxx', import.meta.url)：以「這個檔案所在的位置」為起點找檔案，
// 這樣不管你從哪個資料夾執行 node，都找得到 data 資料夾
const readJSON = (file) => JSON.parse(fs.readFileSync(new URL(`../data/${file}`, import.meta.url), 'utf8'))

// items：所有食材，是一個陣列，每個元素是一個食材物件，例如
// { id: 'banana', name: '香蕉', aliases: ['芎蕉'], category: '水果', selection: [...], ... }
export const items = readJSON('ingredients.json')
export const nutrition = readJSON('nutrition.json')   // 食藥署營養成分（只留用得到的）
export const washing = readJSON('washing.json')       // 怎麼洗
export const selfCheckData = readJSON('self_check.json') // 熟了沒／新不新鮮的問答題目

// byId：用 id 快速找到食材，例如 byId.banana 就是香蕉
// Object.fromEntries 把 [[key, value], ...] 變成 { key: value, ... }
export const byId = Object.fromEntries(items.map(item => [item.id, item]))

// 每個食材的所有名字（正式名稱＋別名），先統一寫法，比對時直接用
const namesOf = (item) => [item.name, ...item.aliases].map(normalize)

// ---------- 2. 用名字找食材 ----------

// 使用者「剛好」打了某個食材的名字或別名，例如「香蕉」「芎蕉」
export const getExact = (text) => {
  const q = normalize(text)
  // .find()：找出第一個符合條件的元素，找不到會回傳 undefined
  return items.find(item => namesOf(item).includes(q))
}

// 句子裡「包含」某個食材名字，例如「酪梨怎麼挑」→ 酪梨
// 先比對長的名字，避免「鳳梨釋迦」被當成「鳳梨」、「地瓜葉」被當成「地瓜」
const allNames = items
  .flatMap(item => namesOf(item).map(name => ({ name, item })))  // 攤平成 [{name, item}, ...]
  .sort((a, b) => b.name.length - a.name.length)                  // 由長到短排序

export const findInText = (text) => {
  const q = normalize(text)
  const hit = allNames.find(({ name }) => q.includes(name))
  return hit ? hit.item : undefined   // 三元運算子：條件 ? 成立時的值 : 不成立時的值
}

// ---------- 3. 猜使用者想查哪個食材 ----------
// 打錯字、只打一個字、打了沒收錄的名稱時，用來列出「你是要查哪一個？」

// 問句裡常見、但不是食材名字的字詞，比對前先拿掉
const QUESTION_WORDS = ['怎麼挑選', '怎麼挑', '怎麼選', '怎麼看', '怎麼吃', '怎麼煮', '怎麼洗', '怎麼放', '怎麼保存',
  '熟了沒', '熟了嗎', '新不新鮮', '新鮮嗎', '可以吃嗎', '能吃嗎', '要注意', '注意什麼', '搭配好夥伴', '搭配什麼',
  '營養成分', '營養', '保存方法', '保存', '禁忌', '怎麼', '如何', '請問', '我想', '想要', '查詢', '可以', '什麼',
  '要', '嗎', '呢', '吧', '啊', '呀', '的', '了', '吃', '買', '挑', '選', '洗', '冰', '放',
  '?', '？', '!', '！', '，', ',', '。', ' ']

export const cleanQuery = (text) => {
  let q = normalize(text)
  for (const w of QUESTION_WORDS) q = q.replaceAll(w, '')
  return q
}

// 每個字出現在幾個食材的名字裡（「果」「菜」很常見，「芭」「椒」很少見）
const charCount = {}
for (const item of items) {
  for (const ch of new Set(namesOf(item).join(''))) {
    charCount[ch] = (charCount[ch] || 0) + 1    // || 0：還沒出現過就當 0
  }
}

// 回傳最多 limit 個「可能的食材」，越像的排越前面
export const suggest = (text, limit = 12) => {
  const q = cleanQuery(text)
  if (!q) return []
  // 只留中文字來比對（英文、數字不算）
  const qChars = [...q].filter(ch => ch.charCodeAt(0) > 127)
  const scored = []

  for (const item of items) {
    const main = normalize(item.name)
    const names = namesOf(item)
    let score = 0

    // (1) 整段字出現在名字裡：最像。只打一個字時只比正式名稱，避免別名亂入
    for (const n of (q.length > 1 ? names : [main])) {
      if (n.includes(q) || (n.length >= 2 && q.includes(n))) {
        score = Math.max(score, 100 - n.length + (n === main ? 5 : 0))
      }
    }
    // (2) 有共同的字
    const shared = qChars.filter(ch => main.includes(ch))
    if (q.length === 1) {
      if (shared.length) score = Math.max(score, 50 - main.length)
    } else {
      // 打兩個字以上：要有兩個字相同，或有一個「少見的字」相同
      // （所以「蘋果」不會因為「果」就列出所有水果，「芭拉」卻能找到「芭樂」）
      const rare = shared.filter(ch => (charCount[ch] || 0) <= 4)
      if (shared.length >= 2 || rare.length) {
        score = Math.max(score, 10 * shared.length + 5 * rare.length - main.length * 0.1)
      }
      // 別名要有「連在一起的兩個字」相同才算
      for (const n of names.slice(1)) {
        for (let i = 0; i < q.length - 1; i++) {
          if (n.includes(q.slice(i, i + 2))) { score = Math.max(score, 15 - n.length * 0.1); break }
        }
      }
    }
    if (score > 0) scored.push({ score, item })
  }
  // 只打一個字、正式名稱都沒有這個字時，才看別名
  if (q.length === 1 && !scored.length) {
    for (const item of items) {
      if (item.aliases.some(a => normalize(a).includes(q))) scored.push({ score: 10, item })
    }
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit).map(s => s.item)
}

// ---------- 4. 使用者在問哪個項目？ ----------
// key：程式裡用的名字；title：卡片上顯示的標題；words：句子裡出現這些字就代表在問這個
export const ASPECTS = {
  selection: { title: '🛒 怎麼挑', words: ['挑', '選', '買', '好吃'] },
  ripeness: { title: '👀 熟度／新鮮度', words: ['熟', '新鮮', '壞掉', '壞了', '過期', '放多久', '還能吃'] },
  storage: { title: '🧊 保存方式', words: ['保存', '存放', '冰', '冷藏', '冷凍', '放', '收'] },
  washing: { title: '🚿 怎麼洗', words: ['洗', '農藥', '殘留'] },
  season: { title: '📅 產季', words: ['產季', '季節', '當季', '盛產', '什麼時候', '幾月'] },
  cooking: { title: '🍳 料理方式', words: ['煮', '料理', '做法', '怎麼吃', '吃法', '炒', '烤', '食譜'] },
  absorption: { title: '🤝 搭配好夥伴（幫助吸收）', words: ['吸收', '搭配', '配什麼', '一起吃'] },
  nutrition: { title: '📊 營養成分（每100克）', words: ['營養', '熱量', '卡路里', '幾卡', '大卡', '蛋白質', '維生素', '纖維', '含量', '鉀', '鈣', '鐵', '糖分', '脂肪'] },
  price: { title: '💰 今日菜價', words: ['多少錢', '價格', '價錢', '行情', '菜價', '果價', '貴不貴', '便宜'] },
  cautions: { title: '⚠️ 禁忌與注意', words: ['禁忌', '注意', '不能', '不可以', '可以吃嗎', '孕婦', '過敏', '藥', '副作用', '危險', '腎'] }
}
// 只打食材名稱、沒說要問什麼時，「完整卡片」要列出的項目
export const DEFAULT_ASPECTS = ['selection', 'ripeness', 'storage', 'washing', 'cooking', 'absorption', 'nutrition', 'cautions']

export const detectAspects = (text, item) => {
  let t = text
  // 先把食材名字拿掉，避免「洗選蛋」的「洗」被當成在問怎麼洗
  if (item) {
    const names = [item.name, ...item.aliases].sort((a, b) => b.length - a.length)
    for (const n of names) t = t.replaceAll(n, '')
  }
  // Object.entries 把物件變成 [[key, value], ...]，方便一個一個檢查
  const found = Object.entries(ASPECTS)
    .filter(([, { words }]) => words.some(w => t.includes(w)))
    .map(([key]) => key)
  return found.length ? found : DEFAULT_ASPECTS
}

// ---------- 5. 每個項目要顯示的文字 ----------

// 怎麼洗：data/washing.json 依食材類型分組
export const washingLines = (item) => {
  // Object.values 取出物件裡所有的值；find 找出包含這個食材 id 的那一組
  const group = Object.values(washing.groups).find(g => g.ids.includes(item.id))
  return group ? group.lines : []
}

// 營養成分：只挑一般人看得懂的重點
const HIGHLIGHTS = [
  ['熱量', '修正熱量'], ['蛋白質', '粗蛋白'], ['脂肪', '粗脂肪'], ['碳水化合物', '總碳水化合物'],
  ['膳食纖維', '膳食纖維'], ['糖', '糖質總量'], ['鈉', '鈉'], ['鉀', '鉀'], ['鈣', '鈣'], ['鐵', '鐵'],
  ['維生素C', '維生素C'], ['β-胡蘿蔔素', 'β-胡蘿蔔素'], ['維生素K1', '維生素K1'], ['膽固醇', '膽固醇'],
  ['EPA', '廿碳五烯酸(20:5)'], ['DHA', '廿二碳六烯酸(22:6)']
]
const UNIT_ZH = { kcal: '大卡', g: '克', mg: '毫克', ug: '微克', μg: '微克' }
// 這些是 0 的時候不顯示（例如肉類本來就沒有膳食纖維）
const SKIP_IF_ZERO = ['膳食纖維', '糖', 'β-胡蘿蔔素', '維生素C', '膽固醇', 'EPA', 'DHA', '維生素K1', '碳水化合物']

export const nutritionLines = (item) => {
  const sampleName = item.tfda_names[0]          // 第一個樣品當代表
  const sample = nutrition[sampleName]
  if (!sample) return []
  const parts = []
  for (const [label, key] of HIGHLIGHTS) {
    const n = sample.nutrients[key] || (key === '修正熱量' ? sample.nutrients['熱量'] : undefined)
    if (!n || n.value === null) continue
    if (n.value === 0 && SKIP_IF_ZERO.includes(label)) continue
    // 100 以上顯示整數，其餘最多 1 位小數
    const value = n.value >= 100 ? Math.round(n.value) : Number(n.value.toFixed(1))
    parts.push(`${label} ${value} ${UNIT_ZH[n.unit] || n.unit}`)
  }
  // 每 3 項排成一行
  const lines = []
  for (let i = 0; i < parts.length; i += 3) lines.push(parts.slice(i, i + 3).join('、'))
  lines.push(`資料：食藥署食品營養成分資料庫（${sampleName}）`)
  return lines
}

// 依項目回傳要顯示的每一行文字
export const sectionLines = (item, aspect) => {
  if (aspect === 'nutrition') return nutritionLines(item)
  if (aspect === 'washing') return washingLines(item)
  if (aspect === 'season') {
    const lines = [`盛產月份：${formatMonths(item.season.months)}`]
    if (item.season.note) lines.push(item.season.note)
    return lines
  }
  return item[aspect] || []   // 其他項目直接用資料裡的陣列，例如 item.selection
}

// 參考資料那一行
export const sourceLine = (item) => {
  if (!item.sources.length) return ''
  const pubs = [...new Set(item.sources.map(s => s.publisher).filter(Boolean))].join('、')
  return `📚 參考資料：農業部國產農漁畜產品教材${pubs ? `（${pubs}）` : ''}`
}

// 這個月當季的食材（全年都有的不列）
export const inSeason = (month) => items.filter(item => item.season.months.includes(month) && item.season.months.length < 12)
