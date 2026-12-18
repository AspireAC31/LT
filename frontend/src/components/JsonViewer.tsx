import { Fragment, useMemo, useState, type ReactNode } from 'react';

const TOKEN = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?)/g;

/** Resaltado de sintaxis mínimo generando nodos React (sin dangerouslySetInnerHTML). */
function highlight(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of text.matchAll(TOKEN)) {
    const [match, str, colon, literal, num] = m;
    const start = m.index ?? 0;
    if (start > last) out.push(text.slice(last, start));
    if (str) {
      out.push(
        <Fragment key={i++}>
          <span className={colon ? 'k' : 's'}>{str}</span>
          {colon}
        </Fragment>,
      );
    } else if (literal) out.push(<span key={i++} className="l">{literal}</span>);
    else if (num) out.push(<span key={i++} className="n">{num}</span>);
    else out.push(match);
    last = start + match.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export default function JsonViewer({ value }: { value: unknown }) {
  const [copied, setCopied] = useState(false);
  const text = useMemo(() => JSON.stringify(value, null, 2), [value]);
  const nodes = useMemo(() => highlight(text), [text]);

  async function copy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="json">
      <button className="small secondary copy" onClick={copy}>
        {copied ? 'Copiado ✓' : 'Copiar'}
      </button>
      <pre>{nodes}</pre>
    </div>
  );
}
