"""
Generates the welcome-screen Lottie animations in assets/lottie/.

They are drawn from plain shapes in the app's palette (theme.ts), so there is
no third-party artwork or licence to track. Re-run after changing a colour or
timing:  python scripts/make-lottie.py
"""

import json
import math
import os

FR = 60
SIZE = 400
C = SIZE / 2

ACCENT = '#6a18a8'
ACCENT_LIGHT = '#a866e0'
ACCENT_SOFT = '#e8dcf5'
GOLD = '#f5b400'
GOLD_DARK = '#c98a00'
GREEN = '#10b981'
WHITE = '#ffffff'


def rgb(hex_color, alpha=1):
    h = hex_color.lstrip('#')
    return [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)] + [alpha]


def static(value):
    return {'a': 0, 'k': value}


def ease(dims):
    return (
        {'x': [0.42] * dims, 'y': [1] * dims},
        {'x': [0.58] * dims, 'y': [0] * dims},
    )


def animated(frames):
    """frames: list of (time, value[, hold]). Eased between keys; a hold key
    keeps its value until the next key, then jumps."""
    keys = []
    for i, frame in enumerate(frames):
        t, value = frame[0], frame[1]
        hold = len(frame) > 2 and frame[2]
        value = value if isinstance(value, list) else [value]
        key = {'t': t, 's': value}
        if hold:
            key['h'] = 1
        elif i < len(frames) - 1:
            i_, o_ = ease(len(value))
            key['i'] = i_
            key['o'] = o_
        keys.append(key)
    return {'a': 1, 'k': keys}


def animated_position(frames):
    keys = []
    for i, (t, value) in enumerate(frames):
        key = {'t': t, 's': value + [0]}
        if i < len(frames) - 1:
            key['i'] = {'x': 0.42, 'y': 1}
            key['o'] = {'x': 0.58, 'y': 0}
            key['to'] = [0, 0, 0]
            key['ti'] = [0, 0, 0]
        keys.append(key)
    return {'a': 1, 'k': keys}


def transform():
    return {
        'ty': 'tr',
        'p': static([0, 0]),
        'a': static([0, 0]),
        's': static([100, 100]),
        'r': static(0),
        'o': static(100),
    }


def ellipse(w, h=None, x=0, y=0):
    return {'ty': 'el', 'p': static([x, y]), 's': static([w, h if h is not None else w]), 'd': 1}


def rect(w, h, r=0, x=0, y=0):
    return {'ty': 'rc', 'p': static([x, y]), 's': static([w, h]), 'r': static(r), 'd': 1}


def path(points, closed=False):
    zero = [[0, 0] for _ in points]
    return {
        'ty': 'sh',
        'ks': static({'i': zero, 'o': zero, 'v': points, 'c': closed}),
    }


def fill(color, alpha=1):
    return {'ty': 'fl', 'c': static(rgb(color)), 'o': static(alpha * 100), 'r': 1}


def stroke(color, width, alpha=1):
    return {
        'ty': 'st',
        'c': static(rgb(color)),
        'o': static(alpha * 100),
        'w': static(width),
        'lc': 2,
        'lj': 2,
    }


def trim(end):
    return {'ty': 'tm', 's': static(0), 'e': end, 'o': static(0), 'm': 1}


def group(*items):
    return {'ty': 'gr', 'it': list(items) + [transform()]}


_index = [0]


def layer(name, shapes, op, position=None, scale=None, opacity=None, rotation=None):
    _index[0] += 1
    return {
        'ddd': 0,
        'ind': _index[0],
        'ty': 4,
        'nm': name,
        'sr': 1,
        'ks': {
            'o': opacity or static(100),
            'r': rotation or static(0),
            'p': position or static([C, C, 0]),
            'a': static([0, 0, 0]),
            's': scale or static([100, 100, 100]),
        },
        'ao': 0,
        'shapes': shapes,
        'ip': 0,
        'op': op,
        'st': 0,
        'bm': 0,
    }


def comp(name, op, layers):
    # Lottie draws the first layer on top, so callers list front to back.
    return {
        'v': '5.7.4',
        'fr': FR,
        'ip': 0,
        'op': op,
        'w': SIZE,
        'h': SIZE,
        'nm': name,
        'ddd': 0,
        'assets': [],
        'layers': layers,
    }


def mic():
    """A microphone with sound rings rippling outwards."""
    _index[0] = 0
    op = 150
    body = layer(
        'mic',
        [
            group(rect(78, 128, 39, 0, -38), fill(ACCENT)),
            group(rect(22, 54, 11, 0, -52), fill(ACCENT_LIGHT, 0.7)),
            group(
                path([[-62, 0], [-62, 22], [-40, 62], [0, 70], [40, 62], [62, 22], [62, 0]]),
                stroke(ACCENT, 12),
            ),
            group(rect(12, 40, 6, 0, 86), fill(ACCENT)),
            group(rect(86, 12, 6, 0, 108), fill(ACCENT)),
        ],
        op,
        scale=animated([(0, [100, 100, 100]), (75, [106, 106, 100]), (150, [100, 100, 100])]),
    )
    rings = []
    for i in range(3):
        start = i * 50
        rings.append(
            layer(
                f'ring{i}',
                [group(ellipse(150), stroke(ACCENT_LIGHT, 6))],
                op,
                scale=animated(
                    [(start, [100, 100, 100]), (start + 100, [240, 240, 100])]
                    if start + 100 <= op
                    else [(0, [170, 170, 100]), (start + 100 - op, [240, 240, 100], True),
                          (start, [100, 100, 100]), (op, [170, 170, 100])]
                ),
                opacity=animated(
                    [(start, 90), (start + 100, 0)]
                    if start + 100 <= op
                    else [(0, 45), (start + 100 - op, 0, True), (start, 90), (op, 45)]
                ),
            )
        )
    disc = layer('disc', [group(ellipse(250), fill(ACCENT_SOFT))], op)
    return comp('record', op, [body] + rings + [disc])


