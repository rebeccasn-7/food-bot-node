// =============================================================
// test/bot.test.js：自動測試
// -------------------------------------------------------------
// 改完程式後執行「npm test」，電腦會自動跑下面每一項檢查。
// 全部通過會顯示 pass，有問題會顯示 fail 和哪一項出錯，
// 這樣就不用每次都手動一則一則試。
//
// 用的是 Node.js 內建的測試工具（node:test），不用另外安裝套件：
//   test('說明', () => { ... })   一項測試
//   assert.ok(條件)               條件要是 true，不然就算失敗
//   assert.equal(實際, 預期)       兩個值要一樣
// =============================================================

import test from 'node:test'
import assert from 'node:assert/strict'

import handleText from '../commands/handleText.js'
import handlePostback from '../commands/handlePostback.js'
import { items, DEFAULT_ASPECTS } from '../utils/knowledge.js'
import icons from '../utils/icons.js'
import { setRowsForTest, priceOf, hasMarket, dayLabel, notTodayNote, shouldRefresh } from '../utils/market.js'
import { byId } from '../utils/knowledge.js'
import { setBrokenForTest } from '../utils/photoCheck.js'

// 假的菜價資料：測試時不連網路，直接用這幾筆（格式跟農業部 API 一樣）
const FAKE_ROWS = [
  { 交易日期: '115.12.29', 作物代號: 'LA1', 作物名稱: '甘藍-初秋', 市場名稱: '台北一', 平均價: 20, 交易量: 900 },
  { 交易日期: '115.12.29', 作物代號: 'LA1', 作物名稱: '甘藍-初秋', 市場名稱: '台北二', 平均價: 30, 交易量: 100 },
  { 交易日期: '115.12.26', 作物代號: 'LA1', 作物名稱: '甘藍-初秋', 市場名稱: '台北一', 平均價: '10', 交易量: '1000' },
  { 交易日期: '115.12.29', 作物代號: 'rest', 作物名稱: '休市', 市場名稱: '台中市', 平均價: 0, 交易量: 0 },
  { 交易日期: '115.12.29', 作物代號: 'A1', 作物名稱: '香蕉', 市場名稱: '台北一', 平均價: 35.5, 交易量: 500 }
]
setRowsForTest(FAKE_ROWS)

// 把一則訊息裡所有的文字找出來（Flex 卡片的文字藏在很深的地方，所以用遞迴一層層找）
const allText = (node) => {
  if (Array.isArray(node)) return node.map(allText).join('')
  if (node && typeof node === 'object') {
    return Object.entries(node).map(([k, v]) => (k === 'text' && typeof v === 'string' ? v : allText(v))).join('')
  }
  return ''
}

// 檢查一組回覆有沒有符合 LINE 的限制
const checkLineRules = (messages, where) => {
  assert.ok(Array.isArray(messages) && messages.length > 0, `${where}：沒有回覆`)
  assert.ok(messages.length <= 5, `${where}：一次最多回 5 則`)
  for (const m of messages) {
    if (m.type === 'flex') {
      assert.ok(m.altText && m.altText.length <= 400, `${where}：altText 要有且不超過 400 字`)
      assert.ok(JSON.stringify(m).length < 30000, `${where}：卡片太大`)
    }
    const qr = m.quickReply?.items || []
    assert.ok(qr.length <= 13, `${where}：Quick Reply 最多 13 個`)
    for (const b of qr) assert.ok(b.action.label.length <= 20, `${where}：按鈕文字「${b.action.label}」超過 20 字`)
  }
}

test('輸入食材名稱會回簡介卡片', async () => {
  const r = await handleText('芒果')
  checkLineRules(r, '芒果')
  assert.ok(allText(r).includes('芒果'))
})

test('輸入「香蕉怎麼保存」會直接回保存方法', async () => {
  const r = await handleText('香蕉怎麼保存')
  checkLineRules(r, '香蕉怎麼保存')
  assert.ok(allText(r).includes('保存'))
})

test('只打一個字會給建議按鈕', async () => {
  const r = await handleText('瓜')
  checkLineRules(r, '瓜')
  assert.ok(r[0].quickReply.items.length > 1, '應該有好幾個建議')
})

test('查不到的東西會道歉', async () => {
  const r = await handleText('蘋果')
  checkLineRules(r, '蘋果')
  assert.ok(allText(r).includes('抱歉'))
})

test('每種食材的每個選項都能正常回覆', async () => {
  const aspects = ['menu', 'all', 'ripeness_tips', 'price', ...DEFAULT_ASPECTS]
  for (const item of items) {
    for (const a of aspects) {
      checkLineRules(await handlePostback(`i=${item.id}&a=${a}`), `${item.name}／${a}`)
    }
  }
})

