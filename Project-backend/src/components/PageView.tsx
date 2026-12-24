"use client";

import { useEffect, useState } from "react";
import { normalizePage, type PageDoc } from "@/lib/cms";
import ScrollFX from "@/components/ScrollFX";
import PreviewBridge from "@/components/PreviewBridge";
import { BlockList } from "@/components/Blocks";

// An extra page made in the builder.
export default function PageView({ initial, preview }: { initial: PageDoc; preview: boolean }) {
  const [doc, setDoc] = useState(initial);
  const [embedded, setEmbedded] = useState(false);
  useEffect(() => { setEmbedded(preview && window.self !== window.top && /[?&]embed=1/.test(location.search)); }, [preview]);
  useEffect(() => setDoc(initial), [initial]);
  return (
    <main className="page-main">
      {!embedded && <ScrollFX />}
      <BlockList blocks={doc.blocks} editing={embedded} />
      {embedded && <PreviewBridge blocks={doc.blocks} onDoc={(d) => setDoc(normalizePage(d))} />}
    </main>
  );
}
