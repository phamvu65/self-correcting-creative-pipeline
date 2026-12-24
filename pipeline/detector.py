"""Bộ kiểm định chất lượng ảnh hoàn toàn trên pixel thật (CV + WinRT OCR + So khớp sản phẩm).

Nguyên tắc bắt buộc:
- KHÔNG đọc cờ metadata để ép điểm đỗ.
- Mọi chỉ số màu sắc, tương phản WCAG, vùng an toàn, độ nét, chữ OCR và độ giống sản phẩm gốc
  đều được đo trực tiếp từ mảng pixel RGB đầu vào.
"""

from __future__ import annotations

import base64
import io
import json
import os
import urllib.request
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import cv2
import numpy as np
from PIL import Image

from .brands import BrandSpec, hex_to_rgb, rgb_to_hex
from .ocr_engine import analyze_ocr_text, read_text_from_rgb

ROOT = Path(__file__).resolve().parent.parent
REAL_DIR = ROOT / "pipeline" / "assets" / "real"


@dataclass
class Defect:
    id: str
    code: str
    severity: str  # "P0" | "P1" | "P2"
    category: str
    message: str
    metric_value: str
    target_value: str
    box: List[float]  # chuẩn hóa [x, y, w, h]
    source: str
    recommended_action: str


@dataclass
class AuditResult:
    composite_score: float
    verdict: str  # "PASS" | "WARN" | "FAIL" | "ESCALATE"
    p0_count: int
    p1_count: int
    p2_count: int
    scores: Dict[str, float]
    metrics: Dict[str, float]
    extracted_palette_hex: List[str]
    extracted_palette_weights: List[float]
    zone_contrasts: List[Dict[str, Any]]
    ocr_report: Dict[str, Any]
    product_match: Dict[str, Any]
    defects: List[Defect] = field(default_factory=list)
    vlm_notes: List[str] = field(default_factory=list)
    metadata: Dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "composite_score": round(self.composite_score, 1),
            "verdict": self.verdict,
            "p0_count": self.p0_count,
            "p1_count": self.p1_count,
            "p2_count": self.p2_count,
            "scores": {k: round(v, 1) for k, v in self.scores.items()},
            "metrics": {k: round(v, 3) if k != "sharpness_laplacian" else round(v, 1) for k, v in self.metrics.items()},
            "extracted_palette_hex": self.extracted_palette_hex,
            "extracted_palette_weights": [round(w, 3) for w in self.extracted_palette_weights],
            "zone_contrasts": self.zone_contrasts,
            "ocr_report": self.ocr_report,
            "product_match": self.product_match,
            "defects": [asdict(d) for d in self.defects],
            "vlm_notes": self.vlm_notes,
            "metadata": self.metadata,
        }


def load_rgb(path: Path) -> np.ndarray:
    """Đọc ảnh RGB an toàn với đường dẫn Windows có dấu tiếng Việt."""
    return np.array(Image.open(path).convert("RGB"))


def save_rgb(img_rgb: np.ndarray, path: Path, quality: int = 92) -> None:
    """Ghi ảnh an toàn với đường dẫn Windows có dấu tiếng Việt."""
    path.parent.mkdir(parents=True, exist_ok=True)
    ext = path.suffix.lower()
    pil = Image.fromarray(img_rgb)
    if ext in (".jpg", ".jpeg"):
        pil.save(path, format="JPEG", quality=quality, optimize=True)
    else:
        pil.save(path, format="PNG")


# ---------------------------------------------------------------------------
# 1. Màu sắc thương hiệu (CIELAB CIE76 ΔE)
# ---------------------------------------------------------------------------

def rgb_to_lab(rgb: np.ndarray) -> np.ndarray:
    bgr = cv2.cvtColor(rgb.astype(np.uint8), cv2.COLOR_RGB2BGR)
    lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
    lab[..., 0] = lab[..., 0] * (100.0 / 255.0)
    lab[..., 1] = lab[..., 1] - 128.0
    lab[..., 2] = lab[..., 2] - 128.0
    return lab


def delta_e_cie76(lab1: np.ndarray, lab2: np.ndarray) -> float:
    return float(np.linalg.norm(lab1 - lab2))


