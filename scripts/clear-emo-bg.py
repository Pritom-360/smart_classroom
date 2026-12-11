import numpy as np
from PIL import Image

src = r"assets/images/EMO_ChatBot.gif"
dst = r"assets/images/EMO_ChatBot_clear.gif"
im = Image.open(src)
frames = []
duration = im.info.get("duration", 80)
n = getattr(im, "n_frames", 1)

for i in range(n):
    im.seek(i)
    arr = np.array(im.convert("RGBA"))
    white = (arr[:, :, 0] > 242) & (arr[:, :, 1] > 242) & (arr[:, :, 2] > 242)
    arr[white, 3] = 0
    frames.append(Image.fromarray(arr, "RGBA"))

# Crop to the pixels that are actually the icon
minx, miny, maxx, maxy = frames[0].size[0], frames[0].size[1], 0, 0
for frame in frames:
    alpha = frame.getchannel("A")
    bbox = alpha.getbbox()
    if not bbox:
        continue
    minx, miny = min(minx, bbox[0]), min(miny, bbox[1])
    maxx, maxy = max(maxx, bbox[2]), max(maxy, bbox[3])
pad = 8
minx, miny = max(0, minx - pad), max(0, miny - pad)
maxx, maxy = min(frames[0].size[0], maxx + pad), min(frames[0].size[1], maxy + pad)

out = []
for frame in frames:
    cropped = frame.crop((minx, miny, maxx, maxy))
    cropped.thumbnail((220, 220), Image.Resampling.LANCZOS)
    alpha = cropped.getchannel("A")
    pal = cropped.convert("RGB").quantize(colors=255, method=Image.Quantize.MEDIANCUT)
    mask = Image.eval(alpha, lambda v: 255 if v < 16 else 0)
    pal.paste(255, mask)
    out.append(pal)

out[0].save(
    dst,
    save_all=True,
    append_images=out[1:],
    duration=duration,
    loop=0,
    disposal=2,
    transparency=255,
    optimize=True,
)
print(dst, out[0].size, len(out))
