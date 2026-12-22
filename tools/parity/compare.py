#!/usr/bin/env python3
"""Compares two capture directories made by capture.js.

    tools/parity/compare.py <baseline dir> <candidate dir> [<diff image dir>]
"""
import collections, json, pathlib, re, sys

import numpy
from PIL import Image

base, cand = map(pathlib.Path, sys.argv[1:3])
diffs = pathlib.Path(sys.argv[3]) if len(sys.argv) > 3 else None
TOLERANCE = 1.0  # CSS pixels


def normalise_head(lines):
    out = []
    for line in lines:
        # Gatsby's runtime prefetches other pages' code and data.
        if line.startswith("link prefetch"):
            continue
        # Hashed asset names differ between builds; compare the source name.
        line = re.sub(r"/(static/\w+/\w+|_astro)/([^/.]+)[^ ]*\.(jpg|png|webp)", r"/asset/\2.\3", line)
        line = re.sub(r"\?v=\w+", "", line)
        out.append(line)
    return collections.Counter(out)


def normalise(field, value):
    """The same CSS, written differently by each build's minifier."""
    if field == "background":
        value = value.replace("linear-gradient(90deg, ", "linear-gradient(to right, ")
        value = re.sub(
            r"linear-gradient\(to top, (rgba\([^)]*\)), (rgba\([^)]*\))\)",
            r"linear-gradient(\2, \1)",
            value,
        )
    return value


def key(item):
    if "text" in item:
        return ("text", item["text"])
    return (item["tag"], item["name"], item["href"])


def item_differences(a, b):
    found = []
    groups = [collections.defaultdict(list), collections.defaultdict(list)]
    for group, items in zip(groups, (a, b)):
        for item in items:
            group[key(item)].append(item)
    for k in sorted(set(groups[0]) | set(groups[1]), key=str):
        left, right = (sorted(g.get(k, []), key=lambda i: (i["box"][1], i["box"][0])) for g in groups)
        if len(left) != len(right):
            found.append(f"{k}: appears {len(left)} times before, {len(right)} after")
        for x, y in zip(left, right):
            for field in sorted(set(x) | set(y)):
                before, after = normalise(field, x.get(field)), normalise(field, y.get(field))
                if field == "box":
                    if max(abs(p - q) for p, q in zip(before, after)) <= TOLERANCE:
                        continue
                elif before == after:
                    continue
                found.append(f"{k}: {field} {before!r} -> {after!r}")
    return found


def pixels(name, suffix):
    a = numpy.asarray(Image.open(base / f"{name}.{suffix}.png").convert("RGB"), dtype=numpy.int16)
    b = numpy.asarray(Image.open(cand / f"{name}.{suffix}.png").convert("RGB"), dtype=numpy.int16)
    if a.shape != b.shape:
        return 100.0, None
    changed = numpy.abs(a - b).max(axis=2) > 24
    if diffs and changed.any():
        picture = a.copy()
        picture[changed] = [255, 0, 255]
        diffs.mkdir(parents=True, exist_ok=True)
        Image.fromarray(numpy.hstack([a, b, picture]).astype(numpy.uint8)).save(diffs / f"{name}.{suffix}.png")
    return 100.0 * changed.mean(), a.shape


names = sorted(p.stem for p in base.glob("*.json"))
missing = [n for n in names if not (cand / f"{n}.json").exists()]
results, messages = [], collections.defaultdict(list)
for name in names:
    if name in missing:
        continue
    a = json.loads((base / f"{name}.json").read_text())
    b = json.loads((cand / f"{name}.json").read_text())
    problems = []
    before, after = normalise_head(a["head"]), normalise_head(b["head"])
    problems += [f"head only before: {line}" for line in before - after]
    problems += [f"head only after: {line}" for line in after - before]
    problems += item_differences(a["items"], b["items"])
    if a["size"] != b["size"]:
        problems.append(f"page size {a['size']} -> {b['size']}")
    for problem in problems:
        messages[problem].append(name)
    layout, _ = pixels(name, "layout")
    full, _ = pixels(name, "full")
    results.append((name, len(problems), layout, full))

print(f"{len(results)} views compared, {len(missing)} missing: {missing[:5]}")
print(f"  text, element and <head> identical: {sum(r[1] == 0 for r in results)}")
print(f"  pixel-identical with pictures hidden: {sum(r[2] == 0 for r in results)}")
print(f"  pictures shown, under 1% of pixels differ: {sum(r[3] < 1 for r in results)}")
print("\nMost common differences:")
for message, where in sorted(messages.items(), key=lambda m: -len(m[1]))[:40]:
    print(f"  {len(where):4} x {message[:220]}   e.g. {where[0]}")
print("\nLargest pixel differences (layout %, full %):")
for name, count, layout, full in sorted(results, key=lambda r: (-r[2], -r[3]))[:15]:
    print(f"  {layout:6.2f} {full:6.2f}  {count:4} issues  {name}")