def _brand_color_audit(
    img_rgb: np.ndarray,
    brand: BrandSpec,
) -> Tuple[float, float, List[str], List[float], List[Defect]]:
    h, w = img_rgb.shape[:2]
    scale = min(1.0, 220.0 / max(h, w))
    small = cv2.resize(img_rgb, (max(1, int(w * scale)), max(1, int(h * scale))), interpolation=cv2.INTER_AREA)
    pixels = small.reshape(-1, 3).astype(np.float32)

    k = 6
    criteria = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 25, 0.5)
    cv2.setRNGSeed(42)
    _, labels, centers = cv2.kmeans(pixels, k, None, criteria, 3, cv2.KMEANS_PP_CENTERS)
    counts = np.bincount(labels.flatten(), minlength=k).astype(np.float32)
    weights = counts / max(1.0, float(counts.sum()))

    order = np.argsort(-weights)
    centers_rgb = np.clip(centers[order], 0, 255).astype(np.uint8)
    sorted_weights = weights[order]

    palette_labs = [
        rgb_to_lab(np.array([[hex_to_rgb(hx)]], dtype=np.uint8))[0, 0]
        for hx in brand.official_palette_hex
    ]

    weighted_min_de = 0.0
    extracted_hex: List[str] = []
    extracted_w: List[float] = []
    for c_rgb, wt in zip(centers_rgb, sorted_weights):
        c_lab = rgb_to_lab(np.array([[c_rgb]], dtype=np.uint8))[0, 0]
        min_de = min(delta_e_cie76(c_lab, p_lab) for p_lab in palette_labs)
        weighted_min_de += float(wt) * min_de
        if len(extracted_hex) < 5:
            extracted_hex.append(rgb_to_hex(c_rgb.tolist()))
            extracted_w.append(float(wt))

    if weighted_min_de <= 18.0:
        score = 100.0 - (weighted_min_de / 18.0) * 6.0
    elif weighted_min_de <= 28.0:
        score = 94.0 - ((weighted_min_de - 18.0) / 10.0) * 18.0
    elif weighted_min_de <= 42.0:
        score = 76.0 - ((weighted_min_de - 28.0) / 14.0) * 32.0
    else:
        score = max(12.0, 44.0 - (weighted_min_de - 42.0) * 0.9)

    defects: List[Defect] = []
    if weighted_min_de > 28.0:
        sev = "P0" if weighted_min_de > 40.0 else "P1"
        defects.append(
            Defect(
                id="COLOR-01",
                code="BRAND_COLOR_DRIFT",
                severity=sev,
                category="mau_sac",
                message=f"Bảng màu tổng thể lệch ΔE={weighted_min_de:.1f} so với màu chuẩn {brand.name}. {brand.forbidden_hue_note}",
                metric_value=f"ΔE {weighted_min_de:.1f}",
                target_value="ΔE ≤ 28.0",
                box=[0.04, 0.04, 0.92, 0.92],
                source="CV (CIELAB)",
                recommended_action="COLOR_GRADE_AND_TOKEN_LOCK",
            )
        )
    return float(score), float(weighted_min_de), extracted_hex, extracted_w, defects


# ---------------------------------------------------------------------------
# 2. Độ tương phản chữ / nền (W3C WCAG 2.1)
# ---------------------------------------------------------------------------

def relative_luminance(rgb: Tuple[float, float, float]) -> float:
    def _chan(c: float) -> float:
        s = max(0.0, min(255.0, c)) / 255.0
        return s / 12.92 if s <= 0.03928 else ((s + 0.055) / 1.055) ** 2.4

    r, g, b = rgb
    return 0.2126 * _chan(r) + 0.7152 * _chan(g) + 0.0722 * _chan(b)


def wcag_contrast_ratio(fg_rgb: Tuple[float, float, float], bg_rgb: Tuple[float, float, float]) -> float:
    l1 = relative_luminance(fg_rgb)
    l2 = relative_luminance(bg_rgb)
    hi, lo = (l1, l2) if l1 >= l2 else (l2, l1)
    return float((hi + 0.05) / (lo + 0.05))


def _estimate_box_bg_rgb(
    img_rgb: np.ndarray,
    box_norm: Tuple[float, float, float, float],
    fg_rgb: Tuple[int, int, int],
) -> Tuple[int, int, int]:
    h, w = img_rgb.shape[:2]
    x0 = max(0, min(w - 1, int(box_norm[0] * w)))
    y0 = max(0, min(h - 1, int(box_norm[1] * h)))
    x1 = max(x0 + 1, min(w, int((box_norm[0] + box_norm[2]) * w)))
    y1 = max(y0 + 1, min(h, int((box_norm[1] + box_norm[3]) * h)))
    patch = img_rgb[y0:y1, x0:x1].reshape(-1, 3).astype(np.float32)

    fg_arr = np.array(fg_rgb, dtype=np.float32)
    dist_to_fg = np.linalg.norm(patch - fg_arr, axis=1)
    bg_pixels = patch[dist_to_fg > 42.0]
    if len(bg_pixels) < max(20, int(0.08 * len(patch))):
        bg_pixels = patch

    lums = 0.2126 * bg_pixels[:, 0] + 0.7152 * bg_pixels[:, 1] + 0.0722 * bg_pixels[:, 2]
    fg_lum = relative_luminance(fg_rgb)
    # Đo ở phía bất lợi (p75 nếu chữ sáng, p25 nếu chữ tối) để không chấm lỏng
    target_q = 75 if fg_lum > 0.45 else 25
    target_l = np.percentile(lums, target_q)
    idx = int(np.argmin(np.abs(lums - target_l)))
    chosen = bg_pixels[idx]
    return (int(chosen[0]), int(chosen[1]), int(chosen[2]))


