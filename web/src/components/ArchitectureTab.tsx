import { useState } from 'react';
import { ArrowRight, Check, Copy, ExternalLink } from 'lucide-react';
import type { TabKey } from './Header';

interface ArchitectureTabProps {
  onNavigate: (tab: TabKey) => void;
}

const ONE_LINE_COMMENT =
  'A — Thiết kế pipeline tự phát hiện & sửa lỗi 6 vùng cho Vita Dream (Scene Graph tách lớp, kiểm định 3 tầng, định tuyến 3 bậc chi phí, Pareto Rollback & 5 trạng thái dừng an toàn), kèm kiểm chứng Sandbox AN-Lab (13/15 FIX-ON, 0/15 FIX-OFF, 0/10 báo nhầm).';

const ROUTING_ROWS = [
  {
    code: 'Vi phạm chính sách / từ cấm (A3)',
    tier: 'Tiền kiểm (0 cr)',
    step: '—',
    action: 'Không tự sửa để tránh lách luật',
    stop: 'STOP_POLICY → Request review',
  },
  {
    code: 'Tràn vùng an toàn nền tảng (C2)',
    tier: 'Tầng 1 · CV',
    step: 'Bậc 1 (0 cr)',
    action: 'Dịch tọa độ; chật thì xếp lại nhiều tầng chữ (re-stack)',
    stop: 'Hết chỗ không che SP → STOP_NO_STRATEGY',
  },
  {
    code: 'Thiếu tương phản chữ/nền (C4)',
    tier: 'Tầng 1 · CV',
    step: 'Bậc 1 (0 cr)',
    action: 'Đổi màu chữ/nền pill (không phủ tối đè lên sản phẩm)',
    stop: 'Hết cặp màu chuẩn → HITL',
  },
  {
    code: 'Chữ nhỏ / ngắt dòng xấu (C3)',
    tier: 'Tầng 1 · CV',
    step: 'Bậc 1 (0 cr)',
    action: 'Chỉnh cỡ chữ & ngắt dòng theo ngưỡng tối thiểu',
    stop: 'Copy quá dài → yêu cầu rút gọn',
  },
  {
    code: 'Lệch màu thương hiệu (B3)',
    tier: 'Tầng 1 · CV',
    step: 'Bậc 2 (thấp)',
    action: 'Cân bằng màu CIELAB nhẹ về gần bảng màu gốc',
    stop: 'Lệch do ánh sáng nền → lên Bậc 3',
  },
  {
    code: 'Sai chính tả / chữ đè chữ (OCR)',
    tier: 'Tầng 2 · OCR',
    step: 'Bậc 1 (0 cr)',
    action: 'Render lại từ Scene Graph sạch (cấm vẽ đè lên raster)',
    stop: 'Lỗi in trên nhãn gốc → HITL',
  },
  {
    code: 'Sai / biến dạng sản phẩm gốc (B2)',
    tier: 'Tầng 2 · Match',
    step: 'Bậc 1 / 3',
    action: 'Thay lại lớp L2 bằng @Product gốc đã khóa',
    stop: 'Thiếu ảnh gốc khóa → STOP_NO_STRATEGY',
  },
  {
    code: 'Viền cắt thô / thiếu bóng đổ (B5)',
    tier: 'Tầng 3 · Vision',
    step: 'Bậc 2 (thấp)',
    action: 'Mềm biên cắt, khử viền sáng, vẽ lại bóng tiếp xúc / Brush Editor',
    stop: 'Vẫn lộ giả sau 1 lượt → HITL',
  },
  {
    code: 'Vật thể AI lạ / sai brief (E2/E5)',
    tier: 'Tầng 3 · Vision',
    step: 'Bậc 3 (cao)',
    action: 'Siết prompt vùng trống & gọi lại Image Step (model mạnh hơn)',
    stop: 'Chạm trần credit → STOP_CAP',
  },
];

