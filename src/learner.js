// Student mode reuses the teacher's paths and readings. No sighted crop step.
let learning = false,
  landmarkIndex = 0,
  recognizer = null,
  speechQuery = {};
const Mic = window.SpeechRecognition || window.webkitSpeechRecognition;
function tell(text, locale = 'en-US') {
  $('feedback').textContent = text;
  $('feedback').lang = locale;
  $('feedback').scrollTop = 0;
  $('status').lang = locale;
  $('status').textContent = text;
  if (autovoice && window.speechSynthesis) speak(text, locale);
}
function orient() {
  stopSound();
  tell(
    'Student mode. ' +
      model.title +
      '. ' +
      model.r.stops.length +
      ' landmarks. Open graph to choose a file from your teacher. Guided scan helps frame a printed chart. Choose Read description, or Previous and Next to hear each point. Play trace maps height to pitch. ' +
      (Mic ? 'Tap Voice command and say next, repeat, point three, read, play, stop, scan or help. ' : '') +
      'On a keyboard use left and right arrows, D to describe, and Escape to stop.',
  );
}
function pointWords(i) {
  const s = model.r.stops[i];
  return pointText(i, s.row, s.where, s.kind);
}
function renderPoint() {
  const list = model.r.stops,
    s = list[landmarkIndex];
  $('position').textContent = 'Landmark ' + (landmarkIndex + 1) + ' of ' + list.length;
  $('ticks').innerHTML = list
    .map((_, i) => '<span class="' + (i === landmarkIndex ? 'here' : '') + '"></span>')
    .join('');
  $('landmark').textContent = s.kind + ' · ' + s.where;
  $('valueLabel').textContent = sayRow(s.row) || 'Pitch follows height. Stereo follows position.';
  const colors = ['#c1afff', '#73efda', '#ffa98b', '#8ed5ff', '#ffe879'];
  $('pathMap').innerHTML =
    '<defs><pattern id="guideGrid" width="16" height="14" x="0" y="8" patternUnits="userSpaceOnUse"><path d="M0 14V0H16" fill="none" stroke="#49436c" stroke-width=".4"/></pattern></defs><path d="M0 14H160V86H0Z" fill="url(#guideGrid)"/>' +
    model.paths
      .map(
        (p, i) =>
          '<polyline points="' +
          p.map((v) => v.join(',')).join(' ') +
          '" fill="none" stroke="' +
          colors[model.info.type === 'multi' ? i % 5 : 0] +
          '" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>',
      )
      .join('') +
    list
      .map(
        (v) =>
          '<circle cx="' +
          v.p[0] +
          '" cy="' +
          v.p[1] +
          '" r="2.1" stroke="#211d3a" stroke-width=".8" fill="white"/>',
      )
      .join('') +
    '<g id="livePin"><circle r="7" fill="#ffda73" opacity=".25"/><circle r="4" stroke="#1d193c" stroke-width="1.3" fill="#ffda73"/></g>';
  updateTrace();
}
function updateTrace() {
  if (!$('livePin') || !model) return;
  let p = playing ? pointAt(model.r, progress).p : model.r.stops[landmarkIndex]?.p;
  if (p) $('livePin').setAttribute('transform', 'translate(' + p.join(' ') + ')');
  let b = $('traceGraph');
  if (b.dataset.on !== String(playing)) {
    b.dataset.on = String(playing);
    b.innerHTML = icon(playing ? 'pause' : 'play') + (playing ? 'Pause' : 'Play') + ' trace <kbd>P</kbd>';
  }
}
function displayLesson() {
  landmarkIndex = 0;
  speechQuery = { series: 0 };
  model.solo = -1;
  $('seriesPick').value = -1;
  $('lessonName').textContent = model.title;
  $('lessonType').textContent = kinds[model.info.type] + ' · ' + confidence(model.info);
  $('studentSeriesLabel').hidden = model.info.type !== 'multi';
  $('studentSeries').innerHTML = $('seriesPick').innerHTML;
  $('studentSeries').value = -1;
  $('readLanguage').value = lang();
  $('readerOnly').checked = !autovoice;
  $('feedback').textContent = 'Choose a point or hear the whole diagram. Higher notes follow higher points.';
  renderPoint();
}
function finishReading() {
  $('lessonType').textContent = kinds[model.info.type] + ' · ' + confidence(model.info);
  renderPoint();
  if (!$('dlg').open && !playing && !voice && !recognizer)
    tell(
      model.info.rows.some(numeric)
        ? 'Estimated readings available. Use Repeat to hear this point.'
        : 'Could not read the values. You can still hear the shape.',
    );
}
function movePoint(i) {
  let s = model.r.stops[i];
  if (!s) {
    stopSound();
    return tell(
      'There are ' +
        model.r.stops.length +
        ' landmarks. ' +
        (i < 0 ? 'You are at the first point.' : 'Choose a point within that range.'),
    );
  }
  landmarkIndex = i;
  if (model.solo >= 0 && s.id !== model.solo) {
    $('seriesPick').value = $('studentSeries').value = -1;
    model.solo = -1;
  }
  speechQuery = { series: s.row?.s || 0 };
  focusStop(i, false);
  renderPoint();
  tell(pointWords(i), lang());
}
function readAll() {
  stopSound();
  tell(narration(), lang());
}
function showReadings() {
  const rows = model.info.rows;
  modal(
    'All readings',
    '<p>' + safe(confidence(model.info)) + '. Select a row to hear it.</p><div id="studentRows"></div>',
  );
  const group = $('studentRows');
  const list = isChart(model.info)
    ? rows.map((r, i) => pointText(i, r, model.r.name(model.paths[r.k][r.i]), 'Data point'))
    : model.r.stops.map((_, i) => pointWords(i));
  for (const text of list) {
    const b = document.createElement('button');
    b.className = 'opt';
    b.textContent = text;
    b.lang = lang();
    b.onclick = () => {
      if (autovoice) speak(text);
      else $('readingLive').textContent = text;
    };
    group.append(b);
  }
  group.insertAdjacentHTML('afterend', '<p id="readingLive" class="sr" role="status"></p>');
  group.firstChild?.focus();
}
function stopMic() {
  const last = recognizer;
  recognizer = null;
  if (last) last.abort();
  $('useVoice').setAttribute('aria-pressed', 'false');
  $('useVoice').innerHTML = icon('mic') + 'Voice command <kbd>M</kbd>';
}
function command(q) {
  q = q
    .toLowerCase()
    .trim()
    .replace(/[.?!]+$/, '');
  const match = q.match(
    /^(?:go to )?(?:(?:landmark|point|number) )?(\d+|one|two|three|four|five|six|seven|eight|nine)$/,
  );
  if (match)
    return movePoint(
      (Number(match[1]) || 'zero one two three four five six seven eight nine'.split(' ').indexOf(match[1])) -
        1,
    );
  const map = {
    next: 'nextPt',
    forward: 'nextPt',
    previous: 'prevPt',
    back: 'prevPt',
    repeat: 'repeatPt',
    read: 'describeGraph',
    describe: 'describeGraph',
    play: 'traceGraph',
    stop: 'stopAll',
    pause: 'stopAll',
    scan: 'findGraph',
    camera: 'findGraph',
    help: 'orient',
    table: 'allPoints',
    list: 'allPoints',
    touch: 'learnerTouch',
  };
  const id = map[q.replace(/ (?:point|graph|trace|description|mode)$/, '')];
  if (id === 'traceGraph' && playing) return;
  if (typeof id === 'string') return $(id).click();
  if (q.startsWith('open'))
    return tell(
      'Choose Open graph at the top of this screen. Your device requires a tap to choose a private file.',
    );
  if (q === 'first' || q === 'last') return movePoint(q === 'first' ? 0 : model.r.stops.length - 1);
  if (!q) return tell('No command heard. Tap Voice command and try again.');
  tell(answerQuestion(q, speechQuery));
}
function listenOnce() {
  if (recognizer) {
    stopMic();
    return tell('Microphone off.');
  }
  stopSound();
  let r;
  const fail = () => {
    if (r && r !== recognizer) return;
    stopMic();
    tell('Voice input unavailable. Check microphone permission or use the named buttons and arrow keys.');
  };
  try {
    r = recognizer = new Mic();
    r.continuous = false;
    r.interimResults = false;
    r.lang = 'en-US';
    r.onresult = (e) => {
      if (r !== recognizer) return;
      stopMic();
      command(e.results[0][0].transcript);
    };
    r.onerror = fail;
    r.onend = () => {
      if (r === recognizer) {
        stopMic();
        tell('No command heard. Tap Voice command to try again.');
      }
    };
    $('useVoice').setAttribute('aria-pressed', 'true');
    $('useVoice').innerHTML = icon('mic') + 'Listening… tap to cancel';
    $('feedback').textContent = $('status').textContent = 'Listening for one command.';
    r.start();
  } catch {
    fail();
  }
}
function setLearning(on, focus = true) {
  stopMic();
  stopSound();
  if ($('dlg').open) closeDlg();
  learning = on;
  document.body.classList.toggle('student', on);
  $('studio').hidden = on;
  $('learner').hidden = !on;
  $('skipPlay').hidden = on;
  $('jumpLearn').textContent = on ? 'Hear student instructions' : 'Student mode with spoken guidance';
  $('jumpLearn').onclick = on ? orient : () => switchRole(true);
  $('status').lang = 'en-US';
  for (const [id, state] of [
    ['studentMode', on],
    ['educatorMode', !on],
  ]) {
    $(id).classList.toggle('current', state);
    $(id).setAttribute('aria-pressed', state);
  }
  document.title = 'Dotline · ' + (on ? 'Student explorer' : 'Educator studio');
  if (on) {
    displayLesson();
    if (muted) $('sound').click();
    if (focus) {
      $('lessonName').focus();
      orient();
    }
  } else if (focus) {
    queuePaint();
    wave();
    $('import').focus();
  }
  window.scrollTo(0, 0);
}
function switchRole(on) {
  const hash = on ? '#student' : '#educator';
  if (location.hash !== hash) history.pushState(null, '', hash);
  setLearning(on);
}
function initClassroom() {
  $('studentMode').onclick = () => switchRole(true);
  const phone = matchMedia('(max-width:800px)');
  function placeVoice() {
    if (phone.matches) $('mobileVoice').append($('orient'), $('useVoice'));
    else {
      $('micNote').before($('useVoice'));
      $('feedback').after($('orient'));
    }
  }
  placeVoice();
  phone.addEventListener('change', placeVoice);
  $('studentSeries').onchange = (e) => {
    $('seriesPick').value = e.target.value;
    $('seriesPick').dispatchEvent(new Event('change'));
    speechQuery = { series: Math.max(0, model.solo) };
    const i = model.solo < 0 ? 0 : model.r.stops.findIndex((s) => s.id === model.solo);
    if (i >= 0) {
      landmarkIndex = i;
      renderPoint();
    }
    tell('Play trace. ' + e.target.selectedOptions[0].textContent);
  };
  $('educatorMode').onclick = () => switchRole(false);
  $('readLanguage').innerHTML = $('language').innerHTML;
  $('readLanguage').onchange = (e) => {
    $('language').value = e.target.value;
    movePoint(landmarkIndex);
  };
  $('readerOnly').onchange = (e) => {
    stopSound();
    autovoice = !e.target.checked;
    tell(autovoice ? 'Spoken guidance on.' : 'Screen reader only. Dotline speech off.');
  };
  $('orient').onclick = orient;
  $('receive').onclick = () => $('file').click();
  $('findGraph').onclick = guidedCamera;
  $('prevPt').onclick = () => movePoint(landmarkIndex - 1);
  $('nextPt').onclick = () => movePoint(landmarkIndex + 1);
  $('repeatPt').onclick = () => movePoint(landmarkIndex);
  $('describeGraph').onclick = readAll;
  $('traceGraph').onclick = toggle;
  $('useVoice').onclick = listenOnce;
  if (!Mic) {
    $('useVoice').disabled = true;
    $('useVoice').hidden = true;
    $('micNote').textContent =
      'Voice commands unavailable in this browser. Use the buttons, your screen reader or keyboard.';
  }
  $('stopAll').onclick = () => {
    stopSound();
    stopMic();
    $('feedback').textContent = $('status').textContent = 'Stopped.';
  };
  $('learnerAsk').onclick = chatWindow;
  $('learnerTouch').onclick = () => $('explore').click();
  $('allPoints').onclick = showReadings;
  for (const button of document.querySelectorAll('#learner button')) {
    const code = button.querySelector('kbd')?.textContent;
    const hint = button.querySelector('kbd');
    if (hint) hint.setAttribute('aria-hidden', 'true');
    if (code)
      button.setAttribute(
        'aria-keyshortcuts',
        { '→': 'ArrowRight', '←': 'ArrowLeft', Esc: 'Escape' }[code] || code,
      );
  }
  for (const [id, key] of [
    ['import', 'O'],
    ['shareGraph', 'S'],
    ['makeAudio', 'W'],
    ['makePrint', 'P'],
  ]) {
    $(id).insertAdjacentHTML('beforeend', '<kbd>' + key + '</kbd>');
    $(id).setAttribute('aria-keyshortcuts', key);
  }
  document.addEventListener('keydown', (e) => {
    if (
      e.altKey ||
      e.metaKey ||
      e.ctrlKey ||
      e.defaultPrevented ||
      $('dlg').open ||
      e.target.matches('input:not([type=checkbox]),select,textarea')
    )
      return;
    const k = e.key.toLowerCase();
    if (learning && !$('letters').checked && k.length === 1) return;
    const actions = learning
      ? {
          arrowleft: 'prevPt',
          arrowright: 'nextPt',
          p: 'traceGraph',
          r: 'repeatPt',
          c: 'findGraph',
          o: 'receive',
          m: 'useVoice',
          d: 'describeGraph',
          escape: 'stopAll',
          '?': 'orient',
          t: 'learnerTouch',
          l: 'allPoints',
          a: 'learnerAsk',
        }
      : { o: 'import', s: 'shareGraph', w: 'makeAudio', p: 'makePrint' };
    if (learning && /^[1-9]$/.test(k)) movePoint(+k - 1);
    else if (typeof actions[k] === 'string') {
      if (!e.repeat) $(actions[k]).click();
    } else return;
    e.preventDefault();
  });
  $('letters').onchange = () => document.body.classList.toggle('noShortcuts', !$('letters').checked);
  document.addEventListener(
    'click',
    (e) => {
      if (recognizer && !$('useVoice').contains(e.target)) stopMic();
    },
    true,
  );
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopMic();
  });
  window.addEventListener('hashchange', () =>
    setLearning(location.hash === '#student' || (!location.hash && !!saved)),
  );
  setLearning(location.hash === '#student' || (!!saved && location.hash !== '#educator'), false);
}