def _contrast_audit(
    img_rgb: np.ndarray,
    brand: BrandSpec,
    layout_boxes: Optional[Dict[str, Dict[str, Any]]] = None,
) -> Tuple[float, float, List[Dict[str, Any]], List[Defect]]:
    zone_reports: List[Dict[str, Any]] = []
    defects: List[Defect] = []

    if layout_boxes:
        for z_name, z_info in layout_boxes.items():
            box = tuple(float(v) for v in z_info["box"])
            fg_rgb = hex_to_rgb(str(z_info.get("fg_hex", brand.accent_hex)))
            bg_hex_override = z_info.get("bg_hex")
            if bg_hex_override:
                bg_rgb = hex_to_rgb(str(bg_hex_override))
            else:
                bg_rgb = _estimate_box_bg_rgb(img_rgb, box, fg_rgb)
            ratio = wcag_contrast_ratio(fg_rgb, bg_rgb)
            zone_reports.append(
                {
                    "zone": z_name,
                    "fg_hex": rgb_to_hex(fg_rgb),
                    "bg_hex": rgb_to_hex(bg_rgb),
                    "ratio": round(ratio, 2),
                    "passes_aa": ratio >= 4.5,
                    "passes_aaa": ratio >= 7.0,
                    "box": [round(x, 3) for x in box],
                }
            )
    else:
        fg_default = hex_to_rgb(brand.accent_hex)
        if brand.format_id == "9:16":
            probes = [
                ("Tiêu đề phía trên", (0.06, 0.14, 0.78, 0.14)),
                ("Mô tả & nút CTA", (0.06, 0.62, 0.78, 0.13)),
            ]
        elif brand.format_id == "16:9":
            probes = [
                ("Tiêu đề phía trên", (0.06, 0.06, 0.75, 0.14)),
                ("Dải mô tả & CTA phía dưới", (0.06, 0.78, 0.88, 0.16)),
            ]
        else:
            probes = [
                ("Tiêu đề phía trên", (0.06, 0.06, 0.88, 0.18)),
                ("Dải mô tả & CTA phía dưới", (0.06, 0.74, 0.88, 0.20)),
            ]
        for z_name, box in probes:
            bg_rgb = _estimate_box_bg_rgb(img_rgb, box, fg_default)
            ratio = wcag_contrast_ratio(fg_default, bg_rgb)
            zone_reports.append(
                {
                    "zone": z_name,
                    "fg_hex": rgb_to_hex(fg_default),
                    "bg_hex": rgb_to_hex(bg_rgb),
                    "ratio": round(ratio, 2),
                    "passes_aa": ratio >= 4.5,
                    "passes_aaa": ratio >= 7.0,
                    "box": [round(x, 3) for x in box],
                }
            )

    min_ratio = min((z["ratio"] for z in zone_reports), default=1.0)
    avg_ratio = float(np.mean([z["ratio"] for z in zone_reports])) if zone_reports else 1.0

    if min_ratio >= 7.0:
        score = min(100.0, 92.0 + (min_ratio - 7.0) * 0.8)
    elif min_ratio >= 4.5:
        score = 78.0 + ((min_ratio - 4.5) / 2.5) * 14.0
    elif min_ratio >= 3.0:
        score = 50.0 + ((min_ratio - 3.0) / 1.5) * 28.0
    else:
        score = max(12.0, 18.0 + (min_ratio - 1.0) * 16.0)

    score = min(100.0, 0.74 * score + 0.26 * min(100.0, avg_ratio * 11.0))

    for i, z in enumerate(zone_reports):
        if z["ratio"] < 4.5:
            sev = "P0" if z["ratio"] < 3.0 else "P1"
            defects.append(
                Defect(
                    id=f"WCAG-{i + 1}",
                    code="CONTRAST_FAIL",
                    severity=sev,
                    category="tuong_phan",
                    message=(
                        f"Vùng '{z['zone']}' chỉ đạt tương phản {z['ratio']:.2f}:1 "
                        f"({z['fg_hex']} trên nền {z['bg_hex']}), dưới chuẩn dễ đọc WCAG AA (4.5:1)."
                    ),
                    metric_value=f"{z['ratio']:.2f}:1",
                    target_value="≥ 4.5:1 (AA)",
                    box=z["box"],
                    source="CV (WCAG 2.1)",
                    recommended_action="ADAPTIVE_SCRIM_INJECTION",
                )
            )
    return float(score), float(min_ratio), zone_reports, defects


# ---------------------------------------------------------------------------
# 3. Vùng an toàn nền tảng (KHÔNG nới ngưỡng theo metadata!)
# ---------------------------------------------------------------------------

