import type { ReactNode } from "react";

/**
 * Hiển thị markdown đơn giản trong câu trả lời của trợ lý: đoạn văn, gạch đầu dòng, danh sách số, bảng,
 * **đậm**, *nghiêng* / _nghiêng_, `mã`. Không chạy HTML: mọi chữ đều là text node của React.
 */
export default function Markdown({ text }: { text: string }) {
  return <div className="flex flex-col gap-2.5 text-[15px] leading-relaxed text-ink">{blocks(text)}</div>;
}

type Block =
  | { kind: "p"; lines: string[] }
  | { kind: "ul" | "ol"; items: string[] }
  | { kind: "table"; rows: string[][] }
  | { kind: "h"; text: string };

const BULLET = /^\s*[-*•]\s+/;
const NUMBERED = /^\s*\d+[.)]\s+/;
const TABLE_SEPARATOR = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());

function parse(text: string): Block[] {
  const out: Block[] = [];
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const last = out[out.length - 1];
    if (!line.trim()) {
      out.push({ kind: "p", lines: [] }); // ngắt đoạn
      continue;
    }
    if (line.trim().startsWith("|")) {
      if (TABLE_SEPARATOR.test(line)) continue;
      if (last?.kind === "table") last.rows.push(cells(line));
      else out.push({ kind: "table", rows: [cells(line)] });
      continue;
    }
    if (/^\s*#{1,6}\s+/.test(line)) {
      out.push({ kind: "h", text: line.replace(/^\s*#{1,6}\s+/, "") });
      continue;
    }
    const list = BULLET.test(line) ? "ul" : NUMBERED.test(line) ? "ol" : null;
    if (list) {
      const item = line.replace(list === "ul" ? BULLET : NUMBERED, "");
      if (last?.kind === list) last.items.push(item);
      else out.push({ kind: list, items: [item] });
      continue;
    }
    // Dòng thụt vào ngay sau một mục danh sách: nối vào mục đó.
    if ((last?.kind === "ul" || last?.kind === "ol") && /^\s{2,}/.test(line)) {
      last.items[last.items.length - 1] += ` ${line.trim()}`;
      continue;
    }
    if (last?.kind === "p" && last.lines.length) last.lines.push(line);
    else out.push({ kind: "p", lines: [line] });
  }
  return out.filter((b) => b.kind !== "p" || b.lines.length > 0);
}

function blocks(text: string): ReactNode[] {
  return parse(text).map((b, i) => {
    switch (b.kind) {
      case "h":
        return (
          <p key={i} className="font-semibold">
            {inline(b.text)}
          </p>
        );
      case "ul":
      case "ol": {
        const List = b.kind;
        return (
          <List key={i} className={`flex flex-col gap-1 pl-5 ${b.kind === "ul" ? "list-disc" : "list-decimal"} marker:text-gold-deep`}>
            {b.items.map((item, j) => (
              <li key={j}>{inline(item)}</li>
            ))}
          </List>
        );
      }
      case "table": {
        const [head, ...body] = b.rows;
        return (
          <div key={i} className="overflow-x-auto rounded-lg border border-line bg-paper">
            <table className="w-full text-sm">
              <thead className="bg-ivory text-left text-xs text-stone-500">
                <tr>
                  {head.map((c, j) => (
                    <th key={j} className="px-3 py-2 font-semibold whitespace-nowrap">
                      {inline(c)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {body.map((row, r) => (
                  <tr key={r} className="border-t border-line/70">
                    {row.map((c, j) => (
                      // Cột số (chữ số, dấu chấm phẩy, đơn vị) căn phải.
                      <td key={j} className={`px-3 py-1.5 ${/^[-+]?[\d.,]+\s*(%|đ|chỉ|tr|tỷ)?$/.test(c.replace(/\*/g, "")) ? "text-right tabular-nums whitespace-nowrap" : ""}`}>
                        {inline(c)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }
      default:
        return (
          <p key={i} className="whitespace-pre-wrap">
            {inline(b.lines.join("\n"))}
          </p>
        );
    }
  });
}

/** **đậm**, *nghiêng*, _nghiêng_, `mã`. */
function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\[[^\]\n]+\]\(https?:\/\/[^\s)]+\)|\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*|_[^_\s][^_]*_)/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    const at = m.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    const token = m[0];
    if (token.startsWith("[")) {
      const split = token.indexOf("](");
      out.push(<a key={at} href={token.slice(split + 2, -1)} target="_blank" rel="noopener noreferrer" className="text-sky-700 underline underline-offset-2">{token.slice(1, split)}</a>);
    }
    else if (token.startsWith("**")) out.push(<strong key={at} className="font-semibold">{token.slice(2, -2)}</strong>);
    else if (token.startsWith("`")) out.push(<code key={at} className="rounded bg-ivory px-1 text-[0.9em]">{token.slice(1, -1)}</code>);
    else out.push(<em key={at}>{token.slice(1, -1)}</em>);
    last = at + token.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
