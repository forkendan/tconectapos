import React from 'react';
import { ArrowLeft } from 'lucide-react';

interface ModuleHeaderProps {
  title: string;
  onBack: () => void;
  rightAction?: React.ReactNode;
}

export const ModuleHeader: React.FC<ModuleHeaderProps> = ({
  title,
  onBack,
  rightAction,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/90">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 min-h-[44px] px-3 -ml-2 rounded-xl text-sm font-semibold text-[#051b7f] hover:bg-slate-100 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
          aria-label="Regresar"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Regresar</span>
        </button>

        <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate text-center">
          {title}
        </h1>

        <div className="flex items-center justify-end shrink-0 min-w-[44px]">
          {rightAction}
        </div>
      </div>
    </header>
  );
};
