import Link from "next/link";

export default function Success() {
  return (
    <main className="wrap" style={{ paddingBlock: 64, display: "flex", flexDirection: "column", gap: 16, maxWidth: 640 }}>
      <h1 style={{ fontSize: 40 }}>Payment received</h1>
      <p style={{ margin: 0 }}>
        Thank you. Your tutor will email you shortly to arrange a time. Stripe also sends a receipt to the email you
        entered.
      </p>
      <div>
        <Link href="/" className="btn">Back to tutors</Link>
      </div>
    </main>
  );
}
