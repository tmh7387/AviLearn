"""Build the flight overlay and the preview video from the Blender frames.

python compose_flight.py
 - flight/plane/*.png + flight/shadow/*.png -> flight/rgba/*.png (shadow tinted navy at 55 %, aircraft on top)
 - frames/bg0.png ... bg4.png (chart with 0..4 objectives filled) + rgba -> frames/preview/*.png
Then ffmpeg makes assets/a321-flight.webm (with alpha) and a-route-anim.mp4 (preview).
"""
import json, os
import numpy as np
from PIL import Image

D = os.path.dirname(os.path.abspath(__file__))
F = os.path.join(D, 'flight')
T = json.load(open(os.path.join(F, 'timing.json')))
FILL = 15  # frames (600 ms at 25 fps) for an objective to fill
os.makedirs(os.path.join(F, 'rgba'), exist_ok=True)
os.makedirs(os.path.join(D, 'frames', 'preview'), exist_ok=True)
bgs = [np.array(Image.open(os.path.join(D, 'frames', f'bg{i}.png')).convert('RGBA')).astype(float) for i in range(5)]

last = T['frames'] - 1
for f in range(T['frames'] + FILL):          # FILL extra frames so the last fill completes in the preview
    g = min(f, last)
    s = np.array(Image.open(os.path.join(F, 'shadow', f'f{g:04d}.png'))).astype(float)
    s[..., 3] = np.clip((s[..., 3] - 18) * 255 / 237, 0, 255) * 0.55
    s[..., :3] = (10, 26, 46)
    rgba = Image.alpha_composite(Image.fromarray(s.astype('uint8')), Image.open(os.path.join(F, 'plane', f'f{g:04d}.png')))
    if f <= last:
        rgba.save(os.path.join(F, 'rgba', f'f{f:04d}.png'))
    # chart state: crossfade from bg[n] to bg[n+1] over FILL frames after each crossing
    bg = bgs[0]
    for i, c in enumerate(T['cross']):
        if f >= c:
            k = min(1.0, (f - c + 1) / FILL)
            bg = bgs[i] * (1 - k) + bgs[i + 1] * k
    Image.alpha_composite(Image.fromarray(bg.astype('uint8')), rgba).convert('RGB').save(
        os.path.join(D, 'frames', 'preview', f'f{f:04d}.png'))
