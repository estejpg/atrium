# Releasing

How a change reaches readers. Nobody but Esteban merges or deploys.

## Branches

| Branch | Is | Deploys |
| --- | --- | --- |
| `main` | What readers see | To Vercel, on every push |
| `integration/atrium-reader` | The review line for large changes | Never (turned off in `vercel.json`, refused by `pipeline/review.py`) |
| Any other | One change, in a pull request | No |

## A change

1. A branch and a pull request, with the template filled in.
2. The **Check** run must be green: data build, unit tests, type check, site build, and browser and accessibility tests.
3. A text that changed has the editorial checklist ticked ([editorial](EDITORIAL.md)).
4. Esteban reviews and merges.

## A release to readers

Before merging into `main`:

- [ ] The Check run is green on the commit being merged.
- [ ] `CHANGELOG.md` has an entry for what readers will notice.
- [ ] The build was opened and read at a phone and a desktop size; for a change to the reader, also in Safari or Firefox.
- [ ] For anything that changes what is collected or stored: the privacy note is updated first.
- [ ] For a new text: its Sources entry, credits and territory are on the page.

After the deploy:

- [ ] Open the home page, a chapter in each view, search and the Sources page on the live address.
- [ ] If something is wrong, revert the merge on `main` (Vercel can also roll back to the previous deployment in its dashboard), then fix on a branch.

## Version numbers

`package.json` carries `2.0.0-alpha.N` until the public alpha. Raise `N` with each release to `main`, and name the version in the changelog. After launch: a minor version for new texts or features, a patch for fixes.
