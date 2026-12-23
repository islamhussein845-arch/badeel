"""Copies the owner's own fonts and alert sound from the desktop app's ui/personal folder. They stay out of the repository.
Run from this folder: python3 tool/personal.py   (needs: pip install fonttools brotli)"""
import pathlib, shutil
from fontTools.ttLib import TTFont

src, dst = pathlib.Path('../../desktop/blinkless/ui/personal'), pathlib.Path('assets/personal')
for role, files in {'dot': ['ndot77'], 'title': ['ntype82-headline'], 'mono': ['lettera', 'lettera-medium']}.items():
    for i, name in enumerate(files):
        f = TTFont(src / f'{name}.woff2'); f.flavor = None; f.save(dst / f'{role}{i or ""}.ttf')
shutil.copy(src / 'sound.mp3', dst / 'sound.mp3')
raw = pathlib.Path('android/app/src/main/res/raw'); raw.mkdir(exist_ok=True)
shutil.copy(src / 'sound.mp3', raw / 'blinkless.mp3')
