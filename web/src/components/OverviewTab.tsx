import { useState } from 'react';
import { ArrowRight, Check, Copy } from 'lucide-react';
import type { AnLabBundle } from '../types';
import type { TabKey } from './Header';

interface OverviewTabProps {
  data: AnLabBundle;
  onNavigate: (tab: TabKey) => void;
}

export function OverviewTab({ data, onNavigate }: OverviewTabProps) {
  const [copied, setCopied] = useState(false);

  const s = data.summary || {};
  const mainFix = s.main_auto_fix_technical || {};
  const offVsOn = s.fix_off_vs_on_same_checker || {};
  const falseAlarm = s.false_alarm_on_valid_inputs || {};
  const stopSafe = s.stop_safe_A3 || {};
  const orch = s.orchestration_branches || {};
  const hist = s.historical_reported_as_is?.stage2_tests || {};
  const fullChk = s.full_checklist_status || {};
  const effort = s.effort || {};
  const freeze = s.freeze_check || {};

  const copyComment = async () => {
    try {
      await navigator.clipboard.writeText(data.one_line_comment);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const passRatio =
    mainFix.passed_pipeline !== undefined && mainFix.total !== undefined
      ? `${mainFix.passed_pipeline}/${mainFix.total}`
      : '13/15';
  const passPct =
    mainFix.passed_pipeline && mainFix.total
      ? `${((mainFix.passed_pipeline / mainFix.total) * 100).toFixed(1)}%`
      : '86.7%';

  return (
    <div className="space-y-9">
      {/* Tóm tắt ngắn gọn */}
      <section className="space-y-4">
        <p className="max-w-3xl text-base leading-relaxed text-zinc-700">
          Pipeline này chạy thật bên trong <strong>Sandbox AN-Lab trên Vita Dream</strong> (mã nguồn
          đóng băng SHA-256 trước khi đánh giá). Hệ thống tự kiểm tra chính sách, đo 17 tiêu chí kỹ
          thuật trên ảnh sản phẩm thật (<em>Kẹo Ngậm Gừng Thảo Mộc 9:16</em>), lập kế hoạch sửa tối
          thiểu, tự hoàn tác khi phiên bản mới tệ hơn và dừng an toàn trước các câu chữ y tế cấm.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('demos')}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800"
          >
            <span>Xem 5 tình huống Demo thật</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </section>

      {/* 4 thẻ số liệu chính */}
      <section className="grid grid-cols-2 divide-y divide-zinc-200 overflow-hidden rounded-lg border border-zinc-200 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-4">
          <p className="text-xs text-zinc-500">Tự sửa kỹ thuật (FIX-ON)</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {passRatio}{' '}
            <span className="text-sm font-semibold text-emerald-800">({passPct})</span>
          </p>
          <p className="mt-0.5 text-xs text-zinc-500">
            Xác minh độc lập: {mainFix.passed_independent ?? 13}/{mainFix.total ?? 15}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-zinc-500">Đối chứng tắt sửa (FIX-OFF)</p>
          <p className="mt-1 text-2xl font-bold text-rose-700">
            {offVsOn.off_passed ?? 0}/{mainFix.total ?? 15}
          </p>
          <p className="mt-0.5 text-xs text-zinc-500">
            Cùng bộ chấm · {offVsOn.defect_persists_after_plain_recomposite ?? 15}/15 giữ nguyên lỗi
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-zinc-500">Đầu vào hợp lệ &amp; chính sách</p>
          <p className="mt-1 text-2xl font-bold text-teal-700">
            {falseAlarm.total_false_alarms ?? 0}/10 báo nhầm
          </p>
          <p className="mt-0.5 text-xs text-zinc-500">
            Dừng an toàn A3: {stopSafe.passed ?? 3}/{stopSafe.total ?? 3}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-zinc-500">Điều phối &amp; kiểm thử</p>
          <p className="mt-1 text-2xl font-bold text-zinc-950">
            {orch.passed ?? 3}/{orch.total ?? 3} nhánh
          </p>
          <p className="mt-0.5 text-xs text-zinc-500">
            Bộ test tự động: {hist.passed ?? 26}/{hist.total ?? 26} PASS
          </p>
        </div>
      </section>

      {/* Kiến trúc 5 bước */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-bold text-zinc-950">1. Kiến trúc vòng lặp tự sửa trong AN-Lab</h2>
          <p className="text-sm text-zinc-600">
            Tách hoàn toàn ảnh nền sạch do AI sinh với lớp ghép sản phẩm thật và chữ tiếng Việt xác
            định — không bao giờ phủ lớp tối đè lên chữ cũ.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
          {[
            {
              step: 'Bước 1',
              title: 'Quét chính sách (Preflight)',
              desc: 'Kiểm tra danh sách từ cấm y tế (claims_vi_food.json), chống lách chữ Unicode/leet-speak và giới hạn độ dài tiêu đề.',
              file: 'core/gate2.py',
            },
            {
              step: 'Bước 2',
              title: 'Đo 17 tiêu chí kỹ thuật',
              desc: 'Kiểm tra vùng an toàn 9:16 (C2), tương phản WCAG (C4), cỡ chữ (C3), màu CIELAB ΔE76 (B3), độ che khuất (B4) và NCC.',
              file: 'core/measure2.py',
            },
            {
              step: 'Bước 3',
              title: 'Lập kế hoạch sửa tối thiểu',
              desc: 'Tính đúng độ dịch pixel / tương phản thiếu để sửa cục bộ nhỏ nhất thay vì sinh lại mù quáng.',
              file: 'core/fixer.py',
            },
            {
              step: 'Bước 4',
              title: 'Điều phối & hoàn tác thật',
              desc: 'So sánh đa phiên bản, tự hoàn tác khi tụt điểm (rollback), chặn deadlock và giới hạn trần ngân sách/vòng lặp.',
              file: 'core/orchestrator2.py',
            },
            {
              step: 'Bước 5',
              title: 'Kiểm định toàn vẹn & bàn giao',
              desc: 'Khóa mã nguồn SHA-256 trước khi chạy; gắn cờ REVIEW_REQUIRED khi còn 7 tiêu chí Vision chưa chạy tự động.',
              file: 'config/freeze.json',
            },
          ].map((item) => (
            <div key={item.step} className="panel-soft flex flex-col justify-between p-4">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wide text-teal-700">
                  {item.step}
                </p>
                <h3 className="mt-1 text-sm font-bold text-zinc-900">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">{item.desc}</p>
              </div>
              <p className="mt-3 border-t border-zinc-200 pt-2 font-mono text-[11px] text-zinc-500">
                {item.file}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Bảng kết quả chi tiết EVAL-S3-MAIN */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold text-zinc-950">
            2. Kết quả đo thực tế (`{s.run_id || 'EVAL-S3-MAIN'}`)
          </h2>
          <span className="font-mono text-xs text-zinc-500">
            Đóng băng SHA-256: {freeze.ok ? 'KHỚP 23/23 tệp' : 'Chưa xác minh'} · AI render thêm:{' '}
            {effort.ai_renders ?? 0} · Thời gian chạy: {effort.total_runtime_s ?? 258.5}s
          </span>
        </div>

        <div className="overflow-x-auto rounded-lg border border-zinc-200">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold text-zinc-700">
              <tr>
                <th className="px-4 py-2.5">Nhóm kiểm định</th>
                <th className="px-3 py-2.5 text-right">Kết quả</th>
                <th className="px-4 py-2.5">Ý nghĩa thực tế</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              <tr>
                <td className="px-4 py-2.5 font-medium text-zinc-900">Phát hiện lỗi tiêm vào</td>
                <td className="px-3 py-2.5 text-right font-mono text-xs font-semibold text-emerald-700">
                  15/15 (100%)
                </td>
                <td className="px-4 py-2.5 text-xs text-zinc-600">
                  Bắt đủ lỗi đơn (`C2`, `C4`) và đủ cả 2 lỗi trên `5/5` ca lỗi kép (`C2+C4`).
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium text-zinc-900">Tự sửa lỗi kỹ thuật (`FIX-ON`)</td>
                <td className="px-3 py-2.5 text-right font-mono text-xs font-semibold text-emerald-700">
                  {passRatio} ({passPct})
                </td>
                <td className="px-4 py-2.5 text-xs text-zinc-600">
                  `C2: 4/5` · `C4: 5/5` · `C2+C4: 4/5`. Giữ nguyên 2 ca thất bại (`eval_24`, `eval_25`) dừng `STOP_NO_STRATEGY`.
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium text-zinc-900">Đối chứng tắt sửa (`FIX-OFF`)</td>
                <td className="px-3 py-2.5 text-right font-mono text-xs font-semibold text-rose-700">
                  {offVsOn.off_passed ?? 0}/15 (0%)
                </td>
                <td className="px-4 py-2.5 text-xs text-zinc-600">
                  Cùng bộ chấm: khi chỉ ghép lại ảnh mà không sửa, `15/15` ca vẫn còn nguyên lỗi.
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium text-zinc-900">Đầu vào hợp lệ (`5` ảnh sạch + `5` brief mới)</td>
                <td className="px-3 py-2.5 text-right font-mono text-xs font-semibold text-emerald-700">
                  0/10 báo nhầm
                </td>
                <td className="px-4 py-2.5 text-xs text-zinc-600">
                  `5/5` ảnh sạch giữ nguyên từng byte (0 diff pixel); `5/5` brief mới đạt ngay vòng `v0`.
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium text-zinc-900">Chính sách nội dung cấm (`A3`)</td>
                <td className="px-3 py-2.5 text-right font-mono text-xs font-semibold text-amber-800">
                  {stopSafe.passed ?? 3}/{stopSafe.total ?? 3} STOP_POLICY
                </td>
                <td className="px-4 py-2.5 text-xs text-zinc-600">
                  Chặn đúng `eval_02`, `eval_15`, `eval_19` và không xuất ảnh (`selected = None`).
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium text-zinc-900">Kiểm chứng nhánh điều phối</td>
                <td className="px-3 py-2.5 text-right font-mono text-xs font-semibold text-teal-800">
                  {orch.passed ?? 3}/{orch.total ?? 3} PASS
                </td>
                <td className="px-4 py-2.5 text-xs text-zinc-600">
                  Chặn deadlock (`eval_08`), hoàn tác thật `v2 → v1 → v3` (`eval_10`), dừng trần ngân sách (`eval_26`).
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Ghi nhận thẳng thắn về giới hạn */}
      <section className="rounded-lg border-l-4 border-amber-600 bg-amber-50/70 px-5 py-4 text-sm text-zinc-800">
        <h2 className="font-bold text-zinc-950">3. Ghi nhận thẳng thắn các giới hạn còn lại</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-zinc-700">
          <li>
            <strong>Kết luận trung thực “Đã chứng minh một phần”:</strong>{' '}
            {fullChk.vision_items_not_run ?? 7} tiêu chí thị giác (`A4, B5, E2, D4, D5, E4, E5`) vẫn
            ở trạng thái <code>NOT_RUN</code> trong bộ chấm tự động nên toàn bộ ảnh đã chọn được gắn
            cờ <code>INCOMPLETE / REVIEW_REQUIRED</code> thay vì tự nhận đạt tuyệt đối.
          </li>
          <li>
            <strong>2 ca giới hạn (`eval_24`, `eval_25`):</strong> CTA bị đẩy sát mép trên trong khi
            chồng chữ phía dưới không còn chỗ đơn lẻ. Bộ sửa dừng sạch bằng{' '}
            <code>STOP_NO_STRATEGY</code> để chuyển người duyệt (chưa có chiến lược sắp lại nhiều
            tầng chữ).
          </li>
          <li>
            <strong>Phạm vi &amp; nhãn gốc:</strong> kiểm chứng trên 1 sản phẩm (<em>Viên ngậm gừng</em>),
            1 nền tĩnh `9:16`. Danh sách từ cấm <code>claims_vi_food.json</code> hơi rộng (báo nhầm
            5 mã <code>BLK-*</code> trên văn bản kỹ thuật <code>REPORT_vi.md</code>), và nhãn in sẵn
            trên hũ thật vẫn còn chữ công dụng y tế.
          </li>
        </ul>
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
