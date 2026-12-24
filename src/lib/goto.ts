// Client-only: scroll to a named part of the home page. While the animated story is on, the
// sections live inside story scenes, so we jump to the scene. Otherwise we scroll to the element.
import { STORY_ANCHORS } from "@/lib/cms";

type W = Window & { __storyGo?: (scene: number, f?: number) => void; __lenis?: { scrollTo: (y: number, o: object) => void } };

export function goAnchor(hash: string): boolean {
  const w = window as W;
  const a = STORY_ANCHORS[hash];
  if (a && w.__storyGo && document.documentElement.classList.contains("story-on")) {
    w.__storyGo(a.scene, a.f);
    return true;
  }
  const el = document.getElementById(hash);
  if (el && el.getClientRects().length) {
    const navH = (document.querySelector(".nav") as HTMLElement | null)?.offsetHeight ?? 80;
    const y = el.getBoundingClientRect().top + window.scrollY - navH - 8;
    if (w.__lenis) w.__lenis.scrollTo(y, { duration: 1.4 });
    else window.scrollTo({ top: y, behavior: "smooth" });
    return true;
  }
  return false;
}
