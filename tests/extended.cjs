// Optional CHART points at the private seven-year WebP regression image.
// The public tests also run without that file.
const { chromium } = require('playwright'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path'),
  { pathToFileURL } = require('node:url');
(async () => {
  const browser = await chromium.launch(
    process.env.CHROME
      ? {
          executablePath: process.env.CHROME,
          args: [
            '--disable-gpu',
            '--single-process',
            '--no-zygote',
            '--disable-audio-output',
            '--disable-software-rasterizer',
            '--disable-features=AudioServiceOutOfProcess,UseChromeOSDirectVideoDecoder,NetworkServiceSandbox',
            '--in-process-gpu',
          ],
        }
      : {},
  );
  try {
    const p = await browser.newPage({ viewport: { width: 1320, height: 890 } });
    p.setDefaultTimeout(15000);
    const errors = [];
    p.on('pageerror', (e) => {
      errors.push(e.message);
      console.log('error', e.message.slice(0, 140));
    });
    p.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push('Outside request ' + r.url().slice(0, 60));
    });
    await p.goto(pathToFileURL(path.resolve('index.html')).href);
    await p.evaluate(() => {
      autovoice = false;
    });
    async function snap(name) {
      if (process.env.SHOTS)
        await p.screenshot({ path: path.join(process.env.SHOTS, name + '.png'), fullPage: true });
    }
    const ready = () => p.waitForFunction(() => !model.info.pending);
    const click = (id) => p.click('#' + id),
      get = () => p.evaluate(() => model.info.rows.map((r) => [r.x, r.y]));
    async function ask(q) {
      await p.fill('#askInput', q);
      await p.press('#askInput', 'Enter');
      return p.locator('#history p').last().innerText();
    }
    if (process.env.CHART) {
      await p.setInputFiles('#file', process.env.CHART);
      await click('apply');
      await ready();
      assert.deepEqual(
        await get(),
        [12, 20, 28, 34, 25, 15, 31].map((y, i) => [String(2000 + i), y]),
      );
      if (process.env.STUDENT_COPY) {
        await click('rename');
        await p.fill('#newname', 'Annual values 2000–2006');
        await click('saveName');
        await click('export');
        const lesson = p.waitForEvent('download');
        await click('lessonOut');
        await (await lesson).saveAs(path.resolve(process.env.STUDENT_COPY));
      }
      await p.keyboard.press('4');
      assert.match(await p.textContent('#status'), /Year 2003.*34.*maximum/);
      await p.selectOption('#language', 'hi-IN');
      await p.keyboard.press('4');
      assert.match(await p.textContent('#status'), /वर्ष 2003.*34/);
      await p.selectOption('#language', 'es-ES');
      await p.keyboard.press('6');
      assert.match(await p.textContent('#status'), /Año 2005.*15/);
      await p.selectOption('#language', 'en-US');
      await click('ask');
      assert.match(await ask('Between which years was the steepest decline?'), /2004 to 2005.*10/);
      assert.match(await ask('Which year was highest?'), /34 at 2003/);
      assert.match(await ask('Next point'), /2004.*25/);
      assert.match(await ask('Compare 2000 and 2004'), /13/);
      await snap('answer');
      await click('close');
      await click('dataset');
      assert.equal(await p.locator('#rowsBody tr').count(), 7);
      const csv = p.waitForEvent('download');
      await click('csv');
      assert(fs.readFileSync(await (await csv).path(), 'utf8').includes('"2003","34"'));
      const old = await p.evaluate(() => model.paths[0][3][1]);
      await click('fixData');
      await p.fill('#y3', '33');
      await click('commit');
      assert((await get())[3][1] === 33);
      assert((await p.evaluate(() => model.paths[0][3][1])) > old);
      await click('close');
      await click('export');
      let dl = p.waitForEvent('download');
      await click('lessonOut');
      const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'lesson-')),
        html = path.join(tmp, 'student.html');
      await (await dl).saveAs(html);
      await p.goto(pathToFileURL(html).href);
      assert.equal((await get())[3][1], 33);
      assert(await p.isVisible('#learner'));
      await click('educatorMode');
      fs.rmSync(tmp, { recursive: true });
      await p.evaluate(() => (autovoice = false));
      await click('dataset');
      await click('fixShape');
      await p.selectOption('#pickNode', '3');
      await p.press('#editor', 'ArrowUp');
      await click('saveShape');
      assert.equal((await get())[3][1], null);
      await click('close');
      console.log('WebP, spoken text, follow-ups, edits, student HTML and CSV passed');
    }
    for (const [i, type] of [
      'plot',
      'plot',
      'geometry',
      'circuit',
      'plot',
      'multi',
      'bar',
      'pie',
    ].entries()) {
      let result = await p.evaluate((i) => {
        let c = sample(i);
        return analyse(c.getContext('2d').getImageData(0, 0, c.width, c.height)).type;
      }, i);
      assert.equal(result, type);
    }
    console.log('Recognition passed for all eight fixtures');
    const units = await p.evaluate(async () => {
      const c = blank(780, 500),
        a = c.getContext('2d');
      a.font = '18px Arial';
      a.fillStyle = 'black';
      a.textAlign = 'center';
      for (let i = 0; i < 6; i++) {
        a.fillText(String(i * 10), 74, 405 - 68 * i);
        a.fillText(String(i + 1), 120 + i * 115, 435);
      }
      a.fillText('Time (s)', 407, 477);
      a.save();
      a.translate(30, 230);
      a.rotate(-Math.PI / 2);
      a.fillText('Speed (km/h)', 0, 0);
      a.restore();
      const words = await chartWords(c);
      let info = {
        xTitle: 'X',
        yTitle: 'Y',
        rows: [
          { px: 120, py: 400 },
          { px: 235, py: 264 },
          { px: 695, py: 128 },
        ],
      };
      calibrate(info, words, 780, 500);
      return [info.xTitle, info.xUnit, info.yTitle, info.yUnit];
    });
    assert.deepEqual(units, ['Time', 's', 'Speed', 'km/h']);
    console.log('Horizontal and rotated titles and units passed');
    async function demo(i) {
      await click('examples');
      await click('eg' + i);
      await ready();
    }
    await demo(5);
    assert.equal((await get()).length, 10);
    assert.equal(await p.locator('#seriesPick option').count(), 3);
    await p.selectOption('#seriesPick', '1');
    await click('play');
    await p.waitForFunction(() => playing && progress > 0.01);
    assert(await p.evaluate(() => pointAt(model.r, progress).id === 1));
    await click('play');
    await snap('multi');
    await click('preflight');
    assert.match(await p.innerText('#inside'), /intersecting/);
    await click('printBack');
    await demo(6);
    assert.deepEqual(
      (await get()).map((r) => r[1]),
      [18, 35, 27, 43, 32],
    );
    await snap('bar');
    await demo(7);
    let shares = (await get()).map((r) => r[1]);
    assert(Math.abs(shares.reduce((a, b) => a + b, 0) - 100) < 0.4 && shares.length === 3);
    await snap('pie');
    await demo(0);
    await p.focus('#width');
    await p.keyboard.press('Home');
    await p.waitForFunction(() => model.width === 1);
    await click('preflight');
    assert.match(await p.innerText('#inside'), /Try a width/);
    await click('printBack');
    // Local mock media stream, no webcam or microphone access.
    await p.evaluate(() => {
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: {
          getUserMedia: async () => {
            window.testCanvas = sample(6);
            window.testStream = testCanvas.captureStream(8);
            return testStream;
          },
        },
      });
    });
    await click('camera');
    await p.waitForSelector('#snap:enabled');
    await click('snap');
    await p.waitForSelector('#apply:enabled');
    assert(await p.evaluate(() => testStream.getTracks().every((t) => t.readyState === 'ended')));
    await click('apply');
    await ready();
    assert.equal(await p.evaluate(() => model.info.type), 'bar');
    await p.evaluate(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        throw Error('denied');
      };
    });
    await click('camera');
    await p.waitForSelector('text=Camera unavailable');
    await click('cameraBack');
    await click('close');
    await p.setViewportSize({ width: 390, height: 844 });
    await snap('small');
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await click('dataset');
    assert(await p.evaluate(() => $('dlg').scrollWidth <= $('dlg').clientWidth + 1));
    assert.deepEqual(errors, []);
    console.log('Series playback, preflight, camera stream and fallback, mobile layout passed');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.stack?.slice(0, 750));
  process.exitCode = 1;
});
