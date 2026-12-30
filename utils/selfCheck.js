// =============================================================
// utils/selfCheck.js：熟了沒／新不新鮮的問答
// -------------------------------------------------------------
// 流程：機器人問 2～3 題（選擇題）→ 使用者點選答案 → 全部答完後算出結果
//
// 機器人怎麼知道使用者答到第幾題？
// 我們把「目前為止的答案」藏在按鈕裡（postback 的 data），例如
//   c=banana&k=2.1   代表：在檢查香蕉，第 1 題選了第 3 個選項、第 2 題選了第 2 個選項
// 使用者點下一個按鈕時，答案會跟著傳回來，所以伺服器不用記住任何人的進度。
// =============================================================

import { selfCheckData } from './knowledge.js'

// 每個答案代表的熟度，用數字表示方便算平均：還沒熟 0、快熟了 1、剛好 2、過熟 3
const STAGE_VALUE = { unripe: 0, almost: 1, ripe: 2, over: 3 }

export const LABELS = {
  unripe: '🟢 還沒熟',
  almost: '🟡 快熟了',
  ripe: '✅ 剛好可以吃',
  over: '🟠 過熟了',
  bad: '⛔ 不建議吃',
  fresh: '✅ 新鮮',
  soon: '🟡 盡快吃完',
  unknown: '❓ 資訊不夠，無法判斷'
}

const GENERIC_ADVICE = {
  unripe: '放室溫通風處等它後熟，每天看一下。',
  almost: '再放1～2天會更好吃。',
  ripe: '可以吃了！吃不完的冷藏保存。',
  over: '還能吃的話盡快吃完，適合打果汁或做甜點；有異味就丟掉。',
  bad: '不建議吃，寧可丟掉也不要冒險。',
  unknown: '可以輸入「{name}熟了沒」看判斷重點。'
}

// 這個食材要問哪些題目？
// 水果問「熟了沒」，其他問「新不新鮮」（有些食材有專屬題目）
export const questionsOf = (item) => {
  if (selfCheckData.fruits[item.id]) {
    return { mode: 'ripeness', questions: selfCheckData.fruits[item.id].questions }
  }
  const questions = selfCheckData.freshness_overrides[item.id] || selfCheckData.freshness[item.category] || []
  return { mode: 'freshness', questions }
}

// 「熟了沒」還是「新不新鮮」（選單按鈕上的字）
export const ripenessLabel = (item) => (selfCheckData.fruits[item.id] ? '熟了沒' : '新不新鮮')

// 把按鈕帶回來的答案字串變回數字陣列，例如 '2.1' → [2, 1]
export const decodeAnswers = (text) => String(text || '').split('.').filter(x => x !== '').map(Number)

// 全部答完後，算出結果
export const evaluate = (item, answers) => {
  const { mode, questions } = questionsOf(item)
  // 每一題選了什麼、代表什麼訊號
  const picked = questions.map((q, i) => {
    const [label, signal] = q.options[answers[i]]
    return { question: q.q, answer: label, signal, weight: q.w || 1 }
  })
  const signals = picked.map(p => p.signal)

  let verdict
  if (signals.includes('bad')) {
    verdict = 'bad'                         // 只要有一題選到「壞掉」，就不建議吃
  } else if (mode === 'ripeness') {
    // 加權平均：比較重要的題目（w: 2）算兩次
    const scored = picked.filter(p => p.signal in STAGE_VALUE)
    if (!scored.length) {
      verdict = 'unknown'
    } else {
      const total = scored.reduce((sum, p) => sum + STAGE_VALUE[p.signal] * p.weight, 0)
      const weights = scored.reduce((sum, p) => sum + p.weight, 0)
      const avg = total / weights
      verdict = avg < 0.6 ? 'unripe' : avg < 1.5 ? 'almost' : avg < 2.5 ? 'ripe' : 'over'
    }
  } else {
    verdict = signals.includes('soon') ? 'soon' : signals.includes('fresh') ? 'fresh' : 'unknown'
  }

  // 建議：水果有自己的建議就用，沒有就用通用的
  const fruit = selfCheckData.fruits[item.id] || {}
  const advice = mode === 'ripeness'
    ? (fruit.advice?.[verdict] || GENERIC_ADVICE[verdict])  // ?. 叫「可選串連」：advice 不存在時不會出錯
    : (selfCheckData.freshness_advice[verdict] || GENERIC_ADVICE.unknown)
  const label = (mode === 'ripeness' && fruit.labels?.[verdict]) || LABELS[verdict]

  // 組成結果文字
  const what = mode === 'ripeness' ? '熟度' : '新鮮度'
  const lines = [`【${item.name}】${what}判斷：${label}`, '']
  for (const p of picked) lines.push(`・${p.question} → ${p.answer}`)
  lines.push('', `💡 ${advice.replaceAll('{name}', item.name)}`)
  if (verdict === 'bad') lines.push('', '※ 有發霉、腐爛、異味等情況時，切掉壞的部分也不一定安全，建議整個丟掉。')
  return lines.join('\n')
}
