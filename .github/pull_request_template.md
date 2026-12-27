## What changes

Before:

After:

## Checks

- [ ] `npm run data`, `npm test`, `npm run check` and `npm run build` pass (the Check run does all four)
- [ ] Browser tests, if the reader changed (`npm run test:browser`)

## If this adds or changes a text

Leave this out if no text changed. See [docs/EDITORIAL.md](../docs/EDITORIAL.md).

- [ ] Edition named: printing, translator or editor, year, place
- [ ] Public domain where Atrium is offered, with the reason (date, publisher's statement) recorded in `data/sources.json`
- [ ] Page scan cited in `data/sources.json`, with its address
- [ ] Collated word for word against the scan; the date and who collated it recorded
- [ ] Compared with a second digital copy, differences listed
- [ ] Checksum of the collated text pinned, and the build refuses any other form of it
- [ ] Credits on the Sources page meet the digital provider's terms
- [ ] For a correction: the issue it fixes, and the scan page that settles it
