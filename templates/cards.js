// =============================================================
// templates/cards.js：組出 LINE 要的訊息格式
// -------------------------------------------------------------
// LINE 的訊息就是一個 JavaScript 物件，例如最簡單的文字訊息：
//   { type: 'text', text: '你好' }
// 想要有色塊、圖示、按鈕的漂亮卡片，要用「Flex Message」：
//   { type: 'flex', altText: '通知列顯示的文字', contents: { type: 'bubble', header, body, footer } }
// bubble 是一張卡片，分成三塊：
//   header（標題色塊）、body（內文）、footer（下方按鈕區）
// 每一塊都是 box（盒子），盒子裡可以放 text（文字）、或再放盒子。
// 想自己試排版，可以用官方的 Flex Message Simulator：
//   https://developers.line.biz/flex-simulator/
// =============================================================

import { ASPECTS, sectionLines, sourceLine, washingLines, washing } from '../utils/knowledge.js'
import { ripenessLabel } from '../utils/selfCheck.js'
import { themeOf } from '../utils/themes.js'
// 預設匯出要自己取名字，這裡取名叫 icons（課堂 index.js 第 6 行的寫法）
import icons from '../utils/icons.js'
import { hasMarket, priceLines, marketNamesOf, notTodayNote } from '../utils/market.js'
import { photoOk } from '../utils/photoCheck.js'

export const DISCLAIMER = '※ 一般飲食參考，有疾病或正在用藥請諮詢醫師、藥師或營養師。'

// 每個食材卡片下方的選單：[項目, 按鈕文字]；null 代表依食材決定「熟了沒」或「新不新鮮」
export const MENU_ITEMS = [
  ['ripeness', null], ['selection', '怎麼挑'], ['absorption', '搭配好夥伴'], ['storage', '保存方法'],
  ['washing', '怎麼洗'], ['cautions', '禁忌'], ['nutrition', '營養成分'], ['price', '今日菜價'], ['all', '完整卡片']
]
export const menuLabel = (item, aspect) => {
  const found = MENU_ITEMS.find(([a]) => a === aspect)
  return (found && found[1]) || ripenessLabel(item)
}

// ---------- 小積木 ----------

// postback 按鈕：使用者點了之後，機器人會收到 data（使用者看不到），
// 聊天室裡會顯示 displayText，看起來就像使用者自己打了這句話
export const postbackAction = (label, data, displayText) => ({
  type: 'postback',
  label: label.slice(0, 20),          // LINE 規定按鈕文字最多 20 個字
  data,
  displayText
})

// Quick Reply：出現在輸入框上方的一排按鈕，最多 13 個，傳下一則訊息後就會消失
// 這裡只用在「請你選一個」的時候（問答題目、你是要查哪一個？）
export const quickReply = (buttons) => ({
  items: buttons.slice(0, 13).map(([label, data, display]) => ({
    type: 'action',
    action: postbackAction(label, data, display || label)
  }))
})

// 標題色塊：一行放得下就放大字；太長就拆兩行，第一行小字、第二行大字
const HEAD_MAX = 12   // 一行大約放得下 12 個中文字
const splitTitle = (title) => {
  const chars = [...title.trim()]   // [...字串] 可以把字串拆成一個一個字（emoji 也不會被拆壞）
  if (chars.length <= HEAD_MAX) return [chars.join(''), '']
  // 在前 13 個字裡，找最後一個「：？！】」當斷點
  let cut = -1
  chars.slice(0, HEAD_MAX + 1).forEach((ch, i) => { if ('：？！】'.includes(ch)) cut = i })
  if (cut < 0) {
    chars.slice(0, HEAD_MAX + 1).forEach((ch, i) => { if (' ，、'.includes(ch)) cut = i })
    if (cut <= 0) cut = HEAD_MAX - 1
  }
  return [chars.slice(0, cut + 1).join('').trim(), chars.slice(cut + 1).join('').trim()]
}

