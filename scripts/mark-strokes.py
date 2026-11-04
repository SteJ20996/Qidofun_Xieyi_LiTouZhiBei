#!/usr/bin/env python3
"""標誌的筆順（v0.8.3）：把 img/mark-ribbon.png 的每一個墨點分給「力」的兩筆，再照它在那一筆路線上的位置排出先後，
寫成 src/mark-data.js（帶子、人、時間圖三張 data URI）。src/mark.js 照時間圖一筆一筆寫出來。

    python3 scripts/mark-strokes.py            # 重產 src/mark-data.js
    python3 scripts/mark-strokes.py --debug    # 另外輸出 shots/mark-strokes.png（兩筆的分區與先後，給人看）

第一筆 橫折鉤：從頂上折痕起筆往右（橫）→ 右肩轉下沿右邊大弧（折）→ 沿底部往左甩到左下（鉤）。
第二筆 撇：從頂尖起，順著左上斜帶往左下，一路掃到最左下的尖尾。
每個墨點只屬於一筆；先後是它投影到那一筆中線上的弧長比例，所以同一筆只往前寫，沒有回頭筆。
"""
import sys, base64, io, pathlib
from collections import deque
import numpy as np
from PIL import Image

root = pathlib.Path(__file__).resolve().parent.parent
rib = Image.open(root / 'img/mark-ribbon.png').convert('RGBA')
A = np.array(rib)[..., 3].astype(np.int32)
H, W = A.shape

# 兩筆的中線（座標是 760×514 的圖上）
S1 = [(480, 118), (540, 108), (620, 100), (690, 104), (728, 128), (746, 170), (750, 230), (736, 290), (702, 344), (642, 390), (572, 424), (500, 444), (420, 454), (330, 458), (240, 460), (160, 457), (95, 456)]
S2 = [(548, 14), (500, 40), (440, 82), (396, 130), (360, 190), (331, 245), (306, 286), (270, 318), (210, 345), (150, 376), (95, 412), (50, 452), (14, 500)]
# 左下：底部那道（第一筆的鉤）與上面那道（撇）的分界，穿過中間的空洞與左邊那道白縫
SPLIT = [(0, 528), (30, 492), (54, 467), (60, 462), (115, 425), (165, 410), (250, 395), (350, 385), (420, 352), (520, 330), (760, 330)]
# 頂上：撇（左）與橫的起筆（右上那片折起來的）之間的折痕
CREASE = ((480, 118), (548, 12))

# 墨的連通塊（alpha > 200，白縫把帶子切成幾塊）
ink = A > 200
lab = np.zeros((H, W), np.int32); n = 0
for y in range(H):
    row = ink[y]
    for x in np.nonzero(row & (lab[y] == 0))[0]:
        if lab[y, x]: continue
        n += 1; q = deque([(y, x)]); lab[y, x] = n
        while q:
            cy, cx = q.popleft()
            for yy, xx in ((cy + 1, cx), (cy - 1, cx), (cy, cx + 1), (cy, cx - 1)):
                if 0 <= yy < H and 0 <= xx < W and ink[yy, xx] and not lab[yy, xx]:
                    lab[yy, xx] = n; q.append((yy, xx))
# 細尖斷成的一兩個點的小塊不算數，跟邊上的半透明點一起歸到最近的大塊
cnt = np.bincount(lab.ravel()); small = cnt < 200; small[0] = False; lab[small[lab]] = 0
# 邊上的半透明點（細尖、毛邊）：一圈一圈往外擴，拿最近的那一塊
for _ in range(60):
    z = (lab == 0) & (A > 0)
    if not z.any(): break
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
        sh = np.roll(np.roll(lab, dy, 0), dx, 1)
        take = z & (lab == 0) & (sh > 0); lab[take] = sh[take]
# 隔著透明、連不上的零星淡點：直接找最近的有塊的點
uy, ux = np.nonzero((lab == 0) & (A > 0))
if len(uy):
    ly, lx = np.nonzero(lab > 0); pick = np.arange(0, len(ly), 7)
    for y0, x0 in zip(uy, ux):
        j = pick[np.argmin((ly[pick] - y0) ** 2 + (lx[pick] - x0) ** 2)]; lab[y0, x0] = lab[ly[j], lx[j]]
    print('stray faint pixels', len(uy), 'max alpha', int(A[uy, ux].max()))
# 最大的那一塊：左上斜帶（撇）、左下的環、底部都連在這一塊
sizes = np.bincount(lab.ravel()); sizes[0] = 0; red = int(np.argmax(sizes))
assert lab[250, 330] == red and lab[470, 300] == red, 'largest piece is not the 撇-and-bottom piece'

