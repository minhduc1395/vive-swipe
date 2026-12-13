import {
  MAU_CHU,
  phanTichInline,
  phanTichMarkdown,
  type CanhCot,
  type InlineToken,
} from "@/lib/ca/thong-bao-so-tay";

/** Đậm, nghiêng, gạch, màu lồng nhau được (vd [**chữ**]{do}): bóc tiếp phần bên trong, giới hạn độ sâu. */
function con(noiDung: string, sau: number) {
  return sau >= 4 ? noiDung : renderInline(phanTichInline(noiDung), sau + 1);
}

/** Mỗi mức lùi vào = 1.5rem; số mức đã chặn ở bộ phân tích (tối đa 4). */
function kieuThut(thut: number | undefined) {
  return thut ? { marginLeft: `${thut * 1.5}rem` } : undefined;
}

function renderInline(tokens: InlineToken[], sau = 0): React.ReactNode[] {
  return tokens.map((tk, i) => {
    if (tk.loai === "br") return <br key={i} />;
    if (tk.loai === "bold") {
      return (
        <strong key={i} className="font-semibold">
          {con(tk.noiDung, sau)}
        </strong>
      );
    }
    if (tk.loai === "italic") {
      return (
        <em key={i} className="italic">
          {con(tk.noiDung, sau)}
        </em>
      );
    }
    if (tk.loai === "strike") {
      return (
        <s key={i} className="text-xam">
          {con(tk.noiDung, sau)}
        </s>
      );
    }
    if (tk.loai === "u") {
      return (
        <u key={i} className="underline underline-offset-2">
          {con(tk.noiDung, sau)}
        </u>
      );
    }
    if (tk.loai === "mau") {
      return (
        <span key={i} style={{ color: MAU_CHU[tk.mau].hex }}>
          {con(tk.noiDung, sau)}
        </span>
      );
    }
    if (tk.loai === "code") {
      return (
        <code
          key={i}
          className="rounded-[6px] bg-nen-phu border border-vien px-1.5 py-0.5 text-[13px] font-mono"
        >
          {tk.noiDung}
        </code>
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
          className="underline font-medium text-den hover:text-xam break-words"
        >
          {tk.chu}
        </a>
      );
    }
    return <span key={i}>{tk.noiDung}</span>;
  });
}

const CANH: Record<Exclude<CanhCot, null>, string> = {
  trai: "text-left",
  giua: "text-center",
  phai: "text-right",
};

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
    <div
      className={`flex flex-col gap-2.5 text-[14px] leading-relaxed text-den break-words ${className}`}
    >
      {blocks.map((b, i) => {
        if (b.loai === "h") {
          return b.cap === 2 ? (
            <h3 key={i} className="m-0 mt-1 text-[17px] font-bold text-den">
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
                <li key={j} style={kieuThut(b.thut?.[j])}>
                  {renderInline(m)}
                </li>
              ))}
            </ul>
          );
        }
        if (b.loai === "ol") {
          return (
            <ol
              key={i}
              start={b.batDau}
              className="m-0 pl-6 list-decimal flex flex-col gap-1"
            >
              {b.muc.map((m, j) => (
                <li key={j} style={kieuThut(b.thut?.[j])}>
                  {renderInline(m)}
                </li>
              ))}
            </ol>
          );
        }
        if (b.loai === "quote") {
          return (
            <blockquote
              key={i}
              className="m-0 border-l-4 border-moc bg-kem rounded-r-[12px] px-3 py-2 text-den"
            >
              {renderInline(b.inlines)}
            </blockquote>
          );
        }
        if (b.loai === "hr") {
          return <hr key={i} className="my-1 border-0 border-t border-vien" />;
        }
        if (b.loai === "code") {
          return (
            <pre
              key={i}
              className="m-0 overflow-x-auto rounded-[12px] bg-nen-phu border border-vien p-3 text-[13px] font-mono whitespace-pre"
            >
              {b.noiDung}
            </pre>
          );
        }
        if (b.loai === "table") {
          return (
            <div key={i} className="max-w-full overflow-x-auto rounded-[12px] border border-vien">
              <table className="w-full border-collapse text-[13px]">
                <thead className="bg-kem">
                  <tr>
                    {b.dauBang.map((o, j) => (
                      <th
                        key={j}
                        className={`px-3 py-2 font-semibold border-b border-vien ${CANH[b.canh[j] ?? "trai"]}`}
                      >
                        {renderInline(o)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {b.dong.map((d, j) => (
                    <tr key={j} className="border-t border-vien first:border-t-0">
                      {d.map((o, k) => (
                        <td key={k} className={`px-3 py-2 align-top ${CANH[b.canh[k] ?? "trai"]}`}>
                          {renderInline(o)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        return (
          <p key={i} className="m-0" style={kieuThut(b.thut)}>
            {renderInline(b.inlines)}
          </p>
        );
      })}
    </div>
  );
}
