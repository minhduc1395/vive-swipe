import { phanTichMarkdown, type InlineToken } from "@/lib/ca/thong-bao-so-tay";

function renderInline(tokens: InlineToken[]) {
  return tokens.map((tk, i) => {
    if (tk.loai === "bold") {
      return (
        <strong key={i} className="font-semibold text-den">
          {tk.noiDung}
        </strong>
      );
    }
    if (tk.loai === "italic") {
      return (
        <em key={i} className="italic">
          {tk.noiDung}
        </em>
      );
    }
    if (tk.loai === "link") {
      const ngoai = tk.url.startsWith("http");
      return (
        <a
          key={i}
          href={tk.url}
          target={ngoai ? "_blank" : undefined}
          rel={ngoai ? "noopener noreferrer" : undefined}
          className="underline font-medium text-den hover:text-xam"
        >
          {tk.chu}
        </a>
      );
    }
    return <span key={i}>{tk.noiDung}</span>;
  });
}

export function MarkdownAnToan({
  noiDung,
  className = "",
}: {
  noiDung: string;
  className?: string;
}) {
  const blocks = phanTichMarkdown(noiDung);
  if (blocks.length === 0) return null;

  return (
    <div className={`flex flex-col gap-2 text-[14px] leading-relaxed text-den ${className}`}>
      {blocks.map((b, i) => {
        if (b.loai === "h") {
          return b.cap === 2 ? (
            <h3 key={i} className="m-0 text-[16px] font-bold text-den">
              {renderInline(b.inlines)}
            </h3>
          ) : (
            <h4 key={i} className="m-0 text-[15px] font-semibold text-den">
              {renderInline(b.inlines)}
            </h4>
          );
        }
        if (b.loai === "ul") {
          return (
            <ul key={i} className="m-0 pl-5 list-disc flex flex-col gap-1">
              {b.muc.map((m, j) => (
                <li key={j}>{renderInline(m)}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={i} className="m-0">
            {renderInline(b.inlines)}
          </p>
        );
      })}
    </div>
  );
}
