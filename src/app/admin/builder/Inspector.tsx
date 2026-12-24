"use client";

import { useState } from "react";
import { TYPE_INFO, newCEl, type Block, type CEl } from "@/lib/cms";
import { AreaF, CheckF, ColorF, Group, ImgF, ListF, NumF, SelF, Seg, TextF, useB } from "./fields";

const ITEM = { title: "", text: "", tag: "", image: "", href: "" };
const PRICE_ITEM = { title: "Plan name", text: "what is included", tag: "$0", image: "", href: "" };

function StyleGroup({ b, base, open, setOpen }: { b: Block; base: string; open: boolean; setOpen: (v: boolean) => void }) {
  const noBox = b.type === "spacer" || b.type === "divider";
  const s = `${base}.style`;
  return (
    <Group title="Look and layout" open={open} onToggle={() => setOpen(!open)}>
      {!noBox && <ColorF label="Background" path={`${s}.bg`} none="theme" />}
      {!noBox && <ColorF label="Text colour" path={`${s}.color`} none="auto" />}
      {!noBox && <ImgF label="Background photo" path={`${s}.bgImage`} />}
      {!noBox && <NumF label="Darken photo" path={`${s}.overlay`} min={0} max={90} unit="%" />}
      <SelF label="Content width" path={`${s}.width`} options={[["narrow", "Narrow (reading)"], ["normal", "Normal"], ["wide", "Wide"], ["full", "Edge to edge"]]} />
      {!noBox && <CheckF label="Show as a rounded panel" path={`${s}.panel`} />}
      {!noBox && b.style.panel && <NumF label="Corner radius" path={`${s}.radius`} min={0} max={100} unit="px" />}
      <NumF label="Space above and below" path={`${s}.padY`} min={0} max={320} unit="px" />
      {!noBox && <Seg label="Text alignment" path={`${s}.align`} options={[["left", "Left"], ["center", "Centre"], ["right", "Right"]]} />}
      <SelF label="Entrance" path={`${s}.anim`} options={[["none", "None"], ["rise", "Rise"], ["fade", "Fade"], ["zoom", "Zoom"], ["blur", "Focus"], ["slide", "Slide in"]]} />
      <SelF label="Show on" path={`${s}.hide`} options={[["none", "Phones and computers"], ["mobile", "Computers only"], ["desktop", "Phones only"]]} />
      <TextF label="Anchor name" path={`${s}.anchor`} max={40} hint="Link to this block from the menu or a button with /#name. Letters, numbers and dashes." />
    </Group>
  );
}