// sub：標題下方的小字（可以不給），例如完整卡片的別名
const headerBlock = (title, theme, sub = '') => {
  const [first, second] = splitTitle(title)
  const contents = [{
    type: 'text', text: first, weight: 'bold', wrap: false, color: theme.headText,
    size: second ? 'md' : 'xl'          // 有第二行時，第一行用小一點的字
  }]
  if (second) contents.push({ type: 'text', text: second, weight: 'bold', size: 'xl', wrap: true, color: theme.headText, margin: 'xs' })
  if (sub) contents.push({ type: 'text', text: sub, size: 'xs', wrap: true, color: theme.headText, margin: 'sm' })
  // position: 'relative' 讓文字疊在紋理圖的上面（排在後面、而且有設定位置的元件會畫在上層）
  const textBox = { type: 'box', layout: 'vertical', position: 'relative', paddingAll: '14px', paddingStart: '16px', contents }

  // 淡淡的紋理：在文字「後面」墊一張紋理圖
  // position: 'absolute' 讓圖片不佔位置、疊在底下；放在 contents 的第一個，後面的文字就會蓋在它上面
  // （LINE 規定區塊裡「第一個」元件不能是 absolute，所以外面再包一層 box）
  const base = process.env.PHOTO_BASE_URL
  const file = `textures/${theme.texture}`
  if (!base || !theme.texture || !photoOk(file)) {
    return { type: 'box', layout: 'vertical', backgroundColor: theme.head, paddingAll: '0px', contents: [textBox] }
  }
  const texture = {
    type: 'box', layout: 'vertical', position: 'absolute', offsetTop: '0px', offsetStart: '0px', offsetEnd: '0px',
    contents: [{
      type: 'image', url: `${base.replace(/\/$/, '')}/${file}`,
      // 3:2 一定比色塊高；LINE 會把超出色塊的部分裁掉，所以不會蓋到下面的內容
      size: 'full', aspectMode: 'cover', aspectRatio: '3:2'
    }]
  }
  return { type: 'box', layout: 'vertical', backgroundColor: theme.head, paddingAll: '0px', contents: [texture, textBox] }
}

// 下方按鈕區的一格
const gridCell = (theme, label, data, display) => ({
  type: 'box', layout: 'vertical', flex: 1, cornerRadius: '8px', backgroundColor: '#FFFFFF',
  paddingTop: '8px', paddingBottom: '8px',
  action: postbackAction(label, data, display),
  contents: [{ type: 'text', text: label, size: 'xs', align: 'center', color: theme.button }]
})

// 下方按鈕區：一列三格。skip 是「現在正在看的項目」，不用再出現一次
const menuGrid = (item, skip = '', extraCells = []) => {
  const theme = themeOf(item)
  const cells = [...extraCells]
  for (const [aspect] of MENU_ITEMS) {
    if (aspect === skip) continue
    if (aspect === 'washing' && !washingLines(item).length) continue
    if (aspect === 'price' && !hasMarket(item)) continue      // 蛋、肉、魚沒有批發菜價
    const label = menuLabel(item, aspect)
    cells.push(gridCell(theme, label, `i=${item.id}&a=${aspect}`, aspect === 'all' ? `${item.name}完整資訊` : `${item.name}${label}`))
  }
  const rows = []
  for (let i = 0; i < cells.length; i += 3) {
    const row = cells.slice(i, i + 3)
    while (row.length < 3) row.push({ type: 'filler' })   // 不滿三格就補空白，格子才會一樣寬
    rows.push({ type: 'box', layout: 'horizontal', spacing: 'sm', contents: row })
  }
  return rows
}

// 把標題、內文、按鈕區組成一張卡片（bubble）
const bubble = (item, title, body, grid = [], sub = '') => {
  const theme = themeOf(item)
  const card = { type: 'bubble', size: 'mega', header: headerBlock(title, theme, sub) }
  if (body.length) card.body = { type: 'box', layout: 'vertical', paddingAll: '16px', contents: body }
  if (grid.length) card.footer = { type: 'box', layout: 'vertical', spacing: 'sm', paddingAll: '12px', backgroundColor: theme.footer, contents: grid }
  return card
}

