"""畫圖文選單的圖片 richmenu.png（2500x1686）。目前用的是風格 A「繽紛糖果格」。

這是 Python 小工具（不是機器人的一部分），想改選單文字或顏色時才需要：
  pip install cairocffi        （另外電腦要有中文字型 Noto Sans CJK TC）
  python scripts/draw_richmenu.py .      → 在目前資料夾產生 richmenu-a/b/c.png 三種風格
改完記得把 richmenu-a.png 改名成 richmenu.png，再到 LINE 官方帳號後台重新上傳。
"""
import math, random, sys
import cairocffi as cairo

W, H = 2500, 1686
FONT = "Noto Sans CJK TC"
SLATE, YELLOW, ORANGE, DEEP, SALMON = '#5A7A96', '#F5C842', '#F2A443', '#F08C4B', '#D98A78'
GREEN, LEAF, CREAM, INK = '#7DB46C', '#5E9A4E', '#FFF6E6', '#3A4B5C'
TILES = [  # (送出的文字, 標題, 副標題, 圖示)
    ('食材清單', '食材清單', '照類別找食材', 'carrot'),
    ('當季', '當季食材', '這個月盛產什麼', 'calendar'),
    ('熟了沒', '熟了沒', '幫你判斷熟度', 'banana'),
    ('怎麼挑', '怎麼挑', '買菜挑選重點', 'basket'),
    ('搭配好夥伴', '搭配好夥伴', '怎麼吃更營養', 'pair'),
    ('今日菜價', '今日菜價', '批發市場行情', 'coin'),
]


def rgb(h, a=1):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)) + (a,)


def rr(ctx, x, y, w, h, r):
    ctx.new_sub_path()
    ctx.arc(x + w - r, y + r, r, -math.pi / 2, 0)
    ctx.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    ctx.arc(x + r, y + h - r, r, math.pi / 2, math.pi)
    ctx.arc(x + r, y + r, r, math.pi, 3 * math.pi / 2)
    ctx.close_path()


def fill(ctx, c, a=1):
    ctx.set_source_rgba(*rgb(c, a)); ctx.fill()


def stroke(ctx, c, w, a=1):
    ctx.set_source_rgba(*rgb(c, a)); ctx.set_line_width(w); ctx.stroke()


def face(ctx, cx, cy, s, eye='#3A2A20'):
    """可愛的臉：兩顆眼睛、微笑、腮紅"""
    for dx in (-1, 1):
        ctx.arc(cx + dx * s * 0.16, cy, s * 0.045, 0, 2 * math.pi); fill(ctx, eye)
        ctx.arc(cx + dx * s * 0.16 + s * 0.015, cy - s * 0.015, s * 0.014, 0, 2 * math.pi); fill(ctx, '#FFFFFF')
        ctx.save(); ctx.translate(cx + dx * s * 0.27, cy + s * 0.08); ctx.scale(1, 0.6)
        ctx.arc(0, 0, s * 0.06, 0, 2 * math.pi); ctx.restore(); fill(ctx, '#FF8FA3', 0.6)
    ctx.arc(cx, cy + s * 0.05, s * 0.07, math.radians(20), math.radians(160))
    ctx.set_line_cap(1); stroke(ctx, eye, s * 0.025)


