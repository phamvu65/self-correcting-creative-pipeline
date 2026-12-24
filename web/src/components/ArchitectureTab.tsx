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

const PRINCIPLES = [
  {
    title: 'Tách lớp Scene Graph',
    desc: 'AI chỉ sinh nền sạch không chữ/logo. Sản phẩm thật, chữ UTF-8 và nút CTA là các lớp rời — khi sửa thì render lại sạch, không bao giờ vẽ chữ đè lên chữ.',
  },
  {
    title: 'Kiểm định 3 tầng',
    desc: 'Tầng 1 đo toán học/CV (0 credit), Tầng 2 chạy OCR và khớp sản phẩm gốc, Tầng 3 mới gọi Vision/VLM để tiết kiệm chi phí.',
  },
  {
    title: 'Sửa từ rẻ đến đắt',
    desc: 'Mỗi mã lỗi đi đúng bậc sửa nhỏ nhất: chỉnh tọa độ/pill (0 credit) → sửa màu/inpaint → đổi model sinh lại nền. Không thử lại mù quáng.',
  },
  {
    title: 'Dừng đúng lúc và chống tụt điểm',
    desc: 'Bản mới tệ hơn v_best thì hoàn tác ngay. Vi phạm chính sách, hết cách sửa hoặc chạm trần credit đều đẩy sang Request review.',
  },
];

