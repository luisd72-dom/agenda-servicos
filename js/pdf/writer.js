// Minimal dependency-free PDF 1.4 writer (Helvetica / Helvetica-Bold, WinAnsi).
// Pure ES module: no DOM APIs, usable in the browser and in Node.

const A4 = { w: 595.28, h: 841.89 };

const WIN = new Map([
  [0x20ac, 0x80], [0x201a, 0x82], [0x201e, 0x84], [0x2026, 0x85], [0x2013, 0x96],
  [0x2014, 0x97], [0x2018, 0x91], [0x2019, 0x92], [0x201c, 0x93], [0x201d, 0x94],
  [0x2022, 0x95], [0x2030, 0x89]
]);

// Core AFM widths for Helvetica, characters 32..126.
const HELV = ('278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 ' +
  '556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 ' +
  '500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 ' +
  '333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 ' +
  '500 722 500 500 500 334 260 334 584').split(' ').map(Number);

// Core AFM widths for Helvetica-Bold, characters 32..126.
const HELV_BOLD = ('278 333 474 556 556 889 722 278 333 333 389 584 278 333 278 278 556 556 556 ' +
  '556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 ' +
  '278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 ' +
  '556 278 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 ' +
  '611 556 778 556 556 500 389 280 389 584').split(' ').map(Number);

const num = (n) => {
  const v = Math.round(Number(n) * 1000) / 1000;
  return String(Object.is(v, -0) ? 0 : v);
};
const rgb = (c) => c.map(num).join(' ');
const esc = (s) => s.replace(/[()\\]/g, (m) => '\\' + m);

function encodeText(value) {
  let out = '';
  for (const ch of String(value ?? '')) {
    const cp = ch.codePointAt(0);
    if (cp >= 32 && cp <= 255) out += ch;
    else if (WIN.has(cp)) out += String.fromCharCode(WIN.get(cp));
    else out += '?';
  }
  return out;
}

function pdfDate() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `D:${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}` +
    `${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}+00'00'`;
}

export class PdfWriter {
  constructor({ title = 'Documento', author = 'Agenda de Serviços', subject = '' } = {}) {
    this.title = title;
    this.author = author;
    this.subject = subject;
    this.pages = [];
    this._i = -1;
    this._footer = null;
    this.pageWidth = A4.w;
    this.pageHeight = A4.h;
  }

  addPage(orientation = 'portrait') {
    const [w, h] = orientation === 'landscape' ? [A4.h, A4.w] : [A4.w, A4.h];
    this.pages.push({ w, h, ops: [] });
    this.pageWidth = w;
    this.pageHeight = h;
    this._i = this.pages.length - 1;
    return this._i;
  }

  get pageCount() {
    return this.pages.length;
  }

  setFooter(fn) {
    this._footer = fn;
  }

  _ops() {
    const page = this.pages[this._i];
    if (!page) throw new Error('PdfWriter: addPage() must be called first');
    return page.ops;
  }

  _measure(text, size, bold) {
    const table = bold ? HELV_BOLD : HELV;
    let units = 0;
    for (const ch of text) {
      const cp = ch.charCodeAt(0);
      if (cp >= 32 && cp <= 126) units += table[cp - 32];
      else if (cp === 0x85 || cp === 0x97) units += 1000;
      else units += 556;
    }
    return (units / 1000) * size;
  }

  textWidth(text, size = 9, bold = false) {
    return this._measure(encodeText(text), size, bold);
  }

  text(value, { x = 0, y = 0, size = 9, bold = false, color = [0, 0, 0], align = 'left', maxWidth = null } = {}) {
    let text = encodeText(value);
    let width = this._measure(text, size, bold);
    if (maxWidth != null && width > maxWidth) {
      const ellipsis = '\x85';
      while (text.length && this._measure(text + ellipsis, size, bold) > maxWidth) text = text.slice(0, -1);
      text = text.replace(/\s+$/, '') + ellipsis;
      width = this._measure(text, size, bold);
    }
    const px = align === 'right' ? x - width : align === 'center' ? x - width / 2 : x;
    const font = bold ? 'F2' : 'F1';
    this._ops().push(`BT /${font} ${num(size)} Tf ${rgb(color)} rg 1 0 0 1 ${num(px)} ${num(this.pageHeight - y)} Tm (${esc(text)}) Tj ET`);
    return width;
  }

  rect(x, y, w, h, { fill = null, stroke = null, lineWidth = 0.5 } = {}) {
    const parts = [];
    if (fill) parts.push(`${rgb(fill)} rg`);
    if (stroke) parts.push(`${rgb(stroke)} RG ${num(lineWidth)} w`);
    const op = fill && stroke ? 'B' : fill ? 'f' : 'S';
    parts.push(`${num(x)} ${num(this.pageHeight - y - h)} ${num(w)} ${num(h)} re ${op}`);
    this._ops().push(parts.join(' '));
  }

  line(x1, y1, x2, y2, { color = [0, 0, 0], width = 0.5 } = {}) {
    this._ops().push(`${rgb(color)} RG ${num(width)} w ${num(x1)} ${num(this.pageHeight - y1)} m ${num(x2)} ${num(this.pageHeight - y2)} l S`);
  }

  finish() {
    if (!this.pages.length) this.addPage();
    if (this._footer) {
      this.pages.forEach((page, i) => {
        this._i = i;
        this.pageWidth = page.w;
        this.pageHeight = page.h;
        this._footer(this, i, this.pages.length);
      });
    }
    return this._build();
  }

  _build() {
    const objs = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      `<< /Type /Pages /Kids [${this.pages.map((_, i) => `${7 + 2 * i} 0 R`).join(' ')}] /Count ${this.pages.length} >>`,
      `<< /Title (${esc(encodeText(this.title))}) /Author (${esc(encodeText(this.author))}) ` +
        `/Subject (${esc(encodeText(this.subject))}) /Producer (${esc(encodeText('Agenda de Serviços'))}) /CreationDate (${pdfDate()}) >>`,
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'
    ];
    this.pages.forEach((page, i) => {
      const content = page.ops.join('\n');
      objs.push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
      objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(page.w)} ${num(page.h)}] ` +
        `/Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents ${6 + 2 * i} 0 R >>`);
    });

    const chunks = [];
    let length = 0;
    const put = (s) => {
      const bytes = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i += 1) bytes[i] = s.charCodeAt(i) & 0xff;
      chunks.push(bytes);
      length += bytes.length;
    };

    put('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    const offsets = [0];
    objs.forEach((body, i) => {
      offsets.push(length);
      put(`${i + 1} 0 obj\n${body}\nendobj\n`);
    });
    const xref = length;
    put(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`);
    for (let i = 1; i <= objs.length; i += 1) {
      put(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
    }
    put(`trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

    const out = new Uint8Array(length);
    let pos = 0;
    for (const chunk of chunks) {
      out.set(chunk, pos);
      pos += chunk.length;
    }
    return out;
  }
}
