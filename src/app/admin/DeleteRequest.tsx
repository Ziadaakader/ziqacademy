"use client";

export default function DeleteRequest({ id, name }: { id: string; name: string }) {
  return (
    <form
      action="/api/admin/free"
      method="post"
      style={{ marginTop: 6 }}
      onSubmit={(e) => { if (!window.confirm(`Delete the request from ${name}? This cannot be undone.`)) e.preventDefault(); }}
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="action" value="delete" />
      <button className="btn small" type="submit" style={{ color: "#d33" }}>Delete</button>
    </form>
  );
}
