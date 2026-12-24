"""Bộ điều phối Vita Dream MCP dùng SDK `mcp` chính thức.

Hỗ trợ cả 2 chế độ:
- Chế độ thực (`--mcp-url <URL>`): kết nối server MCP của Vita Dream, tải ảnh trả về
  (hỗ trợ base64 `ImageContent`, URL ảnh trong JSON/text, hoặc đường dẫn file cục bộ),
  chạy vòng lặp tự sửa `run_self_correcting_loop()`, chỉ lưu thư viện khi `final_status == 'PASS'`.
- Chế độ chạy thử cục bộ (`--dry-run`): dùng bộ tài sản thật trong `pipeline/assets/real/`.

Ví dụ:
    python -m pipeline.vita_mcp_client --dry-run --brand gung_doitim
"""

from __future__ import annotations

import argparse
import asyncio
import base64
import json
import os
import re
import sys
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional

from .brands import BRANDS, BrandSpec
from .detector import REAL_DIR, load_rgb, save_rgb
from .loop_runner import run_self_correcting_loop


def _extract_artifact_from_mcp_result(result: Any, out_path: Path) -> Path:
    """Trích xuất ảnh kết quả từ phản hồi MCP (base64, URL https, hoặc file cục bộ)."""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    contents = getattr(result, "content", None) or (result.get("content") if isinstance(result, dict) else [])

    for item in contents or []:
        # 1. ImageContent có trường `data` (base64)
        item_type = getattr(item, "type", None) or (item.get("type") if isinstance(item, dict) else None)
        data_b64 = getattr(item, "data", None) or (item.get("data") if isinstance(item, dict) else None)
        if item_type == "image" and isinstance(data_b64, str) and data_b64.strip():
            raw = base64.b64decode(data_b64)
            out_path.write_bytes(raw)
            return out_path

        # 2. TextContent chứa JSON / URL / đường dẫn cục bộ
        txt = getattr(item, "text", None) or (item.get("text") if isinstance(item, dict) else None)
        if not isinstance(txt, str) or not txt.strip():
            continue

        # Thử parse JSON để tìm khóa url / image_url / path
        url_candidate: Optional[str] = None
        path_candidate: Optional[str] = None
        try:
            parsed = json.loads(txt)
            if isinstance(parsed, dict):
                for key in ("image_url", "url", "artifact_url", "download_url"):
                    if isinstance(parsed.get(key), str) and parsed[key].startswith(("http://", "https://")):
                        url_candidate = parsed[key]
                        break
                for key in ("path", "file_path", "local_path"):
                    if isinstance(parsed.get(key), str):
                        path_candidate = parsed[key]
                        break
        except json.JSONDecodeError:
            m = re.search(r"https?://[^\s\"'<>]+\.(?:png|jpe?g|webp)(?:\?[^\s\"'<>]*)?", txt, re.IGNORECASE)
            if m:
                url_candidate = m.group(0)

        if url_candidate:
            urllib.request.urlretrieve(url_candidate, str(out_path))
            return out_path

        if path_candidate and Path(path_candidate).exists():
            out_path.write_bytes(Path(path_candidate).read_bytes())
            return out_path

    raise ValueError(
        "Không tìm thấy dữ liệu ảnh (base64, URL http/https hoặc file path) trong phản hồi của MCP tool."
    )


