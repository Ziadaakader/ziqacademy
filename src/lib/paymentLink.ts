import { stripe } from "@/lib/stripe";

export type LinkInfo = { title: string; description: string; amount: string; image: string };

export function validPaymentLink(raw: string): string | null {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:" || !/(^|\.)stripe\.com$/.test(u.hostname)) return null;
    return u.toString();
  } catch { return null; }
}

const money = (cents: number, cur: string) =>
  new Intl.NumberFormat("en-AU", { style: "currency", currency: cur.toUpperCase() }).format(cents / 100);

// Finds the Payment Link in your Stripe account that has this web address, then reads its product and price.
// Needs the Stripe key to be allowed to read Payment Links and Products. Throws a plain message if it cannot.
export async function lookupPaymentLink(link: string): Promise<LinkInfo> {
  const want = link.replace(/\/+$/, "");
  let found: { id: string } | null = null;
  try {
    let n = 0;
    for await (const pl of stripe().paymentLinks.list({ limit: 100 })) {
      if (pl.url.replace(/\/+$/, "") === want) { found = pl; break; }
      if (++n > 500) break;
    }
  } catch (e) {
    const m = e instanceof Error ? e.message : "";
    if (/permission|not allowed|restricted/i.test(m)) throw new Error("Your Stripe key is not allowed to read Payment Links. In Stripe, edit the restricted key and give it Read access to Payment Links and Products, or type the details in by hand.");
    throw new Error("Could not reach Stripe: " + m.slice(0, 160));
  }
  if (!found) throw new Error("That link is not in this Stripe account (or it is in test mode while the site uses live keys). Check the link, or type the details in by hand.");
  try {
    const items = await stripe().paymentLinks.listLineItems(found.id, { limit: 10, expand: ["data.price.product"] });
    const first = items.data[0];
    const product = first?.price?.product;
    const prod = product && typeof product !== "string" && !("deleted" in product && product.deleted) ? product : null;
    const total = items.data.reduce((s, i) => s + (i.amount_total ?? 0), 0);
    const cur = items.data[0]?.currency || "aud";
    const titles = items.data.map((i) => (i.price?.product && typeof i.price.product !== "string" && "name" in i.price.product ? i.price.product.name : i.description)).filter(Boolean);
    return {
      title: titles.join(" + ") || first?.description || "",
      description: prod?.description || "",
      amount: total ? money(total, cur) : "",
      image: prod?.images?.[0] || "",
    };
  } catch (e) {
    const m = e instanceof Error ? e.message : "";
    if (/permission|not allowed|restricted/i.test(m)) throw new Error("Your Stripe key can see the link but not its product. Give the restricted key Read access to Products and Prices, or type the details in by hand.");
    throw new Error("Could not read the link's product: " + m.slice(0, 160));
  }
}
