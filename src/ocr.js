// Embedded OCR. The worker, core, and language data never need a CDN.
let ocrWorker,
  ocrQueue = Promise.resolve();
async function createReader() {
  const api = (await import(await inflate(ocrCode.api))).default;
  const serveLanguage =
    "self.fetch=async url=>{if(!String(url).endsWith('/eng.traineddata.gz'))throw Error('Unexpected OCR asset');return new Response(Uint8Array.from(atob('" +
    ocrCode.lang +
    "'),ch=>ch.charCodeAt(0)))};\n";
  const combined = await Promise.all(
    [ocrCode.core, ocrCode.worker].map(async (t) => {
      const u = await inflate(t);
      const b = await (await fetch(u)).blob();
      URL.revokeObjectURL(u);
      return b;
    }),
  );
  const script = URL.createObjectURL(
      new Blob([serveLanguage, combined[0], '\n;\n', combined[1]], { type: 'text/javascript' }),
    ),
    core = '';

  const worker = await api.createWorker('eng', 1, {
    langPath: 'https://offline.invalid/ocr',
    workerPath: script,
    workerBlobURL: false,
    corePath: core + '#core.js',
    cacheMethod: 'none',
    errorHandler: (e) => console.warn(String(e).slice(0, 120)),
  });
  await worker.setParameters({ tessedit_pageseg_mode: '11', user_defined_dpi: '200' });
  return worker;
}
async function readWords(canvas, mode = 11) {
  const worker = await (ocrWorker ??= createReader());
  const { data } = await worker.recognize(
    canvas,
    { tessedit_pageseg_mode: String(mode) },
    { tsv: true, text: true },
  );
  return data.tsv
    .trim()
    .split('\n')
    .map((l) => l.split('\t'))
    .filter((a) => a[0] === '5' && a[11]?.trim())
    .map((a) => ({
      x: +a[6] + a[8] / 2,
      y: +a[7] + a[9] / 2,
      w: +a[8],
      h: +a[9],
      c: Math.round(+a[10]),
      text: a[11].trim(),
    }));
}
function letterSheet(image) {
  const w = image.width,
    h = image.height,
    scale = 3,
    pad = 40;
  let c = blank(w * scale + 2 * pad, h * scale + 2 * pad),
    a = c.getContext('2d');
  a.drawImage(image, pad, pad, w * scale, h * scale);
  let pix = a.getImageData(0, 0, c.width, c.height),
    p = pix.data;
  let cols = new Uint16Array(c.width),
    rows = new Uint16Array(c.height);
  for (let i = 0; i < p.length; i += 4) {
    let r = p[i],
      g = p[i + 1],
      b = p[i + 2],
      v = Math.max(r, g, b) < 155 && Math.max(r, g, b) - Math.min(r, g, b) < 55 ? 0 : 255;
    if (!v) {
      cols[(i / 4) % c.width]++;
      rows[Math.floor(i / 4 / c.width)]++;
    }
    p[i] = p[i + 1] = p[i + 2] = v;
  }
  for (let i = 0; i < p.length; i += 4)
    if (cols[(i / 4) % c.width] > c.height * 0.4 || rows[Math.floor(i / 4 / c.width)] > c.width * 0.4)
      p[i] = p[i + 1] = p[i + 2] = 255;
  a.putImageData(pix, 0, 0);
  return { c, pad, scale };
}
async function chartWords(image) {
  let { c, pad, scale } = letterSheet(image),
    words = await readWords(c);
  let result = words.map((v) => ({
    ...v,
    x: (v.x - pad) / scale,
    y: (v.y - pad) / scale,
    w: v.w / scale,
    h: v.h / scale,
  }));
  // Rotate a narrow band outside the numeric tick labels to read a vertical title.
  const ticks = result.filter(
    (v) => v.x < image.width * 0.24 && v.y < image.height * 0.88 && /^-?\d/.test(v.text),
  );
  if (ticks.length >= 3) {
    let stop = Math.floor(Math.min(...ticks.map((v) => v.x - v.w / 2)) - 2);
    if (stop > 21) {
      let rot = blank(c.height, stop * scale + pad * 2),
        a = rot.getContext('2d');
      a.translate(c.height, pad);
      a.rotate(Math.PI / 2);
      a.drawImage(c, pad, 0, stop * scale, c.height, 0, 0, stop * scale, c.height);
      const vertical = await readWords(rot, 7);
      result.vertical = vertical
        .filter((v) => v.c >= 28 && /[a-zA-Z%]/.test(v.text))
        .map((v) => v.text)
        .join(' ');
    }
  }
  if (
    !tickFit(
      result.filter((v) => v.y > image.height * 0.65),
      'x',
      image.width,
    ) &&
    ticks.length >= 3
  ) {
    const bits = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let lines = [],
      row;
    for (let j = pad + Math.floor(image.height * scale * 0.68); j < c.height - pad; j++) {
      let count = 0;
      for (let x = pad; x < c.width - pad; x++) if (!bits[4 * (j * c.width + x)]) count++;
      if (count < 7) {
        row = null;
        continue;
      }
      if (!row) {
        row = { start: j, end: j };
        lines.push(row);
      }
      row.end = j;
    }
    for (let row of lines.filter((r) => r.end - r.start > 20 && r.end - r.start < 98).slice(-3)) {
      if (
        result.some(
          (v) =>
            v.c >= 65 &&
            v.y * scale + pad >= row.start &&
            v.y * scale + pad <= row.end &&
            v.x > image.width * 0.25,
        )
      )
        continue;
      const strip = blank(c.width, row.end - row.start + 60);
      strip
        .getContext('2d')
        .drawImage(
          c,
          0,
          row.start,
          c.width,
          row.end - row.start + 1,
          0,
          30,
          c.width,
          row.end - row.start + 1,
        );
      const set = await readWords(strip, 7);
      for (let v of set)
        result.push({
          ...v,
          x: (v.x - pad) / scale,
          y: (row.start + v.y - 30 - pad) / scale,
          w: v.w / scale,
          h: v.h / scale,
        });
    }
  }
  return result;
}
// Consensus fit. Ignore a misread tick rather than letting it set the scale.
function tickFit(words, axis, span) {
  const entries = words
    .map((v) => {
      const match = v.text
        .replace(/−/g, '-')
        .replace(/,/g, '')
        .match(/^([$₹€£]?)(-?\d*\.?\d+)(%|[a-zA-Z]{1,4})?[-–.]?$/);
      return match && { p: v[axis], v: +match[2], unit: match[1] || match[3] || '', word: v };
    })
    .filter(Boolean)
    .slice(0, 80);
  let fit;
  for (let a of entries)
    for (let b of entries) {
      if (b.p - a.p < span * 0.12 || a.v === b.v) continue;
      let slope = (b.v - a.v) / (b.p - a.p);
      if (axis === 'x' ? slope < 0 : slope > 0) continue;
      let inliers = entries.filter(
        (c) => Math.abs((c.v - a.v) / slope + a.p - c.p) < Math.max(3, span * 0.012),
      );
      if (new Set(inliers.map((s) => s.v)).size < 3 || (fit && fit.n >= inliers.length)) continue;
      let n = inliers.length,
        x = inliers.reduce((a, e) => a + e.p, 0) / n,
        y = inliers.reduce((a, e) => a + e.v, 0) / n;
      slope =
        inliers.reduce((a, e) => a + (e.p - x) * (e.v - y), 0) /
        inliers.reduce((a, e) => a + (e.p - x) ** 2, 0);
      let sorted = inliers.sort((a, b) => a.p - b.p);
      fit = {
        n,
        slope,
        bias: y - slope * x,
        unit: sorted.find((k) => k.unit)?.unit || '',
        ticks: sorted.map((v) => v.v),
        first: sorted[0].p,
        last: sorted.at(-1).p,
      };
    }
  return fit;
}
function axisValue(f, p) {
  if (!f || p < f.first - (f.last - f.first) * 0.55 || p > f.last + (f.last - f.first) * 0.55) return null;
  let v = p * f.slope + f.bias,
    step = Math.abs(f.slope);
  if (Math.abs(v - Math.round(v)) < Math.min(0.18, step * 2.6)) return Math.round(v);
  return +v.toFixed(clamp(Math.ceil(-Math.log10(step)), 0, 5));
}
function calibrate(info, words, w, h) {
  let left = Math.min(...info.rows.map((s) => s.px)),
    bottom = Math.max(...info.rows.map((s) => s.py));
  let xwords = words.filter((v) => v.y > Math.max(h * 0.64, bottom - 3) && v.x > left - w * 0.1 && v.h >= 8);
  let ywords = words.filter((v) => v.x < Math.min(w * 0.28, left + 1) && v.h >= 8);
  let xf = tickFit(xwords, 'x', w),
    yf = tickFit(ywords, 'y', h);
  // Keep axis titles separate from ticks, captions and OCR fragments.
  let title = (list) =>
    list
      .filter((v) => v.c > 44 && /[a-zA-Z]{2}|[()%₹$]/.test(v.text) && !/^\d/.test(v.text))
      .sort((a, b) => a.x - b.x)
      .slice(0, 5)
      .map((v) => v.text)
      .join(' ');
  if (xf) {
    const rowY = xwords.filter((v) => /^\d/.test(v.text)).map((v) => v.y);
    info.xTitle =
      title(xwords.filter((v) => v.y > Math.min(...rowY) + 10)) ||
      (xf.ticks.every((n) => Number.isInteger(n) && n >= 1500 && n <= 2300) ? 'Year' : 'X');
    info.xUnit = xf.unit;
  }
  if (yf) {
    info.yUnit = yf.unit;
    info.yTitle =
      words.vertical || title(words.filter((v) => v.y < yf.first - 7 && v.x < w * 0.42)) || 'Value';
  }
  info.xFit = xf;
  info.yFit = yf;
  for (let row of info.rows) {
    let x = axisValue(xf, row.px),
      y = axisValue(yf, row.py);
    if (x != null) row.x = String(x);
    else {
      let near = xwords
        .filter(
          (v) =>
            v.y > bottom &&
            v.c >= 55 &&
            Math.abs(v.x - row.px) < Math.max(10, v.w * 0.55) &&
            !/^[^\w]+$/.test(v.text),
        )
        .sort((a, b) => Math.abs(a.x - row.px) - Math.abs(b.x - row.px))[0];
      if (near) row.x = near.text;
    }
    if (y != null) row.y = y;
  }
  info.ticks = [xf && xf.n + ' horizontal ticks', yf && yf.n + ' vertical ticks'].filter(Boolean).join(' · ');
  info.method = yf ? 'OCR estimate' : 'Scale missing';
  if (!xf && info.rows.some((r) => r.x)) info.xTitle = 'Category';
  const unitOf = (s) => s.match(/\(([^()]{1,12})\)\s*$/)?.[1] || '';
  for (const key of ['x', 'y']) {
    let title = info[key + 'Title'],
      unit = unitOf(title);
    if (unit) {
      info[key + 'Unit'] = unit;
      info[key + 'Title'] = title.slice(0, title.lastIndexOf('(')).trim();
    }
  }
  if (!yf && info.type === 'bar') {
    for (let r of info.rows) {
      let num = words.find(
        (v) =>
          v.c > 60 &&
          /^-?\d+(\.\d+)?$/.test(v.text) &&
          Math.abs(v.x - r.px) < 18 &&
          r.py - v.y > 4 &&
          r.py - v.y < 35,
      );
      if (num) r.y = +num.text;
    }
    if (info.rows.every((r) => r.y != null)) info.method = 'Printed values';
  }
}
function runOCR(m, c) {
  let info = m.info;
  info.pending = true;
  updateTools();
  const read = async () => {
    if (m !== model || !info.pending) return;
    let timer;
    try {
      const words = await Promise.race([
        chartWords(c),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(Error('OCR timeout')), 23000);
        }),
      ]);
      if (m !== model || !info.pending) return;
      calibrate(info, words, c.width, c.height);
    } catch (e) {
      info.method = 'OCR unavailable';
      console.warn(String(e).slice(0, 120));
    } finally {
      clearTimeout(timer);
      if (model === m && info.pending) {
        info.pending = false;
        updateTools();
        $('details').textContent = summary(m);
        $('status').textContent = confidence(info);
        if (learning) finishReading();
        if ($('dlg').open && $('rowsBody') && !$('editData')) dataWindow();
        if ($('chatState')) $('chatState').textContent = confidence(info);
      }
    }
  };
  ocrQueue = ocrQueue.then(read, read);
}
