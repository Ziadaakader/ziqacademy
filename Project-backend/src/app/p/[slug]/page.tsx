import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isAdmin } from "@/lib/admin";
import { getPage } from "@/lib/content";
import { PAGE_SLUG } from "@/lib/cms";
import PageView from "@/components/PageView";

export const dynamic = "force-dynamic";

type Props = { params: { slug: string }; searchParams: { preview?: string } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const doc = PAGE_SLUG.test(params.slug) ? await getPage(params.slug, "published") : null;
  return doc ? { title: doc.title + " | ZIQ Academy", description: doc.description || undefined } : {};
}

export default async function ExtraPage({ params, searchParams }: Props) {
  if (!PAGE_SLUG.test(params.slug)) notFound();
  const preview = searchParams.preview === "draft" && isAdmin();
  const doc = await getPage(params.slug, preview ? "draft" : "published");
  if (!doc) notFound();
  return <PageView initial={doc} preview={preview} />;
}
