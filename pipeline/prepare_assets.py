"""Prepare authentic brand assets under pipeline/assets/real/.

Sources (all real local assets, Unicode-safe I/O via Pillow / OpenCV imdecode):
1. gung_doitim (9:16, 1080x1920):
   - Reference: d:/Downloads/Keo Ngam Gung Thao Moc.png
   - Clean BG:  d:/Downloads/Ginger Herb Tabletop.png
   - Cutout:    Cropped authentic jar region from reference with soft alpha feather
   - Iter 0:    Real AI-generated bad-text frame from V04_hailuo_cozy_badtext_15s.mp4
2. argo_nutri (16:9, 1920x1080):
   - Reference: d:/Downloads/Cua Hang Argo Nutri.png
   - Iter 0:    Color-shifted warm cast + low-contrast copy + safe-zone clipping draft
3. rau_ma (1:1, 1080x1080):
   - Reference: Sharpest product frame from d:/Downloads/Bot Rau Ma Dau Xanh.mp4
   - Iter 0:    Washed-out bright glare + warm cast + edge-clipped draft
4. greensm_mismatch (1:1, 1080x1080 — intentional escalation demo):
   - Reference: pipeline/assets/raw/greensm_iter0.png (real Xanh SM taxi branding)
   - Iter 0:    pipeline/assets/raw/greensm_hero_clean.png (generic teal sedan — wrong vehicle!)
"""

from __future__ import annotations

from pathlib import Path
from typing import Tuple

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
REAL_DIR = ROOT / "pipeline" / "assets" / "real"
RAW_DIR = ROOT / "pipeline" / "assets" / "raw"

GUNG_REF_SRC = Path(r"d:\Downloads\Keo Ngam Gung Thao Moc.png")
GUNG_BG_SRC = Path(r"d:\Downloads\Ginger Herb Tabletop.png")
GUNG_BAD_VIDEO = Path(
    r"d:\My folder\YoutubeDL\challenges\day3-branded-video-eval\assets\videos\V04_hailuo_cozy_badtext_15s.mp4"
)
ARGO_REF_SRC = Path(r"d:\Downloads\Cua Hang Argo Nutri.png")
RAUMA_VIDEO = Path(r"d:\Downloads\Bot Rau Ma Dau Xanh.mp4")


def _load_font(size: int, bold: bool = True) -> ImageFont.FreeTypeFont:
    candidates = (
        [r"C:\Windows\Fonts\segoeuib.ttf", r"C:\Windows\Fonts\arialbd.ttf", r"C:\Windows\Fonts\tahomabd.ttf"]
        if bold
        else [r"C:\Windows\Fonts\segoeui.ttf", r"C:\Windows\Fonts\arial.ttf", r"C:\Windows\Fonts\tahoma.ttf"]
    )
    for path in candidates:
        if Path(path).exists():
            return ImageFont.truetype(path, size=size)
    return ImageFont.load_default()


def _cover_resize(img: Image.Image, target_w: int, target_h: int) -> Image.Image:
    iw, ih = img.size
    src_ratio = iw / max(1, ih)
    dst_ratio = target_w / max(1, target_h)
    if src_ratio > dst_ratio:
        new_w = int(round(ih * dst_ratio))
        left = (iw - new_w) // 2
        cropped = img.crop((left, 0, left + new_w, ih))
    else:
        new_h = int(round(iw / dst_ratio))
        top = (ih - new_h) // 2
        cropped = img.crop((0, top, iw, top + new_h))
    return cropped.resize((target_w, target_h), Image.Resampling.LANCZOS)


def _laplacian_var(rgb: np.ndarray) -> float:
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    return float(cv2.Laplacian(gray, cv2.CV_64F).var())


def _extract_best_frame(video_path: Path, t_range: Tuple[float, float], samples: int = 12) -> np.ndarray:
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise RuntimeError(f"Cannot open video: {video_path}")
    fps = cap.get(cv2.CAP_PROP_FPS) or 24.0
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 1)
    duration = total_frames / max(1.0, fps)
    t0 = max(0.0, min(duration - 0.2, t_range[0]))
    t1 = max(t0 + 0.1, min(duration - 0.1, t_range[1]))

    best_rgb = None
    best_score = -1.0
    for idx in range(samples):
        t = t0 + (t1 - t0) * (idx / max(1, samples - 1))
        cap.set(cv2.CAP_PROP_POS_MSEC, t * 1000.0)
        ok, bgr = cap.read()
        if not ok or bgr is None:
            continue
        rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
        sharp = _laplacian_var(rgb)
        if sharp > best_score:
            best_score = sharp
            best_rgb = rgb
    cap.release()
    if best_rgb is None:
        raise RuntimeError(f"Could not read frames from {video_path}")
    return best_rgb