export function BlockInspector({ idx, b, onDuplicate, onDelete }: { idx: number; b: Block; onDuplicate: () => void; onDelete: () => void }) {
  const base = `blocks.${idx}`, p = `${base}.p`;
  const [g, setG] = useState({ content: true, style: false, els: true });
  const bld = useB();
  return (
    <div className="insp">
      <div className="insp-h">
        <b>{TYPE_INFO[b.type].label}</b>
        <span>
          <button type="button" onClick={onDuplicate}>Duplicate</button>
          <button type="button" className="danger" onClick={onDelete}>Delete</button>
        </span>
      </div>
      <Group title="Content" open={g.content} onToggle={() => setG({ ...g, content: !g.content })}>
        {b.type === "hero" && (<>
          <TextF label="Small line above" path={`${p}.eyebrow`} />
          <TextF label="Headline" path={`${p}.title`} />
          <AreaF label="Text" path={`${p}.text`} />
          <NumF label="Headline size (0 = automatic)" path={`${p}.size`} min={0} max={160} unit="px" />
          <TextF label="Button 1 text" path={`${p}.btn1Label`} />
          <TextF label="Button 1 link" path={`${p}.btn1Href`} list />
          <TextF label="Button 2 text" path={`${p}.btn2Label`} />
          <TextF label="Button 2 link" path={`${p}.btn2Href`} list />
          <ImgF label="Picture on the side" path={`${p}.image`} />
        </>)}
        {b.type === "heading" && (<>
          <TextF label="Heading" path={`${p}.text`} />
          <Seg label="Level" path={`${p}.level`} options={[[1, "Big"], [2, "Medium"], [3, "Small"]]} />
          <NumF label="Size (0 = automatic)" path={`${p}.size`} min={0} max={160} unit="px" />
        </>)}
        {b.type === "text" && (<>
          <AreaF label="Text" path={`${p}.text`} rows={8} hint="Blank line = new paragraph. Start lines with - for bullets. **bold**, *italic*, [link text](/tutors)" />
          <NumF label="Size (0 = automatic)" path={`${p}.size`} min={0} max={80} unit="px" />
        </>)}
        {b.type === "image" && (<>
          <ImgF label="Image" path={`${p}.src`} />
          <TextF label="Describe it (for screen readers)" path={`${p}.alt`} />
          <TextF label="Caption" path={`${p}.caption`} />
          <TextF label="Link when clicked" path={`${p}.href`} list />
          <SelF label="Shape" path={`${p}.ratio`} options={[["auto", "Natural"], ["16/9", "Wide 16:9"], ["4/3", "4:3"], ["1/1", "Square"], ["3/4", "Portrait"]]} />
          <SelF label="Fit inside the shape" path={`${p}.fit`} options={[["cover", "Fill (crop)"], ["contain", "Show all"]]} />
          <NumF label="Maximum width (0 = full)" path={`${p}.maxW`} min={0} max={1600} unit="px" />
        </>)}
        {b.type === "button" && (<>
          <TextF label="Button text" path={`${p}.label`} />
          <TextF label="Link" path={`${p}.href`} list />
          <Seg label="Style" path={`${p}.variant`} options={[["light", "Yellow"], ["solid", "Blue"], ["ghost", "Outline"]]} />
          <NumF label="Text size" path={`${p}.size`} min={12} max={40} unit="px" />
        </>)}
        {b.type === "cards" && (<>
          <TextF label="Heading" path={`${p}.heading`} />
          <AreaF label="Intro" path={`${p}.intro`} rows={2} />
          <SelF label="Kind" path={`${p}.variant`} options={[["card", "Cards"], ["price", "Pricing"], ["step", "Numbered steps"], ["photo", "Cards with photo"], ["plain", "Plain columns"]]} />
          <Seg label="Columns" path={`${p}.cols`} options={[[1, "1"], [2, "2"], [3, "3"], [4, "4"]]} />
          <ListF label="Items" path={`${p}.items`} make={() => (b.p.variant === "price" ? PRICE_ITEM : { ...ITEM, title: "New card", text: "Describe it." })} max={24}
            titleOf={(i) => b.p.items[i]?.title}
            render={(i) => (<>
              <TextF label={b.p.variant === "price" ? "Plan name" : "Title"} path={`${p}.items.${i}.title`} />
              {b.p.variant === "price" && <TextF label="Price" path={`${p}.items.${i}.tag`} />}
              <AreaF label={b.p.variant === "price" ? "Details" : "Text"} path={`${p}.items.${i}.text`} rows={3} />
              {b.p.variant !== "price" && b.p.variant !== "step" && <TextF label="Small label" path={`${p}.items.${i}.tag`} />}
              {b.p.variant === "photo" && <ImgF label="Photo" path={`${p}.items.${i}.image`} />}
              <TextF label="Link (optional)" path={`${p}.items.${i}.href`} list />
            </>)} />
        </>)}
        {b.type === "stats" && (<>
          <TextF label="Heading (optional)" path={`${p}.heading`} />
          <ListF label="Numbers" path={`${p}.items`} make={() => ({ ...ITEM, title: "100", text: "Label" })} max={8} titleOf={(i) => `${b.p.items[i]?.title} ${b.p.items[i]?.text}`}
            render={(i) => (<><TextF label="Number" path={`${p}.items.${i}.title`} /><TextF label="Label" path={`${p}.items.${i}.text`} /></>)} />
        </>)}
        {b.type === "faq" && (<>
          <TextF label="Heading" path={`${p}.heading`} />
          <ListF label="Questions" path={`${p}.items`} make={() => ({ ...ITEM, title: "New question?", text: "Answer." })} max={30} titleOf={(i) => b.p.items[i]?.title}
            render={(i) => (<><TextF label="Question" path={`${p}.items.${i}.title`} /><AreaF label="Answer" path={`${p}.items.${i}.text`} rows={3} /></>)} />
        </>)}
        {b.type === "cta" && (<>
          <TextF label="Headline" path={`${p}.title`} />
          <AreaF label="Text" path={`${p}.text`} rows={3} />
          <TextF label="Button 1 text" path={`${p}.btn1Label`} />
          <TextF label="Button 1 link" path={`${p}.btn1Href`} list />
          <TextF label="Button 2 text" path={`${p}.btn2Label`} />
          <TextF label="Button 2 link" path={`${p}.btn2Href`} list />
        </>)}
        {b.type === "video" && (<>
          <TextF label="Video link" path={`${p}.url`} hint="YouTube, Vimeo, or a link ending in .mp4" />
          <SelF label="Shape" path={`${p}.ratio`} options={[["16/9", "Wide 16:9"], ["4/3", "4:3"], ["1/1", "Square"], ["9/16", "Tall (phone)"]]} />
          <TextF label="Caption" path={`${p}.caption`} />
        </>)}
        {b.type === "spacer" && <NumF label="Height" path={`${p}.height`} min={0} max={600} unit="px" />}
        {b.type === "divider" && <small className="fd-h">A thin line. Change the space above and below under “Look and layout”.</small>}
        {b.type === "html" && <AreaF label="HTML" path={`${p}.html`} rows={10} hint="Your own code. Scripts are removed for safety." />}
        {b.type === "canvas" && (<>
          <NumF label="Artboard height" path={`${p}.h`} min={120} max={3000} step={10} unit="units" hint="The artboard is 1200 units wide and scales to fit the screen." />
          <SelF label="On phones" path={`${p}.mobile`} options={[["stack", "Stack in reading order"], ["scale", "Shrink the whole design"]]} />
        </>)}
      </Group>
      {b.type === "canvas" && <CanvasLayers idx={idx} b={b} open={g.els} setOpen={(v) => setG({ ...g, els: v })} />}
      <StyleGroup b={b} base={base} open={g.style} setOpen={(v) => setG({ ...g, style: v })} />
    </div>
  );
}

