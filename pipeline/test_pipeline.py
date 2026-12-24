"""Kiểm thử nhanh các thành phần cốt lõi của DreamGuard."""

from __future__ import annotations

import base64
import json
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace

import numpy as np

from pipeline.brands import BRANDS
from pipeline.detector import REAL_DIR, analyze_creative, load_rgb
from pipeline.loop_runner import run_self_correcting_loop
from pipeline.router import VersionHistoryGuard
from pipeline.vita_mcp_client import _extract_artifact_from_mcp_result


class DreamGuardTests(unittest.TestCase):
    def test_mcp_extract_base64_and_local_path(self) -> None:
        tiny_png = base64.b64decode(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
        )
        with tempfile.TemporaryDirectory() as tmp:
            out1 = Path(tmp) / "from_b64.png"
            fake_b64 = SimpleNamespace(
                content=[SimpleNamespace(type="image", data=base64.b64encode(tiny_png).decode("ascii"))]
            )
            got1 = _extract_artifact_from_mcp_result(fake_b64, out1)
            self.assertEqual(got1.read_bytes(), tiny_png)

            src_file = Path(tmp) / "src.png"
            src_file.write_bytes(tiny_png)
            out2 = Path(tmp) / "from_path.png"
            fake_json = SimpleNamespace(
                content=[SimpleNamespace(type="text", text=json.dumps({"local_path": str(src_file)}))]
            )
            got2 = _extract_artifact_from_mcp_result(fake_json, out2)
            self.assertEqual(got2.read_bytes(), tiny_png)

    def test_version_guard_blocks_regression(self) -> None:
        guard = VersionHistoryGuard()
        a_good = SimpleNamespace(composite_score=88.5, p0_count=0)
        a_worse_score = SimpleNamespace(composite_score=81.0, p0_count=0)
        a_worse_p0 = SimpleNamespace(composite_score=92.0, p0_count=1)

        r0 = guard.evaluate(0, a_good)  # type: ignore[arg-type]
        self.assertTrue(r0["accepted"])

        r1 = guard.evaluate(1, a_worse_score)  # type: ignore[arg-type]
        self.assertFalse(r1["accepted"])
        self.assertEqual(r1["event"], "REGRESSION_BLOCKED")
        self.assertEqual(r1["best_iteration"], 0)

        r2 = guard.evaluate(2, a_worse_p0)  # type: ignore[arg-type]
        self.assertFalse(r2["accepted"])
        self.assertEqual(guard.regressions_blocked, 2)

    def test_greensm_mismatch_escalates_instead_of_fake_pass(self) -> None:
        brand = BRANDS["greensm_mismatch"]
        img = load_rgb(REAL_DIR / brand.raw_iter0_filename)
        audit = analyze_creative(img, brand)
        codes = {d.code for d in audit.defects}
        self.assertIn("PRODUCT_IDENTITY_DRIFT", codes)
        self.assertNotEqual(audit.verdict, "PASS")

        res = run_self_correcting_loop(img, brand, max_iters=3)
        self.assertEqual(res.final_status, "ESCALATE")

    def test_no_metadata_shortcuts_on_blank_image(self) -> None:
        brand = BRANDS["argo_nutri"]
        blank = np.full((brand.height, brand.width, 3), 240, dtype=np.uint8)
        audit = analyze_creative(blank, brand)
        self.assertFalse(audit.metadata.get("metadata_shortcuts", True))
        self.assertNotEqual(audit.verdict, "PASS")


if __name__ == "__main__":
    unittest.main(verbosity=2)
