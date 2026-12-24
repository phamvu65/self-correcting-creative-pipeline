import { useState } from 'react';
import rawData from './data/anlab-data.json';
import type { AnLabBundle } from './types';
import { Header, type TabKey } from './components/Header';
import { OverviewTab } from './components/OverviewTab';
import { DemoCasesTab } from './components/DemoCasesTab';

const data = rawData as unknown as AnLabBundle;

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('overview');

  return (
    <div className="min-h-screen bg-white text-zinc-900">
      <Header activeTab={activeTab} onTabChange={setActiveTab} />

      <main className="mx-auto max-w-6xl px-5 py-8 sm:px-6">
        {activeTab === 'overview' && <OverviewTab data={data} onNavigate={setActiveTab} />}
        {activeTab === 'demos' && <DemoCasesTab data={data} />}
      </main>

      <footer className="mt-12 border-t border-zinc-200 bg-zinc-50 py-6 text-center text-xs text-zinc-500">
        Option A · Self-correcting creative pipeline · Kết quả &amp; ảnh demo xuất trực tiếp từ
        phiên Sandbox <strong className="font-semibold text-zinc-700">AN-Lab / Vita Dream</strong> (
        <code className="font-mono">EVAL-S3-MAIN</code>).
      </footer>
    </div>
  );
}
