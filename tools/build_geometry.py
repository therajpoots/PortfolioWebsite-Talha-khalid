"""Builds the anatomy used by the film from BodyParts3D, a real anatomical atlas.

    pip install numpy scipy scikit-image fast-simplification
    python tools/build_geometry.py

Writes public/film/heart.bin, coronaries.bin, brain.bin, carotid.json, hand.bin with its joints in
hand.json, and airways.json.

Source: BodyParts3D, (c) The Database Center for Life Science, licensed under
CC Attribution 4.0 International. https://dbarchive.biosciencedbc.jp/en/bodyparts3d/

How the heart is made: the atlas holds the blood pools of the four chambers but not the outer
muscle, so the epicardium is an offset contour of the pools (9 mm for the left ventricle, 3.4 mm
for the right). The atlas' own coronary arteries land within 0.2 mm (median) of that surface.
The great vessels are tubes along centre lines traced from the atlas.

All coordinates leave this script in millimetres on three.js axes (x = patient's left,
y = up, z = towards the viewer), with the heart at the origin. The brain and the carotid
artery keep their true position above it.
"""

from __future__ import annotations

import gzip
import io
import json
import struct
import urllib.request
import zipfile
from pathlib import Path

import fast_simplification
import numpy as np
from scipy import ndimage
from scipy.interpolate import CubicSpline
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components, dijkstra
from scipy.spatial import cKDTree
from skimage import measure, morphology

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "public" / "film"
CACHE = ROOT / "tools" / ".cache"
SOURCE = "https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/"
ARCHIVES = ("partof_BP3D_4.0_obj_99.zip", "isa_BP3D_4.0_obj_99.zip")

HEART_CENTRE = np.array([18.8, 1219.3, 128.9])
BRAIN_CENTRE = np.array([-19.4, 328.2, -49.3])  # relative to the heart

LV_WALL, RV_WALL = 9.0, 3.4

rng = np.random.default_rng(7)


# --------------------------------------------------------------------------- atlas access


class RangeFile(io.RawIOBase):
    """A remote file read through HTTP range requests, so single meshes can be taken from a zip."""

    def __init__(self, url: str, block: int = 1 << 18) -> None:
        self.url, self.block, self.position, self.blocks = url, block, 0, {}
        with self._open("bytes=0-0") as response:
            self.size = int(response.headers["Content-Range"].split("/")[-1])

    def _open(self, byte_range: str):
        request = urllib.request.Request(self.url, headers={"Range": byte_range})
        return urllib.request.urlopen(request, timeout=90)

    def seekable(self) -> bool:
        return True

    def readable(self) -> bool:
        return True

    def tell(self) -> int:
        return self.position

    def seek(self, offset: int, whence: int = 0) -> int:
        self.position = {0: 0, 1: self.position, 2: self.size}[whence] + offset
        return self.position

    def readinto(self, buffer) -> int:
        wanted, done = min(len(buffer), self.size - self.position), 0
        while done < wanted:
            index, inner = divmod(self.position, self.block)
            if index not in self.blocks:
                last = min(self.size, (index + 1) * self.block) - 1
                with self._open(f"bytes={index * self.block}-{last}") as response:
                    self.blocks[index] = response.read()
            chunk = self.blocks[index][inner : inner + wanted - done]
            buffer[done : done + len(chunk)] = chunk
            done += len(chunk)
            self.position += len(chunk)
        return done


class Atlas:
    def __init__(self) -> None:
        CACHE.mkdir(parents=True, exist_ok=True)
        self.meshes: dict[str, tuple[np.ndarray, np.ndarray]] = {}
        self.remote: list[tuple[zipfile.ZipFile, dict[str, str]]] = []
        self.elements: dict[str, list[str]] = {}
        table = self._cached("partof_element_parts.txt").decode("utf-8")
        for line in table.splitlines()[1:]:
            _, name, element = line.split("\t")
            self.elements.setdefault(name, []).append(element)

    def _cached(self, name: str) -> bytes:
        path = CACHE / name
        if not path.exists():
            with urllib.request.urlopen(SOURCE + name, timeout=90) as response:
                path.write_bytes(response.read())
        return path.read_bytes()

    def _object(self, element: str) -> bytes:
        path = CACHE / f"{element}.obj"
        if not path.exists():
            if not self.remote:
                for archive in ARCHIVES:
                    handle = zipfile.ZipFile(io.BufferedReader(RangeFile(SOURCE + archive), 1 << 18))
                    self.remote.append((handle, {Path(n).stem: n for n in handle.namelist() if n.endswith(".obj")}))
            for handle, members in self.remote:
                if element in members:
                    path.write_bytes(handle.read(members[element]))
                    break
            else:
                raise KeyError(element)
        return path.read_bytes()

    def mesh(self, element: str) -> tuple[np.ndarray, np.ndarray]:
        """Vertices (mm, three.js axes, heart at the origin) and triangles of one element."""
        if element not in self.meshes:
            vertices, faces = [], []
            for line in self._object(element).splitlines():
                if line.startswith(b"v "):
                    x, y, z = map(float, line.split()[1:4])
                    vertices.append((x, z, -y))
                elif line.startswith(b"f "):
                    corners = [int(token.split(b"/")[0]) - 1 for token in line.split()[1:]]
                    faces.extend((corners[0], corners[i], corners[i + 1]) for i in range(1, len(corners) - 1))
            self.meshes[element] = (np.array(vertices) - HEART_CENTRE, np.array(faces, dtype=np.int64))
        return self.meshes[element]

    def merged(self, elements: list[str]) -> tuple[np.ndarray, np.ndarray]:
        vertices, faces, offset = [], [], 0
        for element in elements:
            v, f = self.mesh(element)
            vertices.append(v)
            faces.append(f + offset)
            offset += len(v)
        return np.vstack(vertices), np.vstack(faces)