// 一般文字（灰色小字），用在參考資料、提醒
const smallText = (text) => ({ type: 'text', text, size: 'xxs', color: '#999999', wrap: true, margin: 'md' })

// 一行要點：左邊圓形色塊裡放圖示，右邊放文字
const iconRow = (icon, text) => ({
  type: 'box', layout: 'horizontal', spacing: 'md', paddingTop: '8px', paddingBottom: '8px',
  contents: [
    {
      type: 'box', layout: 'vertical', width: '28px', height: '28px', cornerRadius: '14px', flex: 0,
      backgroundColor: icons.iconBg(icon), justifyContent: 'center',
      contents: [{ type: 'text', text: icon, size: 'sm', align: 'center' }]
    },
    { type: 'text', text, size: 'sm', wrap: true, flex: 1, color: '#333333', gravity: 'center' }
  ]
})

// ---------- 各種卡片 ----------

// 完整卡片標題下方的小字：別名（最多 5 個）＋批發市場上的品名
// 例如第一行「別名：甘藍、捲心菜、包心菜、結球甘藍」，第二行「市場品名：甘藍」
export const nameNote = (item) => {
  const parts = []
  if (item.aliases.length) {
    const shown = item.aliases.slice(0, 5).join('、')
    parts.push(`別名：${shown}${item.aliases.length > 5 ? ' 等' : ''}`)
  }
  if (hasMarket(item)) {
    // 用對照表的第一個名字；跟食材名稱一樣（例如番茄、南瓜-木瓜形）就不用寫
    const name = marketNamesOf(item)[0].replace(/^=/, '')
    if (name.split('-')[0] !== item.name) parts.push(`市場品名：${name}`)
  }
  return parts.join('\n')   // 一項一行，\n 是換行
}

// 食材某些項目的「圖示清單」卡片，例如 香蕉的保存方式
export const listCard = (item, aspects, skip = '') => {
  const theme = themeOf(item)
  const body = []
  const plain = [`【${item.name}】`]        // 同時組一份純文字版，給通知列（altText）用
  for (const aspect of aspects) {
    const lines = sectionLines(item, aspect)
    if (!lines.length) continue
    const title = { type: 'text', text: ASPECTS[aspect].title, weight: 'bold', size: 'sm', color: theme.main }
    if (aspects.length > 1) {
      // 好幾段的卡片（例如完整卡片）：小標題放進一條淺色的「標題色條」，一段一段分得比較清楚
      body.push({
        type: 'box', layout: 'vertical', backgroundColor: theme.footer, cornerRadius: '6px',
        paddingTop: '4px', paddingBottom: '4px', paddingStart: '10px', margin: body.length ? 'xl' : 'none',
        contents: [{ ...title, color: theme.button }]    // {...物件}：複製一份，再改掉 color
      })
    } else {
      body.push({ ...title, margin: body.length ? 'lg' : 'none' })
    }
    plain.push(ASPECTS[aspect].title)
    lines.forEach((line, i) => {
      if (i > 0) body.push({ type: 'separator', color: '#EEEEEE' })   // 每行之間的細線
      const icon = aspect === 'nutrition' ? '📊' : icons.bulletIcon(line, aspect)
      body.push(iconRow(icon, line))
      plain.push(`${icon} ${line}`)
    })
  }
  // 卡片最下面的小字
  // 蛋、魚、肉的清洗重點不是出自那份蔬果教材，所以不掛出處（washing.json 裡標了 no_source）
  const noSource = Object.values(washing.groups).some(g => g.no_source && g.ids.includes(item.id))
  if (aspects.includes('washing') && washingLines(item).length && !noSource) {
    body.push(smallText(`📚 清洗參考：${washing.source.publisher}「${washing.source.title.split('：').at(-1)}」`))
  }
  const src = sourceLine(item)
  if (src && aspects.some(a => ['selection', 'ripeness', 'storage', 'cautions', 'season'].includes(a))) body.push(smallText(src))
  if (aspects.includes('cautions') || aspects.length > 1) body.push(smallText(DISCLAIMER))

  return {
    type: 'flex',
    altText: plain.join('\n').slice(0, 400),   // altText 最多 400 字
    // 完整卡片（skip 是 'all'）在標題下方加別名和市場品名
    contents: bubble(item, item.name, body, menuGrid(item, skip), skip === 'all' ? nameNote(item) : '')
  }
}

