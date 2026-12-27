# Licence for the code: options

The repository has no licence file, so by default nobody else may copy, change or redistribute the code, and outside contributions have no clear terms. A licence covers **the code only**. The texts keep their own terms (public domain, CC BY and so on), and the fonts keep the SIL Open Font License, as now.

| Licence | Others may | They must | Fits if Esteban wants |
| --- | --- | --- | --- |
| **MIT** | Use, change, sell, close their copy | Keep the notice | The most reuse, contributors with the least friction |
| **Apache-2.0** | The same | Keep notices; say what they changed | The same as MIT, plus an explicit patent grant |
| **MPL-2.0** | Use in larger closed works | Share changes to Atrium's own files | Changes to Atrium to stay open, without binding the whole of a larger work |
| **AGPL-3.0** | Use and change | Share all source, even when they only run it as a website | Nobody to run a closed copy of Atrium as a competing site |
| No licence | Nothing | — | To keep every right, and no outside code |

## Points that decide it

- **A paid tier later.** Esteban owns the code, so any licence leaves him free to run a paid service himself. AGPL stops others doing so without sharing; MIT and Apache let anyone run a copy, but Atrium's value is the checked texts and the work behind them, which a copy does not keep current.
- **Contributors.** A permissive licence (MIT, Apache) brings the most. With AGPL, ask contributors to agree that their work may also be offered under other terms, if dual licensing might be wanted.
- **`archive/`.** Codex's version carries a Lucide icons licence (ISC) of its own; keep it as is.

## Suggested

**Apache-2.0** for the code: open, contributor-friendly, with a patent grant. Add a `LICENSE` file, a line in the README, and `"license": "Apache-2.0"` in `package.json`. If keeping copies closed matters more, **AGPL-3.0**.
