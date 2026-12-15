"""Export TIU 5 scanned PNG question assets into clean, uniform-scale vector SVGs.

Reads the 30 confidential TIU 5 items (60 PNG strips: SOAL/1..30 & JAWABAN/1..30)
from `TIU 5/`, composites alpha onto white, segments each SOAL strip into 3
stimulus figures (s1..s3) and each JAWABAN strip into 5 options (opt-a..opt-e),
preserves exact relative figure sizes across all 8 figures of each question via a
shared uniform scale inside `viewBox="0 0 100 100"`, vectorizes at 6x
supersampling with unified BCS indigo fill (`#6366f1`), validates every SVG as
well-formed XML, and writes:
1. `private-backend-assets/tiu5/` (hand-off bundle with manifest.json & README.md)
2. `static/images/tiu5/questions/` (local gitignored dev mirror)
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
MIN_COMPONENT_AREA_6X = 36  # ~1.0 px^2 in source image; preserves dots & thin tips
APPROX_EPSILON_6X = 1.0
VIEWBOX_SIZE = 100.0
CANVAS_PAD = 12.0
MIN_SHARED_SPAN = 36.0
ARTWORK_FILL = "#6366f1"

OPTION_KEYS: tuple[str, ...] = ("a", "b", "c", "d", "e")

ROOT_DIR = Path(__file__).resolve().parent.parent
SOURCE_DIR = ROOT_DIR / "TIU 5"
BACKEND_BUNDLE_DIR = ROOT_DIR / "private-backend-assets" / "tiu5"
DEV_MIRROR_DIR = ROOT_DIR / "static" / "images" / "tiu5" / "questions"
PRACTICE_SOURCE_DIR = SOURCE_DIR / "CONTOH"
PRACTICE_STATIC_DIR = ROOT_DIR / "static" / "images" / "tiu5" / "practice"
PRACTICE_BACKEND_DIR = BACKEND_BUNDLE_DIR / "practice"
TOTAL_QUESTIONS = 30

CONTOH_SPECS: tuple[tuple[str, str, str], ...] = (
    ("example", "Contoh SOAL 1.png", "Contoh JAWABAN 1.png"),
    ("p01", "Latihan SOAL 1.png", "Latihan JAWABAN 1.png"),
    ("p02", "Latihan SOAL 2.png", "Latihan JAWABAN 2.png"),
)


@dataclass(frozen=True)
class FigureSlice:
    name: str
    crop_gray: np.ndarray
    ink_w: int
    ink_h: int


def fmt_coord(val: float) -> str:
    rounded = round(val, 1)
    if rounded == -0.0:
        rounded = 0.0
    text = f"{rounded:.1f}"
    return text[:-2] if text.endswith(".0") else text


def load_bgr_on_white(path: Path) -> np.ndarray:
    raw = cv2.imread(str(path), cv2.IMREAD_UNCHANGED)
    if raw is None:
        raise FileNotFoundError(f"Failed to read PNG: {path}")
    if raw.ndim == 2:
        return cv2.cvtColor(raw, cv2.COLOR_GRAY2BGR)
    if raw.shape[2] == 4:
        alpha = raw[:, :, 3:4].astype(np.float32) / 255.0
        rgb = raw[:, :, :3].astype(np.float32)
        composited = rgb * alpha + 255.0 * (1.0 - alpha)
        return composited.astype(np.uint8)
    return raw


def extract_clean_ink_mask_and_gray(bgr: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    b, g, r = cv2.split(bgr.astype(np.int16))
    blue_ink = ((b - r) >= 18) & (r < 215)
    dark_neutral = (r < 120) & (g < 120) & (b < 120)
    raw_mask = (blue_ink | dark_neutral).astype(np.uint8) * 255

    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(raw_mask)
    clean_mask = np.zeros_like(raw_mask)
    for idx in range(1, num_labels):
        if int(stats[idx, cv2.CC_STAT_AREA]) >= 3:
            clean_mask[labels == idx] = 255

    # Keep natural anti-aliasing only around valid ink strokes; pure white elsewhere
    dilated = cv2.dilate(clean_mask, np.ones((5, 5), np.uint8), iterations=1)
    red_gray = bgr[:, :, 2].copy()
    red_gray[dilated == 0] = 255
    return clean_mask, red_gray


def _find_zero_gaps(col_has_ink: np.ndarray, x_min: int, x_max: int) -> list[tuple[int, int, int, float]]:
    gaps: list[tuple[int, int, int, float]] = []
    in_gap = False
    gap_start = 0
    for x in range(x_min, x_max):
        if not col_has_ink[x] and not in_gap:
            gap_start = x
            in_gap = True
        elif col_has_ink[x] and in_gap:
            gaps.append((gap_start, x, x - gap_start, (gap_start + x) / 2.0))
            in_gap = False
    return gaps


def split_strip_columns(mask: np.ndarray, expected_count: int, label: str) -> list[tuple[int, int]]:
    col_has_ink = mask.sum(axis=0) > 0
    xs = np.where(col_has_ink)[0]
    if len(xs) == 0:
        raise ValueError(f"{label}: empty ink mask")

    x_min = int(xs[0])
    x_max = int(xs[-1]) + 1
    span = x_max - x_min
    gaps = _find_zero_gaps(col_has_ink, x_min, x_max)

    if expected_count == 3:
        g1 = [g for g in gaps if x_min + 0.12 * span <= g[3] <= x_min + 0.48 * span]
        g2 = [g for g in gaps if x_min + 0.48 * span <= g[3] <= x_min + 0.88 * span]
        if not g1 or not g2:
            raise ValueError(f"{label}: unable to locate 3-way splits (gaps={gaps})")
        s1 = int(round(max(g1, key=lambda g: g[2])[3]))
        s2 = int(round(max(g2, key=lambda g: g[2])[3]))
        bounds = [(x_min, s1), (s1, s2), (s2, x_max)]
    elif expected_count == 5:
        splits = [x_min]
        for idx in range(1, 5):
            target = x_min + span * (idx / 5.0)
            cands = [
                g for g in gaps if abs(g[3] - target) <= span * 0.12 and g[3] > splits[-1] + 5
            ]
            if not cands:
                raise ValueError(f"{label}: unable to locate 5-way split #{idx} (gaps={gaps})")
            best = max(cands, key=lambda g: g[2] - 0.15 * abs(g[3] - target))
            splits.append(int(round(best[3])))
        splits.append(x_max)
        bounds = [(splits[i], splits[i + 1]) for i in range(5)]
    else:
        raise ValueError(f"Unsupported expected_count: {expected_count}")

    for idx, (a, b) in enumerate(bounds):
        if mask[:, a:b].sum() == 0:
            raise ValueError(f"{label}: slice #{idx + 1} ({a}:{b}) has no ink")
    return bounds


def _find_ink_y_bands(col_mask: np.ndarray) -> list[tuple[int, int]]:
    row_has_ink = col_mask.sum(axis=1) > 0
    bands: list[tuple[int, int]] = []
    in_band = False
    start = 0
    for y in range(len(row_has_ink)):
        if row_has_ink[y] and not in_band:
            start = y
            in_band = True
        elif not row_has_ink[y] and in_band:
            bands.append((start, y))
            in_band = False
    if in_band:
        bands.append((start, len(row_has_ink)))
    return bands


def extract_figure_slices(
    path: Path, names: tuple[str, ...], label: str, strip_top_label: bool = False
) -> list[FigureSlice]:
    bgr = load_bgr_on_white(path)
    mask, clean_gray = extract_clean_ink_mask_and_gray(bgr)
    bounds = split_strip_columns(mask, len(names), label)

    slices: list[FigureSlice] = []
    for name, (x0, x1) in zip(names, bounds):
        sub_mask = mask[:, x0:x1].copy()
        col_gray = clean_gray[:, x0:x1].copy()

        if strip_top_label:
            bands = _find_ink_y_bands(sub_mask)
            if len(bands) < 2:
                raise ValueError(
                    f"{label} {name}: expected >=2 vertical ink bands to strip top label (found {bands})"
                )
            label_end = bands[0][1]
            sub_mask[:label_end, :] = 0
            col_gray[:label_end, :] = 255

        ys, xs = np.where(sub_mask > 0)
        if len(xs) == 0:
            raise ValueError(f"{label} {name}: empty slice")
        pad_px = 2
        y_min = max(0, int(ys.min()) - pad_px)
        y_max = min(col_gray.shape[0], int(ys.max()) + 1 + pad_px)
        x_min = max(0, int(xs.min()) - pad_px)
        x_max = min(col_gray.shape[1], int(xs.max()) + 1 + pad_px)

        ink_w = int(xs.max()) + 1 - int(xs.min())
        ink_h = int(ys.max()) + 1 - int(ys.min())
        slices.append(
            FigureSlice(
                name=name,
                crop_gray=col_gray[y_min:y_max, x_min:x_max],
                ink_w=ink_w,
                ink_h=ink_h,
            )
        )
    return slices


def vectorize_figure_to_svg(
    fig: FigureSlice, shared_scale: float, label: str
) -> tuple[str, int]:
    ch, cw = fig.crop_gray.shape
    if ch < 2 or cw < 2:
        raise ValueError(f"{label}: figure crop too small ({cw}x{ch})")

    upscaled = cv2.resize(
        fig.crop_gray,
        (cw * UPSCALE_FACTOR, ch * UPSCALE_FACTOR),
        interpolation=cv2.INTER_CUBIC,
    )
    blurred = cv2.GaussianBlur(upscaled, (3, 3), 0.7)
    _, binary = cv2.threshold(blurred, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)

    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(binary)
    clean_mask = np.zeros_like(binary)
    for idx in range(1, num_labels):
        if int(stats[idx, cv2.CC_STAT_AREA]) >= MIN_COMPONENT_AREA_6X:
            clean_mask[labels == idx] = 255

    contours, _ = cv2.findContours(clean_mask, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    polys: list[np.ndarray] = []
    min_x, min_y = float("inf"), float("inf")
    max_x, max_y = float("-inf"), float("-inf")

    for cnt in contours:
        if len(cnt) < 3:
            continue
        approx = cv2.approxPolyDP(cnt, APPROX_EPSILON_6X, True)
        pts = approx.reshape(-1, 2).astype(np.float64) / UPSCALE_FACTOR
        if len(pts) < 3:
            continue
        polys.append(pts)
        min_x = min(min_x, float(pts[:, 0].min()))
        min_y = min(min_y, float(pts[:, 1].min()))
        max_x = max(max_x, float(pts[:, 0].max()))
        max_y = max(max_y, float(pts[:, 1].max()))

    if not polys:
        raise ValueError(f"{label}: vectorization produced no contours")

    span_w = max_x - min_x
    span_h = max_y - min_y
    out_w = span_w * shared_scale
    out_h = span_h * shared_scale
    off_x = (VIEWBOX_SIZE - out_w) / 2.0
    off_y = (VIEWBOX_SIZE - out_h) / 2.0

    subpaths: list[str] = []
    for pts in polys:
        mapped = np.empty_like(pts)
        mapped[:, 0] = off_x + (pts[:, 0] - min_x) * shared_scale
        mapped[:, 1] = off_y + (pts[:, 1] - min_y) * shared_scale
        cmds = [
            f"{'M' if i == 0 else 'L'}{fmt_coord(px)} {fmt_coord(py)}"
            for i, (px, py) in enumerate(mapped)
        ]
        subpaths.append("".join(cmds) + "Z")

    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {int(VIEWBOX_SIZE)} {int(VIEWBOX_SIZE)}">'
        f'<path fill="{ARTWORK_FILL}" fill-rule="evenodd" d="{"".join(subpaths)}"/>'
        "</svg>"
    )
    ET.fromstring(svg)
    return svg, len(svg.encode("utf-8"))


def write_handoff_readme(target_dir: Path, total_files: int, total_bytes: int) -> None:
    content = f"""# TIU 5 Clean Vector SVG Question Assets (CONFIDENTIAL)

