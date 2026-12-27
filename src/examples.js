presets.push(
  ['Two series', 'Compare two coloured lines', 'multi'],
  ['Monthly totals', 'Bar chart', 'bar'],
  ['Class survey', 'Pie chart', 'pie'],
);
function knownSample(i) {
  let m = model,
    info = m.info;
  if (i === 0 || i === 1 || i === 4) {
    for (let r of info.rows) {
      let t = (r.px - (i === 4 ? 58 : 66)) / (i === 4 ? 679 : 648);
      r.x = String(fmt(i === 1 ? t * 3 - 1.5 : t * 3 * Math.PI));
      r.y = fmt(i === 1 ? (346 - r.py) / 272 : (210 - r.py) / (i === 4 ? 169 : 137));
    }
    info.xTitle = i === 1 ? 'Position' : 'Angle';
    info.xUnit = i === 1 ? '' : ' rad';
    info.method = 'Example';
    info.basis = 'Illustrative samples in plot coordinates';
  }
  updateTools();
  $('details').textContent = summary(m);
}
function extraSample(i) {
  const c = blank(780, 430),
    a = c.getContext('2d');
  if (i === 7) {
    let start = 0;
    for (let [key, part] of [0.45, 0.35, 0.2].entries()) {
      a.beginPath();
      a.moveTo(390, 215);
      a.arc(390, 215, 179, start, start + part * Math.PI * 2);
      a.closePath();
      a.fillStyle = ['#2268c8', '#e36122', '#129664'][key];
      a.fill();
      start += part * Math.PI * 2;
    }
    return c;
  }
  a.font = '18px Arial';
  a.textAlign = 'center';
  for (let j = 0; j < 6; j++) {
    a.fillStyle = '#222';
    a.fillText(String(50 - j * 10), 37, 51 + j * 62);
    a.fillStyle = '#dfdfe9';
    a.fillRect(66, 45 + j * 62, 650, 1);
  }
  for (let j = 0; j < 5; j++) {
    a.fillStyle = '#222';
    a.fillText(i === 5 ? String(2019 + j) : ['Jan', 'Feb', 'Mar', 'Apr', 'May'][j], 100 + j * 145, 387);
  }
  if (i === 6) {
    for (let [j, v] of [18, 35, 27, 43, 32].entries()) {
      a.fillStyle = '#5144bd';
      a.fillRect(72 + j * 145, 355 - v * 6.2, 56, v * 6.2);
    }
  } else {
    for (let [j, set] of [
      [20, 35, 25, 40, 27],
      [10, 15, 35, 28, 44],
    ].entries()) {
      a.strokeStyle = a.fillStyle = j ? '#d84a0b' : '#1755c2';
      a.lineWidth = 5;
      a.beginPath();
      for (let [k, v] of set.entries()) a.lineTo(100 + k * 145, 355 - v * 6.2);
      a.stroke();
      for (let [k, v] of set.entries()) {
        a.beginPath();
        a.arc(100 + k * 145, 355 - v * 6.2, 9, 0, Math.PI * 2);
        a.fill();
      }
    }
  }
  return c;
}
function extraDemo(i) {
  let c = extraSample(i),
    a = c.getContext('2d'),
    f = analyse(a.getImageData(0, 0, c.width, c.height), 'auto');
  loadPage(c, presets[i][0], presets[i][0] + '.png', f.mode, f.paths, null, !!f.marked, f);
  if (i !== 7) runOCR(model, c);
}