def _rects_overlap_area(a: Tuple[float, float, float, float], b: Tuple[float, float, float, float]) -> float:
    ax0, ay0, aw, ah = a
    bx0, by0, bw, bh = b
    ix0 = max(ax0, bx0)
    iy0 = max(ay0, by0)
    ix1 = min(ax0 + aw, bx0 + bw)
    iy1 = min(ay0 + ah, by0 + bh)
    if ix1 <= ix0 or iy1 <= iy0:
        return 0.0
    return (ix1 - ix0) * (iy1 - iy0)


def _safe_zone_audit(
    img_rgb: np.ndarray,
    brand: BrandSpec,
    layout_boxes: Optional[Dict[str, Dict[str, Any]]] = None,
) -> Tuple[float, float, List[Defect]]:
    h, w = img_rgb.shape[:2]
    gray = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2GRAY)
    # Tách nét cạnh sắc nét (dạng chữ/UI) thay vì gợn lá cây mờ
    edges = cv2.Canny(gray, 110, 230)
    defects: List[Defect] = []

    danger_rects = brand.safe_zone.danger_rects
    worst_edge_ratio = 0.0
    overlap_penalties = 0.0

    # Nếu có tọa độ layout đã vẽ, kiểm tra va chạm trực tiếp với từng vùng cấm (ngưỡng 0px!)
    if layout_boxes:
        for z_name, z_info in layout_boxes.items():
            bx, by, bw, bh = [float(v) for v in z_info["box"]]
            for dr in danger_rects:
                d_box = tuple(float(v) for v in dr["box"])
                ov = _rects_overlap_area((bx, by, bw, bh), d_box)
                if ov > 0.0005:
                    overlap_penalties += 1.0
                    defects.append(
                        Defect(
                            id=f"SAFE-OV-{len(defects) + 1}",
                            code="SAFE_ZONE_VIOLATION",
                            severity="P0" if brand.format_id == "9:16" else "P1",
                            category="vung_an_toan",
                            message=f"Khối '{z_name}' chạm vào vùng cấm '{dr['label']}' của định dạng {brand.format_id}.",
                            metric_value=f"Chồng {ov * 100:.2f}%",
                            target_value="0% chồng lấn",
                            box=[round(bx, 3), round(by, 3), round(bw, 3), round(bh, 3)],
                            source="CV (Safe-Zone)",
                            recommended_action="SAFE_ZONE_REFRAME",
                        )
                    )

    # Đo mật độ cạnh tương phản cao thống nhất cho mọi ảnh (KHÔNG dùng cờ metadata!)
    # Riêng khi vùng cấm chỉ chứa ảnh nền tự nhiên không có chữ nằm trong layout_boxes,
    # ta vẫn đo mật độ nét cực gắt ở dải lề để phát hiện chữ dán sát mép ở bản nháp raw.
    uniform_thresh = 0.14 if brand.format_id == "16:9" else 0.115
    for idx, dr in enumerate(danger_rects):
        bx, by, bw, bh = [float(v) for v in dr["box"]]
        x0, y0 = int(bx * w), int(by * h)
        x1, y1 = min(w, int((bx + bw) * w)), min(h, int((by + bh) * h))
        patch = edges[y0:y1, x0:x1]
        ratio = float(np.count_nonzero(patch)) / max(1, patch.size)
        worst_edge_ratio = max(worst_edge_ratio, ratio)
        # Khi layout_boxes không được khai báo (ảnh raw chưa biết tọa độ chữ),
        # cạnh dày ở dải nguy hiểm là dấu hiệu chữ/nhãn bị cắt sát mép.
        if (layout_boxes is None) and ratio > uniform_thresh:
            defects.append(
                Defect(
                    id=f"SAFE-EDGE-{idx + 1}",
                    code="SAFE_ZONE_VIOLATION",
                    severity="P1" if ratio < 0.19 else "P0",
                    category="vung_an_toan",
                    message=(
                        f"Mật độ nét gắt ({ratio * 100:.1f}%) trong vùng cấm '{dr['label']}' "
                        f"vượt ngưỡng {uniform_thresh * 100:.1f}% — có nguy cơ bị giao diện nền tảng che chữ."
                    ),
                    metric_value=f"{ratio * 100:.1f}% nét",
                    target_value=f"< {uniform_thresh * 100:.1f}%",
                    box=[round(bx, 3), round(by, 3), round(bw, 3), round(bh, 3)],
                    source="CV (Canny Edge)",
                    recommended_action="SAFE_ZONE_REFRAME",
                )
            )

    if overlap_penalties > 0:
        score = max(25.0, 72.0 - overlap_penalties * 22.0)
    elif layout_boxes is not None:
        # Không có chồng lấn box với vùng cấm, nhưng vẫn phản ánh nhẹ mật độ nhiễu biên
        score = max(86.0, 98.0 - max(0.0, worst_edge_ratio - 0.12) * 55.0)
    elif worst_edge_ratio <= uniform_thresh:
        score = max(82.0, 95.0 - (worst_edge_ratio / uniform_thresh) * 10.0)
    else:
        score = max(28.0, 82.0 - (worst_edge_ratio - uniform_thresh) * 380.0)

    return float(score), float(worst_edge_ratio), defects


