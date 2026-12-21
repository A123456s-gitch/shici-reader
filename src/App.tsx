import { Check } from 'lucide-react';
import { BottomNav } from './components/BottomNav';
import { HomeScreen } from './components/HomeScreen';
import { ReaderScreen } from './components/ReaderScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { VocabScreen } from './components/VocabScreen';
import { useApp } from './state';

export default function App() {
  const { activeArticle, activeTab, toast } = useApp();

  return (
    <div className="app">
      <div className="app-frame">
        {activeArticle ? (
          <ReaderScreen key={activeArticle.id} article={activeArticle} />
        ) : (
          <>
            <main className="screen" key={activeTab}>
              {activeTab === 'home' && <HomeScreen />}
              {activeTab === 'vocab' && <VocabScreen />}
              {activeTab === 'settings' && <SettingsScreen />}
            </main>
            <BottomNav />
          </>
        )}
      </div>

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <Check size={15} />
          {toast}
        </div>
      )}
    </div>
  );
}
