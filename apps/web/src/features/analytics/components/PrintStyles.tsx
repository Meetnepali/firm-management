/**
 * Print CSS for the analytics screens (Print = `window.print()`). While one of these pages is mounted it turns the app
 * shell into a plain document: no sidebar, no scroll containers, no controls. Parts of a page opt out with `print:hidden`.
 */
const CSS = `
@media print {
  @page { margin: 12mm; }
  html, body, #root { height: auto !important; overflow: visible !important; background: #fff !important; }
  body:has([data-analytics-print]) > #root > div,
  body:has([data-analytics-print]) main { height: auto !important; min-width: 0 !important; overflow: visible !important; display: block !important; }
  body:has([data-analytics-print]) aside:not([data-print-keep]) { display: none !important; }
  [data-analytics-print] { padding: 0 !important; }
  [data-analytics-print] * { overflow: visible !important; box-shadow: none !important; }
  [data-analytics-print] [data-print-flow] { min-height: 0 !important; }
  [data-analytics-print] thead { position: static !important; display: table-header-group; }
  [data-analytics-print] tr { break-inside: avoid; }
}
`;

export function PrintStyles() {
  return <style>{CSS}</style>;
}
