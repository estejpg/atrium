"""TEI (Perseus, First1KGreek, Open Greek and Latin) -> sections. One reader for every file whose text sits in nested
<div type="textpart" n="…">. Editors' matter is never mixed in: footnotes come back apart, printed margin headings apart."""
import re
import xml.etree.ElementTree as ET
from lib import esc, tidy

NS = '{http://www.tei-c.org/ns/1.0}'
SKIP = {'teiHeader', 'gap', 'milestone', 'lb', 'figure', 'app', 'rdg', 'note', 'bibl', 'fw'}
OPEN, CLOSE = '“‘', '”’'


class Reader:
    """walk() yields (ref, blocks): ref is the tuple of `n`s down to the innermost textpart; a block is {k, t, pg} with its margin headings in front."""
    def __init__(self, path, leaf='section', quotes=True, notes='footnote', margins='marginal', note_text=True):
        self.root = ET.parse(path).getroot()
        self.leaf, self.quotes, self.kind, self.margin = leaf, quotes, notes, margins
        self.page, self.depth, self.notes, self.gaps, self.heads = None, 0, [], [], {}

    def inline(self, e, margins, in_note=False):
        """The words of one element, with the allowed markup only."""
        out = [esc(e.text or '')]
        for c in e:
            out.append(self.one(c, margins, in_note))
            out.append(esc(c.tail or ''))
        return ''.join(out)

    def one(self, c, margins, in_note):
        tag = c.tag.replace(NS, '') if isinstance(c.tag, str) else None
        if tag is None: return ''
        if tag == 'pb':
            self.page = (c.get('{http://www.w3.org/XML/1998/namespace}id') or c.get('n') or '').replace('p.', '') or self.page
            return ' ' if c.get('break') != 'no' else ''
        if tag == 'note' and not in_note:
            depth, self.depth = self.depth, 0
            text = tidy(self.inline(c, margins, True)); self.depth = depth
            if c.get('type') == self.margin or c.get('place') == 'margin': margins.append(text); return ''
            if not text: return ''
            self.notes.append(text)
            return f'<a data-n="{len(self.notes)}"></a>'
        if tag == 'gap': self.gaps.append((self.page, c.attrib)); return ' ' + re.sub(r'\s+', ' ', c.get('rend') or '').strip() + ' '      # the marks the print sets for a lost place
        if tag in SKIP and not (in_note and tag == 'bibl'): return ''
        if tag in ('q', 'quote') and self.quotes:
            d = self.depth % 2; self.depth += 1
            text = self.inline(c, margins, in_note); self.depth -= 1
            lead = re.match(r'\s*', text)[0]; trail = text[len(text.rstrip()):]
            merge = 'merge' in (c.get('rend') or '')                       # a speech carried on from the section before: no fresh opening mark
            return lead + ('\ue000' if merge else OPEN[d]) + text.strip() + CLOSE[d] + trail
        text = self.inline(c, margins, in_note)
        if not text.strip(): return text
        if tag in ('title', 'emph') or (tag == 'hi' and c.get('rend') in ('italic', 'italics')): return f'<i>{text}</i>'
        if tag == 'hi' and c.get('rend') in ('subscript', 'superscript'): return f"<{c.get('rend')[:3]}>{text}</{c.get('rend')[:3]}>"
        if tag == 'foreign':
            lang = (c.get('{http://www.w3.org/XML/1998/namespace}lang') or '').replace('greek', 'grc').replace('lat', 'la')
            return f'<span lang="{lang}">{text}</span>' if lang in ('grc', 'la') else f'<i>{text}</i>'
        return text

    def walk(self, e=None, ref=()):
        if e is None:
            e = self.root.find(f'.//{NS}body')
        for c in e:
            tag = c.tag.replace(NS, '') if isinstance(c.tag, str) else None
            if tag == 'pb': self.one(c, [], False)
            elif tag == 'head':
                margins = []; self.heads.setdefault(ref, []).append(tidy(self.inline(c, margins)))
            elif tag == 'div' and c.get('subtype') == self.leaf:
                at = ref + (c.get('n'),); blocks = []
                self.leaf_blocks(c, blocks)
                yield at, blocks
            elif tag == 'div': yield from self.walk(c, ref + ((c.get('n'),) if c.get('type') == 'textpart' else ()))
            elif tag in ('p', 'ab', 'lg', 'l', 'q', 'quote', 'list'): yield ref, self.block(c, 'p')
            elif tag == 'note': self.heads.setdefault(ref + ('note',), []).append(self.one(c, [], False))

    def leaf_blocks(self, e, blocks):
        for c in e:
            tag = c.tag.replace(NS, '') if isinstance(c.tag, str) else None
            if tag in ('p', 'ab', 'l', 'item'): blocks += self.block(c, 'li' if tag == 'item' else 'p')
            elif tag in ('list', 'lg', 'div'): self.leaf_blocks(c, blocks)
            elif tag in ('q', 'quote') and any(x.tag in (NS + 'p', NS + 'l', NS + 'item') for x in c): self.leaf_blocks(c, blocks)
            elif tag == 'pb': self.one(c, [], False)
            elif tag is not None:
                margins = []; t = tidy(self.one(c, margins, False))
                if t or margins: blocks.append({'k': 'p', 't': t, 'margins': margins, 'pg': self.page, 'loose': tag})
            if tag is not None and (c.tail or '').strip():
                blocks.append({'k': 'p', 't': tidy(esc(c.tail)), 'margins': [], 'pg': self.page, 'loose': 'tail'})
        if (e.text or '').strip(): blocks.insert(0, {'k': 'p', 't': tidy(esc(e.text)), 'margins': [], 'pg': self.page, 'loose': 'text'})

    def block(self, c, k):
        margins, first = [], self.page
        t = tidy(self.inline(c, margins))
        t = re.sub(r' ?((?:<a data-n="\d+"></a>)+) (?=[,.;:!?”’)])', r'\1', t)                               # a call stands against the word before it
        t = re.sub(r' ((?:<a data-n="\d+"></a>)+) ', r'\1 ', t)
        return [{'k': k, 't': t, 'margins': margins, 'pg': first}] if t or margins else []