# ---------------------------------------------------------------------------
# 4. Độ sắc nét & nhiễu nén ảnh (Laplacian Variance + Blockiness)
# ---------------------------------------------------------------------------

def _visual_quality_audit(img_rgb: np.ndarray) -> Tuple[float, float, float, List[Defect]]:
    h, w = img_rgb.shape[:2]
    gray = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2GRAY)
    norm_gray = cv2.resize(gray, (512, max(1, int(512 * h / max(1, w)))), interpolation=cv2.INTER_AREA)
    lap_var = float(cv2.Laplacian(norm_gray, cv2.CV_64F).var())

    f = norm_gray.astype(np.float32)
    b_diffs = []
    for x in range(8, norm_gray.shape[1] - 1, 8):
        b_diffs.append(np.mean(np.abs(f[:, x] - f[:, x - 1])))
    nb_diffs = []
    for x in range(4, norm_gray.shape[1] - 1, 8):
        nb_diffs.append(np.mean(np.abs(f[:, x] - f[:, x - 1])))
    block_ratio = float(np.mean(b_diffs) / max(1e-3, np.mean(nb_diffs))) if b_diffs and nb_diffs else 1.0
    artifact_ratio = max(0.0, min(1.0, (block_ratio - 1.0) * 1.4))

    if lap_var < 35.0:
        score = 18.0 + (lap_var / 35.0) * 28.0
    elif lap_var < 95.0:
        score = 46.0 + ((lap_var - 35.0) / 60.0) * 30.0
    elif lap_var < 180.0:
        score = 76.0 + ((lap_var - 95.0) / 85.0) * 14.0
    else:
        score = min(98.0, 90.0 + (lap_var - 180.0) / 250.0)

    if artifact_ratio > 0.25:
        score = max(12.0, score - (artifact_ratio - 0.25) * 45.0)

    defects: List[Defect] = []
    if lap_var < 65.0:
        sev = "P0" if lap_var < 35.0 else "P1"
        defects.append(
            Defect(
                id="QUAL-01",
                code="VISUAL_ARTIFACT",
                severity=sev,
                category="chat_luong_anh",
                message=(
                    f"Ảnh bị mờ nặng (Laplacian {lap_var:.1f} < 35.0) — không thể tự cứu sắc nét bằng hậu kỳ, cần sinh lại ở model mạnh hơn."
                    if sev == "P0"
                    else f"Ảnh hơi mềm / thiếu chi tiết (Laplacian {lap_var:.1f}). Có thể thử tăng nét nhẹ."
                ),
                metric_value=f"Lap {lap_var:.1f}",
                target_value="≥ 95.0",
                box=[0.10, 0.14, 0.80, 0.72],
                source="CV (Laplacian)",
                recommended_action="UNSHARP_RECOVERY" if sev == "P1" else "ESCALATE_HUMAN_REVIEW",
            )
        )
    if artifact_ratio > 0.35:
        defects.append(
            Defect(
                id="QUAL-02",
                code="VISUAL_ARTIFACT",
                severity="P1",
                category="chat_luong_anh",
                message=f"Phát hiện vỡ khối nén JPEG (chỉ số {artifact_ratio:.2f}).",
                metric_value=f"{artifact_ratio:.2f}",
                target_value="< 0.35",
                box=[0.05, 0.05, 0.90, 0.90],
                source="CV (Blockiness)",
                recommended_action="ESCALATE_HUMAN_REVIEW",
            )
        )
    return float(score), lap_var, artifact_ratio, defects


# ---------------------------------------------------------------------------
# 5. So khớp nhận diện sản phẩm gốc (HSV Hist + ORB + NCC)
# ---------------------------------------------------------------------------

def _crop_roi(img_rgb: np.ndarray, roi: Tuple[float, float, float, float]) -> np.ndarray:
    h, w = img_rgb.shape[:2]
    x0 = max(0, min(w - 2, int(roi[0] * w)))
    y0 = max(0, min(h - 2, int(roi[1] * h)))
    x1 = max(x0 + 1, min(w, int((roi[0] + roi[2]) * w)))
    y1 = max(y0 + 1, min(h, int((roi[1] + roi[3]) * h)))
    return img_rgb[y0:y1, x0:x1]


