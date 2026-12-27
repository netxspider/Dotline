const translations = {
  'hi-IN': {
    Point: 'बिंदु',
    Start: 'शुरुआत',
    End: 'अंत',
    Peak: 'शिखर',
    Trough: 'घाटी',
    Corner: 'कोना',
    'Data point': 'आँकड़ा',
    'Start of loop': 'वक्र की शुरुआत',
    Bar: 'स्तंभ',
    Slice: 'खंड',
    upper: 'ऊपर',
    lower: 'नीचे',
    middle: 'मध्य',
    centre: 'बीच',
    left: 'बाएँ',
    right: 'दाएँ',
    Year: 'वर्ष',
    Value: 'मान',
    Share: 'प्रतिशत',
    'Line graph': 'रेखा आलेख',
    'Bar chart': 'स्तंभ आलेख',
    'Pie chart': 'वृत्त आलेख',
    'Multi-line graph': 'बहुरेखा आलेख',
    Geometry: 'ज्यामिति',
    Circuit: 'परिपथ',
    'Line drawing': 'रेखा चित्र',
    pitch: 'ऊँचाई के साथ सुर बदलता है। ध्वनि बाएँ और दाएँ जाती है।',
    estimate: 'अनुमानित',
    maximum: 'सबसे अधिक मान',
    minimum: 'सबसे कम मान',
  },
  'es-ES': {
    Point: 'Punto',
    Start: 'Inicio',
    End: 'Fin',
    Peak: 'Pico',
    Trough: 'Valle',
    Corner: 'Esquina',
    'Data point': 'Dato',
    'Start of loop': 'Inicio del contorno',
    Bar: 'Barra',
    Slice: 'Sector',
    upper: 'arriba',
    lower: 'abajo',
    middle: 'medio',
    centre: 'centro',
    left: 'izquierda',
    right: 'derecha',
    Year: 'Año',
    Value: 'Valor',
    Share: 'Porcentaje',
    'Line graph': 'Gráfico de líneas',
    'Bar chart': 'Gráfico de barras',
    'Pie chart': 'Gráfico circular',
    'Multi-line graph': 'Gráfico de varias líneas',
    Geometry: 'Geometría',
    Circuit: 'Circuito',
    'Line drawing': 'Dibujo lineal',
    pitch: 'El tono indica la altura. El sonido se mueve de izquierda a derecha.',
    estimate: 'aproximado',
    maximum: 'valor máximo',
    minimum: 'valor mínimo',
  },
};
function lang() {
  return $('language').value;
}
function tr(word) {
  return translations[lang()]?.[word] || word;
}
function pointText(i, r, where, kind) {
  let info = model.info,
    txt = tr('Point') + ' ' + (i + 1) + '. ';
  if (r) {
    if (info.names.length > 1) txt += info.names[r.s] + '. ';
    if (r.x) txt += (info.type === 'pie' ? '' : tr(info.xTitle) + ' ') + r.x + info.xUnit + '. ';
    if (numeric(r)) {
      let group = info.rows.filter((v) => v.s === r.s),
        ys = group.map((v) => v.y);
      txt +=
        tr(info.yTitle) +
        ' ' +
        (info.checked || info.method === 'Example' ? '' : tr('estimate') + ' ') +
        r.y +
        info.yUnit +
        '. ';
      if (group.length > 1 && group.every(numeric) && Math.min(...ys) !== Math.max(...ys)) {
        if (r.y === Math.max(...ys)) txt += tr('maximum') + '. ';
        if (r.y === Math.min(...ys)) txt += tr('minimum') + '. ';
      }
    }
  }
  return txt + tr(kind) + ', ' + where.split(' ').map(tr).join(' ') + '.';
}
function narration() {
  let m = model,
    lead = m.title + '. ' + tr(kinds[m.info.type]) + '. ';
  return (
    lead +
    m.r.stops.map((s, i) => pointText(i, s.row, s.where, s.kind)).join(' ') +
    (lang() === 'en-US' ? 'Pitch follows height. Stereo follows left and right.' : tr('pitch'))
  );
}
$('language').onchange = () => {
  cancelSpeech();
  notice('Narration · ' + $('language').selectedOptions[0].textContent);
};
function answerQuestion(raw, context) {
  const text = raw.trim().toLowerCase(),
    a = model.info,
    series = +context.series,
    rows = a.rows.filter((r) => r.s === series),
    vals = rows.filter(numeric),
    unit = a.yUnit;
  const name = (r) => r.x || 'point ' + (a.rows.indexOf(r) + 1),
    value = (r) => fmt(r.y) + unit;
  const prefix = a.checked || a.method === 'Example' ? '' : 'Estimated from the diagram. ';
  const desc = () => model.r.stops.map((s, i) => i + 1 + '. ' + s.kind + ' at the ' + s.where).join('. ');
  if (/summary|describe|what kind|type of|shape|overview/.test(text))
    return kinds[a.type] + '. ' + (a.note || '') + ' ' + desc();
  if (/how many|count/.test(text))
    return /series|lines/.test(text) && a.type === 'multi'
      ? a.names.length + ' series.'
      : /path/.test(text)
        ? model.paths.length + ' paths.'
        : rows.length + ' table points. ' + model.r.stops.length + ' keyboard landmarks.';
  if (!isChart(a)) return (a.note || 'Outline only.') + ' ' + desc();
  if (a.pending) return 'Reading the scale. Ask again when the data table is ready.';
  const pointIds = [...text.matchAll(/(?:point|#)\s*(\d+)/g)]
    .map((v) => a.rows[+v[1] - 1])
    .filter((r) => rows.includes(r));
  const labels = rows.filter(
    (r) =>
      r.x &&
      new RegExp(
        '(?:^|[^a-z0-9.])' +
          r.x.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') +
          '(?=$|[^a-z0-9]|\\.$)',
      ).test(text),
  );
  let asked = pointIds.length
    ? pointIds
    : labels.sort((a, b) => text.indexOf(a.x.toLowerCase()) - text.indexOf(b.x.toLowerCase()));
  if (/next|previous|after that|before that/.test(text) && context.last) {
    const next = rows[rows.indexOf(context.last) + (/previous|before/.test(text) ? -1 : 1)];
    if (!next) return 'There is no further point in that direction.';
    asked = [next];
  }
  const missing = 'The scale is incomplete. Review the data table before using numerical answers.';
  if (/compare|difference/.test(text) && asked.length !== 2)
    return 'Select two distinct labels or point numbers from the selected series.';
  if (asked.length === 1) {
    let r = asked[0];
    context.last = r;
    return numeric(r)
      ? prefix + name(r) + ' has a value of ' + value(r) + '.'
      : name(r) + ' is at the ' + model.r.name(model.paths[r.k][r.i]) + '. ' + missing;
  }
  if (asked.length === 2) {
    let [p, q] = asked;
    if (!numeric(p) || !numeric(q)) return missing;
    context.last = q;
    return (
      prefix +
      name(p) +
      ' = ' +
      value(p) +
      '. ' +
      name(q) +
      ' = ' +
      value(q) +
      '. Change from ' +
      name(p) +
      ' to ' +
      name(q) +
      ' is ' +
      fmt(q.y - p.y) +
      unit +
      '.'
    );
  }
  if (/(?:19|20)\d{2}/.test(text) && !asked.length) return 'I could not find that year in this series.';
  if (!vals.length) {
    if (/high|maximum|lowest|minimum|peak/.test(text)) {
      let high = !/lowest|minimum/.test(text),
        r = rows.reduce((a, b) => ((a.py - b.py) * (high ? 1 : -1) <= 0 ? a : b));
      return name(r) + ' is ' + (high ? 'highest' : 'lowest') + ' on the page. ' + missing;
    }
    return missing;
  }
  if (vals.length !== rows.length) return missing;
  if (a.type === 'pie' && /steep|decline|increase|trend|growth/.test(text))
    return 'A pie shows shares, not change over time. Ask for the largest slice.';
  if (/steep|decline|increase|decrease|jump|drop|rise|fell|fall|change|growth/.test(text)) {
    let up = /increase|jump|rise|growth/.test(text),
      slope =
        /steep/.test(text) &&
        rows.every((r, i) => r.x !== '' && Number.isFinite(+r.x) && (!i || +r.x > +rows[i - 1].x));
    let diffs = rows
      .slice(1)
      .map((r, i) => ({
        p: rows[i],
        r,
        d: r.y - rows[i].y,
        s: (r.y - rows[i].y) / (slope ? +r.x - Number(rows[i].x) : 1),
      }));
    let best = diffs.sort((a, b) => (up ? b.s - a.s : a.s - b.s))[0];
    if (!best || (up ? best.d <= 0 : best.d >= 0))
      return 'No ' + (up ? 'increase' : 'decline') + ' between adjacent readings.';
    context.last = best.r;
    return (
      prefix +
      name(best.p) +
      ' to ' +
      name(best.r) +
      ', from ' +
      value(best.p) +
      ' to ' +
      value(best.r) +
      '. ' +
      (up ? 'Increase' : 'Decline') +
      ' of ' +
      fmt(Math.abs(best.d)) +
      unit +
      (slope ? ' (' + fmt(Math.abs(best.s)) + ' per X unit)' : '') +
      '.'
    );
  }
  let ys = vals.map((r) => r.y),
    max = Math.max(...ys),
    min = Math.min(...ys);
  if (/average|mean|sum|total/.test(text)) {
    let mean = /average|mean/.test(text);
    return (
      prefix +
      (mean ? 'Mean' : 'Sum') +
      ' of ' +
      ys.length +
      ' points is ' +
      fmt(ys.reduce((a, b) => a + b, 0) / (mean ? ys.length : 1)) +
      unit +
      '.'
    );
  }
  if (/range/.test(text))
    return prefix + 'From ' + min + unit + ' to ' + max + unit + '. Range ' + fmt(max - min) + unit + '.';
  if (/highest|largest|maximum|peak|lowest|smallest|minimum|biggest|most|least|trough/.test(text)) {
    let high = !/lowest|smallest|minimum|least|trough/.test(text),
      targets = rows.filter((r) => r.y === (high ? max : min));
    context.last = targets[0];
    return (
      prefix +
      (high ? 'Maximum' : 'Minimum') +
      ' of ' +
      value(targets[0]) +
      ' at ' +
      targets.map(name).join(', ') +
      '.'
    );
  }
  if (/trend|pattern/.test(text))
    return prefix + rows.map((r) => name(r) + ' at ' + value(r)).join(', ') + '.';
  return 'Try “highest value”, “compare point 1 and point 2”, “steepest decline” or a label from the table.';
}
function chatWindow() {
  let info = model.info,
    context = { series: Math.max(0, model.solo ?? 0) };
  let prompts =
    info.type === 'pie'
      ? ['Largest slice', 'Smallest slice', 'Sum']
      : isChart(info)
        ? ['Highest value', 'Steepest decline', 'Average', 'Compare point 1 and point 2']
        : ['Describe the shape', 'How many paths?'];
  modal(
    'Ask Dotline',
    '<p id="chatState">' +
      safe(confidence(info)) +
      '</p>' +
      (info.names.length > 1
        ? '<label>Series<select id="qSeries">' +
          info.names.map((n, i) => '<option value="' + i + '">' + safe(n) + '</option>').join('') +
          '</select></label>'
        : '') +
      '<div id="history" role="log"></div><div class="chips">' +
      prompts.map((s) => '<button>' + s + '</button>').join('') +
      '</div><form class="query"><input id="askInput" maxlength="220" placeholder="Ask about a point, trend or value" aria-label="Question"><button class="btn primary">Ask</button></form><small>Offline questions in English. Calculations use the selected series in the data table. Try “next point” as a follow-up.</small>',
  );
  if ($('qSeries')) {
    $('qSeries').value = context.series;
    $('qSeries').onchange = (e) => (context = { series: +e.target.value });
  }
  function ask(q) {
    if (!q.trim()) return;
    let msg = answerQuestion(q, context);
    $('history').insertAdjacentHTML('beforeend', '<strong>' + safe(q) + '</strong><p>' + safe(msg) + '</p>');
    $('history').scrollTop = $('history').scrollHeight;
    $('askInput').value = '';
    if (autovoice) speak(msg, 'en-US');
  }
  document.querySelector('.query').onsubmit = (e) => {
    e.preventDefault();
    ask($('askInput').value);
  };
  document.querySelectorAll('.chips button').forEach((b) => (b.onclick = () => ask(b.textContent)));
  $('askInput').focus();
}
$('ask').onclick = chatWindow;
