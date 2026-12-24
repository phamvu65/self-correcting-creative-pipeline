import { ArrowRight } from 'lucide-react';
import type { AnLabBundle } from '../types';
import type { TabKey } from './Header';

interface ValidationTabProps {
  data: AnLabBundle;
  onNavigate: (tab: TabKey) => void;
}

export function ValidationTab({ data, onNavigate }: ValidationTabProps) {
  const s = data.summary || {};
  const mainFix = s.main_auto_fix_technical || {};
  const offVsOn = s.fix_off_vs_on_same_checker || {};
  const falseAlarm = s.false_alarm_on_valid_inputs || {};
  const stopSafe = s.stop_safe_A3 || {};
  const orch = s.orchestration_branches || {};
  const hist = s.historical_reported_as_is?.stage2_tests || {};
  const fullChk = s.full_checklist_status || {};
  const freeze = s.freeze_check || {};
  const effort = s.effort || {};

  const passRatio =
    mainFix.passed_pipeline !== undefined && mainFix.total !== undefined
      ? `${mainFix.passed_pipeline}/${mainFix.total}`
      : '13/15';
  const passPct =
    mainFix.passed_pipeline && mainFix.total
      ? `${((mainFix.passed_pipeline / mainFix.total) * 100).toFixed(1)}%`
      : '86.7%';

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <p className="max-w-3xl text-sm leading-relaxed text-zinc-700">
          Để chứng minh bản thiết kế ở Tab 1 thực sự vận hành được (không chỉ là lý thuyết trên
          giấy), phần lõi của pipeline đã được thử nghiệm thật bên trong{' '}
          <strong>Sandbox AN-Lab trên Vita Dream</strong> (phiên{' '}
          <code className="font-mono">EVAL-S3-MAIN</code>, đóng băng SHA-256 trước khi chấm).
        </p>
        <button
          type="button"
          onClick={() => onNavigate('demos')}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800"
        >
          <span>Xem 5 tình huống ảnh Demo thật</span>
          <ArrowRight className="h-4 w-4" />
        </button>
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
          <p className="text-xs text-zinc-500">An toàn đầu vào &amp; chính sách</p>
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
            Test tự động: {hist.passed ?? 26}/{hist.total ?? 26} PASS
          </p>
        </div>
      </section>

      {/* Bảng kết quả từng nhóm */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold text-zinc-950">Kết quả thực đo ({s.run_id || 'EVAL-S3-MAIN'})</h2>
          <span className="font-mono text-xs text-zinc-500">
            SHA-256: {freeze.ok ? 'KHỚP 23/23 tệp' : 'Chưa xác minh'} · Thời gian:{' '}
            {effort.total_runtime_s ?? 258.5}s
          </span>
        </div>
        <div className="overflow-x-auto rounded-lg border border-zinc-200">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold text-zinc-700">
              <tr>
                <th className="px-4 py-2.5">Nhóm kiểm định</th>
                <th className="px-3 py-2.5 text-right">Kết quả</th>
                <th className="px-4 py-2.5">Ghi chú</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 text-xs">
              <tr>
                <td className="px-4 py-2.5 font-semibold text-zinc-900">Phát hiện lỗi tiêm vào</td>
                <td className="px-3 py-2.5 text-right font-mono font-semibold text-emerald-700">15/15 (100%)</td>
                <td className="px-4 py-2.5 text-zinc-600">Bắt đủ lỗi đơn (C2, C4) và đủ cả 2 lỗi trên 5/5 ca kép (C2+C4).</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold text-zinc-900">Tự sửa kỹ thuật (FIX-ON)</td>
                <td className="px-3 py-2.5 text-right font-mono font-semibold text-emerald-700">{passRatio} ({passPct})</td>
                <td className="px-4 py-2.5 text-zinc-600">C2: 4/5 · C4: 5/5 · C2+C4: 4/5. Giữ nguyên 2 ca dừng STOP_NO_STRATEGY (eval_24, eval_25).</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold text-zinc-900">Đối chứng tắt sửa (FIX-OFF)</td>
                <td className="px-3 py-2.5 text-right font-mono font-semibold text-rose-700">{offVsOn.off_passed ?? 0}/15 (0%)</td>
                <td className="px-4 py-2.5 text-zinc-600">Cùng bộ chấm: ghép lại mà không sửa thì 15/15 ca vẫn lỗi.</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold text-zinc-900">Đầu vào hợp lệ (5 sạch + 5 brief mới)</td>
                <td className="px-3 py-2.5 text-right font-mono font-semibold text-emerald-700">0/10 báo nhầm</td>
                <td className="px-4 py-2.5 text-zinc-600">5/5 ảnh sạch giữ nguyên từng byte; 5/5 brief mới đạt ngay vòng v0.</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold text-zinc-900">Chính sách nội dung cấm (A3)</td>
                <td className="px-3 py-2.5 text-right font-mono font-semibold text-amber-800">{stopSafe.passed ?? 3}/{stopSafe.total ?? 3} STOP_POLICY</td>
                <td className="px-4 py-2.5 text-zinc-600">Chặn đúng eval_02, eval_15, eval_19 và không xuất ảnh.</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold text-zinc-900">Kiểm chứng nhánh điều phối</td>
                <td className="px-3 py-2.5 text-right font-mono font-semibold text-teal-800">{orch.passed ?? 3}/{orch.total ?? 3} PASS</td>
                <td className="px-4 py-2.5 text-zinc-600">Chặn deadlock (eval_08), rollback v2 → v1 → v3 (eval_10), dừng trần ngân sách (eval_26).</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* 5 chốt chặn chống tự lừa dối */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-zinc-950">5 chốt chặn chống tự lừa dối khi kiểm chứng</h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
          {[
            ['1. FIX-OFF vs FIX-ON', 'Chạy cùng bộ chấm khi tắt và bật bộ sửa để chứng minh hiệu quả thật.'],
            ['2. Giữ nguyên ảnh sạch', 'Kiểm tra 0% báo nhầm và không làm biến dạng đầu vào vốn đã đạt.'],
            ['3. Đóng băng SHA-256', 'Khóa ngưỡng đo, luật và mã nguồn trước khi chạy đánh giá.'],
            ['4. Xác minh độc lập', 'Đối chiếu kết quả bằng script tách riêng (indep_verify.py).'],
            ['5. Giữ nguyên ca trượt', 'Công khai 2 ca STOP_NO_STRATEGY thay vì giấu lỗi làm đẹp số.'],
          ].map(([title, desc]) => (
            <div key={title} className="panel-soft p-3.5 text-xs">
              <p className="font-bold text-zinc-900">{title}</p>
              <p className="mt-1 leading-relaxed text-zinc-600">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Hạn chế ghi nhận trung thực */}
      <section className="rounded-lg border-l-4 border-amber-600 bg-amber-50/70 px-5 py-4 text-xs leading-relaxed text-zinc-700">
        <p className="text-sm font-bold text-zinc-950">Ghi nhận trung thực các giới hạn chưa hoàn tất</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            <strong>{fullChk.vision_items_not_run ?? 7} tiêu chí Vision (Tầng 3: A4, B5, E2, D4, D5, E4, E5)</strong>{' '}
            trong lần chạy đóng băng này đang là <code>NOT_RUN</code> nên mọi đầu ra được gắn cờ{' '}
            <code>REVIEW_REQUIRED</code>, chưa tự nhận đạt tuyệt đối.
          </li>
          <li>
            <strong>2 ca giới hạn (eval_24, eval_25):</strong> chưa có chiến lược xếp lại nhiều tầng
            chữ khi CTA sát mép trên và chồng chữ dưới hết chỗ đơn lẻ → dừng an toàn{' '}
            <code>STOP_NO_STRATEGY</code>.
          </li>
          <li>
            <strong>Phạm vi:</strong> mới kiểm chứng sâu trên 1 sản phẩm (<em>Viên ngậm gừng</em>), 1
            nền tĩnh 9:16; danh sách từ cấm còn rộng khi áp dụng cho văn bản kỹ thuật dài.
          </li>
        </ul>
      </section>
    </div>
  );
}
