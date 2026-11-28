"""Draws game/icon.png (512x512): felt board with season blocks, a herd of sheep and a meander frame."""
from PIL import Image, ImageDraw

S = 512
img = Image.new('RGBA', (S, S), '#f4efd9')
d = ImageDraw.Draw(img)

# background: steppe sky and hill
d.rectangle([0, 0, S, S], fill='#cfe8c4')
d.ellipse([-160, 380, 360, 760], fill='#a5cf7a')
d.ellipse([200, 400, 720, 780], fill='#8bc34a')

# board with meander frame
bx, by, bw = 76, 76, 360
d.rounded_rectangle([bx - 24, by - 24, bx + bw + 24, by + bw + 24], 28, fill='#3d2b20')
u, step = 13, 17
for i in range(int(bw / step)):
    x = bx + 6 + i * step
    for y, flip in ((by - 20, False), (by + bw + 7, True)):
        pts = [(0, 1), (0, 0), (1, 0), (1, .75), (.35, .75), (.35, .35), (.65, .35)]
        pts = [(x + a * u, y + ((1 - b) if flip else b) * u) for a, b in pts]
        d.line(pts, fill='#8bc34a', width=3)
for i in range(int(bw / step)):
    y = by + 6 + i * step
    for x, flip in ((bx - 20, False), (bx + bw + 7, True)):
        pts = [(0, 1), (0, 0), (1, 0), (1, .75), (.35, .75), (.35, .35), (.65, .35)]
        pts = [(x + ((1 - b) if flip else b) * u, y + a * u) for a, b in pts]
        d.line(pts, fill='#8bc34a', width=3)

cell = bw // 4
colors = ['#e4572e', '#f3a712', '#43a047', '#1e88e5', '#8e44ad', '#ec6f9b']
grid = [
    [0, 1, None, 3],
    [2, 2, 2, 3],
    [None, 4, 1, 3],
    [5, 4, None, 0],
]
def block(r, c, col):
    x, y = bx + c * cell, by + r * cell
    p = 7
    d.rounded_rectangle([x + p, y + p, x + cell - p, y + cell - p], 18, fill=col)
    d.rounded_rectangle([x + p + 12, y + p + 8, x + cell - p - 12, y + p + 24], 8, fill="#ffffff55")
for r in range(4):
    for c in range(4):
        x, y = bx + c * cell, by + r * cell
        if grid[r][c] is None:
            d.rounded_rectangle([x + 7, y + 7, x + cell - 7, y + cell - 7], 16, fill='#4a372b')
        else:
            block(r, c, colors[grid[r][c]])

def sheep(cx, cy, k):
    for dx, dy, rr in [(-9, -1, 9), (0, -5, 10), (9, -1, 9), (-4, 6, 9), (5, 6, 9)]:
        d.ellipse([cx + dx * k - rr * k, cy + dy * k - rr * k, cx + dx * k + rr * k, cy + dy * k + rr * k], fill='#fffaf0', outline='#28180e', width=3)
    d.ellipse([cx - 22 * k, cy - 6 * k, cx - 10 * k, cy + 8 * k], fill='#fffaf0', outline='#28180e', width=3)
# herd on the full row
for c in range(3):
    x, y = bx + c * cell + cell // 2, by + cell + cell // 2
    d.ellipse([x - 34, y - 34, x + 34, y + 34], fill="#2e7d32")
    sheep(x + 4, y + 1, 1.45)

img.convert('RGB').save('game/icon.png', optimize=True)
print('ok', img.size)
