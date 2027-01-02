"use client";

// Sits inside the tutor's form. Asks first, because deleting a tutor removes their profile and private details.
export default function DeleteTutorButton({ name }: { name: string }) {
  return (
    <button
      className="btn small danger"
      name="action"
      value="delete"
      type="submit"
      formNoValidate
      onClick={(e) => { if (!window.confirm(`Delete ${name}? Their profile and private details are removed for good. This cannot be undone.`)) e.preventDefault(); }}
    >
      Delete
    </button>
  );
}
