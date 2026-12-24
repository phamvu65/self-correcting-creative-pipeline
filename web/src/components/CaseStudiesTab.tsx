import { useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Eye, MoveHorizontal, SlidersHorizontal } from 'lucide-react';
import type { CampaignCase, DefectItem } from '../types';

interface CaseStudiesTabProps {
  campaigns: CampaignCase[];
}

function statusBadge(verdict: string) {
  if (verdict === 'PASS') {
    return {
      label: 'ĐẠT',
      cls: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    };
  }
  if (verdict === 'ESCALATE') {
    return {
      label: 'ĐẨY DUYỆT NGƯỜI',
      cls: 'border-amber-300 bg-amber-50 text-amber-900',
    };
  }
  if (verdict === 'WARN') {
    return {
      label: 'CẢNH BÁO',
      cls: 'border-yellow-300 bg-yellow-50 text-yellow-900',
    };
  }
  return {
    label: 'CHƯA ĐẠT',
    cls: 'border-rose-200 bg-rose-50 text-rose-800',
  };
}

export function CaseStudiesTab({ campaigns }: CaseStudiesTabProps) {
  const [selectedId, setSelectedId] = useState(campaigns[0]?.id ?? 'gung_doitim');
  const [activeIterIdx, setActiveIterIdx] = useState(0);
  const [viewMode, setViewMode] = useState<'split' | 'inspect'>('inspect');
  const [splitPct, setSplitPct] = useState(50);
  const [showDefects, setShowDefects] = useState(true);
  const [showSafeZone, setShowSafeZone] = useState(false);
  const [hoveredDefectId, setHoveredDefectId] = useState<string | null>(null);
  const [showJson, setShowJson] = useState(false);

  const sliderRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const campaign = campaigns.find((c) => c.id === selectedId) || campaigns[0];
  const lastIdx = campaign.iterations.length - 1;
  const safeIterIdx = Math.min(activeIterIdx, lastIdx);
  const activeIter = campaign.iterations[safeIterIdx];
  const beforeIter = campaign.iterations[0];
  const afterIter = campaign.iterations[lastIdx];
  const canSplit = campaign.iterations.length >= 2;

  const updateSplit = (clientX: number) => {
    const el = sliderRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / Math.max(1, rect.width)) * 100;
    setSplitPct(Math.max(4, Math.min(96, pct)));
  };

  const handleSelectCampaign = (id: string) => {
    const next = campaigns.find((c) => c.id === id);
    setSelectedId(id);
    setActiveIterIdx(0);
    setHoveredDefectId(null);
    setShowJson(false);
    setViewMode(next && next.iterations.length >= 2 ? 'split' : 'inspect');
  };

  const aspectCls =
    campaign.format === '9:16'
      ? 'max-w-[330px] aspect-[9/16]'
      : campaign.format === '16:9'
        ? 'w-full aspect-[16/9]'
        : 'max-w-[460px] aspect-square';

  const finalBadge = statusBadge(campaign.final_status);
  const activeBadge = statusBadge(activeIter.audit.verdict);

  return (
    <div className="space-y-6">
      {/* Chọn 1 trong 4 tình huống */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {campaigns.map((c) => {
          const active = c.id === campaign.id;
          const badge = statusBadge(c.final_status);
          const first = c.iterations[0].audit.composite_score;
          const last = c.iterations[c.iterations.length - 1].audit.composite_score;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => handleSelectCampaign(c.id)}
              className={`rounded-lg border p-3 text-left transition ${
                active
                  ? 'border-teal-700 bg-teal-50/50 ring-1 ring-teal-700/20'
                  : 'border-zinc-200 bg-white hover:bg-zinc-50'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-bold leading-snug text-zinc-900">{c.display_name}</p>
                <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-bold ${badge.cls}`}>
                  {badge.label}
                </span>
              </div>
              <p className="mt-1.5 font-mono text-xs text-zinc-600">
                {c.format} · {first.toFixed(1)} → {last.toFixed(1)} điểm
              </p>
            </button>
          );
        })}
      </div>

      {/* Ghi chú ngắn cho ca đang xem */}
      <div
        className={`rounded-lg border-l-4 px-4 py-3 text-sm ${
          campaign.final_status === 'ESCALATE'
            ? 'border-amber-600 bg-amber-50 text-amber-950'
            : 'border-teal-700 bg-zinc-50 text-zinc-800'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded border px-2 py-0.5 text-xs font-bold ${finalBadge.cls}`}>
            {finalBadge.label}
          </span>
          <strong>{campaign.display_name}</strong>
          <span className="text-xs text-zinc-500">
            ({campaign.width}×{campaign.height} · Chi phí sinh ảnh thêm: {campaign.total_extra_credits} credit)
          </span>
        </div>
        <p className="mt-1.5 text-sm leading-relaxed">{campaign.case_note}</p>
      </div>

      {/* Nút chọn vòng lặp + chế độ xem */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {campaign.iterations.map((it, idx) => {
            const b = statusBadge(it.audit.verdict);
            const selected = viewMode === 'inspect' && safeIterIdx === idx;
            return (
              <button
                key={it.iteration}
                type="button"
                onClick={() => {
                  setActiveIterIdx(idx);
                  setViewMode('inspect');
                }}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  selected
                    ? 'border-teal-700 bg-teal-700 text-white'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                }`}
              >
                Vòng {it.iteration} · {it.audit.composite_score.toFixed(1)} điểm ({b.label})
              </button>
            );
          })}
        </div>

        <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-50 p-0.5">
          {canSplit && (
            <button
              type="button"
              onClick={() => setViewMode('split')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                viewMode === 'split' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Kéo Trước / Sau
            </button>
          )}
          <button
            type="button"
            onClick={() => setViewMode('inspect')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
              viewMode === 'inspect' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            Soi khung lỗi
          </button>
        </div>
      </div>

      {/* Khu vực xem ảnh & bảng thông số */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Cột ảnh */}
        <div className="panel flex flex-col items-center p-4 lg:col-span-6">
          {viewMode === 'inspect' && (
            <div className="mb-3 flex w-full flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setShowDefects((v) => !v)}
                  className={`rounded border px-2.5 py-1 font-medium ${
                    showDefects
                      ? 'border-rose-300 bg-rose-50 text-rose-800'
                      : 'border-zinc-200 bg-white text-zinc-600'
                  }`}
                >
                  Khung lỗi ({activeIter.audit.defects.length})
                </button>
                <button
                  type="button"
                  onClick={() => setShowSafeZone((v) => !v)}
                  className={`rounded border px-2.5 py-1 font-medium ${
                    showSafeZone
                      ? 'border-amber-300 bg-amber-50 text-amber-900'
                      : 'border-zinc-200 bg-white text-zinc-600'
                  }`}
                >
                  Vùng cấm nền tảng
                </button>
              </div>
              <span className="text-zinc-500">{campaign.safe_zone.platform_label}</span>
            </div>
          )}

          {viewMode === 'split' && canSplit ? (
            <div
              ref={sliderRef}
              className={`relative mx-auto select-none overflow-hidden rounded-lg border border-zinc-300 bg-zinc-100 ${aspectCls}`}
              style={{ touchAction: 'none' }}
              onPointerDown={(e) => {
                draggingRef.current = true;
                (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                updateSplit(e.clientX);
              }}
              onPointerMove={(e) => {
                if (!draggingRef.current) return;
                updateSplit(e.clientX);
              }}
              onPointerUp={() => {
                draggingRef.current = false;
              }}
            >
              <img
                src={afterIter.image_url}
                alt={afterIter.label}
                draggable={false}
                className="h-full w-full object-cover"
              />
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
              >
                <img
                  src={beforeIter.image_url}
                  alt={beforeIter.label}
                  draggable={false}
                  className="h-full w-full object-cover"
                />
              </div>
              <div
                className="pointer-events-none absolute inset-y-0 w-0.5 bg-teal-600"
                style={{ left: `${splitPct}%` }}
              >
                <div className="absolute left-1/2 top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-teal-700 bg-white text-teal-700 shadow">
                  <MoveHorizontal className="h-4 w-4" />
                </div>
              </div>
              <span className="pointer-events-none absolute left-2 top-2 rounded bg-black/75 px-2 py-0.5 text-[11px] font-semibold text-white">
                Trước · {beforeIter.audit.composite_score.toFixed(1)}
              </span>
              <span className="pointer-events-none absolute right-2 top-2 rounded bg-teal-800/90 px-2 py-0.5 text-[11px] font-semibold text-white">
                Sau · {afterIter.audit.composite_score.toFixed(1)}
              </span>
            </div>
          ) : (
            <div className={`relative mx-auto overflow-hidden rounded-lg border border-zinc-300 bg-zinc-100 ${aspectCls}`}>
              <img
                src={activeIter.image_url}
                alt={activeIter.label}
                className="h-full w-full object-cover"
              />
              {showSafeZone &&
                campaign.safe_zone.danger_rects.map((dr, idx) => (
                  <div
                    key={idx}
                    className="pointer-events-none absolute border border-dashed border-amber-500 bg-amber-400/20"
                    style={{
                      left: `${dr.box[0] * 100}%`,
                      top: `${dr.box[1] * 100}%`,
                      width: `${dr.box[2] * 100}%`,
                      height: `${dr.box[3] * 100}%`,
                    }}
                  />
                ))}
              {showDefects &&
                activeIter.audit.defects.map((d: DefectItem) => {
                  const isP0 = d.severity === 'P0';
                  const hovered = hoveredDefectId === d.id;
                  return (
                    <div
                      key={d.id}
                      onMouseEnter={() => setHoveredDefectId(d.id)}
                      onMouseLeave={() => setHoveredDefectId(null)}
                      className={`absolute border-2 ${
                        isP0
                          ? hovered
                            ? 'border-rose-700 bg-rose-500/25'
                            : 'border-rose-600 bg-rose-500/10'
                          : hovered
                            ? 'border-amber-600 bg-amber-500/25'
                            : 'border-amber-500 bg-amber-500/10'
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
                          isP0 ? 'bg-rose-700' : 'bg-amber-600'
                        }`}
                      >
                        {d.severity} · {d.code}
                      </span>
                    </div>
                  );
                })}
            </div>
          )}

          {/* Ảnh gốc tham chiếu để người chấm tự đối chiếu bằng mắt */}
          <div className="mt-4 flex w-full items-center gap-3 border-t border-zinc-200 pt-3">
            <img
              src={campaign.reference_image_url}
              alt={`Ảnh gốc ${campaign.name}`}
              className="h-14 w-14 shrink-0 rounded border border-zinc-200 object-cover"
            />
            <div className="text-xs text-zinc-600">
              <p className="font-semibold text-zinc-900">Ảnh gốc tham chiếu sản phẩm</p>
              <p>
                Dùng để đo độ khớp sản phẩm (ORB + HSV + NCC) và đối chiếu trực quan xem ảnh đầu ra
                có bị biến dạng hoặc đổi nhầm sản phẩm hay không.
              </p>
            </div>
          </div>
        </div>

        {/* Cột chỉ số & lỗi */}
        <div className="space-y-4 lg:col-span-6">
          <div className="panel p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-zinc-950">{activeIter.label}</h3>
                <p className="text-xs text-zinc-500">{activeIter.action_taken}</p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-zinc-950">
                  {activeIter.audit.composite_score.toFixed(1)}
                  <span className="text-xs font-normal text-zinc-500">/100</span>
                </p>
                <span className={`inline-block rounded border px-2 py-0.5 text-[10px] font-bold ${activeBadge.cls}`}>
                  {activeBadge.label}
                </span>
              </div>
            </div>

            {/* 6 thanh điểm thành phần */}
            <div className="mt-4 space-y-2.5">
              {[
                { label: 'Màu thương hiệu (CIELAB ΔE)', val: activeIter.audit.scores.brand_color, raw: `ΔE ${activeIter.audit.metrics.avg_delta_e}` },
                { label: 'Tương phản chữ/nền (WCAG)', val: activeIter.audit.scores.contrast, raw: `${activeIter.audit.metrics.min_wcag_ratio}:1` },
                { label: 'Vùng an toàn nền tảng', val: activeIter.audit.scores.safe_zone, raw: `${(activeIter.audit.metrics.danger_edge_ratio * 100).toFixed(1)}% nét` },
                { label: 'Đọc chữ thật (WinRT OCR)', val: activeIter.audit.scores.ocr_typography, raw: `copy ${Math.round(activeIter.audit.metrics.ocr_copy_recall * 100)}%` },
                { label: 'Đúng sản phẩm gốc', val: activeIter.audit.scores.product_identity, raw: `${Math.round(activeIter.audit.metrics.product_similarity * 100)}% khớp` },
                { label: 'Độ sắc nét (Laplacian)', val: activeIter.audit.scores.visual_quality, raw: `Lap ${activeIter.audit.metrics.sharpness_laplacian}` },
              ].map((m) => (
                <div key={m.label}>
                  <div className="flex justify-between text-xs">
                    <span className="text-zinc-700">{m.label}</span>
                    <span className="font-mono text-zinc-500">
                      {m.raw} · <strong className="text-zinc-900">{m.val.toFixed(1)}</strong>
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200">
                    <div
                      className={`h-full rounded-full ${
                        m.val >= 82 ? 'bg-emerald-600' : m.val >= 65 ? 'bg-amber-500' : 'bg-rose-600'
                      }`}
                      style={{ width: `${Math.min(100, m.val)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Kết quả OCR thực tế & khớp sản phẩm */}
          {activeIter.audit.ocr_report && (
            <div className="panel-soft p-4 text-xs">
              <p className="font-bold text-zinc-900">Kết quả đọc chữ thật (Windows WinRT OCR)</p>
              <p className="mt-1.5 rounded border border-zinc-200 bg-white px-2.5 py-2 font-mono text-[11px] text-zinc-700">
                {activeIter.audit.ocr_report.snippet || '(Không đọc được chữ rõ ràng trên ảnh)'}
              </p>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-zinc-600">
                <span>
                  Khớp nhãn SP:{' '}
                  <strong className="text-zinc-900">
                    {activeIter.audit.ocr_report.matched_product_tokens.join(', ') || 'không có'}
                  </strong>
                </span>
                <span>
                  Khớp nội dung:{' '}
                  <strong className="text-zinc-900">
                    {activeIter.audit.ocr_report.matched_copy_tokens.join(', ') || 'không có'}
                  </strong>
                </span>
                {activeIter.audit.ocr_report.corrupt_hits.length > 0 && (
                  <span className="text-rose-700">
                    Mẫu lỗi: <strong>{activeIter.audit.ocr_report.corrupt_hits.join(', ')}</strong>
                  </span>
                )}
              </div>
              {activeIter.audit.product_match && (
                <p className="mt-1.5 text-zinc-600">
                  So khớp sản phẩm gốc:{' '}
                  <strong className="text-zinc-900">
                    {Math.round(activeIter.audit.product_match.similarity * 100)}%
                  </strong>{' '}
                  (ORB: {activeIter.audit.product_match.orb_good_matches ?? 0} điểm khớp · HSV:{' '}
                  {activeIter.audit.product_match.hsv_corr?.toFixed(2) ?? '0'} · NCC:{' '}
                  {activeIter.audit.product_match.ncc_corr?.toFixed(2) ?? '0'})
                </p>
              )}
            </div>
          )}

          {/* Danh sách lỗi & quyết định định tuyến */}
          <div className="panel p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-zinc-950">Lỗi phát hiện &amp; hướng xử lý</h3>
              <span className="text-[11px] font-medium text-zinc-500">
                Guard: {activeIter.guard.label_vi || activeIter.guard.event}
              </span>
            </div>

            {activeIter.audit.defects.length === 0 ? (
              <p className="rounded border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-medium text-emerald-900">
                Không còn lỗi cản trở. Quyết định tiếp theo: <strong>Lưu vào thư viện</strong>.
              </p>
            ) : (
              <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                {activeIter.audit.defects.map((d) => (
                  <div
                    key={d.id}
                    onMouseEnter={() => setHoveredDefectId(d.id)}
                    onMouseLeave={() => setHoveredDefectId(null)}
                    className={`rounded border p-2.5 text-xs ${
                      d.severity === 'P0'
                        ? 'border-rose-200 bg-rose-50/50'
                        : 'border-amber-200 bg-amber-50/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-zinc-900">
                        {d.severity} · {d.code}
                      </span>
                      <span className="text-[10px] text-zinc-500">{d.source}</span>
                    </div>
                    <p className="mt-1 text-zinc-700">{d.message}</p>
                    <p className="mt-1 font-mono text-[10px] text-teal-800">
                      {d.metric_value} → mục tiêu {d.target_value} · Hành động: {d.recommended_action}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowJson((v) => !v)}
              className="mt-3 flex w-full items-center justify-between rounded border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
            >
              <span>Xem dữ liệu JSON gốc</span>
              {showJson ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
            {showJson && (
              <pre className="mt-2 max-h-56 overflow-auto rounded border border-zinc-200 bg-zinc-50 p-3 font-mono text-[11px] text-zinc-700">
                {JSON.stringify(activeIter.audit, null, 2)}
              </pre>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
