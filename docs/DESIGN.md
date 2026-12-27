# Design system

The interface is an encyclopedia page: black on white, ruled, square, and quiet, with one red. The values are in `src/styles/tokens.css`, the faces in `src/styles/fonts.css`, and `src/app.css` arranges them. Nothing else should name a colour, a size or a speed.

## Rules

| Part | Rule | Why |
| --- | --- | --- |
| Colour | Black, white and rubric red. Red marks what guides the reader: verse numbers, headings, the current view, the length of a bar | The palette of a printed missal, and enough to find one's place without tinted boxes |
| Line | `--rule` (dark) divides parts of a page. `--line` (light) divides things inside a part | Two weights carry the structure that cards and shadows usually do |
| Corner | Square | Matches the rules and the pixel pictures |
| Chosen | The current row is reversed, white on black. A chosen word or line is gold | Seen without relying on hue |
| Size | One scale, 11 to 96 px, named `--t0` to `--t7` | Fewer sizes, clearer order |
| Space for touch | 24 by 24 px at least, as [WCAG 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) asks, or a line of text's own spacing | |

## Type

| Voice | Face | Used for |
| --- | --- | --- |
| Reading | Gentium Book Plus, Noto Serif Hebrew | The text. Unchanged |
| Titles | [EB Garamond](https://en.wikipedia.org/wiki/EB_Garamond) | Names of books, headwords, section titles |
| Interface | Source Sans 3 | Everything said by the site and not by a text |
| Counts and codes | Departure Mono, only at 11 or 22 px, the grid it is drawn on | Chapter counts, parsing codes, Strong's numbers, keys |

A reader can set the text in Garamond or Source Sans instead.

Faces were chosen by a test, not by reputation. Every character Atrium prints was looked up in each candidate: polytonic Greek, pointed Hebrew, and both transliterations with their dots and underlines.

| Face | What it lacks |
| --- | --- |
| Gentium Book Plus, Source Sans 3 | Nothing outside Hebrew |
| EB Garamond | The joining mark ‿ |
| Inter, Noto Serif | The combining line under a letter (U+0332) |
| Literata, Alegreya | ‿ and four letters of the Hebrew transliteration |
| Source Serif 4, STIX Two, IBM Plex | 121 letters of polytonic Greek |
| Newsreader, Instrument, Geist, Schibsted, Barlow | All Greek |

This is why the last interface face, Barlow, was replaced: beside a Greek word it fell back to another font. All faces are under the SIL Open Font License. The new ones are kept in `src/lib/fonts` with their licences and checksums, so no package was added. A browser downloads only the parts of a face whose letters are on the page.

## Contrast

Ratios against the page, by the WCAG formula. Text needs 4.5; lines and shapes that carry meaning need 3.

| Theme | Text | Quiet text | Red | Rule | Text on gold |
| --- | --- | --- | --- | --- | --- |
| Light | 17.8 | 6.8 | 6.8 | 17.8 | 14.8 |
| Sepia | 11.7 | 6.1 | 6.7 | 11.7 | 9.8 |
| Dark | 14.9 | 7.5 | 7.8 | 3.5 | 6.7 |

## Motion

- What is done many times an hour does not move: turning pages, changing view, going to a passage, every key.
- What arrives from outside the page moves briefly, so that it is clear where it came from: drawer, study sheet, footnote. 120, 200 or 320 ms, all in CSS.
- Opening a word's entry carries its headword across, with the browser's own [view transitions](https://svelte.dev/blog/view-transitions). A browser without them simply changes page.
- A reader who asks for less motion gets none of the movement.
- No animation library. Everything here is a CSS transition, `@starting-style` or `steps()`, about 1 KB; a library would have been larger than the rest of the interface's styles.

## Pixel pictures

Two sprites, drawn by `pipeline/sprite.py` as 16-pixel SVG frames and played with `steps(4)`: an oil lamp where something is loading or empty, and a quill where notes will be. They stand beside the pixel initials and borders that were there before, and Departure Mono ties them to the numbers. They take the theme's colour, never carry meaning alone, and stop within five seconds, as [WCAG 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html) asks of motion beside something to read. They do not appear inside a text.

## Limits

- Printing is checked in Chromium only, by script; how Safari and Firefox lay out the two columns and the initial on paper has not been looked at.
- Offline reading: a book kept for offline is kept again after each update, which fetches it anew. Word study, search and the library need a connection. The install icon is the SVG mark only; iOS wants a PNG, not yet drawn.
- Tested in Chromium only. Safari, Firefox, a real phone and a screen reader have not been tried.
- In the reading views the keyboard reaches a word only through its verse: choose the verse, then Tab or <kbd>W</kbd> goes into its words, the arrow keys go from word to word, <kbd>Enter</kbd> studies one and <kbd>Escape</kbd> goes back to the verse number. Only the chosen verse's words are buttons, sharing one tab stop, so that a chapter is not hundreds of buttons to a screen reader. Not yet tried with one.
