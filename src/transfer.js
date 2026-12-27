// Embed a bounded, declarative lesson alongside the visible PNG using a PNG text chunk.
// CRC detects damage only. Sender identity is up to the receiving device/user.
function pngCRC(bytes) {
  let value = -1;
  for (const b of bytes) {
    value ^= b;
    for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  }
  return (value ^ -1) >>> 0;
}
function graphCanvas(paths, marked, type) {
  const c = blank(1440, 900),
    a = c.getContext('2d');
  a.scale(9, 9);
  a.lineCap = a.lineJoin = 'round';
  a.lineWidth = 1.1;
  for (let [i, line] of paths.entries()) {
    a.strokeStyle = a.fillStyle = ['#5636c6', '#bd4b16', '#00705e', '#16447f', '#932362'][
      type === 'multi' ? i % 5 : 0
    ];
    a.beginPath();
    for (let p of line) a.lineTo(...p);
    a.stroke();
    if (marked)
      for (let p of line) {
        a.beginPath();
        a.arc(...p, 1.6, 0, Math.PI * 2);
        a.fill();
      }
  }
  return c;
}
async function packGraph(m, c) {
  const { title, mode, marked, paths, info, origin, axes } = m;
  const { type, names, xTitle, yTitle, xUnit, yUnit, checked } = info;
  const packet = {
    version: 1,
    title,
    mode,
    paths,
    marked,
    origin,
    axes,
    type,
    names,
    xTitle,
    yTitle,
    xUnit,
    yUnit,
    checked,
    example: info.method === 'Example',
    language: lang(),
    rows: info.rows.map(({ k, i, x, y }) => ({ k, i, x, y })),
  };
  checkPacket(packet);
  const text = 'Dotline\0' + encodeURIComponent(JSON.stringify(packet));
  if (text.length > 500000) throw Error('Graph too large');
  const chunk = new Uint8Array(text.length + 12),
    v = new DataView(chunk.buffer);
  v.setUint32(0, text.length);
  chunk.set(new TextEncoder().encode('tEXt' + text), 4);
  v.setUint32(chunk.length - 4, pngCRC(chunk.subarray(4, -4)));
  const file = await new Promise((resolve) => c.toBlob(resolve, 'image/png'));
  return new File([file.slice(0, 33), chunk, file.slice(33)], 'Dotline-graph.png', { type: 'image/png' });
}
function decodeGraph(buf) {
  const v = new DataView(buf),
    b = new Uint8Array(buf);
  if (buf.byteLength < 45 || v.getUint32(0) !== 0x89504e47) return;
  for (let n = 8; n + 12 <= b.length; ) {
    const size = v.getUint32(n),
      end = n + size + 8;
    if (end + 4 > b.length) break;
    if (
      v.getUint32(n + 4) === 0x74455874 &&
      size >= 8 &&
      new TextDecoder().decode(b.subarray(n + 8, n + 16)) === 'Dotline\0'
    ) {
      if (size > 500000 || pngCRC(b.subarray(n + 4, end)) !== v.getUint32(end)) throw Error('Damaged graph');
      return checkPacket(JSON.parse(decodeURIComponent(new TextDecoder().decode(b.subarray(n + 16, end)))));
    }
    n = end + 4;
  }
}
function checkPacket(d) {
  function requireValue(ok) {
    if (!ok) throw Error('Invalid lesson');
  }
  const text = (x) => (typeof x === 'string' ? x.slice(0, 96) : '');
  const { type, paths, rows, names, mode } = d;
  requireValue(
    d.version === 1 &&
      typeof type === 'string' &&
      Object.hasOwn(kinds, type) &&
      ['lines', 'plot', 'raw'].includes(mode),
  );
  requireValue(Array.isArray(paths) && paths.length && paths.length <= 80);
  let count = 0;
  for (const path of paths) {
    requireValue(Array.isArray(path) && path.length > 1 && (count += path.length) <= 2000);
    for (const p of path)
      requireValue(
        Array.isArray(p) &&
          p.length === 2 &&
          p.every(Number.isFinite) &&
          p[0] >= 0 &&
          p[0] <= W &&
          p[1] >= 0 &&
          p[1] <= H,
      );
    requireValue(path.some((p) => dist(path[0], p) > 0.01));
  }
  requireValue(
    Array.isArray(names) && names.length === (type === 'multi' ? paths.length : 1) && names.length <= 5,
  );
  requireValue(Array.isArray(rows) && rows.length && rows.length <= 2000);
  const data = rows.map(({ i, k, x, y }) => {
    requireValue(
      Number.isInteger(k) &&
        k >= 0 &&
        k < paths.length &&
        Number.isInteger(i) &&
        i >= 0 &&
        i < paths[k].length &&
        (y === null || Number.isFinite(y)),
    );
    return {
      i,
      k,
      x: text(x),
      y,
      s: type === 'multi' ? k : 0,
      px: paths[k][i][0] * 9,
      py: paths[k][i][1] * 9,
    };
  });
  const info = {
    type,
    rows: data,
    names: names.map(text),
    basis: 'Received in a Dotline PNG',
    method: d.example === true ? 'Example' : 'Shared estimates',
    checked: d.checked === true,
  };
  for (const field of ['xTitle', 'xUnit', 'yTitle', 'yUnit']) info[field] = text(d[field]);
  return {
    paths,
    info,
    mode,
    title: text(d.title) || 'Shared graph',
    marked: d.marked === true,
    origin: d.axes === true && Number.isFinite(d.origin) ? clamp(d.origin, 0, H) : null,
    language: ['en-US', 'es-ES', 'hi-IN'].includes(d.language) ? d.language : 'en-US',
  };
}
$('shareGraph').onclick = async () => {
  const m = model;
  if (m.info.pending) return notice('Reading the graph. Share after readings are ready.');
  modal(
    'Share graph with a student',
    '<p>Send the original PNG as a file by AirDrop, Quick Share or a messaging app. In Student mode, choose Open graph. Compressed photos can lose the readings.</p><div id="art"></div><p id="shareNote" role="status">Preparing image…</p><div id="shareActions"><button id="sendFile" class="btn primary" disabled>' +
      icon('share-2') +
      'Share PNG</button><button class="btn" id="saveGraph" disabled>Save PNG</button></div><p>Includes the outline, title and readings. The original page stays private. Confirm the recipient in your device’s share sheet.</p>',
  );
  const out = $('shareNote'),
    c = graphCanvas(m.paths, m.marked, m.info.type);
  c.id = 'transferPreview';
  $('art').append(c);
  try {
    const file = await packGraph(m, c);
    if (!out.isConnected || !$('dlg').open) return;
    $('saveGraph').disabled = false;
    $('saveGraph').onclick = () => download(file, file.name);
    const share = !!navigator.share && navigator.canShare?.({ files: [file] });
    out.textContent =
      confidence(m.info) +
      ' · ' +
      (share
        ? 'Choose Share PNG to select a recipient.'
        : 'File sharing unavailable here. Save the PNG and use your device’s Share menu.');
    $('sendFile').disabled = !share;
    $('sendFile').onclick = async () => {
      try {
        await navigator.share({ files: [file], title: 'Dotline graph' });
        out.textContent = 'Share sheet closed. Ask the student to open the original PNG.';
      } catch (e) {
        out.textContent =
          e.name === 'AbortError'
            ? 'Sharing cancelled.'
            : 'Sharing unavailable. Save PNG and send it as a file.';
      }
    };
  } catch {
    out.textContent = 'Could not prepare this image. Use Export to save the student copy.';
  }
};
$('makeLesson').onclick = () => {
  if (model.info.pending) return notice('Wait for readings to finish.');
  $('export').click();
  $('lessonOut').click();
};
$('makeAudio').onclick = () => {
  $('export').click();
  $('wavOut').click();
  notice('Stereo WAV · pitch and position only. Student copy includes spoken descriptions.');
};
$('makePrint').onclick = () => {
  const m = model,
    n = preflight(m).fail;
  modal(
    'Print template',
    '<p>160 × 100 mm · ' +
      n +
      ' print alerts. Use actual size with scaling off. A standard printer gives a flat reference. Raised lines require tactile equipment.</p><button id="alerts" class="btn">Review print checks</button><div class="printActions"><button class="btn primary" id="paperPrint">Print or save PDF</button><button class="btn" id="svgTemplate">Tactile SVG</button><button class="btn" id="stlTemplate">3D print STL</button></div>',
  );
  $('alerts').onclick = checkWindow;
  $('svgTemplate').onclick = () => {
    $('export').click();
    $('svgOut').click();
  };
  $('stlTemplate').onclick = () => {
    $('export').click();
    $('stlOut').click();
  };
  $('paperPrint').onclick = () => {
    closeDlg();
    $('templatePrint')?.remove();
    const sheet = document.createElement('section');
    sheet.id = 'templatePrint';
    sheet.innerHTML =
      '<h2>' +
      safe(m.title) +
      '</h2>' +
      tactileSvg(m) +
      '<h3>Landmark key</h3><ol>' +
      m.r.stops
        .map(
          (s, i) => '<li>' + safe(pointWords(i)) + (m.braille && s.labeled ? '' : ' (audio only)') + '</li>',
        )
        .join('') +
      '</ol>';
    document.body.append(sheet);
    document.body.classList.add('printing');
    window.addEventListener(
      'afterprint',
      () => {
        sheet.remove();
        document.body.classList.remove('printing');
      },
      { once: true },
    );
    window.print();
  };
};