def wave():
    """A voice waveform whose bars rise and fall, with a check badge."""
    _index[0] = 0
    op = 120
    bars = []
    heights = [60, 110, 160, 200, 160, 110, 60]
    for i, h in enumerate(heights):
        x = (i - 3) * 40
        phase = i * 12
        low, high = 35, 100
        frames = sorted(
            {
                (phase % op, high),
                ((phase + 30) % op, low),
                ((phase + 60) % op, high),
                ((phase + 90) % op, low),
            }
        )
        # Make the loop seamless: frame 0 and frame op carry the same value.
        first_value = frames[0][1] if frames[0][0] == 0 else None
        if first_value is None:
            first_value = low if frames[0][1] == high else high
            frames.insert(0, (0, first_value))
        frames.append((op, first_value))
        bars.append(
            layer(
                f'bar{i}',
                [group(rect(24, h, 12), fill(ACCENT if i % 2 else ACCENT_LIGHT))],
                op,
                position=static([C + x, C, 0]),
                scale=animated([(t, [100, v, 100]) for t, v in frames]),
            )
        )
    badge = layer(
        'badge',
        [
            group(
                path([[-16, 0], [-4, 12], [18, -12]]),
                stroke(WHITE, 8),
            ),
            group(ellipse(64), fill(GREEN)),
        ],
        op,
        position=static([C + 112, C - 112, 0]),
        scale=animated([(0, [92, 92, 100]), (60, [108, 108, 100]), (120, [92, 92, 100])]),
    )
    disc = layer('disc', [group(ellipse(330), fill(ACCENT_SOFT))], op)
    return comp('validate', op, [badge] + bars + [disc])


def coins():
    """Dial coins dropping onto a stack, one after another."""
    _index[0] = 0
    op = 150
    layers = []

    def coin(name, top_y, rest_y, start):
        shapes = [
            group(rect(10, 36, 5), fill(GOLD_DARK)),
            group(ellipse(70), stroke(GOLD_DARK, 6)),
            group(ellipse(100), fill(GOLD)),
        ]
        frames = [(0, [C, top_y]), (start, [C, top_y]), (start + 30, [C, rest_y + 6]),
                  (start + 40, [C, rest_y - 10]), (start + 50, [C, rest_y]), (130, [C, rest_y]),
                  (op, [C, top_y])]
        opacity = animated([(0, 0), (start, 0), (start + 8, 100), (130, 100), (op, 0)])
        return layer(name, shapes, op, position=animated_position(frames), opacity=opacity)

    layers.append(coin('coin3', -60, C - 30, 60))
    layers.append(coin('coin2', -60, C + 10, 30))
    layers.append(coin('coin1', -60, C + 50, 0))
    sparkle = layer(
        'sparkle',
        [group(path([[0, -22], [6, -6], [22, 0], [6, 6], [0, 22], [-6, 6], [-22, 0], [-6, -6]],
                    closed=True), fill(GOLD))],
        op,
        position=static([C + 96, C - 70, 0]),
        scale=animated([(0, [0, 0, 100]), (95, [0, 0, 100]), (110, [120, 120, 100]),
                        (130, [0, 0, 100]), (op, [0, 0, 100])]),
        rotation=animated([(0, 0), (op, 90)]),
    )
    disc = layer('disc', [group(ellipse(300), fill(ACCENT_SOFT))], op)
    return comp('earn', op, [sparkle] + layers + [disc])


def check():
    """A circle that pops in, a check that draws itself, and a burst of dots."""
    _index[0] = 0
    op = 150
    tick = layer(
        'tick',
        [group(path([[-44, 2], [-12, 34], [48, -30]]), stroke(WHITE, 18), trim(
            animated([(0, 0), (30, 0), (60, 100), (130, 100), (op, 0)])))],
        op,
    )
    circle = layer(
        'circle',
        [group(ellipse(180), fill(ACCENT))],
        op,
        scale=animated([(0, [0, 0, 100]), (24, [112, 112, 100]), (36, [100, 100, 100]),
                        (130, [100, 100, 100]), (op, [0, 0, 100])]),
    )
    dots = []
    for i in range(8):
        angle = i * math.pi / 4
        end = [C + math.cos(angle) * 150, C + math.sin(angle) * 150]
        mid = [C + math.cos(angle) * 110, C + math.sin(angle) * 110]
        color = [ACCENT_LIGHT, GOLD, GREEN, ACCENT][i % 4]
        dots.append(
            layer(
                f'dot{i}',
                [group(ellipse(18), fill(color))],
                op,
                position=animated_position([(0, [C, C]), (30, [C, C]), (55, mid), (80, end),
                                            (op, end)]),
                opacity=animated([(0, 0), (30, 0), (38, 100), (80, 0), (op, 0)]),
            )
        )
    disc = layer('disc', [group(ellipse(300), fill(ACCENT_SOFT))], op)
    return comp('ready', op, [tick, circle] + dots + [disc])


def main():
    out = os.path.join(os.path.dirname(__file__), '..', 'assets', 'lottie')
    os.makedirs(out, exist_ok=True)
    for name, build in [('record', mic), ('validate', wave), ('earn', coins), ('ready', check)]:
        with open(os.path.join(out, f'{name}.json'), 'w', encoding='utf-8', newline='\n') as f:
            json.dump(build(), f, separators=(',', ':'))
        print('wrote', name)


if __name__ == '__main__':
    main()
