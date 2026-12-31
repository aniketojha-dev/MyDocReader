import { Fragment, type ReactNode } from "react";

interface MarkdownProps {
  text: string;
  /** Reference numbers that map to a real source; others render as plain text. */
  validRefs: Set<number>;
  onCite?: (ref: number) => void;
}

/**
 * Small, safe Markdown renderer for model answers: headings, bullet and
 * numbered lists, **bold**, _italic_, `code` and [n] citation chips. All text
 * goes through React, so model output can never inject HTML.
 */
export function Markdown({ text, validRefs, onCite }: MarkdownProps) {
  const blocks: ReactNode[] = [];
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  let list: { ordered: boolean; items: string[] } | null = null;
  let paragraph: string[] = [];

  const inline = (s: string) => renderInline(s, validRefs, onCite);
  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push(<p key={blocks.length}>{inline(paragraph.join(" "))}</p>);
      paragraph = [];
    }
  };
  const flushList = () => {
    if (!list) return;
    const items = list.items.map((item, i) => <li key={i}>{inline(item)}</li>);
    blocks.push(
      list.ordered ? (
        <ol key={blocks.length} className="list-decimal space-y-1 pl-5 marker:text-ink-muted">
          {items}
        </ol>
      ) : (
        <ul key={blocks.length} className="list-disc space-y-1 pl-5 marker:text-accent-500">
          {items}
        </ul>
      )
    );
    list = null;
  };

  for (const line of lines) {
    const t = line.trim();
    if (!t) {
      flushParagraph();
      flushList();
      continue;
    }
    const heading = t.match(/^#{1,4}\s+(.*)$/);
    const bullet = t.match(/^[-*•]\s+(.*)$/);
    const numbered = t.match(/^\d+[.)]\s+(.*)$/);
    if (heading) {
      flushParagraph();
      flushList();
      blocks.push(
        <h3 key={blocks.length} className="pt-1 text-[15px] font-semibold text-ink-strong">
          {inline(heading[1].replace(/\*\*/g, ""))}
        </h3>
      );
    } else if (bullet || numbered) {
      flushParagraph();
      const ordered = Boolean(numbered);
      if (!list || list.ordered !== ordered) {
        flushList();
        list = { ordered, items: [] };
      }
      list.items.push((bullet ?? numbered)![1]);
    } else {
      flushList();
      paragraph.push(t);
    }
  }
  flushParagraph();
  flushList();

  return <div className="space-y-3 text-body text-ink">{blocks}</div>;
}

function renderInline(text: string, validRefs: Set<number>, onCite?: (ref: number) => void): ReactNode {
  const parts = text.split(/(\[\d{1,2}\]|\*\*[^*]+\*\*|`[^`]+`|(?<!\w)_[^_\n]+_(?!\w))/g);
  return parts.map((part, i) => {
    if (!part) return null;
    const ref = part.match(/^\[(\d{1,2})\]$/);
    if (ref) {
      const n = Number(ref[1]);
      if (!validRefs.has(n)) return null;
      return (
        <button
          key={i}
          type="button"
          onClick={() => onCite?.(n)}
          aria-label={`Show source ${n}`}
          className="mx-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-primary-100 px-1 align-[2px] text-caption font-semibold text-primary-700 shadow-neu-sm transition hover:bg-primary-200"
        >
          {n}
        </button>
      );
    }
    if (part.startsWith("**")) return <strong key={i} className="font-semibold text-ink-strong">{part.slice(2, -2)}</strong>;
    if (part.startsWith("`")) return <code key={i} className="rounded bg-cream-muted px-1 py-0.5 text-[0.9em]">{part.slice(1, -1)}</code>;
    if (part.startsWith("_") && part.length > 2) return <em key={i}>{part.slice(1, -1)}</em>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}
