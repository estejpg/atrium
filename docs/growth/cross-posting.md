# Cross-posting: plan

Nothing is scheduled or posted. One piece of writing a day at most, adapted to each site, queued for Esteban to approve.

## The weekly pattern

| Day | Post | Made from |
| --- | --- | --- |
| Monday | **A word**: one Greek or Hebrew word from the week's reading, its gloss, how many times it is used, a link to its study | The lexicon and the reading plan |
| Wednesday | **How to**: a 20–40 second screen recording of one feature | Recorded by hand |
| Friday | **What's new**, or a verse card if nothing shipped | The changelog |

## Adapting one post

| Site | Length | Form |
| --- | --- | --- |
| Bluesky, Mastodon, Threads | Under 300 characters | Text, the image, the link |
| X | Under 280 characters | The same, link in the post |
| Instagram | Caption plus the card | No clickable link: "link in bio" |
| YouTube Shorts | The recording | Title is the question it answers |
| Newsletter | Gathers the week's three | See [email](email.md) |

## Example: a word post

> **ἀγάπη** (agapē), "love". Used 116 times in the New Testament. See every one, in Greek and English: [address]/word?...
>
> Alt text for the card: "The Greek word ἀγάπη in large type, with its transliteration agapē and the gloss love."

Check the count on the site on the day; the example number is a placeholder.

## Tools, later

- A script, `pipeline/social.py`, that writes the coming week's word posts into a file for review: the word, its gloss and count from the built data, the link, and alt text. It posts nothing.
- A scheduler that posts to several sites from one queue (Buffer or similar), once Esteban chooses one and connects the accounts himself.
- Every post has alt text, and every link goes to the site, not to a link shortener.
