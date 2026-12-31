import { initials } from "@/lib/format";

// The round profile picture, or the tutor's initials when they have not added a photo.
export default function Avatar({ name, photo, size }: { name: string; photo?: string | null; size?: number }) {
  const st = size ? { width: size, height: size, fontSize: Math.round(size * 0.39) } : undefined;
  return (
    <div className="avatar" style={st} aria-hidden={photo ? undefined : "true"}>
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt={name} loading="lazy" />
      ) : (
        initials(name)
      )}
    </div>
  );
}
