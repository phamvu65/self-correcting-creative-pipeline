import { useState } from 'react';
import { ArrowRight, Check, Copy } from 'lucide-react';
import type { BenchmarkBundle } from '../types';
import type { TabKey } from './Header';

interface OverviewTabProps {
  data: BenchmarkBundle;
  onNavigate: (tab: TabKey) => void;
}

export function OverviewTab({ data, onNavigate }: OverviewTabProps) {
  const [copied, setCopied] = useState(false);

  const dg = data.benchmark.strategies.find((s) => s.id === 'dreamguard_closed_loop')!;
  const naive = data.benchmark.strategies.find((s) => s.id === 'naive_retry')!;

  const copyComment = async () => {
    try {
      await navigator.clipboard.writeText(data.one_line_comment);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const passCount = data.campaigns.filter((c) => c.final_status === 'PASS').length;
  const escCount = data.campaigns.filter((c) => c.final_status === 'ESCALATE').length;

  return (
    <div className="space-y-9">
      {/* Mở đầu ngắn gọn */}
      <section className="space-y-4">
        <p className="max-w-3xl text-base leading-relaxed text-zinc-700">
          Thay vì để mô hình sinh ảnh tự đoán và thử lại mù quáng, <strong>DreamGuard</strong> kiểm
          tra từng ấn phẩm trực tiếp trên pixel thật (màu thương hiệu, độ tương phản WCAG, vùng an
          toàn nền tảng, đọc chữ bằng <strong>Windows WinRT OCR</strong> và so khớp sản phẩm gốc).
          Lỗi nào sửa được bằng hậu kỳ thì hệ thống tự sửa; lỗi nào vượt khả năng (sai sản phẩm
          không có ảnh gốc hoặc ảnh quá mờ) thì <strong>chặn xuất bản và đẩy người duyệt</strong>.
        </p>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('cases')}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800"
          >
            <span>Xem 4 tình huống thực tế</span>
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('sandbox')}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-800 transition hover:bg-zinc-50"
          >
            <span>Thử kiểm tra &amp; sửa trực tiếp</span>
          </button>
        </div>
      </section>

      {/* 4 ô số liệu tóm tắt */}
      <section className="grid grid-cols-2 divide-y divide-zinc-200 overflow-hidden rounded-lg border border-zinc-200 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-4">
          <p className="text-xs text-zinc-500">Tập kiểm chứng thật</p>
          <p className="mt-1 text-2xl font-bold text-zinc-950">{data.benchmark.total_assets} ảnh lỗi</p>
          <p className="mt-0.5 text-xs text-zinc-500">
            {data.benchmark.brands_tested} thương hiệu × {data.benchmark.defect_profiles} kịch bản
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-zinc-500">Tự sửa đạt chuẩn (PASS)</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {dg.final_pass_rate_pct.toFixed(1)}%
          </p>
          <p className="mt-0.5 text-xs text-zinc-500">
            so với {naive.final_pass_rate_pct.toFixed(1)}% thử lại ngẫu nhiên
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-zinc-500">Xử lý an toàn (Đạt + Đẩy duyệt)</p>
          <p className="mt-1 text-2xl font-bold text-teal-700">
            {dg.safe_handling_rate_pct.toFixed(1)}%
          </p>
          <p className="mt-0.5 text-xs text-zinc-500">
            {dg.escalated_rate_pct.toFixed(1)}% đẩy duyệt khi lỗi nặng
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-zinc-500">Tỷ lệ tụt điểm sau sửa</p>
          <p className="mt-1 text-2xl font-bold text-zinc-950">
            {dg.regression_rate_pct.toFixed(1)}%
          </p>
          <p className="mt-0.5 text-xs text-zinc-500">
            so với {naive.regression_rate_pct.toFixed(1)}% không có khóa Pareto
          </p>
        </div>
      </section>

      {/* Sơ đồ luồng 5 bước đơn giản */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-bold text-zinc-950">1. Kiến trúc vòng lặp tự sửa (5 bước)</h2>
          <p className="text-sm text-zinc-600">
            Quyết định sửa hoàn toàn do <strong>StrategyRouter</strong> đọc từ lỗi pixel thực tế —
            không chạy kịch bản cứng, không ép điểm theo cờ metadata.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
          {[
            {
              step: 'Bước 1',
              title: 'Nhận ảnh nháp',
              desc: 'Lấy ảnh nền sạch hoặc ảnh AI vừa tạo cùng ảnh gốc tham chiếu sản phẩm.',
              note: 'Vita Dream Image',
            },
            {
              step: 'Bước 2',
              title: 'Kiểm định pixel thật',
              desc: 'Đo màu ΔE, tương phản WCAG, vùng an toàn, độ nét, OCR chữ và độ khớp sản phẩm.',
              note: 'detector.py + WinRT OCR',
            },
            {
              step: 'Bước 3',
              title: 'Định tuyến theo lỗi',
              desc: 'Chọn đúng thao tác rẻ nhất cho từng lỗi; lỗi không cứu được thì đẩy người duyệt.',
              note: 'router.py',
            },
            {
              step: 'Bước 4',
              title: 'Thực thi sửa mục tiêu',
              desc: 'Ghép sản phẩm khóa, cân màu CIELAB, phủ scrim kín, vẽ chữ tiếng Việt rõ nét.',
              note: 'repair.py',
            },
            {
              step: 'Bước 5',
              title: 'Chống tụt điểm & Chốt',
              desc: 'So với bản tốt nhất trước đó; tụt điểm thì hoàn tác. Đạt thì xuất bản, lỗi nặng thì Request review.',
              note: 'VersionHistoryGuard',
            },
          ].map((b) => (
            <div key={b.step} className="panel-soft flex flex-col justify-between p-4">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wide text-teal-700">
                  {b.step}
                </p>
                <h3 className="mt-1 text-sm font-bold text-zinc-900">{b.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">{b.desc}</p>
              </div>
              <p className="mt-3 border-t border-zinc-200 pt-2 font-mono text-[11px] text-zinc-500">
                {b.note}
              </p>
            </div>
          ))}
        </div>

        <div className="rounded-lg border-l-4 border-teal-700 bg-teal-50/70 px-4 py-3 text-sm text-zinc-800">
          <strong>Tóm tắt 4 tình huống mẫu:</strong> Trong 4 ca chạy thực tế ở tab bên cạnh, có{' '}
          <strong>{passCount} ca tự sửa ĐẠT</strong> (Viên Ngậm Gừng 9:16, Argo Nutri 16:9, Bột Rau
          Má 1:1) và <strong>{escCount} ca bị chặn &amp; ĐẨY NGƯỜI DUYỆT</strong> (Xanh SM bị AI vẽ
          nhầm xe sedan khác mất mào taxi và chữ Xanh SM).
        </div>
      </section>

      {/* Bảng đối chứng 24 ảnh lỗi */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-bold text-zinc-950">
            2. Kết quả đối chứng trên {data.benchmark.total_assets} ảnh lỗi thực tế
          </h2>
          <p className="text-sm text-zinc-600">{data.benchmark.methodology_note}</p>
        </div>

        <div className="overflow-x-auto rounded-lg border border-zinc-200">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold text-zinc-700">
              <tr>
                <th className="px-4 py-3">Chiến lược</th>
                <th className="px-3 py-3 text-right">Điểm trước → sau</th>
                <th className="px-3 py-3 text-right">Đạt chuẩn</th>
                <th className="px-3 py-3 text-right">Đẩy duyệt đúng</th>
                <th className="px-3 py-3 text-right">Tụt điểm</th>
                <th className="px-3 py-3 text-right">Vòng TB</th>
                <th className="px-4 py-3 text-right">Credit sinh thêm</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {data.benchmark.strategies.map((s) => {
                const isMain = s.id === 'dreamguard_closed_loop';
                return (
                  <tr key={s.id} className={isMain ? 'bg-teal-50/40 font-medium' : 'bg-white'}>
                    <td className="px-4 py-3 text-zinc-900">{s.label}</td>
                    <td className="px-3 py-3 text-right font-mono text-xs text-zinc-700">
                      {s.avg_score_before.toFixed(1)} →{' '}
                      <strong className={isMain ? 'text-teal-800' : 'text-zinc-900'}>
                        {s.avg_score_after.toFixed(1)}
                      </strong>
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-xs">
                      {s.final_pass_rate_pct.toFixed(1)}%
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-xs">
                      {s.escalated_rate_pct.toFixed(1)}%
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-xs">
                      {s.regression_rate_pct.toFixed(1)}%
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-xs">
                      {s.mean_iterations.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs">
                      {s.avg_credits_per_asset.toFixed(2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="text-xs text-zinc-600">
          Độ nhạy phát hiện lỗi đầu vào của <code className="font-mono">detector.py</code> (đo thật
          trên nhãn lỗi của {data.benchmark.total_assets} ảnh):{' '}
          <strong className="text-zinc-900">
            {data.benchmark.detector_hits} ({data.benchmark.defect_detection_rate_pct.toFixed(1)}%)
          </strong>
          . Không gán cứng 100%.
        </p>

        {/* Chi tiết theo 8 kịch bản lỗi */}
        <div className="overflow-x-auto rounded-lg border border-zinc-200">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold text-zinc-700">
              <tr>
                <th className="px-4 py-2.5">Kịch bản lỗi (3 ảnh/dòng)</th>
                <th className="px-3 py-2.5 text-right">Trước sửa</th>
                <th className="px-3 py-2.5 text-right">Thử lại ngẫu nhiên</th>
                <th className="px-3 py-2.5 text-right">Mẫu 1 chiều</th>
                <th className="px-3 py-2.5 text-right">DreamGuard</th>
                <th className="px-4 py-2.5">Kết quả xử lý</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {data.benchmark.per_category.map((row) => (
                <tr key={row.id} className="hover:bg-zinc-50/70">
                  <td className="px-4 py-2.5 text-zinc-900">{row.label}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-xs text-rose-700">
                    {row.before.toFixed(1)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-xs text-zinc-600">
                    {row.naive_retry.toFixed(1)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-xs text-zinc-600">
                    {row.blind_template.toFixed(1)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-xs font-semibold text-teal-800">
                    {row.dreamguard.toFixed(1)}
                  </td>
                  <td className="px-4 py-2.5 text-xs">
                    <span
                      className={`inline-block rounded border px-2 py-0.5 font-semibold ${
                        row.dreamguard_outcome === 'Tự sửa đạt'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : row.dreamguard_outcome.includes('Đẩy') ||
                              row.dreamguard_outcome.includes('đẩy')
                            ? 'border-amber-200 bg-amber-50 text-amber-800'
                            : 'border-zinc-200 bg-zinc-50 text-zinc-700'
                      }`}
                    >
                      {row.dreamguard_outcome}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3 phát hiện chính */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-zinc-950">3. Ghi nhận thẳng thắn từ thực nghiệm</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="panel p-4">
            <p className="text-xs font-semibold text-teal-700">Phát hiện 1</p>
            <h3 className="mt-1 text-sm font-bold text-zinc-900">
              Phải kiểm tra sản phẩm gốc trước khi chấm điểm
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">
              Nếu chỉ chấm màu sắc và độ nét, một ảnh AI vẽ nhầm xe hãng đối thủ vẫn dễ đạt điểm
              cao. So khớp ORB + NCC + OCR nhãn giúp bắt đúng lỗi sai sản phẩm và chặn xuất bản kịp
              thời.
            </p>
          </div>
          <div className="panel p-4">
            <p className="text-xs font-semibold text-teal-700">Phát hiện 2</p>
            <h3 className="mt-1 text-sm font-bold text-zinc-900">
              Tách lớp chữ &amp; scrim tiết kiệm hơn thử lại mù
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">
              Các lỗi thiếu tương phản, ám màu cam hay chữ cắt sát mép đều giải quyết dứt điểm bằng
              hậu kỳ CV xác định với 0 credit sinh ảnh, không làm hỏng ảnh sản phẩm thật.
            </p>
          </div>
          <div className="panel p-4">
            <p className="text-xs font-semibold text-teal-700">Phát hiện 3</p>
            <h3 className="mt-1 text-sm font-bold text-zinc-900">
              Biết dừng và đẩy người duyệt là tính năng bắt buộc
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">
              Với ảnh bị mờ nặng (Laplacian &lt; 35) hoặc sai sản phẩm không có ảnh gốc để thay,
              hậu kỳ không thể cứu. Hệ thống chủ động trả trạng thái Đẩy người duyệt thay vì cố làm
              đẹp điểm số.
            </p>
          </div>
        </div>
      </section>

      {/* Dòng bình luận nộp bài */}
      <section className="panel-soft flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Dòng bình luận nộp bài gợi ý
          </p>
          <p className="mt-1 text-sm text-zinc-900">{data.one_line_comment}</p>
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
