"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { CSSProperties, ReactNode } from "react";
import { goAnchor } from "@/lib/goto";

// A link that knows the site: its own pages use the router, home-page anchors scroll to the right
// story scene, and outside links open in a new tab.
export default function Lnk({ href, className, style, children, edit }: { href: string; className?: string; style?: CSSProperties; children: ReactNode; edit?: string }) {
  const pathname = usePathname();
  const [path, hash] = href.split("#");
  if (/^(https?:|mailto:|tel:)/i.test(href)) {
    return <a href={href} className={className} style={style} data-edit={edit} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer">{children}</a>;
  }
  const target = href.startsWith("#") ? "/" + href : href || "#";
  return (
    <Link
      href={target}
      className={className}
      style={style}
      data-edit={edit}
      onClick={(e) => {
        if (hash && (path === "" || path === "/") && pathname === "/") { e.preventDefault(); goAnchor(hash); history.replaceState(null, "", "/#" + hash); }
      }}
    >
      {children}
    </Link>
  );
}
