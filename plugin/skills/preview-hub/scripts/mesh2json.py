#!/usr/bin/env python3
"""Convert STL or OBJ files to the mesh file the Preview hub can show.

    python3 mesh2json.py bracket.stl -o bracket.json
    python3 mesh2json.py base.stl arm.stl=#e2836a --unit mm -o assembly.json

Each input becomes one part, coloured separately. Parts keep their own coordinates, so export an
assembly with every part in its assembled position. Uses only the Python standard library.
"""
import argparse
import array
import base64
import json
import os
import re
import struct
import sys

MAX_TRIANGLES = 500_000  # beyond this, phones struggle to load the model
MAX_BYTES = 32 * 1024 * 1024  # the hub's limit for one file


def read_stl(data):
    """Yield the vertices of an STL file, three per triangle."""
    count = struct.unpack_from("<I", data, 80)[0] if len(data) >= 84 else -1
    if len(data) == 84 + 50 * count:
        for record in struct.iter_unpack("<12x9fH", data[84:]):
            yield record[0:3]
            yield record[3:6]
            yield record[6:9]
        return
    text = data.decode("ascii", "replace")
    if not text.lstrip().startswith("solid"):
        raise ValueError("not a valid STL file")
    for match in re.finditer(r"vertex\s+(\S+)\s+(\S+)\s+(\S+)", text):
        yield tuple(float(n) for n in match.groups())


def read_obj(data):
    """Yield the vertices of an OBJ file, three per triangle. Polygons are split into fans."""
    points = []
    for line in data.decode("utf-8", "replace").splitlines():
        words = line.split()
        if not words:
            continue
        if words[0] == "v":
            points.append(tuple(float(n) for n in words[1:4]))
        elif words[0] == "f":
            face = [int(w.split("/")[0]) for w in words[1:]]
            face = [points[i - 1] if i > 0 else points[i] for i in face]
            for k in range(1, len(face) - 1):
                yield face[0]
                yield face[k]
                yield face[k + 1]


READERS = {".stl": read_stl, ".obj": read_obj}


def pack(values):
    if sys.byteorder == "big":
        values.byteswap()
    return base64.b64encode(values.tobytes()).decode("ascii")


def read_part(spec):
    path, _, color = spec.partition("=")
    if color and not re.fullmatch(r"#[0-9a-fA-F]{6}", color):
        sys.exit(f"{spec}: write the colour as #rrggbb")
    name, extension = os.path.splitext(os.path.basename(path))
    reader = READERS.get(extension.lower())
    if not reader:
        sys.exit(f"{path}: only STL and OBJ are supported. Export the model to STL first.")
    with open(path, "rb") as file:
        data = file.read()

    ids, points, faces, corner = {}, array.array("f"), array.array("I"), []
    try:
        for point in reader(data):
            index = ids.setdefault(point, len(ids))
            if index * 3 == len(points):
                points.extend(point)
            corner.append(index)
            if len(corner) == 3:
                if len(set(corner)) == 3:  # drop triangles that collapsed to a line
                    faces.extend(corner)
                corner = []
    except (ValueError, IndexError, struct.error) as error:
        sys.exit(f"{path}: {error}")
    if not faces:
        sys.exit(f"{path}: no triangles found")

    low = [min(points[axis::3]) for axis in range(3)]
    high = [max(points[axis::3]) for axis in range(3)]
    part = {"name": name, "v": pack(points), "i": pack(faces)}
    if color:
        part["color"] = color
    return part, len(faces) // 3, low, high


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("files", nargs="+", metavar="FILE[=#rrggbb]")
    parser.add_argument("-o", "--output", required=True)
    parser.add_argument("--unit", default="mm", help="unit of the coordinates (default: mm)")
    parser.add_argument("--up", choices=["z", "y"], default="z", help="axis that points up (default: z, as in CAD)")
    args = parser.parse_args()

    parts, counts, lows, highs = zip(*(read_part(spec) for spec in args.files))
    triangles = sum(counts)
    if triangles > MAX_TRIANGLES:
        sys.exit(f"{triangles:,} triangles is too many for a phone (limit {MAX_TRIANGLES:,}). Simplify or re-export coarser.")
    size = [max(h[a] for h in highs) - min(l[a] for l in lows) for a in range(3)]
    if args.up == "y":
        size = [size[0], size[2], size[1]]

    mesh = {"format": "preview-mesh/1", "unit": args.unit, "up": args.up, "triangles": triangles, "size": size, "parts": parts}
    text = json.dumps(mesh, separators=(",", ":"))
    if len(text) > MAX_BYTES:
        sys.exit(f"The result is {len(text) / 1e6:.0f} MB, over the hub's 32 MB limit. Simplify the model.")
    with open(args.output, "w", encoding="ascii") as file:
        file.write(text)
    print(f"{args.output}: {len(parts)} part(s), {triangles:,} triangles, "
          f"{' x '.join(f'{n:.4g}' for n in size)} {args.unit}, {len(text) / 1e3:.0f} kB")


if __name__ == "__main__":
    main()
