import { useState } from 'react';
import rawData from './data/anlab-data.json';
import type { AnLabBundle } from './types';
import { Header, type TabKey } from './components/Header';
import { ArchitectureTab } from './components/ArchitectureTab';
import { ValidationTab } from './components/ValidationTab';
import { DemoCasesTab } from './components/DemoCasesTab';

const data = rawData as unknown as AnLabBundle;

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('architecture');

  return (
    <div className="min-h-screen bg-white text-zinc-900">
      <Header activeTab={activeTab} onTabChange={setActiveTab} />

      <main className="mx-auto max-w-6xl px-5 py-8 sm:px-6">
        {activeTab === 'architecture' && <ArchitectureTab onNavigate={setActiveTab} />}
        {activeTab === 'validation' && <ValidationTab data={data} onNavigate={setActiveTab} />}
        {activeTab === 'demos' && <DemoCasesTab data={data} />}
      </main>

      <footer className="mt-12 border-t border-zinc-200 bg-zinc-50 py-6 text-center text-xs text-zinc-500">
        Option A · Self-correcting creative pipeline cho{' '}
        <a
          href="https://dream.vita.day/"
          target="_blank"
          rel="noreferrer"
          className="font-medium text-teal-700 hover:underline"
        >
          Vita Dream
        </a>{' '}
        · Kiến trúc 6 vùng + máy trạng thái điều phối + kiểm chứng Sandbox{' '}
        <code className="font-mono">AN-Lab (EVAL-S3-MAIN)</code>.
      </footer>
    </div>
  );
}
