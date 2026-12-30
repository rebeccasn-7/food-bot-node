// =============================================================
// utils/themes.js：卡片配色
// -------------------------------------------------------------
// 每個分類一組顏色：蔬菜綠、水果橘、魚藍、肉類粉，其他（辛香料、蛋）米色。
// 顏色是 16 進位色碼，#RRGGBB：紅、綠、藍各兩碼，00 最暗、FF 最亮。
// =============================================================

// 一組配色裡有哪些顏色
//   head：     標題色塊的底色
//   headText： 標題色塊上的字（同色系最深的顏色，在色塊上最清楚）
//   main：     段落標題的字
//   footer：   下方按鈕區的底色（比標題淺一階）
//   button：   按鈕上的字
//   texture：  標題色塊的淡淡紋理圖（放在 photos/textures/），沒設定 PHOTO_BASE_URL 時就只用純色
const THEMES = {
  蔬菜: { texture: 'veg.png', head: '#7BC36A', headText: '#173404', main: '#1F6F43', footer: '#C9E6BC', button: '#27500A' },
  水果: { texture: 'fruit.png', head: '#F6B256', headText: '#412402', main: '#B3570F', footer: '#FADBAE', button: '#633806' },
  魚類: { texture: 'fish.png', head: '#8EC1EE', headText: '#042C53', main: '#185FA5', footer: '#CFE3F6', button: '#0C447C' },
  肉類: { texture: 'meat.png', head: '#F0A9C0', headText: '#4B1528', main: '#B2416A', footer: '#F7D3DF', button: '#72243E' }
}
const OTHER = { texture: 'other.png', head: '#D6C7A8', headText: '#2C2C2A', main: '#6B4F2A', footer: '#E9E0CD', button: '#444441' }

// 傳入食材，回傳它的配色；沒有食材（例如使用說明）就用蔬菜綠當品牌色
// 所有紋理圖的檔名（photoCheck.js 會檢查這些網址打不打得開）
export const TEXTURES = [...Object.values(THEMES), OTHER].map(t => `textures/${t.texture}`)

export const themeOf = (item) => {
  if (!item) return THEMES['蔬菜']
  return THEMES[item.category] || OTHER
}
