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

      <main className="mx-auto max-w-5xl px-5 py-8 pb-16 sm:px-6">
        {activeTab === 'architecture' && <ArchitectureTab />}
        {activeTab === 'validation' && <ValidationTab data={data} />}
        {activeTab === 'demos' && <DemoCasesTab data={data} />}
      </main>
    </div>
  );
}