def _make_jar_cutout_png(ref_img: Image.Image, bg_img: Image.Image) -> Image.Image:
    """Extract the real ginger lozenge jar from the reference photo against the clean tabletop."""
    ref_1080 = _cover_resize(ref_img.convert("RGB"), 1080, 1920)
    bg_1080 = _cover_resize(bg_img.convert("RGB"), 1080, 1920)

    ref_arr = np.array(ref_1080, dtype=np.int16)
    bg_arr = np.array(bg_1080, dtype=np.int16)

    # Pixel diff between exact-aligned tabletop background and jar photo isolates the jar cleanly
    diff = np.linalg.norm(ref_arr - bg_arr, axis=2)

    # Restrict strictly to the jar zone so we exclude the baked headline/CTA banners on ref_img
    y0, y1 = int(1920 * 0.205), int(1920 * 0.608)
    x0, x1 = int(1080 * 0.13), int(1080 * 0.80)
    roi_mask = np.zeros((1920, 1080), dtype=np.uint8)
    roi_mask[y0:y1, x0:x1] = (diff[y0:y1, x0:x1] > 18.0).astype(np.uint8) * 255

    # Clean morphological closing + fill interior holes so jar glass & label stay solid
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17))
    roi_mask = cv2.morphologyEx(roi_mask, cv2.MORPH_CLOSE, kernel)
    roi_mask = cv2.morphologyEx(roi_mask, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))

    # Keep only largest connected component (the jar itself)
    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(roi_mask)
    if num_labels > 1:
        largest = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
        clean_mask = np.where(labels == largest, 255, 0).astype(np.uint8)
    else:
        clean_mask = roi_mask

    # Fill any internal holes inside the jar silhouette
    contours, _ = cv2.findContours(clean_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    filled = np.zeros_like(clean_mask)
    cv2.drawContours(filled, contours, -1, 255, thickness=cv2.FILLED)

    # Feather alpha edge softly so compositing looks seamless
    alpha = cv2.GaussianBlur(filled, (5, 5), 0)

    rgba = np.dstack([np.array(ref_1080, dtype=np.uint8), alpha])
    return Image.fromarray(rgba, mode="RGBA")


def _apply_warm_cast(arr: np.ndarray, strength: float = 0.55) -> np.ndarray:
    out = arr.astype(np.float32)
    out[..., 0] = np.clip(out[..., 0] * (1.0 + 0.36 * strength) + 34.0 * strength, 0, 255)
    out[..., 1] = np.clip(out[..., 1] * (1.0 + 0.06 * strength) + 12.0 * strength, 0, 255)
    out[..., 2] = np.clip(out[..., 2] * (1.0 - 0.52 * strength), 0, 255)
    return out.astype(np.uint8)


def _apply_bright_washout(arr: np.ndarray, factor: float = 0.48, lift: float = 122.0) -> np.ndarray:
    out = arr.astype(np.float32) * factor + lift
    return np.clip(out, 0, 255).astype(np.uint8)


def _make_argo_iter0(ref_1920: Image.Image) -> Image.Image:
    """Realistic bad draft: warm color cast + low-contrast copy + safe-zone clipping."""
    arr = _apply_warm_cast(np.array(ref_1920), strength=0.65)
    img = Image.fromarray(arr).convert("RGBA")
    overlay = Image.new("RGBA", img.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    # Low-contrast pale text placed right over bright clouds/foliage and touching edge danger band
    f_h = _load_font(66, bold=True)
    f_s = _load_font(34, bold=True)
    f_cta = _load_font(30, bold=True)
    draw.text((18, 18), "Nong San Sach Nuoi Duong Suc Khoe", font=f_h, fill=(252, 250, 240, 215))
    draw.text((20, 960), "Ca phe rang moc - Hat dieu tuoi ngon", font=f_s, fill=(248, 245, 225, 200))
    draw.rounded_rectangle([14, 1004, 390, 1068], radius=18, fill=(235, 220, 175, 210))
    draw.text((48, 1018), "Kham pha san pham", font=f_cta, fill=(255, 252, 245, 230))
    return Image.alpha_composite(img, overlay).convert("RGB")


def _make_rauma_iter0(ref_1080: Image.Image) -> Image.Image:
    """Realistic bad draft: washed-out glare + warm tint + low-contrast edge-clipped text."""
    arr = _apply_warm_cast(np.array(ref_1080), strength=0.52)
    arr = _apply_bright_washout(arr, factor=0.62, lift=82.0)
    img = Image.fromarray(arr).convert("RGBA")
    overlay = Image.new("RGBA", img.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    f_h = _load_font(56, bold=True)
    f_s = _load_font(30, bold=True)
    draw.text((14, 14), "Bot Rau Ma Dau Xanh", font=f_h, fill=(255, 252, 240, 215))
    draw.text((18, 1016), "Thanh nhiet moi ngay - Mua ngay hom nay", font=f_s, fill=(250, 245, 225, 210))
    return Image.alpha_composite(img, overlay).convert("RGB")


def main() -> None:
    REAL_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Gừng - Dồi Tím (Thiên Tâm Phúc, 9:16)
    gung_ref = Image.open(GUNG_REF_SRC).convert("RGB")
    gung_bg = Image.open(GUNG_BG_SRC).convert("RGB")
    gung_ref_1080 = _cover_resize(gung_ref, 1080, 1920)
    gung_bg_1080 = _cover_resize(gung_bg, 1080, 1920)
    gung_ref_1080.save(REAL_DIR / "gung_ref.png")
    gung_bg_1080.save(REAL_DIR / "gung_bg_clean.png")

    cutout = _make_jar_cutout_png(gung_ref, gung_bg)
    cutout.save(REAL_DIR / "gung_jar_cutout.png")

    bad_frame_rgb = _extract_best_frame(GUNG_BAD_VIDEO, (4.0, 9.5), samples=12)
    gung_iter0 = _cover_resize(Image.fromarray(bad_frame_rgb), 1080, 1920)
    gung_iter0.save(REAL_DIR / "gung_iter0.png")

    # 2. Argo Nutri (16:9)
    argo_ref = _cover_resize(Image.open(ARGO_REF_SRC).convert("RGB"), 1920, 1080)
    argo_ref.save(REAL_DIR / "argo_ref.png")
    argo_iter0 = _make_argo_iter0(argo_ref)
    argo_iter0.save(REAL_DIR / "argo_iter0.png")

    # 3. Bột Rau Má Đậu Xanh (1:1)
    rauma_frame = _extract_best_frame(RAUMA_VIDEO, (1.5, 8.5), samples=14)
    rauma_ref = _cover_resize(Image.fromarray(rauma_frame), 1080, 1080)
    rauma_ref.save(REAL_DIR / "rauma_ref.png")
    rauma_iter0 = _make_rauma_iter0(rauma_ref)
    rauma_iter0.save(REAL_DIR / "rauma_iter0.png")

    # 4. Xanh SM Mismatch (1:1 — intentional escalation demo)
    greensm_ref = _cover_resize(Image.open(RAW_DIR / "greensm_iter0.png").convert("RGB"), 1080, 1080)
    greensm_wrong = _cover_resize(Image.open(RAW_DIR / "greensm_hero_clean.png").convert("RGB"), 1080, 1080)
    greensm_ref.save(REAL_DIR / "greensm_ref.png")
    greensm_wrong.save(REAL_DIR / "greensm_mismatch_iter0.png")

    # Also save a composite preview verifying the cutout aligns cleanly on the background
    preview = gung_bg_1080.convert("RGBA")
    preview = Image.alpha_composite(preview, cutout)
    preview.convert("RGB").save(REAL_DIR / "_verify_gung_composite.jpg", quality=90)

    print("Prepared real assets in:", REAL_DIR)
    for p in sorted(REAL_DIR.iterdir()):
        print(f"  {p.name:32s} {p.stat().st_size:>10,d} bytes")


if __name__ == "__main__":
    main()
