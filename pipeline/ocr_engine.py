"""Đọc chữ thật trên ảnh bằng Windows WinRT OcrEngine kèm cache theo SHA-256."""

from __future__ import annotations

import hashlib
import json
import re
import subprocess
import tempfile
import unicodedata
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
CACHE_PATH = ROOT / "pipeline" / "outputs" / ".ocr_cache.json"

# Mẫu chữ AI viết sai thường gặp trên bao bì / ấn phẩm tiếng Việt
CORRUPT_PATTERNS: List[str] = [
    r"\bTHAN\b",
    r"\bTHENE?\b",
    r"\bNHEIEN\b",
    r"\bAOM\b",
    r"\bEOM\b",
    r"\bNPR",
    r"1OU",
    r"11-1",
    r"\bGUC\b",
    r"\bTIOM\b",
    r"\bTRAG\b",
    r"\bNOC\b",
    r"TOUTN",
    r"ROUTN",
    r"NU6C",
    r"\bDIU\s+NONG\b",
    r"\bNGAM\s+GUC\b",
    r"\bVIEN\s+NGAN\b",
    r"\bPHUC\s*1\b",
]

_MEM_CACHE: Optional[Dict[str, str]] = None


def _load_cache() -> Dict[str, str]:
    global _MEM_CACHE
    if _MEM_CACHE is not None:
        return _MEM_CACHE
    if CACHE_PATH.exists():
        try:
            _MEM_CACHE = json.loads(CACHE_PATH.read_text(encoding="utf-8"))
        except Exception:
            _MEM_CACHE = {}
    else:
        _MEM_CACHE = {}
    return _MEM_CACHE


def _save_cache() -> None:
    if _MEM_CACHE is None:
        return
    try:
        CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
        CACHE_PATH.write_text(json.dumps(_MEM_CACHE, ensure_ascii=False, indent=2), encoding="utf-8")
    except Exception:
        pass


def strip_accents_upper(text: str) -> str:
    """Chuẩn hóa chữ tiếng Việt bỏ dấu để so khớp ổn định với WinRT OCR."""
    s = (
        text.replace("Đ", "D")
        .replace("đ", "d")
        .replace("ü", "u")
        .replace("Ü", "U")
        .replace("ö", "o")
        .replace("Ö", "O")
        .replace("å", "a")
        .replace("Å", "A")
        .replace("ä", "a")
        .replace("Ä", "A")
    )
    nfkd = unicodedata.normalize("NFKD", s)
    ascii_only = "".join(ch for ch in nfkd if not unicodedata.combining(ch))
    return re.sub(r"\s+", " ", ascii_only.upper()).strip()


def _img_digest(img_rgb: np.ndarray) -> str:
    h, w = img_rgb.shape[:2]
    small = cv2.resize(img_rgb, (min(w, 256), min(h, 256)), interpolation=cv2.INTER_AREA)
    hasher = hashlib.sha256()
    hasher.update(f"{w}x{h}:".encode("ascii"))
    hasher.update(small.tobytes())
    return hasher.hexdigest()[:24]


def _run_winrt_ocr_batch(image_paths: Sequence[Path]) -> Dict[str, str]:
    """Gọi Windows WinRT OcrEngine một lần cho danh sách ảnh PNG/JPG."""
    if not image_paths:
        return {}
    escaped = ", ".join("'" + str(p).replace("'", "''") + "'" for p in image_paths)
    ps_script = f"""
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {{ $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' }})[0]
Function Await($WinRtTask, $ResultType) {{
  $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
  $netTask = $asTask.Invoke($null, @($WinRtTask))
  $netTask.Wait(-1) | Out-Null
  $netTask.Result
}}
[Windows.Storage.StorageFile, Windows.Storage, ContentType=WindowsRuntime] | Out-Null
[Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics, ContentType=WindowsRuntime] | Out-Null
[Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType=WindowsRuntime] | Out-Null
$ocr = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
$paths = @({escaped})
$out = @{{}}
foreach ($p in $paths) {{
  $file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($p)) ([Windows.Storage.StorageFile])
  $stream = Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
  $dec = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
  $bmp = Await ($dec.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
  $res = Await ($ocr.RecognizeAsync($bmp)) ([Windows.Media.Ocr.OcrResult])
  $out[$p] = [string]$res.Text
  $stream.Dispose()
}}
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$out | ConvertTo-Json -Compress
"""
    res = subprocess.run(
        ["powershell", "-NoProfile", "-Command", ps_script],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=45,
    )
    if res.returncode != 0:
        raise RuntimeError(f"WinRT OCR lỗi: {res.stderr.strip()}")
    raw = res.stdout.strip()
    if not raw:
        return {}
    return json.loads(raw)


def read_text_from_rgb(img_rgb: np.ndarray, upscale: float = 1.4, use_cache: bool = True) -> str:
    """Đọc toàn bộ văn bản nhìn thấy trên ảnh RGB (có cache SHA-256)."""
    cache = _load_cache()
    key = f"v1:{upscale:.1f}:{_img_digest(img_rgb)}"
    if use_cache and key in cache:
        return cache[key]

    results = read_batch_from_rgb([img_rgb], upscale=upscale, use_cache=use_cache)
    return results[0]