const VITA_MAPPING = [
  {
    block: 'Tài sản khóa (@Product, @Logo, @Tokens)',
    vita: 'Brand Guidelines + Brand Assets (@ mentions)',
    note: 'Ngăn AI tự vẽ lại logo hoặc biến dạng bao bì sản phẩm thật.',
  },
  {
    block: 'Sinh ảnh nền sạch (Clean-Canvas AI)',
    vita: 'Workflow Image Step (Seedream / GPT Image / Nano Banana)',
    note: 'Chỉ sinh lớp nền L1 không chữ, chừa sẵn khoảng trống đặt nội dung.',
  },
  {
    block: 'Policy Gate + CV + OCR + Compositor',
    vita: 'Agent Step (Python Sandbox)',
    note: 'Thực thi tiền kiểm NFKC, đo 17 chỉ số CV, RapidOCR và ghép 4 lớp Scene Graph.',
  },
  {
    block: 'Đánh giá thẩm mỹ & ngữ nghĩa (Tầng 3)',
    vita: 'Vita Dream Multimodal Vision Judge',
    note: 'Chấm 7 tiêu chí thị giác: A4, B5, E2 (Must) và D4, D5, E4, E5 (Should).',
  },
  {
    block: 'Vòng lặp, Router & Rollback Pareto',
    vita: 'Workflow Repeat + Decide + Artifact History (24 bản)',
    note: 'Tự hoàn tác về v_best khi tệ hơn; chặn lặp vô hạn và khóa trần credit.',
  },
  {
    block: 'Cửa xuất bản & Hàng đợi duyệt người',
    vita: 'Save to gallery · Request review · Memory / Playbooks',
    note: 'Chỉ lưu thư viện khi APPROVE; đẩy người duyệt kèm log lỗi và cập nhật Playbook.',
  },
];