// layers of the free canvas, also used to add things
function CanvasLayers({ idx, b, open, setOpen }: { idx: number; b: Block; open: boolean; setOpen: (v: boolean) => void }) {
  const bld = useB();
  const els = b.p.els as CEl[];
  const path = `blocks.${idx}.p.els`;
  const add = (kind: CEl["kind"]) => bld.arr(path, (a) => { const n = a.length; a.push(newCEl(kind, { x: 80 + (n % 8) * 24, y: 80 + (n % 8) * 24 })); window.dispatchEvent(new CustomEvent("bd:select-el", { detail: { block: b.id, index: a.length - 1 } })); });
  const sel = (i: number) => window.dispatchEvent(new CustomEvent("bd:select-el", { detail: { block: b.id, index: i } }));
  return (
    <Group title="Things on the canvas" open={open} onToggle={() => setOpen(!open)}>
      <div className="addrow">
        <button type="button" onClick={() => add("text")}>+ Text</button>
        <button type="button" onClick={() => add("image")}>+ Image</button>
        <button type="button" onClick={() => add("shape")}>+ Shape</button>
        <button type="button" onClick={() => add("button")}>+ Button</button>
      </div>
      <div className="layers sm">
        {[...els].reverse().map((e, ri) => {
          const i = els.length - 1 - ri;
          return (
            <div key={e.id} className="layer">
              <button type="button" className="ly-t" onClick={() => sel(i)}>
                <span className={"kind k-" + e.kind}>{e.kind[0].toUpperCase()}</span>{e.name || (e.kind === "text" || e.kind === "button" ? e.text.slice(0, 22) : e.kind)}
              </button>
              <button type="button" title={e.hidden ? "Show" : "Hide"} onClick={() => bld.set(`${path}.${i}.hidden`, !e.hidden)}>{e.hidden ? "◌" : "●"}</button>
              <button type="button" title={e.locked ? "Unlock" : "Lock"} onClick={() => bld.set(`${path}.${i}.locked`, !e.locked)}>{e.locked ? "🔒︎" : "🔓︎"}</button>
              <button type="button" title="Bring forward" disabled={i === els.length - 1} onClick={() => bld.arr(path, (a) => { const [x] = a.splice(i, 1); a.splice(i + 1, 0, x); })}>↑</button>
              <button type="button" title="Send back" disabled={i === 0} onClick={() => bld.arr(path, (a) => { const [x] = a.splice(i, 1); a.splice(i - 1, 0, x); })}>↓</button>
            </div>
          );
        })}
      </div>
    </Group>
  );
}

