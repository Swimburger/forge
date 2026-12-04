"""Render the animated Forge input-to-output diagram used by the blog draft."""

from __future__ import annotations

import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont


WIDTH = 1200
HEIGHT = 675
FRAMES = 72
FRAME_DURATION_MS = 55
HERE = Path(__file__).parent

FONT_PATH = "/System/Library/Fonts/SFNS.ttf"
MONO_FONT_PATH = "/System/Library/Fonts/SFNSMono.ttf"


def font(size: int, *, mono: bool = False) -> ImageFont.FreeTypeFont:
    path = MONO_FONT_PATH if mono else FONT_PATH
    return ImageFont.truetype(path, size)


def blend(a: tuple[int, int, int], b: tuple[int, int, int], amount: float):
    return tuple(round(x + (y - x) * amount) for x, y in zip(a, b))


def rounded_card(
    draw: ImageDraw.ImageDraw,
    box: tuple[int, int, int, int],
    fill: tuple[int, int, int],
    outline: tuple[int, int, int],
    radius: int = 18,
    width: int = 2,
):
    draw.rounded_rectangle(box, radius, fill=fill, outline=outline, width=width)


def bezier(
    start: tuple[float, float],
    control: tuple[float, float],
    end: tuple[float, float],
    progress: float,
) -> tuple[float, float]:
    inverse = 1 - progress
    x = inverse * inverse * start[0] + 2 * inverse * progress * control[0] + progress * progress * end[0]
    y = inverse * inverse * start[1] + 2 * inverse * progress * control[1] + progress * progress * end[1]
    return x, y


def path_points(start, control, end):
    return [bezier(start, control, end, step / 32) for step in range(33)]


def particle(draw, position, color, strength=1.0):
    x, y = position
    for radius, alpha in ((13, 0.12), (8, 0.22), (4, 1.0)):
        tint = blend((8, 18, 39), color, min(1, alpha * strength))
        draw.ellipse((x - radius, y - radius, x + radius, y + radius), fill=tint)


def draw_background(image: Image.Image):
    pixels = image.load()
    top = (7, 16, 35)
    bottom = (13, 26, 54)
    for y in range(HEIGHT):
        color = blend(top, bottom, y / HEIGHT)
        for x in range(WIDTH):
            pixels[x, y] = color


