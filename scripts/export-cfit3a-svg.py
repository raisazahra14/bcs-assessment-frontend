"""Export CFIT 3A scanned PNG question assets into modern, self-framed vector SVGs.

Reads the 50 confidential CFIT 3A items (86 PNGs) from `soal test cfit/`,
detects every individual box/matrix cell, strips scanned paper borders and
printed option headers, vectorizes each inner figure at 6x supersampling using
a unified modern BCS indigo stroke/fill (`#6366f1`) inside clean rounded cards
matching the CFIT 3A guide examples, validates every SVG as well-formed XML,
and writes:
1. `private-backend-assets/cfit3a/` (hand-off bundle with manifest.json & README.md)
2. `static/images/cfit3a/questions/` (local gitignored dev mirror)
"""

from __future__ import annotations

import json
import shutil
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from pathlib import Path

import cv2
import numpy as np

UPSCALE_FACTOR = 6
MIN_COMPONENT_AREA_6X = 36  # ~1.0 px^2 in source image; preserves >=2x2 dots & dashes
APPROX_EPSILON_6X = 1.0

ARTWORK_FILL = "#6366f1"
CARD_FILL = "rgba(148,163,184,0.08)"
CARD_STROKE = "rgba(100,116,139,0.40)"
PLATE_FILL = "rgba(148,163,184,0.04)"
PLATE_STROKE = "rgba(100,116,139,0.75)"
ACCENT_AMBER = "#f59e0b"
AMBER_FILL = "rgba(245,158,11,0.10)"
ACCENT_INDIGO = "#6366f1"

ROOT_DIR = Path(__file__).resolve().parent.parent
SOURCE_DIR = ROOT_DIR / "soal test cfit"
BACKEND_BUNDLE_DIR = ROOT_DIR / "private-backend-assets" / "cfit3a"
DEV_MIRROR_DIR = ROOT_DIR / "static" / "images" / "cfit3a" / "questions"
PRACTICE_SOURCE_DIR = ROOT_DIR / "cfit3A"
PRACTICE_STATIC_DIR = ROOT_DIR / "static" / "images" / "cfit3a" / "practice"
PRACTICE_BACKEND_DIR = BACKEND_BUNDLE_DIR / "practice"


@dataclass(frozen=True)
class SubtestSpec:
    subtest_id: int
    slug: str
    layout: str
    total_q: int
    has_options: bool


@dataclass(frozen=True)
class PracticeSpec:
    subtest_id: int
    slug: str
    practice_num: int
    soal_file: str
    options_file: str | None


@dataclass(frozen=True)
class BoxRect:
    x: int
    y: int
    w: int
    h: int


SUBTESTS: tuple[SubtestSpec, ...] = (
    SubtestSpec(0, "subtest-1", "series", 13, True),
    SubtestSpec(1, "subtest-2", "classification", 14, False),
    SubtestSpec(2, "subtest-3", "matrix", 13, True),
    SubtestSpec(3, "subtest-4", "topology", 10, True),
)

PRACTICE_SPECS: tuple[PracticeSpec, ...] = (
    PracticeSpec(0, "subtest-1", 1, "Latihan SOAL 1 subtest 1.png", "Latihan JAWABAN 1 subtest 1.png"),
    PracticeSpec(0, "subtest-1", 2, "Latihan SOAL 2 subtest 1.png", "Latihan JAWABAN 2 subtest 1.png"),
    PracticeSpec(1, "subtest-2", 1, "Latihan SOAL 1 subtest 2.png", None),
    PracticeSpec(2, "subtest-3", 1, "Latihan SOAL 1 subtest 3.png", "Latihan JAWABAN 1 subtest 3.png"),
    PracticeSpec(2, "subtest-3", 2, "Latihan SOAL 2 subtest 3.png", "Latihan JAWABAN 2 subtest 3.png"),
    PracticeSpec(3, "subtest-4", 1, "Latihan SOAL 2 subtest 4.png", "Latihan JAWABAN 2 subtest 4.png"),
    PracticeSpec(3, "subtest-4", 2, "Latihan SOAL 3 subtest 4.png", "Latihan JAWABAN 3 subtest 4.png"),
)


def fmt_coord(val: float) -> str:
    rounded = round(val, 1)
    if rounded == -0.0:
        rounded = 0.0
    text = f"{rounded:.1f}"
    return text[:-2] if text.endswith(".0") else text


def resolve_source_png(subtest_id: int, q_num: int, kind: str) -> Path:
    if kind == "soal":
        # Item 14 of Subtest 2 was originally placed in SOAL SUBTEST 1/14.png
        if subtest_id == 1 and q_num == 14:
            return SOURCE_DIR / "SOAL SUBTEST 1" / "14.png"
        return SOURCE_DIR / f"SOAL SUBTEST {subtest_id + 1}" / f"{q_num}.png"
    return SOURCE_DIR / f"JAWABAN SUBTEST {subtest_id + 1}" / f"{q_num}.png"


