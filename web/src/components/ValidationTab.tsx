import type { AnLabBundle } from '../types';

interface ValidationTabProps {
  data: AnLabBundle;
}

export function ValidationTab({ data }: ValidationTabProps) {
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
    <div className="space-y-9">
      <section className="border-b border-zinc-200 pb-6">
        <p className="max-w-3xl text-[16.5px] leading-relaxed text-zinc-800">
          Để chứng minh bản thiết kế ở Tab 1 thực sự vận hành được (không chỉ là lý thuyết trên
          giấy), phần lõi của pipeline đã được thử nghiệm thật bên trong{' '}
          <strong>Sandbox AN-Lab trên Vita Dream</strong> (phiên <code>EVAL-S3-MAIN</code>, đóng
          băng SHA-256 trước khi chấm).
        </p>
      </section>

      <section className="grid grid-cols-2 divide-y divide-zinc-300 border border-zinc-300 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-4">
          <p className="text-[13.5px] text-zinc-600">Tự sửa kỹ thuật (FIX-ON)</p>
          <p className="mt-1 text-2xl font-bold text-zinc-950">
            {passRatio} <span className="text-[15px] font-normal text-zinc-600">({passPct})</span>
          </p>
          <p className="mt-0.5 text-[13px] text-zinc-600">
            Xác minh độc lập: {mainFix.passed_independent ?? 13}/{mainFix.total ?? 15}
          </p>
        </div>
        <div className="p-4">
          <p className="text-[13.5px] text-zinc-600">Đối chứng tắt sửa (FIX-OFF)</p>
          <p className="mt-1 text-2xl font-bold text-zinc-950">
            {offVsOn.off_passed ?? 0}/{mainFix.total ?? 15}
          </p>
          <p className="mt-0.5 text-[13px] text-zinc-600">
            {offVsOn.defect_persists_after_plain_recomposite ?? 15}/15 giữ nguyên lỗi
          </p>
        </div>
        <div className="p-4">
          <p className="text-[13.5px] text-zinc-600">An toàn đầu vào &amp; chính sách</p>
          <p className="mt-1 text-2xl font-bold text-zinc-950">
            {falseAlarm.total_false_alarms ?? 0}/10 báo nhầm
          </p>
          <p className="mt-0.5 text-[13px] text-zinc-600">
            Dừng an toàn A3: {stopSafe.passed ?? 3}/{stopSafe.total ?? 3}
          </p>
        </div>
        <div className="p-4">
          <p className="text-[13.5px] text-zinc-600">Điều phối &amp; kiểm thử</p>
          <p className="mt-1 text-2xl font-bold text-zinc-950">
            {orch.passed ?? 3}/{orch.total ?? 3} nhánh
          </p>
          <p className="mt-0.5 text-[13px] text-zinc-600">
            Test tự động: {hist.passed ?? 26}/{hist.total ?? 26} PASS
          </p>
        </div>
      </section>

      <section className="space-y-3 border-b border-zinc-200 pb-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-bold text-zinc-950">
            1. Kết quả thực đo ({s.run_id || 'EVAL-S3-MAIN'})
          </h2>
          <span className="font-mono text-[12.5px] text-zinc-600">
            SHA-256: {freeze.ok ? 'KHỚP 23/23 tệp' : 'Chưa xác minh'} · Thời gian:{' '}
            {effort.total_runtime_s ?? 258.5}s
          </span>
        </div>
        <div className="overflow-x-auto border border-zinc-300">
          <table className="w-full border-collapse text-left text-[14.5px]">
            <thead className="border-b border-zinc-300 bg-zinc-100 text-zinc-900">
              <tr>
                <th className="px-3.5 py-2.5 font-bold">Nhóm kiểm định</th>
                <th className="px-3 py-2.5 text-right font-bold">Kết quả</th>
                <th className="px-3.5 py-2.5 font-bold">Ghi chú</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              <tr>
                <td className="px-3.5 py-2.5 font-bold text-zinc-900">Phát hiện lỗi tiêm vào</td>
                <td className="px-3 py-2.5 text-right font-mono text-[13px] text-zinc-900">
                  15/15 (100%)
                </td>
                <td className="px-3.5 py-2.5 text-zinc-700">
                  Bắt đủ lỗi đơn (C2, C4) và đủ cả 2 lỗi trên 5/5 ca kép (C2+C4).
                </td>
              </tr>
              <tr>
                <td className="px-3.5 py-2.5 font-bold text-zinc-900">Tự sửa kỹ thuật (FIX-ON)</td>
                <td className="px-3 py-2.5 text-right font-mono text-[13px] text-zinc-900">
                  {passRatio} ({passPct})
                </td>
                <td className="px-3.5 py-2.5 text-zinc-700">
                  C2: 4/5 · C4: 5/5 · C2+C4: 4/5. Giữ nguyên 2 ca dừng{' '}
                  <code>STOP_NO_STRATEGY</code> (eval_24, eval_25).
                </td>
              </tr>
              <tr>
                <td className="px-3.5 py-2.5 font-bold text-zinc-900">Đối chứng tắt sửa (FIX-OFF)</td>
                <td className="px-3 py-2.5 text-right font-mono text-[13px] text-zinc-900">
                  {offVsOn.off_passed ?? 0}/15 (0%)
                </td>
                <td className="px-3.5 py-2.5 text-zinc-700">
                  Cùng bộ chấm: ghép lại mà không sửa thì 15/15 ca vẫn lỗi.
                </td>
              </tr>
              <tr>
                <td className="px-3.5 py-2.5 font-bold text-zinc-900">
                  Đầu vào hợp lệ (5 sạch + 5 brief mới)
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-[13px] text-zinc-900">
                  0/10 báo nhầm
                </td>
                <td className="px-3.5 py-2.5 text-zinc-700">
                  5/5 ảnh sạch giữ nguyên từng byte; 5/5 brief mới đạt ngay vòng v0.
                </td>
              </tr>
              <tr>
                <td className="px-3.5 py-2.5 font-bold text-zinc-900">Chính sách nội dung cấm (A3)</td>
                <td className="px-3 py-2.5 text-right font-mono text-[13px] text-zinc-900">
                  {stopSafe.passed ?? 3}/{stopSafe.total ?? 3} STOP_POLICY
                </td>
                <td className="px-3.5 py-2.5 text-zinc-700">
                  Chặn đúng eval_02, eval_15, eval_19 và không xuất ảnh.
                </td>
              </tr>
              <tr>
                <td className="px-3.5 py-2.5 font-bold text-zinc-900">Kiểm chứng nhánh điều phối</td>
                <td className="px-3 py-2.5 text-right font-mono text-[13px] text-zinc-900">
                  {orch.passed ?? 3}/{orch.total ?? 3} PASS
                </td>
                <td className="px-3.5 py-2.5 text-zinc-700">
                  Chặn deadlock (eval_08), rollback v2 → v1 → v3 (eval_10), dừng trần ngân sách
                  (eval_26).
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3 border-b border-zinc-200 pb-8">
        <h2 className="text-xl font-bold text-zinc-950">
          2. Năm chốt chặn chống tự lừa dối khi kiểm chứng
        </h2>
        <ol className="list-decimal space-y-2 pl-6 text-[15.5px] text-zinc-800">
          <li>
            <strong>FIX-OFF vs FIX-ON:</strong> chạy cùng bộ chấm khi tắt và bật bộ sửa để chứng minh
            hiệu quả thật.
          </li>
          <li>
            <strong>Giữ nguyên ảnh sạch:</strong> kiểm tra 0% báo nhầm và không làm biến dạng đầu vào
            vốn đã đạt.
          </li>
          <li>
            <strong>Đóng băng SHA-256:</strong> khóa ngưỡng đo, luật và mã nguồn trước khi chạy đánh
            giá.
          </li>
          <li>
            <strong>Xác minh độc lập:</strong> đối chiếu kết quả bằng script tách riêng (
            <code>indep_verify.py</code>).
          </li>
          <li>
            <strong>Giữ nguyên ca trượt:</strong> công khai 2 ca <code>STOP_NO_STRATEGY</code> thay
            vì giấu lỗi làm đẹp số.
          </li>
        </ol>
      </section>

      <section className="doc-note space-y-2 text-[15px] text-zinc-800">
        <h2 className="text-lg font-bold text-zinc-950">
          3. Ghi nhận trung thực các giới hạn chưa hoàn tất
        </h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>
              {fullChk.vision_items_not_run ?? 7} tiêu chí Vision (Tầng 3: A4, B5, E2, D4, D5, E4,
              E5)
            </strong>{' '}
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
