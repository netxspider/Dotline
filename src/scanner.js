// Find long connected strokes on a light page. Exclude small text components.
// Probe frames only, then run full tracing/OCR once after capture.
function locateFigure(input) {
  const w = 360,
    h = Math.round((w * (input.videoHeight || input.height)) / (input.videoWidth || input.width));
  if (!h || h > 1280 || h < 45) return { hint: 'Hold the device directly above one diagram.' };
  const probe = blank(w, h),
    a = probe.getContext('2d');
  a.drawImage(input, 0, 0, w, h);
  const pixels = a.getImageData(0, 0, w, h).data,
    ink = new Uint8Array(w * h),
    shade = new Uint8Array(w * h);
  let mean = 0;
  for (let j = 0; j < shade.length; j++) {
    const i = j * 4;
    mean += shade[j] = (pixels[i] * 3 + pixels[i + 1] * 6 + pixels[i + 2]) / 10;
  }
  mean /= shade.length;
  if (mean < 65) return { hint: 'Too dark. Add light or uncover the camera.' };
  let density = 0;
  for (let j = 0; j < shade.length; j++) {
    const i = j * 4,
      r = pixels[i],
      g = pixels[i + 1],
      b = pixels[i + 2];
    const edge =
      Math.max(shade[j - 3] || 0, shade[j + 3] || 0, shade[j - 3 * w] || 0, shade[j + 3 * w] || 0) - shade[j];
    if (edge > 40 && (shade[j] < mean - 32 || Math.max(r, g, b) - Math.min(r, g, b) > 55)) {
      ink[j] = 1;
      density++;
    }
  }
  const none = { hint: 'No clear diagram. Hold the phone flat above the page and move slowly across it.' };
  if (density < 50 || density > ink.length * 0.34) return none;
  const shapes = [],
    queue = new Int32Array(w * h);
  for (let i = 0; i < ink.length; i++) {
    if (!ink[i]) continue;
    let l = w,
      t = h,
      r = 0,
      b = 0,
      n = 1;
    queue[0] = i;
    ink[i] = 0;
    for (let z = 0; z < n; z++) {
      const j = queue[z],
        x = j % w,
        y = (j / w) | 0;
      l = Math.min(l, x);
      r = Math.max(r, x);
      t = Math.min(t, y);
      b = Math.max(b, y);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const next = j + dy * w + dx;
          if (x + dx >= 0 && x + dx < w && ink[next]) {
            ink[next] = 0;
            queue[n++] = next;
          }
        }
    }
    if (n > 44 && ((r - l > w * 0.105 && b - t > h * 0.022) || (b - t > h * 0.12 && r - l > w * 0.025)))
      shapes.push([l / w, t / h, r / w, b / h]);
  }
  if (!shapes.length || shapes.length > 48) return none;
  const l = Math.min(...shapes.map((s) => s[0])),
    t = Math.min(...shapes.map((s) => s[1])),
    r = Math.max(...shapes.map((s) => s[2])),
    b = Math.max(...shapes.map((s) => s[3]));
  const box = [l, t, r, b],
    cx = (r + l) / 2,
    cy = (t + b) / 2,
    span = Math.max(r - l, b - t);
  if (r - l < 0.11 || b - t < 0.075) return none;
  if (l < 0.013 || t < 0.013 || r > 0.987 || b > 0.987)
    return { box, hint: 'Edges may be cut off. Raise the phone a little.' };
  if (Math.abs(cx - 0.5) > 0.105 || Math.abs(cy - 0.5) > 0.105) {
    const dir =
      Math.abs(cx - 0.5) > Math.abs(cy - 0.5)
        ? cx < 0.5
          ? 'left'
          : 'right'
        : cy < 0.5
          ? 'toward the top of the page'
          : 'toward the bottom of the page';
    return { box, hint: 'Diagram detected. Move the phone ' + dir + '.' };
  }
  if (span < 0.48) return { box, hint: 'Diagram centred. Move the phone closer.' };
  return { box, ready: true, hint: 'Diagram centred. Hold still for automatic capture.', shade };
}
function learnerError(text) {
  modal(
    'Unable to read diagram',
    '<p role="alert">' +
      safe(text) +
      '</p><div id="scanCommands"><button class="btn primary" id="retryScan">Guided scan</button><button class="btn" id="retryFile">Open another file</button></div>',
  );
  $('retryScan').onclick = guidedCamera;
  $('retryFile').onclick = () => $('file').click();
  if (autovoice) speak(text, 'en-US');
}
function lessonReady(message) {
  const target = model;
  displayLesson();
  // Closing a dialog stops outstanding camera audio before announcing the new file.
  $('dlg').addEventListener(
    'close',
    () => {
      if (target !== model || !learning || $('dlg').open) return;
      $('lessonName').focus();
      window.scrollTo(0, 0);
      tell(
        message +
          ' ' +
          model.title +
          '. ' +
          kinds[model.info.type] +
          '. ' +
          model.r.stops.length +
          ' landmarks. ' +
          confidence(model.info) +
          '. Choose Repeat to hear point one or Next to move forward.',
      );
    },
    { once: true },
  );
  closeDlg();
}
function automaticPage(c, name, fromCamera = false) {
  const { box } = locateFigure(c);
  if (!box)
    throw Error(
      'No clear figure detected. Try one well-lit graph or open the original PNG from your teacher.',
    );
  let [l, t, r, b] = box;
  // Leave space around the plot for numerical axis labels. Avoid trimming tight originals.
  if (r - l > 0.63 && b - t > 0.54) {
    l = t = 0;
    r = b = 1;
  } else {
    const dx = (r - l) * 0.21,
      dy = (b - t) * 0.24;
    l = Math.max(0, l - dx);
    r = Math.min(1, r + dx);
    t = Math.max(0, t - dy);
    b = Math.min(1, b + dy);
  }
  const w = (r - l) * c.width,
    h = (b - t) * c.height,
    f = Math.min(2.2, 780 / Math.max(w, h));
  const image = blank(w * f, h * f),
    ctx = image.getContext('2d');
  ctx.drawImage(c, l * c.width, t * c.height, w, h, 0, 0, image.width, image.height);
  const result = analyse(ctx.getImageData(0, 0, image.width, image.height), 'auto', 50);
  if (result.paths.length > 36) throw Error('Too many shapes. Try one diagram at a time.');
  loadPage(
    image,
    name.replace(/\.[^.]+$/, '').slice(0, 60) || 'Diagram',
    name,
    result.mode,
    result.paths,
    null,
    !!result.marked,
    result,
  );
  if (isChart(model.info) && result.type !== 'pie') runOCR(model, image);
  lessonReady(
    (fromCamera ? 'Captured. ' : 'No embedded readings. ') +
      'Automatic tracing may miss details. Values are estimates.',
  );
}
async function learnerFile(f) {
  if (f.size > 25 * 1024 * 1024) return learnerError('Choose a file under 25 MB.');
  const id = ++session;
  modal('Open graph', '<p role="status">Reading your file on this device…</p>');
  const current = () => id === session && learning && $('dlg').open;
  try {
    if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
      const pdf = await pdfRead(f);
      if (!current()) return;
      async function page(n) {
        try {
          $('inside').innerHTML =
            '<p role="status">Looking for a graph on page ' + n + ' of ' + pdf.numPages + '…</p>';
          const pg = await pdf.getPage(n),
            v = pg.getViewport({ scale: 1 }),
            viewport = pg.getViewport({ scale: 2000 / Math.max(v.width, v.height) });
          if (!current()) return;
          const c = blank(viewport.width, viewport.height);
          await pg.render({ canvasContext: c.getContext('2d'), viewport }).promise;
          if (current()) automaticPage(c, 'Page ' + n + '.png');
        } catch {
          if (!current()) return;
          if (n === pdf.numPages)
            return learnerError('No clear figure on this page. Try a separate graph image.');
          const msg = 'No clear figure on page ' + n + '. Choose Next page to continue.';
          $('inside').innerHTML =
            '<p role="status">' + msg + '</p><button class="btn" id="nextPage">Next page</button>';
          $('nextPage').onclick = () => page(n + 1);
          $('nextPage').focus();
          if (autovoice) speak(msg, 'en-US');
        }
      }
      if (pdf.numPages === 1) return page(1);
      $('inside').innerHTML =
        '<label>Start at page <input type="number" id="fromPage" min="1" max="' +
        pdf.numPages +
        '" value="1"> of ' +
        pdf.numPages +
        '</label><button class="btn primary" id="findPage">Look for diagram</button>';
      $('findPage').onclick = () => page(clamp(Math.floor(+$('fromPage').value), 1, pdf.numPages));
      $('fromPage').focus();
      return;
    }
    if (!/image\/(png|jpeg|webp)/.test(f.type)) return learnerError('Choose a PNG, JPEG, WebP or PDF.');
    const d = f.type === 'image/png' ? decodeGraph(await f.arrayBuffer()) : null;
    if (!current()) return;
    if (d) {
      $('language').value = d.language;
      loadPage(
        graphCanvas(d.paths, d.marked, d.info.type),
        d.title,
        f.name,
        d.mode,
        d.paths,
        d.origin,
        d.marked,
        { info: d.info },
      );
      model.paths = d.paths;
      model.r = route(d.paths, d.mode, d.marked);
      landmarkRows(model);
      refresh();
      sync();
      return lessonReady('Shared graph with embedded readings.');
    }
    const im = await createImageBitmap(f);
    const s = Math.min(1, 2200 / Math.max(im.width, im.height)),
      c = blank(s * im.width, s * im.height);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    im.close();
    if (current()) automaticPage(c, f.name);
  } catch (e) {
    if (current())
      learnerError(
        e.message.startsWith('No clear figure')
          ? e.message
          : 'Could not read this file. Ask for the original graph PNG, or try one clear figure.',
      );
  }
}
async function guidedCamera() {
  stopCamera();
  const intro = 'Hold the phone flat above one diagram. Capture is automatic.';
  modal(
    'Guided scan',
    '<p id="guidance" role="status">' +
      intro +
      '</p><video id="cameraVideo" playsinline muted autoplay aria-hidden="true"></video><div id="scanCommands"><button class="btn primary" id="snap" disabled>Capture now</button><button class="btn" id="repeatGuide">Repeat guidance</button><button class="btn" id="switchFile">Open graph</button></div><p>For one high-contrast diagram on a light background. Use the original graph file for crowded pages.</p>',
  );
  const v = $('cameraVideo'),
    hint = $('guidance');
  const current = () => v.isConnected && $('dlg').open && learning;
  function announce(s) {
    hint.textContent = s;
    if (autovoice) speak(s, 'en-US');
  }
  if (autovoice) speak(intro, 'en-US');
  $('repeatGuide').onclick = () => announce(hint.textContent);
  $('switchFile').onclick = () => {
    stopCamera();
    closeDlg();
    $('file').click();
  };
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } },
      audio: false,
    });
    if (!current()) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    cameraStream = stream;
    v.srcObject = stream;
    await v.play();
    if (!current() || cameraStream !== stream) return;
    let last = null,
      steady = 0,
      prior = '',
      repeat = 0;
    function snap() {
      if (!current() || !cameraStream) return;
      const c = blank(v.videoWidth, v.videoHeight);
      c.getContext('2d').drawImage(v, 0, 0);
      stopCamera();
      try {
        automaticPage(c, 'Camera scan.png', true);
      } catch {
        learnerError('No reliable outline. Try a single clear graph, or open a file from your teacher.');
      }
    }
    $('snap').disabled = false;
    $('snap').onclick = snap;
    cameraTimer = setInterval(() => {
      if (!current() || !v.videoWidth || v.readyState < 2) return;
      const f = locateFigure(v);
      let delta = 0;
      if (f.ready && last?.ready && f.shade.length === last.shade.length) {
        for (let j = 0; j < f.shade.length; j += 3) delta += Math.abs(f.shade[j] - last.shade[j]);
        steady =
          (delta * 3) / f.shade.length < 6 && f.box.every((x, i) => Math.abs(x - last.box[i]) < 0.018)
            ? steady + 1
            : 0;
      } else steady = 0;
      last = f;
      if (prior !== f.hint || ++repeat >= 9) {
        announce(f.hint);
        prior = f.hint;
        repeat = 0;
      }
      if (steady >= 3) snap();
    }, 850);
  } catch {
    if (!current()) return;
    stopCamera();
    v.hidden = true;
    announce(
      'Camera unavailable. Allow camera access on HTTPS or localhost, or choose Open graph for a saved file.',
    );
  }
}
