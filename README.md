# Project ?? backend

Tutor directory, Stripe payments, and WWCC approval. Next.js + Supabase + Stripe.

## What it does
- `/` is the Project ?? home page (the design). `/tutors` lists tutors who are WWCC verified and visible, as cards.
- `/tutors/[slug]` shows a tutor profile and a booking form. Payment is taken on Stripe Checkout.
- `/admin` (password) lets you verify a tutor's WWCC and see bookings.
- The Stripe webhook marks a booking paid.
- WWCC numbers and emails sit in a private table and are never sent to the public pages.

## Setup (about 30 minutes)

1. **Supabase.** Create a free project at supabase.com. Open SQL Editor, run `supabase/schema.sql`, then edit and run `supabase/seed.sql` (set your price, email and WWCC number). Copy the Project URL and the `service_role` key (Project settings > API).
2. **Stripe.** Create an account at stripe.com and stay in test mode. Copy the secret key (Developers > API keys).
3. **Run locally.**
   ```
   cp .env.example .env.local     # fill in the values
   npm install
   npm run dev                    # http://localhost:3000
   ```
4. **Approve yourself.** Go to `/admin`, sign in, check your card on the Service Victoria status checker (https://www.service.vic.gov.au/services/working-with-children-check-status-checker/transaction#check), enter the expiry date, click Verify. You now show on the home page.
5. **Deploy.** Push this folder to GitHub, import it into vercel.com, and add the same variables from `.env.local`. Set `SITE_URL` to your live address.
6. **Webhook.** In Stripe, Developers > Webhooks > Add endpoint: `https://YOUR-SITE/api/stripe/webhook`, event `checkout.session.completed`. Put its signing secret in `STRIPE_WEBHOOK_SECRET` on Vercel and redeploy.
7. **Test** with Stripe's test card 4242 4242 4242 4242. Switch to live keys only when everything works.

## Notes
- Prices are read from the database on the server, so a browser can't change them.
- The service role key bypasses database security. Keep it in server env vars only.
- Adding more tutors later: insert rows into `tutors` and `tutor_private`, then verify them in `/admin`. Paying each tutor separately would need Stripe Connect, which isn't included.
- Not built yet: student logins, the student locker, email notifications, tutor sign-up form, and rate limiting on checkout.
- Students are often under 18. Check the Australian Privacy Act requirements and add a privacy policy before collecting details.