def read_batch_from_rgb(
    images: Sequence[np.ndarray],
    upscale: float = 1.4,
    use_cache: bool = True,
) -> List[str]:
    """Đọc OCR hàng loạt cho nhiều ảnh RGB cùng lúc để giảm độ trễ PowerShell."""
    if not images:
        return []
    cache = _load_cache()
    outputs: List[Optional[str]] = [None] * len(images)
    pending: List[Tuple[int, str, np.ndarray]] = []

    for idx, img in enumerate(images):
        key = f"v1:{upscale:.1f}:{_img_digest(img)}"
        if use_cache and key in cache:
            outputs[idx] = cache[key]
        else:
            pending.append((idx, key, img))

    if pending:
        with tempfile.TemporaryDirectory(prefix="dreamguard_ocr_") as tmp:
            tmp_dir = Path(tmp)
            paths: List[Path] = []
            for p_idx, (_orig_idx, _key, img) in enumerate(pending):
                h, w = img.shape[:2]
                # Giới hạn kích thước tránh WinRT chậm mà vẫn đủ nét để đọc chữ nhãn nhỏ
                scale = upscale if max(w, h) < 1700 else 1.0
                if scale != 1.0:
                    resized = cv2.resize(
                        img,
                        (int(round(w * scale)), int(round(h * scale))),
                        interpolation=cv2.INTER_CUBIC,
                    )
                else:
                    resized = img
                out_p = tmp_dir / f"img_{p_idx}.jpg"
                Image.fromarray(resized).save(out_p, format="JPEG", quality=92)
                paths.append(out_p)
            ocr_map = _run_winrt_ocr_batch(paths)

        for p, (orig_idx, key, _img) in zip(paths, pending):
            text = str(ocr_map.get(str(p), "")).strip()
            outputs[orig_idx] = text
            cache[key] = text
        _save_cache()

    return [o or "" for o in outputs]


def analyze_ocr_text(
    text: str,
    expected_product_tokens: Sequence[str],
    expected_copy_tokens: Sequence[str],
) -> Dict[str, Any]:
    """So khớp chuỗi OCR thật với từ khóa nhãn sản phẩm và nội dung truyền thông."""
    norm = strip_accents_upper(text)
    tokens = set(re.findall(r"[A-Z0-9]+", norm))

    prod_expected = [t.upper() for t in expected_product_tokens]
    copy_expected = [t.upper() for t in expected_copy_tokens]

    matched_product = sorted(t for t in prod_expected if t in tokens)
    matched_copy = sorted(t for t in copy_expected if t in tokens)

    sem_corrupt: List[str] = []
    for pat in CORRUPT_PATTERNS:
        m = re.search(pat, norm)
        if m:
            sem_corrupt.append(m.group(0))

    # Từ lẫn chữ và số (loại trừ mã trọng lượng/đơn vị hợp lệ như 100G, 16:9, 2D, 3D, VF7, 5G)
    allowed_alnum = {"100G", "50G", "200G", "500G", "1KG", "100ML", "VF7", "VF8", "VF9", "5G", "4K", "24H", "12H", "100"}
    mixed_tokens = []
    for raw_tok in text.split():
        clean_tok = raw_tok.strip(".,;:!?()[]{}\"'·-–—")
        up = strip_accents_upper(clean_tok)
        if up in allowed_alnum:
            continue
        if re.search(r"[A-Za-z]", clean_tok) and re.search(r"[0-9]", clean_tok) and len(clean_tok) >= 3:
            mixed_tokens.append(clean_tok)

    # Giống kinh nghiệm thực tế ở Day 3: khi WinRT OCR dùng profile tiếng Anh đọc nhãn tiếng Việt sắc nét
    # có thể sinh ký tự lẫn số (ví dụ PHÚC -> P1-1Üc, Khối -> Kh6i). Chỉ phạt lỗi hỗn hợp chữ-số khi
    # độ khớp từ khóa sản phẩm thấp (< 5 từ) để tránh báo nhầm trên ảnh bao bì thật.
    effective_mixed = mixed_tokens if (len(matched_product) < 5) else []
    corrupt_hits = sorted(set(sem_corrupt + effective_mixed))

    prod_recall = (len(matched_product) / len(prod_expected)) if prod_expected else 1.0
    copy_recall = (len(matched_copy) / len(copy_expected)) if copy_expected else 1.0

    return {
        "raw_text": text,
        "normalized_text": norm,
        "snippet": (text[:180] + "…") if len(text) > 180 else text,
        "matched_product_tokens": matched_product,
        "expected_product_tokens": prod_expected,
        "product_token_recall": round(prod_recall, 3),
        "matched_copy_tokens": matched_copy,
        "expected_copy_tokens": copy_expected,
        "copy_token_recall": round(copy_recall, 3),
        "corrupt_hits": corrupt_hits[:6],
    }
