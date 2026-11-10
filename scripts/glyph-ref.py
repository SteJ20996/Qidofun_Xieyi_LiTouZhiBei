#!/usr/bin/env python3
# glyph-ref.py —— 米字格字形照教育部標準字體重量（v0.12.1，使用者：「盡量使用規範字形」）
#
# 序章、習字的米字格字形（src/prologue.js 的 PROLOGUE.GLYPHS）原本是自己畫的簡化，有些字結構畫歪了（「五」的豎畫成正直的、橫折從豎上起筆）。
# 這支腳本照教育部《常用國字標準字體》的筆畫軌跡（g0v zh-stroke-data 的 track，2150 見方）量每一筆的關鍵點：
#   - 點數照原本那一筆（橫、豎、點、提兩點；撇、捺、折、豎鉤三點；橫折鉤、豎彎鉤四點），筆刷照舊畫得出來；
#   - 關鍵點取「離目前折線最遠的那一點」，依序補到點數（起筆、收筆先放，再補轉折）；
#   - 整個字照標準字體在字身框裡的大小縮放、置中（大小比例照標準：口、中比木、永小一些），取到小數兩位。
# 只量起筆、轉折、收筆幾個點，輪廓與完整軌跡不放進遊戲。大陸規範（hanzi-writer-data 的中線）拿來對照，這批字兩岸字形一致。
# 單筆字（丨丿丶乀）g0v 沒有，照舊。
#
#   python3 scripts/glyph-ref.py          # 列出每個字重量後與現在差多少（要能連 raw.githubusercontent.com）
#   python3 scripts/glyph-ref.py --write  # 寫回 src/prologue.js
import json, math, os, re, subprocess, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PRO = os.path.join(ROOT, 'src', 'prologue.js')
EM = 2150          # g0v 的字身框
K, CAP = 1.05, 0.86   # 字照標準的大小：字身 2150 縮成 1.05（一般的字約佔米字格八成）；最大不超過 0.86

def dump():
    js = ("global.window=global;global.document={addEventListener(){},querySelectorAll(){return[]}};"
          "require('./src/util.js');require('./src/rules.js');require('./src/prologue.js');"
          "process.stdout.write(JSON.stringify({G:PROLOGUE.GLYPHS,SEQ:R.SEQ}))")
    return json.loads(subprocess.check_output(['node', '-e', js], cwd=ROOT))

def track(ch):
    url = 'https://raw.githubusercontent.com/g0v/zh-stroke-data/master/json/%x.json' % ord(ch)
    try:
        with urllib.request.urlopen(url, timeout=20) as r:
            return [[(p['x'], p['y']) for p in s['track']] for s in json.load(r)]
    except Exception:
        return None

def frame(strokes):
    xs = [p[0] for s in strokes for p in s]; ys = [p[1] for s in strokes for p in s]
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    s = K / EM; m = max(max(xs) - min(xs), max(ys) - min(ys)) * s
    if m > CAP: s *= CAP / m
    return lambda p: (0.5 + (p[0] - cx) * s, 0.5 + (p[1] - cy) * s)

def dist_seg(p, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]; L = dx * dx + dy * dy
    if L == 0: return math.hypot(p[0] - a[0], p[1] - a[1])
    t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L))
    return math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)

def keypts(pts, n):
    pts = list(pts)
    while len(pts) < n:   # 點不夠：在最長的一段中間補一點
        i = max(range(len(pts) - 1), key=lambda i: math.dist(pts[i], pts[i + 1]))
        pts.insert(i + 1, ((pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2))
    keep = [0, len(pts) - 1]
    while len(keep) < n:
        best, bi, ks = -1, None, sorted(keep)
        for a, b in zip(ks, ks[1:]):
            for i in range(a + 1, b):
                d = dist_seg(pts[i], pts[a], pts[b])
                if d > best: best, bi = d, i
        keep.append(bi)
    return [pts[i] for i in sorted(keep)]

def fmt(v):
    s = ('%.2f' % v).rstrip('0').rstrip('.')
    return s if s not in ('', '-0') else '0'

def main():
    d = dump(); G = d['G']; new = {}; skip = []
    for ch, strokes in G.items():
        tr = track(ch)
        if not tr: skip.append(ch + '（標準字體資料沒有）'); continue
        if len(tr) != len(strokes): skip.append(ch + '（筆數 %d／%d）' % (len(tr), len(strokes))); continue
        f = frame(tr); out = []
        for s, t in zip(strokes, tr):
            out.append([s[0]] + [[round(x, 2), round(y, 2)] for x, y in keypts([f(p) for p in t], len(s) - 1)])
        new[ch] = out
        dev = max(math.dist(a, b) for s, o in zip(out, strokes) for a, b in zip(s[1:], o[1:]))
        print('%s 最大差 %.2f' % (ch, dev))
    print('重量 %d 字；照舊：%s' % (len(new), '、'.join(skip) or '無'))
    if '--write' not in sys.argv: return
    src = open(PRO, encoding='utf-8').read()
    for ch, out in new.items():
        body = ', '.join('[' + ', '.join(["'" + s[0] + "'"] + ['[' + fmt(x) + ', ' + fmt(y) + ']' for x, y in s[1:]]) + ']' for s in out)
        pat = re.compile(r"^(    '" + re.escape(ch) + r"': )\[.*\],$", re.M)
        src, n = pat.subn(lambda m: m.group(1) + '[' + body + '],', src, count=1)
        if n != 1: raise SystemExit('找不到 ' + ch + ' 那一行')
    open(PRO, 'w', encoding='utf-8').write(src)
    print('寫回', PRO)

main()
