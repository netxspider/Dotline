Object.assign(global, require('../src/vision.js'));
// Train on procedurally generated polylines, polygons, and circuit-like networks.
const { diagramFeatures } = require('../src/recognize.js'),
  fs = require('fs');
let seed = 913;
const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
function generate(kind) {
  let w = 240 + rand() * 490,
    h = 80 + rand() * 265,
    n = 3 + Math.floor(rand() * 14),
    p = [],
    paths = [p];
  if (kind === 0) {
    for (let i = 0; i <= n; i++) p.push([(w * i) / n, h * rand()]);
    if (rand() < 0.5)
      paths.push([
        [0, 0],
        [0, h],
        [w, h],
      ]);
    if (rand() < 0.4)
      paths.push([
        [0, h * 0.5],
        [w, h * 0.5],
      ]);
  } else if (kind === 1) {
    if (rand() < 0.25) p.push([0, 0], [w, 0], [w, h], [0, h]);
    else if (rand() < 0.35) p.push([0, 0], [0, h], [w, h]);
    else
      for (let i = 0; i < n; i++)
        p.push([
          (w / 2) * (1 + Math.cos((2 * i * Math.PI) / n)),
          (h / 2) * (1 + Math.sin((2 * i * Math.PI) / n)),
        ]);
    p.push(p[0]);
    if (rand() < 0.25) paths.push([p[0], p[2]]);
  } else {
    p.push([w * 0.47, h], [0, h], [0, 0], [0.25 * w, 0]);
    for (let i = 0; i < n; i++) p.push([w * (0.265 + (0.46 * i) / n), (i % 2 ? 1 : -1) * h * 0.12]);
    p.push([w * 0.75, 0], [w, 0], [w, h], [w * 0.53, h]);
    paths.push(
      [
        [w * 0.47, h * 0.82],
        [w * 0.47, h * 1.18],
      ],
      [
        [w * 0.53, h * 0.9],
        [w * 0.53, h * 1.1],
      ],
    );
  }
  return [diagramFeatures(paths, 780, 420), kind];
}
function train(rows, d = 0) {
  let counts = [0, 0, 0];
  for (let [, k] of rows) counts[k]++;
  let answer = counts.indexOf(Math.max(...counts));
  if (rows.length < 8 || counts[answer] === rows.length || d > 7) return answer;
  let split,
    top = -1;
  for (let i = 0; i < 24; i++) {
    let j = Math.floor(rand() * 9),
      v = +rows[Math.floor(rand() * rows.length)][0][j].toFixed(4),
      left = [],
      right = [],
      c = [0, 0, 0];
    for (let row of rows)
      if (row[0][j] <= v) {
        left.push(row);
        c[row[1]]++;
      } else right.push(row);
    if (!left.length || !right.length) continue;
    let score = c.reduce((a, m, i) => a + (m * m) / left.length + (counts[i] - m) ** 2 / right.length, 0);
    if (score > top) {
      split = [j, v, left, right];
      top = score;
    }
  }
  return split ? [split[0], split[1], train(split[2], d + 1), train(split[3], d + 1)] : answer;
}
const data = Array.from({ length: 1800 }, (_, i) => generate(i % 3));
fs.writeFileSync(
  'src/shapes.json',
  JSON.stringify(
    Array.from({ length: 19 }, () => train(data.map(() => data[Math.floor(rand() * data.length)]))),
  ),
);
