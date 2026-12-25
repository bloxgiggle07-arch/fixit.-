import Link from "next/link";

/** Shows @mentions as links to profiles. Everything else stays plain, escaped text. */
export default function RichText({ text }: { text: string }) {
  return text.split(/((?<![a-zA-Z0-9_])@[a-zA-Z0-9_]{3,20}(?![a-zA-Z0-9_]))/).map((part, i) =>
    i % 2 ? (
      <Link key={i} href={`/u/${part.slice(1).toLowerCase()}`} className="font-semibold text-brand hover:underline">{part}</Link>
    ) : part,
  );
}