async def run_live_mcp_loop(
    mcp_url: str,
    brand: BrandSpec,
    brief: str,
    max_iters: int = 4,
    out_dir: Path = Path("pipeline/outputs/mcp_runs"),
) -> Dict[str, Any]:
    """Kết nối MCP server Vita Dream và chạy vòng lặp tự sửa thực tế."""
    from mcp import ClientSession
    from mcp.client.streamable_http import streamablehttp_client

    out_dir.mkdir(parents=True, exist_ok=True)
    trace: List[Dict[str, Any]] = []

    async with streamablehttp_client(mcp_url) as (read, write, _):
        async with ClientSession(read, write) as session:
            await session.initialize()
            tools_resp = await session.list_tools()
            tool_names = [t.name for t in tools_resp.tools]
            gen_tool = next(
                (n for n in tool_names if any(k in n.lower() for k in ("create_artifact", "generate", "create"))),
                None,
            )
            if not gen_tool:
                raise RuntimeError(f"Không tìm thấy tool sinh ảnh trong danh sách MCP tools: {tool_names}")

            prompt = (
                f"Thương hiệu: {brand.display_name}. Định dạng: {brand.format_id} ({brand.width}x{brand.height}). "
                f"Bảng màu: {', '.join(brand.official_palette_hex)}. Yêu cầu: {brief}. "
                "Tạo ảnh nền sạch không chữ, không tự vẽ lại logo, chừa khoảng trống thoáng để ghép chữ tiếng Việt chuẩn."
            )
            resp = await session.call_tool(gen_tool, {"prompt": prompt})
            raw_path = out_dir / f"{brand.id}_mcp_iter0.png"
            _extract_artifact_from_mcp_result(resp, raw_path)

            img_rgb = load_rgb(raw_path)
            loop_res = run_self_correcting_loop(
                img_rgb,
                brand,
                max_iters=max_iters,
                allow_product_swap=brand.allow_locked_product_swap,
                step_by_step=False,
            )

            final_path = out_dir / f"{brand.id}_mcp_final.png"
            save_rgb(loop_res.final_image, final_path)

            for st in loop_res.steps:
                trace.append(
                    {
                        "iteration": st.iteration,
                        "action": st.action_taken,
                        "score": round(st.audit.composite_score, 1),
                        "verdict": st.audit.verdict,
                        "guard": st.guard["event"],
                    }
                )

            final_action = "request_review"
            if loop_res.final_status == "PASS":
                save_tool = next((n for n in tool_names if "save" in n.lower() and "gallery" in n.lower()), None)
                if save_tool:
                    await session.call_tool(
                        save_tool,
                        {"note": f"DreamGuard PASS {loop_res.final_audit.composite_score:.1f}/100"},
                    )
                final_action = "save_to_gallery"

            return {
                "mode": "live_mcp",
                "brand": brand.display_name,
                "final_status": loop_res.final_status,
                "final_score": round(loop_res.final_audit.composite_score, 1),
                "final_action": final_action,
                "output_image": str(final_path),
                "trace": trace,
            }


def run_dry_run(brand: BrandSpec, brief: str, max_iters: int = 4) -> Dict[str, Any]:
    """Chạy kiểm thử cục bộ toàn bộ vòng lặp tự động trên tài sản thật."""
    draft_path = REAL_DIR / brand.raw_iter0_filename
    if not draft_path.exists():
        raise FileNotFoundError(f"Chưa thấy tài sản {draft_path}. Chạy `python -m pipeline.prepare_assets` trước.")

    img0 = load_rgb(draft_path)
    loop_res = run_self_correcting_loop(
        img0,
        brand,
        max_iters=max_iters,
        allow_product_swap=brand.allow_locked_product_swap,
        step_by_step=True,
    )

    steps = []
    for st in loop_res.steps:
        steps.append(
            {
                "iter": st.iteration,
                "stage": st.label,
                "score": round(st.audit.composite_score, 1),
                "verdict": st.audit.verdict,
                "p0_count": st.audit.p0_count,
                "guard": st.guard["event"],
                "action": st.action_taken,
                "next_route": st.route_decision.primary_operator,
            }
        )

    return {
        "mode": "dry_run",
        "brand": brand.display_name,
        "format": brand.format_id,
        "brief": brief,
        "final_status": loop_res.final_status,
        "best_score": round(loop_res.final_audit.composite_score, 1),
        "regressions_blocked": loop_res.regressions_blocked,
        "extra_credits": loop_res.total_extra_credits,
        "final_action": "save_to_gallery" if loop_res.final_status == "PASS" else "request_review",
        "steps": steps,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="DreamGuard Vita Dream MCP Client")
    parser.add_argument("--mcp-url", default=os.getenv("VITA_DREAM_MCP_URL", ""), help="Địa chỉ MCP của Vita Dream")
    parser.add_argument("--brand", default="gung_doitim", choices=list(BRANDS.keys()), help="Mã thương hiệu")
    parser.add_argument("--brief", default="Tạo ấn phẩm quảng cáo nền sạch không chữ", help="Mô tả chiến dịch")
    parser.add_argument("--max-iters", type=int, default=4, help="Số vòng tự sửa tối đa")
    parser.add_argument("--dry-run", action="store_true", help="Chạy thử cục bộ không cần OAuth MCP")
    args = parser.parse_args()

    brand = BRANDS[args.brand]
    if args.dry_run or not args.mcp_url:
        if not args.dry_run and not args.mcp_url:
            print("Không có --mcp-url; tự chuyển sang chế độ --dry-run.", file=sys.stderr)
        report = run_dry_run(brand, args.brief, args.max_iters)
    else:
        report = asyncio.run(run_live_mcp_loop(args.mcp_url, brand, args.brief, args.max_iters))

    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
