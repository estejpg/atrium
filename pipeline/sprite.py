#!/usr/bin/env python3
"""Draws Atrium's sprites from the grids below: one path a strip, sixteen pixels a frame, used as a mask so a theme colours it.

  python3 pipeline/sprite.py      writes static/sprite/lamp.svg and quill.svg
"""
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / 'static/sprite'

LAMP = """
................
................
................
................
................
................
................
..........##....
........######..
.##...########.#
..#############.
...###########..
.....########...
........##......
......######....
................""".strip('\n').split('\n')
FLAME = [  # rows 1 to 8, columns 0 to 4
    ".....|..#..|..#..|.##..|.###.|.#.#.|.###.|..#..",
    ".....|.....|..#..|..##.|.###.|.#.#.|.###.|..#..",
    "..#..|.....|..#..|.###.|.###.|.#.#.|.###.|..#..",
    ".....|.....|.#...|.##..|.###.|.#.#.|.###.|..#..",
]
QUILL = """
........##
.......###
......####
......###.
.....###..
.....##...
....#.....
...#......
..#.......
.#........
#.........""".strip('\n').split('\n')


def lamp():
    for f in FLAME:
        g = [list(r) for r in LAMP]
        for y, row in enumerate(f.split('|'), 1):
            for x, ch in enumerate(row):
                if ch == '#': g[y][x] = '#'
        yield g


def quill():
    for n in range(4):
        g = [['.'] * 16 for _ in range(16)]
        tip = 1 + n * 5 // 3
        for y, row in enumerate(QUILL):
            for x, ch in enumerate(row):
                if ch == '#' and tip + x < 16: g[y + 2][tip + x] = '#'
        for x in range(1, tip + 1 if n < 3 else 12): g[14][x] = '#'
        yield g


def strip(frames):
    d = []
    for n, g in enumerate(frames):
        for y, row in enumerate(g):
            x = 0
            while x < 16:
                if row[x] != '#': x += 1; continue
                a = x
                while x < 16 and row[x] == '#': x += 1
                d.append(f'M{n * 16 + a} {y}h{x - a}v1h-{x - a}z')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {16 * len(frames)} 16" width="{16 * len(frames)}" height="16" shape-rendering="crispEdges"><path d="{"".join(d)}"/></svg>\n'


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    for name, frames in (('lamp', list(lamp())), ('quill', list(quill()))):
        (OUT / f'{name}.svg').write_text(strip(frames))
        print(name, len(frames), 'frames')
        print('\n'.join('  '.join(''.join('█' if c == '#' else '·' for c in f[y]) for f in frames) for y in range(16)))