# --------------------------------------------------------------------------- mesh helpers


def unit(vectors: np.ndarray) -> np.ndarray:
    return vectors / np.maximum(np.linalg.norm(vectors, axis=-1, keepdims=True), 1e-12)


def sample_surface(vertices: np.ndarray, faces: np.ndarray, spacing: float) -> np.ndarray:
    a, b, c = (vertices[faces[:, i]] for i in range(3))
    area = 0.5 * np.linalg.norm(np.cross(b - a, c - a), axis=1)
    count = max(1, int(area.sum() / spacing**2))
    pick = rng.choice(len(faces), size=count, p=area / area.sum())
    u, w = rng.random(count), rng.random(count)
    flip = u + w > 1
    u[flip], w[flip] = 1 - u[flip], 1 - w[flip]
    return a[pick] + u[:, None] * (b - a)[pick] + w[:, None] * (c - a)[pick]


def weld(vertices: np.ndarray, faces: np.ndarray, tolerance: float = 1e-3) -> tuple[np.ndarray, np.ndarray]:
    key = np.round(vertices / tolerance).astype(np.int64)
    _, first, inverse = np.unique(key, axis=0, return_index=True, return_inverse=True)
    welded = inverse.reshape(-1)[faces]
    good = (welded[:, 0] != welded[:, 1]) & (welded[:, 1] != welded[:, 2]) & (welded[:, 0] != welded[:, 2])
    return vertices[first], welded[good]


def edge_graph(vertices: np.ndarray, faces: np.ndarray, weighted: bool = True):
    edges = np.unique(np.sort(np.vstack([faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]]]), axis=1), axis=0)
    length = np.linalg.norm(vertices[edges[:, 0]] - vertices[edges[:, 1]], axis=1) if weighted else np.ones(len(edges))
    graph = coo_matrix((length, (edges[:, 0], edges[:, 1])), shape=(len(vertices),) * 2).tocsr()
    return graph + graph.T


def largest_component(vertices: np.ndarray, faces: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    _, label = connected_components(edge_graph(vertices, faces, weighted=False), directed=False)
    keep = faces[label[faces[:, 0]] == np.bincount(label[faces[:, 0]]).argmax()]
    used, remapped = np.unique(keep, return_inverse=True)
    return vertices[used], remapped.reshape(-1, 3)


def outward(vertices: np.ndarray, faces: np.ndarray) -> np.ndarray:
    a, b, c = (vertices[faces[:, i]] for i in range(3))
    return faces if np.einsum("ij,ij->i", a, np.cross(b, c)).sum() > 0 else faces[:, ::-1]


def decimate(vertices: np.ndarray, faces: np.ndarray, target: int) -> tuple[np.ndarray, np.ndarray]:
    v, f = fast_simplification.simplify(
        vertices.astype(np.float32), faces.astype(np.int32), target_reduction=float(max(0.0, 1 - target / len(faces)))
    )
    v, f = weld(v.astype(np.float64), f.astype(np.int64))
    return v, outward(v, f)


def vertex_normals(vertices: np.ndarray, faces: np.ndarray) -> np.ndarray:
    a, b, c = (vertices[faces[:, i]] for i in range(3))
    normals = np.zeros_like(vertices)
    for corner in range(3):
        np.add.at(normals, faces[:, corner], np.cross(b - a, c - a))
    return unit(normals)


def smooth_min(a, b, k: float):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0.0, 1.0)
    return b * (1 - h) + a * h - k * h * (1 - h)


def smoothstep(low: float, high: float, value: np.ndarray) -> np.ndarray:
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


