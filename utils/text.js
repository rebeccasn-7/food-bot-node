// =============================================================
// utils/text.js：處理文字的小工具
// -------------------------------------------------------------
// 這個檔案用「具名匯出」（export const ...），跟課堂上的 b.js 一樣。
// 別的檔案可以只挑需要的來用，例如：
//   import { normalize } from './text.js'
// =============================================================

// 把容易打成不同字的寫法統一，比對時才不會因為「臺」「台」不同就找不到
// .replaceAll(要換掉的字, 換成的字)：把字串裡所有符合的字都換掉
export const normalize = (text) => {
  return String(text)
    .trim()                    // 去掉頭尾的空白
    .toLowerCase()             // 英文字母都變小寫
    .replaceAll('臺', '台')
    .replaceAll('蕃', '番')
    .replaceAll('菓', '果')
}

// 把月份陣列變成好讀的文字
// 例如 [11, 12, 1, 2, 3, 4] → '11～4月'；12 個月都有 → '全年'
export const formatMonths = (months) => {
  // new Set() 會去掉重複的數字；[...] 再把它變回陣列；sort 由小排到大
  const ms = [...new Set(months)].sort((a, b) => a - b)
  if (ms.length === 12) return '全年'

  // 把連續的月份分成一段一段，例如 [3,4,5,10,11] → [[3,4,5],[10,11]]
  const runs = []
  for (const m of ms) {
    const last = runs[runs.length - 1]          // 目前最後一段
    if (last && m === last[last.length - 1] + 1) {
      last.push(m)                              // 接得上 → 放進同一段
    } else {
      runs.push([m])                            // 接不上 → 開新的一段
    }
  }
  // 跨年的情況：1 月開頭、12 月結尾，要把頭尾接成同一段（例如 11～4月）
  if (runs.length > 1 && runs[0][0] === 1 && runs[runs.length - 1].at(-1) === 12) {
    runs[0] = [...runs.pop(), ...runs[0]]
  }
  // 每段變成「3～5」或「8」，再用「、」接起來
  return runs.map(r => (r.length > 1 ? `${r[0]}～${r.at(-1)}` : `${r[0]}`)).join('、') + '月'
}

// 這個月是幾月（台灣時間）
export const currentMonth = () => {
  // toLocaleString 可以指定時區，再從字串裡取出月份
  const taipei = new Date().toLocaleString('en-US', { timeZone: 'Asia/Taipei' })
  return new Date(taipei).getMonth() + 1   // getMonth() 從 0 開始算，所以要 +1
}

// 現在的台灣時間，拆成好用的數字
// now：可以傳入指定的時間（測試用），不傳就是現在
export const taipeiNow = (now = new Date()) => {
  // 台灣是 UTC+8：把時間往後加 8 小時，再用 getUTC... 讀，就是台灣的年月日時分
  const t = new Date(now.getTime() + 8 * 60 * 60 * 1000)
  return {
    year: t.getUTCFullYear(), month: t.getUTCMonth() + 1, day: t.getUTCDate(),
    hour: t.getUTCHours(), minute: t.getUTCMinutes(), weekday: t.getUTCDay()   // weekday：0 是星期日
  }
}

// 民國日期字串，例如 2026/12/30 → '115.12.30'（跟農業部行情資料的格式一樣）
export const rocDate = ({ year, month, day }) =>
  `${year - 1911}.${String(month).padStart(2, '0')}.${String(day).padStart(2, '0')}`
