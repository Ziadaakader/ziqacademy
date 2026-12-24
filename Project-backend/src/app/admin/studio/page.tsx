import { redirect } from "next/navigation";
// The old Website Studio was replaced by the builder.
export default function Page() { redirect("/admin/builder"); }