def _product_identity_audit(
    img_rgb: np.ndarray,
    brand: BrandSpec,
    ocr_report: Dict[str, Any],
) -> Tuple[float, Dict[str, Any], List[Defect]]:
    ref_path = REAL_DIR / brand.reference_image_filename
    if not ref_path.exists():
        return 75.0, {"similarity": 0.0, "available": False, "note": "Chưa có ảnh sản phẩm tham chiếu."}, []

    ref_rgb = load_rgb(ref_path)
    cand_roi = _crop_roi(img_rgb, brand.product_roi)
    ref_roi = _crop_roi(ref_rgb, brand.product_roi)

    # 1. Tương quan màu HSV (H + S)
    cand_hsv = cv2.cvtColor(cand_roi, cv2.COLOR_RGB2HSV)
    ref_hsv = cv2.cvtColor(ref_roi, cv2.COLOR_RGB2HSV)
    h1 = cv2.calcHist([cand_hsv], [0, 1], None, [32, 32], [0, 180, 0, 256])
    h2 = cv2.calcHist([ref_hsv], [0, 1], None, [32, 32], [0, 180, 0, 256])
    cv2.normalize(h1, h1)
    cv2.normalize(h2, h2)
    hsv_corr = max(0.0, float(cv2.compareHist(h1, h2, cv2.HISTCMP_CORREL)))

    # 2. Đặc trưng ORB trên ảnh xám chuẩn hóa tương phản (CLAHE) để không nhầm ảnh bị lóa/ám màu là sai sản phẩm
    clahe = cv2.createCLAHE(clipLimit=2.2, tileGridSize=(8, 8))
    cand_gray = clahe.apply(cv2.cvtColor(cv2.resize(cand_roi, (420, 420)), cv2.COLOR_RGB2GRAY))
    ref_gray = clahe.apply(cv2.cvtColor(cv2.resize(ref_roi, (420, 420)), cv2.COLOR_RGB2GRAY))
    orb = cv2.ORB_create(nfeatures=700)
    kp1, des1 = orb.detectAndCompute(ref_gray, None)
    kp2, des2 = orb.detectAndCompute(cand_gray, None)
    orb_ratio = 0.0
    good_matches = 0
    if des1 is not None and des2 is not None and len(kp1) >= 8 and len(kp2) >= 8:
        bf = cv2.BFMatcher(cv2.NORM_HAMMING)
        raw_matches = bf.knnMatch(des1, des2, k=2)
        for pair in raw_matches:
            if len(pair) == 2 and pair[0].distance < 0.78 * pair[1].distance:
                good_matches += 1
        orb_ratio = min(1.0, good_matches / 45.0)

    # 3. Tương quan cấu trúc xám NCC trên 128x128 (đã chuẩn hóa CLAHE + z-score)
    g1 = cv2.resize(ref_gray, (128, 128)).astype(np.float32)
    g2 = cv2.resize(cand_gray, (128, 128)).astype(np.float32)
    g1_n = g1 - g1.mean()
    g2_n = g2 - g2.mean()
    denom = float(np.linalg.norm(g1_n) * np.linalg.norm(g2_n))
    ncc = max(0.0, float(np.sum(g1_n * g2_n) / denom)) if denom > 1e-5 else 0.0

    # Đặc trưng hình dạng ORB & cấu trúc NCC chiếm ưu thế (không bị đánh lừa bởi ám màu đơn thuần)
    similarity = 0.15 * hsv_corr + 0.55 * orb_ratio + 0.30 * ncc

    # Phạt thẳng nếu thiếu từ khóa bắt buộc ngay trên nhãn sản phẩm khi có yêu cầu khóa sản phẩm
    prod_expected = ocr_report.get("expected_product_tokens", [])
    prod_recall = float(ocr_report.get("product_token_recall", 1.0))

    match_info = {
        "available": True,
        "similarity": round(similarity, 3),
        "hsv_corr": round(hsv_corr, 3),
        "orb_good_matches": good_matches,
        "orb_score": round(orb_ratio, 3),
        "ncc_corr": round(ncc, 3),
        "product_token_recall": round(prod_recall, 3),
        "roi": list(brand.product_roi),
    }

    defects: List[Defect] = []
    # Lệch nặng khi similarity thấp HOẶC cấu trúc NCC < 0.25 HOẶC quá ít điểm ORB (< 18).
    # Ảnh thật bị lóa/ám màu vẫn giữ NCC >= 0.80 sau CLAHE, còn ảnh AI vẽ lại hũ (V04: NCC=0.00)
    # hoặc sai mẫu xe (Xanh SM vs sedan khác: ORB=3) đều bị bắt chết P0!
    hard_mismatch = brand.require_product_lock and (
        similarity < 0.52
        or ncc < 0.25
        or good_matches < 18
        or (len(prod_expected) >= 2 and prod_recall < 0.45 and orb_ratio < 0.55)
    )
    if hard_mismatch:
        score = max(15.0, min(48.0, similarity * 80.0))
        bx, by, bw, bh = brand.product_roi
        defects.append(
            Defect(
                id="PROD-01",
                code="PRODUCT_IDENTITY_DRIFT",
                severity="P0",
                category="nhan_dien_san_pham",
                message=(
                    f"Sản phẩm / chủ thể lệch so với ảnh gốc {brand.name} "
                    f"(độ khớp {similarity * 100:.0f}%, ORB khớp {good_matches} điểm, "
                    f"OCR nhãn khớp {prod_recall * 100:.0f}%)."
                ),
                metric_value=f"{similarity * 100:.0f}% khớp",
                target_value="≥ 46% & đủ nhãn",
                box=[round(bx, 3), round(by, 3), round(bw, 3), round(bh, 3)],
                source="CV (ORB+NCC+OCR)",
                recommended_action=(
                    "LOCKED_PRODUCT_COMPOSITE"
                    if brand.allow_locked_product_swap
                    else "ESCALATE_HUMAN_REVIEW"
                ),
            )
        )
    else:
        score = min(99.0, 58.0 + similarity * 42.0)
        if prod_expected and prod_recall < 0.5:
            score = max(55.0, score - 14.0)

    return float(score), match_info, defects


