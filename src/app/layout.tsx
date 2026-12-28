import "./globals.css";
import "./nav.css";
import "./cms.css";
import type { Metadata } from "next";
import SmoothScroll from "@/components/SmoothScroll";
import Welcome from "@/components/Welcome";
import SiteChrome from "@/components/SiteChrome";
import { getContent } from "@/lib/content";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const c = await getContent("published");
  return {
    title: c.site.title,
    description: c.site.description,
    icons: {
      icon: [
        { url: "/favicon-32.png?v=2", sizes: "32x32", type: "image/png" },
        { url: "/favicon-192.png?v=2", sizes: "192x192", type: "image/png" },
        { url: "/icon.svg?v=2", type: "image/svg+xml" },
      ],
      shortcut: "/favicon-32.png?v=2",
      apple: "/apple-icon.png?v=2",
    },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const c = await getContent("published");
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,600;12..96,700&display=swap"
        />
        <script dangerouslySetInnerHTML={{ __html: `(function(){try{
var h=document.documentElement,q=new URLSearchParams(location.search);
if(location.pathname.indexOf("/admin")===0||window.self!==window.top)return;
var g=function(s,k){try{return window[s].getItem(k)}catch(e){return null}},p=function(s,k,v){try{window[s].setItem(k,v)}catch(e){}};
var calm=q.has("still")||matchMedia("(prefers-reduced-motion: reduce)").matches;
var nav=(performance.getEntriesByType&&performance.getEntriesByType("navigation")[0]||{}).type||"navigate";
var inside=false;try{inside=!!document.referrer&&new URL(document.referrer).origin===location.origin}catch(e){}
var opened=g("sessionStorage","ziq-opened")==="1",v={n:0,last:0};try{v=JSON.parse(g("localStorage","ziq-visits"))||v}catch(e){}
var deep=location.hash&&location.hash!=="#top",kind,force=q.get("welcome");
var LINES={first:"Hi, welcome to ZIQ Academy.",long:"Good to see you again.",return:"Welcome back.",regular:"You again. Good.",refresh:""};
var AGAIN=["From the top.","One more time.","Still finding the step.","Back to the start.","Same step, fresh start."];
if(force&&LINES[force]!==undefined)kind=force;
else if(calm||deep||nav==="back_forward")kind="";
else if(nav==="reload"){kind="refresh"}
else if(opened||inside)kind="";
else if(!v.n)kind="first";
else if(v.last&&Date.now()-v.last>2592e6)kind="long";
else if(v.n>=5)kind="regular";
else kind="return";
if(!force&&!opened&&!inside&&nav==="navigate")p("localStorage","ziq-visits",JSON.stringify({n:v.n+1,last:Date.now()}));
p("sessionStorage","ziq-opened","1");
if(!kind)return;
var line=LINES[kind];
if(kind==="refresh"){var n=+g("sessionStorage","ziq-refreshed")||0;line=AGAIN[n%AGAIN.length];p("sessionStorage","ziq-refreshed",String(n+1))}
h.setAttribute("data-welcome",kind);h.setAttribute("data-welcome-line",line);
}catch(e){}})();` }} />
      </head>
      <body>
        <Welcome />
        <SmoothScroll />
        <SiteChrome initial={{ nav: c.nav, theme: c.theme, footer: c.site.footer, faq: c.faq }}>{children}</SiteChrome>
      </body>
    </html>
  );
}
