"""Redraws the hero portrait photo as a cobalt engraving. Run: python3 blender/portrait.py <photo.png>"""
import sys, math
from pathlib import Path
from PIL import Image, ImageFilter, ImageOps, ImageChops
INK, PAPER = (22, 62, 201), (247, 232, 207)
src = Image.open(sys.argv[1]).convert("RGBA"); alpha = src.getchannel("A"); W, H = src.size
grey = ImageOps.autocontrast(ImageOps.grayscale(src.convert("RGB")), mask=alpha.point(lambda v: 255*(v > 200)), cutoff=1)
detail = grey.filter(ImageFilter.UnsharpMask(14, 130, 2)).filter(ImageFilter.GaussianBlur(1.1)); soft = grey.filter(ImageFilter.GaussianBlur(9))
D, S = detail.tobytes(), soft.tobytes(); ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(min(1, max(0, (x-a)/(b-a))))
pitch = lambda y: 5 if y < 275 else 7.4   # finer lines on the face
def stroke(c, cov, aa=.27): return 1-ss(cov-aa, cov+aa, abs(c % 1-.5)*2)
out = bytearray(W*H)
for y in range(H):
    for x in range(W):
        i = y*W+x; dark = 1-(D[i]/255)**.8
        if dark < .1: continue
        if dark > .84: out[i] = 255; continue
        v = stroke((y+S[i]*.085)/pitch(y), (dark-.1)*1.25)
        if dark > .52: v = max(v, stroke((x*.8+y*.6)/pitch(y), (dark-.52)*2))
        out[i] = int(255*v)
ink = Image.frombytes("L", (W, H), bytes(out)); im = Image.composite(Image.new("RGB", (W, H), INK), Image.new("RGB", (W, H), PAPER), ink); im.putalpha(alpha)
im.save(Path(__file__).parent/"../dist/assets/azhaf-engraved.webp", quality=88, method=6)
