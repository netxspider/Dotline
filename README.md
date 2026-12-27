# Dotline

**Which peak is higher?** A blind student should be able to investigate that question without being handed the answer. Dotline turns a reviewed diagram into an interactive audio trace, a tactile drawing and a printable relief. Developed for ForgeHacks December 2026, AI + Education.

[Open the student explorer](https://dotline-mpns.netlify.app/#student) · [Open the educator studio](https://dotline-mpns.netlify.app/#educator)

## Two ways to learn
- **Student** opens with the Student button or the page address ending in `#student`. From the educator page press Tab, then Enter for spoken orientation. On a phone use the labelled controls with VoiceOver or TalkBack. **Screen reader only** disables Dotline speech. **Hear instructions** repeats the guide. Voice command listens for one English command per tap in supported browsers. Try “next”, “previous”, “point three”, “read”, “play”, “stop”, “highest value”, “help” or “scan”. Browser speech recognition can use a remote provider and may require a connection. All commands also have touch or keyboard alternatives.
- **Guided scan** uses a rear camera when available. Hold the device parallel to one high-contrast diagram on a light background. Direction cues refer to moving the phone. After four stable frames, the app captures and estimates the shape. It can mistake other marks for diagrams and cannot locate a specific figure on a crowded page. Prefer the teacher file for exact readings. The PDF option lets the student choose a starting page.
- **Educator** can correct data in Data table, then use Teaching materials for audio, printing and file sharing. The stereo WAV carries pitch and position. Student copy saves interactive HTML with narration. Print template offers an actual-size flat reference with a landmark key, SVG for tactile production and STL for 3D printing.
- **Share graph** creates a standard PNG showing the traced outline. A PNG text chunk carries the title, readings, review flag and geometry. Select a recipient using the device share sheet, or save the PNG and send it as a file. The student chooses Student → Open graph and selects the received PNG. Send as a file to preserve the data. A recompressed image may retain only the shape. The review flag is a sender statement, not proof of origin. Use files from a trusted source.
- Run `node tools/serve.cjs` for the local preview on port 5187. A phone needs its own copy or an HTTPS host. A computer's loopback address is local to that computer.

## Try it in a minute

Download `index.html` and open it in an up-to-date Chromium browser. No installation, server, account, API key or GPU is required. On a website, serve the file as an HTML page. A GitHub file preview will show source code.

1. Choose **Examples → Damped wave**. Play it at a comfortable volume. The tone rises with the path and moves across the stereo field. Press **2** and **4** to compare the crests. The first one is higher.
2. Try **Import diagram → examples/Waves.pdf**, enter **2** and press **Go**. Toggle **Show trace** and check the purple path. Use a tight crop if the page has several diagrams. Compare with the original before choosing **Create relief**. For a monochrome example use **examples/Trajectory.png**.
3. Drag the 3D preview, change line thickness or switch to 2D to listen under the pointer. Open **Touch mode** and follow the line. The app goes quiet away from the line or labels.
4. Choose **Export → Student copy**. Open the saved HTML separately. It includes the title, settings and reviewed coordinates with the entire playback tool. It omits the imported PDF or photo. Rename the diagram before sharing if its title contains private information.

The interface also includes a sine wave, parabola, triangle and circuit sketch. Geometry and circuit modes trace outlines. They do not identify symbols, electrical connectivity, angles or equations.

## Diagram tools

- **Import** takes a photo, image or PDF. Automatic mode proposes one of six types. Override that choice in the review window. Keep both axes in the crop for charts. The camera needs permission and a browser that supports media capture on localhost or HTTPS. It checks brightness, detail and edges, offers spoken framing hints and releases the video stream after capture or dismissal. No microphone is needed.
- **Data table** includes keyboard-accessible rows, speech, a CSV download, editable labels, units and values. Review any OCR estimate before teaching from it. A numeric change with a usable Y scale moves the corresponding line point or bar. Other readings are annotations. Use **Edit shape** to drag vertices or move them with the arrow keys. Moving a point clears its associated reading for review.
- **Ask Dotline** accepts English questions about the selected data series. Try “Which year was highest?”, “Next point”, “Between which years was the steepest decline?” or “Compare point 1 and point 2”. A local intent parser selects deterministic calculations. Unsupported questions get a prompt for supported wording. It is not a general-purpose language model. For curves without measured samples, the table and statistics represent simplified vertices.
- **Series** isolates playback for a selected trace. Two to five separable coloured lines can be extracted. Audio timbre, colour and physical stroke texture distinguish them. Touch on the chosen series to explore a crossing. The print still contains the full chart. Verify any interpolated gaps and colour names.
- **Print check** measures edge margins and number-label clearance, checks label placement and stroke dimensions, and flags potential close passes. Thresholds are project heuristics, not certification. Intersections and pie boundaries can cause expected warnings. Check a real print with a tactile graphics specialist.
- **Narration** includes English, Hindi and Spanish templates for landmark types, positions, values and extrema. Choose a language in the toolbar. A transcript is available beside Read description. User-supplied labels keep their original language. The English interface, camera hints and question parser do not change languages.

## Recognition limits

A 19-tree shape classifier trained on 1,800 generated drawings proposes line graphs, geometry or circuit outlines. Shape features include direction changes, closure, axis alignment and path length. Colour separation, radial sampling and shared-baseline detection recognise multi-series charts, colour pies and vertical filled bars. Pie shares are angular estimates. Verify slice names, categories and series names before sharing. Stacked, grouped, exploded, log-scale or perspective-distorted charts and complex networks are outside the reliable scope.

The embedded Tesseract.js 6.0.1 worker, Tesseract.js-core 6.0.0 and English LSTM data run locally. OCR searches for numeric tick labels, axis titles and units, including a vertical title when space permits. A consensus fit requires at least three distinct consistent tick values per linear axis. Sparse labels, offsets, unfamiliar fonts and rotated photographs can still produce errors. The status and table report evidence and missing data. Model agreement is a vote count, not calibrated accuracy.

## Accessible controls

| Control | Action |
| --- | --- |
| Tab, then Enter | Enter Student mode or hear the student guide |
| Space | Start or pause with focus on the player or page |
| Left / Right | Previous or next landmark in Student mode, path steps in Educator mode |
| 1–9 | Jump to a landmark and hear its location |
| M / P / R | Student voice command / play or pause / repeat point |
| O / C / A / ? | Student open file / scan / ask / hear instructions |
| D / L / T | Read description / list landmarks / open touch mode |
| Escape | Stop playback or dismiss the current dialog |
| Arrows on the focused crop image / Home | Trim the corresponding edge / restore the original |

Speech depends on browser voices. Use **Accessibility settings** to disable automatic speech if it conflicts with a screen reader or to enable high contrast. A browser may reserve shortcuts for screen-reader navigation. The controls and text key provide alternatives. Some browser voices use remote synthesis. The diagram processing code itself makes no network requests and does not store uploads.

## What the AI does

The model decides which candidate ink components resemble diagram strokes. This is a narrow classification task. It does not generate facts about the graph.

1. **Prepare** — a browser canvas decodes the image or a selected PDF.js page, then crops and rescales it. Line graph mode favours coloured strokes if present. For monochrome plots it suppresses long horizontal and vertical lines. Line drawing mode preserves straight edges.
2. **Detect markers or classify strokes** — for a single line graph with at least three consistent round markers, a distance transform finds their centres. Dotline checks the connecting ink between every pair and coverage across the image before accepting the left-to-right series. It preserves collinear data points, provides up to nine numbered landmarks and starts with a straight-on view. If these checks fail, a locally trained ensemble of 23 randomized trees scores connected components using ten measurements of geometry, ink density, row and column coverage and colour. A score below 0.43 for a plot or 0.34 for a drawing drops a candidate. The review dialog reports dropped components. Keep all strokes bypasses the classifier, with noise and complexity limits still active.
3. **Trace** — Zhang–Suen thinning, graph traversal and Ramer–Douglas–Peucker simplification turn pixels into polylines. Small adjacent gaps can be bridged. A teacher can change the crop, threshold and mode before committing.
4. **Compile** — all paths share one coordinate space in millimetres. The program finds turning points, assigns up to nine landmarks and tries several placements for each Braille number. Each number uses a numeric indicator and digit dots. If a placement looks crowded, the landmark remains available through audio and the key.
5. **Explore** — path distance drives playback. Vertical position determines frequency and horizontal position sets stereo pan. The same coordinates drive touch hit-testing, the SVG, the 3D view and the mesh.

### Model data and evaluation

`tools/train.cjs` generates 2,400 labelled fragments and 600 additional synthetic holdout samples. The included model classified 583 of 600 holdout fragments correctly at the plot cutoff in this build. Training and validation use the same generator. This measures a small synthetic task only. It cannot establish real-world page accuracy, Braille readability or educational benefit. Local font availability can change training results. No student files are used for training.

### Outputs and physical limits

- **SVG** contains vector traces, dot circles, semantic roles, landmark numbers, a title and a description. Size the artwork at 160 × 100 mm. Use a compatible tactile graphics workflow. An ordinary printer produces flat ink.
- **STL** contains a 1.6 mm base with rounded raised features sampled at 0.25 mm intervals. Select millimetres in the slicer. Check print resolution and inspect the dots. The on-screen purple shading indicates relief and is absent from the STL.
- **WAV** is a stereo PCM trace at 24 kHz, without spoken words. **TXT** lists landmarks and relative positions. **Student copy** keeps the interactive lesson portable.
- **Align paper** is experimental. On a large touch-sensitive display, place a thin tactile sheet inside the dashed region. Keep it square and tap its top left and bottom right corners. Test touch through the sheet first. A rigid 3D print cannot drive this mode. A printed copy alone has no sensors.

## Verification and remaining work

The extended tests exercise eight synthetic fixtures, axis titles with units, multilingual text with an optional chart, questions, manual edits, CSV export, interactive student files, series isolation, print alerts, a simulated camera feed and a denied-camera fallback. Set the optional CHART environment variable to the seven-year test WebP when available. The private input is excluded from the repository. The checks do not validate a physical camera, installed voices or assistive hardware. The marker tests cover collinear points, different marker sizes and a deliberately broken line. The automated Chromium check opens all five examples, imports an independent PNG and the second page of a PDF, checks the two peaks, exercises playback and keyboard input, simulates pointer and sheet calibration, downloads all export formats, reopens a student copy and checks narrow-screen width. The mesh check inspects edge pairs, winding and dimensions. The sample STL had 518,240 triangles with 777,360 paired edges. The tests do not validate an actual printer or touch through paper.

Prefer one clean high-contrast figure per crop. Crowded pages, overlapping series, dashed curves, severe shadows, rotated photos, scans with unusual PDF codecs and labels touching the curve can fail. The app can remove a genuine long flat line or bridge an unintended gap. Reference axes are guides. Verify OCR units, corrected values and tactile layout manually. Dotline does not transcribe textbook prose into Braille. The crop review requires visual judgement. A tactile graphics specialist should review the output before classroom use.

Next evaluation would pair a teacher of visually impaired students with blind learners, compare a text description with interactive exploration on matched graphs, and measure correct independent answers, teacher preparation time, skipped labels and tactile errors. No user study, physical print or Braille certification is claimed.

## Build and test

Use Node.js 22 or newer with npm. The embedded OCR assets bring the standalone app to about 5.4 MiB. Only development requires installing dependencies. The supplied HTML and trained forest are ready to use.

```sh
npm install
npx playwright install chromium
npm run build
npm test
```

To retrain, run `npm run train`, then rebuild and test. Run `node tools/examples.cjs` to regenerate the sample files. The build inlines icons, fonts, model, PDF reader, worker and license notices. If PDF.js reports a fake worker when opened locally, rendering falls back to the main thread.

## Credits

Developed with AI coding assistance from OpenAI Codex. The embedded inference model is separate from that assistance. The examples and training drawings were generated programmatically for this project.

- [Tesseract.js](https://github.com/naptha/tesseract.js), [Tesseract.js-core](https://github.com/naptha/tesseract.js-core) and [English tessdata](https://github.com/tesseract-ocr/tessdata_fast) under Apache 2.0. Runtime files and language weights are in `assets/ocr`.
- [Mozilla PDF.js](https://github.com/mozilla/pdf.js) under Apache 2.0, [Lucide](https://lucide.dev/license) and [DM Sans](https://github.com/googlefonts/dm-fonts) under the SIL Open Font License for the font. See the individual notices in `licenses/`.
- Development tools include [Playwright](https://playwright.dev/), [pdf-lib](https://pdf-lib.js.org/) and [@napi-rs/canvas](https://github.com/Brooooooklyn/canvas).
- [BANA tactile graphics resources](https://www.brailleauthority.org/tg/) provide background for human review. The prototype does not claim standards compliance.