test('熟了沒問答：一題一題答，最後會有結果', async () => {
  // 一直選第一個選項，直到不再出現新的題目
  let answers = []
  for (let i = 0; i < 10; i++) {
    const r = await handlePostback(`c=banana&k=${answers.join('.')}`)
    checkLineRules(r, `香蕉問答第 ${i + 1} 步`)
    const next = r[0].quickReply?.items.find(b => b.action.data?.startsWith('c=banana'))
    if (!next) return   // 沒有下一題 = 已經是結果
    answers = new URLSearchParams(next.action.data).get('k').split('.')
  }
  assert.fail('問了 10 題還沒有結果')
})

test('「熟了沒」選單可以翻頁，而且每種食材都列得到', async () => {
  const seen = new Set()
  let page = 0
  for (;;) {
    const r = await handlePostback(`m=menu&v=ripeness&p=${page}`)
    checkLineRules(r, `熟了沒第 ${page + 1} 頁`)
    const buttons = r[0].quickReply.items
    buttons.filter(b => !b.action.label.includes('下一頁')).forEach(b => seen.add(b.action.label))
    if (!buttons.some(b => b.action.label.includes('下一頁'))) break
    page++
  }
  assert.equal(seen.size, items.filter(i => i.ripeness?.length > 0).length)
})

test('「農藥」不會被當成吃藥的 💊', () => {
  assert.notEqual(icons.bulletIcon('不必泡鹽水：鹽會讓表面的農藥更容易滲進蔬果裡', 'washing'), '💊')
  assert.equal(icons.bulletIcon('服用抗凝血藥物的人要注意', 'cautions'), '💊')
})

test('失效的按鈕會給提示，不會出錯', async () => {
  checkLineRules(await handlePostback('x=亂打的'), '失效按鈕')
})

test('菜價：用交易量加權平均，休市的資料會跳過', () => {
  const info = priceOf(byId.cabbage, FAKE_ROWS)
  // 12/29：(20×900 + 30×100) ÷ 1000 = 21 元；12/26：10 元 → 漲了 110%
  assert.equal(info.date, '115.12.29')
  assert.equal(info.avg, 21)
  assert.equal(Math.round(info.change.percent), 110)
  assert.equal(priceOf(byId.mango, FAKE_ROWS), null, '沒有芒果的資料就回傳 null')
})

test('輸入「高麗菜多少錢」會回今日菜價卡片', async () => {
  const r = await handleText('高麗菜多少錢')
  checkLineRules(r, '高麗菜多少錢')
  assert.ok(allText(r).includes('21.0 元/公斤'))
  assert.ok(allText(r).includes('漲了 110%'))
})

test('蛋、肉、魚沒有菜價按鈕', async () => {
  assert.equal(hasMarket(byId.egg), false)
  assert.equal(hasMarket(byId.pork), false)
  const r = await handlePostback('i=egg&a=menu')
  assert.ok(!JSON.stringify(r).includes('a=price'))
})

test('查不到菜價時：不是產季就說明產季', async () => {
  // 假資料裡沒有荔枝；荔枝產季是夏天，12 月查會說「不是產季」
  const r = await handlePostback('i=lychee&a=price')
  checkLineRules(r, '荔枝菜價')
  const text = allText(r)
  assert.ok(text.includes('產季') || text.includes('連不上'))
})

test('照片打不開或沒有照片時，不傳圖片框，只傳文字', async () => {
  process.env.PHOTO_BASE_URL = 'https://example.com/photos'
  // 芒果有照片：正常時第 1 則是照片（carousel），第 2 則是文字
  let r = await handlePostback('i=mango&a=selection')
  assert.equal(r[0].contents.type, 'carousel')
  // 假裝芒果的照片全部打不開 → 只剩文字卡片
  setBrokenForTest(byId.mango.images.selection.map(p => p.file))
  r = await handlePostback('i=mango&a=selection')
  assert.equal(r.length, 1)
  assert.equal(r[0].contents.type, 'bubble')
  assert.ok(allText(r).includes('怎麼挑'))
  // 本來就沒有照片的食材（例如草莓）→ 也只有文字
  r = await handlePostback('i=strawberry&a=selection')
  assert.ok(r.every(m => m.contents.type !== 'carousel'))
  setBrokenForTest([])
  delete process.env.PHOTO_BASE_URL
})

