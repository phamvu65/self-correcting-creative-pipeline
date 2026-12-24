export type TabKey = 'overview' | 'demos';

interface HeaderProps {
  activeTab: TabKey;
  onTabChange: (tab: TabKey) => void;
}

const TABS: { key: TabKey; label: string }[] = [
  { key: 'overview', label: 'Tổng quan & Kết quả' },
  { key: 'demos', label: 'Tình huống Demo thật' },
];

export function Header({ activeTab, onTabChange }: HeaderProps) {
  return (
    <header className="border-b border-zinc-200 bg-white">
      <div className="mx-auto max-w-6xl px-5 pt-6 sm:px-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-950">
              Hệ thống tự phát hiện &amp; sửa lỗi ấn phẩm AI
            </h1>
            <p className="mt-1 text-sm text-zinc-600">
              Phương án A (Self-correcting creative pipeline) · Chạy thật trong Sandbox{' '}
              <a
                href="https://dream.vita.day/"
                target="_blank"
                rel="noreferrer"
                className="font-medium text-teal-700 underline underline-offset-2 hover:text-teal-800"
              >
                Vita Dream (AN-Lab)
              </a>
            </p>
          </div>
          <span className="inline-flex w-fit items-center rounded border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
            Option A · Kết quả thật từ AN-Lab
          </span>
        </div>

        <nav className="mt-5 flex gap-6 overflow-x-auto" aria-label="Điều hướng chính">
          {TABS.map((t) => {
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => onTabChange(t.key)}
                className={`shrink-0 whitespace-nowrap border-b-2 pb-3 text-sm font-semibold transition-colors ${
                  active
                    ? 'border-teal-700 text-zinc-950'
                    : 'border-transparent text-zinc-500 hover:border-zinc-300 hover:text-zinc-800'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
