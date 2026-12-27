function shapeWindow() {
  stopSound();
  let m = model,
    paths = structuredClone(m.paths),
    info = structuredClone(m.info),
    idx = 0;
  modal(
    'Edit shape',
    '<p>Choose a point and drag the orange handle, or nudge it with the arrow keys. Shift moves 1 mm. Moving a point clears its reading for review.</p><canvas id="editor" width="880" height="550" tabindex="0" aria-label="Move selected point with arrow keys"></canvas><div class="row"><label>Point<select id="pickNode"></select></label><span id="coords" role="status"></span></div><div class="row"><button id="resetShape" class="btn">Reset</button><button id="cancelShape" class="btn">Cancel</button><button id="saveShape" class="btn primary">Apply shape</button></div>',
    true,
  );
  const can = $('editor'),
    a = can.getContext('2d'),
    nodes = paths.flatMap((p, k) => p.map((v, i) => ({ v, i, k }))),
    moved = new Set();
  $('pickNode').innerHTML = nodes
    .map(({ k, i }, j) => '<option value="' + j + '">Path ' + (k + 1) + ' · ' + (i + 1) + '</option>')
    .join('');
  function paintEditor() {
    a.setTransform(5.5, 0, 0, 5.5, 0, 0);
    a.fillStyle = '#fff';
    a.fillRect(0, 0, 160, 100);
    for (let p of paths) {
      a.beginPath();
      for (let v of p) a.lineTo(...v);
      a.lineWidth = 1;
      a.strokeStyle = '#613add';
      a.stroke();
    }
    for (let n of nodes) {
      a.beginPath();
      a.arc(...n.v, 1, 0, 7);
      a.fillStyle = '#382976';
      a.fill();
    }
    let v = nodes[idx].v;
    a.beginPath();
    a.arc(...v, 2.25, 0, 7);
    a.fillStyle = '#ca4a09';
    a.fill();
    $('pickNode').value = idx;
    $('coords').textContent = v.map(fmt).join(' × ') + ' mm from top left';
  }
  function set(x, y) {
    let n = nodes[idx],
      path = paths[n.k],
      v = [fmt(clamp(x, 5, 155)), fmt(clamp(y, 5, 95))];
    if ([path[n.i - 1], path[n.i + 1]].some((u) => u && dist(v, u) < 0.08)) return;
    for (let q of nodes.filter((q) => dist(q.v, n.v) < 0.001)) {
      q.v.splice(0, 2, ...v);
      moved.add(q.v);
    }
    paintEditor();
  }
  function point(e) {
    const r = can.getBoundingClientRect();
    return [((e.clientX - r.x) * 160) / r.width, ((e.clientY - r.y) * 100) / r.height];
  }
  can.onpointerdown = (e) => {
    let p = point(e);
    idx = nodes.reduce((best, n, j) => (dist(n.v, p) < dist(nodes[best].v, p) ? j : best), idx);
    can.setPointerCapture(e.pointerId);
    paintEditor();
  };
  can.onpointermove = (e) => {
    if (can.hasPointerCapture(e.pointerId)) set(...point(e));
  };
  can.onkeydown = (e) => {
    let d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
    if (d) {
      e.preventDefault();
      set(...nodes[idx].v.map((v, k) => v + d[k] * (e.shiftKey ? 1 : 0.2)));
    }
  };
  $('pickNode').onchange = (e) => {
    idx = +e.target.value;
    paintEditor();
  };
  $('resetShape').onclick = shapeWindow;
  $('cancelShape').onclick = () => dataWindow();
  $('saveShape').onclick = () => {
    if (!moved.size) return dataWindow();
    for (let row of info.rows)
      if (moved.has(paths[row.k][row.i]) || info.type === 'pie') {
        row.x = '';
        row.y = null;
      }
    info.checked = false;
    info.pending = false;
    info.method = 'Adjusted geometry';
    info.basis = 'Manually adjusted paths';
    m.info.pending = false;
    m.info = info;
    m.paths = paths;
    m.r = route(paths, m.mode, m.marked);
    landmarkRows(m);
    progress = 0;
    showCursor = false;
    refresh();
    sync();
    dataWindow();
  };
  paintEditor();
}
function preflight(m) {
  const p = m.plate,
    rows = [],
    check = (good, text, fix) => rows.push({ good, text, fix });
  let missing = m.r.stops.length - p.labels.length,
    braille = p.dots.filter((d) => d.k === 3);
  check(
    !m.braille || !missing,
    m.braille
      ? p.labels.length + ' of ' + m.r.stops.length + ' number labels placed'
      : 'Braille labels are switched off',
    'Reduce thickness or move crowded points. Omitted labels remain audio only.',
  );
  let gap = Infinity,
    border = Infinity,
    close = 0;
  for (let d of p.dots) {
    border = Math.min(border, d.x - d.r, W - d.x - d.r, d.y - d.r, H - d.y - d.r);
    if (d.k !== 3) continue;
    for (let e of p.dots)
      if (e.k !== 3 || e.number !== d.number)
        gap = Math.min(gap, Math.hypot(e.x - d.x, e.y - d.y) - e.r - d.r);
  }
  for (let line of p.lines) {
    for (let [x, y] of line.p)
      border = Math.min(border, x - line.w / 2, W - x - line.w / 2, y - line.w / 2, H - y - line.w / 2);
    for (let i = 1; i < line.p.length; i++)
      for (let d of braille) {
        let a = line.p[i - 1],
          b = line.p[i],
          dx = b[0] - a[0],
          dy = b[1] - a[1],
          f = clamp(((d.x - a[0]) * dx + (d.y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
        gap = Math.min(gap, Math.hypot(d.x - a[0] - f * dx, d.y - a[1] - f * dy) - d.r - line.w / 2);
      }
  }
  if (braille.length)
    check(
      gap >= 3,
      'Minimum label clearance ' + fmt(gap) + ' mm',
      'Aim for 3 mm from other labels or strokes. Adjust point placement or turn off reference axes.',
    );
  check(
    border >= 3,
    'Edge margin ' + fmt(border) + ' mm',
    'Keep features at least 3 mm from the plate edge.',
  );
  check(
    m.width >= 1.2 && m.height <= m.width,
    'Stroke ' + m.width + ' mm wide, ' + m.height + ' mm high',
    'Try a width of 1.2 mm or more and a height no greater than the width.',
  );
  // Sample non-neighbouring portions of a curve as well as pairs of distinct curves.
  let grid = new Map(),
    limit = m.width + 3;
  const sizes = m.paths.map(() => 0),
    loops = m.paths.map((p) => dist(p[0], p.at(-1)) < 1);
  for (let link of m.r.links) sizes[link.id] += link.len;
  for (let e of m.r.links) {
    for (let j = 0; j <= Math.ceil(e.len); j++) {
      let f = j / Math.ceil(e.len),
        x = e.a[0] + f * (e.b[0] - e.a[0]),
        y = e.a[1] + f * (e.b[1] - e.a[1]),
        u = Math.floor(x / limit),
        v = Math.floor(y / limit),
        at = e.start + e.len * f;
      for (let a = u - 1; a <= u + 1; a++)
        for (let b = v - 1; b <= v + 1; b++)
          for (let q of grid.get(a + ',' + b) || []) {
            let delta = Math.abs(at - q.at);
            if (
              (q.id !== e.id || (loops[e.id] ? Math.min(delta, sizes[e.id] - delta) : delta) > limit * 2.8) &&
              Math.hypot(q.x - x, q.y - y) < limit
            )
              close++;
          }
      let key = u + ',' + v;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push({ x, y, id: e.id, at });
    }
  }
  check(
    !close,
    close ? 'Nearby or intersecting strokes' : 'No close passes detected',
    'Check intentional corners and crossings by touch. Separate ambiguous traces or use one series at a time.',
  );
  return { fail: rows.filter((r) => !r.good).length, rows };
}
function checkWindow() {
  let r = preflight(model);
  modal(
    'Tactile print check',
    '<p>160 × 100 mm • 1.6 mm base • ' +
      (r.fail ? r.fail + ' checks to review' : 'All automatic checks passed') +
      '</p>' +
      r.rows
        .map(
          (t) =>
            '<div class="report ' +
            (t.good ? 'ok' : 'caution') +
            '"><strong>' +
            (t.good ? 'Pass · ' : 'Review · ') +
            t.text +
            '</strong>' +
            (t.good ? '' : '<small>' + t.fix + '</small>') +
            '</div>',
        )
        .join('') +
      '<p>Conservative design checks only. Verify size, tactile readability and printer tolerances with a physical test. Closed outlines may trigger a proximity warning.</p><div class="row"><button id="printEdit" class="btn">Edit shape</button><button id="printBack" class="btn primary">Back to studio</button></div>',
  );
  $('printEdit').onclick = shapeWindow;
  $('printBack').onclick = closeDlg;
}
$('preflight').onclick = checkWindow;
let cameraStream, cameraTimer;
function stopCamera() {
  clearInterval(cameraTimer);
  cameraStream?.getTracks().forEach((t) => t.stop());
  cameraStream = null;
}
async function cameraWindow() {
  stopCamera();
  modal(
    'Scan a diagram',
    '<video id="cameraVideo" autoplay muted playsinline></video><p id="guidance" role="status">Allow camera access. Keep the page flat and include both axes.</p><div class="row"><button id="cameraBack" class="btn">Choose a file</button><button id="snap" disabled class="btn primary">Capture</button></div>',
    true,
  );
  const v = $('cameraVideo'),
    hint = $('guidance');
  $('cameraBack').onclick = () => {
    stopCamera();
    importPage();
  };
  try {
    let stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } },
      audio: false,
    });
    if (!v.isConnected || !$('dlg').open) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    cameraStream = stream;
    v.srcObject = stream;
    await v.play();
    if (!v.isConnected || !cameraStream) return;
    $('snap').disabled = false;
    let c = blank(192, 128),
      a = c.getContext('2d'),
      previous = '';
    function guide() {
      a.drawImage(v, 0, 0, 192, 128);
      let d = a.getImageData(0, 0, 192, 128).data,
        L = 0,
        edges = 0,
        border = 0;
      for (let i = 0; i < d.length; i += 4) {
        let x = (i / 4) % 192,
          y = (i / 768) | 0;
        L += d[i + 1];
        if (Math.abs(d[i + 1] - d[i + 5]) > 38 || Math.abs(d[i + 1] - d[i + 769]) > 38) {
          edges++;
          if (x < 10 || y < 7 || x > 182 || y > 121) border++;
        }
      }
      let msg =
        L / 24576 < 70
          ? 'Add more light.'
          : edges < 45
            ? 'Move closer and focus on the diagram.'
            : border > edges * 0.21
              ? 'Move back to fit the edges.'
              : 'Hold steady. Capture when the axes are visible.';
      if (msg !== previous) {
        previous = hint.textContent = msg;
        if (autovoice) speak(msg, 'en-US');
      }
    }
    guide();
    cameraTimer = setInterval(guide, 1900);
    $('snap').onclick = () => {
      let c = blank(v.videoWidth, v.videoHeight);
      c.getContext('2d').drawImage(v, 0, 0);
      stopCamera();
      review(c, 'Camera scan.png');
    };
  } catch {
    stopCamera();
    if (v.isConnected)
      hint.textContent = 'Camera unavailable. Allow access on localhost or HTTPS, or choose a saved photo.';
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && cameraStream) {
    stopCamera();
    closeDlg();
  }
});
window.addEventListener('pagehide', stopCamera);
