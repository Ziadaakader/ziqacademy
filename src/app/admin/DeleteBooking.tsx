"use client";

export default function DeleteBooking({ id, name }: { id: string; name: string }) {
  return (
    <form
      action="/api/admin/bookings"
      method="post"
      onSubmit={(e) => { if (!window.confirm(`Remove the booking for ${name} from this list? It does not refund them or change anything in Stripe.`)) e.preventDefault(); }}
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="action" value="delete" />
      <button className="btn small danger" type="submit">Delete</button>
    </form>
  );
}