def render_frame(index: int) -> Image.Image:
    frame = Image.new("RGB", (WIDTH, HEIGHT))
    draw_background(frame)

    glow = Image.new("RGBA", frame.size, (0, 0, 0, 0))
    glow_draw = ImageDraw.Draw(glow)
    pulse = (math.sin(index / FRAMES * math.tau) + 1) / 2
    glow_draw.ellipse((465, 170, 735, 510), fill=(255, 112, 40, round(28 + pulse * 30)))
    glow = glow.filter(ImageFilter.GaussianBlur(38))
    frame = Image.alpha_composite(frame.convert("RGBA"), glow).convert("RGB")
    draw = ImageDraw.Draw(frame)

    # Subtle technical grid.
    for x in range(0, WIDTH, 40):
        draw.line((x, 0, x, HEIGHT), fill=(17, 34, 65), width=1)
    for y in range(0, HEIGHT, 40):
        draw.line((0, y, WIDTH, y), fill=(17, 34, 65), width=1)

    draw.text((52, 35), "SPECS IN", fill=(87, 208, 255), font=font(16, mono=True))
    draw.text((962, 35), "PRODUCTS OUT", fill=(124, 231, 185), font=font(16, mono=True))
    draw.text((600, 39), "SPEC PROCESSING PIPELINE", anchor="mm", fill=(137, 153, 180), font=font(15, mono=True))

    source_specs = [
        ("OpenAPI", "HTTP APIs", (64, 205, 255)),
        ("GraphQL", "typed graphs", (207, 107, 255)),
        ("AsyncAPI", "event APIs", (86, 225, 185)),
        ("OpenRPC", "RPC methods", (255, 177, 66)),
    ]
    source_centers = []
    for item, (name, subtitle, color) in enumerate(source_specs):
        y = 104 + item * 132
        box = (42, y, 278, y + 92)
        rounded_card(draw, box, (13, 30, 59), blend((47, 66, 99), color, 0.4))
        draw.rounded_rectangle((58, y + 20, 66, y + 72), 4, fill=color)
        draw.text((84, y + 20), name, fill=(242, 247, 255), font=font(25))
        draw.text((84, y + 56), subtitle, fill=(139, 158, 189), font=font(15))
        source_centers.append((278, y + 46))

    outputs = [
        ("MCP", "tools + events", (255, 126, 45)),
        ("CLI", "commands", (124, 231, 185)),
        ("Docs", "reference", (87, 208, 255)),
    ]
    output_centers = []
    for item, (name, subtitle, color) in enumerate(outputs):
        y = 151 + item * 153
        box = (922, y, 1158, y + 104)
        arrival = (index / FRAMES * 2.0 - item * 0.18) % 1.0
        highlight = max(0.0, 1.0 - abs(arrival - 0.92) * 10)
        fill = blend((13, 30, 59), (27, 55, 79), highlight)
        border = blend((47, 66, 99), color, 0.45 + highlight * 0.55)
        rounded_card(draw, box, fill, border, width=2 + round(highlight * 2))
        draw.text((952, y + 20), name, fill=(244, 248, 255), font=font(30))
        draw.text((952, y + 63), subtitle, fill=(142, 161, 191), font=font(15))
        output_centers.append((922, y + 52))

    forge_box = (424, 184, 776, 492)
    rounded_card(draw, forge_box, (19, 31, 54), (255, 119, 45), radius=28, width=3)
    draw.rounded_rectangle((452, 210, 748, 260), 13, fill=(255, 105, 35))
    draw.text((600, 235), "FORGE", anchor="mm", fill=(255, 255, 255), font=font(27, mono=True))
    draw.text((600, 280), "Parse", anchor="mm", fill=(247, 249, 255), font=font(20))
    draw.text((600, 308), "Lint", anchor="mm", fill=(247, 249, 255), font=font(20))
    draw.text((600, 336), "Versioning", anchor="mm", fill=(247, 249, 255), font=font(20))
    draw.text((600, 364), "Generate", anchor="mm", fill=(247, 249, 255), font=font(20))
    draw.text((600, 392), "Verify", anchor="mm", fill=(247, 249, 255), font=font(20))
    draw.text((600, 420), "Deploy", anchor="mm", fill=(247, 249, 255), font=font(20))

    # Curved routes sit behind the moving particles but above the cards.
    forge_input = (424, 338)
    for item, start in enumerate(source_centers):
        control = (354, start[1])
        color = source_specs[item][2]
        draw.line(path_points(start, control, forge_input), fill=blend((30, 48, 77), color, 0.32), width=3)
        for offset in (0.0, 0.34, 0.68):
            progress = (index / FRAMES * 1.7 + offset + item * 0.11) % 1.0
            particle(draw, bezier(start, control, forge_input, progress), color, 0.8)

    forge_output = (776, 338)
    for item, end in enumerate(output_centers):
        control = (852, end[1])
        color = outputs[item][2]
        draw.line(path_points(forge_output, control, end), fill=blend((30, 48, 77), color, 0.35), width=3)
        for offset in (0.0, 0.36, 0.72):
            progress = (index / FRAMES * 1.5 + offset + item * 0.13) % 1.0
            particle(draw, bezier(forge_output, control, end, progress), color)

    return frame


def main():
    frames = [render_frame(index) for index in range(FRAMES)]
    frames[0].save(
        HERE / "forge-flow-v5.gif",
        save_all=True,
        append_images=frames[1:],
        duration=FRAME_DURATION_MS,
        loop=0,
        disposal=2,
        optimize=True,
    )


if __name__ == "__main__":
    main()
