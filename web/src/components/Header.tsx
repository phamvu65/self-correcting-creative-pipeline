export type TabKey = 'architecture' | 'validation' | 'demos';

interface HeaderProps {
  activeTab: TabKey;
  onTabChange: (tab: TabKey) => void;
}

const TABS: { key: TabKey; label: string }[] = [
  { key: 'architecture', label: 'Kiến trúc cho Vita Dream' },
  { key: 'validation', label: 'Kiểm chứng (AN-Lab)' },
  { key: 'demos', label: '5 Tình huống Demo thật' },
];

export function Header({ activeTab, onTabChange }: HeaderProps) {
  return (
    <header className="border-b border-zinc-300 bg-white">
      <div className="mx-auto max-w-5xl px-5 pt-7 sm:px-6">
        <h1 className="text-2xl font-bold leading-snug text-zinc-950 sm:text-[28px]">
          Pipeline tự phát hiện và sửa lỗi ấn phẩm AI cho Vita Dream
        </h1>
        <p className="mt-1.5 text-[15px] text-zinc-600">
          Thiết kế triển khai trên{' '}
          <a
            href="https://dream.vita.day/"
            target="_blank"
            rel="noreferrer"
            className="text-zinc-900 underline underline-offset-2 hover:text-teal-800"
          >
            dream.vita.day
          </a>{' '}
          và bằng chứng kiểm chứng trong Sandbox AN-Lab
        </p>

        <nav className="mt-5 flex gap-7 overflow-x-auto" aria-label="Điều hướng chính">
          {TABS.map((t) => {
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => onTabChange(t.key)}
                className={`shrink-0 whitespace-nowrap border-b-2 pb-2.5 text-[15px] transition-colors ${
                  active
                    ? 'border-zinc-900 font-bold text-zinc-950'
                    : 'border-transparent text-zinc-600 hover:border-zinc-400 hover:text-zinc-900'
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