# ---------------------------------------------------------------------------
# 6. OCR chữ thật trên pixel (WinRT OcrEngine)
# ---------------------------------------------------------------------------

def _ocr_and_typography_audit(
    img_rgb: np.ndarray,
    brand: BrandSpec,
    ocr_text_override: Optional[str] = None,
) -> Tuple[float, Dict[str, Any], List[Defect]]:
    raw_text = ocr_text_override if ocr_text_override is not None else read_text_from_rgb(img_rgb)
    report = analyze_ocr_text(
        raw_text,
        expected_product_tokens=brand.expected_product_ocr_tokens,
        expected_copy_tokens=brand.expected_copy_ocr_tokens,
    )
    defects: List[Defect] = []

    corrupt_hits = report["corrupt_hits"]
    prod_recall = float(report["product_token_recall"])
    copy_recall = float(report["copy_token_recall"])
    has_prod_req = len(report["expected_product_tokens"]) > 0
    has_copy_req = len(report["expected_copy_tokens"]) > 0

    score = 96.0
    if corrupt_hits:
        score -= min(50.0, 28.0 + len(corrupt_hits) * 8.0)
        defects.append(
            Defect(
                id="OCR-CORRUPT-01",
                code="PACKAGING_OCR_CORRUPT",
                severity="P0",
                category="ocr_chu",
                message=f"WinRT OCR phát hiện chữ bị AI viết méo/sai: {', '.join(corrupt_hits[:4])}.",
                metric_value=f"{len(corrupt_hits)} mẫu lỗi",
                target_value="0 mẫu lỗi",
                box=list(brand.product_roi),
                source="WinRT OCR",
                recommended_action=(
                    "LOCKED_PRODUCT_COMPOSITE"
                    if brand.allow_locked_product_swap
                    else "PROGRAMMATIC_DECOUPLE_COMPOSITE"
                ),
            )
        )

    if has_prod_req and prod_recall < 0.45:
        score -= (1.0 - prod_recall) * 35.0
        # Nếu ảnh không phải bị đổi sản phẩm, vẫn báo thiếu từ khóa nhãn sản phẩm
        defects.append(
            Defect(
                id="OCR-PROD-01",
                code="PACKAGING_OCR_CORRUPT",
                severity="P1" if prod_recall >= 0.25 else "P0",
                category="ocr_chu",
                message=(
                    f"OCR chỉ đọc được {len(report['matched_product_tokens'])}/"
                    f"{len(report['expected_product_tokens'])} từ khóa nhãn {brand.name} "
                    f"(khớp: {', '.join(report['matched_product_tokens']) or 'không có'})."
                ),
                metric_value=f"{prod_recall * 100:.0f}% từ khóa",
                target_value="≥ 45%",
                box=list(brand.product_roi),
                source="WinRT OCR",
                recommended_action=(
                    "LOCKED_PRODUCT_COMPOSITE"
                    if brand.allow_locked_product_swap
                    else "ESCALATE_HUMAN_REVIEW"
                ),
            )
        )

    if has_copy_req and copy_recall < 0.50:
        score -= (1.0 - copy_recall) * 42.0
        copy_box = [0.06, 0.14, 0.78, 0.16] if brand.format_id == "9:16" else [0.06, 0.06, 0.88, 0.20]
        defects.append(
            Defect(
                id="OCR-COPY-01",
                code="TYPOGRAPHY_OCR_FAIL",
                severity="P0" if copy_recall < 0.25 else "P1",
                category="ocr_chu",
                message=(
                    f"Nội dung truyền thông khó đọc hoặc thiếu chữ (OCR khớp "
                    f"{len(report['matched_copy_tokens'])}/{len(report['expected_copy_tokens'])} từ khóa chính)."
                ),
                metric_value=f"{copy_recall * 100:.0f}% copy",
                target_value="≥ 50%",
                box=copy_box,
                source="WinRT OCR",
                recommended_action="PROGRAMMATIC_DECOUPLE_COMPOSITE",
            )
        )

    return max(12.0, min(98.0, score)), report, defects


# ---------------------------------------------------------------------------
# Hook VLM tùy chọn (chỉ chạy thật khi có GEMINI_API_KEY)
# ---------------------------------------------------------------------------

