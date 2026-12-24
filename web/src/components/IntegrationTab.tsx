import { useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import playbookMd from '../../../vita-dream-native/playbook-self-correcting-qa.md?raw';
import workflowJson from '../../../vita-dream-native/workflow-blueprint.json?raw';
import mcpClientPy from '../../../pipeline/vita_mcp_client.py?raw';
import detectorPy from '../../../pipeline/detector.py?raw';

const MAPPINGS = [
  {
    module: 'Thông số thương hiệu & từ khóa OCR',
    file: 'pipeline/brands.py',
    vita: 'Brand Guidelines + @Product Reference',
    desc: 'Lưu bảng màu hex chuẩn, vùng an toàn từng nền tảng, ảnh sản phẩm gốc và từ khóa OCR bắt buộc.',
  },
  {
    module: 'Kiểm định pixel thật & WinRT OCR',
    file: 'pipeline/detector.py',
    vita: 'Agent Sandbox (Python)',
    desc: 'Chạy đo màu CIELAB ΔE, tương phản WCAG, vùng an toàn, độ nét, OCR nhãn/copy và so khớp sản phẩm.',
  },
  {
    module: 'Bộ định tuyến & chống tụt điểm',
    file: 'pipeline/router.py',
    vita: 'Decide + Repeat + Lịch sử phiên bản',
    desc: 'Gán đúng thao tác sửa rẻ nhất theo mã lỗi; tự hoàn tác nếu bản sửa mới kém hơn bản cũ.',
  },
  {
    module: 'Sửa mục tiêu & tách lớp chữ',
    file: 'pipeline/repair.py',
    vita: 'Canvas Editor / Agent Sandbox',
    desc: 'Ghép ảnh sản phẩm khóa, cân màu CIELAB, phủ scrim vòng lặp kín WCAG và vẽ chữ tiếng Việt rõ nét.',
  },
  {
    module: 'Vòng lặp điều phối tự động',
    file: 'pipeline/loop_runner.py',
    vita: 'Workflow Loop (tối đa 4 vòng)',
    desc: 'Chạy khép kín từ kiểm định đến xuất bản hoặc chuyển sang Request review khi gặp lỗi nặng.',
  },
  {
    module: 'Kết nối Vita Dream MCP',
    file: 'pipeline/vita_mcp_client.py',
    vita: 'Settings → MCP',
    desc: 'Hỗ trợ tải ảnh trả về dạng base64, URL hoặc file cục bộ; chỉ lưu thư viện khi đạt chuẩn PASS.',
  },
];

const FILES = [
  { id: 'playbook', label: 'Playbook tiếng Việt (MD)', content: playbookMd },
  { id: 'workflow', label: 'Workflow Blueprint (JSON)', content: workflowJson },
  { id: 'mcp', label: 'MCP Client (Python)', content: mcpClientPy },
  { id: 'detector', label: 'CV + OCR Detector (Python)', content: detectorPy },
];

export function IntegrationTab() {
  const [selectedId, setSelectedId] = useState('playbook');
  const [copied, setCopied] = useState(false);
  const current = FILES.find((f) => f.id === selectedId) || FILES[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(current.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-zinc-950">
              Ánh xạ từng module vào tính năng gốc của Vita Dream
            </h2>
            <p className="text-sm text-zinc-600">
              Toàn bộ pipeline có thể triển khai trực tiếp trong Playbook, Workflow và MCP của{' '}
              <code className="font-mono">dream.vita.day</code>.
            </p>
          </div>
          <a
            href="https://dream.vita.day/docs/work/workflows"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
          >
            <span>Tài liệu Vita Dream</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        <div className="overflow-x-auto rounded-lg border border-zinc-200">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold text-zinc-700">
              <tr>
                <th className="px-4 py-2.5">Thành phần</th>
                <th className="px-3 py-2.5">Tệp mã nguồn</th>
                <th className="px-3 py-2.5">Tính năng Vita Dream</th>
                <th className="px-4 py-2.5">Vai trò</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {MAPPINGS.map((m) => (
                <tr key={m.file} className="hover:bg-zinc-50/70">
                  <td className="px-4 py-2.5 font-semibold text-zinc-900">{m.module}</td>
                  <td className="px-3 py-2.5 font-mono text-xs text-teal-800">{m.file}</td>
                  <td className="px-3 py-2.5 text-xs font-medium text-zinc-800">{m.vita}</td>
                  <td className="px-4 py-2.5 text-xs text-zinc-600">{m.desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-zinc-950">Xem nhanh mã nguồn &amp; cấu hình</h2>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Đã sao chép' : 'Sao chép file'}</span>
          </button>
        </div>

        <div className="overflow-hidden rounded-lg border border-zinc-200">
          <div className="flex flex-wrap gap-1 border-b border-zinc-200 bg-zinc-50 p-2">
            {FILES.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setSelectedId(f.id);
                  setCopied(false);
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                  selectedId === f.id
                    ? 'bg-teal-700 text-white'
                    : 'text-zinc-600 hover:bg-zinc-200/70'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <pre className="max-h-[500px] overflow-auto bg-white p-4 font-mono text-[11px] leading-relaxed text-zinc-800">
            {current.content}
          </pre>
        </div>
      </section>

      <section className="panel-soft p-4 text-xs text-zinc-700">
        <p className="font-bold text-zinc-900">Lệnh chạy tái lập tại máy cục bộ</p>
        <pre className="mt-2 overflow-x-auto rounded border border-zinc-200 bg-white p-3 font-mono text-[11px] text-zinc-800">
{`python -m pipeline.prepare_assets
python -m unittest pipeline.test_pipeline -v
python -m pipeline.run_benchmark
python -m pipeline.vita_mcp_client --dry-run --brand gung_doitim`}
        </pre>
      </section>
    </div>
  );
}
