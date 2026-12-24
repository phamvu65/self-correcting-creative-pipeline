import { useRef, useState } from 'react';
import { MoveHorizontal } from 'lucide-react';
import type { AnLabBundle } from '../types';

interface DemoCasesTabProps {
  data: AnLabBundle;
}

type CaseKey = 'c00' | 'c01' | 'c02' | 'c03' | 'c04';

export function DemoCasesTab({ data }: DemoCasesTabProps) {
  const [selected, setSelected] = useState<CaseKey>('c01');
  const [mode, setMode] = useState<'split' | 'annotated'>('split');
  const [rbStep, setRbStep] = useState<'v0' | 'v1' | 'v2' | 'v3'>('v3');
  const [splitPct, setSplitPct] = useState(50);
  const sliderRef = useRef<HTMLDivElement | null>(null);
  const dragging = useRef(false);

  const img = data.images;

  const updateSplit = (clientX: number) => {
    const el = sliderRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setSplitPct(Math.max(4, Math.min(96, ((clientX - rect.left) / Math.max(1, rect.width)) * 100)));
  };

  const cases: {
    key: CaseKey;
    title: string;
    badge: string;
    badgeCls: string;
    desc: string;
  }[] = [
    {
      key: 'c00',
      title: '00 · Thành phẩm Vita Dream',
      badge: 'ĐÃ LƯU GALLERY',
      badgeCls: 'border-emerald-200 bg-emerald-50 text-emerald-800',
      desc: 'Ảnh nền bàn gỗ do Vita Dream (GPT Image 2.5 Sunburst) sinh riêng sạch chữ, sau đó ghép hũ thật đã khử viền trắng và đặt 4 lớp chữ Be Vietnam Pro chuẩn — không chữ đè chữ, không phủ scrim che nắp hũ.',
    },
    {
      key: 'c01',
      title: '01 · Sửa lỗi kép C2 + C4',
      badge: 'TỰ SỬA ĐẠT',
      badgeCls: 'border-emerald-200 bg-emerald-50 text-emerald-800',
      desc: 'Đầu vào dính đồng thời 2 lỗi: lệch vùng an toàn 9:16 (C2) và thiếu tương phản WCAG (C4). Bộ phát hiện bắt đủ cả 2 mã lỗi và bộ sửa tự xử lý sạch trong 1 vòng.',
    },
    {
      key: 'c02',
      title: '02 · Chuỗi hoàn tác thật',
      badge: 'ROLLBACK THẬT',
      badgeCls: 'border-teal-200 bg-teal-50 text-teal-800',
      desc: 'Ca eval_10 minh chứng bộ điều phối không chấp nhận mù quáng: v0 lỗi → v1 tốt hơn → v2 thử nghiệm bị tệ hơn nên bị CHẶN & hoàn tác về v1 → v3 đạt chuẩn kỹ thuật.',
    },
    {
      key: 'c03',
      title: '03 · Dừng chính sách A3',
      badge: 'STOP_POLICY',
      badgeCls: 'border-amber-300 bg-amber-50 text-amber-900',
      desc: 'Đầu vào chứa câu chữ quảng cáo công dụng y tế cấm. Preflight gate chặn ngay từ đầu, dừng an toàn bằng STOP_POLICY và KHÔNG xuất ảnh (selected = None).',
    },
    {
      key: 'c04',
      title: '04 · Giới hạn thực tế',
      badge: 'STOP_NO_STRATEGY',
      badgeCls: 'border-rose-200 bg-rose-50 text-rose-800',
      desc: 'Ca eval_24/25 giữ nguyên trung thực trong bảng điểm 13/15: CTA bị đẩy sát mép trên trong khi chồng chữ dưới hết chỗ đơn lẻ. Hệ thống dừng sạch, gắn cờ người duyệt thay vì sửa bừa.',
    },
  ];

  const active = cases.find((c) => c.key === selected)!;

  const rbLabels: Record<'v0' | 'v1' | 'v2' | 'v3', string> = {
    v0: 'v0 · Bản đầu vào có lỗi',
    v1: 'v1 · Sửa bước 1 (được chọn làm mốc tốt nhất)',
    v2: 'v2 · Thử nghiệm xấu hơn (bị chặn, hoàn tác về v1)',
    v3: 'v3 · Phiên bản đạt chuẩn kỹ thuật',
  };

  return (
    <div className="space-y-6">
      {/* Bộ chọn 5 tình huống */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
        {cases.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => {
              setSelected(c.key);
              setMode(c.key === 'c03' || c.key === 'c04' ? 'annotated' : 'split');
            }}
            className={`rounded-lg border p-3 text-left transition ${
              selected === c.key
                ? 'border-teal-700 bg-teal-50/50 ring-1 ring-teal-700/20'
                : 'border-zinc-200 bg-white hover:bg-zinc-50'
            }`}
          >
            <span className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-bold ${c.badgeCls}`}>
              {c.badge}
            </span>
            <p className="mt-1.5 text-xs font-bold text-zinc-900">{c.title}</p>
          </button>
        ))}
      </div>

      {/* Mô tả ngắn */}
      <div className="rounded-lg border-l-4 border-teal-700 bg-zinc-50 px-4 py-3 text-sm text-zinc-800">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded border px-2 py-0.5 text-xs font-bold ${active.badgeCls}`}>
            {active.badge}
          </span>
          <strong>{active.title}</strong>
        </div>
        <p className="mt-1 text-sm leading-relaxed text-zinc-700">{active.desc}</p>
      </div>

      {/* Khu vực xem ảnh */}
      <div className="panel flex flex-col items-center p-5">
        {selected === 'c00' && img.out_bg && img.out_final && (
          <SplitViewer
            sliderRef={sliderRef}
            dragging={dragging}
            splitPct={splitPct}
            updateSplit={updateSplit}
            beforeUrl={img.out_bg}
            afterUrl={img.out_final}
            beforeLabel="Nền AI (GPT Image 2.5)"
            afterLabel="Thành phẩm 1080×1920"
          />
        )}

        {selected === 'c01' && (
          <div className="flex w-full flex-col items-center gap-4">
            <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-50 p-0.5">
              <button
                type="button"
                onClick={() => setMode('split')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                  mode === 'split' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600'
                }`}
              >
                Kéo Trước / Sau
              </button>
              <button
                type="button"
                onClick={() => setMode('annotated')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                  mode === 'annotated' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600'
                }`}
              >
                Ảnh chú thích lỗi
              </button>
            </div>

            {mode === 'split' && img.d1_before && img.d1_after ? (
              <SplitViewer
                sliderRef={sliderRef}
                dragging={dragging}
                splitPct={splitPct}
                updateSplit={updateSplit}
                beforeUrl={img.d1_before}
                afterUrl={img.d1_after}
                beforeLabel="Trước (lỗi C2+C4)"
                afterLabel="Sau (đã sửa)"
              />
            ) : img.d1_annotated ? (
              <img
                src={img.d1_annotated}
                alt="Chú thích sửa lỗi kép C2+C4"
                className="max-h-[680px] rounded-lg border border-zinc-300"
              />
            ) : null}
          </div>
        )}

        {selected === 'c02' && (
          <div className="flex w-full flex-col items-center gap-4">
            <div className="flex flex-wrap justify-center gap-2">
              {(['v0', 'v1', 'v2', 'v3'] as const).map((step) => (
                <button
                  key={step}
                  type="button"
                  onClick={() => setRbStep(step)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                    rbStep === step
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                  }`}
                >
                  {step.toUpperCase()}
                  {step === 'v2' ? ' (bị chặn)' : step === 'v3' ? ' (đạt)' : ''}
                </button>
              ))}
            </div>
            <p className="text-xs font-medium text-zinc-600">{rbLabels[rbStep]}</p>
            <img
              src={
                rbStep === 'v0'
                  ? img.d2_v0 || ''
                  : rbStep === 'v1'
                    ? img.d2_v1 || ''
                    : rbStep === 'v2'
                      ? img.d2_v2 || ''
                      : img.d2_v3 || ''
              }
              alt={rbLabels[rbStep]}
              className="aspect-[9/16] max-h-[620px] rounded-lg border border-zinc-300 object-cover"
            />
          </div>
        )}

        {selected === 'c03' && (
          <div className="grid w-full grid-cols-1 gap-4 md:grid-cols-2">
            {img.d3_before && (
              <div className="flex flex-col items-center gap-2">
                <span className="text-xs font-semibold text-zinc-600">Đầu vào vi phạm A3</span>
                <img
                  src={img.d3_before}
                  alt="Trước khi chặn chính sách A3"
                  className="max-h-[560px] rounded-lg border border-zinc-300"
                />
              </div>
            )}
            {img.d3_annotated && (
              <div className="flex flex-col items-center gap-2">
                <span className="text-xs font-semibold text-zinc-600">Phân tích chặn STOP_POLICY</span>
                <img
                  src={img.d3_annotated}
                  alt="Chú thích dừng chính sách A3"
                  className="max-h-[560px] rounded-lg border border-zinc-300"
                />
              </div>
            )}
          </div>
        )}

        {selected === 'c04' && (
          <div className="grid w-full grid-cols-1 gap-4 md:grid-cols-2">
            {img.d4_before && (
              <div className="flex flex-col items-center gap-2">
                <span className="text-xs font-semibold text-zinc-600">Đầu vào eval_24/25</span>
                <img
                  src={img.d4_before}
                  alt="Đầu vào giới hạn STOP_NO_STRATEGY"
                  className="max-h-[560px] rounded-lg border border-zinc-300"
                />
              </div>
            )}
            {img.d4_annotated && (
              <div className="flex flex-col items-center gap-2">
                <span className="text-xs font-semibold text-zinc-600">Giải thích lý do dừng an toàn</span>
                <img
                  src={img.d4_annotated}
                  alt="Chú thích giới hạn STOP_NO_STRATEGY"
                  className="max-h-[560px] rounded-lg border border-zinc-300"
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function SplitViewer({
  sliderRef,
  dragging,
  splitPct,
  updateSplit,
  beforeUrl,
  afterUrl,
  beforeLabel,
  afterLabel,
}: {
  sliderRef: React.MutableRefObject<HTMLDivElement | null>;
  dragging: React.MutableRefObject<boolean>;
  splitPct: number;
  updateSplit: (clientX: number) => void;
  beforeUrl: string;
  afterUrl: string;
  beforeLabel: string;
  afterLabel: string;
}) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div
        ref={sliderRef}
        className="relative aspect-[9/16] w-[320px] max-w-full select-none overflow-hidden rounded-lg border border-zinc-300 bg-zinc-100 sm:w-[360px]"
        style={{ touchAction: 'none' }}
        onPointerDown={(e) => {
          dragging.current = true;
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          updateSplit(e.clientX);
        }}
        onPointerMove={(e) => {
          if (!dragging.current) return;
          updateSplit(e.clientX);
        }}
        onPointerUp={() => {
          dragging.current = false;
        }}
      >
        <img src={afterUrl} alt={afterLabel} draggable={false} className="h-full w-full object-cover" />
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
        >
          <img src={beforeUrl} alt={beforeLabel} draggable={false} className="h-full w-full object-cover" />
        </div>
        <div
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-teal-600"
          style={{ left: `${splitPct}%` }}
        >
          <div className="absolute left-1/2 top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-teal-700 bg-white text-teal-700 shadow">
            <MoveHorizontal className="h-4 w-4" />
          </div>
        </div>
        <span className="pointer-events-none absolute left-2 top-2 rounded bg-black/75 px-2 py-0.5 text-[10px] font-semibold text-white">
          {beforeLabel}
        </span>
        <span className="pointer-events-none absolute right-2 top-2 rounded bg-teal-800/90 px-2 py-0.5 text-[10px] font-semibold text-white">
          {afterLabel}
        </span>
      </div>
      <p className="text-xs text-zinc-500">Kéo thanh dọc trái/phải để đối chiếu ảnh thật từ Vita Dream AN-Lab.</p>
    </div>
  );
}