// 只打食材名稱時的小卡片：名稱、分類、產季＋選單
export const introCard = (item, monthsText) => ({
  type: 'flex',
  altText: `【${item.name}】${item.category}｜產季：${monthsText}`,
  contents: bubble(item, item.name, [
    { type: 'text', text: `${item.category}｜產季：${monthsText}`, size: 'xs', color: '#888888' },
    { type: 'text', text: '想知道什麼？點下面的格子 👇', size: 'sm', color: '#666666', margin: 'md' }
  ], menuGrid(item))
})

// 問答結果卡片：第一行（例如「【酪梨】熟度判斷：✅ 剛好可以吃」）放標題，第一格是「再檢查一次」
export const resultCard = (item, text) => {
  const [first, ...rest] = text.split('\n')     // 解構賦值：第一個元素給 first，其餘的放進 rest 陣列
  const again = gridCell(themeOf(item), '🔁 再檢查一次', `i=${item.id}&a=ripeness`, `${item.name}再檢查一次`)
  const restText = rest.join('\n').trim()
  return {
    type: 'flex',
    altText: text.slice(0, 400),
    contents: bubble(item, first, restText ? [{ type: 'text', text: restText, size: 'sm', wrap: true, color: '#333333' }] : [], menuGrid(item, '', [again]))
  }
}

// 一般文字訊息也做成卡片：第一行放進標題色塊，其餘放內文；可以附 Quick Reply
export const textCard = (text, item = null, buttons = null) => {
  const [first, ...rest] = text.trim().split('\n')
  const restText = rest.join('\n').trim()
  const message = {
    type: 'flex',
    altText: text.slice(0, 400),
    contents: bubble(item, first, restText ? [{ type: 'text', text: restText, size: 'sm', wrap: true, color: '#333333' }] : [])
  }
  if (buttons) message.quickReply = quickReply(buttons)
  return message
}

// 今日菜價卡片。info 是 utils/market.js 的 priceOf() 算出來的結果；null 代表查不到
export const priceCard = (item, info, inSeasonNow = true, monthsText = '', loadingNow = false) => {
  const title = `【${item.name}】今日菜價`
  const body = []
  const plain = [title]
  if (info) {
    // 每一行配一個圖示：第一行是價格、第二行是漲跌、其他是各品種
    priceLines(info, item).forEach((line, i) => {
      let icon = '🏷️'
      if (i === 0) icon = '💰'
      else if (i === 1 && info.change) icon = Math.abs(info.change.percent) < 3 ? '➖' : info.change.percent > 0 ? '📈' : '📉'
      if (i > 0) body.push({ type: 'separator', color: '#EEEEEE' })
      body.push(iconRow(icon, line))
      plain.push(`${icon} ${line}`)
    })
    // 市場上的名字跟平常叫的不一樣時（例如青花菜叫「青花苔」），註明一下，使用者才不會以為查錯
    const others = info.marketNames.filter(n => n !== item.name)
    if (others.length) body.push(smallText(`※ ${item.name}在批發市場的品名是「${info.marketNames.join('」「')}」。`))
    const note = notTodayNote(info.date)
    if (note) body.push(smallText(`🕙 ${note}`))     // 不是今天的價格時，說明原因
    body.push(smallText('※ 這是批發市場的價格，菜市場、超市的零售價通常會比較高。'))
  } else {
    // 不是產季就直接說；是產季卻查不到，可能是資料暫時連不上
    const text = loadingNow
      ? '行情資料正在下載中（伺服器剛睡醒），大約 1 分鐘後再問我一次 🙏'
      : inSeasonNow
      ? '最近幾天批發市場沒有查到交易紀錄，可能是行情資料暫時連不上，請晚點再試 🙏'
      : `現在不是${item.name}的產季（產季：${monthsText}），最近幾天批發市場沒有交易紀錄 🍃`
    body.push({ type: 'text', text, size: 'sm', wrap: true, color: '#333333' })
    plain.push(text)
  }
  body.push(smallText('📚 資料：農業部農業資料開放平臺「農產品交易行情」'))
  return {
    type: 'flex',
    altText: plain.join('\n').slice(0, 400),
    contents: bubble(item, title, body, menuGrid(item, 'price'))
  }
}

