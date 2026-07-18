"""One-off script to generate the extension's PNG icons. Not shipped/used at runtime."""
from PIL import Image, ImageDraw

BG = (232, 120, 17)      # amazon-ish orange
FG = (255, 255, 255)


def make_icon(size):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    pad = max(1, size // 16)
    d.rounded_rectangle([pad, pad, size - pad, size - pad], radius=size // 5, fill=BG)

    # simple backpack/cart glyph: a rounded basket + two dots (wheels)
    cx, cy = size / 2, size / 2
    s = size
    basket_w = s * 0.5
    basket_h = s * 0.32
    left = cx - basket_w / 2
    top = cy - basket_h / 2 + s * 0.02
    d.rounded_rectangle(
        [left, top, left + basket_w, top + basket_h],
        radius=s * 0.06,
        outline=FG,
        width=max(1, s // 16),
    )
    handle_w = basket_w * 0.55
    d.arc(
        [cx - handle_w / 2, top - basket_h * 0.55, cx + handle_w / 2, top + basket_h * 0.25],
        start=200,
        end=340,
        fill=FG,
        width=max(1, s // 16),
    )
    wheel_r = max(1, s * 0.045)
    for wx in (left + basket_w * 0.22, left + basket_w * 0.78):
        wy = top + basket_h + wheel_r * 0.6
        d.ellipse([wx - wheel_r, wy - wheel_r, wx + wheel_r, wy + wheel_r], fill=FG)

    return img


for size in (16, 48, 128):
    make_icon(size).save(f"icon{size}.png")

print("done")
