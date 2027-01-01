// Minimal valid PDF 1.4 writer wrapping JPEG page streams directly in the browser.
// Zero dependencies; outputs a real downloadable multi-page PDF.

export interface PdfPageInput {
  jpegBytes: Uint8Array;
  widthPx: number;
  heightPx: number;
}

export type PdfPageSize = 'A4' | 'LETTER' | 'FIT';
export type PdfOrientation = 'AUTO' | 'PORTRAIT' | 'LANDSCAPE';
export type PdfMargin = 'NONE' | 'SMALL' | 'NORMAL';

const PAGE_POINTS: Record<'A4' | 'LETTER', [number, number]> = {
  A4: [595.28, 841.89],
  LETTER: [612, 792],
};

const MARGIN_POINTS: Record<PdfMargin, number> = {
  NONE: 0,
  SMALL: 18,
  NORMAL: 36,
};

export function buildPdfFromJpegs(
  pages: PdfPageInput[],
  pageSize: PdfPageSize,
  orientation: PdfOrientation,
  margin: PdfMargin
): Blob {
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0]; // object 0 unused
  let bytePos = 0;

  const push = (bytes: Uint8Array) => {
    chunks.push(bytes);
    bytePos += bytes.length;
  };
  const pushStr = (s: string) => push(enc.encode(s));

  const startObj = (id: number) => {
    offsets[id] = bytePos;
    pushStr(`${id} 0 obj\n`);
  };
  const endObj = () => pushStr('\nendobj\n');

  pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  // Object numbering:
  // 1: Catalog, 2: Pages
  // For page i (0..N-1): img = 3 + i*3, content = 4 + i*3, page = 5 + i*3
  const pageIds = pages.map((_, i) => 5 + i * 3);

  startObj(1);
  pushStr('<< /Type /Catalog /Pages 2 0 R >>');
  endObj();

  startObj(2);
  pushStr(`<< /Type /Pages /Count ${pages.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] >>`);
  endObj();

  pages.forEach((p, i) => {
    const imgId = 3 + i * 3;
    const contentId = 4 + i * 3;
    const pageId = 5 + i * 3;
    const m = MARGIN_POINTS[margin];

    let pw: number;
    let ph: number;
    if (pageSize === 'FIT') {
      pw = p.widthPx + m * 2;
      ph = p.heightPx + m * 2;
    } else {
      const [bw, bh] = PAGE_POINTS[pageSize];
      const landscape =
        orientation === 'LANDSCAPE' || (orientation === 'AUTO' && p.widthPx > p.heightPx);
      pw = landscape ? bh : bw;
      ph = landscape ? bw : bh;
    }

    const availW = Math.max(10, pw - m * 2);
    const availH = Math.max(10, ph - m * 2);
    const scale = Math.min(availW / p.widthPx, availH / p.heightPx);
    const drawW = p.widthPx * scale;
    const drawH = p.heightPx * scale;
    const x = (pw - drawW) / 2;
    const y = (ph - drawH) / 2;

    startObj(imgId);
    pushStr(
      `<< /Type /XObject /Subtype /Image /Width ${p.widthPx} /Height ${p.heightPx} ` +
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpegBytes.length} >>\nstream\n`
    );
    push(p.jpegBytes);
    pushStr('\nendstream');
    endObj();

    const contentStr = `q ${drawW.toFixed(2)} 0 0 ${drawH.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im0 Do Q`;
    const contentBytes = enc.encode(contentStr);
    startObj(contentId);
    pushStr(`<< /Length ${contentBytes.length} >>\nstream\n`);
    push(contentBytes);
    pushStr('\nendstream');
    endObj();

    startObj(pageId);
    pushStr(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw.toFixed(2)} ${ph.toFixed(2)}] ` +
      `/Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    endObj();
  });

  const xrefPos = bytePos;
  const totalObjs = offsets.length;
  pushStr(`xref\n0 ${totalObjs}\n0000000000 65535 f \n`);
  for (let id = 1; id < totalObjs; id++) {
    pushStr(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`);

  const merged = new Uint8Array(bytePos);
  let cursor = 0;
  for (const chunk of chunks) {
    merged.set(chunk, cursor);
    cursor += chunk.length;
  }
  return new Blob([merged], { type: 'application/pdf' });
}
