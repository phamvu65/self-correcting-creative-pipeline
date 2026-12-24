"""Bộ định tuyến chiến lược sửa lỗi tự động và khóa chống tụt điểm Pareto."""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from typing import Any, Dict, List, Optional, Set

from .brands import BrandSpec
from .detector import AuditResult


STRATEGY_MAP_VI: Dict[str, Dict[str, Any]] = {
    "LOCKED_PRODUCT_COMPOSITE": {
        "priority": 1,
        "credit_cost": 1.0,
        "rationale": "Sản phẩm / bao bì bị lệch hoặc sai chữ → thay bằng ảnh sản phẩm gốc đã khóa trên nền sạch.",
    },
    "ESCALATE_HUMAN_REVIEW": {
        "priority": 1,
        "credit_cost": 0.0,
        "rationale": "Lỗi nặng không thể tự sửa an toàn bằng hậu kỳ (sai nhận diện không có ảnh gốc khóa, hoặc ảnh quá mờ) → chặn xuất bản và đẩy người duyệt.",
    },
    "UNSHARP_RECOVERY": {
        "priority": 2,
        "credit_cost": 0.0,
        "rationale": "Ảnh thiếu nét nhẹ → thử tăng nét cục bộ có giới hạn trước khi quyết định có cần sinh lại ảnh hay không.",
    },
    "COLOR_GRADE_AND_TOKEN_LOCK": {
        "priority": 2,
        "credit_cost": 0.0,
        "rationale": "Bảng màu lệch chuẩn thương hiệu → cân bằng lại CIELAB về gần màu gốc (0 credit sinh ảnh).",
    },
    "SAFE_ZONE_REFRAME": {
        "priority": 2,
        "credit_cost": 0.0,
        "rationale": "Nội dung lấn vùng cấm giao diện nền tảng → bố trí lại vào vùng an toàn chuẩn (0 credit).",
    },
    "ADAPTIVE_SCRIM_INJECTION": {
        "priority": 3,
        "credit_cost": 0.0,
        "rationale": "Độ tương phản chữ/nền dưới WCAG AA (4.5:1) → phủ lớp chuyển sắc tối dần vòng lặp kín tới khi đạt ≥ 7.0:1 (0 credit).",
    },
    "PROGRAMMATIC_DECOUPLE_COMPOSITE": {
        "priority": 3,
        "credit_cost": 0.0,
        "rationale": "Chữ truyền thông khó đọc hoặc thiếu → vẽ chữ tiếng Việt UTF-8 bằng font hệ thống sắc nét tách rời ảnh nền (0 credit).",
    },
}


@dataclass
class RouteDecision:
    selected_operators: List[str]
    primary_operator: str
    defect_codes: List[str]
    rationale: List[str]
    estimated_extra_credits: float
    escalate_human: bool = False

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


