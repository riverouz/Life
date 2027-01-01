/** Page pictures into one PDF, written by hand: each page is one JPEG that fills the sheet. */
export type PdfPage = { jpeg: Blob; w: number; h: number };
const A5: [number, number] = [419.53, 595.28]; // points

export function toPdf(pages: readonly PdfPage[], [rawPw, rawPh]: [number, number] = A5): Blob {
  const pw = Number.isFinite(rawPw) && rawPw > 0 ? rawPw : A5[0];
  const ph = Number.isFinite(rawPh) && rawPh > 0 ? rawPh : A5[1];
  const parts: BlobPart[] = [];
  const at: number[] = [];
  let size = 0;
  const text = (s: string) => {
    parts.push(s);
    size += s.length; // plain ASCII throughout
  };
  const open = (n: number, body: string) => {
    at[n] = size;
    text(`${n} 0 obj\n${body}\n`);
  };
  text("%PDF-1.4\n");
  const page = (i: number) => 3 + i * 3;
  open(1, "<</Type/Catalog/Pages 2 0 R>>\nendobj");
  open(2, `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${page(i)} 0 R`).join(" ")}]>>\nendobj`);
  pages.forEach((p, i) => {
    const w = Number.isFinite(p.w) && p.w > 0 ? Math.max(1, Math.round(p.w)) : 1;
    const h = Number.isFinite(p.h) && p.h > 0 ? Math.max(1, Math.round(p.h)) : 1;
    const n = page(i), draw = `q ${pw} 0 0 ${ph} 0 0 cm /P Do Q`;
    open(n, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${pw} ${ph}]/Resources<</XObject<</P ${n + 2} 0 R>>>>/Contents ${n + 1} 0 R>>\nendobj`);
    open(n + 1, `<</Length ${draw.length}>>stream\n${draw}\nendstream\nendobj`);
    open(n + 2, `<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${p.jpeg.size}>>stream`);
    parts.push(p.jpeg);
    size += p.jpeg.size;
    text("\nendstream\nendobj\n");
  });
  const count = 3 + pages.length * 3, xref = size;
  text(`xref\n0 ${count}\n0000000000 65535 f \n${at.slice(1).map((x) => `${String(x).padStart(10, "0")} 00000 n \n`).join("")}`);
  text(`trailer\n<</Size ${count}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts, { type: "application/pdf" });
}
