import { useEffect, useRef, useState } from 'react';
import { Download, FileJson, Play, RefreshCw, ScanEye, Upload } from 'lucide-react';
import {
  BROWSER_BRANDS,
  auditCanvas,
  drawCoverImage,
  injectSyntheticDefect,
  repairCanvasCreative,
  type BrowserBrandConfig,
  type SandboxCopy,
} from '../engine/browserPipeline';
import type { AuditPayload } from '../types';

function verdictText(verdict: string) {
  if (verdict === 'PASS') return { label: 'ĐẠT', cls: 'border-emerald-200 bg-emerald-50 text-emerald-800' };
  if (verdict === 'ESCALATE') return { label: 'ĐẨY DUYỆT NGƯỜI', cls: 'border-amber-300 bg-amber-50 text-amber-900' };
  if (verdict === 'WARN') return { label: 'CẢNH BÁO', cls: 'border-yellow-300 bg-yellow-50 text-yellow-900' };
  return { label: 'CHƯA ĐẠT', cls: 'border-rose-200 bg-rose-50 text-rose-800' };
}

export function LiveSandboxTab() {
  const [brandId, setBrandId] = useState<BrowserBrandConfig['id']>('argo_nutri');
  const [copy, setCopy] = useState<SandboxCopy>(BROWSER_BRANDS.argo_nutri.defaultCopy);
  const [sourceCanvas, setSourceCanvas] = useState<HTMLCanvasElement | null>(null);
  const [displayUrl, setDisplayUrl] = useState<string>(BROWSER_BRANDS.argo_nutri.defaultImgUrl);
  const [beforeAudit, setBeforeAudit] = useState<AuditPayload | null>(null);
  const [currentAudit, setCurrentAudit] = useState<AuditPayload | null>(null);
  const [repairedCanvas, setRepairedCanvas] = useState<HTMLCanvasElement | null>(null);
  const [showOverlay, setShowOverlay] = useState(true);
  const [isRunning, setIsRunning] = useState(false);
  const [loopLog, setLoopLog] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const brand = BROWSER_BRANDS[brandId];

  const loadImageUrl = (url: string, targetId = brandId) => {
    const b = BROWSER_BRANDS[targetId];
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = b.width;
      c.height = b.height;
      const ctx = c.getContext('2d')!;
      drawCoverImage(ctx, img, b.width, b.height);
      setSourceCanvas(c);
      setDisplayUrl(c.toDataURL('image/jpeg', 0.9));
      setRepairedCanvas(null);
      setBeforeAudit(null);
      setCurrentAudit(null);
      setLoopLog([`Đã nạp ảnh (${b.width}×${b.height}) cho ${b.displayName}.`]);
    };
    img.src = url;
  };

  useEffect(() => {
    const b = BROWSER_BRANDS[brandId];
    loadImageUrl(b.defaultImgUrl, brandId);
    setCopy(b.defaultCopy);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brandId]);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') loadImageUrl(reader.result, brandId);
    };
    reader.readAsDataURL(file);
  };

  const handleInject = (defect: 'low_contrast' | 'color_cast' | 'blur') => {
    if (!sourceCanvas) return;
    const next = injectSyntheticDefect(sourceCanvas, defect);
    setSourceCanvas(next);
    setDisplayUrl(next.toDataURL('image/jpeg', 0.9));
    setRepairedCanvas(null);
    const audit = auditCanvas(next, brand, { hasAppliedCopy: false });
    setBeforeAudit(audit);
    setCurrentAudit(audit);
    const names = {
      low_contrast: 'nền lóa sáng (giảm tương phản)',
      color_cast: 'ám màu cam lệch nhận diện',
      blur: 'làm mờ ảnh nặng',
    };
    setLoopLog((prev) => [
      ...prev,
      `Đã tiêm lỗi '${names[defect]}' → Điểm ${audit.composite_score}/100 (${verdictText(audit.verdict).label}), Laplacian ${audit.metrics.sharpness_laplacian}.`,
    ]);
  };

  const handleAudit = () => {
    if (!sourceCanvas) return;
    const a = auditCanvas(sourceCanvas, brand, { hasAppliedCopy: false });
    setBeforeAudit(a);
    setCurrentAudit(a);
    setRepairedCanvas(null);
    setDisplayUrl(sourceCanvas.toDataURL('image/jpeg', 0.9));
    setLoopLog([
      `[Vòng 0] Kiểm tra ảnh gốc → ${a.composite_score}/100 (${verdictText(a.verdict).label})`,
      `ΔE = ${a.metrics.avg_delta_e} · WCAG thấp nhất = ${a.metrics.min_wcag_ratio}:1 · Độ nét Laplacian = ${a.metrics.sharpness_laplacian}`,
      `Phát hiện ${a.p0_count} lỗi P0 và ${a.p1_count} lỗi P1.`,
    ]);
  };

  const handleSelfCorrect = async () => {
    if (!sourceCanvas) return;
    setIsRunning(true);
    const a0 = auditCanvas(sourceCanvas, brand, { hasAppliedCopy: false });
    setBeforeAudit(a0);
    setCurrentAudit(a0);
    setLoopLog([
      `[Vòng 0] Điểm đầu vào: ${a0.composite_score}/100 (${verdictText(a0.verdict).label}) · ${a0.defects.length} lỗi.`,
    ]);

    await new Promise((r) => setTimeout(r, 320));
    if (a0.metrics.sharpness_laplacian < 45) {
      setLoopLog((prev) => [
        ...prev,
        `[Router] Ảnh quá mờ (Laplacian ${a0.metrics.sharpness_laplacian} < 45) — hậu kỳ không thể cứu nét.`,
        `[Kết luận] ĐẨY DUYỆT NGƯỜI (cần sinh lại bằng model mạnh hơn hoặc thay ảnh gốc sắc nét).`,
      ]);
      setIsRunning(false);
      return;
    }

    setLoopLog((prev) => [
      ...prev,
      '[Router] Đang chạy: cân màu CIELAB + phủ scrim vòng lặp kín (WCAG ≥ 7.4:1) + khóa chữ tiếng Việt trong vùng an toàn.',
    ]);

    await new Promise((r) => setTimeout(r, 380));
    const { canvas: fixed, audit: a1, scrimAlpha } = repairCanvasCreative(sourceCanvas, brand, copy);
    setRepairedCanvas(fixed);
    setDisplayUrl(fixed.toDataURL('image/png'));
    setCurrentAudit(a1);

    const accepted = a1.composite_score >= a0.composite_score && a1.p0_count <= a0.p0_count;
    const statusLabel = verdictText(a1.verdict).label;
    setLoopLog((prev) => [
      ...prev,
      `[Vòng 1] Kiểm tra lại ảnh đã sửa → ${a1.composite_score}/100 (${statusLabel}) · ΔE ${a1.metrics.avg_delta_e} · WCAG ${a1.metrics.min_wcag_ratio}:1 (alpha scrim ${scrimAlpha}).`,
      accepted
        ? a1.verdict === 'PASS'
          ? `[Version Guard] Chấp nhận (+${(a1.composite_score - a0.composite_score).toFixed(1)} điểm) — ĐẠT chuẩn, có thể tải ảnh.`
          : `[Version Guard] Chấp nhận (+${(a1.composite_score - a0.composite_score).toFixed(1)} điểm) — còn lỗi cần người duyệt xem lại.`
        : '[Version Guard] Chặn tụt điểm và hoàn tác về bản vòng 0.',
    ]);
    setIsRunning(false);
  };

  const downloadPng = () => {
    const c = repairedCanvas || sourceCanvas;
    if (!c) return;
    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = `dreamguard-${brand.id}.png`;
    a.click();
  };

  const downloadJson = () => {
    if (!currentAudit) return;
    const blob = new Blob(
      [JSON.stringify({ brand: brand.displayName, before: beforeAudit, after: currentAudit, log: loopLog }, null, 2)],
      { type: 'application/json' },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dreamguard-${brand.id}-bao-cao.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const aspectCls =
    brand.format === '9:16'
      ? 'max-w-[300px] aspect-[9/16]'
      : brand.format === '16:9'
        ? 'w-full aspect-[16/9]'
        : 'max-w-[420px] aspect-square';

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-zinc-950">Thử kiểm tra &amp; tự sửa trực tiếp trên trình duyệt</h2>
        <p className="text-sm text-zinc-600">
          Chạy hoàn toàn trên HTML5 Canvas tại máy bạn (không cần API key). Thử tiêm lỗi{' '}
          <strong>Làm mờ ảnh nặng</strong> để xem hệ thống chủ động báo <strong>ĐẨY DUYỆT NGƯỜI</strong>{' '}
          thay vì chấm ĐẠT giả.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Điều khiển */}
        <div className="panel space-y-4 p-4 lg:col-span-5">
          <div>
            <p className="text-xs font-semibold text-zinc-700">1. Chọn thương hiệu &amp; khung hình</p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {Object.values(BROWSER_BRANDS).map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBrandId(b.id)}
                  className={`rounded-lg border px-2 py-2 text-center text-xs transition ${
                    brandId === b.id
                      ? 'border-teal-700 bg-teal-50 font-bold text-teal-900'
                      : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                  }`}
                >
                  {b.name}
                  <span className="block font-mono text-[10px] text-zinc-500">{b.format}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-zinc-700">2. Chọn ảnh thử</p>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleUpload}
              className="hidden"
            />
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
              >
                <Upload className="h-3.5 w-3.5" />
                Tải ảnh từ máy
              </button>
              <button
                type="button"
                onClick={() => loadImageUrl(brand.defaultImgUrl, brandId)}
                className="rounded border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-700 hover:bg-zinc-100"
              >
                Ảnh nháp lỗi
              </button>
              <button
                type="button"
                onClick={() => loadImageUrl(brand.cleanImgUrl, brandId)}
                className="rounded border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-700 hover:bg-zinc-100"
              >
                Ảnh gốc sạch
              </button>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-zinc-700">3. Tiêm lỗi để kiểm thử</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleInject('low_contrast')}
                className="rounded border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100"
              >
                + Nền lóa sáng
              </button>
              <button
                type="button"
                onClick={() => handleInject('color_cast')}
                className="rounded border border-orange-200 bg-orange-50 px-2.5 py-1 text-xs font-medium text-orange-900 hover:bg-orange-100"
              >
                + Ám màu cam
              </button>
              <button
                type="button"
                onClick={() => handleInject('blur')}
                className="rounded border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-900 hover:bg-rose-100"
              >
                + Làm mờ nặng
              </button>
            </div>
          </div>

          <div className="space-y-2 border-t border-zinc-200 pt-3">
            <p className="text-xs font-semibold text-zinc-700">4. Nội dung tiếng Việt</p>
            <input
              type="text"
              value={copy.headline}
              onChange={(e) => setCopy({ ...copy, headline: e.target.value })}
              className="w-full rounded border border-zinc-300 px-3 py-1.5 text-xs text-zinc-900 focus:border-teal-700 focus:outline-none"
              placeholder="Tiêu đề chính"
            />
            <input
              type="text"
              value={copy.subhead}
              onChange={(e) => setCopy({ ...copy, subhead: e.target.value })}
              className="w-full rounded border border-zinc-300 px-3 py-1.5 text-xs text-zinc-900 focus:border-teal-700 focus:outline-none"
              placeholder="Dòng mô tả"
            />
            <input
              type="text"
              value={copy.cta}
              onChange={(e) => setCopy({ ...copy, cta: e.target.value })}
              className="w-full rounded border border-zinc-300 px-3 py-1.5 text-xs text-zinc-900 focus:border-teal-700 focus:outline-none"
              placeholder="Nút kêu gọi hành động"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleAudit}
              disabled={isRunning}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 disabled:opacity-50"
            >
              <ScanEye className="h-4 w-4 text-zinc-700" />
              Kiểm tra lỗi
            </button>
            <button
              type="button"
              onClick={handleSelfCorrect}
              disabled={isRunning}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              {isRunning ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              Chạy vòng tự sửa
            </button>
          </div>
        </div>

        {/* Xem trước & nhật ký */}
        <div className="space-y-4 lg:col-span-7">
          <div className="panel flex flex-col items-center p-4">
            <div className="mb-3 flex w-full flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {currentAudit ? (
                  <span
                    className={`rounded border px-2.5 py-0.5 text-xs font-bold ${verdictText(currentAudit.verdict).cls}`}
                  >
                    {verdictText(currentAudit.verdict).label} · {currentAudit.composite_score}/100
                  </span>
                ) : (
                  <span className="text-xs text-zinc-500">Bấm “Kiểm tra lỗi” hoặc “Chạy vòng tự sửa”</span>
                )}
                {beforeAudit && currentAudit && beforeAudit !== currentAudit && (
                  <span className="font-mono text-xs text-teal-800">
                    ({beforeAudit.composite_score} → {currentAudit.composite_score})
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowOverlay((v) => !v)}
                  className={`rounded border px-2.5 py-1 text-xs font-medium ${
                    showOverlay ? 'border-amber-300 bg-amber-50 text-amber-900' : 'border-zinc-200 text-zinc-600'
                  }`}
                >
                  Khung lỗi
                </button>
                <button
                  type="button"
                  onClick={downloadPng}
                  className="inline-flex items-center gap-1 rounded border border-zinc-300 bg-white px-2.5 py-1 text-xs text-zinc-800 hover:bg-zinc-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  PNG
                </button>
                <button
                  type="button"
                  onClick={downloadJson}
                  disabled={!currentAudit}
                  className="inline-flex items-center gap-1 rounded border border-zinc-300 bg-white px-2.5 py-1 text-xs text-zinc-800 hover:bg-zinc-50 disabled:opacity-40"
                >
                  <FileJson className="h-3.5 w-3.5" />
                  JSON
                </button>
              </div>
            </div>

            <div className={`relative overflow-hidden rounded-lg border border-zinc-300 bg-zinc-100 ${aspectCls}`}>
              <img src={displayUrl} alt="Xem trước sandbox" className="h-full w-full object-cover" />
              {showOverlay &&
                currentAudit?.defects.map((d) => (
                  <div
                    key={d.id}
                    className={`pointer-events-none absolute border-2 ${
                      d.severity === 'P0' ? 'border-rose-600 bg-rose-500/10' : 'border-amber-500 bg-amber-500/10'
                    }`}
                    style={{
                      left: `${d.box[0] * 100}%`,
                      top: `${d.box[1] * 100}%`,
                      width: `${d.box[2] * 100}%`,
                      height: `${d.box[3] * 100}%`,
                    }}
                  >
                    <span
                      className={`inline-block rounded-br px-1 py-0.5 font-mono text-[9px] font-bold text-white ${
                        d.severity === 'P0' ? 'bg-rose-700' : 'bg-amber-600'
                      }`}
                    >
                      {d.severity} {d.code}
                    </span>
                  </div>
                ))}
            </div>
          </div>

          <div className="panel-soft p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <strong className="text-zinc-900">Nhật ký vòng lặp</strong>
              {currentAudit && (
                <span className="font-mono text-zinc-600">
                  ΔE {currentAudit.metrics.avg_delta_e} · WCAG {currentAudit.metrics.min_wcag_ratio}:1 · Lap{' '}
                  {currentAudit.metrics.sharpness_laplacian}
                </span>
              )}
            </div>
            <div className="space-y-1 rounded border border-zinc-200 bg-white p-3 font-mono text-[11px] leading-relaxed text-zinc-700">
              {loopLog.map((line, i) => (
                <p
                  key={i}
                  className={
                    line.includes('ĐẠT chuẩn')
                      ? 'font-semibold text-emerald-800'
                      : line.includes('ĐẨY DUYỆT NGƯỜI')
                        ? 'font-semibold text-amber-800'
                        : line.includes('[Router]')
                          ? 'text-teal-800'
                          : ''
                  }
                >
                  {line}
                </p>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
