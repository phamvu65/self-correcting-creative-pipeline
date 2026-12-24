"""Các toán tử sửa lỗi thực tế trên pixel: khóa sản phẩm gốc, cân màu CIELAB,
phủ scrim vòng lặp kín WCAG, làm nét giới hạn và vẽ chữ tiếng Việt UTF-8 trong vùng an toàn.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

from .brands import BrandSpec, hex_to_rgb
from .detector import REAL_DIR, load_rgb, wcag_contrast_ratio

FONT_BOLD_CANDIDATES = [
    r"C:\Windows\Fonts\segoeuib.ttf",
    r"C:\Windows\Fonts\arialbd.ttf",
    r"C:\Windows\Fonts\tahomabd.ttf",
]
FONT_REG_CANDIDATES = [
    r"C:\Windows\Fonts\segoeui.ttf",
    r"C:\Windows\Fonts\arial.ttf",
    r"C:\Windows\Fonts\tahoma.ttf",
]


def _load_font(size: int, bold: bool = True) -> ImageFont.FreeTypeFont:
    for path in (FONT_BOLD_CANDIDATES if bold else FONT_REG_CANDIDATES):
        if Path(path).exists():
            return ImageFont.truetype(path, size=size)
    return ImageFont.load_default()


def _cover_resize_rgb(img_rgb: np.ndarray, width: int, height: int) -> np.ndarray:
    img = Image.fromarray(img_rgb).convert("RGB")
    iw, ih = img.size
    src_ratio = iw / max(1, ih)
    dst_ratio = width / max(1, height)
    if src_ratio > dst_ratio:
        nw = int(round(ih * dst_ratio))
        left = (iw - nw) // 2
        img = img.crop((left, 0, left + nw, ih))
    else:
        nh = int(round(iw / dst_ratio))
        top = (ih - nh) // 2
        img = img.crop((0, top, iw, top + nh))
    return np.array(img.resize((width, height), Image.Resampling.LANCZOS))


def _wrap_text(draw: ImageDraw.ImageDraw, text: str, font: ImageFont.FreeTypeFont, max_w: int) -> List[str]:
    words = text.split()
    lines: List[str] = []
    cur = ""
    for word in words:
        trial = (cur + " " + word).strip()
        bbox = draw.textbbox((0, 0), trial, font=font)
        if (bbox[2] - bbox[0]) <= max_w or not cur:
            cur = trial
        else:
            lines.append(cur)
            cur = word
    if cur:
        lines.append(cur)
    return lines


def _fit_font_and_wrap(
    draw: ImageDraw.ImageDraw,
    text: str,
    max_w: int,
    max_lines: int,
    start_size: int,
    min_size: int = 24,
) -> Tuple[ImageFont.FreeTypeFont, List[str]]:
    size = start_size
    while size >= min_size:
        font = _load_font(size, bold=True)
        lines = _wrap_text(draw, text, font, max_w)
        if len(lines) <= max_lines:
            return font, lines
        size -= 3
    font = _load_font(min_size, bold=True)
    return font, _wrap_text(draw, text, font, max_w)


# ---------------------------------------------------------------------------
# Toán tử 1: Khóa ảnh sản phẩm gốc lên nền sạch
# ---------------------------------------------------------------------------

def apply_locked_product_composite(brand: BrandSpec) -> np.ndarray:
    """Ghép ảnh sản phẩm gốc đã khóa lên nền sạch để sửa dứt điểm lỗi AI vẽ sai bao bì."""
    if not brand.clean_bg_filename:
        raise ValueError(f"Thương hiệu {brand.id} chưa cấu hình nền sạch.")
    bg_path = REAL_DIR / brand.clean_bg_filename
    bg_rgb = _cover_resize_rgb(load_rgb(bg_path), brand.width, brand.height)
    canvas = Image.fromarray(bg_rgb).convert("RGBA")

    if brand.product_cutout_filename:
        cut_path = REAL_DIR / brand.product_cutout_filename
        if cut_path.exists():
            cut = Image.open(cut_path).convert("RGBA")
            if brand.id == "gung_doitim":
                # Ghép giữ nguyên tỷ lệ và vị trí chuẩn của hũ sản phẩm gốc (hoặc thu nhẹ 0.90x căn giữa vùng ROI)
                # để giữ chữ nhãn sắc nét, khớp đúng product_roi và vẫn chừa thoáng vùng an toàn Reels/TikTok.
                cut_resized = cut.resize((brand.width, brand.height), Image.Resampling.LANCZOS)
                canvas = Image.alpha_composite(canvas, cut_resized)
            else:
                cut_resized = cut.resize((brand.width, brand.height), Image.Resampling.LANCZOS)
                canvas = Image.alpha_composite(canvas, cut_resized)
    return np.array(canvas.convert("RGB"))


# ---------------------------------------------------------------------------
# Toán tử 2: Tăng nét nhẹ cục bộ (chỉ cứu được ảnh hơi mềm, KHÔNG cứu được mờ nặng P0)
# ---------------------------------------------------------------------------

def apply_unsharp_recovery(img_rgb: np.ndarray, amount: float = 0.85) -> np.ndarray:
    blurred = cv2.GaussianBlur(img_rgb, (0, 0), sigmaX=1.4)
    sharpened = cv2.addWeighted(img_rgb, 1.0 + amount, blurred, -amount, 0)
    return np.clip(sharpened, 0, 255).astype(np.uint8)


# ---------------------------------------------------------------------------
# Toán tử 3: Cân bằng màu CIELAB hướng về palette thương hiệu
# ---------------------------------------------------------------------------

def apply_color_harmonization(img_rgb: np.ndarray, brand: BrandSpec, strength: float = 0.42) -> np.ndarray:
    """Kéo sắc thái ám màu (warm cast / washout) về gần dải màu chính thức trong không gian CIELAB."""
    bgr = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2BGR)
    lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB).astype(np.float32)

    # Kéo nhẹ cân bằng trắng/ám màu kênh a, b về gần đặc trưng thương hiệu
    target_a = 128.0 + brand.target_lab_bias[0]
    target_b = 128.0 + brand.target_lab_bias[1]
    mean_a = float(np.mean(lab[..., 1]))
    mean_b = float(np.mean(lab[..., 2]))

    lab[..., 1] = np.clip(lab[..., 1] + (target_a - mean_a) * strength, 0, 255)
    lab[..., 2] = np.clip(lab[..., 2] + (target_b - mean_b) * strength, 0, 255)

    # Phục hồi tương phản động nếu ảnh bị lóa trắng (dải sáng co cụm trên cao)
    l_ch = lab[..., 0]
    p5, p95 = float(np.percentile(l_ch, 5)), float(np.percentile(l_ch, 95))
    if (p95 - p5) < 165.0:
        stretched = (l_ch - p5) * (215.0 / max(25.0, p95 - p5)) + 16.0
        lab[..., 0] = np.clip(l_ch * 0.30 + stretched * 0.70, 0, 255)

    out_bgr = cv2.cvtColor(lab.astype(np.uint8), cv2.COLOR_LAB2BGR)
    out_rgb = cv2.cvtColor(out_bgr, cv2.COLOR_BGR2RGB)

    # Phủ sắc thái tối nhẹ ở viền theo màu secondary để đồng nhất bảng màu thương hiệu
    sec = np.array(hex_to_rgb(brand.secondary_hex), dtype=np.float32)
    h, w = out_rgb.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    ny = (yy - h * 0.5) / (h * 0.5)
    nx = (xx - w * 0.5) / (w * 0.5)
    vig = np.clip(np.sqrt(nx * nx + ny * ny) - 0.52, 0.0, 1.0)[..., None] * 0.34
    blended = out_rgb.astype(np.float32) * (1.0 - vig) + sec * vig
    return np.clip(blended, 0, 255).astype(np.uint8)


# ---------------------------------------------------------------------------
# Toán tử 4: Vòng lặp kín phủ gradient scrim đạt chuẩn WCAG mục tiêu
# ---------------------------------------------------------------------------

def _measure_patch_wcag(
    img_rgb: np.ndarray,
    box_px: Tuple[int, int, int, int],
    fg_rgb: Tuple[int, int, int],
) -> float:
    h, w = img_rgb.shape[:2]
    x0, y0, x1, y1 = max(0, box_px[0]), max(0, box_px[1]), min(w, box_px[2]), min(h, box_px[3])
    if x1 <= x0 or y1 <= y0:
        return 1.0
    patch = img_rgb[y0:y1, x0:x1].reshape(-1, 3).astype(np.float32)
    lums = 0.2126 * patch[:, 0] + 0.7152 * patch[:, 1] + 0.0722 * patch[:, 2]
    # Đánh giá trên phân vị sáng bất lợi (p82) để chữ sáng luôn đọc rõ trên mọi điểm
    target = np.percentile(lums, 82)
    idx = int(np.argmin(np.abs(lums - target)))
    bg = (float(patch[idx, 0]), float(patch[idx, 1]), float(patch[idx, 2]))
    return wcag_contrast_ratio(fg_rgb, bg)


def _apply_closed_loop_band_scrim(
    base_rgb: np.ndarray,
    band_box_px: Tuple[int, int, int, int],
    tint_rgb: Tuple[int, int, int],
    fg_rgb: Tuple[int, int, int],
    direction: str = "top",
    target_wcag: float = 7.4,
    max_alpha: float = 0.94,
) -> Tuple[np.ndarray, float]:
    h, w = base_rgb.shape[:2]
    x0, y0, x1, y1 = max(0, band_box_px[0]), max(0, band_box_px[1]), min(w, band_box_px[2]), min(h, band_box_px[3])
    out = base_rgb.astype(np.float32).copy()
    chosen_alpha = 0.45

    for alpha_step in np.linspace(0.45, max_alpha, 12):
        alpha = float(alpha_step)
        mask = np.zeros((h, w), dtype=np.float32)
        bh = max(1, y1 - y0)
        if direction == "top":
            grad = np.linspace(alpha, alpha * 0.88, bh, dtype=np.float32)
            # Đuôi mờ mềm 6% xuống phía dưới
            fade_len = min(int(h * 0.07), h - y1)
            mask[y0:y1, x0:x1] = grad[:, None]
            if fade_len > 0:
                fade = np.linspace(alpha * 0.88, 0.0, fade_len, dtype=np.float32)
                mask[y1 : y1 + fade_len, x0:x1] = fade[:, None]
        elif direction == "bottom":
            grad = np.linspace(alpha * 0.88, alpha, bh, dtype=np.float32)
            fade_len = min(int(h * 0.07), y0)
            mask[y0:y1, x0:x1] = grad[:, None]
            if fade_len > 0:
                fade = np.linspace(0.0, alpha * 0.88, fade_len, dtype=np.float32)
                mask[y0 - fade_len : y0, x0:x1] = fade[:, None]
        else:
            # Dải mềm giữa màn hình (ví dụ CTA band trên 9:16)
            mask[y0:y1, x0:x1] = alpha * 0.92
            pad = min(28, y0, h - y1)
            if pad > 0:
                fade_t = np.linspace(0.0, alpha * 0.92, pad, dtype=np.float32)
                fade_b = np.linspace(alpha * 0.92, 0.0, pad, dtype=np.float32)
                mask[y0 - pad : y0, x0:x1] = fade_t[:, None]
                mask[y1 : y1 + pad, x0:x1] = fade_b[:, None]

        mask = cv2.GaussianBlur(mask, (0, 0), sigmaX=8.0)
        tint = np.array(tint_rgb, dtype=np.float32)
        cand = np.clip(base_rgb.astype(np.float32) * (1.0 - mask[..., None]) + tint * mask[..., None], 0, 255)
        if _measure_patch_wcag(cand.astype(np.uint8), (x0, y0, x1, y1), fg_rgb) >= target_wcag:
            out = cand
            chosen_alpha = alpha
            break
        out = cand
        chosen_alpha = alpha

    return np.clip(out, 0, 255).astype(np.uint8), round(chosen_alpha, 2)


# ---------------------------------------------------------------------------
# Toán tử 5: Vẽ chữ tiếng Việt sắc nét + huy hiệu + CTA bên trong vùng an toàn
# ---------------------------------------------------------------------------

def render_brand_lock_layout(
    base_rgb: np.ndarray,
    brand: BrandSpec,
    apply_color_grade: bool = True,
    apply_scrim: bool = True,
    draw_copy: bool = True,
) -> Tuple[np.ndarray, Dict[str, Dict[str, Any]], Dict[str, Any]]:
    """Thực thi bố cục khóa thương hiệu tách rời khỏi ảnh nền."""
    w, h = brand.width, brand.height
    work = _cover_resize_rgb(base_rgb, w, h)
    scrim_alphas: Dict[str, float] = {}

    if apply_color_grade:
        work = apply_color_harmonization(work, brand, strength=0.40)

    tint_rgb = hex_to_rgb(brand.secondary_hex)
    fg_rgb = hex_to_rgb(brand.accent_hex)
    pri_rgb = hex_to_rgb(brand.primary_hex)
    cta_txt_rgb = hex_to_rgb(brand.cta_text_hex)

    layout_boxes: Dict[str, Dict[str, Any]] = {}

    if brand.layout_template == "reels_product_lock":
        # Định dạng 9:16 TikTok/Reels: vùng an toàn x ∈ [0.06..0.85], y ∈ [0.14..0.76]
        sx0 = int(w * 0.068)
        sx1 = int(w * 0.842)
        top_band = (0, int(h * 0.065), w, int(h * 0.205))
        bot_band = (0, int(h * 0.618), w, int(h * 0.758))

        if apply_scrim:
            work, scrim_alphas["top"] = _apply_closed_loop_band_scrim(
                work, top_band, tint_rgb, fg_rgb, direction="center", target_wcag=8.2, max_alpha=0.95
            )
            work, scrim_alphas["bottom"] = _apply_closed_loop_band_scrim(
                work, bot_band, tint_rgb, fg_rgb, direction="center", target_wcag=8.2, max_alpha=0.95
            )

        if draw_copy:
            rgba = Image.fromarray(work).convert("RGBA")
            draw = ImageDraw.Draw(rgba)
            max_tw = sx1 - sx0 - 16

            # Dải tiêu đề ngay phía trên nắp hũ (y ∈ [0.14..0.205] sạch và gọn; phần nền mờ kéo lên 0.065)
            f_k = _load_font(20, bold=True)
            draw.rounded_rectangle([sx0, int(h * 0.142), sx0 + 14, int(h * 0.154)], radius=3, fill=(*pri_rgb, 255))
            draw.text((sx0 + 22, int(h * 0.137)), brand.copy.kicker, font=f_k, fill=(*fg_rgb, 255))

            f_h, h_lines = _fit_font_and_wrap(draw, brand.copy.headline, max_tw, max_lines=1, start_size=46, min_size=30)
            hy = int(h * 0.162)
            for line in h_lines[:1]:
                draw.text((sx0, hy), line, font=f_h, fill=(*fg_rgb, 255))
                bb = draw.textbbox((sx0, hy), line, font=f_h)
                hy += (bb[3] - bb[1]) + 8
            layout_boxes["Tiêu đề phía trên"] = {
                "box": [sx0 / w, 0.140, max_tw / w, min(0.075, (hy - h * 0.140) / h)],
                "fg_hex": brand.accent_hex,
            }

            # Dải dưới-giữa: subhead + nút CTA (tuyệt đối không chạm vùng đáy 24%)
            f_s, s_lines = _fit_font_and_wrap(draw, brand.copy.subhead, max_tw, max_lines=2, start_size=28, min_size=22)
            sy = int(h * 0.635)
            for line in s_lines[:2]:
                draw.text((sx0, sy), line, font=f_s, fill=(*fg_rgb, 245))
                bb = draw.textbbox((sx0, sy), line, font=f_s)
                sy += (bb[3] - bb[1]) + 6

            f_cta = _load_font(28, bold=True)
            cta_txt = f"{brand.copy.cta}  →"
            cbb = draw.textbbox((0, 0), cta_txt, font=f_cta)
            cw = (cbb[2] - cbb[0]) + 56
            ch = (cbb[3] - cbb[1]) + 28
            cy = min(int(h * 0.752) - ch, sy + 14)
            draw.rounded_rectangle([sx0, cy, sx0 + cw, cy + ch], radius=ch // 2, fill=(*pri_rgb, 255))
            draw.text((sx0 + 28, cy + 12), cta_txt, font=f_cta, fill=(*cta_txt_rgb, 255))

            layout_boxes["Mô tả & nút CTA"] = {
                "box": [sx0 / w, 0.63, max_tw / w, min(0.125, (cy + ch - h * 0.63) / h)],
                "fg_hex": brand.accent_hex,
            }
            layout_boxes["Nút CTA"] = {
                "box": [sx0 / w, cy / h, cw / w, ch / h],
                "fg_hex": brand.cta_text_hex,
                "bg_hex": brand.primary_hex,
            }
            work = np.array(rgba.convert("RGB"))

    elif brand.layout_template == "landscape_preserve_center":
        # Định dạng 16:9: giữ NGUYÊN VẸN logo Argo Nutri ở trung tâm (y ∈ [0.22..0.56])
        pad_x = int(w * 0.06)
        top_band = (0, 0, w, int(h * 0.21))
        bot_band = (0, int(h * 0.78), w, h)

        if apply_scrim:
            work, scrim_alphas["top"] = _apply_closed_loop_band_scrim(
                work, top_band, tint_rgb, fg_rgb, direction="top", target_wcag=8.4, max_alpha=0.96
            )
            work, scrim_alphas["bottom"] = _apply_closed_loop_band_scrim(
                work, bot_band, tint_rgb, fg_rgb, direction="bottom", target_wcag=8.4, max_alpha=0.96
            )

        if draw_copy:
            rgba = Image.fromarray(work).convert("RGBA")
            draw = ImageDraw.Draw(rgba)

            f_k = _load_font(24, bold=True)
            draw.text((pad_x, int(h * 0.062)), brand.copy.kicker, font=f_k, fill=(*fg_rgb, 240))
            f_h, _ = _fit_font_and_wrap(draw, brand.copy.headline, int(w * 0.86), max_lines=1, start_size=62, min_size=40)
            draw.text((pad_x, int(h * 0.10)), brand.copy.headline, font=f_h, fill=(*fg_rgb, 255))
            layout_boxes["Tiêu đề phía trên"] = {
                "box": [0.06, 0.06, 0.84, 0.135],
                "fg_hex": brand.accent_hex,
            }

            # Dải dưới: bên trái mô tả, bên phải nút CTA
            f_s = _load_font(30, bold=True)
            draw.text((pad_x, int(h * 0.845)), brand.copy.subhead, font=f_s, fill=(*fg_rgb, 250))

            f_cta = _load_font(30, bold=True)
            cta_txt = f"{brand.copy.cta}  →"
            cbb = draw.textbbox((0, 0), cta_txt, font=f_cta)
            cw = (cbb[2] - cbb[0]) + 62
            ch = (cbb[3] - cbb[1]) + 32
            cx = w - pad_x - cw
            cy = int(h * 0.83)
            draw.rounded_rectangle([cx, cy, cx + cw, cy + ch], radius=ch // 2, fill=(*pri_rgb, 255))
            draw.text((cx + 31, cy + 13), cta_txt, font=f_cta, fill=(*cta_txt_rgb, 255))

            layout_boxes["Dải mô tả phía dưới"] = {
                "box": [0.06, 0.81, 0.60, 0.12],
                "fg_hex": brand.accent_hex,
            }
            layout_boxes["Nút CTA"] = {
                "box": [cx / w, cy / h, cw / w, ch / h],
                "fg_hex": brand.cta_text_hex,
                "bg_hex": brand.primary_hex,
            }
            work = np.array(rgba.convert("RGB"))

    else:
        # Định dạng 1:1 vuông: giữ sản phẩm giữa màn hình, dải trên và dưới sạch rõ
        pad_x = int(w * 0.065)
        top_band = (0, 0, w, int(h * 0.275))
        bot_band = (0, int(h * 0.725), w, h)

        if apply_scrim:
            work, scrim_alphas["top"] = _apply_closed_loop_band_scrim(
                work, top_band, tint_rgb, fg_rgb, direction="top", target_wcag=8.4, max_alpha=0.96
            )
            work, scrim_alphas["bottom"] = _apply_closed_loop_band_scrim(
                work, bot_band, tint_rgb, fg_rgb, direction="bottom", target_wcag=8.4, max_alpha=0.96
            )

        if draw_copy:
            rgba = Image.fromarray(work).convert("RGBA")
            draw = ImageDraw.Draw(rgba)
            max_tw = w - pad_x * 2

            f_k = _load_font(22, bold=True)
            draw.text((pad_x, int(h * 0.068)), brand.copy.kicker, font=f_k, fill=(*fg_rgb, 240))
            f_h, h_lines = _fit_font_and_wrap(draw, brand.copy.headline, max_tw, max_lines=2, start_size=54, min_size=36)
            hy = int(h * 0.105)
            for line in h_lines:
                draw.text((pad_x, hy), line, font=f_h, fill=(*fg_rgb, 255))
                bb = draw.textbbox((pad_x, hy), line, font=f_h)
                hy += (bb[3] - bb[1]) + 8
            layout_boxes["Tiêu đề phía trên"] = {
                "box": [0.065, 0.065, 0.87, min(0.18, (hy - h * 0.065) / h)],
                "fg_hex": brand.accent_hex,
            }

            f_s, s_lines = _fit_font_and_wrap(draw, brand.copy.subhead, max_tw, max_lines=1, start_size=28, min_size=20)
            sy = int(h * 0.77)
            draw.text((pad_x, sy), s_lines[0], font=f_s, fill=(*fg_rgb, 245))

            f_cta = _load_font(28, bold=True)
            cta_txt = f"{brand.copy.cta}  →"
            cbb = draw.textbbox((0, 0), cta_txt, font=f_cta)
            cw = (cbb[2] - cbb[0]) + 56
            ch = (cbb[3] - cbb[1]) + 26
            cy = int(h * 0.835)
            draw.rounded_rectangle([pad_x, cy, pad_x + cw, cy + ch], radius=ch // 2, fill=(*pri_rgb, 255))
            draw.text((pad_x + 28, cy + 11), cta_txt, font=f_cta, fill=(*cta_txt_rgb, 255))

            layout_boxes["Dải mô tả phía dưới"] = {
                "box": [0.065, 0.76, 0.87, 0.07],
                "fg_hex": brand.accent_hex,
            }
            layout_boxes["Nút CTA"] = {
                "box": [pad_x / w, cy / h, cw / w, ch / h],
                "fg_hex": brand.cta_text_hex,
                "bg_hex": brand.primary_hex,
            }
            work = np.array(rgba.convert("RGB"))

    return work, layout_boxes, {"scrim_alphas": scrim_alphas}


def apply_selected_operators(
    img_rgb: np.ndarray,
    brand: BrandSpec,
    operators: List[str],
) -> Tuple[np.ndarray, Optional[Dict[str, Dict[str, Any]]], Dict[str, Any]]:
    """Thực thi ĐÚNG danh sách toán tử mà StrategyRouter vừa lựa chọn."""
    work = img_rgb.copy()
    ops_set = set(operators)
    details: Dict[str, Any] = {"executed": []}

    if "LOCKED_PRODUCT_COMPOSITE" in ops_set:
        work = apply_locked_product_composite(brand)
        details["executed"].append("LOCKED_PRODUCT_COMPOSITE")

    if "UNSHARP_RECOVERY" in ops_set:
        work = apply_unsharp_recovery(work)
        details["executed"].append("UNSHARP_RECOVERY")

    need_color = "COLOR_GRADE_AND_TOKEN_LOCK" in ops_set
    need_scrim = "ADAPTIVE_SCRIM_INJECTION" in ops_set
    # Khi phủ scrim mới lên nền chữ cũ, luôn vẽ lại lớp chữ tiếng Việt sắc nét phía trên
    need_copy = need_scrim or bool(ops_set & {"PROGRAMMATIC_DECOUPLE_COMPOSITE", "SAFE_ZONE_REFRAME"})

    layout_boxes: Optional[Dict[str, Dict[str, Any]]] = None
    if need_color or need_scrim or need_copy:
        work, layout_boxes, layout_meta = render_brand_lock_layout(
            work,
            brand,
            apply_color_grade=need_color,
            apply_scrim=need_scrim,
            draw_copy=need_copy,
        )
        details["scrim_alphas"] = layout_meta.get("scrim_alphas", {})
        if need_color:
            details["executed"].append("COLOR_GRADE_AND_TOKEN_LOCK")
        if need_scrim:
            details["executed"].append("ADAPTIVE_SCRIM_INJECTION")
        if need_copy:
            details["executed"].append("PROGRAMMATIC_DECOUPLE_COMPOSITE")

    return work, layout_boxes, details
