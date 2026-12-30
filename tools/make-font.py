"""The site's one font: Montserrat (SIL Open Font License 1.1), cut down to what the shop uses.

    python tools/make-font.py Montserrat[wght].ttf public/fonts/mj-montserrat.woff2

Needs Python 3 with fonttools and brotli. The source is the variable font of the official
collection: https://github.com/google/fonts/tree/main/ofl/montserrat

- Only the thin to medium weights (300-500), and only the letters, signs and currencies a shop
  needs; with the Λ of the DΛVE'S logo.
- Drawn at 93% of its size: Montserrat's small letters are taller and wider than most fonts',
  so at 16px it looks like 17.5. This way the sizes in global.css mean what they say.
"""
import io
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

SCALE = 0.93
LETTERS = (
    set(range(0x20, 0x7F)) | set(range(0xA0, 0x100))  # Latin
    | set(range(0x2000, 0x2070)) | {0x2122, 0x2212, 0x2215}  # dashes, quotes, signs
    | set(range(0x2190, 0x2194)) | set(range(0x20A0, 0x20C1))  # arrows, currencies
    | {0x131, 0x152, 0x153, 0x2BB, 0x2BC, 0x2C6, 0x2DA, 0x2DC, 0x304, 0x308, 0x329}
    | {0x142, 0x10D}  # zł, Kč
    | {0x39B}  # Λ
)

source, target = sys.argv[1:3]
thin = instancer.instantiateVariableFont(TTFont(source), {"wght": (300, 400, 500)})
whole = io.BytesIO()
thin.save(whole)
whole.seek(0)
font = TTFont(whole)

options = subset.Options()
options.layout_features = ["kern", "liga", "calt", "ccmp", "locl", "mark", "mkmk", "case", "lnum", "pnum", "tnum"]
options.hinting = False
options.notdef_outline = True
options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
cut = subset.Subsetter(options)
cut.populate(unicodes=LETTERS)
cut.subset(font)

font["head"].unitsPerEm = round(font["head"].unitsPerEm / SCALE)
font.flavor = "woff2"
font.save(target)
print(target, len(font.getGlyphOrder()), "glyphs")