export function ElInspector({ idx, ei, e, onBack, onDuplicate, onDelete }: { idx: number; ei: number; e: CEl; onBack: () => void; onDuplicate: () => void; onDelete: () => void }) {
  const bld = useB();
  const p = `blocks.${idx}.p.els.${ei}`;
  const [g, setG] = useState({ content: true, type: true, pos: true, look: true, motion: false });
  const H = (bld.doc as { blocks: Block[] }).blocks[idx].p.h as number;
  const place = (patch: Partial<CEl>) => Object.entries(patch).forEach(([k, v]) => bld.set(`${p}.${k}`, v));
  const alignTo = (h: "l" | "c" | "r" | "t" | "m" | "b") => {
    if (h === "l") place({ x: 0 }); if (h === "c") place({ x: Math.round((1200 - e.w) / 2) }); if (h === "r") place({ x: 1200 - e.w });
    if (h === "t") place({ y: 0 }); if (h === "m") place({ y: Math.round((H - e.h) / 2) }); if (h === "b") place({ y: H - e.h });
  };
  return (
    <div className="insp">
      <div className="insp-h">
        <b><button type="button" className="back" onClick={onBack}>‹ Canvas</button> {e.kind[0].toUpperCase() + e.kind.slice(1)}</b>
        <span><button type="button" onClick={onDuplicate}>Duplicate</button><button type="button" className="danger" onClick={onDelete}>Delete</button></span>
      </div>
      <TextF label="Layer name" path={`${p}.name`} placeholder={e.kind} />
      <Group title={e.kind === "image" ? "Picture" : "Content"} open={g.content} onToggle={() => setG({ ...g, content: !g.content })}>
        {(e.kind === "text" || e.kind === "button") && <AreaF label={e.kind === "button" ? "Button text" : "Text"} path={`${p}.text`} rows={e.kind === "button" ? 1 : 4} />}
        {e.kind === "button" && <TextF label="Link" path={`${p}.href`} list />}
        {e.kind === "image" && (<>
          <ImgF label="Image" path={`${p}.src`} />
          <Seg label="Fit" path={`${p}.fit`} options={[["cover", "Fill"], ["contain", "Show all"]]} />
        </>)}
        {e.kind === "shape" && <Seg label="Shape" path={`${p}.shape`} options={[["rect", "Rectangle"], ["ellipse", "Circle"]]} />}
      </Group>
      <Group title="Position and size" open={g.pos} onToggle={() => setG({ ...g, pos: !g.pos })}>
        <div className="grid2">
          <NumF label="X" path={`${p}.x`} min={-2000} max={4000} slider={false} />
          <NumF label="Y" path={`${p}.y`} min={-2000} max={6000} slider={false} />
          <NumF label="Width" path={`${p}.w`} min={4} max={4000} slider={false} />
          <NumF label="Height" path={`${p}.h`} min={4} max={4000} slider={false} />
        </div>
        <NumF label="Rotate" path={`${p}.rot`} min={-180} max={180} unit="°" />
        <div className="fd"><span className="fd-l">Align on the artboard</span>
          <div className="addrow">
            <button type="button" onClick={() => alignTo("l")}>Left</button><button type="button" onClick={() => alignTo("c")}>Centre</button><button type="button" onClick={() => alignTo("r")}>Right</button>
            <button type="button" onClick={() => alignTo("t")}>Top</button><button type="button" onClick={() => alignTo("m")}>Middle</button><button type="button" onClick={() => alignTo("b")}>Bottom</button>
          </div>
        </div>
      </Group>
      {(e.kind === "text" || e.kind === "button") && (
        <Group title="Type" open={g.type} onToggle={() => setG({ ...g, type: !g.type })}>
          <Seg label="Font" path={`${p}.font`} options={[["display", "Headline"], ["body", "Body"]]} />
          <NumF label="Size" path={`${p}.fs`} min={8} max={400} unit="units" />
          <SelF label="Weight" path={`${p}.fw`} options={[[400, "Regular"], [500, "Medium"], [600, "Semibold"], [700, "Bold"]]} />
          <ColorF label="Colour" path={`${p}.color`} />
          <Seg label="Align" path={`${p}.align`} options={[["left", "Left"], ["center", "Centre"], ["right", "Right"]]} />
          <NumF label="Line height" path={`${p}.lh`} min={0.7} max={2.5} step={0.05} />
          <NumF label="Letter spacing" path={`${p}.ls`} min={-5} max={30} step={0.5} />
        </Group>
      )}
      <Group title="Fill and border" open={g.look} onToggle={() => setG({ ...g, look: !g.look })}>
        <ColorF label={e.kind === "shape" ? "Fill" : "Background"} path={`${p}.bg`} none="none" />
        <NumF label="Corner radius" path={`${p}.radius`} min={0} max={600} unit="units" />
        <NumF label="Border" path={`${p}.bw`} min={0} max={30} unit="units" />
        {e.bw > 0 && <ColorF label="Border colour" path={`${p}.bc`} />}
        <NumF label="Opacity" path={`${p}.op`} min={0} max={1} step={0.05} />
        <CheckF label="Drop shadow" path={`${p}.shadow`} />
      </Group>
      <Group title="Motion" open={g.motion} onToggle={() => setG({ ...g, motion: !g.motion })}>
        <SelF label="Entrance" path={`${p}.anim`} options={[["none", "None"], ["rise", "Rise"], ["fade", "Fade"], ["zoom", "Zoom"]]} />
      </Group>
    </div>
  );
}
