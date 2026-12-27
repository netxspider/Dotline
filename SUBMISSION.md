# Dotline

**Track** — AI + Education

**Tagline** — Turn a textbook graph into a curve students can hear, explore by touch and print with numbered Braille landmarks.

## Inspiration

A worksheet asks, “Which peak is higher?” A screen reader can read the question aloud. If the graph is a picture with no useful description, the student still lacks the evidence. If someone simply gives the answer, the student loses the chance to work it out. We wanted the student to be able to return to either peak and compare them independently.

## What it does

A teacher opens a PDF or photo, selects one diagram and checks the extracted line against the page. Dotline turns that line into an audio path and a tactile graphic. On a keyboard, the student can press 2 and 4 to compare the two peaks in our wave example. On a touch screen, a finger can follow the curve. Higher points sound higher, and sound moves left or right with the shape.

A teacher can share the reviewed diagram as one offline HTML file. The student can explore it without owning a 3D printer or installing an app. For a physical copy, the teacher can export a tactile SVG or a raised STL. The same numbers connect the dots on the print to the audio landmarks.

## How we built it

We trained a small ensemble of decision trees on synthetic diagram strokes, letters, numbers and clutter. It filters candidate components directly in the browser. Image processing then thins and traces each surviving stroke. A single set of coordinates drives the spatial audio, touch interactions, Braille dot placement and mesh. A review step lets a teacher catch mistakes before they reach every output.

## From picture to data

A camera or PDF can supply the diagram. A second classifier proposes the diagram type, and separate detectors handle coloured series, bars and pie slices. Local OCR looks for labels and fits the scales. A teacher can correct values and move vertices. A student can hear a point in English, Hindi or Spanish, compare readings in a screen-reader-friendly table, or ask a supported question in English. Answers use calculations on the extracted data.

On a seven-point chart, Dotline identified all seven year–value pairs. It calculated that the steepest decline ran from 2004 to 2005, falling from 25 to 15. This is a single regression case. We still need broader evaluation with real textbooks and students.

## Challenges and evidence

Straight lines can be part of an axis or the side of a triangle. We made graph and drawing modes handle them differently. We also separated peaks and troughs from corners. Nearby Braille labels can collide, so the compiler skips crowded placements and keeps the point accessible in the audio key.

Our browser tests included a monochrome graph and a second-page PDF wave. They verified the relative heights of the peaks, keyboard navigation, coordinate mapping, file exports and interactive lesson reopening. We checked the exported mesh for open edges. We have yet to test a physical print with a tactile graphics specialist or conduct a learner study.

## Why it matters

The practical goal is for a teacher to prepare one diagram and for a student to explore it repeatedly without having to ask someone to interpret each point. We would measure preparation time and the share of graph questions answered independently, alongside errors in tactile labels and extracted paths.

## What is next

Test real worksheets and embossed sheets with blind students and teachers. Evaluate the camera on physical devices and improve recognition of dense charts, legends and circuit symbols. Print alerts flag spacing problems for review. The app cannot infer circuit connectivity or guarantee a correct scale on every chart.

## Development disclosure

Built for ForgeHacks December 2026 with assistance from OpenAI Codex. The classifier, synthetic training generator, tracing and relief pipeline, browser interface and interactive student export were developed for this project. Third-party dependencies and licenses are listed in the README. No paid inference service is required.

**Built with** — JavaScript, HTML, CSS, Canvas, Web Audio, Web Speech, PDF.js, Tesseract.js, randomized decision trees, SVG, binary STL, Node.js, Playwright.
