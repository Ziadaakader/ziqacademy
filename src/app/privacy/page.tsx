export default function Privacy() {
  return (
    <main className="wrap" style={{ paddingBlock: 48, maxWidth: 720, display: "flex", flexDirection: "column", gap: 16 }}>
      <h1 style={{ fontSize: 40 }}>Privacy policy</h1>
      <p className="error" style={{ margin: 0 }}>
        DRAFT. This is a plain template, not legal advice. Have it reviewed and fill in the [BRACKETS] before launch.
      </p>
      <h2 style={{ fontSize: 24 }}>Who we are</h2>
      <p style={{ margin: 0 }}>[YOUR BUSINESS NAME] ("we") runs this site. Contact us at [YOUR EMAIL].</p>
      <h2 style={{ fontSize: 24 }}>What we collect</h2>
      <p style={{ margin: 0 }}>
        From students and parents: name, email, and the lesson you book. Payments are handled by Stripe, and we do not
        see or store your card details. From tutors: name, email, school, IB score, subjects, a short bio, and your
        Working with Children Check card number.
      </p>
      <h2 style={{ fontSize: 24 }}>Why we collect it</h2>
      <p style={{ margin: 0 }}>
        To run bookings, take payment, and check that tutors hold a valid Working with Children Check before they are
        listed. A tutor's WWCC number is never shown publicly. Only the words "Verified WWCC" appear.
      </p>
      <h2 style={{ fontSize: 24 }}>Who sees it</h2>
      <p style={{ margin: 0 }}>
        Only us and the services we use to run the site: Supabase (database), Vercel (hosting) and Stripe (payments).
        We do not sell your details.
      </p>
      <h2 style={{ fontSize: 24 }}>Access and deletion</h2>
      <p style={{ margin: 0 }}>
        You can ask to see, correct or delete your details at any time by emailing [YOUR EMAIL]. [ADD HOW LONG YOU KEEP
        RECORDS.]
      </p>
    </main>
  );
}
