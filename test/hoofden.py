"""Knipt het hoofd uit een portretfoto voor de dansende poppetjes.

pip install "rembg[cpu]" "opencv-python-headless<5"
python3 hoofden.py naam=foto.jpg [naam=foto.jpg ...]

Schrijft public/img/hoofd/<naam>.webp. Zet daarna photo op true in quiz.people.
Kin en gezichtsbreedte staan bij iedereen op dezelfde plek, zodat hoed en lijf passen.
"""
import os, sys
import cv2, numpy as np
from PIL import Image, ImageOps
from rembg import new_session, remove

W, H, KIN, GEZICHT = 320, 380, 372, 208   # maat, onderkant kin, breedte gezicht
uit = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../public/img/hoofd')
os.makedirs(uit, exist_ok=True)
sessie = new_session('u2net_human_seg')
zoek = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')

for arg in sys.argv[1:]:
    naam, pad = arg.split('=', 1)
    im = ImageOps.exif_transpose(Image.open(pad)).convert('RGB')
    if min(im.size) > 1200: im.thumbnail((1600, 1600), Image.LANCZOS)
    g, _, zeker = zoek.detectMultiScale3(cv2.cvtColor(np.array(im), cv2.COLOR_RGB2GRAY), 1.05, 6, minSize=(min(im.size) // 6,) * 2, outputRejectLevels=True)
    if not len(g): print(naam, 'geen gezicht gevonden'); continue
    x, y, w, h = map(int, g[int(np.argmax(zeker))])
    los = np.array(remove(im, session=sessie, post_process_mask=False))
    # Vage randen en losse vlekken van de achtergrond weg
    vast = np.clip((los[..., 3] / 255 - .55) / .35, 0, 1)
    _, deel, info, _ = cv2.connectedComponentsWithStats((vast > .3).astype('uint8'))
    vast[deel != 1 + info[1:, cv2.CC_STAT_AREA].argmax()] = 0
    # Onder de oren loopt de knip als een halve ovaal naar de kin, zodat hals en kraag wegvallen
    yy, xx = np.mgrid[0:los.shape[0], 0:los.shape[1]]
    cx, oor, kin = x + w / 2, y + .55 * h, y + 1.07 * h
    half = w * (.56 + .16 * np.clip(1 - (yy - oor) / (.3 * h), 0, 1) ** 2)   # bij de oren ruimer, voor lang haar
    d = ((xx - cx) / half) ** 2 + (np.clip(yy - oor, 0, None) / (kin - oor)) ** 2
    masker = np.where(yy > oor, np.clip((1 - d) * w / 6, 0, 1), np.clip((.72 * w - abs(xx - cx)) / 2, 0, 1))
    los[..., 3] = (255 * vast * masker).astype('uint8')
    k = GEZICHT / w
    r = Image.fromarray(los).resize((round(los.shape[1] * k), round(los.shape[0] * k)), Image.LANCZOS)
    doek = Image.new('RGBA', (W, H))
    doek.paste(r, (round(W / 2 - cx * k), round(KIN - kin * k)))
    doek.save(f'{uit}/{naam}.webp', quality=86, method=6)
    print(naam, 'klaar', (x, y, w, h))
