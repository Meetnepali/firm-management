import type { ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * What the browser prints. The sheet is rendered next to the app root, hidden on screen; when printing, the app
 * (sidebar, toolbars, grids) is hidden instead and only the sheet shows. Print with `window.print()`.
 */
export function PrintSheet({ children }: { children: ReactNode }) {
  return createPortal(
    <div id="fm-print-sheet">
      <style>{`
        #fm-print-sheet { display: none; }
        @media print {
          @page { size: A4; margin: 14mm; }
          html, body { height: auto !important; background: #fff !important; }
          #root { display: none !important; }
          #fm-print-sheet { display: block; color: #000; font-size: 12px; line-height: 1.4; }
          #fm-print-sheet table { width: 100%; border-collapse: collapse; }
          #fm-print-sheet th, #fm-print-sheet td { border: 1px solid #444; padding: 4px 6px; text-align: left; vertical-align: top; }
          #fm-print-sheet th { background: #eee; }
          #fm-print-sheet .num { text-align: right; white-space: nowrap; }
          #fm-print-sheet thead { display: table-header-group; }
          #fm-print-sheet tr { break-inside: avoid; }
        }
      `}</style>
      {children}
    </div>,
    document.body,
  );
}

/** Firm name and address block at the head of a printed document. */
export function PrintLetterhead({ name, lines }: { name: string; lines: string[] }) {
  return (
    <header style={{ textAlign: "center", marginBottom: 10 }}>
      <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>{name}</h1>
      {lines.filter(Boolean).map((l) => (
        <div key={l}>{l}</div>
      ))}
    </header>
  );
}
