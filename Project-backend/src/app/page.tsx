import { isAdmin } from "@/lib/admin";
import { getContent } from "@/lib/content";
import HomeView from "@/components/HomeView";

export const dynamic = "force-dynamic";

// To show contact details, set NEXT_PUBLIC_CONTACT_EMAIL and NEXT_PUBLIC_CONTACT_PHONE in Vercel.
const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
const CONTACT_PHONE = process.env.NEXT_PUBLIC_CONTACT_PHONE;

export default async function Home({ searchParams }: { searchParams: { preview?: string } }) {
  // ?preview=draft shows unpublished edits, but only to a signed-in admin.
  const preview = searchParams.preview === "draft" && isAdmin();
  const c = await getContent(preview ? "draft" : "published");
  return <HomeView initial={c} email={CONTACT_EMAIL} phone={CONTACT_PHONE} preview={preview} />;
}
