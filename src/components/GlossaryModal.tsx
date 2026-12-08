import React, { useMemo, useState } from 'react';
import { BookOpen, Search, X } from 'lucide-react';
import { GLOSSARY_DEFINITIONS, GlossaryEntry } from '../data/glossaryDefinitions';

interface GlossaryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type CategoryFilter = 'All' | GlossaryEntry['category'];

export const GlossaryModal: React.FC<GlossaryModalProps> = ({ isOpen, onClose }) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('All');

  const filtered = useMemo(() => {
    return GLOSSARY_DEFINITIONS.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      return (
        item.term.toLowerCase().includes(q) ||
        item.definition.toLowerCase().includes(q) ||
        (item.formulaOrThreshold?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [query, category]);

  if (!isOpen) return null;

  const categories: CategoryFilter[] = [
    'All',
    'QA & Data Engineering',
    'Meridian & Econometrics',
    'Budget & Governance',
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="glossary-modal-title"
    >
      <div className="w-full max-w-3xl bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-4 h-4 text-slate-700" />
            <div>
              <h2 id="glossary-modal-title" className="text-base font-semibold text-slate-900">
                Meridian &amp; QA Metric Definitions
              </h2>
              <p className="text-xs text-slate-500">
                Reference formulas, thresholds, and domain definitions for Spark Foundry &amp; NorthPeak Outdoor Co.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close definitions"
            className="p-2 text-slate-400 hover:text-slate-700 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search metrics, formulas, or QA terms..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-2 focus:outline-slate-900"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  category === cat
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat === 'QA & Data Engineering'
                  ? 'Pre-Flight QA'
                  : cat === 'Meridian & Econometrics'
                    ? 'Meridian'
                    : cat === 'Budget & Governance'
                      ? 'Budget & Governance'
                      : 'All'}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 overflow-y-auto divide-y divide-slate-200">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No definitions match &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filtered.map((item) => (
              <div key={item.term} className="py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">{item.term}</h3>
                  <span className="text-xs text-slate-500">{item.category}</span>
                </div>
                {item.formulaOrThreshold && (
                  <div className="text-xs font-mono text-emerald-700 mt-1">
                    {item.formulaOrThreshold}
                  </div>
                )}
                <p className="text-xs text-slate-600 leading-relaxed mt-1.5">
                  {item.definition}
                </p>
              </div>
            ))
          )}
        </div>

        <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <span>Showing {filtered.length} of {GLOSSARY_DEFINITIONS.length} definitions</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
