import Link from "next/link";
import { isAdmin } from "@/lib/admin";
import Builder from "./Builder";

export const dynamic = "force-dynamic";
export const metadata = { title: "Builder | ZIQ Academy" };

export default function Page() {
  if (!isAdmin()) return <main className="wrap" style={{ padding: "60px 0" }}><p>Please <Link href="/admin">sign in</Link> first, then come back to the builder.</p></main>;
  return <Builder />;
}