class StrategyRouter:
    """Định tuyến từng mã lỗi thực tế sang hành động sửa ít tốn kém nhất."""

    def route(
        self,
        audit: AuditResult,
        brand: BrandSpec,
        tried_operators: Optional[Set[str]] = None,
        allow_product_swap: Optional[bool] = None,
    ) -> RouteDecision:
        tried = tried_operators or set()
        can_swap_product = brand.allow_locked_product_swap if allow_product_swap is None else allow_product_swap

        if audit.verdict == "PASS" and audit.p0_count == 0:
            return RouteDecision(
                selected_operators=["APPROVE_PASS"],
                primary_operator="APPROVE_PASS",
                defect_codes=[],
                rationale=["Đạt toàn bộ kiểm định pixel, OCR và nhận diện sản phẩm — sẵn sàng lưu thư viện."],
                estimated_extra_credits=0.0,
                escalate_human=False,
            )

        defect_codes = list(dict.fromkeys(d.code for d in audit.defects))
        selected: Set[str] = set()
        rationales: List[str] = []

        for d in audit.defects:
            code = d.code
            if code in ("PRODUCT_IDENTITY_DRIFT", "PACKAGING_OCR_CORRUPT"):
                if can_swap_product and brand.product_cutout_filename and brand.clean_bg_filename:
                    if "LOCKED_PRODUCT_COMPOSITE" not in tried:
                        selected.add("LOCKED_PRODUCT_COMPOSITE")
                    else:
                        selected.add("ESCALATE_HUMAN_REVIEW")
                else:
                    # Nếu độ khớp ORB còn cao (ví dụ >= 18 điểm) và ảnh đang bị lỗi màu/tương phản nặng,
                    # thử cân bằng màu & tăng tương phản trước khi kết luận sai sản phẩm.
                    orb_ok = int(audit.product_match.get("orb_good_matches", 0)) >= 18
                    has_tone_defect = any(x.code in ("BRAND_COLOR_DRIFT", "CONTRAST_FAIL") for x in audit.defects)
                    if (
                        code == "PRODUCT_IDENTITY_DRIFT"
                        and orb_ok
                        and has_tone_defect
                        and "COLOR_GRADE_AND_TOKEN_LOCK" not in tried
                    ):
                        selected.add("COLOR_GRADE_AND_TOKEN_LOCK")
                        selected.add("ADAPTIVE_SCRIM_INJECTION")
                    else:
                        # Sai sản phẩm thật (như Xanh SM: ORB = 3) hoặc chữ bao bì AI bị méo mà không có ảnh khóa
                        selected.add("ESCALATE_HUMAN_REVIEW")
            elif code == "VISUAL_ARTIFACT":
                if d.severity == "P0" or "UNSHARP_RECOVERY" in tried:
                    selected.add("ESCALATE_HUMAN_REVIEW")
                else:
                    selected.add("UNSHARP_RECOVERY")
            elif code == "BRAND_COLOR_DRIFT":
                selected.add("COLOR_GRADE_AND_TOKEN_LOCK")
            elif code == "CONTRAST_FAIL":
                selected.add("ADAPTIVE_SCRIM_INJECTION")
            elif code == "SAFE_ZONE_VIOLATION":
                selected.add("SAFE_ZONE_REFRAME")
            elif code == "TYPOGRAPHY_OCR_FAIL":
                selected.add("PROGRAMMATIC_DECOUPLE_COMPOSITE")
            else:
                selected.add("ESCALATE_HUMAN_REVIEW")

        # Nếu đã có hành động buộc phải đẩy người duyệt (như sai sản phẩm không có ảnh gốc / mờ P0)
        if "ESCALATE_HUMAN_REVIEW" in selected:
            # Ghi nhận thêm lý do cụ thể từ lỗi P0 thực tế
            p0_msgs = [d.message for d in audit.defects if d.severity == "P0"]
            if not p0_msgs:
                p0_msgs = [STRATEGY_MAP_VI["ESCALATE_HUMAN_REVIEW"]["rationale"]]
            return RouteDecision(
                selected_operators=["ESCALATE_HUMAN_REVIEW"],
                primary_operator="ESCALATE_HUMAN_REVIEW",
                defect_codes=defect_codes,
                rationale=p0_msgs[:3],
                estimated_extra_credits=0.0,
                escalate_human=True,
            )

        if not selected:
            # Không có lỗi nghiêm trọng nhưng điểm vẫn chưa đạt ngưỡng PASS (chủ yếu WARN)
            if "PROGRAMMATIC_DECOUPLE_COMPOSITE" not in tried:
                selected.add("PROGRAMMATIC_DECOUPLE_COMPOSITE")
                selected.add("ADAPTIVE_SCRIM_INJECTION")
            else:
                return RouteDecision(
                    selected_operators=["ESCALATE_HUMAN_REVIEW"],
                    primary_operator="ESCALATE_HUMAN_REVIEW",
                    defect_codes=defect_codes,
                    rationale=["Đã thử các bước tự sửa hậu kỳ nhưng điểm vẫn dưới ngưỡng xuất bản → chuyển người duyệt."],
                    estimated_extra_credits=0.0,
                    escalate_human=True,
                )

        ordered = sorted(
            selected,
            key=lambda op: (STRATEGY_MAP_VI.get(op, {}).get("priority", 9), op),
        )
        for op in ordered:
            info = STRATEGY_MAP_VI.get(op)
            if info:
                rationales.append(str(info["rationale"]))
        est_credits = sum(float(STRATEGY_MAP_VI.get(op, {}).get("credit_cost", 0.0)) for op in ordered)

        return RouteDecision(
            selected_operators=ordered,
            primary_operator=ordered[0],
            defect_codes=defect_codes,
            rationale=rationales,
            estimated_extra_credits=round(est_credits, 2),
            escalate_human=False,
        )


@dataclass
class VersionRecord:
    iteration: int
    score: float
    p0_count: int
    accepted: bool
    note: str


@dataclass
class VersionHistoryGuard:
    """Khóa chống tụt điểm Pareto: luôn giữ lại phiên bản tốt nhất từng đo được."""

    best_iteration: Optional[int] = None
    best_score: float = -1.0
    best_p0_count: int = 999
    regressions_blocked: int = 0
    history: List[VersionRecord] = field(default_factory=list)

    def evaluate(self, iteration: int, audit: AuditResult) -> Dict[str, Any]:
        if self.best_iteration is None:
            self.best_iteration = iteration
            self.best_score = audit.composite_score
            self.best_p0_count = audit.p0_count
            note = "Mốc ban đầu"
            self.history.append(VersionRecord(iteration, audit.composite_score, audit.p0_count, True, note))
            return {"accepted": True, "event": "INITIAL_BASELINE", "label_vi": note, "best_iteration": self.best_iteration}

        improved = (audit.p0_count < self.best_p0_count) or (
            audit.p0_count == self.best_p0_count and audit.composite_score >= self.best_score - 0.3
        )
        if improved:
            delta = audit.composite_score - self.best_score
            self.best_iteration = iteration
            self.best_score = audit.composite_score
            self.best_p0_count = audit.p0_count
            note = f"Chấp nhận ({'+' if delta >= 0 else ''}{delta:.1f} điểm)"
            self.history.append(VersionRecord(iteration, audit.composite_score, audit.p0_count, True, note))
            return {"accepted": True, "event": "ACCEPTED", "label_vi": note, "best_iteration": self.best_iteration}

        self.regressions_blocked += 1
        note = (
            f"Chặn tụt điểm (bản mới {audit.composite_score:.1f}/P0={audit.p0_count} "
            f"kém hơn bản {self.best_iteration}: {self.best_score:.1f}/P0={self.best_p0_count}) — hoàn tác về vòng {self.best_iteration}."
        )
        self.history.append(VersionRecord(iteration, audit.composite_score, audit.p0_count, False, note))
        return {
            "accepted": False,
            "event": "REGRESSION_BLOCKED",
            "label_vi": "Chặn tụt điểm & hoàn tác",
            "detail": note,
            "best_iteration": self.best_iteration,
        }
