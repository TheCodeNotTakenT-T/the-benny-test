"""Builds the three web fonts. Usage: fonts.py <schola dir> <node_modules> <out dir>"""
import os
import sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

schola, modules, out = sys.argv[1:4]
TEXT = {c for c in range(0x20, 0x7F)} | {ord(c) for c in '×÷−±²³¹½¼¾√≠≤≥–—“”‘’…°£€©éøåäöüçñ§\u00a0'}

def make(src, dst, chars, features, rename=None, at=None):
    f = TTFont(src)
    if at:
        f = instancer.instantiateVariableFont(f, at)
    o = subset.Options()
    o.flavor = 'woff2'
    o.layout_features = features
    o.name_IDs = ['*']
    o.notdef_outline = True
    s = subset.Subsetter(o)
    s.populate(unicodes=chars)
    s.subset(f)
    if rename:
        for n in list(f['name'].names):
            if n.nameID in (1, 3, 4, 6, 16):
                old = n.toUnicode()
                n.string = old.replace('TeXGyreSchola', 'BennySchola').replace('TeX Gyre Schola', 'Benny Schola')
        if 'CFF ' in f:
            c = f['CFF '].cff
            c.fontNames[0] = c.fontNames[0].replace('TeXGyreSchola', 'BennySchola')
    f.flavor = 'woff2'
    f.save(dst)
    print(os.path.basename(dst), os.path.getsize(dst))

for w in ('regular', 'bold', 'italic'):
    make(f'{schola}/texgyreschola-{w}.otf', f'{out}/benny-schola-{w}.woff2', TEXT, ['kern', 'liga', 'lnum', 'tnum'], True)
HAND = {ord(c) for c in ' 0123456789.,/-−+×÷=²³()xyabcdefghijklmnopqrstuvwzABCDEFGHIJKLMNOPQRSTUVWXYZ\'’?!%$□'}
make(f'{modules}/@fontsource-variable/playpen-sans/files/playpen-sans-latin-wght-normal.woff2', f'{out}/playpen-hand.woff2', HAND, ['kern', 'calt', 'liga', 'ccmp', 'mark', 'mkmk'], at={'wght': 360})
make(f'{modules}/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2', f'{out}/archivo.woff2', TEXT, ['kern', 'liga', 'tnum', 'lnum', 'ccmp', 'mark', 'mkmk'])
