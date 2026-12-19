import katex from "katex";
import "katex/dist/katex.min.css";

// A formula cell: KaTeX, plus an optional plain-text note after it.
interface TexCell {
  tex: string;
  after?: string;
}
export type Cell = string | number | TexCell;

function CellContent({ cell }: { cell: Cell }) {
  if (typeof cell !== "object") return <>{cell}</>;
  const html = katex.renderToString(cell.tex, { throwOnError: false });
  return (
    <>
      <span className="docs-table-tex" dangerouslySetInnerHTML={{ __html: html }} />
      {cell.after && <small className="docs-table-after">{cell.after}</small>}
    </>
  );
}

// `stack` puts each row's cells on top of each other on phones, for rows whose formulas are too wide.
export function Table({
  head,
  rows,
  stack = false,
}: {
  head: readonly string[];
  rows: readonly (readonly Cell[])[];
  stack?: boolean;
}) {
  return (
    <table className={stack ? "docs-table docs-table-stack" : "docs-table"}>
      <thead>
        <tr>
          {head.map((h) => (
            <th key={h}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={typeof r[0] === "object" ? r[0].tex : r[0]}>
            {r.map((c, i) => (
              <td key={head[i]}>
                <CellContent cell={c} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function InlineTex({ tex }: { tex: string }) {
  const html = katex.renderToString(tex, { throwOnError: false });
  return <span className="docs-table-tex" dangerouslySetInnerHTML={{ __html: html }} />;
}

/** A formula on its own line. */
export function Formula({ tex }: { tex: string }) {
  const html = katex.renderToString(tex, { throwOnError: false, displayMode: true });
  return <div className="docs-formula" dangerouslySetInnerHTML={{ __html: html }} />;
}