Bundle ini berisi **{total_files} file SVG vektor bersih** ({total_bytes / 1024:.1f} KB total) untuk **30 soal aktif TIU 5** serta `manifest.json` sebagai acuan integrasi endpoint `GET /api/tests/tiu`.

Setiap soal terdiri dari 8 file (`s1.svg`, `s2.svg`, `s3.svg` dan `opt-a.svg`–`opt-e.svg`) dengan `viewBox="0 0 100 100"`, warna tunggal seragam (`#6366f1`), dan **skala seragam per soal** agar perbandingan ukuran antar-gambar (besar vs kecil) tetap 100% akurat.

## Struktur Direktori
- `q01/` s.d. `q30/` — masing-masing berisi `s1.svg`, `s2.svg`, `s3.svg`, `opt-a.svg`, `opt-b.svg`, `opt-c.svg`, `opt-d.svg`, `opt-e.svg`
- `manifest.json` — Metadata 30 item (`index`, `questionIndex`, `stimuliFiles`, `optionFiles`)

## Panduan Keamanan Produksi (Backend)
1. **Jangan taruh file SVG ini di folder public/static frontend atau repository publik.**
2. Simpan di **private object storage** (S3/MinIO/GCS/R2) atau folder private server backend.
3. Sajikan ke frontend melalui **Signed URL sementara** atau **Protected Media Endpoint** (`/api/media/tiu/:assetId`) dengan validasi sesi login aktif dan header `Cache-Control: private, no-store`.
4. `Content-Type` wajib `image/svg+xml`.
"""
    (target_dir / "README.md").write_text(content, encoding="utf-8")


def export_practice_assets() -> list[dict[str, object]]:
    """Exports TIU 5 example and practice PNGs from TIU 5/CONTOH/ with per-column label stripping."""
    if not PRACTICE_SOURCE_DIR.exists():
        return []

    practice_items: list[dict[str, object]] = []
    for slug, soal_file, jwb_file in CONTOH_SPECS:
        soal_path = PRACTICE_SOURCE_DIR / soal_file
        jwb_path = PRACTICE_SOURCE_DIR / jwb_file

        stim_slices = extract_figure_slices(
            soal_path, ("s1", "s2", "s3"), f"CONTOH/{soal_file}", strip_top_label=True
        )
        opt_slices = extract_figure_slices(
            jwb_path,
            tuple(f"opt-{k}" for k in OPTION_KEYS),
            f"CONTOH/{jwb_file}",
            strip_top_label=True,
        )
        all_slices = stim_slices + opt_slices

        max_span = max(
            MIN_SHARED_SPAN,
            *(float(max(s.ink_w, s.ink_h)) for s in all_slices),
        )
        shared_scale = (VIEWBOX_SIZE - 2.0 * CANVAS_PAD) / max_span

        static_dir = PRACTICE_STATIC_DIR / slug
        backend_dir = PRACTICE_BACKEND_DIR / slug
        static_dir.mkdir(parents=True, exist_ok=True)
        backend_dir.mkdir(parents=True, exist_ok=True)

        stim_files: list[str] = []
        opt_files: dict[str, str] = {}

        for fig in all_slices:
            svg, _ = vectorize_figure_to_svg(fig, shared_scale, f"practice/{slug}/{fig.name}")
            rel = f"{slug}/{fig.name}.svg"
            static_out = PRACTICE_STATIC_DIR / rel
            static_out.write_text(svg, encoding="utf-8")
            shutil.copyfile(static_out, PRACTICE_BACKEND_DIR / rel)

            if fig.name.startswith("s"):
                stim_files.append(rel)
            else:
                opt_files[fig.name.split("-")[1].upper()] = rel

        practice_items.append(
            {
                "slug": slug,
                "questionIndex": 3,
                "stimuliFiles": stim_files,
                "optionFiles": opt_files,
            }
        )

    return practice_items


def main() -> None:
    if not SOURCE_DIR.exists():
        raise FileNotFoundError(f"Source directory not found: {SOURCE_DIR}")

    manifest_items: list[dict[str, object]] = []
    total_files = 0
    total_bytes = 0

    for q_idx in range(TOTAL_QUESTIONS):
        q_num = q_idx + 1
        q_slug = f"q{q_num:02d}"
        soal_path = SOURCE_DIR / "SOAL" / f"{q_num}.png"
        jwb_path = SOURCE_DIR / "JAWABAN" / f"{q_num}.png"

        stim_slices = extract_figure_slices(soal_path, ("s1", "s2", "s3"), f"SOAL/{q_num}.png")
        opt_slices = extract_figure_slices(
            jwb_path, tuple(f"opt-{k}" for k in OPTION_KEYS), f"JAWABAN/{q_num}.png"
        )
        all_slices = stim_slices + opt_slices

        max_span = max(
            MIN_SHARED_SPAN,
            *(float(max(s.ink_w, s.ink_h)) for s in all_slices),
        )
        shared_scale = (VIEWBOX_SIZE - 2.0 * CANVAS_PAD) / max_span

        backend_q_dir = BACKEND_BUNDLE_DIR / q_slug
        mirror_q_dir = DEV_MIRROR_DIR / q_slug
        backend_q_dir.mkdir(parents=True, exist_ok=True)
        mirror_q_dir.mkdir(parents=True, exist_ok=True)

        stim_files: list[str] = []
        opt_files: dict[str, str] = {}

        for fig in all_slices:
            svg, byte_len = vectorize_figure_to_svg(fig, shared_scale, f"{q_slug}/{fig.name}")
            rel = f"{q_slug}/{fig.name}.svg"
            out_path = BACKEND_BUNDLE_DIR / rel
            out_path.write_text(svg, encoding="utf-8")
            shutil.copyfile(out_path, DEV_MIRROR_DIR / rel)

            total_files += 1
            total_bytes += byte_len
            if fig.name.startswith("s"):
                stim_files.append(rel)
            else:
                opt_files[fig.name.split("-")[1].upper()] = rel

        manifest_items.append(
            {
                "index": q_idx,
                "questionIndex": 3,
                "stimuliFiles": stim_files,
                "optionFiles": opt_files,
            }
        )

    practice_items = export_practice_assets()

    manifest = {
        "package": "TIU-5",
        "totalQuestions": TOTAL_QUESTIONS,
        "totalPractices": len(practice_items),
        "totalSvgFiles": total_files,
        "totalBytes": total_bytes,
        "items": manifest_items,
        "practiceItems": practice_items,
    }
    (BACKEND_BUNDLE_DIR / "manifest.json").write_text(
        json.dumps(manifest, indent=2) + "\n", encoding="utf-8"
    )
    write_handoff_readme(BACKEND_BUNDLE_DIR, total_files, total_bytes)

    print(
        f"Exported {total_files} TIU 5 vector SVG files + {len(practice_items)} CONTOH/practice sets | "
        f"{total_bytes / 1024:.1f} KB total (avg {total_bytes / total_files / 1024:.2f} KB/file)"
    )


if __name__ == "__main__":
    main()
