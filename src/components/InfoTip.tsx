import React, { useState } from 'react';
import { HelpCircle } from 'lucide-react';
import { getDefinitionByTerm } from '../data/glossaryDefinitions';

interface InfoTipProps {
  term: string;
  customDefinition?: string;
  customThreshold?: string;
}

export const InfoTip: React.FC<InfoTipProps> = ({
  term,
  customDefinition,
  customThreshold,
}) => {
  const [open, setOpen] = useState(false);
  const entry = getDefinitionByTerm(term);
  const text = customDefinition ?? entry?.definition;
  const threshold = customThreshold ?? entry?.formulaOrThreshold;

  if (!text) return null;

  return (
    <span
      className="relative inline-flex items-center align-middle ml-1 no-print"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        onBlur={() => setOpen(false)}
        aria-label={`Definition: ${term}`}
        className="text-slate-400 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-slate-900 rounded-full transition-colors"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>

      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-40 w-72 p-3 bg-slate-900 text-white rounded-lg shadow-lg text-left pointer-events-none"
        >
          <span className="block text-xs font-semibold text-white">{entry?.term ?? term}</span>
          {threshold && (
            <span className="block text-[10px] font-mono text-emerald-300 mt-0.5">
              {threshold}
            </span>
          )}
          <span className="block text-[11px] text-slate-200 leading-relaxed mt-1 font-normal">
            {text}
          </span>
        </span>
      )}
    </span>
  );
};
