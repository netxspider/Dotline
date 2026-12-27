// Measure coloured regions separately before line thinning. No file-name hints.
const kinds = {
  plot: 'Line graph',
  multi: 'Multi-line graph',
  bar: 'Bar chart',
  pie: 'Pie chart',
  geometry: 'Geometry',
  circuit: 'Circuit',
  lines: 'Line drawing',
  raw: 'All strokes',
};
function scanColours(image) {
  const { width: w, height: h, data: p } = image,
    n = w * h,
    ink = new Uint8Array(n),
    hue = new Int16Array(n).fill(-1),
    hist = new Uint32Array(36);
  let coloured = 0;
  for (let i = 0; i < n; i++) {
    let r = p[i * 4],
      g = p[i * 4 + 1],
      b = p[i * 4 + 2],
      mx = Math.max(r, g, b),
      mn = Math.min(r, g, b),
      delta = mx - mn;
    if (delta < 60 || mx < 58) continue;
    const f = mx === r ? (g - b) / delta : mx === g ? 2 + (b - r) / delta : 4 + (r - g) / delta;
    hue[i] = (Math.round(6 * f) + 36) % 36;
    hist[hue[i]]++;
    coloured++;
  }
  const sat = coloured > n * 0.002,
    delta = (a, b) => Math.min(Math.abs(a - b), 36 - Math.abs(a - b));
  let peaks = [...hist.keys()]
    .sort((a, b) => hist[b] - hist[a])
    .reduce((arr, k) => {
      if (hist[k] > Math.max(n * 0.0008, coloured * 0.035) && arr.every((x) => delta(k, x) > 2)) arr.push(k);
      return arr;
    }, [])
    .slice(0, 8);
  let bin = Array.from({ length: 36 }, (_, h) =>
    peaks.reduce((k, t, i) => (k < 0 || delta(h, t) < delta(h, peaks[k]) ? i : k), -1),
  );
  const series = peaks.map((k, id) => ({ id, l: w, r: 0, t: h, b: 0, hue: k * 10, n: 0 }));
  let l = w,
    r = 0,
    t = h,
    b = 0,
    count = 0;
  for (let i = 0; i < n; i++) {
    let x = i % w,
      y = (i / w) | 0;
    if (sat ? hue[i] < 0 : Math.max(p[4 * i], p[4 * i + 1], p[4 * i + 2]) > 110) continue;
    let k = bin[hue[i]],
      s = series[k];
    if (s) {
      s.l = Math.min(s.l, x);
      s.r = Math.max(s.r, x);
      s.t = Math.min(s.t, y);
      s.b = Math.max(s.b, y);
      s.n++;
    }
    ink[i] = s ? k + 1 : 1;
    count++;
    l = Math.min(l, x);
    r = Math.max(r, x);
    t = Math.min(t, y);
    b = Math.max(b, y);
  }
  return { w, h, l, r, t, b, ink, sat, series, count };
}
function detectBars({ ink, w, h }) {
  let cols = [];
  for (let x = 0; x < w; x++) {
    let longest = 0,
      top = 0,
      bot = 0,
      run = 0;
    for (let y = 0; y < h; y++) {
      if (ink[y * w + x]) run++;
      else run = 0;
      if (run > longest) {
        longest = run;
        top = y - run + 1;
        bot = y;
      }
    }
    if (longest < h * 0.052) continue;
    let q = cols.at(-1);
    if (!q || x - q.r > 1 || Math.abs(q.top - top) > 4 || Math.abs(q.bot - bot) > 4)
      cols.push({ l: x, r: x, top, bot });
    else q.r = x;
  }
  let boxes = cols.filter((k) => k.r - k.l >= Math.max(6, w * 0.014));
  if (boxes.length < 2 || boxes.length > 40) return;
  let base = boxes.map((q) => q.bot).sort((a, b) => a - b)[Math.floor(boxes.length / 2)];
  boxes = boxes.filter((q) => Math.abs(q.bot - base) < h * 0.024);
  if (boxes.length < 2 || boxes.at(-1).r - boxes[0].l < w * 0.24) return;
  const paths = boxes.map(({ l, r, top: y, bot: b }) => [
    [l, b],
    [l, y],
    [(l + r) / 2, y],
    [r, y],
    [r, b],
    [l, b],
  ]);
  return {
    type: 'bar',
    paths,
    mode: 'lines',
    picks: paths.map((_, k) => ({ k, i: 2 })),
    basis: 'Common baseline and rectangular bars',
  };
}
function detectPie({ w, h, ink, sat, series }) {
  if (!sat || series.length < 2) return;
  // Find the circular mass, excluding small specks, title and legend.
  function range(n, m, transpose) {
    let counts = Array.from({ length: n }, (_, i) => {
      let sum = 0;
      for (let j = 0; j < m; j++) if (ink[transpose ? i * w + j : j * w + i]) sum++;
      return sum;
    });
    let high = Math.max(...counts);
    return [counts.findIndex((c) => c > high * 0.14), counts.findLastIndex((c) => c > high * 0.14)];
  }
  const [l, r] = range(w, h, false),
    [t, b] = range(h, w, true),
    cx = (l + r) / 2,
    cy = (t + b) / 2,
    rad = (r - l + b - t) / 4;
  if (rad < 35 || Math.abs(r - l - b + t) > rad * 0.16) return;
  function at(i, f) {
    const a = (i * Math.PI) / 180;
    return ink[Math.round(cy + rad * f * Math.sin(a)) * w + Math.round(cx + rad * f * Math.cos(a))] || 0;
  }
  let votes = [],
    filled = 0,
    outside = 0;
  for (let a = 0; a < 360; a++) {
    let v = [0.35, 0.55, 0.72, 0.88].map((f) => at(a, f)).filter(Boolean);
    filled += v.length;
    outside += !!at(a, 1.08);
    let key = v.sort((j, k) => v.filter((z) => z === k).length - v.filter((z) => z === j).length)[0];
    votes.push(key);
  }
  if (filled < 1280 || outside > 42) return;
  for (let i = 0; i < 720; i++) if (!votes[i % 360]) votes[i % 360] = votes[(i + 359) % 360];
  let cuts = votes.map((v, i) => (v !== votes[(i + 359) % 360] ? i : -1)).filter((a) => a >= 0);
  cuts = cuts.filter((a, i) => (cuts[(i + 1) % cuts.length] - a + 360) % 360 >= 4);
  if (cuts.length < 2 || cuts.length > 15) return;
  let pt = (deg, f = 1) => [
    cx + rad * f * Math.cos((deg * Math.PI) / 180),
    cy + rad * f * Math.sin((deg * Math.PI) / 180),
  ];
  let paths = [],
    picks = [];
  for (let [k, a] of cuts.entries()) {
    const span = (cuts[k + 1] ?? cuts[0] + 360) - a,
      steps = 2 * Math.ceil(span / 8);
    paths.push([
      [cx, cy],
      ...Array.from({ length: steps + 1 }, (_, i) => pt(a + (span * i) / steps)),
      [cx, cy],
    ]);
    picks.push({
      k,
      i: 1 + steps / 2,
      percent: Math.round((span / 3.6) * 10) / 10,
      label: 'Slice ' + (k + 1),
    });
  }
  return {
    type: 'pie',
    mode: 'lines',
    paths,
    picks,
    basis: 'Radial colour boundaries. Shares estimated from angles',
  };
}
function distinctLines(image, scan, threshold) {
  let series = scan.series.filter((s) => s.r - s.l > scan.w * 0.33 && s.n > scan.w * 1.2);
  if (series.length < 2 || series.length > 5) return;
  series.sort((a, b) => a.hue - b.hue);
  const paths = [],
    picks = [],
    names = [],
    marked = [],
    colours = [];
  for (const s of series) {
    let p = new Uint8ClampedArray(image.data.length).fill(255);
    scan.ink.forEach((v, i) => {
      if (v === s.id + 1) {
        p[4 * i] = 15;
        p[4 * i + 1] = 65;
        p[4 * i + 2] = 200;
      }
    });
    let res;
    try {
      res = extract({ data: p, width: scan.w, height: scan.h }, 'plot', threshold, forest);
    } catch {
      return;
    }
    let groups = res.paths
        .filter((path) => path.at(-1)[0] - path[0][0] > scan.w * 0.02)
        .sort((a, b) => a[0][0] - b[0][0]),
      curve = [];
    for (let line of groups) {
      if (curve.length && (dist(curve.at(-1), line[0]) > scan.w * 0.055 || curve.at(-1)[0] - line[0][0] > 5))
        return;
      curve.push(...line);
    }
    if (!curve.length || curve.at(-1)[0] - curve[0][0] < scan.w * 0.33) return;
    let k = paths.length;
    paths.push(curve);
    marked.push(!!res.marked);
    let name = [
      'Red',
      'Orange',
      'Yellow',
      'Lime',
      'Green',
      'Teal',
      'Cyan',
      'Blue',
      'Indigo',
      'Violet',
      'Magenta',
      'Rose',
    ][Math.round(s.hue / 30) % 12];
    names.push(name + ' ' + (k + 1));
    let index = 0,
      contrast = 0;
    scan.ink.forEach((v, j) => {
      if (v === s.id + 1) {
        let [r, g, b] = image.data.subarray(j * 4, j * 4 + 3),
          score = Math.max(r, g, b) - Math.min(r, g, b);
        if (score > contrast) {
          contrast = score;
          index = j;
        }
      }
    });
    colours.push([...image.data.subarray(index * 4, index * 4 + 3)]);
    for (let pt of res.marked ? curve : simplify(curve, Math.max(scan.h * 0.022, 3)))
      picks.push({ k, i: curve.indexOf(pt) });
  }
  return {
    type: 'multi',
    mode: 'plot',
    paths,
    picks,
    names,
    colours,
    marked: marked.every(Boolean),
    basis: 'Separate colour traces. Check crossings and any gaps',
  };
}
function diagramFeatures(paths, w, h) {
  const curves = paths.map((p) => simplify(p, Math.max(w, h) * 0.009)),
    pts = curves.flat();
  const xs = pts.map((p) => p[0]),
    ys = pts.map((p) => p[1]),
    dx = Math.max(...xs) - Math.min(...xs),
    dy = Math.max(...ys) - Math.min(...ys);
  let total = 0,
    straight = 0,
    diagonal = 0,
    back = 0,
    closed = 0,
    turns = 0;
  for (let curve of curves) {
    let last = 0;
    for (let i = 1; i < curve.length; i++) {
      let a = curve[i - 1],
        b = curve[i],
        l = dist(a, b),
        x = b[0] - a[0],
        y = b[1] - a[1];
      total += l;
      if (Math.min(Math.abs(x), Math.abs(y)) < 0.08 * l) straight += l;
      else diagonal += l;
      back += Math.abs(x);
      if (last * y < 0) turns++;
      if (Math.abs(y) > 5) last = y;
    }
    if (curve.length > 2 && dist(curve[0], curve.at(-1)) < w * 0.026) closed++;
  }
  return [
    dx / w,
    dy / h,
    straight / (total || 1),
    total / (dx + dy || 1),
    back / (dx || 1),
    closed,
    turns,
    pts.length,
    curves.length,
  ];
}
function predictShape(found, w, h) {
  const f = diagramFeatures(found.paths, w, h);
  let votes = [0, 0, 0];
  for (let tree of shapeForest) {
    let t = tree;
    while (Array.isArray(t)) t = f[t[0]] <= t[1] ? t[2] : t[3];
    votes[t]++;
  }
  let best = Math.max(...votes);
  return {
    type: ['plot', 'geometry', 'circuit'][votes.indexOf(best)],
    agreement: best + '/' + shapeForest.length,
  };
}
function analyse(image, choice = 'auto', threshold = 50) {
  let scan = scanColours(image),
    auto = choice === 'auto';
  for (let [kind, fn] of [
    ['pie', detectPie],
    ['bar', detectBars],
    ['multi', (s) => distinctLines(image, s, threshold)],
  ]) {
    if (!auto && choice !== kind) continue;
    let found = fn(scan);
    if (found) return found;
    if (!auto) throw Error('Could not isolate this chart. Crop tighter or choose a different type.');
  }
  let mode = auto ? 'plot' : ['geometry', 'circuit'].includes(choice) ? 'lines' : choice,
    result,
    guess;
  if (auto) {
    let strokes;
    try {
      strokes = extract(image, 'lines', threshold, forest);
    } catch {}
    if (strokes) {
      guess = predictShape(strokes, image.width, image.height);
      if (guess.type !== 'plot') {
        mode = 'lines';
        result = strokes;
      }
    }
  }
  if (!result) result = extract(image, mode, threshold, forest);
  if (auto && mode === 'lines' && scan.sat) {
    try {
      let plot = extract(image, 'plot', threshold, forest);
      if (
        plot.marked ||
        (plot.paths.length === 1 &&
          plot.paths[0].at(-1)[0] - plot.paths[0][0][0] > image.width * 0.5 &&
          diagramFeatures(plot.paths, image.width, image.height)[4] < 1.1)
      ) {
        result = plot;
        mode = 'plot';
      }
    } catch {}
  }
  let type = auto ? (mode === 'plot' ? 'plot' : guess.type) : choice;
  return {
    ...result,
    type,
    mode,
    basis: result.marked
      ? 'Round markers with connected strokes'
      : auto && guess && type === guess.type
        ? 'Shape model agreement ' + guess.agreement
        : 'Stroke tracing. Check the outline',
  };
}
if (typeof module !== 'undefined') module.exports = { diagramFeatures };
