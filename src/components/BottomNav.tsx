import { Bookmark, BookOpen, Settings } from 'lucide-react';
import { useApp, type TabKey } from '../state';

const ITEMS: Array<{
  key: TabKey;
  label: string;
  icon: typeof BookOpen;
}> = [
  { key: 'home', label: '书架', icon: BookOpen },
  { key: 'vocab', label: '生词本', icon: Bookmark },
  { key: 'settings', label: '设置', icon: Settings },
];

export function BottomNav() {
  const { activeTab, setActiveTab, vocab, sentences } = useApp();
  const collected = vocab.length + sentences.length;

  return (
    <nav className="bottom-nav" aria-label="主导航">
      <div className="bottom-nav__inner">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.key;
          return (
            <button
              key={item.key}
              className={`nav-item${active ? ' is-active' : ''}`}
              onClick={() => setActiveTab(item.key)}
              aria-current={active ? 'page' : undefined}
            >
              <span className="nav-item__icon">
                <Icon size={21} strokeWidth={active ? 2.2 : 1.8} />
                {item.key === 'vocab' && collected > 0 && (
                  <span className="nav-item__badge">{collected > 99 ? '99+' : collected}</span>
                )}
              </span>
              <span className="nav-item__label">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