class Grid:
    """A voxel box that turns closed surfaces into signed distance fields."""

    def __init__(self, low, high, step: float) -> None:
        self.low, self.step = np.asarray(low, float), step
        self.shape = np.ceil((np.asarray(high, float) - self.low) / step).astype(int) + 1
        self.axes = [self.low[i] + step * np.arange(self.shape[i]) for i in range(3)]

    def solid(self, vertices: np.ndarray, faces: np.ndarray, spacing: float, seal: int) -> np.ndarray:
        index = np.round((sample_surface(vertices, faces, spacing) - self.low) / self.step).astype(int)
        index = index[np.all((index >= 0) & (index < self.shape), axis=1)]
        shell = np.zeros(self.shape, dtype=bool)
        shell[tuple(index.T)] = True
        cross = ndimage.generate_binary_structure(3, 1)
        sealed = np.pad(ndimage.binary_dilation(shell, cross, iterations=seal), 1)
        label, _ = ndimage.label(~sealed)
        filled = (label != label[0, 0, 0])[1:-1, 1:-1, 1:-1]
        return ndimage.binary_erosion(filled, cross, iterations=seal, border_value=1) | shell

    def distance(self, solid: np.ndarray) -> np.ndarray:
        outside = ndimage.distance_transform_edt(~solid)
        inside = ndimage.distance_transform_edt(solid)
        return ((outside - inside) * self.step).astype(np.float32)

    def at(self, field: np.ndarray, points: np.ndarray) -> np.ndarray:
        return ndimage.map_coordinates(field, ((points - self.low) / self.step).T, order=1, mode="nearest")

    def gradient(self, field: np.ndarray, points: np.ndarray) -> np.ndarray:
        parts = np.gradient(ndimage.gaussian_filter(field, 0.8), self.step)
        return unit(np.stack([self.at(part, points) for part in parts], axis=1))

    def tube(self, rows, margin: float = 16.0) -> np.ndarray:
        """Vessel along a cubic centre line of (x, y, z, radius), cut square at both ends."""
        rows = np.asarray(rows, float)
        chord = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(rows[:, :3], axis=0), axis=1))])
        samples = CubicSpline(chord, rows, bc_type="natural")(np.linspace(0, chord[-1], int(chord[-1] / 0.5) + 8))
        centre, radius = samples[:, :3], samples[:, 3]
        low = np.floor((centre.min(0) - radius.max() - margin - self.low) / self.step).astype(int).clip(0, self.shape - 1)
        high = (np.ceil((centre.max(0) + radius.max() + margin - self.low) / self.step).astype(int) + 1).clip(1, self.shape)
        box = np.meshgrid(*(self.axes[i][low[i] : high[i]] for i in range(3)), indexing="ij")
        points = np.stack([axis.ravel() for axis in box], axis=1)
        distance, nearest = cKDTree(centre).query(points, workers=-1)
        value = distance - radius[nearest]
        for end, inner in ((0, 1), (-1, -2)):
            value = np.maximum(value, (points - centre[end]) @ unit(centre[end] - centre[inner]))
        field = np.full(self.shape, 60.0, dtype=np.float32)
        field[tuple(slice(low[i], high[i]) for i in range(3))] = value.reshape(box[0].shape)
        return field

    def surface(self, field: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        v, f, _, _ = measure.marching_cubes(field, 0.0, spacing=(self.step,) * 3)
        return largest_component(v + self.low, f)

    def openness(self, field: np.ndarray, points: np.ndarray, normals: np.ndarray, reach=(2.5, 5.0, 9.0)) -> np.ndarray:
        """Ambient light from the distance field: 1 on open surfaces, lower in folds."""
        total = np.zeros(len(points))
        for distance in reach:
            total += np.clip(self.at(field, points + normals * distance) / distance, 0, 1)
        return total / len(reach)


# --------------------------------------------------------------------------- packing


def cache_friendly(faces: np.ndarray, vertex_count: int) -> np.ndarray:
    """Forsyth's linear-speed triangle order: neighbours stay together, so deltas stay small."""
    size = 32
    use: list[list[int]] = [[] for _ in range(vertex_count)]
    for index, face in enumerate(faces.tolist()):
        for vertex in face:
            use[vertex].append(index)
    remaining = np.array([len(u) for u in use])
    position = np.full(vertex_count, -1)

    def score(vertex: int) -> float:
        if remaining[vertex] == 0:
            return -1.0
        place = position[vertex]
        value = 0.0 if place < 0 else 0.75 if place < 3 else (1 - (place - 3) / (size - 3)) ** 1.5
        return value + 2.0 * remaining[vertex] ** -0.5

    scores = [score(v) for v in range(vertex_count)]
    triangle = [sum(scores[v] for v in face) for face in faces.tolist()]
    done = np.zeros(len(faces), dtype=bool)
    cache: list[int] = []
    order, cursor, best = [], 0, int(np.argmax(triangle))
    faces_list = faces.tolist()
    while len(order) < len(faces):
        if best < 0:
            while done[cursor]:
                cursor += 1
            best = cursor
        done[best] = True
        order.append(best)
        for vertex in faces_list[best]:
            use[vertex].remove(best)
            remaining[vertex] -= 1
            if vertex in cache:
                cache.remove(vertex)
            cache.insert(0, vertex)
        for vertex in cache[size:]:
            position[vertex] = -1
            scores[vertex] = score(vertex)
        cache = cache[:size]
        for place, vertex in enumerate(cache):
            position[vertex] = place
            scores[vertex] = score(vertex)
        best, best_score = -1, -1.0
        for vertex in cache:
            for index in use[vertex]:
                value = sum(scores[v] for v in faces_list[index])
                if value > best_score:
                    best, best_score = index, value
    return faces[np.array(order)]


def octahedral(normals: np.ndarray) -> np.ndarray:
    flat = normals[:, :2] / np.abs(normals).sum(1, keepdims=True)
    folded = (1 - np.abs(flat[:, ::-1])) * np.where(flat >= 0, 1.0, -1.0)
    return np.where(normals[:, 2:3] >= 0, flat, folded)


def zigzag(values: np.ndarray) -> np.ndarray:
    return np.where(values >= 0, values * 2, -values * 2 - 1)


def pack(path: Path, vertices: np.ndarray, faces: np.ndarray, normals: np.ndarray, extras: list[np.ndarray]) -> None:
    """Quantised, delta-coded and gzipped. Read back by src/film/geometry.js."""
    faces = cache_friendly(faces, len(vertices))
    order, seen = [], {}
    renumbered = np.empty_like(faces)
    for row, face in enumerate(faces.tolist()):
        for column, vertex in enumerate(face):
            if vertex not in seen:
                seen[vertex] = len(order)
                order.append(vertex)
            renumbered[row, column] = seen[vertex]
    vertices, normals = vertices[order], normals[order]
    extras = [extra[order] for extra in extras]

    flat, coded, highest = renumbered.ravel(), [], 0
    for index in flat.tolist():
        coded.append(highest - index)
        if index == highest:
            highest += 1
    coded = np.array(coded)

    low = vertices.min(0)
    scale = float((vertices.max(0) - low).max() / 4095)
    quantised = np.round((vertices - low) / scale).astype(np.int64)
    direction = np.round(octahedral(normals) * 127).astype(np.int64)

    streams = []
    for values in [coded, *(zigzag(np.diff(quantised[:, axis], prepend=0)) for axis in range(3))]:
        streams += [(values & 255).astype(np.uint8), (values >> 8).astype(np.uint8)]
    for axis in range(2):
        streams.append((np.diff(direction[:, axis], prepend=0) & 255).astype(np.uint8))
    for extra in extras:
        level = np.round(np.clip(extra, 0, 1) * 255).astype(np.int64)
        streams.append((np.diff(level, prepend=0) & 255).astype(np.uint8))

    header = struct.pack("<4sIII4f", b"RTK1", len(vertices), len(flat), len(extras), *low, scale)
    payload = gzip.compress(header + b"".join(s.tobytes() for s in streams), 9, mtime=0)
    path.write_bytes(payload)
    print(f"{path.name:18s} {len(vertices):6d} vertices {len(faces):6d} triangles {len(payload) / 1024:7.1f} KB")


# --------------------------------------------------------------------------- the heart

# Centre lines traced from the atlas: x, y, z, radius in mm.
VESSELS = {
    "aorta": [
        (-1.5, 14, -10.5, 11.5), (-2.8, 24, -9.8, 12.6), (-4.4, 30, -8.8, 13.0), (-7.2, 37, -7.0, 12.9),
        (-10.0, 47, -4.6, 12.6), (-12.6, 55, -3.4, 12.4), (-13.6, 63, -3.2, 12.3), (-12.7, 71, -4.6, 12.2),
        (-10.6, 77.6, -8, 12.2), (-7.2, 83.6, -14, 12.0), (-4.2, 87, -20.5, 11.8), (-2.0, 88.9, -27, 11.5),
        (-0.4, 89.0, -33, 11.3), (1.4, 87.7, -39.6, 11.1), (3.0, 85.6, -46, 10.9), (4.2, 81.6, -53, 10.6),
        (4.4, 76.4, -59.4, 10.4), (4.0, 69, -64.4, 10.3), (3.6, 60, -67.2, 10.3), (3.2, 50, -68.4, 10.3),
    ],
    "brachiocephalic": [
        (-6.4, 80, -18.4, 6.8), (-7.2, 88, -17.6, 6.4), (-8.6, 94, -16.6, 6.1), (-11.6, 100, -15.8, 6.0),
        (-16.4, 105, -15.8, 5.9), (-22, 109.4, -16.9, 5.7),
    ],
    "left_common_carotid": [
        (-2.6, 82, -29.6, 4.9), (-2.2, 92, -28.8, 4.5), (-2.4, 101, -28.0, 4.3), (-3.3, 110, -27.5, 4.2),
        (-3.5, 119, -26.3, 4.2),
    ],
    "left_subclavian": [
        (1.6, 80, -41.5, 5.4), (3.0, 90, -40.6, 5.0), (5.8, 98, -38.8, 4.8), (10.4, 105.6, -36.4, 4.6),
        (16.6, 111.4, -33.8, 4.5),
    ],
    "pulmonary_trunk": [
        (15.5, 34, 17.5, 11.5), (13.6, 40, 14.4, 12.8), (10.6, 46.5, 10.6, 13.9), (9.0, 53, 6.4, 14.4),
        (9.0, 59, 1.6, 13.8), (10.0, 62, -5.5, 12.9), (11.8, 62.4, -14.5, 12.4), (13.9, 62.3, -23, 12.0),
        (16.2, 61.8, -32, 11.6), (18.9, 60.2, -40.6, 11.1), (22.8, 57.4, -47.4, 10.7), (27, 53.6, -53, 10.2),
        (31.6, 49, -57.6, 9.8),
    ],
    "right_pulmonary_artery": [
        (9, 62, -8, 11.4), (3, 62.6, -16.5, 11.6), (-3, 61.4, -21.5, 11.6), (-10, 59.6, -27.6, 11.4),
        (-18, 56.7, -31.7, 11.2), (-26, 54.1, -33.8, 10.9), (-34, 51.7, -34.6, 10.4), (-42, 49.6, -35.4, 9.8),
        (-50, 46.4, -37.6, 9.4),
    ],
    "superior_vena_cava": [
        (-33.6, 42, -14.6, 11.0), (-34.2, 54, -14.2, 11.0), (-34.3, 64.5, -13.6, 11.0), (-34.4, 74, -13, 10.7),
        (-34.3, 85, -12.2, 10.3),
    ],
    "inferior_vena_cava": [
        (-32.5, -16, -13.6, 12.6), (-34.0, -28, -13.8, 11.9), (-34.2, -38, -13.9, 11.5), (-34.1, -50, -13.8, 11.3),
    ],
    "left_superior_pulmonary_vein": [
        (14, 33, -44, 6.4), (19.5, 35.4, -42.2, 5.6), (24.5, 37.4, -39.6, 5.4), (29.4, 41.6, -36, 5.3),
        (34.6, 47.4, -33, 5.0),
    ],
    "left_inferior_pulmonary_vein": [
        (12, 12.4, -54, 6.0), (20, 12, -54.4, 5.4), (29, 10.4, -52, 5.0), (37, 6.8, -48.4, 4.7), (45, 2.2, -44.4, 4.4),
    ],
    "right_superior_pulmonary_vein": [
        (-28, 20, -36, 6.4), (-36, 21, -36.4, 5.6), (-43, 24, -35.4, 5.3), (-49.5, 30, -32, 5.0),
    ],
    "right_inferior_pulmonary_vein": [
        (-26, 4, -42, 6.2), (-35, 2.4, -43.6, 5.5), (-43, -1.0, -44.6, 5.1), (-50.5, -6, -45, 4.8),
    ],
}

# Activation in milliseconds. The sinus node fires the atria; the ventricles break through on the
# front of the right ventricle and near the left apex, and finish at the back of the base.
# An ectopic beat starts at the side of the left ventricle and creeps from cell to cell.
SINUS_NODE = (-43, 46, -6)
BREAKTHROUGH = [((4, -12, 48), 20.0), ((44, -16, 30), 28.0)]
ECTOPIC_FOCUS = (56, -10, 0)
ATRIAL_SPEED, VENTRICULAR_SPEED, ECTOPIC_SPEED = 1.05, 1.30, 0.72  # mm per ms
ACTIVATION_SPAN = 200.0


def build_heart(atlas: Atlas) -> tuple[Grid, np.ndarray, dict]:
    grid = Grid((-80, -68, -86), (90, 126, 62), 0.8)
    pool = {"lv": ["FJ2422"], "rv": ["FJ2423"], "la": ["FJ2438", "FJ2425"], "ra": ["FJ2439", "FJ2424"]}
    chamber = {}
    for name, elements in pool.items():
        v, f = atlas.merged(elements)
        chamber[name] = grid.distance(grid.solid(v, f, 0.4, seal=2))
    chamber["lv"] = ndimage.gaussian_filter(chamber["lv"] - LV_WALL, 2.4)
    chamber["rv"] = ndimage.gaussian_filter(chamber["rv"] - RV_WALL, 2.4)
    chamber["la"] = ndimage.gaussian_filter(chamber["la"], 1.8)
    chamber["ra"] = ndimage.gaussian_filter(chamber["ra"], 1.8)
    vessel = {name: grid.tube(rows) for name, rows in VESSELS.items()}

    arteries = vessel["aorta"]
    for name in ("brachiocephalic", "left_common_carotid", "left_subclavian"):
        arteries = smooth_min(arteries, vessel[name], 3.0)
    pulmonary = smooth_min(vessel["pulmonary_trunk"], vessel["right_pulmonary_artery"], 4.0)
    cavae = np.minimum(vessel["superior_vena_cava"], vessel["inferior_vena_cava"])
    pulmonary_veins = np.minimum.reduce([field for name, field in vessel.items() if name.endswith("pulmonary_vein")])

    field = smooth_min(smooth_min(chamber["lv"], chamber["rv"], 6.0), pulmonary, 6.0)
    field = smooth_min(field, smooth_min(chamber["la"], pulmonary_veins, 4.0), 3.0)
    field = smooth_min(field, smooth_min(chamber["ra"], cavae, 5.0), 3.0)
    field = smooth_min(field, arteries, 2.2)
    field = ndimage.gaussian_filter(field.astype(np.float32), 0.9)

    fine_v, fine_f = grid.surface(field)
    fine_f = outward(fine_v, fine_f)
    graph, tree = edge_graph(fine_v, fine_f), cKDTree(fine_v)

    def spread(point, speed: float, delay: float = 0.0) -> np.ndarray:
        return dijkstra(graph, indices=tree.query(point)[1]) / speed + delay

    atrial = spread(SINUS_NODE, ATRIAL_SPEED)
    ventricular = np.minimum.reduce([spread(point, VENTRICULAR_SPEED, delay) for point, delay in BREAKTHROUGH])
    ectopic = spread(ECTOPIC_FOCUS, ECTOPIC_SPEED)

    to_ventricles = np.minimum(grid.at(chamber["lv"], fine_v), grid.at(chamber["rv"], fine_v))
    to_atria = np.minimum(grid.at(chamber["la"], fine_v), grid.at(chamber["ra"], fine_v))
    side = smoothstep(-3.0, 3.0, to_atria - to_ventricles)
    is_ventricle = side * (1 - smoothstep(1.5, 9.0, to_ventricles))
    is_atrium = (1 - side) * (1 - smoothstep(1.5, 8.0, to_atria))
    activation = np.where(is_ventricle >= is_atrium, ventricular, atrial)

    v, f = decimate(fine_v, fine_f, 13500)
    n = grid.gradient(field, v)
    nearest = tree.query(v)[1]
    pack(OUTPUT / "heart.bin", v, f, n, [
        activation[nearest] / ACTIVATION_SPAN,
        ectopic[nearest] / ACTIVATION_SPAN,
        is_atrium[nearest],
        is_ventricle[nearest],
        grid.openness(field, v, n),
    ])
    return grid, field, {"tree": tree, "ventricle": is_ventricle}


def build_coronaries(atlas: Atlas, grid: Grid, field: np.ndarray, heart: dict) -> None:
    v, f = weld(*atlas.merged(atlas.elements["right coronary artery"] + atlas.elements["left coronary artery"]))
    f = outward(v, f)
    height = grid.at(field, v)

    # Average the height along each branch, then seat the branch half into the muscle.
    neighbours = edge_graph(v, f, weighted=False)
    degree = np.maximum(np.asarray(neighbours.sum(1)).ravel(), 1)
    level = height.copy()
    for _ in range(40):
        level = 0.5 * level + 0.5 * (neighbours @ level) / degree
    v = v - (level - 0.35)[:, None] * grid.gradient(field, v)
    v = v + 0.30 * vertex_normals(v, f)

    # Leave out crumbs: branches with hardly any surface.
    _, label = connected_components(neighbours, directed=False)
    a, b, c = (v[f[:, i]] for i in range(3))
    area = np.bincount(label[f[:, 0]], weights=0.5 * np.linalg.norm(np.cross(b - a, c - a), axis=1))
    f = f[area[label[f[:, 0]]] > 75.0]
    used, f = np.unique(f, return_inverse=True)
    v, f = decimate(v[used], f.reshape(-1, 3), 7600)

    root = np.array([-2.0, 22.0, -8.0])
    pack(OUTPUT / "coronaries.bin", v, f, vertex_normals(v, f), [
        np.linalg.norm(v - root, axis=1) / 110.0,
        heart["ventricle"][heart["tree"].query(v)[1]],
    ])


# --------------------------------------------------------------------------- the brain

# Two gyri are only in the second archive, the inner ventricles are not surface.
EXTRA_GYRI = ["FJ1837", "FJ1838", "FJ1839", "FJ1840", "FJ1793", "FJ1794"]
INNER_PARTS = {"FJ1730", "FJ1731", "FJ1738"}


def build_brain(atlas: Atlas) -> None:
    grid = Grid((-75, -88, -96), (75, 88, 96), 0.75)
    solid = np.zeros(grid.shape, dtype=bool)
    for element in [e for e in atlas.elements["brain"] if e not in INNER_PARTS] + EXTRA_GYRI:
        v, f = atlas.mesh(element)
        solid |= grid.solid(v - BRAIN_CENTRE, f, 0.36, seal=1)
    label, _ = ndimage.label(~np.pad(solid, 1))
    solid = (label != label[0, 0, 0])[1:-1, 1:-1, 1:-1]
    field = ndimage.gaussian_filter(grid.distance(solid), 0.95)

    v, f = decimate(*grid.surface(field), 23000)
    n = grid.gradient(field, v)

    def closeness(concept: str) -> np.ndarray:
        gyrus = sample_surface(*atlas.merged(atlas.elements[concept]), 1.0) - BRAIN_CENTRE
        return 1 - smoothstep(1.0, 5.0, cKDTree(gyrus).query(v)[0])

    pack(OUTPUT / "brain.bin", v, f, n, [
        closeness("left precentral gyrus"),
        closeness("right precentral gyrus"),
        grid.openness(field, v, n, reach=(2.0, 4.0, 7.0)),
    ])


def build_carotid(atlas: Atlas) -> None:
    """The left common and internal carotid as one centre line, from the aortic arch to the brain."""

    def centre_line(element: str, from_top: bool, step: float) -> np.ndarray:
        v, f = weld(*atlas.mesh(element))
        start = int(np.argmax(v[:, 1]) if from_top else np.argmin(v[:, 1]))
        along = dijkstra(edge_graph(v, f), indices=start)
        reached = np.isfinite(along)
        rows = []
        for position in np.arange(step / 2, along[reached].max(), step):
            band = v[reached & (np.abs(along - position) < step * 0.75)]
            if len(band) >= 5:
                centre = band.mean(0)
                rows.append((*centre, np.median(np.linalg.norm(band - centre, axis=1))))
        return np.array(rows)

    lower = centre_line("FJ3483", from_top=False, step=7.0)
    upper = centre_line("FJ1682M", from_top=False, step=6.0)
    arch = np.array([(-2.6, 84.0, -29.6, 4.8)])
    points = np.vstack([arch, lower[lower[:, 1] > 92], upper])
    points = points[np.concatenate([[True], np.linalg.norm(np.diff(points[:, :3], axis=0), axis=1) > 2.0])]

    # The siphon below the brain bends tighter than the vessel is wide. For a camera inside, the
    # curve is relaxed there; its course stays within a few millimetres of the atlas.
    chord = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(points[:, :3], axis=0), axis=1))])
    even = np.linspace(0, chord[-1], 90)
    smooth = CubicSpline(chord, points)(even)
    width = 1.5 + 5.0 * smoothstep(0.74, 0.90, even / chord[-1])
    relaxed = np.array([
        np.average(smooth, axis=0, weights=np.exp(-0.5 * ((np.arange(len(even)) - i) / w) ** 2))
        for i, w in enumerate(width)
    ])
    points = relaxed[::3]
    path = {"unit": "mm", "points": np.round(points, 1).tolist()}
    (OUTPUT / "carotid.json").write_text(json.dumps(path, separators=(",", ":")), encoding="utf-8")
    length = np.linalg.norm(np.diff(points[:, :3], axis=0), axis=1).sum()
    print(f"carotid.json       {len(points)} points, {length:.0f} mm, ends at {np.round(points[-1, :3], 1).tolist()}")