def icon(ctx, kind, cx, cy, s):
    ctx.save(); ctx.set_line_cap(1); ctx.set_line_join(1)
    if kind == 'carrot':
        for dx, rot in ((-0.12, -0.5), (0, 0), (0.12, 0.5)):
            ctx.save(); ctx.translate(cx + s * dx * 0.6, cy - s * 0.3); ctx.rotate(rot)
            ctx.save(); ctx.scale(0.45, 1); ctx.arc(0, -s * 0.12, s * 0.14, 0, 2 * math.pi); ctx.restore()
            fill(ctx, GREEN); ctx.restore()
        ctx.move_to(cx - s * 0.26, cy - s * 0.24)
        ctx.curve_to(cx - s * 0.3, cy + s * 0.05, cx - s * 0.08, cy + s * 0.42, cx, cy + s * 0.46)
        ctx.curve_to(cx + s * 0.08, cy + s * 0.42, cx + s * 0.3, cy + s * 0.05, cx + s * 0.26, cy - s * 0.24)
        ctx.close_path(); fill(ctx, DEEP)
        face(ctx, cx, cy - s * 0.04, s * 0.75)
    elif kind == 'calendar':
        rr(ctx, cx - s * 0.36, cy - s * 0.3, s * 0.72, s * 0.68, s * 0.1); fill(ctx, '#FFFFFF')
        rr(ctx, cx - s * 0.36, cy - s * 0.3, s * 0.72, s * 0.2, s * 0.1); fill(ctx, SALMON)
        ctx.rectangle(cx - s * 0.36, cy - s * 0.16, s * 0.72, s * 0.06); fill(ctx, SALMON)
        rr(ctx, cx - s * 0.36, cy - s * 0.3, s * 0.72, s * 0.68, s * 0.1); stroke(ctx, SLATE, s * 0.035)
        for dx in (-0.18, 0.18):
            ctx.move_to(cx + s * dx, cy - s * 0.38); ctx.line_to(cx + s * dx, cy - s * 0.24); stroke(ctx, SLATE, s * 0.05)
        face(ctx, cx, cy + s * 0.08, s * 0.8)
    elif kind == 'banana':
        ctx.move_to(cx - s * 0.42, cy - s * 0.1)
        ctx.curve_to(cx - s * 0.3, cy + s * 0.42, cx + s * 0.35, cy + s * 0.4, cx + s * 0.44, cy - s * 0.28)
        ctx.curve_to(cx + s * 0.25, cy + s * 0.12, cx - s * 0.2, cy + s * 0.16, cx - s * 0.42, cy - s * 0.1)
        ctx.close_path(); fill(ctx, YELLOW)
        ctx.move_to(cx + s * 0.42, cy - s * 0.26); ctx.line_to(cx + s * 0.48, cy - s * 0.38); stroke(ctx, '#7A5A2A', s * 0.05)
        face(ctx, cx + s * 0.02, cy + s * 0.12, s * 0.7)
    elif kind == 'basket':
        for x, c in ((-0.14, GREEN), (0.12, DEEP)):
            ctx.arc(cx + s * x, cy - s * 0.12, s * 0.15, 0, 2 * math.pi); fill(ctx, c)
        ctx.arc(cx, cy - s * 0.02, s * 0.3, math.pi, 2 * math.pi); stroke(ctx, '#B8792F', s * 0.05)
        ctx.move_to(cx - s * 0.42, cy - s * 0.02); ctx.line_to(cx + s * 0.42, cy - s * 0.02)
        ctx.line_to(cx + s * 0.32, cy + s * 0.4); ctx.line_to(cx - s * 0.32, cy + s * 0.4); ctx.close_path()
        fill(ctx, ORANGE)
        face(ctx, cx, cy + s * 0.18, s * 0.75)
    elif kind == 'pair':
        for x, c in ((-0.2, SALMON), (0.2, YELLOW)):
            ctx.arc(cx + s * x, cy + s * 0.05, s * 0.24, 0, 2 * math.pi); fill(ctx, c)
            face(ctx, cx + s * x, cy + s * 0.04, s * 0.5)
        ctx.move_to(cx - s * 0.2, cy - s * 0.18); ctx.curve_to(cx - s * 0.2, cy - s * 0.3, cx - s * 0.1, cy - s * 0.32, cx - s * 0.08, cy - s * 0.3)
        stroke(ctx, LEAF, s * 0.04)
        hx, hy, hs = cx, cy - s * 0.36, s * 0.09   # 中間的小愛心
        ctx.move_to(hx, hy + hs); ctx.curve_to(hx - hs * 1.6, hy - hs * 0.2, hx - hs * 0.6, hy - hs * 1.4, hx, hy - hs * 0.4)
        ctx.curve_to(hx + hs * 0.6, hy - hs * 1.4, hx + hs * 1.6, hy - hs * 0.2, hx, hy + hs); fill(ctx, '#FF6F8A')
    elif kind == 'coin':
        ctx.arc(cx, cy, s * 0.38, 0, 2 * math.pi); fill(ctx, '#E0A92E')
        ctx.arc(cx, cy - s * 0.02, s * 0.33, 0, 2 * math.pi); fill(ctx, YELLOW)
        face(ctx, cx, cy - s * 0.02, s * 0.8)
        for px, py, r in ((0.42, -0.36, 0.07), (-0.44, -0.28, 0.05)):   # 閃亮亮
            x, y, r = cx + s * px, cy + s * py, s * r
            ctx.move_to(x, y - r * 1.6); ctx.line_to(x + r * 0.4, y - r * 0.4); ctx.line_to(x + r * 1.6, y)
            ctx.line_to(x + r * 0.4, y + r * 0.4); ctx.line_to(x, y + r * 1.6); ctx.line_to(x - r * 0.4, y + r * 0.4)
            ctx.line_to(x - r * 1.6, y); ctx.line_to(x - r * 0.4, y - r * 0.4); ctx.close_path(); fill(ctx, '#FFFFFF')
    ctx.restore()


