# Atrium

The first page of **Cairn** (working name), a quiet reading library of Scripture, creeds, councils, catechisms and the Summa Theologiae.

This commit is the library's work page: a three-column layout with the collection tree on the left, the selected work in the centre, and recent additions plus an "Ask" box on the right.

## Run it

Open `index.html` in a browser, or serve the folder:

```sh
npx serve .
```

No build step and no dependencies beyond the Inter web font.

## What's here

| Path | What it is |
| --- | --- |
| `index.html` | The standalone page: plain HTML, CSS and a little JavaScript |
| `assets/` | Dithered illustrations (cairn, candle, open book) and the small mark |
| `design/CairnSite.dc.html` | The same page as designed on the Claude canvas (needs the canvas runtime; kept for reference) |
| `tools/render.py` | Regenerates the illustrations: `python3 tools/render.py` (needs numpy and Pillow) |

## Behaviour

- Pick **Summa Theologiae**, **Gospel of John**, **Nicene Creed** or **Westminster Confession** in the sidebar to switch the centre column. The choice is kept in the URL hash (`#summa`, `#john`, `#nicene`, `#wcf`).
- Groups in the sidebar open and close; the two icons above the tree expand or collapse them all.
- The moon/sun button switches light and dark themes. It follows the system setting on first visit and remembers your choice.
- Below 1180px the right column hides; below 860px the sidebar becomes a top bar.
- Motion is limited to a soft fade-in and respects `prefers-reduced-motion`.

## Sources

Texts described on the page are public-domain editions: KJV (1611), Scrivener's Textus Receptus (1894), Strong's Concordance (1890), the Leonine Latin and the English Dominican translation of the Summa (1920), Schaff's *Creeds of Christendom* (1877) and the Westminster Confession with its 1648 proof texts.

"Recently added" entries are placeholder content.
