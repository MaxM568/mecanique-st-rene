#!/usr/bin/env python3
"""Prépare les photos du site : recadre, convertit en WebP/JPEG et retire les métadonnées (dont la position GPS).

Mode d'emploi
  1. Déposez vos photos dans le dossier photos-originales/ avec ces noms (jpg, jpeg, png ou webp) :
       devanture   photo large (rapport ~2,2:1) de la façade avec l'enseigne Bumper to Bumper. Sert de bannière, d'image
                   de page et de base pour l'image de partage.
       nuit        photo large de la façade en soirée (même rapport ~2,2:1) : sert de bannière sur d'autres pages.
       partage     (facultatif) image 1200 x 630 pour les partages sur les réseaux; sinon elle est tirée de devanture.
  2. Lancez :  python3 scripts/prepare-photos.py        (nécessite Pillow : pip install pillow)
  3. Les fichiers prêts sont écrits dans public/assets/img/. Les images ne sont jamais agrandies : plus l'original est
     grand (idéalement 2000 px de large ou plus), plus la bannière sera nette.

Les photos doivent vous appartenir (ou vous devez avoir la permission de les utiliser). Les photos ajoutées par des clients
sur la fiche Google appartiennent à leurs auteurs. Évitez les photos où des personnes sont reconnaissables sans leur accord.
"""
import sys
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "photos-originales"
OUT = ROOT / "public" / "assets" / "img"
# nom: (largeur max, hauteur max, format, photo de repli, centrage horizontal 0..1)
SPECS = {
    "devanture": (1920, 874, "webp", None, 0.5),
    "nuit": (1920, 874, "webp", None, 0.5),
    "partage": (1200, 630, "jpeg", "devanture", 0.3),
}


def find(name):
    for ext in ("jpg", "jpeg", "png", "webp", "JPG", "JPEG", "PNG", "WEBP"):
        p = SRC / f"{name}.{ext}"
        if p.exists():
            return p
    return None


def cover_crop(im, w, h, cx=0.5, cy=0.5):
    """Recadre l'image au rapport w:h (sans l'agrandir), centrée selon cx, cy (0..1)."""
    target = w / h
    iw, ih = im.size
    if iw / ih > target:  # trop large : on rogne les côtés
        cw, ch = round(ih * target), ih
    else:  # trop haute : on rogne le haut et le bas
        cw, ch = iw, round(iw / target)
    left = round((iw - cw) * cx)
    top = round((ih - ch) * cy)
    return im.crop((left, top, left + cw, top + ch))


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    done = 0
    for name, (w, h, fmt, fallback, cx) in SPECS.items():
        p = find(name) or (find(fallback) if fallback else None)
        if not p:
            print(f"- {name}: aucune photo trouvée dans {SRC.name}/ (fichier existant conservé)")
            continue
        im = ImageOps.exif_transpose(Image.open(p)).convert("RGB")
        im = cover_crop(im, w, h, cx)
        if im.width > w:  # on réduit si l'original est plus grand, jamais d'agrandissement
            im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        dest = OUT / f"{name}.{'jpg' if fmt == 'jpeg' else 'webp'}"
        if fmt == "webp":
            im.save(dest, "WEBP", quality=82, method=6)
        else:
            im.save(dest, "JPEG", quality=84, optimize=True, progressive=True)
        print(f"- {name}: {dest.relative_to(ROOT)} ({im.width}x{im.height}, {dest.stat().st_size // 1024} Ko)")
        done += 1
    print(f"{done} image(s) prête(s).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
