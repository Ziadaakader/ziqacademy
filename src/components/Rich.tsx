import type { ReactNode } from "react";

// Shows text from the website editor, turning {line|a few words} into an underlined phrase.
// ({scatter|word} only scatters in the "How you start" steps. Anywhere else it shows as normal text.)
export default function Rich({ text }: { text: string }) {
  const out: ReactNode[] = [];
  const re = /\{(\w+)\|([^{}]+)\}/g;
  let last = 0, m: RegExpExecArray | null, k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(m[1] === "line" ? <span key={k++} className="rich-line">{m[2]}</span> : m[2]);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}