test('青花菜的菜價卡片會註明市場品名是「青花苔」', async () => {
  setRowsForTest([...FAKE_ROWS, { 交易日期: '115.12.29', 作物代號: 'FR1', 作物名稱: '青花苔', 市場名稱: '台北一', 平均價: 45.4, 交易量: 800 }])
  const text = allText(await handleText('青花菜多少錢'))
  assert.ok(text.includes('45.4 元/公斤'))
  assert.ok(text.includes('品名是「青花苔」'))
  setRowsForTest(FAKE_ROWS)
})

test('完整卡片的標題色塊下方有別名和市場品名', async () => {
  const r = await handlePostback('i=broccoli&a=all')
  const header = allText(r[0].contents.header)
  assert.ok(header.includes('別名：綠花椰菜'))
  assert.ok(header.includes('市場品名：青花苔'))
  // 其他卡片（例如保存方法）不加
  const other = await handlePostback('i=broccoli&a=storage')
  assert.ok(!allText(other[0].contents.header).includes('別名'))
})

test('使用說明是圖示清單卡，下方有三個範例按鈕', async () => {
  const r = await handleText('使用說明')
  checkLineRules(r, '使用說明')
  const card = r[0].contents
  assert.ok(allText(card.header).includes('嗨！我是鮮知道'))
  assert.ok(allText(card.body).includes('今日菜價'))
  const buttons = card.footer.contents.flatMap(row => row.contents).filter(c => c.action)
  assert.deepEqual(buttons.map(b => b.action.text), ['芒果', '酪梨熟了沒', '高麗菜多少錢'])
})

test('標題色塊有淡淡紋理；紋理圖打不開或沒設網址時用純色', async () => {
  process.env.PHOTO_BASE_URL = 'https://example.com/photos'
  let header = (await handleText('芒果'))[0].contents.header
  const texture = header.contents[0]
  assert.equal(texture.position, 'absolute')
  assert.equal(texture.contents[0].url, 'https://example.com/photos/textures/fruit.png')
  assert.ok(allText(header).includes('芒果'), '文字還在')
  setBrokenForTest(['textures/fruit.png'])
  header = (await handleText('芒果'))[0].contents.header
  assert.ok(!JSON.stringify(header).includes('textures/'))
  setBrokenForTest([])
  delete process.env.PHOTO_BASE_URL
  header = (await handleText('高麗菜'))[0].contents.header
  assert.ok(!JSON.stringify(header).includes('textures/'))
})

test('菜價日期標示：今天、昨天、星期幾，不是今天時說明原因', () => {
  // 台灣時間 2026/12/30（民國 115 年）
  const morning = new Date('2026-12-30T01:00:00Z')     // 台灣 09:00
  const afternoon = new Date('2026-12-30T07:00:00Z')   // 台灣 15:00
  assert.equal(dayLabel('115.12.30', afternoon), '今天')
  assert.equal(dayLabel('115.12.29', afternoon), '昨天')
  assert.equal(dayLabel('115.12.26', afternoon), '週六')
  assert.equal(notTodayNote('115.12.30', afternoon), '')
  assert.ok(notTodayNote('115.12.29', morning).includes('10:30'))
  assert.ok(notTodayNote('115.12.29', afternoon).includes('休市'))
})

test('上午 10:30～12:30 還沒有今天的行情，就每 15 分鐘重抓', () => {
  const min = 60 * 1000
  const eleven = new Date('2026-12-30T03:00:00Z')    // 台灣 11:00
  const threePm = new Date('2026-12-30T07:00:00Z')   // 台灣 15:00
  // 假資料最新是 12/29（不是今天）
  setRowsForTest(FAKE_ROWS, eleven.getTime() - 20 * min)     // 20 分鐘前抓的
  assert.equal(shouldRefresh(eleven), true, '11:00 還沒有今天的資料 → 要重抓')
  setRowsForTest(FAKE_ROWS, eleven.getTime() - 5 * min)      // 5 分鐘前才抓過
  assert.equal(shouldRefresh(eleven), false, '還不到 15 分鐘 → 先不要')
  setRowsForTest(FAKE_ROWS, threePm.getTime() - 20 * min)
  assert.equal(shouldRefresh(threePm), false, '下午就照 3 小時更新一次')
  setRowsForTest(FAKE_ROWS, threePm.getTime() - 4 * 60 * min)
  assert.equal(shouldRefresh(threePm), true, '超過 3 小時 → 要重抓')
  // 已經有今天的資料 → 11:00 也不用重抓
  setRowsForTest([{ ...FAKE_ROWS[0], 交易日期: '115.12.30' }], eleven.getTime() - 20 * min)
  assert.equal(shouldRefresh(eleven), false)
  setRowsForTest(FAKE_ROWS)
})
