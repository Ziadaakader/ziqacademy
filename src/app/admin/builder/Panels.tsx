"use client";

import { useState } from "react";
import { DEFAULT_THEME, PAGE_SLUG, RESERVED_SLUGS, slugify } from "@/lib/cms";
import { AreaF, CheckF, ColorF, Group, ImgF, ListF, NumF, TextF, useB } from "./fields";

export type Scene = (n: number) => void;

// Every piece of text and colour in the animated story. Click text in the preview to jump straight to its box here.
export function StoryPanel({ go, openGroups, setOpenGroups }: { go: Scene; openGroups: Record<string, boolean>; setOpenGroups: (g: Record<string, boolean>) => void }) {
  const b = useB();
  const doc = b.doc as { subjects: { name: string }[]; steps: { title: string }[]; prices: { name: string }[]; tutor: { chips: string[] }; faq: { q: string }[] };
  const O = (k: string) => openGroups[k] ?? false;
  const T = (k: string) => () => setOpenGroups({ ...openGroups, [k]: !O(k) });
  const scene = (n: number, label: string) => <button type="button" className="mini" onClick={() => go(n)}>{label}</button>;
  return (
    <div className="panel-body">
      <p className="tip">Click any text in the preview to edit it here. Use the scene buttons to jump the preview to that part of the story.</p>
      <Group title="Opening" open={O("hero")} onToggle={T("hero")} right={scene(0, "Show")}>
        <TextF label="Small line" path="hero.eyebrow" />
        <AreaF label="Headline" path="hero.title" rows={2} />
        <AreaF label="Text" path="hero.sub" rows={4} />
        <TextF label="Note under the buttons" path="hero.note" />
        <TextF label="Button 1 text" path="hero.cta1Label" />
        <TextF label="Button 1 link" path="hero.cta1Href" list />
        <TextF label="Button 2 text" path="hero.cta2Label" hint="Scrolls to your tutor" />
        <TextF label="Scroll hint" path="hero.cue" />
      </Group>
      <Group title="The problem, the fix, the rebuild" open={O("caps")} onToggle={T("caps")} right={scene(1, "Show")}>
        <p className="tip">Wrap a word like {"{scatter|step}"} so its letters scatter, or {"{line|rebuild}"} to underline it.</p>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="mini-card">
            <b>{["Scene 2", "Scene 3", "Scene 4", "Subjects"][i]}</b>
            <AreaF label="Headline" path={`caps.${i}.t`} rows={2} />
            <AreaF label="Line under it" path={`caps.${i}.s`} rows={2} />
            <CheckF label="Align left (otherwise centred)" path={`caps.${i}.left`} />
          </div>
        ))}
      </Group>
      <Group title="Subjects" open={O("subjects")} onToggle={T("subjects")} right={scene(4, "Show")}>
        <ListF label="Subjects (up to 10)" path="subjects" max={10} make={() => ({ tag: "SL", name: "New subject", text: "What you cover." })} titleOf={(i) => doc.subjects[i]?.name}
          render={(i) => (<><TextF label="Name" path={`subjects.${i}.name`} /><TextF label="Level tag" path={`subjects.${i}.tag`} /><AreaF label="What you cover" path={`subjects.${i}.text`} rows={3} /></>)} />
      </Group>
      <Group title="Your results and photo" open={O("results")} onToggle={T("results")} right={scene(5, "Show")}>
        <NumF label="IB score" path="results.ibas" min={0} max={45} step={0.25} allowNull hint="Quarter points, like 44.75" />
        <NumF label="ATAR equivalent" path="results.atar" min={0} max={99.95} step={0.05} allowNull hint="Shown without a trailing zero, like 99.8" />
        <TextF label="Label for the IB score" path="labels.ib" />
        <TextF label="Label for the ATAR" path="labels.atar" />
        <ImgF label="Your photo" path="tutor.photoUrl" />
      </Group>
      <Group title="About you" open={O("tutor")} onToggle={T("tutor")} right={scene(5, "Show")}>
        <TextF label="Heading" path="tutor.heading" />
        <AreaF label="Bio" path="tutor.bio" rows={6} />
        <TextF label="School" path="tutor.school" />
        <ListF label="Subjects you teach (chips)" path="tutor.chips" max={20} make={() => "New subject"} titleOf={(i) => doc.tutor.chips[i]}
          render={(i) => <TextF label="Chip text" path={`tutor.chips.${i}`} />} />
      </Group>
      <Group title="How you start" open={O("steps")} onToggle={T("steps")} right={scene(6, "Show")}>
        <ListF label="Steps (up to 6)" path="steps" max={6} make={() => ({ title: "New step", text: "What happens." })} titleOf={(i) => doc.steps[i]?.title}
          render={(i) => (<><TextF label="Title" path={`steps.${i}.title`} /><AreaF label="Text" path={`steps.${i}.text`} rows={3} /></>)} />
      </Group>
      <Group title="Pricing" open={O("prices")} onToggle={T("prices")} right={scene(7, "Show")}>
        <AreaF label="Line above the prices" path="pricingIntro" rows={2} hint="Wrap a few words like {line|per lesson} to underline them" />
        <ListF label="Prices (up to 4)" path="prices" max={4} make={() => ({ name: "New plan", price: "$0", sub: "per hour" })} titleOf={(i) => doc.prices[i]?.name}
          render={(i) => (<><TextF label="Name" path={`prices.${i}.name`} /><TextF label="Price" path={`prices.${i}.price`} hint="Numbers count up as it appears" /><TextF label="Small print" path={`prices.${i}.sub`} /></>)} />
      </Group>
      <Group title="Questions chat (bottom right, Cmd+K)" open={O("faq")} onToggle={T("faq")}>
        <ListF label="Questions and answers" path="faq" max={30} make={() => ({ q: "New question?", a: "The answer." })} titleOf={(i) => doc.faq[i]?.q}
          render={(i) => (<><TextF label="Question" path={`faq.${i}.q`} /><AreaF label="Answer" path={`faq.${i}.a`} rows={3} /></>)} />
      </Group>
      <Group title="Closing" open={O("closing")} onToggle={T("closing")} right={scene(8, "Show")}>
        <TextF label="Big link text" path="cta.title" />
        <AreaF label="Text above it" path="cta.text" rows={2} />
        <AreaF label="Last line" path="endnote" rows={2} hint="{time} becomes the current time in Melbourne" />
      </Group>
    </div>
  );
}