// 歡迎訊息（加好友、打「使用說明」時）：標題色塊＋每個功能一行圖示＋底下三個範例按鈕
// features：[圖示, 功能名稱, 說明]；examples：按了會幫使用者送出的文字
export const helpCard = (altText) => {
  const theme = themeOf(null)          // 沒有食材 → 用蔬菜綠
  const features = [
    ['🥕', '食材清單', '照類別找食材'],
    ['📅', '當季食材', '這個月盛產什麼'],
    ['🍌', '熟了沒', '回答幾題，幫你判斷熟度'],
    ['🛒', '怎麼挑', '買菜時的挑選重點'],
    ['🤝', '搭配好夥伴', '怎麼搭配吃更營養'],
    ['🚿', '怎麼洗', '清洗與農藥殘留的正確觀念'],
    ['💰', '今日菜價', '批發市場最近的價格']
  ]
  const examples = ['芒果', '酪梨熟了沒', '高麗菜多少錢']
  const body = [{ type: 'text', text: '點下方選單，或直接打字問 👇', size: 'xs', color: '#888888' }]
  for (const [icon, name, desc] of features) body.push(iconRow(icon, `${name}：${desc}`))
  body.push(smallText('想再看這段說明，打「使用說明」就可以。'))
  // 範例按鈕用 message 動作：按下去就像使用者自己打了這段文字
  const cells = examples.map(text => ({
    ...gridCell(theme, text, '', text),
    action: { type: 'message', label: text.slice(0, 20), text }
  }))
  return {
    type: 'flex',
    altText: altText.slice(0, 400),
    contents: bubble(null, '嗨！我是鮮知道', body, [{ type: 'box', layout: 'horizontal', spacing: 'sm', contents: cells }], '買菜前，先問「鮮知道」')
  }
}

// 「怎麼挑」的照片：一張照片一張卡片，左右滑動（carousel）
// 照片要放在網路上（https），網址的開頭在 .env 的 PHOTO_BASE_URL
export const photoCarousel = (item, aspect) => {
  const base = process.env.PHOTO_BASE_URL
  // 只留打得開的照片（utils/photoCheck.js 啟動時檢查過）
  const photos = ((item.images && item.images[aspect]) || []).filter(p => p.file && photoOk(p.file))
  // 沒設定網址、或沒有可用的照片 → 回傳 null，就不會出現空白的圖片框，只傳文字說明
  if (!base || !photos.length) return null
  return {
    type: 'flex',
    altText: `${item.name}的對照照片`,
    contents: {
      type: 'carousel',
      contents: photos.slice(0, 10).map(p => ({
        type: 'bubble', size: 'kilo',
        hero: { type: 'image', url: `${base.replace(/\/$/, '')}/${p.file}`, size: 'full', aspectRatio: '4:3', aspectMode: 'fit', backgroundColor: '#F3F3F0' },
        body: {
          type: 'box', layout: 'vertical', spacing: 'xs',
          contents: [
            { type: 'text', text: p.caption, weight: 'bold', size: 'sm', wrap: true },
            { type: 'text', text: `照片：${p.credit}`, size: 'xxs', color: '#999999', wrap: true }
          ]
        }
      }))
    }
  }
}