export function ArchitectureTab({ onNavigate }: ArchitectureTabProps) {
  const [copied, setCopied] = useState(false);

  const copyComment = async () => {
    try {
      await navigator.clipboard.writeText(ONE_LINE_COMMENT);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-10">
      {/* Mở đầu trả lời trực diện đề bài */}
      <section className="space-y-4">
        <p className="max-w-3xl text-base leading-relaxed text-zinc-700">
          Để xây dựng một pipeline có thể <strong>tự phát hiện và tự sửa lỗi ấn phẩm AI</strong> mà
          vẫn an toàn, tiết kiệm credit và tích hợp thẳng vào <strong>Vita Dream</strong>, hệ thống
          được thiết kế theo mô hình <strong>tách lớp Scene Graph</strong>,{' '}
          <strong>kiểm định 3 tầng</strong>, <strong>định tuyến sửa lỗi từ rẻ đến đắt</strong> và{' '}
          <strong>hoàn tác Pareto</strong> (bắt buộc dừng an toàn khi gặp lỗi ngoài khả năng).
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('validation')}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800"
          >
            <span>Xem kết quả kiểm chứng (AN-Lab)</span>
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('demos')}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-800 transition hover:bg-zinc-50"
          >
            <span>Xem 5 tình huống ảnh Demo thật</span>
          </button>
        </div>
      </section>

      {/* 4 nguyên tắc thiết kế */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-zinc-950">1. Bốn nguyên tắc thiết kế cốt lõi</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[
            {
              n: 'Nguyên tắc 1',
              t: 'Tách lớp Scene Graph',
              d: 'AI chỉ sinh nền sạch không chữ/logo. Sản phẩm thật, chữ UTF-8 và nút CTA là các lớp rời — sửa là render lại sạch, không bao giờ chữ đè chữ.',
            },
            {
              n: 'Nguyên tắc 2',
              t: 'Kiểm định 3 tầng',
              d: 'Tầng 1 đo toán học/CV (0 credit) → Tầng 2 OCR & khớp sản phẩm gốc → Tầng 3 mới gọi Vision/VLM để tiết kiệm chi phí.',
            },
            {
              n: 'Nguyên tắc 3',
              t: 'Sửa từ rẻ đến đắt',
              d: 'Mỗi mã lỗi đi đúng bậc sửa nhỏ nhất: chỉnh tọa độ/pill (0 cr) → sửa màu/inpaint → đổi model sinh lại nền. Không thử lại mù.',
            },
            {
              n: 'Nguyên tắc 4',
              t: 'Dừng đúng lúc & chống tụt điểm',
              d: 'Bản mới tệ hơn v_best thì hoàn tác ngay. Vi phạm chính sách, hết cách sửa hoặc chạm trần credit đều đẩy sang Request review.',
            },
          ].map((p) => (
            <div key={p.n} className="panel-soft p-4">
              <p className="text-xs font-semibold text-teal-700">{p.n}</p>
              <h3 className="mt-1 text-sm font-bold text-zinc-900">{p.t}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">{p.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Sơ đồ 1: Kiến trúc tổng thể 6 vùng */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-zinc-950">
              2. Sơ đồ kiến trúc tổng thể cho Vita Dream (6 vùng)
            </h2>
            <p className="text-sm text-zinc-600">
              Phân tách rõ đầu vào &amp; tiền kiểm, sinh tách lớp, kiểm định 3 tầng, định tuyến sửa
              lỗi, điều phối an toàn và vòng phản hồi cải tiến.
            </p>
          </div>
          <a
            href="./diagrams/vita_dream_pipeline_architecture.png"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
          >
            <span>Mở ảnh gốc 2x</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        <figure className="overflow-hidden rounded-lg border border-zinc-200 bg-white p-2">
          <img
            src="./diagrams/vita_dream_pipeline_architecture.png"
            alt="Kiến trúc tổng thể 6 vùng của pipeline tự phát hiện và sửa lỗi ấn phẩm cho Vita Dream"
            className="h-auto w-full rounded"
          />
        </figure>
      </section>

      {/* Bảng định tuyến sửa lỗi */}
      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-bold text-zinc-950">3. Bảng phân loại lỗi &amp; định tuyến sửa lỗi</h2>
          <p className="text-sm text-zinc-600">
            Ánh xạ trực tiếp từng lỗi sang đúng tầng phát hiện, bậc chi phí và điều kiện dừng an toàn.
          </p>
        </div>
        <div className="overflow-x-auto rounded-lg border border-zinc-200">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold text-zinc-700">
              <tr>
                <th className="px-4 py-2.5">Nhóm / Mã lỗi</th>
                <th className="px-3 py-2.5">Tầng phát hiện</th>
                <th className="px-3 py-2.5">Bậc sửa</th>
                <th className="px-3 py-2.5">Hành động mục tiêu</th>
                <th className="px-4 py-2.5">Điều kiện dừng / chuyển người</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 text-xs">
              {ROUTING_ROWS.map((r) => (
                <tr key={r.code} className="hover:bg-zinc-50/70">
                  <td className="px-4 py-2.5 font-semibold text-zinc-900">{r.code}</td>
                  <td className="px-3 py-2.5 text-zinc-700">{r.tier}</td>
                  <td className="px-3 py-2.5 font-mono text-teal-800">{r.step}</td>
                  <td className="px-3 py-2.5 text-zinc-700">{r.action}</td>
                  <td className="px-4 py-2.5 text-zinc-600">{r.stop}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Sơ đồ 2: Máy trạng thái vòng lặp */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-zinc-950">
              4. Máy trạng thái vòng lặp, Hoàn tác Pareto &amp; 5 trạng thái dừng
            </h2>
            <p className="text-sm text-zinc-600">
              Minh họa cách <code className="font-mono">Workflow Repeat</code> đảm bảo hội tụ, chặn
              tụt điểm bằng <code className="font-mono">Artifact History (24 bản)</code> và phân
              luồng rõ 5 kết thúc.
            </p>
          </div>
          <a
            href="./diagrams/vita_dream_state_machine.png"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
          >
            <span>Mở ảnh gốc 2x</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        <figure className="overflow-hidden rounded-lg border border-zinc-200 bg-white p-2">
          <img
            src="./diagrams/vita_dream_state_machine.png"
            alt="Máy trạng thái vòng lặp tự sửa trong Vita Dream và 5 trạng thái dừng"
            className="h-auto w-full rounded"
          />
        </figure>

        <div className="rounded-lg border-l-4 border-teal-700 bg-teal-50/70 px-4 py-3 text-xs leading-relaxed text-zinc-800">
          <strong>Quy tắc so sánh Pareto:</strong> chỉ chấp nhận bản mới{' '}
          <code className="font-mono">v_cand</code> khi giảm số lỗi chặn{' '}
          <code className="font-mono">P0</code>, hoặc giữ nguyên{' '}
          <code className="font-mono">P0</code> nhưng giảm độ nặng sai số / tăng điểm tổng mà không
          sinh lỗi <code className="font-mono">P0</code> mới. Nếu tệ hơn →{' '}
          <strong>ROLLBACK về <code className="font-mono">v_best</code></strong> và đánh dấu thao
          tác đó đã thử để không lặp vô ích.
        </div>
      </section>

      {/* Ánh xạ sang Vita Dream */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-zinc-950">
          5. Ánh xạ trực tiếp sang tính năng gốc của Vita Dream
        </h2>
        <div className="overflow-x-auto rounded-lg border border-zinc-200">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold text-zinc-700">
              <tr>
                <th className="px-4 py-2.5">Khối trong pipeline</th>
                <th className="px-3 py-2.5">Thành phần gốc Vita Dream</th>
                <th className="px-4 py-2.5">Vai trò cụ thể</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 text-xs">
              {VITA_MAPPING.map((m) => (
                <tr key={m.block} className="hover:bg-zinc-50/70">
                  <td className="px-4 py-2.5 font-semibold text-zinc-900">{m.block}</td>
                  <td className="px-3 py-2.5 font-mono text-teal-800">{m.vita}</td>
                  <td className="px-4 py-2.5 text-zinc-600">{m.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Dòng bình luận nộp bài */}
      <section className="panel-soft flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Dòng bình luận nộp bài gợi ý
          </p>
          <p className="mt-1 text-sm text-zinc-900">{ONE_LINE_COMMENT}</p>
        </div>
        <button
          type="button"
          onClick={copyComment}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? 'Đã sao chép' : 'Sao chép'}</span>
        </button>
      </section>
    </div>
  );
}
