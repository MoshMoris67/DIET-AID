import 'server-only';
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';

const clean = (s: string) => s.replace(/\r/g, '').replace(/[^\x20-\x7E\n -ÿ]/g, '?');
const GREEN = rgb(0.09, 0.42, 0.27), INK = rgb(0.15, 0.2, 0.18), MUTED = rgb(0.4, 0.45, 0.43);

/** Minimal branded PDF writer with wrapping and page breaks. */
export async function createPdf(title: string, subtitle?: string) {
  const doc = await PDFDocument.create(); const font = await doc.embedFont(StandardFonts.Helvetica); const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  let page: PDFPage; let y = 0; const W = 595, H = 842, M = 48;
  const newPage = (first = false) => {
    page = doc.addPage([W, H]);
    if (first) { page.drawRectangle({ x: 0, y: H - 78, width: W, height: 78, color: GREEN }); page.drawText('Diet Aid Nutrition Consultants', { x: M, y: H - 36, size: 17, font: bold, color: rgb(1, 1, 1) }); page.drawText(clean(title).toUpperCase(), { x: M, y: H - 56, size: 9.5, font, color: rgb(0.9, 0.95, 0.92) }); y = H - 110; }
    else y = H - M;
  };
  newPage(true);
  const ensure = (h: number) => { if (y - h < M + 20) newPage(); };
  const wrap = (text: string, f: PDFFont, size: number, width: number): string[] => {
    const lines: string[] = [];
    for (const para of clean(text).split('\n')) {
      let line = '';
      for (const word of para.split(/\s+/)) { const t = line ? `${line} ${word}` : word; if (f.widthOfTextAtSize(t, size) > width && line) { lines.push(line); line = word; } else line = t; }
      lines.push(line);
    }
    return lines;
  };
  const api = {
    subtitle: () => { if (subtitle) { page.drawText(clean(subtitle), { x: M, y, size: 10, font, color: MUTED }); y -= 22; } return api; },
    heading: (t: string) => { ensure(34); y -= 8; page.drawText(clean(t), { x: M, y, size: 12.5, font: bold, color: GREEN }); y -= 6; page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.6, color: GREEN }); y -= 16; return api; },
    para: (t: string | null | undefined, opts: { size?: number; bold?: boolean; color?: ReturnType<typeof rgb> } = {}) => {
      const size = opts.size ?? 10.5; for (const l of wrap(t?.trim() ? t : '-', opts.bold ? bold : font, size, W - 2 * M)) { ensure(size + 5); page.drawText(l, { x: M, y, size, font: opts.bold ? bold : font, color: opts.color ?? INK }); y -= size + 4.5; } y -= 4; return api;
    },
    kv: (k: string, v: string) => { ensure(16); page.drawText(clean(k), { x: M, y, size: 9.5, font, color: MUTED }); page.drawText(clean(v).slice(0, 80), { x: M + 130, y, size: 10.5, font: bold, color: INK }); y -= 16; return api; },
    gap: (n = 8) => { y -= n; return api; },
  };
  const finish = async () => {
    doc.getPages().forEach((p, i, all) => p.drawText(`Page ${i + 1} of ${all.length} - generated from approved records`, { x: M, y: 24, size: 8, font, color: MUTED }));
    return doc.save();
  };
  return { ...api, finish };
}
