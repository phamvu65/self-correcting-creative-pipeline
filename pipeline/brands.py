"""Thông số thương hiệu, vùng an toàn nền tảng và từ khóa OCR thật."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple


@dataclass(frozen=True)
class SafeZone:
    """Lề vùng cấm (chuẩn hóa 0..1) nơi giao diện nền tảng có thể che nội dung."""

    top: float
    bottom: float
    left: float
    right: float
    platform_label: str

    @property
    def box(self) -> Tuple[float, float, float, float]:
        return (self.left, self.top, 1.0 - self.right, 1.0 - self.bottom)

    @property
    def danger_rects(self) -> List[Dict[str, object]]:
        rects: List[Dict[str, object]] = []
        if self.top > 0:
            rects.append({"label": "Thanh tiêu đề phía trên", "box": [0.0, 0.0, 1.0, self.top]})
        if self.bottom > 0:
            rects.append(
                {
                    "label": "Thanh chú thích / âm thanh phía dưới",
                    "box": [0.0, 1.0 - self.bottom, 1.0, self.bottom],
                }
            )
        if self.left > 0:
            rects.append(
                {
                    "label": "Lề cắt trái",
                    "box": [0.0, self.top, self.left, 1.0 - self.top - self.bottom],
                }
            )
        if self.right > 0:
            rects.append(
                {
                    "label": "Cột nút tương tác / lề phải",
                    "box": [
                        1.0 - self.right,
                        self.top,
                        self.right,
                        1.0 - self.top - self.bottom,
                    ],
                }
            )
        return rects


@dataclass(frozen=True)
class BrandCopy:
    kicker: str
    headline: str
    subhead: str
    cta: str
    badge: str


@dataclass(frozen=True)
class BrandSpec:
    id: str
    name: str
    display_name: str
    campaign_title: str
    format_id: str
    width: int
    height: int
    primary_hex: str
    secondary_hex: str
    accent_hex: str
    neutral_hex: str
    cta_text_hex: str
    layout_template: str
    safe_zone: SafeZone
    copy: BrandCopy
    reference_image_filename: str
    raw_iter0_filename: str
    clean_bg_filename: Optional[str]
    product_cutout_filename: Optional[str]
    product_roi: Tuple[float, float, float, float]
    expected_product_ocr_tokens: List[str]
    expected_copy_ocr_tokens: List[str]
    require_product_lock: bool
    allow_locked_product_swap: bool
    is_escalation_demo: bool
    model_tier_draft: str
    model_tier_escalated: str
    forbidden_hue_note: str
    case_note: str
    target_lab_bias: Tuple[float, float] = (0.0, 0.0)
    extra_palette_hex: List[str] = field(default_factory=list)

    @property
    def official_palette_hex(self) -> List[str]:
        return [
            self.primary_hex,
            self.secondary_hex,
            self.accent_hex,
            self.neutral_hex,
            *self.extra_palette_hex,
        ]


SAFE_ZONES: Dict[str, SafeZone] = {
    "1:1": SafeZone(
        top=0.05,
        bottom=0.05,
        left=0.05,
        right=0.05,
        platform_label="Ảnh vuông 1:1 (lề cắt 5%)",
    ),
    "9:16": SafeZone(
        top=0.14,
        bottom=0.24,
        left=0.06,
        right=0.15,
        platform_label="Reels / TikTok 9:16 (vùng an toàn giữa màn hình)",
    ),
    "16:9": SafeZone(
        top=0.05,
        bottom=0.05,
        left=0.05,
        right=0.05,
        platform_label="Banner ngang 16:9 (lề cắt 5%)",
    ),
}


BRANDS: Dict[str, BrandSpec] = {
    "gung_doitim": BrandSpec(
        id="gung_doitim",
        name="Thiên Tâm Phúc",
        display_name="Viên Ngậm Gừng - Dồi Tím",
        campaign_title="Vị Gừng Ấm Thơm Từng Viên Nhỏ",
        format_id="9:16",
        width=1080,
        height=1920,
        primary_hex="#1B5E20",
        secondary_hex="#132A1E",
        accent_hex="#FAF5E4",
        neutral_hex="#8B1E2D",
        cta_text_hex="#FAF5E4",
        layout_template="reels_product_lock",
        safe_zone=SAFE_ZONES["9:16"],
        copy=BrandCopy(
            kicker="THIÊN TÂM PHÚC · THẢO MỘC THIÊN NHIÊN",
            headline="Vị Gừng Ấm Thơm Từng Viên Nhỏ",
            subhead="Dịu họng · Giảm ho · Hũ 100g tiện mang theo",
            cta="Đặt ngay hũ 100g",
            badge="THIÊN TÂM PHÚC",
        ),
        reference_image_filename="gung_ref.png",
        raw_iter0_filename="gung_iter0.png",
        clean_bg_filename="gung_bg_clean.png",
        product_cutout_filename="gung_jar_cutout.png",
        # Vùng hũ sản phẩm thật nằm giữa ảnh 9:16
        product_roi=(0.14, 0.24, 0.72, 0.40),
        expected_product_ocr_tokens=["THIEN", "TAM", "PHUC", "VIEN", "NGAM", "GUNG", "DOI", "TIM"],
        expected_copy_ocr_tokens=["GUNG", "AM", "THOM", "DAT", "100G"],
        require_product_lock=True,
        allow_locked_product_swap=True,
        is_escalation_demo=False,
        model_tier_draft="Hailuo / Vita Dream Video Frame",
        model_tier_escalated="Khóa ảnh hũ gốc + Ghép hậu kỳ",
        forbidden_hue_note="Tránh ám đỏ cam gắt làm sai màu xanh thảo mộc và nắp vàng đồng.",
        case_note="Khung hình trích từ video AI thực tế (V04) bị lỗi chữ trên bao bì → hệ thống tự phát hiện qua OCR & độ khớp sản phẩm, ghép lại hũ gốc chuẩn và khóa chữ trong vùng an toàn 9:16.",
        target_lab_bias=(-2.0, 2.0),
        extra_palette_hex=["#C8963E", "#2E7D32"],
    ),
    "argo_nutri": BrandSpec(
        id="argo_nutri",
        name="Argo Nutri",
        display_name="Argo Nutri · Nông Sản Sạch",
        campaign_title="Nông Sản Sạch Nuôi Dưỡng Sức Khỏe",
        format_id="16:9",
        width=1920,
        height=1080,
        primary_hex="#1F5E3B",
        secondary_hex="#102418",
        accent_hex="#FAF3E0",
        neutral_hex="#8C1D18",
        cta_text_hex="#FAF3E0",
        layout_template="landscape_preserve_center",
        safe_zone=SAFE_ZONES["16:9"],
        copy=BrandCopy(
            kicker="ARGO NUTRI · NÔNG SẢN SẠCH",
            headline="Nông Sản Sạch Nuôi Dưỡng Sức Khỏe",
            subhead="Cà phê rang mộc · Hạt điều tuyển chọn · Không chất bảo quản",
            cta="Khám phá sản phẩm",
            badge="ARGO NUTRI",
        ),
        reference_image_filename="argo_ref.png",
        raw_iter0_filename="argo_iter0.png",
        clean_bg_filename="argo_ref.png",
        product_cutout_filename=None,
        # Logo Argo Nutri gốc nằm chính giữa ảnh ngang
        product_roi=(0.24, 0.22, 0.52, 0.34),
        expected_product_ocr_tokens=["ARGO", "NUTRI"],
        expected_copy_ocr_tokens=["NONG", "SAN", "SACH", "KHAM", "PHA"],
        require_product_lock=True,
        allow_locked_product_swap=False,
        is_escalation_demo=False,
        model_tier_draft="Bản nháp hậu kỳ (lỗi màu + chữ)",
        model_tier_escalated="Cân bằng màu CIELAB + Khóa chữ",
        forbidden_hue_note="Tránh ám vàng cam nặng làm xỉn màu lá xanh và logo nâu-đỏ Argo Nutri.",
        case_note="Giữ nguyên 100% ảnh gốc & logo Argo Nutri ở trung tâm; hệ thống tự cân bằng màu, phủ nền mờ (scrim) đạt WCAG ≥ 7.0:1 và đưa chữ vào vùng an toàn (0 credit sinh ảnh).",
        target_lab_bias=(-1.0, 2.0),
        extra_palette_hex=["#4A2511", "#2E7D32"],
    ),
    "rau_ma": BrandSpec(
        id="rau_ma",
        name="Argo Nutri · Rau Má",
        display_name="Bột Rau Má Đậu Xanh",
        campaign_title="Bột Rau Má Đậu Xanh Nguyên Chất",
        format_id="1:1",
        width=1080,
        height=1080,
        primary_hex="#2E7D32",
        secondary_hex="#102A1C",
        accent_hex="#F8FAFC",
        neutral_hex="#D9A726",
        cta_text_hex="#FFFFFF",
        layout_template="square_editorial",
        safe_zone=SAFE_ZONES["1:1"],
        copy=BrandCopy(
            kicker="ARGO NUTRI · THỨC UỐNG THANH MÁT",
            headline="Bột Rau Má Đậu Xanh Nguyên Chất",
            subhead="Thanh nhiệt mỗi ngày · Giữ trọn vị tươi tự nhiên",
            cta="Mua ngay hôm nay",
            badge="RAU MÁ ĐẬU XANH",
        ),
        reference_image_filename="rauma_ref.png",
        raw_iter0_filename="rauma_iter0.png",
        clean_bg_filename="rauma_ref.png",
        product_cutout_filename=None,
        product_roi=(0.20, 0.22, 0.60, 0.56),
        expected_product_ocr_tokens=[],
        expected_copy_ocr_tokens=["RAU", "MA", "DAU", "XANH", "MUA", "NGAY"],
        require_product_lock=True,
        allow_locked_product_swap=False,
        is_escalation_demo=False,
        model_tier_draft="Khung hình thực tế bị lóa & ám vàng",
        model_tier_escalated="Cân bằng màu + Scrim kín + Khóa chữ",
        forbidden_hue_note="Tránh lóa trắng và ám vàng làm mất sắc xanh tươi đặc trưng của rau má.",
        case_note="Lấy khung hình nét nhất từ video thật Bot Rau Ma Dau Xanh.mp4, sửa lỗi lóa tương phản, ám màu vàng và chữ cắt sát mép vuông 1:1 hoàn toàn bằng CV + hậu kỳ.",
        target_lab_bias=(-3.0, 1.0),
        extra_palette_hex=["#1B5E20", "#43A047"],
    ),
    "greensm_mismatch": BrandSpec(
        id="greensm_mismatch",
        name="Xanh SM (Ca đẩy duyệt)",
        display_name="Xanh SM · Kiểm tra sai sản phẩm",
        campaign_title="Mở Lối Tương Lai Xanh",
        format_id="1:1",
        width=1080,
        height=1080,
        primary_hex="#00BFA5",
        secondary_hex="#0A2540",
        accent_hex="#FFFFFF",
        neutral_hex="#064E46",
        cta_text_hex="#062229",
        layout_template="square_editorial",
        safe_zone=SAFE_ZONES["1:1"],
        copy=BrandCopy(
            kicker="XANH SM · DI CHUYỂN THUẦN ĐIỆN",
            headline="Mở Lối Tương Lai Xanh",
            subhead="Êm ái không khí thải · Đặt xe 5 sao toàn quốc",
            cta="Đặt xe ngay",
            badge="XANH SM",
        ),
        reference_image_filename="greensm_ref.png",
        raw_iter0_filename="greensm_mismatch_iter0.png",
        clean_bg_filename=None,
        product_cutout_filename=None,
        product_roi=(0.08, 0.30, 0.84, 0.50),
        expected_product_ocr_tokens=["XANH", "SM"],
        expected_copy_ocr_tokens=["XANH", "TUONG", "LAI", "DAT", "XE"],
        require_product_lock=True,
        allow_locked_product_swap=False,
        is_escalation_demo=True,
        model_tier_draft="Ảnh AI sinh sai mẫu xe",
        model_tier_escalated="Chặn xuất bản → Đẩy người duyệt",
        forbidden_hue_note="Tránh ám vàng cam đè mất sắc xanh cyan đặc trưng của Xanh SM.",
        case_note="Ca kiểm chứng tính trung thực: ảnh AI vẽ nhầm sang xe sedan khác không có mào taxi và mất chữ 'XANH SM' trên thân xe. Không có ảnh xe chuẩn để tự ghép → hệ thống báo lỗi P0 và đẩy người duyệt, KHÔNG chấm ĐẠT giả.",
        target_lab_bias=(-6.0, -5.0),
        extra_palette_hex=["#009E8A", "#0D3B49"],
    ),
}


def hex_to_rgb(hex_color: str) -> Tuple[int, int, int]:
    h = hex_color.strip().lstrip("#")
    if len(h) != 6:
        raise ValueError(f"Mã màu hex không hợp lệ: {hex_color}")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def rgb_to_hex(rgb: Tuple[int, int, int] | List[int]) -> str:
    r, g, b = (int(max(0, min(255, round(c)))) for c in rgb)
    return f"#{r:02X}{g:02X}{b:02X}"
