from PIL import Image, ImageDraw, ImageFont, ImageChops
FONT = '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf'
FONTB = '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'

def font(sz, bold=False):
    return ImageFont.truetype(FONTB if bold else FONT, sz)

def label(img, anchors, specs, size=30, color=(25,25,25), line=(60,60,60), dot=(200,40,40)):
    d = ImageDraw.Draw(img); f = font(size)
    for key, text, off in specs:
        x, y = anchors[key] if isinstance(key, str) else key
        tx, ty = x + off[0], y + off[1]
        d.line([(x, y), (tx, ty)], fill=line, width=3)
        d.ellipse([x-6, y-6, x+6, y+6], fill=dot, outline=(255,255,255), width=2)
        lines = text.split('\n')
        w = max(d.textlength(t, font=f) for t in lines); h = size*1.22*len(lines)
        bx = tx - w - 14 if off[0] < 0 else tx + 8
        by = ty - h/2
        d.rectangle([bx-6, by-4, bx+w+6, by+h+2], fill=(255,255,255), outline=(170,170,170), width=2)
        for i, t in enumerate(lines):
            d.text((bx, by + i*size*1.22), t, font=f, fill=color)
    return img

def autocrop(img, margin=30, bg=(255,255,255)):
    rgb = img.convert('RGB'); diff = ImageChops.difference(rgb, Image.new('RGB', rgb.size, bg))
    bbox = diff.point(lambda p: 255 if p > 8 else 0).getbbox()
    if not bbox: return img
    x0, y0, x1, y1 = bbox
    return img.crop((max(0, x0-margin), max(0, y0-margin), min(img.width, x1+margin), min(img.height, y1+margin)))
