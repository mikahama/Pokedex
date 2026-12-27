import math
from pathlib import Path
from PIL import Image, ImageDraw

OUT_DIR = Path(__file__).resolve().parent.parent / "public" / "icons"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def draw_pokeball(size: int, maskable: bool = False) -> Image.Image:
    scale = 4
    s = size * scale
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Background rounded square / full bleed for maskable
    bg_color = (15, 23, 42, 255)  # #0f172a
    if maskable:
        draw.rectangle([0, 0, s, s], fill=bg_color)
        radius = int(s * 0.34)
    else:
        r_corner = int(s * 0.22)
        draw.rounded_rectangle([0, 0, s, s], radius=r_corner, fill=bg_color)
        radius = int(s * 0.38)

    cx, cy = s // 2, s // 2
    bbox = [cx - radius, cy - radius, cx + radius, cy + radius]

    # Top red half
    draw.pieslice(bbox, start=180, end=360, fill=(225, 29, 72, 255))
    # Bottom crisp white half
    draw.pieslice(bbox, start=0, end=180, fill=(248, 250, 252, 255))

    # Subtle highlight arc on top left
    hl_r = int(radius * 0.78)
    hl_box = [cx - hl_r, cy - hl_r, cx + hl_r, cy + hl_r]
    draw.arc(hl_box, start=205, end=260, fill=(255, 255, 255, 90), width=max(2, int(s * 0.03)))

    # Dark center band + outer ring
    ring_w = max(4, int(s * 0.048))
    draw.ellipse(bbox, outline=(15, 23, 42, 255), width=ring_w)
    band_h = max(4, int(s * 0.046))
    draw.rectangle([cx - radius, cy - band_h, cx + radius, cy + band_h], fill=(15, 23, 42, 255))

    # Center button
    btn_outer = int(radius * 0.32)
    btn_inner = int(radius * 0.19)
    draw.ellipse(
        [cx - btn_outer, cy - btn_outer, cx + btn_outer, cy + btn_outer],
        fill=(15, 23, 42, 255),
    )
    draw.ellipse(
        [cx - btn_inner - int(s * 0.015), cy - btn_inner - int(s * 0.015), cx + btn_inner + int(s * 0.015), cy + btn_inner + int(s * 0.015)],
        fill=(248, 250, 252, 255),
    )
    draw.ellipse(
        [cx - int(btn_inner * 0.68), cy - int(btn_inner * 0.68), cx + int(btn_inner * 0.68), cy + int(btn_inner * 0.68)],
        outline=(148, 163, 184, 255),
        width=max(2, int(s * 0.012)),
    )

    return img.resize((size, size), Image.Resampling.LANCZOS)


def main():
    specs = [
        ("icon-192.png", 192, False),
        ("icon-512.png", 512, False),
        ("icon-maskable-512.png", 512, True),
        ("apple-touch-icon.png", 180, True),
        ("favicon-64.png", 64, False),
    ]
    for filename, size, maskable in specs:
        img = draw_pokeball(size, maskable=maskable)
        img.save(OUT_DIR / filename, format="PNG", optimize=True)
        print(f"Generated {filename} ({size}x{size})")


if __name__ == "__main__":
    main()