# --------------------------------------------------------------------------- the hand

CARPALS = ("scaphoid", "lunate", "triquetral", "pisiform", "trapezium", "trapezoid", "capitate", "hamate")
FINGERS = {
    "thumb": "first", "index finger": "second", "middle finger": "third", "ring finger": "fourth", "little finger": "fifth",
}
# Degrees between two neighbouring bones of a finger: when the hand is open, and in a fist.
FLEXION = {"proximal": (4.0, 80.0), "middle": (6.0, 100.0), "distal": (4.0, 62.0)}


def build_hand(atlas: Atlas) -> None:
    """The bones of the left hand with their joints, in the axes of the hand: the origin in the wrist,
    y along the middle finger, z out of the palm, the thumb at negative x."""

    def bone(name: str) -> tuple[np.ndarray, np.ndarray]:
        v, f = weld(*atlas.merged(atlas.elements[name]))
        return v, outward(v - v.mean(0), f)

    bones = {"radius": bone("left radius"), "ulna": bone("left ulna")}
    bones |= {name: bone(f"left {name}") for name in CARPALS}
    for finger, order in FINGERS.items():
        bones[f"{finger} metacarpal"] = bone(f"left {order} metacarpal bone")
        for part in ("proximal", "middle", "distal"):
            if f"{part} phalanx of left {finger}" in atlas.elements:
                bones[f"{finger} {part}"] = bone(f"{part} phalanx of left {finger}")

    def joint(a: str, b: str) -> np.ndarray:
        """The middle between the facing ends of two neighbouring bones."""
        ends = []
        for one, other in ((a, b), (b, a)):
            points = bones[one][0]
            distance, _ = cKDTree(bones[other][0]).query(points)
            ends.append(points[np.argsort(distance)[: max(4, len(points) // 16)]].mean(0))
        return 0.5 * (ends[0] + ends[1])

    joints = {"thumb metacarpal": joint("trapezium", "thumb metacarpal")}
    for finger in FINGERS:
        chain = [name for name in (f"{finger} {part}" for part in ("metacarpal", "proximal", "middle", "distal")) if name in bones]
        joints |= {b: joint(a, b) for a, b in zip(chain, chain[1:])}
    tips = {}
    for finger in FINGERS:
        points = bones[f"{finger} distal"][0]
        distance = np.linalg.norm(points - joints[f"{finger} distal"], axis=1)
        tips[finger] = points[np.argsort(-distance)[: max(3, len(points) // 25)]].mean(0)

    wrist = bones["capitate"][0].mean(0)
    up = unit(joints["middle finger proximal"] - wrist)
    across = joints["little finger proximal"] - joints["index finger proximal"]
    across = unit(across - up * (across @ up))
    axes = np.array([across, up, np.cross(across, up)])
    bones = {name: ((v - wrist) @ axes.T, f) for name, (v, f) in bones.items()}
    joints = {name: axes @ (centre - wrist) for name, centre in joints.items()}
    tips = {finger: axes @ (tip - wrist) for finger, tip in tips.items()}

    flex = np.array([1.0, 0.0, 0.0])
    rig = [
        {"parent": -1, "bones": ["radius", "ulna"], "centre": np.zeros(3), "axis": flex, "turn": (0.0, 0.0)},
        {"parent": 0, "bones": [*CARPALS, *(f"{finger} metacarpal" for finger in list(FINGERS)[1:])], "centre": np.zeros(3), "axis": flex, "turn": (-8.0, -22.0)},
    ]
    chains = []
    for finger in list(FINGERS)[1:]:
        chain = [joints[f"{finger} {part}"] for part in FLEXION] + [tips[finger]]
        back = bones[f"{finger} metacarpal"][0]
        ways = [unit(chain[0] - back[np.argmin(back[:, 1])])] + [unit(b - a) for a, b in zip(chain, chain[1:])]
        # A finger bends in the plane in which it already lies a little bent.
        axis = unit(np.cross(ways[1], ways[2]) + np.cross(ways[2], ways[3]))
        axis = unit(axis * np.sign(axis[0]) + 0.6 * flex)
        parent = 1
        links = []
        for k, (part, (opened, closed)) in enumerate(FLEXION.items()):
            rest = float(np.degrees(np.arcsin(np.clip(np.cross(ways[k], ways[k + 1]) @ axis, -1, 1))))
            rig.append({"parent": parent, "bones": [f"{finger} {part}"], "centre": chain[k], "axis": axis, "turn": (opened - rest, closed - rest)})
            parent = len(rig) - 1
            links.append(parent)
        chains.append({"links": links, "tip": tips[finger]})

    # The thumb folds across the fingers.
    base, middle, last = (joints[f"thumb {part}"] for part in ("metacarpal", "proximal", "distal"))
    goal = 0.5 * (joints["index finger proximal"] + joints["middle finger proximal"]) + np.array([0, -6.0, 44.0])
    fold, bend = np.cross(tips["thumb"] - base, goal - base), np.cross(last - middle, goal - middle)
    first = len(rig)
    rig += [
        {"parent": 1, "bones": ["thumb metacarpal"], "centre": base, "axis": unit(fold), "turn": (-16.0, 30.0)},
        {"parent": first, "bones": ["thumb proximal"], "centre": middle, "axis": unit(bend), "turn": (-8.0, 34.0)},
        {"parent": first + 1, "bones": ["thumb distal"], "centre": last, "axis": unit(bend), "turn": (-10.0, 48.0)},
    ]
    chains.insert(0, {"links": [first, first + 1, first + 2], "tip": tips["thumb"]})

    vertices, faces, normals, member, offset = [], [], [], [], 0
    for index, part in enumerate(rig):
        for name in part["bones"]:
            v, f = bones[name]
            v, f = decimate(v, f, int(len(f) * 0.8))
            f = outward(v - v.mean(0), f)
            vertices.append(v)
            faces.append(f + offset)
            n = vertex_normals(v, f)
            n[np.linalg.norm(n, axis=1) < 0.5] = (0.0, 0.0, 1.0)
            normals.append(n)
            member.append(np.full(len(v), index / 255))
            offset += len(v)
    pack(OUTPUT / "hand.bin", np.vstack(vertices), np.vstack(faces), np.vstack(normals), [np.concatenate(member)])

    short = lambda values, scale=0.1: [round(float(value) * scale, 3) for value in values]
    (OUTPUT / "hand.json").write_text(json.dumps({
        "joints": [{"parent": p["parent"], "centre": short(p["centre"]), "axis": short(p["axis"], 1), "turn": short(np.radians(p["turn"]), 1)} for p in rig],
        "fingers": [{"links": c["links"], "tip": short(c["tip"])} for c in chains],
    }, separators=(",", ":")))


# --------------------------------------------------------------------------- the airways


def build_airways(atlas: Atlas) -> None:
    """The bronchial tree as centre lines with radii: the film draws the tubes itself."""
    names = ("trachea", "right bronchial tree", "left bronchial tree")
    elements = sorted({element for name in names for element in atlas.elements[name]})
    v, f = atlas.merged(elements)
    grid = Grid(v.min(0) - 5, v.max(0) + 5, 0.8)
    solid = np.zeros(grid.shape, dtype=bool)
    for element in elements:
        solid |= grid.solid(*atlas.mesh(element), 0.35, seal=1)
    solid = ndimage.binary_closing(solid, iterations=1)
    radius = ndimage.distance_transform_edt(solid) * grid.step
    spots = np.argwhere(morphology.skeletonize(solid))
    points = grid.low + spots * grid.step
    size = radius[tuple(spots.T)]

    # The shortest ways from the top of the windpipe along the skeleton make it a tree.
    pairs = cKDTree(points).query_pairs(grid.step * 3.2, output_type="ndarray")
    length = np.linalg.norm(points[pairs[:, 0]] - points[pairs[:, 1]], axis=1)
    graph = coo_matrix((length**1.6, (pairs[:, 0], pairs[:, 1])), shape=(len(points),) * 2).tocsr()
    root = int(np.argmax(points[:, 1]))
    distance, before = dijkstra(graph + graph.T, indices=root, return_predecessors=True)
    reached = np.isfinite(distance)

    # Take the longest way first, then the longest one that branches off, and so on.
    along = np.zeros(len(points))
    for spot in np.argsort(np.where(reached, distance, np.inf))[: int(reached.sum())]:
        if before[spot] >= 0:
            along[spot] = along[before[spot]] + np.linalg.norm(points[spot] - points[before[spot]])
    used = np.zeros(len(points), dtype=bool)
    branches = []
    for spot in np.argsort(-along):
        if not reached[spot] or used[spot]:
            continue
        way = [int(spot)]
        while before[way[-1]] >= 0 and not used[way[-1]]:
            way.append(int(before[way[-1]]))
        fresh = along[way[0]] - along[way[-1]]
        if fresh < 11.0:
            continue
        used[way] = True
        way = way[::-1]
        path, thick = points[way], size[way]
        if branches:
            # Begin in the middle of the airway it leaves, not at its wall.
            older = np.vstack([branch["path"] for branch in branches])
            nearest = older[np.argmin(np.linalg.norm(older - path[0], axis=1))]
            path, thick = np.vstack([nearest, path]), np.concatenate([[thick[: 6].min()], thick])
        for _ in range(6):
            path[1:-1] = 0.5 * path[1:-1] + 0.25 * (path[:-2] + path[2:])
            thick[1:-1] = 0.5 * thick[1:-1] + 0.25 * (thick[:-2] + thick[2:])
        steps = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
        count = max(3, int(steps[-1] / 9) + 1)
        places = np.linspace(0, steps[-1], count)
        rows = np.stack([np.interp(places, steps, column) for column in (*path.T, thick)], axis=1)
        branches.append({"start": float(along[way[0]]), "rows": rows, "path": path})
        # Once a voxel is part of a branch, its neighbours are too.
        near = cKDTree(path).query(points)[0] < np.interp(np.zeros(1), [0], [thick.max()]) * 0.9
        used |= near & (along <= along[way[-1]]) & (along >= along[way[0]])
    middle = np.array([-13.0, 45.0, -30.0])
    (OUTPUT / "airways.json").write_text(json.dumps([
        [round(branch["start"] / 10, 2), *[round(float(value) / 10, 2) for row in branch["rows"] for value in (*(row[:3] - middle), max(row[3], 0.9))]]
        for branch in branches
    ], separators=(",", ":")))
    print(f"airways.json {len(branches)} branches, {(OUTPUT / 'airways.json').stat().st_size / 1024:.1f} KB")


if __name__ == "__main__":
    OUTPUT.mkdir(parents=True, exist_ok=True)
    anatomy = Atlas()
    heart_grid, heart_field, heart_info = build_heart(anatomy)
    build_coronaries(anatomy, heart_grid, heart_field, heart_info)
    build_brain(anatomy)
    build_carotid(anatomy)
    build_hand(anatomy)
    build_airways(anatomy)