ys, xs = np.nonzero(A > 0)
def below_split(x, y):
    px = np.array([p[0] for p in SPLIT], float); py = np.array([p[1] for p in SPLIT], float)
    return y > np.interp(x, px, py)
(cx0, cy0), (cx1, cy1) = CREASE
cross = (cx1 - cx0) * (ys - cy0) - (cy1 - cy0) * (xs - cx0)   # > 0：折痕右邊
is_red = lab[ys, xs] == red
stroke2 = is_red & ~below_split(xs, ys) & ~((ys < 125) & (cross > 0))
stroke = np.where(stroke2, 2, 1)

def project(points, px, py):
    P = np.array(points, float); a, b = P[:-1], P[1:]
    seg = b - a; L = np.hypot(seg[:, 0], seg[:, 1]); cum = np.concatenate([[0], np.cumsum(L)]); total = cum[-1]
    best = np.full(px.shape, np.inf); tt = np.zeros(px.shape)
    for i in range(len(seg)):
        u = ((px - a[i, 0]) * seg[i, 0] + (py - a[i, 1]) * seg[i, 1]) / (L[i] ** 2)
        u = np.clip(u, 0, 1)
        qx, qy = a[i, 0] + u * seg[i, 0], a[i, 1] + u * seg[i, 1]
        d = np.hypot(px - qx, py - qy)
        m = d < best; best[m] = d[m]; tt[m] = (cum[i] + u[m] * L[i]) / total
    return tt, total
t = np.zeros(xs.shape)
for k, S in ((1, S1), (2, S2)):
    m = stroke == k
    t[m], total = project(S, xs[m].astype(float), ys[m].astype(float))
    print('stroke', k, 'pixels', int(m.sum()), 'path length', round(total), 'px')

# 時間圖：R = 第幾筆（0 沒有墨），G、B = 弧長比例的高低位（0–65535）
tm = np.zeros((H, W, 3), np.uint8)
v = np.round(t * 65535).astype(np.int32)
tm[ys, xs, 0] = stroke; tm[ys, xs, 1] = v >> 8; tm[ys, xs, 2] = v & 255
def uri(img):
    b = io.BytesIO(); img.save(b, 'PNG', optimize=True); return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()
ren = Image.open(root / 'img/mark-ren.png').convert('RGBA')
def frac(S, i):   # 中線走到第 i 個點時是全長的幾成（給動畫在轉折處頓一下）
    P = np.array(S, float); L = np.hypot(*(P[1:] - P[:-1]).T); return round(float(L[:i].sum() / L.sum()), 4)
turns = [frac(S1, 4), frac(S1, 9)]   # 第一筆：右肩轉下（折）、底部轉往左（鉤）
js = ('// 由 scripts/mark-strokes.py 產生，不要手改：標誌的帶子、人，與「力」兩筆的時間圖（R 第幾筆，G·B 這一筆寫到幾成才出現）\n'
      'window.MARK_DATA = {\n  w: %d, h: %d, turns: %s,\n  ribbon: \'%s\',\n  ren: \'%s\',\n  time: \'%s\',\n};\n' % (W, H, turns, uri(rib), uri(ren), uri(Image.fromarray(tm, 'RGB'))))
(root / 'src/mark-data.js').write_text(js, encoding='utf-8')
print('wrote src/mark-data.js', len(js.encode()), 'bytes')

if '--debug' in sys.argv:
    out = np.full((H, W, 3), 245, np.uint8)
    for k, base in ((1, np.array([40, 90, 220])), (2, np.array([220, 60, 40]))):
        m = stroke == k
        shade = (0.35 + 0.65 * t[m])[:, None]
        out[ys[m], xs[m]] = (255 - (255 - base) * shade).astype(np.uint8)
    img = Image.fromarray(out)
    from PIL import ImageDraw
    dr = ImageDraw.Draw(img)
    for S, c in ((S1, (0, 0, 120)), (S2, (120, 0, 0))):
        dr.line(S, fill=c, width=2); dr.ellipse([S[0][0] - 5, S[0][1] - 5, S[0][0] + 5, S[0][1] + 5], outline=c, width=2)
    dr.line(SPLIT, fill=(0, 140, 0), width=1)
    (root / 'shots').mkdir(exist_ok=True); img.save(root / 'shots/mark-strokes.png'); print('wrote shots/mark-strokes.png')
