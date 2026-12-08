import React from 'react';

interface MarkdownViewProps {
  content: string;
}

function renderInlineFormatting(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const MarkdownView: React.FC<MarkdownViewProps> = ({ content }) => {
  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];
  let listBuffer: string[] = [];

  const flushList = (keyPrefix: string) => {
    if (listBuffer.length === 0) return;
    elements.push(
      <ul key={`${keyPrefix}-ul`} className="list-disc pl-5 space-y-1.5 text-sm text-slate-700 leading-relaxed">
        {listBuffer.map((item, idx) => (
          <li key={idx}>{renderInlineFormatting(item)}</li>
        ))}
      </ul>
    );
    listBuffer = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(`line-${idx}`);
      return;
    }

    if (line.startsWith('### ')) {
      flushList(`line-${idx}`);
      elements.push(
        <h4 key={`h4-${idx}`} className="text-sm font-semibold text-slate-900 pt-2">
          {renderInlineFormatting(line.slice(4))}
        </h4>
      );
    } else if (line.startsWith('## ')) {
      flushList(`line-${idx}`);
      elements.push(
        <h3 key={`h3-${idx}`} className="text-base font-semibold text-slate-900 pt-3">
          {renderInlineFormatting(line.slice(3))}
        </h3>
      );
    } else if (line.startsWith('# ')) {
      flushList(`line-${idx}`);
      elements.push(
        <h2 key={`h2-${idx}`} className="text-lg font-semibold text-slate-900 pt-2">
          {renderInlineFormatting(line.slice(2))}
        </h2>
      );
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      listBuffer.push(line.slice(2));
    } else {
      flushList(`line-${idx}`);
      elements.push(
        <p key={`p-${idx}`} className="text-sm text-slate-700 leading-relaxed">
          {renderInlineFormatting(line)}
        </p>
      );
    }
  });

  flushList('end');

  return <div className="space-y-3">{elements}</div>;
};
