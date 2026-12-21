import { Download } from 'lucide-react';
import { useApp } from '../state';
import { BrandMark } from './BrandMark';

export function TopBrand() {
  const { canInstall, installApp } = useApp();

  return (
    <header className="top-brand">
      <div className="top-brand__identity">
        <BrandMark size={40} />
        <div>
          <div className="top-brand__name">拾词</div>
          <div className="top-brand__tag">Read · Listen · Remember</div>
        </div>
      </div>
      {canInstall && (
        <button className="pill-button pill-button--soft" onClick={() => void installApp()}>
          <Download size={15} />
          安装到桌面
        </button>
      )}
    </header>
  );
}
