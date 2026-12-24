"""Convert downloaded AN-Lab Sandbox deliverables into optimized web assets & JSON.

Outputs:
- web/public/demos/*.jpg (clean JPEG copies of real AN-Lab PNG outputs & demos)
- web/src/data/anlab-data.json (verbatim metrics, case rows, freeze hashes, checklist, source code)
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SANDBOX = ROOT / "an_lab_sandbox"
DELIV = SANDBOX / "deliverables"
TABLES = DELIV / "tables"
DEMOS_SRC = DELIV / "demo"
DEMOS_OUT = ROOT / "web" / "public" / "demos"
DATA_OUT = ROOT / "web" / "src" / "data" / "anlab-data.json"


def _copy_as_jpg(src: Path, dst_name: str, max_side: int = 1280, quality: int = 88) -> str | None:
    if not src.exists():
        return None
    DEMOS_OUT.mkdir(parents=True, exist_ok=True)
    img = Image.open(src).convert("RGB")
    w, h = img.size
    if max(w, h) > max_side:
        scale = max_side / max(w, h)
        img = img.resize((int(round(w * scale)), int(round(h * scale))), Image.Resampling.LANCZOS)
    dst = DEMOS_OUT / dst_name
    img.save(dst, format="JPEG", quality=quality, optimize=True)
    return f"./demos/{dst_name}"


def _read_json(path: Path, default: Any = None) -> Any:
    if not path.exists():
        return default
    return json.loads(path.read_text(encoding="utf-8"))


def _read_text(path: Path, default: str = "") -> str:
    if not path.exists():
        return default
    return path.read_text(encoding="utf-8", errors="replace")


def main() -> None:
    # Clean old outputs inside web/public/demos
    if DEMOS_OUT.exists():
        for f in DEMOS_OUT.iterdir():
            if f.is_file():
                f.unlink()
    DEMOS_OUT.mkdir(parents=True, exist_ok=True)

    # Convert authentic Vita Dream outputs & AN-Lab demos
    images: Dict[str, str | None] = {
        "out_bg": _copy_as_jpg(SANDBOX / "outputs" / "ginger_herb_tabletop.png", "00_bg_tabletop.jpg"),
        "out_final": _copy_as_jpg(SANDBOX / "outputs" / "keo_ngam_final.png", "00_final_keo_ngam.jpg"),
        "d1_before": _copy_as_jpg(DEMOS_SRC / "01_dual_C2_C4" / "before.png", "01_dual_before.jpg"),
        "d1_after": _copy_as_jpg(DEMOS_SRC / "01_dual_C2_C4" / "after.png", "01_dual_after.jpg"),
        "d1_annotated": _copy_as_jpg(DEMOS_SRC / "01_dual_C2_C4" / "annotated.png", "01_dual_annotated.jpg"),
        "d2_v0": _copy_as_jpg(DEMOS_SRC / "02_rollback_chain" / "v0.png", "02_rb_v0.jpg"),
        "d2_v1": _copy_as_jpg(DEMOS_SRC / "02_rollback_chain" / "v1.png", "02_rb_v1.jpg"),
        "d2_v2": _copy_as_jpg(DEMOS_SRC / "02_rollback_chain" / "v2.png", "02_rb_v2.jpg"),
        "d2_v3": _copy_as_jpg(DEMOS_SRC / "02_rollback_chain" / "v3.png", "02_rb_v3.jpg"),
        "d3_before": _copy_as_jpg(DEMOS_SRC / "03_stop_policy_A3" / "before.png", "03_a3_before.jpg"),
        "d3_annotated": _copy_as_jpg(DEMOS_SRC / "03_stop_policy_A3" / "annotated.png", "03_a3_annotated.jpg"),
        "d4_before": _copy_as_jpg(DEMOS_SRC / "04_limit_no_strategy" / "before.png", "04_limit_before.jpg"),
        "d4_annotated": _copy_as_jpg(DEMOS_SRC / "04_limit_no_strategy" / "annotated.png", "04_limit_annotated.jpg"),
    }

    summary = _read_json(TABLES / "summary_metrics.json", {})
    cases = _read_json(TABLES / "case_results.json", [])
    integrity = _read_json(TABLES / "integrity_report.json", {})
    repro = _read_json(TABLES / "reproducibility.json", {})
    freeze = _read_json(SANDBOX / "config" / "freeze.json", {})
    checklist = _read_json(SANDBOX / "config" / "checklist.json", {})
    report_md = _read_text(DELIV / "REPORT_vi.md", "")

    # Optional Stage 4 outputs if downloaded
    vision_audit = _read_json(DELIV / "stage4" / "vision_audit.json", None)
    stage4_summary = _read_json(DELIV / "stage4" / "stage4_summary.json", None)

    sources: List[Dict[str, str]] = [
        {"id": "report", "label": "Báo cáo gốc (REPORT_vi.md)", "path": "deliverables/REPORT_vi.md", "content": report_md},
        {"id": "orchestrator", "label": "orchestrator2.py", "path": "core/orchestrator2.py", "content": _read_text(SANDBOX / "core" / "orchestrator2.py")},
        {"id": "fixer", "label": "fixer.py", "path": "core/fixer.py", "content": _read_text(SANDBOX / "core" / "fixer.py")},
        {"id": "measure", "label": "measure2.py", "path": "core/measure2.py", "content": _read_text(SANDBOX / "core" / "measure2.py")},
        {"id": "gate", "label": "gate2.py", "path": "core/gate2.py", "content": _read_text(SANDBOX / "core" / "gate2.py")},
        {"id": "checklist", "label": "checklist.json", "path": "config/checklist.json", "content": _read_text(SANDBOX / "config" / "checklist.json")},
    ]

    bundle = {
        "source": "Vita Dream AN-Lab Sandbox (Phân Tích Quy Trình Tự Sửa Quảng Cáo)",
        "option": "A — Self-correcting creative pipeline",
        "one_line_comment": (
            "A — Pipeline tự phát hiện & tự sửa chạy thật trong Vita Dream AN-Lab Sandbox: "
            "đạt 13/15 ca tự sửa kỹ thuật (FIX-OFF: 0/15), 0/10 báo nhầm trên ảnh hợp lệ, "
            "3/3 dừng an toàn chính sách A3, rollback thật và công khai 2 ca giới hạn."
        ),
        "images": images,
        "summary": summary,
        "cases": cases if isinstance(cases, list) else cases.get("cases", []),
        "integrity": integrity,
        "reproducibility": repro,
        "freeze": freeze,
        "checklist": checklist,
        "vision_audit": vision_audit,
        "stage4_summary": stage4_summary,
        "sources": [s for s in sources if s["content"]],
    }

    DATA_OUT.parent.mkdir(parents=True, exist_ok=True)
    DATA_OUT.write_text(json.dumps(bundle, ensure_ascii=False, indent=2), encoding="utf-8")
    present_imgs = sum(1 for v in images.values() if v)
    print(f"Wrote {DATA_OUT} ({present_imgs}/{len(images)} images, {len(bundle['sources'])} source tabs)")


if __name__ == "__main__":
    main()
