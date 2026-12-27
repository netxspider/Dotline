const isChart = (info) => ['plot', 'multi', 'bar', 'pie'].includes(info.type);
const numeric = (r) => typeof r.y === 'number' && Number.isFinite(r.y);
const safe = escapeHTML;
function confidence(info) {
  if (info.pending) return 'Reading axes on device…';
  if (!isChart(info)) return info.checked ? 'Reviewed outline' : 'Inspect outline';
  if (info.checked) return info.rows.every(numeric) ? 'Reviewed data' : 'Review incomplete';
  if (info.method === 'Example') return 'Example data';
  if (info.type === 'pie') return 'Estimated shares';
  if (!info.rows.every(numeric)) return 'Check missing values';
  return info.method || 'Review estimates';
}
function makeInfo(result, paths, mode, marked) {
  const type = result?.type || mode,
    names = result?.names || ['Series 1'];
  const info = {
    type,
    names,
    colours: result?.colours,
    basis: result?.basis || 'Path geometry',
    xTitle: type === 'pie' ? 'Slice' : 'X',
    yTitle: type === 'pie' ? 'Share' : 'Value',
    yUnit: type === 'pie' ? '%' : '',
    xUnit: '',
    rows: [],
    method: 'Shape only',
  };
  let picks = result?.picks;
  if (!picks) {
    picks = [];
    for (const [k, path] of paths.entries()) {
      let small = marked ? path : simplify(path, Math.max(2, Math.max(source.width, source.height) * 0.009));
      for (let pt of small) picks.push({ k, i: path.indexOf(pt) });
    }
  }
  for (let v of picks) {
    let [px, py] = paths[v.k][v.i];
    info.rows.push({ ...v, px, py, s: type === 'multi' ? v.k : 0, x: v.label || '', y: v.percent ?? null });
  }
  if (!isChart(info)) {
    let f = diagramFeatures(paths, source.width, source.height);
    info.note =
      type === 'circuit'
        ? 'Wire and component outlines. Connectivity and component identities need human review.'
        : f[5]
          ? 'Closed outline detected. ' + f[5] + ' loop(s).'
          : 'Open strokes. Check joins before printing.';
  }
  return info;
}
function landmarkRows(m) {
  let info = m.info;
  if (!info) return;
  if (['bar', 'pie', 'multi'].includes(info.type)) {
    let picked = info.rows;
    if (info.type === 'multi' && picked.length > 9) {
      // Allocate a fair set of shortcuts across series. All points remain in the table.
      let share = Math.floor(9 / info.names.length);
      picked = info.names.flatMap((_, s) => {
        let group = info.rows.filter((r) => r.s === s),
          count = Math.min(group.length, share + (s < 9 % info.names.length ? 1 : 0));
        return Array.from(
          { length: count },
          (_, i) => group[Math.round((i * (group.length - 1)) / Math.max(1, count - 1))],
        );
      });
    }
    m.r.stops = picked.slice(0, 9).map((row) => {
      let p = m.paths[row.k][row.i],
        links = m.r.links.filter((e) => e.id === row.k),
        match = links.find((e) => e.a === p);
      let at = match?.start ?? links.at(-1).start + links.at(-1).len;
      return {
        p,
        id: row.k,
        at,
        kind: info.type === 'bar' ? 'Bar' : info.type === 'pie' ? 'Slice' : 'Data point',
        where: m.r.name(p),
      };
    });
  }
  for (let s of m.r.stops) s.row = info.rows.find((x) => m.paths[x.k][x.i] === s.p);
}
function sayRow(r, info = model.info) {
  if (!r) return '';
  const a = info.names.length > 1 ? info.names[r.s] + ', ' : '',
    x = r.x ? info.xTitle + ' ' + r.x + (info.xUnit || '') : '';
  const y = numeric(r) ? info.yTitle + ' ' + r.y + info.yUnit : '';
  return a + [x, y].filter(Boolean).join(', ');
}
function rowName(r, info = model.info) {
  return (
    (info.names.length > 1 ? info.names[r.s] + ' · ' : '') + (r.x || 'Point ' + (info.rows.indexOf(r) + 1))
  );
}
function updateTools() {
  let info = model?.info;
  if (!info) return;
  $('typeBadge').textContent = kinds[info.type];
  $('quality').textContent = confidence(info);
  $('quality').title = info.ticks || info.basis;
  $('quality').classList.toggle('caution', !info.checked && info.method !== 'Example');
  $('seriesPick').hidden = info.names.length < 2;
  $('seriesPick').innerHTML =
    '<option value="-1">All series</option>' +
    info.names.map((n, i) => '<option value="' + i + '">' + safe(n) + '</option>').join('');
  $('seriesPick').value = model.solo ?? -1;
  $('seriesHint').hidden = info.type !== 'multi';
  $('seriesHint').textContent =
    info.type === 'multi' ? info.names.map((n, i) => n + ' · ' + textures[i]).join('   /   ') : '';
  let result = preflight(model);
  $('checkLabel').textContent = result.fail ? result.fail + ' print alerts' : 'Print check';
  $('preflight').classList.toggle('caution', result.fail > 0);
  $('dataset').title = info.basis;
}
function dataWindow(edit = false) {
  const m = model,
    info = m.info;
  const field = (id, value, caption, type = 'text') =>
    '<input type="' +
    type +
    '" ' +
    (type === 'number' ? 'step="any"' : 'maxlength="50"') +
    ' aria-label="' +
    safe(caption) +
    '" id="' +
    id +
    '" value="' +
    safe(value ?? '') +
    '">';
  let labels = [
    ['xTitle', 'X label'],
    ['xUnit', 'X unit'],
    ['yTitle', 'Y label'],
    ['yUnit', 'Y unit'],
  ];
  let fields = edit
    ? '<div id="editData" class="editGrid">' +
      labels.map(([key, name]) => '<label>' + name + field(key, info[key], name) + '</label>').join('') +
      info.names
        .map(
          (name, i) =>
            '<label>Series ' + (i + 1) + field('series' + i, name, 'Series ' + (i + 1)) + '</label>',
        )
        .join('') +
      '</div>'
    : '';
  const table =
    '<div class="tabWrap"><table><caption>' +
    safe(m.title) +
    ' · ' +
    safe(kinds[info.type]) +
    '</caption><thead><tr><th scope="col">Point</th>' +
    (info.names.length > 1 ? '<th scope="col">Series</th>' : '') +
    '<th scope="col">' +
    safe(info.xTitle + ' ' + info.xUnit) +
    '</th><th scope="col">' +
    safe(info.yTitle + ' ' + info.yUnit) +
    '</th><th scope="col">Position</th></tr></thead><tbody id="rowsBody">' +
    info.rows
      .map((r, i) => {
        let p = m.paths[r.k][r.i],
          s = m.r.stops.findIndex((s) => s.row === r);
        return (
          '<tr><th scope="row"><button class="readRow" data-index="' +
          i +
          '" aria-label="Listen to point ' +
          (i + 1) +
          '">' +
          icon('volume-2') +
          (i + 1) +
          '</button></th>' +
          (info.names.length > 1 ? '<td>' + safe(info.names[r.s]) + '</td>' : '') +
          '<td>' +
          (edit ? field('x' + i, r.x, 'X or category ' + (i + 1)) : safe(r.x || '—')) +
          '</td><td>' +
          (edit ? field('y' + i, r.y, 'Value ' + (i + 1), 'number') : numeric(r) ? r.y : '—') +
          '</td><td>' +
          m.r.name(p) +
          (s >= 0 ? ' · #' + (s + 1) : '') +
          '</td></tr>'
        );
      })
      .join('') +
    '</tbody></table></div>';
  modal(
    edit ? 'Correct data' : 'Data table',
    '<div class="row"><strong class="lead">' +
      safe(confidence(info)) +
      '</strong><span>' +
      safe(info.ticks || '') +
      '</span></div><p>' +
      safe(info.basis) +
      '. ' +
      safe(info.note || '') +
      ' ' +
      (edit
        ? 'Edit labels and readings. With a detected Y scale, changed values move the plotted points. For other geometry use Edit shape.'
        : 'A dash means no value was verified. Point numbers follow the table. # marks a keyboard shortcut.') +
      '</p>' +
      fields +
      table +
      '<p id="dataMsg" role="status"></p><div class="row">' +
      (edit
        ? '<button class="btn" id="discard">Cancel</button><button class="btn primary" id="commit">Save corrections</button>'
        : '<button class="btn" id="csv">Save CSV</button><button class="btn" id="fixShape">Edit shape</button><button class="btn primary" id="fixData">Review data</button>') +
      '</div>',
    true,
  );
  document.querySelectorAll('.readRow').forEach(
    (b) =>
      (b.onclick = () => {
        let i = +b.dataset.index,
          r = info.rows[i],
          p = m.paths[r.k][r.i],
          text = pointText(i, r, m.r.name(p), 'Data point');
        $('dataMsg').textContent = text;
        stopSound();
        tone(p, 0.11, r.k);
        release = setTimeout(quiet, 220);
        speak(text);
      }),
  );
  if (!edit) {
    $('fixData').onclick = () => dataWindow(true);
    $('fixShape').onclick = shapeWindow;
    $('csv').onclick = () => csvOut(m);
    return;
  }
  $('discard').onclick = () => dataWindow();
  $('commit').onclick = () => {
    let rows = info.rows.map((r, i) => ({
      ...r,
      x: $('x' + i).value.trim(),
      y: $('y' + i).value === '' ? null : Number($('y' + i).value),
    }));
    if (rows.some((r, i) => !$('y' + i).validity.valid || (r.y != null && !numeric(r)))) {
      $('dataMsg').textContent = 'Check the numeric entries.';
      return;
    }
    if (
      info.type === 'pie' &&
      (rows.some((r) => !numeric(r) || r.y < 0) || Math.abs(rows.reduce((a, r) => a + r.y, 0) - 100) > 1)
    ) {
      $('dataMsg').textContent = 'Enter positive shares adding to 100%.';
      return;
    }
    // Apply corrected readings to the physical curve when a scale is available.
    let changed = [];
    if (info.yFit && ['plot', 'multi', 'bar'].includes(info.type)) {
      const base = info.rows.filter((r) => Number.isFinite(r.py));
      let top = base.reduce((a, b) => (a.py < b.py ? a : b)),
        bottom = base.reduce((a, b) => (a.py > b.py ? a : b));
      const scale = (m.paths[bottom.k][bottom.i][1] - m.paths[top.k][top.i][1]) / (bottom.py - top.py);
      if (Number.isFinite(scale) && scale > 0) {
        for (let i = 0; i < rows.length; i++) {
          const r = rows[i];
          if (!numeric(r) || r.y === info.rows[i].y) continue;
          let newPy = (r.y - info.yFit.bias) / info.yFit.slope;
          let y = fmt(m.paths[r.k][r.i][1] + (newPy - r.py) * scale);
          if (y < 5 || y > 95) {
            $('dataMsg').textContent =
              'Point ' +
              (i + 1) +
              ' would fall outside the printable frame. Check the scale or adjust its shape.';
            return;
          }
          r.py = newPy;
          changed.push({ r, y });
        }
      }
    }
    for (const { r, y } of changed) {
      let line = m.paths[r.k];
      line[r.i][1] = y;
      if (info.type === 'bar') line[1][1] = line[3][1] = y;
    }
    if (changed.length) {
      m.r = route(m.paths, m.mode, m.marked);
      progress = 0;
      showCursor = false;
      sync();
    }
    info.pending = false;
    info.checked = true;
    info.rows = rows;
    for (let [k] of labels) info[k] = $(k).value.trim();
    info.names = info.names.map((n, i) => $('series' + i).value.trim() || n);
    landmarkRows(m);
    refresh();
    dataWindow();
  };
}
function csvOut(m) {
  const a = m.info,
    field = (x) => {
      let s = String(x ?? '');
      return (
        '"' + (/^[\s]*[=+@-]/.test(s) && !Number.isFinite(+s) ? "'" : '') + s.replaceAll('"', '""') + '"'
      );
    };
  let list = [
    ['Series', a.xTitle + ' ' + a.xUnit, a.yTitle + ' ' + a.yUnit, 'Position', 'Source'],
    ...a.rows.map((r) => [a.names[r.s], r.x, r.y, m.r.name(m.paths[r.k][r.i]), confidence(a)]),
  ];
  download(
    new Blob(['\ufeff' + list.map((row) => row.map(field).join(',')).join('\r\n')], {
      type: 'text/csv;charset=utf-8',
    }),
    'Dotline-data.csv',
  );
}
const textures = ['smooth', 'ribbed', 'dashed', 'fine ridges', 'wide dashes'];
$('dataset').onclick = () => dataWindow();
function seriesRange() {
  if (model.solo < 0) return [0, 1];
  let links = model.r.links.filter((l) => l.id === model.solo),
    last = links.at(-1);
  return [(links[0].start + 0.00001) / model.r.length, (last.start + last.len - 0.00001) / model.r.length];
}
$('seriesPick').onchange = (e) => {
  stopSound();
  model.solo = +e.target.value;
  progress = seriesRange()[0];
  showCursor = true;
  sync();
  $('status').textContent = e.target.selectedOptions[0].textContent;
};