export function SitePanel() {
  const b = useB();
  const d = b.doc as { nav: { label: string }[] };
  const [open, setOpen] = useState<Record<string, boolean>>({ nav: true });
  const T = (k: string) => () => setOpen({ ...open, [k]: !open[k] });
  return (
    <div className="panel-body">
      <Group title="Menu at the top" open={!!open.nav} onToggle={T("nav")}>
        <p className="tip">Links to /#subjects, /#tutor, /#how, /#pricing and /#contact scroll to the matching part of the story. Any block with an anchor name can be linked too.</p>
        <ListF label="Links (up to 10)" path="nav" max={10} make={() => ({ label: "New link", href: "/", arrow: false })} titleOf={(i) => d.nav[i]?.label}
          render={(i) => (<><TextF label="Text" path={`nav.${i}.label`} /><TextF label="Goes to" path={`nav.${i}.href`} list /><CheckF label="Show a small arrow" path={`nav.${i}.arrow`} /></>)} />
      </Group>
      <Group title="Colours" open={!!open.theme} onToggle={T("theme")} right={<button type="button" className="mini" onClick={() => Object.entries(DEFAULT_THEME).forEach(([k, v]) => b.set(`theme.${k}`, v))}>Reset</button>}>
        <ColorF label="Page background" path="theme.bg" />
        <ColorF label="Blue (story and buttons)" path="theme.blue" />
        <ColorF label="Accent (yellow)" path="theme.accent" />
        <ColorF label="Closing page" path="theme.paper" />
      </Group>
      <Group title="Home page style" open={!!open.home} onToggle={T("home")}>
        <CheckF label="Use the animated story" path="storyOn" hint="Off shows plain sections instead. Phones with reduced motion always get the plain version." />
      </Group>
      <Group title="Footer and search results" open={!!open.seo} onToggle={T("seo")}>
        <TextF label="Footer line" path="site.footer" />
        <TextF label="Browser tab title" path="site.title" />
        <AreaF label="Description for Google" path="site.description" rows={3} />
      </Group>
    </div>
  );
}

export type PageRow = { slug: string; title: string; published: boolean; draftDiffers: boolean };
export function PagesPanel({ pages, current, onOpen, onCreate, onDelete }: { pages: PageRow[]; current: string; onOpen: (key: string) => void; onCreate: (title: string, slug: string) => Promise<string | null>; onDelete: (slug: string) => void }) {
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [touched, setTouched] = useState(false);
  const [err, setErr] = useState("");
  const [confirm, setConfirm] = useState("");
  const addr = touched ? slug : slugify(title);
  const bad = addr && (!PAGE_SLUG.test(addr) || RESERVED_SLUGS.includes(addr));
  return (
    <div className="panel-body">
      <div className="pg-list">
        <button type="button" className={"pg" + (current === "home" ? " on" : "")} onClick={() => onOpen("home")}><b>Home</b><small>/</small></button>
        {pages.map((p) => (
          <div key={p.slug} className={"pg" + (current === "page:" + p.slug ? " on" : "")}>
            <button type="button" className="pg-main" onClick={() => onOpen("page:" + p.slug)}>
              <b>{p.title}</b><small>/p/{p.slug} · {p.published ? (p.draftDiffers ? "live, edits waiting" : "live") : "draft only"}</small>
            </button>
            {p.published && <a href={`/p/${p.slug}`} target="_blank" rel="noreferrer" title="Open the live page">↗</a>}
            {confirm === p.slug
              ? <button type="button" className="danger" onClick={() => { onDelete(p.slug); setConfirm(""); }}>Really delete</button>
              : <button type="button" title="Delete page" onClick={() => setConfirm(p.slug)}>×</button>}
          </div>
        ))}
      </div>
      <div className="mini-card">
        <b>New page</b>
        <label className="fd"><span className="fd-l">Page title</span><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Study tips" /></label>
        <label className="fd"><span className="fd-l">Address</span><input value={addr} onChange={(e) => { setTouched(true); setSlug(slugify(e.target.value)); }} placeholder="study-tips" /><small className="fd-h">Visitors will see /p/{addr || "address"}</small></label>
        {(bad || err) && <small className="err">{err || "Use letters, numbers and dashes, not a reserved word."}</small>}
        <button type="button" className="primary" disabled={!title.trim() || !addr || !!bad} onClick={async () => { setErr(""); const e = await onCreate(title.trim(), addr); if (e) setErr(e); else { setTitle(""); setSlug(""); setTouched(false); } }}>Create page</button>
      </div>
    </div>
  );
}
