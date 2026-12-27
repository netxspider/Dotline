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
    // No real permissions, audio input or recipient required.
    await p.addInitScript(() => {
      window.SpeechRecognition = class {
        start() {
          window.fakeMic = this;
        }
        abort() {}
      };
      Object.defineProperties(navigator, {
        share: {
          value: async ({ files }) => {
            window.shared = files[0];
          },
        },
        canShare: { value: ({ files }) => files[0].type === 'image/png' },
        mediaDevices: {
          value: {
            getUserMedia: async () => {
              window.frameSource = sample(6);
              window.cameraFeed = frameSource.captureStream(8);
              return cameraFeed;
            },
          },
        },
      });
    });
    await p.goto(pathToFileURL(path.resolve('index.html')).href);
    const click = (id) => p.click('#' + id),
      key = (k) => p.keyboard.press(k);
    await p.evaluate(() => {
      autovoice = false;
    });
    await key('Tab');
    await key('Enter');
    assert(await p.isVisible('#learner'));
    await key('ArrowRight');
    assert.match(await p.innerText('#landmark'), /Peak/);
    await key('m');
    await p.evaluate(() => fakeMic.onresult({ results: [[{ transcript: 'point three' }]] }));
    assert.match(await p.innerText('#landmark'), /Trough/);
    await key('d');
    assert.match(await p.innerText('#feedback'), /Sine wave/);
    await key('p');
    assert(await p.evaluate(() => playing));
    await key('Escape');
    assert(!(await p.evaluate(() => playing)));
    await click('allPoints');
    await p.waitForSelector('#studentRows button');
    await click('close');
    for (const width of [320, 390, 768, 840, 1100, 1400]) {
      await p.setViewportSize({ width, height: 822 });
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'width ' + width);
    }
    await p.setViewportSize({ width: 390, height: 830 });
    await p.evaluate(() => {
      window.spoken = [];
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: {
          cancel() {},
          getVoices: () => [],
          speak(v) {
            spoken.push(v.text);
          },
        },
      });
    });
    await click('readerOnly');
    await click('orient');
    assert.match(await p.evaluate(() => spoken.at(-1)), /Guided scan/);
    await click('readerOnly');
    const test = await p.evaluate(() => {
      const c = blank(1000, 600),
        a = c.getContext('2d'),
        empty = locateFigure(c);
      a.drawImage(sample(6), 0, 150, 460, 300);
      const left = locateFigure(c);
      a.fillStyle = '#222';
      a.fillRect(0, 0, 1000, 600);
      return [empty.hint, left.hint, locateFigure(c).hint];
    });
    assert.match(test[0], /No clear/);
    assert.match(test[1], /left/);
    assert.match(test[2], /dark/);
    await click('findGraph');
    await p.waitForFunction(() => model.title === 'Camera scan' && !model.info.pending);
    assert.equal(await p.evaluate(() => model.info.type), 'bar');
    assert(await p.evaluate(() => cameraFeed.getTracks().every((t) => t.readyState === 'ended')));
    console.log('Student shortcuts, simulated voice, layout, directional hints and automatic capture passed');
    if (process.env.CHART) {
      await p.setInputFiles('#file', process.env.CHART);
      await p.waitForFunction(() => model.marked && !model.info.pending);
      assert.deepEqual(await p.evaluate(() => model.info.rows.map((r) => r.y)), [12, 20, 28, 34, 25, 15, 31]);
      console.log('Student direct file, seven readings passed');
    }
    await click('educatorMode');
    await click('dataset');
    await click('fixData');
    await p.fill('#y3', '33');
    await click('commit');
    await click('close');
    await click('shareGraph');
    await click('sendFile');
    const data = await p.evaluate(async () => {
      const v = await shared.arrayBuffer();
      const png = await createImageBitmap(shared);
      const read = decodeGraph(v).info.rows[3].y;
      const damaged = new Uint8Array(v);
      damaged[70] ^= 1;
      let rejected = false;
      try {
        decodeGraph(v);
      } catch {
        rejected = true;
      }
      return [png.width, read, rejected];
    });
    assert.deepEqual(data, [1440, 33, true]);
    const dl = p.waitForEvent('download');
    await click('saveGraph');
    const file = await dl,
      png = { name: 'graph.png', mimeType: 'image/png', buffer: fs.readFileSync(await file.path()) };
    await click('close');
    await click('makePrint');
    assert(await p.isVisible('#paperPrint'));
    await click('close');
    await p.reload();
    await p.evaluate(() => {
      autovoice = false;
    });
    await click('studentMode');
    await p.setInputFiles('#file', png);
    await p.waitForFunction(() => model.info.checked);
    await key('4');
    assert.match(await p.innerText('#feedback'), /33/);
    assert.equal(await p.evaluate(() => model.info.rows[3].y), 33);
    await p.evaluate(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        throw Error('denied');
      };
    });
    await click('findGraph');
    await p.waitForSelector('text=Camera unavailable');
    await click('close');
    await p.evaluate(() => {
      const c = blank(500, 320);
      c.toBlob((b) => {
        learnerFile(new File([b], 'blank.png', { type: 'image/png' }));
      });
    });
    await p.waitForSelector('#retryScan');
    await click('close');
    await p.evaluate(() => {
      demo(5);
    });
    await p.waitForFunction(() => !model.info.pending);
    await p.evaluate(() => displayLesson());
    await p.selectOption('#studentSeries', '1');
    assert.equal(await p.evaluate(() => model.solo), 1);
    assert.deepEqual(errors, []);
    console.log('Teacher correction, simulated native sharing, PNG download and independent reopen passed');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.stack?.slice(0, 800));
  process.exitCode = 1;
});
