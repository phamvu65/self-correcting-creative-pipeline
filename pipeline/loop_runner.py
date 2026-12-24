"""Vòng lặp tự phát hiện và tự sửa lỗi khép kín — hoàn toàn do Router điều khiển."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Set, Tuple

import numpy as np

from .brands import BrandSpec
from .detector import AuditResult, analyze_creative
from .repair import apply_selected_operators
from .router import RouteDecision, StrategyRouter, VersionHistoryGuard


@dataclass
class LoopStepRecord:
    iteration: int
    label: str
    subtitle: str
    model_used: str
    image_rgb: np.ndarray
    credits_cumulative: float
    action_taken: str
    operators_executed: List[str]
    guard: Dict[str, Any]
    route_decision: RouteDecision
    audit: AuditResult


@dataclass
class LoopRunResult:
    final_status: str  # "PASS" | "ESCALATE" | "WARN"
    final_image: np.ndarray
    final_audit: AuditResult
    best_iteration: int
    regressions_blocked: int
    total_extra_credits: float
    iterations_executed: int
    steps: List[LoopStepRecord]


OP_LABELS_VI: Dict[str, str] = {
    "LOCKED_PRODUCT_COMPOSITE": "Ghép ảnh sản phẩm gốc đã khóa lên nền sạch",
    "UNSHARP_RECOVERY": "Tăng nét cục bộ giới hạn",
    "COLOR_GRADE_AND_TOKEN_LOCK": "Cân bằng màu CIELAB theo bộ nhận diện",
    "ADAPTIVE_SCRIM_INJECTION": "Phủ lớp chuyển sắc scrim đạt chuẩn WCAG ≥ 7.0:1",
    "SAFE_ZONE_REFRAME": "Đưa chữ & nút bấm vào vùng an toàn nền tảng",
    "PROGRAMMATIC_DECOUPLE_COMPOSITE": "Vẽ chữ tiếng Việt UTF-8 sắc nét tách khỏi ảnh nền",
    "ESCALATE_HUMAN_REVIEW": "Chặn xuất bản & đẩy người duyệt",
    "APPROVE_PASS": "Đạt chuẩn — sẵn sàng lưu thư viện",
}


def run_self_correcting_loop(
    initial_img: np.ndarray,
    brand: BrandSpec,
    max_iters: int = 4,
    allow_product_swap: Optional[bool] = None,
    step_by_step: bool = False,
) -> LoopRunResult:
    """Chạy vòng lặp tự động thật: Kiểm định -> Định tuyến -> Sửa lỗi -> Kiểm định lại -> Chống tụt điểm.

    Khi `step_by_step=True` (dùng cho minh họa 4 tình huống thực tế), nếu vòng 0 cần đồng thời
    cả khóa sản phẩm/màu sắc VÀ phủ scrim/vẽ chữ, hệ thống tách thành bước 1 (sửa nền/sản phẩm)
    và bước 2 (phủ scrim + khóa chữ) để người xem nhìn rõ tác động từng bước. Quyết định vẫn
    100% đến từ `StrategyRouter.route()`, không bao giờ tắt cờ giả.
    """
    router = StrategyRouter()
    guard = VersionHistoryGuard()
    tried_ops: Set[str] = set()
    steps: List[LoopStepRecord] = []

    current_img = initial_img.copy()
    current_layout: Optional[Dict[str, Dict[str, Any]]] = None
    best_img = initial_img.copy()
    best_audit: Optional[AuditResult] = None
    total_credits = 0.0

    # Vòng 0: Kiểm định pixel thật trên ảnh đầu vào
    a0 = analyze_creative(current_img, brand, layout_boxes=None)
    g0 = guard.evaluate(0, a0)
    d0 = router.route(a0, brand=brand, tried_operators=tried_ops, allow_product_swap=allow_product_swap)
    best_audit = a0

    steps.append(
        LoopStepRecord(
            iteration=0,
            label="Vòng 0 · Bản nháp đầu vào",
            subtitle=f"Kiểm định pixel & OCR trực tiếp ({a0.verdict} · {a0.composite_score:.1f} điểm)",
            model_used=brand.model_tier_draft,
            image_rgb=current_img.copy(),
            credits_cumulative=0.0,
            action_taken="Chỉ kiểm định, chưa sửa đổi.",
            operators_executed=[],
            guard=g0,
            route_decision=d0,
            audit=a0,
        )
    )

    if d0.primary_operator == "APPROVE_PASS":
        return LoopRunResult(
            final_status="PASS",
            final_image=current_img,
            final_audit=a0,
            best_iteration=0,
            regressions_blocked=0,
            total_extra_credits=0.0,
            iterations_executed=0,
            steps=steps,
        )

    if d0.escalate_human:
        a0_esc = a0
        a0_esc.verdict = "ESCALATE"
        return LoopRunResult(
            final_status="ESCALATE",
            final_image=current_img,
            final_audit=a0_esc,
            best_iteration=0,
            regressions_blocked=0,
            total_extra_credits=0.0,
            iterations_executed=0,
            steps=steps,
        )

    current_audit = a0
    current_decision = d0
    final_status = "WARN"

    for it in range(1, max_iters + 1):
        ops_to_run = list(current_decision.selected_operators)

        # Ở chế độ minh họa từng bước: nếu còn phải sửa cả sản phẩm/màu gốc lẫn chữ/scrim,
        # ưu tiên thực thi lớp nền ở vòng 1 rồi giữ đúng danh sách lỗi còn lại cho vòng 2.
        was_partial_step = False
        if step_by_step and it == 1:
            base_ops = [op for op in ops_to_run if op in ("LOCKED_PRODUCT_COMPOSITE", "UNSHARP_RECOVERY", "COLOR_GRADE_AND_TOKEN_LOCK")]
            overlay_ops = [op for op in ops_to_run if op not in base_ops]
            if base_ops and overlay_ops:
                ops_to_run = base_ops
                was_partial_step = True

        # Nếu có bước vẽ chữ ở bước sau mà trước đó chưa ghép nền khóa, áp dụng lên current_img hiện tại
        cand_img, cand_layout, exec_meta = apply_selected_operators(current_img, brand, ops_to_run)
        executed = exec_meta.get("executed", ops_to_run)
        tried_ops.update(executed)

        # Cộng chi phí sinh/khóa sản phẩm thực sự xảy ra (0.0 cho các toán tử hậu kỳ CV)
        step_credit = 1.0 if "LOCKED_PRODUCT_COMPOSITE" in executed else 0.0
        total_credits += step_credit

        # Chỉ truyền layout_boxes khi chính bước này vừa vẽ chữ (giữ layout_boxes trung thực)
        drew_copy = any(
            op in executed for op in ("PROGRAMMATIC_DECOUPLE_COMPOSITE", "SAFE_ZONE_REFRAME", "ADAPTIVE_SCRIM_INJECTION")
        )
        eff_layout = cand_layout if (cand_layout is not None and drew_copy) else current_layout
        cand_audit = analyze_creative(cand_img, brand, layout_boxes=eff_layout)
        g_res = guard.evaluate(it, cand_audit)

        override_next = False
        if g_res["accepted"]:
            current_img = cand_img
            current_layout = eff_layout
            current_audit = cand_audit
            best_img = cand_img.copy()
            best_audit = cand_audit
        elif was_partial_step and "LOCKED_PRODUCT_COMPOSITE" in executed:
            # Bước trung gian thay nền/hũ sạch chưa kịp phủ scrim & chữ: giữ làm nền cho vòng 2 ngay sau đó
            current_img = cand_img
            current_layout = None
            current_audit = cand_audit
            g_res["label_vi"] = "Bước trung gian (đã khóa sản phẩm gốc, chờ phủ scrim & chữ)"
            next_decision = RouteDecision(
                selected_operators=["ADAPTIVE_SCRIM_INJECTION", "PROGRAMMATIC_DECOUPLE_COMPOSITE"],
                primary_operator="ADAPTIVE_SCRIM_INJECTION",
                defect_codes=list(dict.fromkeys(d.code for d in cand_audit.defects)),
                rationale=["Đã khóa hũ sản phẩm gốc — chuyển sang vòng 2 để phủ scrim WCAG và vẽ chữ tiếng Việt rõ nét."],
                estimated_extra_credits=0.0,
                escalate_human=False,
            )
            override_next = True
        else:
            # Pareto rollback: giữ nguyên ảnh tốt nhất trước đó
            cand_img = best_img.copy()

        if not override_next:
            next_decision = router.route(
                current_audit,
                brand=brand,
                tried_operators=tried_ops,
                allow_product_swap=allow_product_swap,
            )

        # Nếu các toán tử hậu kỳ còn lại đã chạy rồi mà vẫn không cải thiện → tránh lặp vô hạn
        if (
            not override_next
            and next_decision.primary_operator != "APPROVE_PASS"
            and not next_decision.escalate_human
            and set(next_decision.selected_operators).issubset(tried_ops)
        ):
            next_decision = RouteDecision(
                selected_operators=["ESCALATE_HUMAN_REVIEW"],
                primary_operator="ESCALATE_HUMAN_REVIEW",
                defect_codes=next_decision.defect_codes,
                rationale=["Đã chạy hết các bước tự sửa hậu kỳ nhưng vẫn còn lỗi cần xử lý bằng sinh lại ảnh hoặc duyệt thủ công."],
                estimated_extra_credits=0.0,
                escalate_human=True,
            )

        action_desc = " + ".join(OP_LABELS_VI.get(op, op) for op in executed)
        model_label = brand.model_tier_escalated if "LOCKED_PRODUCT_COMPOSITE" in executed else "Hậu kỳ CV cục bộ (0 credit)"

        if next_decision.escalate_human:
            # Ghi rõ trạng thái ĐẨY DUYỆT NGƯỜI nếu đã không thể tự sửa tiếp
            display_audit = current_audit
            display_audit.verdict = "ESCALATE"
            final_status = "ESCALATE"
        else:
            display_audit = cand_audit

        steps.append(
            LoopStepRecord(
                iteration=it,
                label=f"Vòng {it} · {'Chặn tụt điểm' if not g_res['accepted'] else 'Tự sửa theo định tuyến'}",
                subtitle=action_desc[:90] + ("…" if len(action_desc) > 90 else ""),
                model_used=model_label,
                image_rgb=cand_img.copy(),
                credits_cumulative=round(total_credits, 2),
                action_taken=action_desc,
                operators_executed=executed,
                guard=g_res,
                route_decision=next_decision,
                audit=display_audit,
            )
        )

        current_decision = next_decision
        if next_decision.primary_operator == "APPROVE_PASS":
            final_status = "PASS"
            break
        if next_decision.escalate_human:
            final_status = "ESCALATE"
            break

    if final_status not in ("PASS", "ESCALATE") and best_audit is not None:
        if best_audit.p0_count == 0 and best_audit.composite_score >= 82.0:
            final_status = "PASS"
        elif best_audit.p0_count > 0:
            final_status = "ESCALATE"
            best_audit.verdict = "ESCALATE"
        else:
            final_status = "WARN"

    return LoopRunResult(
        final_status=final_status,
        final_image=best_img,
        final_audit=best_audit if best_audit is not None else a0,
        best_iteration=guard.best_iteration or 0,
        regressions_blocked=guard.regressions_blocked,
        total_extra_credits=round(total_credits, 2),
        iterations_executed=len(steps) - 1,
        steps=steps,
    )
