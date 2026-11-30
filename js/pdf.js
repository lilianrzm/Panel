/*
 * Generador de PDF sin librerías externas (texto, tablas y barras).
 * Usa las fuentes estándar Helvetica con codificación WinAnsi (acentos y ñ).
 */
const PDF = (() => {
  // Anchos de Helvetica (1/1000 em) para los caracteres 32–126
  const W = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556,
    278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722,
    667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556,
    333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  const EXTRA = { '—': 1000, '–': 556, '…': 1000, '·': 278, '“': 333, '”': 333, '‘': 222, '’': 222, '•': 350, '€': 556, '¿': 611, '¡': 333, '°': 400, '%': 889 };
  const CP1252 = { 0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A,
    0x2039: 0x8B, 0x0152: 0x8C, 0x017D: 0x8E, 0x2018: 0x91, 0x2019: 0x92, 0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
    0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C, 0x017E: 0x9E, 0x0178: 0x9F };

  function charW(ch) {
    if (EXTRA[ch]) return EXTRA[ch];
    const base = ch.normalize('NFD')[0];
    const c = base.charCodeAt(0);
    return c >= 32 && c <= 126 ? W[c - 32] : 556;
  }
  function textWidth(s, size, bold) {
    let w = 0;
    for (const ch of String(s)) w += charW(ch);
    return (w * size / 1000) * (bold ? 1.07 : 1);
  }
  function fit(s, max, size, bold) {
    s = String(s === null || s === undefined ? '' : s).replace(/\s+/g, ' ').trim();
    if (textWidth(s, size, bold) <= max) return s;
    while (s.length && textWidth(s + '…', size, bold) > max) s = s.slice(0, -1);
    return s + '…';
  }
  // Parte un texto en líneas que caben en el ancho (máximo maxLines)
  function wrap(s, max, size, maxLines) {
    const words = String(s === null || s === undefined ? '' : s).replace(/\s+/g, ' ').trim().split(' ');
    const lines = [];
    let cur = '';
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if (textWidth(t, size) <= max || !cur) cur = t;
      else { lines.push(cur); cur = w; }
      if (lines.length === maxLines) break;
    }
    if (lines.length < maxLines && cur) lines.push(cur);
    const used = lines.join(' ').length;
    const full = words.join(' ');
    if (used < full.length && lines.length) lines[lines.length - 1] = fit(lines[lines.length - 1] + ' …', max, size).replace(/ …$/, '…');
    return lines.length ? lines : [''];
  }
  // Texto → cadena PDF (WinAnsi, con escapes)
  function enc(s) {
    let out = '';
    for (const ch of String(s)) {
      let c = ch.codePointAt(0);
      if (c > 255) {
        if (CP1252[c]) c = CP1252[c];
        else { const b = ch.normalize('NFD').charCodeAt(0); c = b < 256 ? b : 63; }
      }
      if (c === 40 || c === 41 || c === 92) out += '\\' + String.fromCharCode(c);
      else if (c < 32 || c > 126) out += '\\' + c.toString(8).padStart(3, '0');
      else out += String.fromCharCode(c);
    }
    return out;
  }
  function rgb(hex) {
    const m = /^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/.exec(String(hex));
    if (m) return [m[1], m[2], m[3]].map(v => (v / 255).toFixed(3)).join(' ');
    const h = String(hex || '#000').replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map(x => x + x).join('') : h, 16);
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255].map(v => v.toFixed(3)).join(' ');
  }

  // Documento en hoja carta horizontal; coordenadas desde arriba a la izquierda
  function create({ width = 792, height = 612, margin = 36 } = {}) {
    const pages = [];
    let page = null;
    const doc = {
      W: width, H: height, M: margin, y: margin,
      get contentW() { return width - margin * 2; },
      addPage() { page = { ops: [] }; pages.push(page); doc.y = margin; return doc; },
      text(x, y, s, { size = 9, bold = false, color = '#1f2933', align = 'left', maxW = null } = {}) {
        let t = maxW ? fit(s, maxW, size, bold) : String(s);
        let xx = x;
        const w = textWidth(t, size, bold);
        if (align === 'right') xx = x - w;
        else if (align === 'center') xx = x - w / 2;
        page.ops.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${rgb(color)} rg ${xx.toFixed(2)} ${(height - y - size * 0.8).toFixed(2)} Td (${enc(t)}) Tj ET`);
        return w;
      },
      rect(x, y, w, h, { fill = null, stroke = null, lw = 0.5 } = {}) {
        const r = `${x.toFixed(2)} ${(height - y - h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re`;
        if (fill && stroke) page.ops.push(`${rgb(fill)} rg ${rgb(stroke)} RG ${lw} w ${r} B`);
        else if (fill) page.ops.push(`${rgb(fill)} rg ${r} f`);
        else if (stroke) page.ops.push(`${rgb(stroke)} RG ${lw} w ${r} S`);
      },
      line(x1, y1, x2, y2, { color = '#d9dee5', lw = 0.5 } = {}) {
        page.ops.push(`${rgb(color)} RG ${lw} w ${x1.toFixed(2)} ${(height - y1).toFixed(2)} m ${x2.toFixed(2)} ${(height - y2).toFixed(2)} l S`);
      },
      ensure(h, onNewPage) {
        if (doc.y + h > height - margin - 14) { doc.addPage(); if (onNewPage) onNewPage(); return true; }
        return false;
      },
      /*
       * Tabla con salto de página automático (repite encabezados).
       * cols: [{ header, w (fracción), align, color?(row,i) }]; rows: arreglos de texto
       */
      table(cols, rows, { size = 8, rowH = 15, headFill = '#1f3a5f', zebra = '#f5f7fa', totalRow = null } = {}) {
        const X = margin, TW = doc.contentW;
        const xs = [];
        let acc = X;
        cols.forEach(c => { xs.push(acc); acc += c.w * TW; });
        const lineH = size + 2.5;
        const drawHead = () => {
          doc.rect(X, doc.y, TW, rowH + 2, { fill: headFill });
          cols.forEach((c, i) => {
            const cw = c.w * TW;
            const tx = c.align === 'right' ? xs[i] + cw - 4 : xs[i] + 4;
            doc.text(tx, doc.y + (rowH + 2 - size) / 2, c.header, { size, bold: true, color: '#ffffff', align: c.align || 'left', maxW: cw - 8 });
          });
          doc.y += rowH + 2;
        };
        doc.ensure(rowH * 2 + 4); // que el encabezado no quede solo al final de la hoja
        drawHead();
        const all = totalRow ? [...rows, totalRow] : rows;
        all.forEach((r, ri) => {
          const isTotal = totalRow && ri === all.length - 1;
          // Columnas largas (wrap) usan varias líneas
          const cells = cols.map((c, i) => c.wrap ? wrap(r[i], c.w * TW - 8, size, c.maxLines || 4) : [r[i]]);
          const lines = Math.max(1, ...cells.map(x => x.length));
          const h = lines > 1 ? lines * lineH + (rowH - lineH) : rowH;
          doc.ensure(h, drawHead);
          if (isTotal) doc.rect(X, doc.y, TW, h, { fill: '#e6ecf4' });
          else if (ri % 2 === 1) doc.rect(X, doc.y, TW, h, { fill: zebra });
          cols.forEach((c, i) => {
            const cw = c.w * TW;
            const tx = c.align === 'right' ? xs[i] + cw - 4 : xs[i] + 4;
            const color = c.color ? c.color(r, ri) : '#1f2933';
            cells[i].forEach((ln, li) => {
              doc.text(tx, doc.y + (rowH - size) / 2 + li * lineH, ln, { size, bold: isTotal || !!c.bold, color, align: c.align || 'left', maxW: cw - 8 });
            });
          });
          doc.line(X, doc.y + h, X + TW, doc.y + h);
          doc.y += h;
        });
        doc.y += 10;
      },
      // Barras horizontales sencillas
      bars(items, { size = 8, barH = 11, gap = 5, labelW = 190, color = '#1f3a5f' } = {}) {
        const max = Math.max(1, ...items.map(i => i.value));
        const X = margin, TW = doc.contentW;
        const trackW = TW - labelW - 60;
        items.forEach(it => {
          doc.ensure(barH + gap);
          doc.text(X, doc.y + (barH - size) / 2, it.label, { size, maxW: labelW - 8 });
          doc.rect(X + labelW, doc.y, trackW, barH, { fill: '#eef1f5' });
          doc.rect(X + labelW, doc.y, Math.max(2, trackW * it.value / max), barH, { fill: it.color || color });
          doc.text(X + labelW + trackW + 6, doc.y + (barH - size) / 2, String(it.value) + (it.suffix || ''), { size, bold: true });
          doc.y += barH + gap;
        });
        doc.y += 6;
      },
      // Polígonos (anillos en coordenadas de página desde arriba)
      poly(rings, { fill = null, stroke = null, lw = 0.4 } = {}) {
        let d = '';
        rings.forEach(r => {
          if (r.length < 3) return;
          d += `${r[0][0].toFixed(1)} ${(height - r[0][1]).toFixed(1)} m `;
          for (let i = 1; i < r.length; i++) d += `${r[i][0].toFixed(1)} ${(height - r[i][1]).toFixed(1)} l `;
          d += 'h ';
        });
        if (!d) return;
        if (fill && stroke) page.ops.push(`${rgb(fill)} rg ${rgb(stroke)} RG ${lw} w ${d}B*`);
        else if (fill) page.ops.push(`${rgb(fill)} rg ${d}f*`);
        else if (stroke) page.ops.push(`${rgb(stroke)} RG ${lw} w ${d}S`);
      },
      clip(x, y, w, h) { page.ops.push(`q ${x.toFixed(2)} ${(height - y - h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re W n`); },
      unclip() { page.ops.push('Q'); },
      // Dona: ángulos en pantalla desde arriba y en sentido del reloj
      donut(cx, cy, R, r, slices, { center = '', sub = '' } = {}) {
        const total = slices.reduce((a, x) => a + x.value, 0);
        const Y = v => (height - v).toFixed(2);
        const P = (rad, a) => [cx + rad * Math.cos(a), cy + rad * Math.sin(a)];
        const arc = (rad, a0, a1) => { // curvas Bézier de a0 a a1
          let ops = '';
          const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / (Math.PI / 2)));
          const d = (a1 - a0) / n;
          for (let i = 0; i < n; i++) {
            const s0 = a0 + d * i, s1 = s0 + d, k = 4 / 3 * Math.tan(d / 4);
            const [x0, y0] = P(rad, s0), [x3, y3] = P(rad, s1);
            const x1 = x0 - k * rad * Math.sin(s0), y1 = y0 + k * rad * Math.cos(s0);
            const x2 = x3 + k * rad * Math.sin(s1), y2 = y3 - k * rad * Math.cos(s1);
            ops += ` ${x1.toFixed(2)} ${Y(y1)} ${x2.toFixed(2)} ${Y(y2)} ${x3.toFixed(2)} ${Y(y3)} c`;
          }
          return ops;
        };
        if (!total) {
          doc.text(cx, cy - 4, 'Sin datos', { size: 9, color: '#6b7280', align: 'center' });
          return;
        }
        let a = -Math.PI / 2;
        slices.filter(x => x.value > 0).forEach(x => {
          const da = (x.value / total) * Math.PI * 2;
          const a1 = a + da - (slices.filter(z => z.value > 0).length > 1 ? 0.012 : 0);
          const [ox, oy] = P(R, a), [ix, iy] = P(r, a1);
          page.ops.push(`${rgb(x.color)} rg ${ox.toFixed(2)} ${Y(oy)} m${arc(R, a, a1)} ${ix.toFixed(2)} ${Y(iy)} l${arc(r, a1, a)} h f`);
          a += da;
        });
        if (center) doc.text(cx, cy - 12, center, { size: 18, bold: true, align: 'center' });
        if (sub) doc.text(cx, cy + 8, sub, { size: 8, color: '#6b7280', align: 'center' });
      },
      // Leyenda en lista (cuadro de color, texto, número y %)
      legend(x, y, w, items, { size = 8.5, rowH = 14 } = {}) {
        const total = items.reduce((a, i) => a + i.value, 0);
        items.forEach((it, i) => {
          const yy = y + i * rowH;
          doc.rect(x, yy + 2, 8, 8, { fill: it.color });
          doc.text(x + 14, yy + 1, it.label, { size, maxW: w - 80 });
          doc.text(x + w - 34, yy + 1, String(it.value), { size, bold: true, align: 'right' });
          doc.text(x + w, yy + 1, `${total ? Math.round(it.value / total * 100) : 0}%`, { size, color: '#6b7280', align: 'right' });
        });
        return items.length * rowH;
      },
      // Arma el archivo PDF
      blob({ footer } = {}) {
        if (footer) pages.forEach((p, i) => {
          page = p;
          doc.line(margin, height - margin + 2, width - margin, height - margin + 2, { color: '#d9dee5' });
          doc.text(margin, height - margin + 6, footer, { size: 7, color: '#6b7280' });
          doc.text(width - margin, height - margin + 6, `Página ${i + 1} de ${pages.length}`, { size: 7, color: '#6b7280', align: 'right' });
        });
        const objs = [];
        objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
        objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
        objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
        const kids = [];
        let n = 5;
        pages.forEach(p => {
          const content = p.ops.join('\n');
          objs[n] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
          objs[n + 1] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${n} 0 R >>`;
          kids.push(`${n + 1} 0 R`);
          n += 2;
        });
        objs[2] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${pages.length} >>`;
        let out = '%PDF-1.4\n%âãÏÓ\n';
        const offsets = [];
        for (let i = 1; i < objs.length; i++) {
          offsets[i] = out.length;
          out += `${i} 0 obj\n${objs[i]}\nendobj\n`;
        }
        const xref = out.length;
        out += `xref\n0 ${objs.length}\n0000000000 65535 f \n`;
        for (let i = 1; i < objs.length; i++) out += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
        out += `trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
        const bytes = new Uint8Array(out.length);
        for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
        return new Blob([bytes], { type: 'application/pdf' });
      }
    };
    doc.addPage();
    return doc;
  }

  return { create, textWidth, fit };
})();
