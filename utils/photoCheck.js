// =============================================================
// utils/photoCheck.js：檢查照片網址打不打得開
// -------------------------------------------------------------
// LINE 收到照片網址後，是由使用者的手機自己去下載照片。
// 網址打不開的話（例如 PHOTO_BASE_URL 打錯、GitHub 專案是私人的、照片忘了上傳），
// 卡片上就會出現一個空白的灰色圖片框，很難看。
// 所以機器人啟動時，先把每張照片的網址都試一次，打不開的照片就不傳，
// 只傳文字說明。
// =============================================================

import { items } from './knowledge.js'
import { TEXTURES } from './themes.js'

// 打不開的照片檔名。Set 是「不重複的清單」，用 .has() 查有沒有在裡面
const broken = new Set()

// 這張照片能不能用（還沒檢查完的先當作可以用）
export const photoOk = (file) => !broken.has(file)

// 試一個網址：用 HEAD 只問「檔案在不在」，不用整張下載
const reachable = async (url) => {
  try {
    const res = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(10000) })
    return res.ok && (res.headers.get('content-type') || '').startsWith('image/')
  } catch {
    return false
  }
}

// 啟動時呼叫：檢查所有照片，打不開的記下來並印在終端機（Render 的 Logs 看得到）
export const checkPhotos = async () => {
  const base = process.env.PHOTO_BASE_URL
  if (!base) return
  // 食材照片＋標題色塊的紋理圖
  const files = [...new Set([...items.flatMap(item => Object.values(item.images || {}).flat().map(p => p.file)), ...TEXTURES])]
  // Promise.all：80 張一起檢查，不用一張等一張
  const results = await Promise.all(files.map(async file => [file, await reachable(`${base.replace(/\/$/, '')}/${file}`)]))
  for (const [file, ok] of results) if (!ok) broken.add(file)
  if (broken.size) {
    console.log(`有 ${broken.size} 張照片打不開，這些照片不會傳給使用者：`, [...broken].slice(0, 10).join('、'))
    if (broken.size === files.length) console.log('全部都打不開：請檢查 PHOTO_BASE_URL 有沒有打對、GitHub 專案是不是公開的')
  } else {
    console.log(`照片檢查完成：${files.length} 張都打得開`)
  }
}

// 給測試用：假裝某些照片打不開
export const setBrokenForTest = (files) => { broken.clear(); files.forEach(f => broken.add(f)) }
