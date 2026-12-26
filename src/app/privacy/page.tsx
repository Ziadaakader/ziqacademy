import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How ZIQ Academy collects, uses and protects your personal information.",
};

// To show an email address in this policy, set NEXT_PUBLIC_CONTACT_EMAIL in Vercel.
const EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
const UPDATED = "26 December 2026";

const h2 = { fontSize: 24, marginTop: 16 } as const;
const p = { margin: 0, lineHeight: 1.6 } as const;
const ul = { margin: 0, paddingLeft: 22, display: "flex", flexDirection: "column", gap: 6, lineHeight: 1.6 } as const;

export default function Privacy() {
  const contact = EMAIL ? (
    <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
  ) : (
    <>the contact details in the Contact section of this website</>
  );

  return (
    <main className="wrap" style={{ paddingBlock: 56, maxWidth: 740, display: "flex", flexDirection: "column", gap: 14 }}>
      <h1 style={{ fontSize: 44 }}>Privacy policy</h1>
      <p style={{ ...p, opacity: 0.7 }}>Last updated {UPDATED}</p>
      <p style={p}>
        ZIQ Academy (“we”, “us”) provides online IB tutoring for Year 11 and Year 12 students across Australia. This
        policy explains what personal information we collect through this website, why we collect it, who we share it
        with and how you can access or delete it. We handle personal information in line with the Privacy Act 1988
        (Cth) and the Australian Privacy Principles.
      </p>

      <h2 style={h2}>Who we are</h2>
      <p style={p}>
        ZIQ Academy runs this website. If you have a question about this policy or your information, contact us at{" "}
        {contact}.
      </p>

      <h2 style={h2}>What we collect</h2>
      <p style={p}><b>Students and parents</b> who book a lesson or contact us:</p>
      <ul style={ul}>
        <li>your name, email address and phone number</li>
        <li>the tutor, lesson length and price you chose, and the time of your booking</li>
        <li>for a free session request: whether you are a student or parent, your subject, year level and any message you choose to add</li>
      </ul>
      <p style={p}><b>Tutors</b> who apply to be listed:</p>
      <ul style={ul}>
        <li>name, email address, school, IB score, ATAR or equivalent, subjects, rate, areas and a short bio</li>
        <li>your Working with Children Check (WWCC) card number, which we use to check your card with the issuing authority</li>
      </ul>
      <p style={p}>
        <b>Payments.</b> Payments are processed by Stripe. Your card details are entered on Stripe’s page and go
        directly to Stripe. We never see or store your card number. We receive confirmation that a payment was made,
        the amount and the email address you used.
      </p>
      <p style={p}>
        <b>Technical information.</b> Like most websites, our hosting provider records basic technical information
        when you visit, such as your IP address, browser type and the pages requested. This is used to keep the site
        secure and working.
      </p>

      <h2 style={h2}>Why we collect it</h2>
      <ul style={ul}>
        <li>to take and manage bookings and free session requests, and let your tutor contact you by email or phone to arrange a time</li>
        <li>to take payment and send receipts</li>
        <li>to check that every listed tutor holds a valid Working with Children Check before they appear on the site</li>
        <li>to reply to your questions and send messages about your booking</li>
        <li>to keep financial records, meet legal obligations and keep the website secure</li>
      </ul>
      <p style={p}>We do not sell your information, and we do not use it for advertising.</p>

      <h2 style={h2}>Students under 18</h2>
      <p style={p}>
        Many of our students are under 18. We ask a student under 18 to have a parent or guardian make the booking
        and payment, or at least know about it. A parent or guardian can ask to see or delete their child’s
        information at any time by contacting us.
      </p>

      <h2 style={h2}>Tutors’ WWCC details</h2>
      <p style={p}>
        A tutor’s WWCC number is kept in a private part of our database that is not available to the public. The
        website only shows the words “Verified WWCC” once we have checked the card. We never publish the number. We
        delete a tutor’s WWCC number when they are no longer listed, or earlier if they ask us to.
      </p>

      <h2 style={h2}>Who we share it with</h2>
      <p style={p}>
        We share information only with the services we use to run the website, and only as far as they need it to do
        their job:
      </p>
      <ul style={ul}>
        <li><b>Supabase</b>: stores our database (bookings, tutor profiles and applications)</li>
        <li><b>Vercel</b>: hosts the website</li>
        <li><b>Resend</b>: sends us an email alert when someone asks for a free session</li>
        <li><b>Stripe</b>: processes payments and sends receipts</li>
        <li>
          <b>Your tutor</b>: when you book, your tutor receives your name, email and phone number so they can arrange the lesson
        </li>
      </ul>
      <p style={p}>
        We may also disclose information if the law requires it, for example to a regulator, a court or the police.
      </p>

      <h2 style={h2}>Overseas storage</h2>
      <p style={p}>
        These services run data centres in several countries, including the United States and elsewhere outside
        Australia. This means your information may be stored or processed overseas. We choose providers that use
        industry-standard security, and we take reasonable steps to make sure they handle your information
        appropriately.
      </p>

      <h2 style={h2}>Cookies</h2>
      <p style={p}>
        We do not use advertising or tracking cookies, and we do not run analytics on this website. We set a single
        sign-in cookie, only for the site owner when logging in to the admin area. Stripe may set its own cookies on
        its payment page to prevent fraud and process your payment.
      </p>

      <h2 style={h2}>How long we keep it</h2>
      <ul style={ul}>
        <li>Booking and payment records: at least 5 years, because Australian tax and business law requires it.</li>
        <li>Tutor profiles: while the tutor is listed. A tutor can ask us to remove their profile at any time.</li>
        <li>Free session requests and messages: up to 2 years, then deleted.</li>
      </ul>

      <h2 style={h2}>Keeping it safe</h2>
      <p style={p}>
        Our database is private. It can only be reached by our website’s server and by us, and private details such as
        email addresses and WWCC numbers are never sent to your browser. We use encrypted connections (HTTPS), and
        the admin area is protected by a password. No online system is completely risk free. If we ever suffer a data
        breach that is likely to cause serious harm, we will tell the people affected and the Office of the
        Australian Information Commissioner, as the law requires.
      </p>

      <h2 style={h2}>Your rights</h2>
      <p style={p}>
        You can ask to see the personal information we hold about you, to correct it, or to have it deleted, at any
        time by contacting {contact}. We will reply within 30 days. We may need to keep some records, such as
        payment records, for legal reasons, and we will tell you if that applies.
      </p>

      <h2 style={h2}>Complaints</h2>
      <p style={p}>
        If you think we have mishandled your information, contact us first so we can try to fix it. If you are not
        satisfied, you can complain to the Office of the Australian Information Commissioner at{" "}
        <a href="https://www.oaic.gov.au" target="_blank" rel="noreferrer">oaic.gov.au</a>.
      </p>

      <h2 style={h2}>Changes to this policy</h2>
      <p style={p}>
        We may update this policy from time to time. The date at the top shows when it was last changed.
      </p>
    </main>
  );
}
