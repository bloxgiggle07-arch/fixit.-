import UserLink from "./UserLink";

/*
 * A small, safe subset of Markdown: **bold**, *italic*, `code`, lists and ``` code blocks.
 * Everything is built as React elements, so what people type is always escaped.
 */
const INLINE = /(`[^`\n]+`|\*\*[^*\n]+\*\*|(?<![\w*])\*(?=\S)[^*\n]*[^*\s]\*(?![\w*])|(?<![a-zA-Z0-9_])@[a-zA-Z0-9_]{3,20}(?![a-zA-Z0-9_]))/;

function inline(text: string) {
  return text.split(INLINE).map((part, i) => {
    if (!(i % 2)) return part;
    if (part[0] === "`") return <code key={i} className="rounded-md bg-ink px-1.5 py-0.5 font-mono text-[0.9em] text-[#a7f3d0]">{part.slice(1, -1)}</code>;
    if (part.startsWith("**")) return <strong key={i}>{inline(part.slice(2, -2))}</strong>;
    if (part[0] === "*") return <em key={i}>{inline(part.slice(1, -1))}</em>;
    return <UserLink key={i} username={part.slice(1)} className="font-semibold text-brand hover:underline">{part}</UserLink>;
  });
}

const BULLET = /^\s*[-*] +/;
const NUMBER = /^\s*\d{1,3}[.)] +/;

export default function RichText({ text }: { text: string }) {
  const lines = text.replace(/\r/g, "").split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;
  while (i < lines.length) {
    const key = blocks.length;
    if (lines[i].startsWith("```")) {
      const end = lines.findIndex((l, n) => n > i && l.startsWith("```"));
      if (end > i) {
        blocks.push(<pre key={key} className="my-3 overflow-x-auto rounded-2xl border border-line bg-ink p-4 font-mono text-[13px] leading-relaxed"><code>{lines.slice(i + 1, end).join("\n")}</code></pre>);
        i = end + 1;
        continue;
      }
    }
    const list = BULLET.test(lines[i]) ? BULLET : NUMBER.test(lines[i]) ? NUMBER : null;
    if (list) {
      const items: string[] = [];
      while (i < lines.length && list.test(lines[i])) items.push(lines[i++].replace(list, ""));
      const Tag = list === BULLET ? "ul" : "ol";
      blocks.push(<Tag key={key} start={list === NUMBER ? parseInt(lines[i - items.length], 10) : undefined}
        className={`my-2 space-y-1 pl-6 ${list === BULLET ? "list-disc" : "list-decimal"} marker:text-brand`}>
        {items.map((item, n) => <li key={n}>{inline(item)}</li>)}
      </Tag>);
      continue;
    }
    const words: string[] = [lines[i++]];
    while (i < lines.length && !BULLET.test(lines[i]) && !NUMBER.test(lines[i]) && !lines[i].startsWith("```")) words.push(lines[i++]);
    blocks.push(<p key={key} className="whitespace-pre-wrap">{inline(words.join("\n"))}</p>);
  }
  return <>{blocks}</>;
}
