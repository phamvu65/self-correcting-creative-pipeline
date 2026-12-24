import { useState } from 'react';
import rawData from './data/benchmark-data.json';
import type { BenchmarkBundle } from './types';
import { Header, type TabKey } from './components/Header';
import { OverviewTab } from './components/OverviewTab';
import { CaseStudiesTab } from './components/CaseStudiesTab';
import { LiveSandboxTab } from './components/LiveSandboxTab';
import { IntegrationTab } from './components/IntegrationTab';

const data = rawData as unknown as BenchmarkBundle;

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('overview');

  return (
    <div className="min-h-screen bg-white text-zinc-900">
      <Header activeTab={activeTab} onTabChange={setActiveTab} />

      <main className="mx-auto max-w-6xl px-5 py-8 sm:px-6">
        {activeTab === 'overview' && <OverviewTab data={data} onNavigate={setActiveTab} />}
        {activeTab === 'cases' && <CaseStudiesTab campaigns={data.campaigns} />}
        {activeTab === 'sandbox' && <LiveSandboxTab />}
        {activeTab === 'integration' && <IntegrationTab />}
      </main>

      <footer className="mt-12 border-t border-zinc-200 bg-zinc-50 py-6 text-center text-xs text-zinc-500">
        DreamGuard · Option A (Self-correcting creative pipeline) cho{' '}
        <a
          href="https://dream.vita.day/"
          target="_blank"
          rel="noreferrer"
          className="font-medium text-teal-700 hover:underline"
        >
          Vita Dream
        </a>{' '}
        · Toàn bộ điểm số được tính trực tiếp bởi{' '}
        <code className="font-mono text-zinc-700">pipeline/run_benchmark.py</code> trên pixel thật.
      </footer>
    </div>
  );
}