def detect_row_boxes(gray: np.ndarray, expected_n: int, label: str) -> list[BoxRect]:
    h, w = gray.shape
    _, bw = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)
    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (3, 3))
    closed = cv2.morphologyEx(bw, cv2.MORPH_CLOSE, kernel)
    contours, _ = cv2.findContours(closed, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

    boxes: list[BoxRect] = []
    min_w = w * (0.55 / expected_n)
    min_h = h * 0.45
    for cnt in contours:
        x, y, cw, ch = cv2.boundingRect(cnt)
        if cw >= min_w and ch >= min_h and 0.60 <= cw / ch <= 1.50:
            boxes.append(BoxRect(x, y, cw, ch))

    boxes.sort(key=lambda b: b.x)
    if len(boxes) != expected_n:
        raise ValueError(
            f"{label}: expected {expected_n} row boxes, detected {len(boxes)} ({boxes})"
        )
    return boxes


def matrix_expected_slots(q_num: int) -> tuple[int, list[tuple[int, int]]]:
    if q_num <= 5:
        return 2, [(0, 0), (0, 1), (1, 0)]
    if q_num in (6, 7):
        return 3, [(r, c) for r in range(3) for c in range(3) if not (r == 2 and c == 2)]
    # Q8..Q13 use the 3x3 torn-corner CFIT 3A template (slot (1,2) is torn away)
    return 3, [(0, 0), (0, 1), (0, 2), (1, 0), (1, 1), (2, 1)]


def detect_matrix_cells(
    gray: np.ndarray, q_num: int, label: str
) -> tuple[int, list[tuple[tuple[int, int], BoxRect]]]:
    _, bw = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)
    ys, xs = np.where(bw > 0)
    if len(xs) == 0:
        raise ValueError(f"{label}: empty binary image")

    ox, oy = int(xs.min()), int(ys.min())
    ow = int(xs.max()) + 1 - ox
    oh = int(ys.max()) + 1 - oy

    grid_n, slots = matrix_expected_slots(q_num)
    # Inset 6px to clear the outer matrix border cleanly before per-slot contour snapping
    ix, iy, iw, ih = ox + 6, oy + 6, ow - 12, oh - 12
    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (3, 3))
    closed = cv2.morphologyEx(bw, cv2.MORPH_CLOSE, kernel)

    cells: list[tuple[tuple[int, int], BoxRect]] = []
    min_cell_w = iw / (grid_n * 1.8)
    min_cell_h = ih / (grid_n * 1.8)

    for r, c in slots:
        sx = max(ix, int(ix + c * iw / grid_n) - 2)
        ex = min(ix + iw, int(ix + (c + 1) * iw / grid_n) + 2)
        sy = max(iy, int(iy + r * ih / grid_n) - 2)
        ey = min(iy + ih, int(iy + (r + 1) * ih / grid_n) + 2)

        sub = closed[sy:ey, sx:ex].copy()
        sub[0, :] = 0
        sub[-1, :] = 0
        sub[:, 0] = 0
        sub[:, -1] = 0
        cnts, _ = cv2.findContours(sub, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        sw, sh = ex - sx, ey - sy
        cands = [
            cv2.boundingRect(cnt)
            for cnt in cnts
            if cv2.boundingRect(cnt)[2] >= sw * 0.55 and cv2.boundingRect(cnt)[3] >= sh * 0.55
        ]
        if cands:
            bx_rel, by_rel, bw_box, bh_box = max(cands, key=lambda b: b[2] * b[3])
            bx = sx + bx_rel
            by = sy + by_rel
        else:
            sub_raw = bw[sy:ey, sx:ex]
            s_ys, s_xs = np.where(sub_raw > 0)
            if len(s_xs) == 0:
                raise ValueError(f"{label} slot ({r},{c}): empty grid slot")
            bx = sx + int(s_xs.min())
            by = sy + int(s_ys.min())
            bw_box = int(s_xs.max()) + 1 - int(s_xs.min())
            bh_box = int(s_ys.max()) + 1 - int(s_ys.min())

        if bw_box < min_cell_w or bh_box < min_cell_h:
            raise ValueError(
                f"{label} slot ({r},{c}): detected box too small ({bw_box}x{bh_box})"
            )
        cells.append(((r, c), BoxRect(bx, by, bw_box, bh_box)))

    return grid_n, cells


def _fit_edge_cut_line(
    bw: np.ndarray, scan_depth: int, length: int, is_horizontal: bool, from_start: bool
) -> np.ndarray:
    """Fits a robust straight line along the inner wall of a scanned box border."""
    positions: list[int] = []
    cut_depths: list[int] = []

    for pos in range(length):
        if is_horizontal:
            strip = bw[:scan_depth, pos] if from_start else bw[-scan_depth:, pos][::-1]
        else:
            strip = bw[pos, :scan_depth] if from_start else bw[pos, -scan_depth:][::-1]

        ink_idx = np.where(strip > 0)[0]
        if len(ink_idx) == 0:
            continue
        start = int(ink_idx[0])
        if start > 5:
            continue
        end = start
        while end < scan_depth and strip[end] > 0:
            end += 1
        if 1 <= (end - start) <= 6:
            positions.append(pos)
            cut_depths.append(end)

    if len(positions) >= max(10, length // 4):
        pos_arr = np.array(positions, dtype=np.float64)
        dep_arr = np.array(cut_depths, dtype=np.float64)
        median_dep = float(np.median(dep_arr))
        inliers = np.abs(dep_arr - median_dep) <= 2.5
        if int(inliers.sum()) >= 6:
            slope, intercept = np.polyfit(pos_arr[inliers], dep_arr[inliers], 1)
            all_pos = np.arange(length, dtype=np.float64)
            return np.clip(np.ceil(slope * all_pos + intercept).astype(int) + 1, 2, scan_depth)

    fallback = min(3, scan_depth)
    return np.full(length, fallback, dtype=int)


def extract_clean_cell_interior(
    gray: np.ndarray, thresh_val: float, box: BoxRect
) -> tuple[np.ndarray, float]:
    """Removes tilted scanned outer borders while preserving the exact inner canvas coordinates."""
    crop = gray[box.y : box.y + box.h, box.x : box.x + box.w].copy()
    bw = (crop < thresh_val).astype(np.uint8)
    h, w = crop.shape

    scan_v = min(10, h // 4)
    scan_h = min(10, w // 4)

    top_cuts = _fit_edge_cut_line(bw, scan_v, w, is_horizontal=True, from_start=True)
    bot_cuts = _fit_edge_cut_line(bw, scan_v, w, is_horizontal=True, from_start=False)
    left_cuts = _fit_edge_cut_line(bw, scan_h, h, is_horizontal=False, from_start=True)
    right_cuts = _fit_edge_cut_line(bw, scan_h, h, is_horizontal=False, from_start=False)

    for x in range(w):
        crop[: int(top_cuts[x]), x] = 255
        crop[h - int(bot_cuts[x]) :, x] = 255
    for y in range(h):
        crop[y, : int(left_cuts[y])] = 255
        crop[y, w - int(right_cuts[y]) :] = 255

    # Trim outer cleared frame margin symmetrically using minimum cut so inner coordinates stay 1:1
    y0 = min(int(top_cuts.min()), h // 6)
    y1 = max(y0 + 4, h - min(int(bot_cuts.min()), h // 6))
    x0 = min(int(left_cuts.min()), w // 6)
    x1 = max(x0 + 4, w - min(int(right_cuts.min()), w // 6))

    return crop[y0:y1, x0:x1], 3.0


def vectorize_interior_to_path(
    interior_gray: np.ndarray,
    thresh_val: float,
    target_x: float,
    target_y: float,
    target_w: float,
    target_h: float,
    pad: float,
    label: str,
) -> str:
    ih, iw = interior_gray.shape
    if ih < 4 or iw < 4:
        raise ValueError(f"{label}: interior too small ({iw}x{ih})")

    upscaled = cv2.resize(
        interior_gray,
        (iw * UPSCALE_FACTOR, ih * UPSCALE_FACTOR),
        interpolation=cv2.INTER_CUBIC,
    )
    blurred = cv2.GaussianBlur(upscaled, (3, 3), 0.7)
    _, binary = cv2.threshold(blurred, thresh_val, 255, cv2.THRESH_BINARY_INV)

    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(binary)
    clean_mask = np.zeros_like(binary)
    for idx in range(1, num_labels):
        if int(stats[idx, cv2.CC_STAT_AREA]) >= MIN_COMPONENT_AREA_6X:
            clean_mask[labels == idx] = 255

    contours, _ = cv2.findContours(clean_mask, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    polys: list[np.ndarray] = []

    for cnt in contours:
        if len(cnt) < 3:
            continue
        approx = cv2.approxPolyDP(cnt, APPROX_EPSILON_6X, True)
        pts = approx.reshape(-1, 2).astype(np.float64) / UPSCALE_FACTOR
        if len(pts) < 3:
            continue
        polys.append(pts)

    if not polys:
        raise ValueError(f"{label}: vectorization produced no contours")

    # Scale relative to the full inner cell canvas (iw x ih) to preserve exact size & position cues
    avail_w = max(4.0, target_w - 2.0 * pad)
    avail_h = max(4.0, target_h - 2.0 * pad)
    scale = min(avail_w / float(iw), avail_h / float(ih))

    out_w = float(iw) * scale
    out_h = float(ih) * scale
    off_x = target_x + (target_w - out_w) / 2.0
    off_y = target_y + (target_h - out_h) / 2.0

    subpaths: list[str] = []
    for pts in polys:
        mapped = np.empty_like(pts)
        mapped[:, 0] = off_x + pts[:, 0] * scale
        mapped[:, 1] = off_y + pts[:, 1] * scale
        cmds = [
            f"{'M' if i == 0 else 'L'}{fmt_coord(px)} {fmt_coord(py)}"
            for i, (px, py) in enumerate(mapped)
        ]
        subpaths.append("".join(cmds) + "Z")

    return f'<path fill="{ARTWORK_FILL}" fill-rule="evenodd" d="{"".join(subpaths)}"/>'


def render_card_rect(
    x: float,
    y: float,
    w: float,
    h: float,
    rx: float,
    variant: str = "default",
) -> str:
    if variant == "question":
        return (
            f'<rect x="{fmt_coord(x)}" y="{fmt_coord(y)}" width="{fmt_coord(w)}" height="{fmt_coord(h)}" '
            f'rx="{fmt_coord(rx)}" fill="{AMBER_FILL}" stroke="{ACCENT_AMBER}" '
            f'stroke-width="2" stroke-dasharray="5 3"/>'
        )
    if variant == "acuan":
        return (
            f'<rect x="{fmt_coord(x)}" y="{fmt_coord(y)}" width="{fmt_coord(w)}" height="{fmt_coord(h)}" '
            f'rx="{fmt_coord(rx)}" fill="{CARD_FILL}" stroke="{ACCENT_INDIGO}" '
            f'stroke-opacity="0.85" stroke-width="2"/>'
        )
    return (
        f'<rect x="{fmt_coord(x)}" y="{fmt_coord(y)}" width="{fmt_coord(w)}" height="{fmt_coord(h)}" '
        f'rx="{fmt_coord(rx)}" fill="{CARD_FILL}" stroke="{CARD_STROKE}" stroke-width="1.5"/>'
    )


def render_question_mark(cx: float, cy: float, font_size: int = 24) -> str:
    return (
        f'<text x="{fmt_coord(cx)}" y="{fmt_coord(cy + font_size * 0.35)}" '
        f'text-anchor="middle" fill="{ACCENT_AMBER}" font-family="monospace" '
        f'font-weight="800" font-size="{font_size}">?</text>'
    )


def wrap_svg(view_w: int, view_h: int, body: str) -> str:
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {view_w} {view_h}">'
        f"{body}</svg>"
    )
    ET.fromstring(svg)
    return svg


def build_row_svg(
    png_path: Path,
    expected_n: int,
    card_w: int,
    card_h: int,
    gap: int,
    rx: int,
    with_trailing_question: bool = False,
    acuan_border: bool = False,
) -> tuple[str, int, int, int]:
    gray = cv2.imread(str(png_path), cv2.IMREAD_GRAYSCALE)
    if gray is None:
        raise FileNotFoundError(f"Failed to read PNG: {png_path}")

    thresh_val, _ = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)
    boxes = detect_row_boxes(gray, expected_n, str(png_path))

    total_cards = expected_n + (1 if with_trailing_question else 0)
    margin = 4
    view_w = margin * 2 + total_cards * card_w + (total_cards - 1) * gap
    view_h = margin * 2 + card_h

    parts: list[str] = []
    for idx, box in enumerate(boxes):
        cx = margin + idx * (card_w + gap)
        cy = margin
        interior, pad = extract_clean_cell_interior(gray, thresh_val, box)
        parts.append(
            render_card_rect(cx, cy, card_w, card_h, rx, "acuan" if acuan_border else "default")
        )
        parts.append(
            vectorize_interior_to_path(
                interior, thresh_val, cx, cy, card_w, card_h, pad, f"{png_path.name} box {idx + 1}"
            )
        )

    if with_trailing_question:
        qx = margin + expected_n * (card_w + gap)
        qy = margin
        parts.append(render_card_rect(qx, qy, card_w, card_h, rx, "question"))
        parts.append(render_question_mark(qx + card_w / 2.0, qy + card_h / 2.0, 26))

    svg = wrap_svg(view_w, view_h, "".join(parts))
    return svg, view_w, view_h, len(boxes)


def _piecewise_linear_map(
    vals: np.ndarray, src_b: np.ndarray, dst_b: np.ndarray
) -> np.ndarray:
    """Maps 1D coordinates via piecewise linear breakpoints with linear exterior extrapolation."""
    out = np.interp(vals, src_b, dst_b)
    scale = (dst_b[-1] - dst_b[0]) / (src_b[-1] - src_b[0])
    lo = vals < src_b[0]
    hi = vals > src_b[-1]
    out[lo] = dst_b[0] + (vals[lo] - src_b[0]) * scale
    out[hi] = dst_b[-1] + (vals[hi] - src_b[-1]) * scale
    return out


def extract_torn_plate_polygon(
    gray: np.ndarray,
    thresh_val: float,
    cells: list[tuple[tuple[int, int], BoxRect]],
    margin: float,
    cell_sz: float,
    gap: float,
    label: str,
) -> np.ndarray:
    """Extracts the torn outer plate contour mapped onto the SVG 3x3 grid coordinates."""
    cmap = dict(cells)
    c00 = np.array([cmap[(0, 0)].x + cmap[(0, 0)].w / 2.0, cmap[(0, 0)].y + cmap[(0, 0)].h / 2.0])
    c02 = np.array([cmap[(0, 2)].x + cmap[(0, 2)].w / 2.0, cmap[(0, 2)].y + cmap[(0, 2)].h / 2.0])
    c01 = np.array([cmap[(0, 1)].x + cmap[(0, 1)].w / 2.0, cmap[(0, 1)].y + cmap[(0, 1)].h / 2.0])
    c21 = np.array([cmap[(2, 1)].x + cmap[(2, 1)].w / 2.0, cmap[(2, 1)].y + cmap[(2, 1)].h / 2.0])

    ang_h = np.arctan2(c02[1] - c00[1], c02[0] - c00[0])
    ang_v = np.arctan2(c21[1] - c01[1], c21[0] - c01[0]) - np.pi / 2.0
    theta = 0.5 * (ang_h + ang_v)
    ct, st = np.cos(-theta), np.sin(-theta)
    rot_m = np.array([[ct, -st], [st, ct]], dtype=np.float64)
    pivot = c01

    def deskew_pts(pts: np.ndarray) -> np.ndarray:
        return (pts - pivot) @ rot_m.T + pivot

    dboxes: dict[tuple[int, int], tuple[float, float, float, float]] = {}
    for k, b in cmap.items():
        corners = np.array(
            [
                [b.x + 1.5, b.y + 1.5],
                [b.x + b.w - 1.5, b.y + 1.5],
                [b.x + b.w - 1.5, b.y + b.h - 1.5],
                [b.x + 1.5, b.y + b.h - 1.5],
            ],
            dtype=np.float64,
        )
        dc = deskew_pts(corners)
        dboxes[k] = (
            float(dc[:, 0].min()),
            float(dc[:, 0].max()),
            float(dc[:, 1].min()),
            float(dc[:, 1].max()),
        )

    col_l = [float(np.mean([dboxes[k][0] for k in dboxes if k[1] == c])) for c in range(3)]
    col_r = [float(np.mean([dboxes[k][1] for k in dboxes if k[1] == c])) for c in range(3)]
    row_t = [float(np.mean([dboxes[k][2] for k in dboxes if k[0] == r])) for r in range(3)]
    row_b = [float(np.mean([dboxes[k][3] for k in dboxes if k[0] == r])) for r in range(3)]

    src_x = np.array([col_l[0], col_r[0], col_l[1], col_r[1], col_l[2], col_r[2]], dtype=np.float64)
    src_y = np.array([row_t[0], row_b[0], row_t[1], row_b[1], row_t[2], row_b[2]], dtype=np.float64)
    dst_breaks = np.array(
        [
            margin,
            margin + cell_sz,
            margin + cell_sz + gap,
            margin + 2.0 * cell_sz + gap,
            margin + 2.0 * (cell_sz + gap),
            margin + 3.0 * cell_sz + 2.0 * gap,
        ],
        dtype=np.float64,
    )

    h, w = gray.shape
    upscaled = cv2.resize(
        gray,
        (w * UPSCALE_FACTOR, h * UPSCALE_FACTOR),
        interpolation=cv2.INTER_CUBIC,
    )
    blurred = cv2.GaussianBlur(upscaled, (5, 5), 1.0)
    _, bw = cv2.threshold(blurred, thresh_val, 255, cv2.THRESH_BINARY_INV)
    k_close = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25))
    closed = cv2.morphologyEx(bw, cv2.MORPH_CLOSE, k_close)

    ys, xs = np.where(closed > 0)
    if len(xs) == 0:
        raise ValueError(f"{label}: empty binary image during torn plate extraction")
    bbox_area = float(int(xs.max()) + 1 - int(xs.min())) * float(int(ys.max()) + 1 - int(ys.min()))

    cnts, _ = cv2.findContours(closed, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    if not cnts:
        raise ValueError(f"{label}: no outer contour found")
    outer = max(cnts, key=cv2.contourArea)
    if cv2.contourArea(outer) < 0.55 * bbox_area:
        raise ValueError(
            f"{label}: outer contour area {cv2.contourArea(outer):.0f} < 55% of ink bbox area {bbox_area:.0f}"
        )

    sil = np.zeros_like(bw)
    cv2.drawContours(sil, [outer], -1, 255, cv2.FILLED)
    k_erode = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (19, 19))
    sil = cv2.erode(sil, k_erode)

    cnts2, _ = cv2.findContours(sil, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    if not cnts2:
        raise ValueError(f"{label}: outer contour vanished after centerline erosion")
    outer2 = max(cnts2, key=cv2.contourArea)
    approx = cv2.approxPolyDP(outer2, 3.0, True).reshape(-1, 2).astype(np.float64) / UPSCALE_FACTOR
    d_outer = deskew_pts(approx)

    return np.column_stack(
        [
            _piecewise_linear_map(d_outer[:, 0], src_x, dst_breaks),
            _piecewise_linear_map(d_outer[:, 1], src_y, dst_breaks),
        ]
    )


def polygon_to_path_d(pts: np.ndarray) -> str:
    cmds = [
        f"{'M' if i == 0 else 'L'}{fmt_coord(float(px))} {fmt_coord(float(py))}"
        for i, (px, py) in enumerate(pts)
    ]
    return "".join(cmds) + "Z"


def sample_rounded_rect_perimeter(
    x: float, y: float, w: float, h: float, rx: float, arc_steps: int = 8
) -> np.ndarray:
    """Samples the perimeter of a rounded rectangle in clockwise order."""
    r = max(0.0, min(rx, w / 2.0, h / 2.0))
    pts: list[tuple[float, float]] = []

    def add_line(x0: float, y0: float, x1: float, y1: float) -> None:
        dist = float(np.hypot(x1 - x0, y1 - y0))
        steps = max(1, int(np.ceil(dist / 1.5)))
        for s in range(steps):
            t = s / steps
            pts.append((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t))

    def add_arc(cx: float, cy: float, a0: float, a1: float) -> None:
        if r <= 0.0:
            return
        for s in range(arc_steps):
            ang = a0 + (a1 - a0) * (s / arc_steps)
            pts.append((cx + r * float(np.cos(ang)), cy + r * float(np.sin(ang))))

    add_line(x + r, y, x + w - r, y)
    add_arc(x + w - r, y + r, -np.pi / 2.0, 0.0)
    add_line(x + w, y + r, x + w, y + h - r)
    add_arc(x + w - r, y + h - r, 0.0, np.pi / 2.0)
    add_line(x + w - r, y + h, x + r, y + h)
    add_arc(x + r, y + h - r, np.pi / 2.0, np.pi)
    add_line(x, y + h - r, x, y + r)
    add_arc(x + r, y + r, np.pi, 1.5 * np.pi)

    return np.array(pts, dtype=np.float64)


def render_clipped_card(
    plate_poly: np.ndarray, x: float, y: float, w: float, h: float, rx: float, view_sz: int
) -> list[str]:
    """Renders a rounded card clipped to plate_poly using explicit fill & open-stroke paths."""
    if w <= 2.0 or h <= 2.0:
        return []

    rect_pts = sample_rounded_rect_perimeter(x, y, w, h, rx)
    out: list[str] = []

    mask_sz = view_sz * UPSCALE_FACTOR
    plate_mask = np.zeros((mask_sz, mask_sz), dtype=np.uint8)
    rect_mask = np.zeros((mask_sz, mask_sz), dtype=np.uint8)
    cv2.fillPoly(plate_mask, [np.round(plate_poly * UPSCALE_FACTOR).astype(np.int32)], 255)
    cv2.fillPoly(rect_mask, [np.round(rect_pts * UPSCALE_FACTOR).astype(np.int32)], 255)
    inter = cv2.bitwise_and(plate_mask, rect_mask)

    fill_cnts, _ = cv2.findContours(inter, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    min_fill_area = 18.0 * (UPSCALE_FACTOR ** 2)
    fill_subpaths: list[str] = []
    for cnt in fill_cnts:
        if cv2.contourArea(cnt) < min_fill_area:
            continue
        approx = cv2.approxPolyDP(cnt, 2.0, True).reshape(-1, 2).astype(np.float64) / UPSCALE_FACTOR
        if len(approx) >= 3:
            fill_subpaths.append(polygon_to_path_d(approx))
    if fill_subpaths:
        out.append(f'<path fill="{CARD_FILL}" d="{"".join(fill_subpaths)}"/>')

    plate_f32 = plate_poly.astype(np.float32)
    dists = np.array(
        [cv2.pointPolygonTest(plate_f32, (float(px), float(py)), True) for px, py in rect_pts],
        dtype=np.float64,
    )
    n = len(rect_pts)
    runs: list[list[np.ndarray]] = []
    curr: list[np.ndarray] | None = None

    for i in range(n):
        j = (i + 1) % n
        p0, p1 = rect_pts[i], rect_pts[j]
        d0, d1 = dists[i], dists[j]
        in0, in1 = d0 > 0.4, d1 > 0.4

        if in0 and in1:
            if curr is None:
                curr = [p0]
            curr.append(p1)
        elif in0 and not in1:
            t = float(np.clip(d0 / (d0 - d1), 0.0, 1.0)) if d0 != d1 else 0.0
            pint = p0 + (p1 - p0) * t
            if curr is None:
                curr = [p0]
            curr.append(pint)
            runs.append(curr)
            curr = None
        elif not in0 and in1:
            t = float(np.clip(-d0 / (d1 - d0), 0.0, 1.0)) if d1 != d0 else 0.0
            pint = p0 + (p1 - p0) * t
            curr = [pint, p1]

    if curr is not None:
        if runs and np.allclose(curr[-1], runs[0][0], atol=1e-4):
            runs[0] = curr[:-1] + runs[0]
        else:
            runs.append(curr)

    stroke_subpaths: list[str] = []
    for run in runs:
        arr = np.array(run, dtype=np.float64)
        if len(arr) < 2:
            continue
        arc_len = float(np.sum(np.hypot(np.diff(arr[:, 0]), np.diff(arr[:, 1]))))
        if arc_len < 4.0:
            continue
        cmds = [
            f"{'M' if k == 0 else 'L'}{fmt_coord(float(px))} {fmt_coord(float(py))}"
            for k, (px, py) in enumerate(arr)
        ]
        stroke_subpaths.append("".join(cmds))

    if stroke_subpaths:
        out.append(
            f'<path fill="none" stroke="{CARD_STROKE}" stroke-width="1.5" '
            f'stroke-linecap="round" stroke-linejoin="round" d="{"".join(stroke_subpaths)}"/>'
        )

    return out


def build_matrix_svg(png_path: Path, q_num: int) -> tuple[str, int, int, int]:
    gray = cv2.imread(str(png_path), cv2.IMREAD_GRAYSCALE)
    if gray is None:
        raise FileNotFoundError(f"Failed to read PNG: {png_path}")

    thresh_val, _ = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)
    grid_n, cells = detect_matrix_cells(gray, q_num, str(png_path))

    is_torn_3x3 = q_num >= 8
    if grid_n == 2:
        margin, cell_sz, gap, rx, q_font = 6, 68, 8, 10, 24
    elif is_torn_3x3:
        margin, cell_sz, gap, rx, q_font = 20, 62, 7, 8, 22
    else:
        margin, cell_sz, gap, rx, q_font = 6, 62, 7, 8, 22

    view_sz = margin * 2 + grid_n * cell_sz + (grid_n - 1) * gap
    parts: list[str] = []

    plate_poly: np.ndarray | None = None
    plate_d = ""
    if is_torn_3x3:
        plate_poly = extract_torn_plate_polygon(
            gray, thresh_val, cells, float(margin), float(cell_sz), float(gap), str(png_path)
        )
        plate_d = polygon_to_path_d(plate_poly)
        parts.append(f'<path fill="{PLATE_FILL}" d="{plate_d}"/>')

        # Render clipped remnants of torn cells (2,0) [col 1, row 3] and (1,2) [col 3, row 2]
        cx20 = float(margin)
        cy20 = float(margin + 2 * (cell_sz + gap))
        bl_h = plate_poly[
            (plate_poly[:, 0] >= cx20 + 4.0)
            & (plate_poly[:, 0] <= cx20 + cell_sz * 0.55)
            & (plate_poly[:, 1] > float(margin + cell_sz + gap + cell_sz))
        ]
        bl_v = plate_poly[
            (plate_poly[:, 1] >= cy20 + 20.0)
            & (plate_poly[:, 1] <= cy20 + cell_sz - 4.0)
            & (plate_poly[:, 0] < float(cx20 + cell_sz + gap))
        ]
        y20 = float(np.clip(np.median(bl_h[:, 1]), cy20, cy20 + 5.0)) if len(bl_h) else cy20
        x20_r = (
            float(np.clip(np.median(bl_v[:, 0]), cx20 + cell_sz - 5.0, cx20 + cell_sz))
            if len(bl_v)
            else cx20 + cell_sz
        )
        parts.extend(
            render_clipped_card(
                plate_poly, cx20, y20, x20_r - cx20, (cy20 + cell_sz) - y20, float(rx), view_sz
            )
        )

        cx12 = float(margin + 2 * (cell_sz + gap))
        cy12 = float(margin + (cell_sz + gap))
        parts.extend(
            render_clipped_card(
                plate_poly, cx12, cy12, float(cell_sz), float(cell_sz), float(rx), view_sz
            )
        )

    for (r, c), box in cells:
        cx = margin + c * (cell_sz + gap)
        cy = margin + r * (cell_sz + gap)
        interior, pad = extract_clean_cell_interior(gray, thresh_val, box)
        parts.append(render_card_rect(cx, cy, cell_sz, cell_sz, rx, "default"))
        parts.append(
            vectorize_interior_to_path(
                interior,
                thresh_val,
                cx,
                cy,
                cell_sz,
                cell_sz,
                pad,
                f"{png_path.name} cell ({r},{c})",
            )
        )

    qr = grid_n - 1
    qc = grid_n - 1
    qx = margin + qc * (cell_sz + gap)
    qy = margin + qr * (cell_sz + gap)
    parts.append(render_card_rect(qx, qy, cell_sz, cell_sz, rx, "question"))
    parts.append(render_question_mark(qx + cell_sz / 2.0, qy + cell_sz / 2.0, q_font))

    if is_torn_3x3:
        parts.append(
            f'<path fill="none" stroke="{PLATE_STROKE}" stroke-width="2" '
            f'stroke-linejoin="round" stroke-linecap="round" d="{plate_d}"/>'
        )

    svg = wrap_svg(view_sz, view_sz, "".join(parts))
    return svg, view_sz, view_sz, len(cells)


def export_stimulus_svg(subtest_id: int, q_num: int, src: Path) -> tuple[str, int, int, int]:
    if subtest_id == 0:
        return build_row_svg(
            src, expected_n=3, card_w=84, card_h=76, gap=12, rx=10, with_trailing_question=True
        )
    if subtest_id == 1:
        return build_row_svg(src, expected_n=5, card_w=88, card_h=88, gap=12, rx=12)
    if subtest_id == 2:
        return build_matrix_svg(src, q_num)
    return build_row_svg(src, expected_n=1, card_w=84, card_h=84, gap=0, rx=10, acuan_border=True)


def export_options_svg(subtest_id: int, src: Path) -> tuple[str, int, int, int]:
    if subtest_id in (0, 2):
        return build_row_svg(src, expected_n=6, card_w=76, card_h=72, gap=10, rx=10)
    return build_row_svg(src, expected_n=5, card_w=82, card_h=84, gap=10, rx=10)


def build_prompt_label(subtest_id: int, q_num: int) -> str:
    if subtest_id == 0:
        return f"DERET SOAL {q_num}"
    if subtest_id == 1:
        return f"SOAL {q_num} — PILIH 2 GAMBAR BERBEDA"
    if subtest_id == 2:
        return f"MATRIKS SOAL {q_num}"
    return "ACUAN"


def write_handoff_readme(target_dir: Path, total_files: int, total_bytes: int) -> None:
    content = f"""# CFIT 3A Modern Vector SVG Question Assets (CONFIDENTIAL)

Bundle ini berisi **{total_files} file SVG vektor bersih & modern** ({total_bytes / 1024:.1f} KB total) untuk **50 soal aktif CFIT 3A** serta `manifest.json` sebagai acuan integrasi endpoint `GET /api/tests/cfit`.

Setiap file sudah direkonstruksi dengan bingkai kartu rounded modern dan warna tunggal seragam (`#6366f1`) agar menyatu dengan Light Mode maupun Dark Mode sambil mempertahankan bentuk geometri asli CFIT 3A 1:1.

## Struktur Direktori
- `subtest-1/` — 13 soal (`q01`–`q13`: `-soal.svg` & `-jawaban.svg`)
- `subtest-2/` — 14 soal (`q01`–`q14`: `-soal.svg`, opsi A–E menyatu)
- `subtest-3/` — 13 soal (`q01`–`q13`: `-soal.svg` & `-jawaban.svg`)
- `subtest-4/` — 10 soal (`q01`–`q10`: `-soal.svg` & `-jawaban.svg`)
- `manifest.json` — Metadata 50 item (`subtestId`, `questionIndex`, `layout`, `promptLabel`, `stimulusFile`, `optionsFile`, dimensi)

## Panduan Keamanan Produksi (Backend)
1. **Jangan taruh file SVG ini di folder public/static frontend atau repository publik.**
2. Simpan di **private object storage** (S3/MinIO/GCS/R2) atau folder private server backend.
3. Sajikan ke frontend melalui **Signed URL sementara** atau **Protected Media Endpoint** (`/api/media/cfit/:assetId`) dengan validasi sesi login aktif dan header `Cache-Control: private, no-store`.
4. `Content-Type` wajib `image/svg+xml`.
"""
    (target_dir / "README.md").write_text(content, encoding="utf-8")


def export_practice_assets() -> list[dict[str, object]]:
    """Exports all CFIT 3A practice stimulus & option PNGs from cfit3A/ into static & backend SVGs."""
    if not PRACTICE_SOURCE_DIR.exists():
        return []

    practice_items: list[dict[str, object]] = []
    layout_by_subtest = {s.subtest_id: s.layout for s in SUBTESTS}

    for spec in PRACTICE_SPECS:
        static_sub = PRACTICE_STATIC_DIR / spec.slug
        backend_sub = PRACTICE_BACKEND_DIR / spec.slug
        static_sub.mkdir(parents=True, exist_ok=True)
        backend_sub.mkdir(parents=True, exist_ok=True)

        p_pad = f"{spec.practice_num:02d}"
        soal_src = PRACTICE_SOURCE_DIR / spec.soal_file
        soal_svg, sw, sh, _ = export_stimulus_svg(spec.subtest_id, spec.practice_num, soal_src)
        soal_rel = f"{spec.slug}/p{p_pad}-soal.svg"

        (PRACTICE_STATIC_DIR / soal_rel).write_text(soal_svg, encoding="utf-8")
        shutil.copyfile(PRACTICE_STATIC_DIR / soal_rel, PRACTICE_BACKEND_DIR / soal_rel)

        soal_bytes = len(soal_svg.encode("utf-8"))
        entry: dict[str, object] = {
            "key": f"{spec.subtest_id}-p{spec.practice_num}",
            "subtestId": spec.subtest_id,
            "practiceIndex": spec.practice_num - 1,
            "layout": layout_by_subtest[spec.subtest_id],
            "stimulusFile": soal_rel,
            "stimulusSize": {"width": sw, "height": sh, "bytes": soal_bytes},
        }

        if spec.options_file:
            opt_src = PRACTICE_SOURCE_DIR / spec.options_file
            opt_svg, ow, oh, _ = export_options_svg(spec.subtest_id, opt_src)
            opt_rel = f"{spec.slug}/p{p_pad}-jawaban.svg"

            (PRACTICE_STATIC_DIR / opt_rel).write_text(opt_svg, encoding="utf-8")
            shutil.copyfile(PRACTICE_STATIC_DIR / opt_rel, PRACTICE_BACKEND_DIR / opt_rel)

            opt_bytes = len(opt_svg.encode("utf-8"))
            entry["optionsFile"] = opt_rel
            entry["optionsSize"] = {"width": ow, "height": oh, "bytes": opt_bytes}

        practice_items.append(entry)

    return practice_items


def main() -> None:
    if not SOURCE_DIR.exists():
        raise FileNotFoundError(f"Source directory not found: {SOURCE_DIR}")

    if DEV_MIRROR_DIR.exists():
        for stale_png in DEV_MIRROR_DIR.rglob("*.png"):
            stale_png.unlink()

    manifest_items: list[dict[str, object]] = []
    total_files = 0
    total_bytes = 0
    total_cells = 0

    for spec in SUBTESTS:
        backend_sub = BACKEND_BUNDLE_DIR / spec.slug
        mirror_sub = DEV_MIRROR_DIR / spec.slug
        backend_sub.mkdir(parents=True, exist_ok=True)
        mirror_sub.mkdir(parents=True, exist_ok=True)

        for q_idx in range(spec.total_q):
            q_num = q_idx + 1
            q_pad = f"{q_num:02d}"

            soal_src = resolve_source_png(spec.subtest_id, q_num, "soal")
            soal_svg, sw, sh, soal_cells = export_stimulus_svg(spec.subtest_id, q_num, soal_src)
            soal_rel = f"{spec.slug}/q{q_pad}-soal.svg"

            (BACKEND_BUNDLE_DIR / soal_rel).write_text(soal_svg, encoding="utf-8")
            shutil.copyfile(BACKEND_BUNDLE_DIR / soal_rel, DEV_MIRROR_DIR / soal_rel)

            soal_bytes = len(soal_svg.encode("utf-8"))
            total_files += 1
            total_bytes += soal_bytes
            total_cells += soal_cells

            entry: dict[str, object] = {
                "key": f"{spec.subtest_id}-{q_idx}",
                "subtestId": spec.subtest_id,
                "questionIndex": q_idx,
                "layout": spec.layout,
                "promptLabel": build_prompt_label(spec.subtest_id, q_num),
                "stimulusFile": soal_rel,
                "stimulusSize": {"width": sw, "height": sh, "bytes": soal_bytes},
            }

            if spec.has_options:
                opt_src = resolve_source_png(spec.subtest_id, q_num, "jawaban")
                opt_svg, ow, oh, opt_cells = export_options_svg(spec.subtest_id, opt_src)
                opt_rel = f"{spec.slug}/q{q_pad}-jawaban.svg"

                (BACKEND_BUNDLE_DIR / opt_rel).write_text(opt_svg, encoding="utf-8")
                shutil.copyfile(BACKEND_BUNDLE_DIR / opt_rel, DEV_MIRROR_DIR / opt_rel)

                opt_bytes = len(opt_svg.encode("utf-8"))
                total_files += 1
                total_bytes += opt_bytes
                total_cells += opt_cells

                entry["optionsFile"] = opt_rel
                entry["optionsSize"] = {"width": ow, "height": oh, "bytes": opt_bytes}

            manifest_items.append(entry)

    practice_items = export_practice_assets()

    manifest = {
        "package": "CFIT-3A",
        "totalQuestions": len(manifest_items),
        "totalPractices": len(practice_items),
        "totalSvgFiles": total_files,
        "totalVectorizedCells": total_cells,
        "totalBytes": total_bytes,
        "items": manifest_items,
        "practiceItems": practice_items,
    }
    (BACKEND_BUNDLE_DIR / "manifest.json").write_text(
        json.dumps(manifest, indent=2) + "\n", encoding="utf-8"
    )
    write_handoff_readme(BACKEND_BUNDLE_DIR, total_files, total_bytes)

    print(
        f"Exported {total_files} modern vector SVG files ({total_cells} cells) + "
        f"{len(practice_items)} practice items | "
        f"{total_bytes / 1024:.1f} KB total (avg {total_bytes / total_files / 1024:.2f} KB/file)"
    )


if __name__ == "__main__":
    main()
