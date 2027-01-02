"use client";

import { ibLabel } from "@/lib/subjectmatch";
import Rich from "@/components/Rich";
import { useEffect, useState } from "react";
import Link from "next/link";
import { normalize, fmtNum, type SiteContent } from "@/lib/cms";
import HeroPin from "@/components/HeroPin";
import ScrollFX from "@/components/ScrollFX";
import Graph from "@/components/Graph";
import StoryHome from "@/components/StoryHome";
import PreviewBridge from "@/components/PreviewBridge";
import Lnk from "@/components/Lnk";
import { BlockList } from "@/components/Blocks";

const d = (n: number) => ({ ["--d" as string]: n });

// The whole home page. Inside the builder's preview it also listens for edits and applies them as you type.
export default function HomeView({ initial, email, phone, preview }: { initial: SiteContent; email?: string; phone?: string; preview: boolean }) {
  const [c, setC] = useState(initial);
  const [embedded, setEmbedded] = useState(false);
  useEffect(() => { setEmbedded(preview && window.self !== window.top && /[?&]embed=1/.test(location.search)); }, [preview]);
  useEffect(() => setC(initial), [initial]);

  const ib = c.results.ibas, atar = c.results.atar;
  return (
    <main>
      {!embedded && <ScrollFX />}
      <noscript>
        <style>{`.story-wrap{display:none!important}.classic{display:block!important}`}</style>
      </noscript>
      {!c.storyOn && <style>{`.story-wrap{display:none!important}.classic{display:block!important}`}</style>}
      <StoryHome c={c} ib={ib} atar={atar} email={email} phone={phone} allowEmbed={embedded} />

      {/* Plain version: shown when the story is switched off, for visitors who prefer reduced motion, and without JavaScript */}
      <div className="classic">
        <HeroPin>
          <div className="eyebrow">{c.hero.eyebrow}</div>
          <h1>{c.hero.title}</h1>
          <p className="hero-sub">{c.hero.sub}</p>
          <div className="btn-row">
            <Link href={c.hero.cta1Href} className="btn lg">{c.hero.cta1Label}</Link>
            <Lnk href="/#tutor" className="btn ghost lg">{c.hero.cta2Label}</Lnk>
          </div>
          <div className="muted" style={{ fontSize: 15 }}>{c.hero.note}</div>
        </HeroPin>

        <section className="band band-alt">
          <div className="wrap section">
            <div className="split">
              <div className="split-copy">
                <div className="eyebrow rv">Worked in session · IB Maths AA SL</div>
                <h2 className="rv" style={d(1)}>Every step said out loud.</h2>
                <div className="worked-lines rv" style={d(2)}>
                  <div>f(x) = x³ − 6x</div>
                  <div>f′(x) = 3x² − 6 <small>differentiate each term</small></div>
                  <div>x = ±√2 <small>where f′(x) = 0</small></div>
                </div>
                <div className="worked-ask rv" style={d(3)}>
                  <strong>Tutor asks:</strong> What does f′(x) = 0 tell you about the graph? Say it in your own words.
                </div>
              </div>
              <div className="split-art">
                <div className="graph-card rv" style={d(2)}><Graph /></div>
              </div>
            </div>
          </div>
        </section>

        <section id="subjects" className="band">
          <div className="wrap section">
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <h2 className="rv">IB subjects</h2>
              <p className="lead rv" style={d(1)}>{c.subjectsIntro}</p>
            </div>
            <div className="cards5">
              {c.subjects.map((s, i) => (
                <div className="subject glow rv" key={i} style={d(i)}>
                  <div className="eyebrow">{s.tag}</div>
                  <h3>{ibLabel(s.name)}</h3>
                  <p>{s.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="tutor" className="band band-alt">
          <div className="wrap tutor-sec">
            <div className="tutor-photo rv">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c.tutor.photoUrl} alt="Your tutor" />
            </div>
            <div className="tutor-copy">
              <div className="eyebrow rv">Your tutor</div>
              <h2 className="rv" style={d(1)}>{c.tutor.heading}</h2>
              <p className="rv" style={d(2)}>{c.tutor.bio}</p>
              <div className="facts rv" style={d(3)}>
                <div className="fact hot glow">
                  <span className="k">{c.labels.ib}</span>
                  <span className="v">{fmtNum(ib)} <small>/ 45</small></span>
                </div>
                <div className="fact hot glow">
                  <span className="k">{c.labels.atar}</span>
                  <span className="v">{fmtNum(atar)}</span>
                </div>
                <div className="fact glow">
                  <span className="k">School</span>
                  <span className="v" style={{ fontSize: 20, paddingTop: 6 }}>{c.tutor.school}</span>
                </div>
              </div>
              <div className="chips rv" style={d(4)}>
                {c.tutor.chips.map((chip, i) => <span className="chip" key={i}>{ibLabel(chip)}</span>)}
              </div>
              <div className="rv" style={d(5)}><Link href="/tutors/ziad" className="btn">View profile and book</Link></div>
            </div>
          </div>
        </section>

        <section id="how" className="band">
          <div className="wrap section">
            <h2 className="rv">How you start</h2>
            <div className="steps">
              {c.steps.map((s, i) => (
                <div className="step rv" key={i} style={d(i)}>
                  <div className="eyebrow">Step {i + 1}</div>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="pricing" className="band band-alt">
          <div className="wrap section">
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <h2 className="rv">Simple pricing</h2>
              <p className="lead rv" style={d(1)}><Rich text={c.pricingIntro} /></p>
            </div>
            <div className="prices">
              {c.prices.map((p, i) => (
                <div className={"price glow rv" + (i === 0 ? " hot" : "")} key={i} style={d(i)}>
                  <h3 style={{ fontSize: 20 }}><Rich text={p.name} /></h3>
                  <div className="big">{p.price}</div>
                  <div className="sub"><Rich text={p.sub} /></div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Everything built in the builder lands here, under the story */}
      <BlockList blocks={c.blocks} editing={embedded} />

      <section id={c.blocks.some((b) => b.style.anchor === "contact") ? undefined : "contact"} className="cta-band classic">
        <div className="wrap cta">
          <div style={{ flex: "1 1 420px", minWidth: 0, display: "flex", flexDirection: "column", gap: 14 }}>
            <h2 className="rv">{c.cta.title}</h2>
            <p className="rv" style={d(1)}>{c.cta.text}</p>
            <div className="btn-row rv" style={d(2)}><Link href="/tutors" className="btn light lg">Find a tutor</Link></div>
          </div>
          {(email || phone) && (
            <div className="rv" style={{ fontSize: 18, display: "flex", flexDirection: "column", gap: 6 }}>
              <div className="eyebrow" style={{ color: "#d4dcff" }}>Contact</div>
              {email && <div style={{ fontWeight: 600 }}>{email}</div>}
              {phone && <div>{phone}</div>}
            </div>
          )}
        </div>
      </section>

      {embedded && <PreviewBridge blocks={c.blocks} onDoc={(doc) => setC(normalize(doc))} />}
    </main>
  );
}
