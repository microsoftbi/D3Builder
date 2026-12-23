# 生成应用图标（.iconset）：python3 tools/make-icon.py
from PIL import Image, ImageDraw
import os

OUT = os.path.join(os.path.dirname(__file__), '..', 'build', 'AppIcon.iconset')
os.makedirs(OUT, exist_ok=True)

S = 1024
img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(img)

# 背景圆角深色底
d.rounded_rectangle([80, 80, S - 80, S - 80], radius=200, fill=(20, 26, 36, 255))

# 等轴测立方体
cx, cy = 512, 500
top = (cx, cy - 250)
ur = (cx + 228, cy - 118)
lr = (cx + 228, cy + 146)
bottom = (cx, cy + 280)
ll = (cx - 228, cy + 146)
ul = (cx - 228, cy - 118)
center = (cx, cy + 12)

d.polygon([top, ur, center, ul], fill=(111, 183, 255, 255))    # 顶面
d.polygon([ul, center, bottom, ll], fill=(47, 111, 181, 255))   # 左面
d.polygon([center, ur, lr, bottom], fill=(28, 74, 122, 255))    # 右面

# 高光描边
for a, b in [(top, ur), (ur, lr), (lr, bottom), (bottom, ll), (ll, ul), (ul, top), (ul, center), (center, ur), (center, bottom)]:
    d.line([a, b], fill=(235, 244, 255, 230), width=10)

# 输出各尺寸
sizes = [(16, 'icon_16x16.png'), (32, 'icon_16x16@2x.png'), (32, 'icon_32x32.png'), (64, 'icon_32x32@2x.png'),
         (128, 'icon_128x128.png'), (256, 'icon_128x128@2x.png'), (256, 'icon_256x256.png'),
         (512, 'icon_256x256@2x.png'), (512, 'icon_512x512.png'), (1024, 'icon_512x512@2x.png')]
for px, name in sizes:
    img.resize((px, px), Image.LANCZOS).save(os.path.join(OUT, name))
print('iconset ready:', OUT)