export function ArchitectureTab() {
  return (
    <div className="space-y-9">
      <section className="border-b border-zinc-200 pb-6">
        <p className="max-w-3xl text-[16.5px] leading-relaxed text-zinc-800">
          Để xây dựng một pipeline có thể <strong>tự phát hiện và tự sửa lỗi ấn phẩm AI</strong> mà
          vẫn an toàn, tiết kiệm credit và tích hợp thẳng vào <strong>Vita Dream</strong>, hệ thống
          được thiết kế theo bốn trụ cột: tách lớp Scene Graph, kiểm định 3 tầng, định tuyến sửa lỗi
          từ rẻ đến đắt và hoàn tác Pareto (dừng an toàn khi gặp lỗi ngoài khả năng).
        </p>
      </section>

      <section className="space-y-3 border-b border-zinc-200 pb-8">
        <h2 className="text-xl font-bold text-zinc-950">1. Bốn nguyên tắc thiết kế cốt lõi</h2>
        <ol className="list-decimal space-y-2 pl-6 text-[15.5px] text-zinc-800">
          {PRINCIPLES.map((p) => (
            <li key={p.title}>
              <strong>{p.title}:</strong> {p.desc}
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-3 border-b border-zinc-200 pb-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-bold text-zinc-950">
            2. Sơ đồ kiến trúc tổng thể cho Vita Dream (6 vùng)
          </h2>
          <a
            href="./diagrams/vita_dream_pipeline_architecture.png"
            target="_blank"
            rel="noreferrer"
            className="text-[14px] text-zinc-700 underline underline-offset-2 hover:text-zinc-950"
          >
            Mở ảnh gốc 2x
          </a>
        </div>
        <p className="text-[15px] text-zinc-600">
          Phân tách rõ đầu vào &amp; tiền kiểm, sinh tách lớp, kiểm định 3 tầng, định tuyến sửa lỗi,
          điều phối an toàn và vòng phản hồi cải tiến.
        </p>

        <figure className="doc-frame p-2">
          <img
            src="./diagrams/vita_dream_pipeline_architecture.png"
            alt="Kiến trúc tổng thể 6 vùng của pipeline tự phát hiện và sửa lỗi ấn phẩm cho Vita Dream"
            className="h-auto w-full"
          />
        </figure>
      </section>

      <section className="space-y-3 border-b border-zinc-200 pb-8">
        <h2 className="text-xl font-bold text-zinc-950">3. Bảng phân loại lỗi &amp; định tuyến sửa lỗi</h2>
        <p className="text-[15px] text-zinc-600">
          Ánh xạ trực tiếp từng lỗi sang đúng tầng phát hiện, bậc chi phí và điều kiện dừng an toàn.
        </p>
        <div className="overflow-x-auto border border-zinc-300">
          <table className="w-full border-collapse text-left text-[14.5px]">
            <thead className="border-b border-zinc-300 bg-zinc-100 text-zinc-900">
              <tr>
                <th className="px-3.5 py-2.5 font-bold">Nhóm / Mã lỗi</th>
                <th className="px-3 py-2.5 font-bold">Tầng phát hiện</th>
                <th className="px-3 py-2.5 font-bold">Bậc sửa</th>
                <th className="px-3 py-2.5 font-bold">Hành động mục tiêu</th>
                <th className="px-3.5 py-2.5 font-bold">Điều kiện dừng / chuyển người</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {ROUTING_ROWS.map((r) => (
                <tr key={r.code}>
                  <td className="px-3.5 py-2.5 font-bold text-zinc-900">{r.code}</td>
                  <td className="px-3 py-2.5 text-zinc-800">{r.tier}</td>
                  <td className="px-3 py-2.5 font-mono text-[13px] text-zinc-800">{r.step}</td>
                  <td className="px-3 py-2.5 text-zinc-800">{r.action}</td>
                  <td className="px-3.5 py-2.5 text-zinc-700">{r.stop}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3 border-b border-zinc-200 pb-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-bold text-zinc-950">
            4. Máy trạng thái vòng lặp, Hoàn tác Pareto &amp; 5 trạng thái dừng
          </h2>
          <a
            href="./diagrams/vita_dream_state_machine.png"
            target="_blank"
            rel="noreferrer"
            className="text-[14px] text-zinc-700 underline underline-offset-2 hover:text-zinc-950"
          >
            Mở ảnh gốc 2x
          </a>
        </div>
        <p className="text-[15px] text-zinc-600">
          Minh họa cách <code>Workflow Repeat</code> đảm bảo hội tụ, chặn tụt điểm bằng{' '}
          <code>Artifact History (24 bản)</code> và phân luồng rõ 5 kết thúc.
        </p>

        <figure className="doc-frame p-2">
          <img
            src="./diagrams/vita_dream_state_machine.png"
            alt="Máy trạng thái vòng lặp tự sửa trong Vita Dream và 5 trạng thái dừng"
            className="h-auto w-full"
          />
        </figure>

        <div className="doc-note text-[15px] text-zinc-800">
          <strong>Quy tắc so sánh Pareto:</strong> chỉ chấp nhận bản mới <code>v_cand</code> khi
          giảm số lỗi chặn <code>P0</code>, hoặc giữ nguyên <code>P0</code> nhưng giảm độ nặng sai
          số / tăng điểm tổng mà không sinh lỗi <code>P0</code> mới. Nếu tệ hơn thì hoàn tác ngay về{' '}
          <code>v_best</code> và đánh dấu thao tác đó đã thử để tránh lặp vô ích.
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-950">
          5. Ánh xạ trực tiếp sang tính năng gốc của Vita Dream
        </h2>
        <div className="overflow-x-auto border border-zinc-300">
          <table className="w-full border-collapse text-left text-[14.5px]">
            <thead className="border-b border-zinc-300 bg-zinc-100 text-zinc-900">
              <tr>
                <th className="px-3.5 py-2.5 font-bold">Khối trong pipeline</th>
                <th className="px-3 py-2.5 font-bold">Thành phần gốc Vita Dream</th>
                <th className="px-3.5 py-2.5 font-bold">Vai trò cụ thể</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {VITA_MAPPING.map((m) => (
                <tr key={m.block}>
                  <td className="px-3.5 py-2.5 font-bold text-zinc-900">{m.block}</td>
                  <td className="px-3 py-2.5 font-mono text-[13px] text-zinc-800">{m.vita}</td>
                  <td className="px-3.5 py-2.5 text-zinc-700">{m.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