def text(ctx, t, cx, y, size, color, bold=True):
    ctx.select_font_face(FONT, 0, 1 if bold else 0); ctx.set_font_size(size)
    xb, _, tw, _, _, _ = ctx.text_extents(t)
    ctx.set_source_rgba(*rgb(color)); ctx.move_to(cx - tw / 2 - xb, y); ctx.show_text(t)


def grid(gap):
    cw, ch = (W - gap * 4) / 3, (H - gap * 3) / 2
    for i, tile in enumerate(TILES):
        x, y = gap + (i % 3) * (cw + gap), gap + (i // 3) * (ch + gap)
        yield i, tile, x, y, cw, ch


def dots(ctx, x, y, w, h, color, a, step=46, r=5):
    ctx.save(); rr(ctx, x, y, w, h, 60); ctx.clip()
    for j, yy in enumerate(range(int(y), int(y + h) + step, step)):
        for xx in range(int(x) + (step // 2 if j % 2 else 0), int(x + w) + step, step):
            ctx.new_sub_path(); ctx.arc(xx, yy, r, 0, 2 * math.pi)
    fill(ctx, color, a); ctx.restore()


def style_a(ctx):
    """A 繽紛糖果格：每格一個糖果色，白色圓底＋角色，點點紋理"""
    ctx.set_source_rgba(*rgb('#FFFFFF')); ctx.paint()
    colors = [DEEP, YELLOW, ORANGE, SLATE, SALMON, YELLOW]
    inks = ['#FFFFFF', '#5A3A10', '#FFFFFF', '#FFFFFF', '#FFFFFF', '#5A3A10']
    for i, (_, title, sub, ic), x, y, cw, ch in grid(26):
        rr(ctx, x, y, cw, ch, 60); fill(ctx, colors[i])
        dots(ctx, x, y, cw, ch, '#FFFFFF', 0.12)
        cx = x + cw / 2
        ctx.arc(cx, y + ch * 0.36, ch * 0.24, 0, 2 * math.pi); fill(ctx, '#FFFFFF')
        icon(ctx, ic, cx, y + ch * 0.36, ch * 0.34)
        text(ctx, title, cx, y + ch * 0.76, 110, inks[i])
        text(ctx, sub, cx, y + ch * 0.89, 54, inks[i], bold=False)


def style_b(ctx):
    """B 奶油貼紙：奶油色紙張紋理，圖示像貼紙（白框＋錯位色影），虛線分格"""
    ctx.set_source_rgba(*rgb(CREAM)); ctx.paint()
    random.seed(3)
    for _ in range(9000):
        ctx.rectangle(random.uniform(0, W), random.uniform(0, H), 3, 3)
    fill(ctx, '#C9A77A', 0.12)
    ctx.set_dash([22, 18])
    for k in (1, 2):
        ctx.move_to(W * k / 3, 70); ctx.line_to(W * k / 3, H - 70)
    ctx.move_to(70, H / 2); ctx.line_to(W - 70, H / 2)
    stroke(ctx, SALMON, 6, 0.7); ctx.set_dash([])
    tints = [ORANGE, SLATE, YELLOW, SALMON, DEEP, YELLOW]
    for i, (_, title, sub, ic), x, y, cw, ch in grid(0):
        cx, cy, r = x + cw / 2, y + ch * 0.38, ch * 0.24
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(math.radians([-6, 5, -4, 6, -5, 4][i]))
        ctx.arc(14, 16, r + 18, 0, 2 * math.pi); fill(ctx, tints[i], 0.55)     # 錯位的色影
        ctx.arc(0, 0, r + 18, 0, 2 * math.pi); fill(ctx, '#FFFFFF')          # 貼紙白框
        ctx.arc(0, 0, r, 0, 2 * math.pi); fill(ctx, tints[i], 0.35)
        icon(ctx, ic, 0, 0, ch * 0.34)
        ctx.restore()
        text(ctx, title, cx, y + ch * 0.79, 112, INK)
        text(ctx, sub, cx, y + ch * 0.9, 54, '#B0654F', bold=False)


def style_c(ctx):
    """C 藍底小招牌：深藍斜紋底，每格是掛著的黃橘色小木牌"""
    ctx.set_source_rgba(*rgb(SLATE)); ctx.paint()
    for k in range(-H, W, 70):
        ctx.move_to(k, H); ctx.line_to(k + H, 0)
    stroke(ctx, '#FFFFFF', 14, 0.05)
    signs = [YELLOW, ORANGE, YELLOW, ORANGE, YELLOW, ORANGE]
    for i, (_, title, sub, ic), x, y, cw, ch in grid(40):
        sx, sy, sw, sh = x + 30, y + 90, cw - 60, ch - 110
        cx = x + cw / 2
        for dx in (-0.28, 0.28):   # 吊繩
            ctx.move_to(cx + sw * dx, sy + 6); ctx.line_to(cx, y + 26)
        stroke(ctx, '#2E4257', 8)
        ctx.arc(cx, y + 26, 14, 0, 2 * math.pi); fill(ctx, '#2E4257')
        rr(ctx, sx + 10, sy + 14, sw, sh, 50); fill(ctx, '#2E4257', 0.45)      # 招牌的影子
        rr(ctx, sx, sy, sw, sh, 50); fill(ctx, signs[i])
        rr(ctx, sx + 18, sy + 18, sw - 36, sh - 36, 36); ctx.set_dash([16, 12]); stroke(ctx, '#FFFFFF', 5, 0.8); ctx.set_dash([])
        ctx.arc(cx, sy + sh * 0.36, sh * 0.22, 0, 2 * math.pi); fill(ctx, '#FFFFFF')
        icon(ctx, ic, cx, sy + sh * 0.36, sh * 0.32)
        text(ctx, title, cx, sy + sh * 0.76, 100, '#4A2C12')
        text(ctx, sub, cx, sy + sh * 0.89, 50, '#7A4A20', bold=False)


if __name__ == '__main__':
    out = sys.argv[1]
    for name, fn in (('a', style_a), ('b', style_b), ('c', style_c)):
        s = cairo.ImageSurface(cairo.FORMAT_RGB24, W, H); ctx = cairo.Context(s); fn(ctx)
        s.write_to_png(f'{out}/richmenu-{name}.png')
    print('ok')