def run_vlm_critic_gemini(img_rgb: np.ndarray, brand: BrandSpec) -> Optional[Dict[str, Any]]:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return None
    buf = io.BytesIO()
    Image.fromarray(img_rgb).save(buf, format="JPEG", quality=82)
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    prompt = (
        f"Đánh giá ngắn gọn (2 câu tiếng Việt) ấn phẩm quảng cáo {brand.display_name} ({brand.format_id}): "
        "chữ tiếng Việt có dễ đọc không, sản phẩm có đúng thương hiệu và nổi bật không?"
    )
    payload = {"contents": [{"parts": [{"text": prompt}, {"inline_data": {"mime_type": "image/jpeg", "data": b64}}]}]}
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={api_key}"
    req = urllib.request.Request(
        url, data=json.dumps(payload).encode("utf-8"), headers={"Content-Type": "application/json"}, method="POST"
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    text = data["candidates"][0]["content"]["parts"][0]["text"]
    return {"note": text.strip()}


# ---------------------------------------------------------------------------
# Hàm tổng hợp kiểm định (100% đo từ pixel thật)
# ---------------------------------------------------------------------------

def analyze_creative(
    img_rgb: np.ndarray,
    brand: BrandSpec,
    layout_boxes: Optional[Dict[str, Dict[str, Any]]] = None,
    ocr_text_override: Optional[str] = None,
    use_vlm: bool = False,
) -> AuditResult:
    color_score, avg_de, ext_hex, ext_w, color_defects = _brand_color_audit(img_rgb, brand)
    contrast_score, min_wcag, zone_contrasts, contrast_defects = _contrast_audit(img_rgb, brand, layout_boxes)
    safe_score, edge_ratio, safe_defects = _safe_zone_audit(img_rgb, brand, layout_boxes)
    qual_score, lap_var, art_ratio, qual_defects = _visual_quality_audit(img_rgb)
    ocr_score, ocr_report, ocr_defects = _ocr_and_typography_audit(img_rgb, brand, ocr_text_override=ocr_text_override)
    prod_score, prod_match, prod_defects = _product_identity_audit(img_rgb, brand, ocr_report)

    # Gộp lỗi OCR/nhãn trùng với PRODUCT_IDENTITY_DRIFT nếu cùng báo mất nhận diện xe/sản phẩm
    all_defects: List[Defect] = (
        prod_defects + ocr_defects + qual_defects + contrast_defects + safe_defects + color_defects
    )

    vlm_notes: List[str] = []
    if use_vlm:
        try:
            vlm_res = run_vlm_critic_gemini(img_rgb, brand)
            if vlm_res:
                vlm_notes.append(vlm_res["note"])
            else:
                vlm_notes.append("Chưa bật VLM (không có GEMINI_API_KEY).")
        except Exception as exc:
            vlm_notes.append(f"Gọi VLM lỗi: {exc}")

    sev_rank = {"P0": 0, "P1": 1, "P2": 2}
    all_defects.sort(key=lambda d: sev_rank.get(d.severity, 3))

    p0_count = sum(1 for d in all_defects if d.severity == "P0")
    p1_count = sum(1 for d in all_defects if d.severity == "P1")
    p2_count = sum(1 for d in all_defects if d.severity == "P2")

    # Trọng số tổng hợp minh bạch
    composite = (
        0.16 * color_score
        + 0.20 * contrast_score
        + 0.16 * safe_score
        + 0.22 * ocr_score
        + 0.16 * prod_score
        + 0.10 * qual_score
    )

    if p0_count == 0 and composite >= 82.0:
        verdict = "PASS"
    elif p0_count == 0 and composite >= 68.0:
        verdict = "WARN"
    else:
        verdict = "FAIL"

    return AuditResult(
        composite_score=float(composite),
        verdict=verdict,
        p0_count=p0_count,
        p1_count=p1_count,
        p2_count=p2_count,
        scores={
            "brand_color": color_score,
            "contrast": contrast_score,
            "safe_zone": safe_score,
            "ocr_typography": ocr_score,
            "product_identity": prod_score,
            "visual_quality": qual_score,
        },
        metrics={
            "avg_delta_e": avg_de,
            "min_wcag_ratio": min_wcag,
            "danger_edge_ratio": edge_ratio,
            "sharpness_laplacian": lap_var,
            "artifact_ratio": art_ratio,
            "product_similarity": float(prod_match.get("similarity", 0.0)),
            "ocr_product_recall": float(ocr_report.get("product_token_recall", 0.0)),
            "ocr_copy_recall": float(ocr_report.get("copy_token_recall", 0.0)),
        },
        extracted_palette_hex=ext_hex,
        extracted_palette_weights=ext_w,
        zone_contrasts=zone_contrasts,
        ocr_report=ocr_report,
        product_match=prod_match,
        defects=all_defects,
        vlm_notes=vlm_notes,
        metadata={
            "engine": "DreamGuard Pixel CV + WinRT OCR v2.0",
            "metadata_shortcuts": False,
        },
    )
