// Posts are written one sentence per line. Browsers render a line break inside a
// paragraph as a space, even between Japanese characters, so each 。 was followed
// by a visible gap. Drop the break where a space would not be written by hand:
// between Japanese characters, or after Japanese punctuation (「。Apple」).
// A break between Japanese and Latin text keeps its space (「iPhone アプリ」).
const CJK = '\\p{sc=Han}\\p{sc=Hiragana}\\p{sc=Katakana}\\u3000-\\u30ff\\uff00-\\uffef';
const PUNCT = '\\u3000-\\u303f\\uff01-\\uff0f\\uff1a-\\uff1f\\uff3b-\\uff40\\uff5b-\\uff65';

const breakAfterPunct = new RegExp(`(?<=[${PUNCT}])[ \\t]*\\r?\\n[ \\t]*`, 'gu');
const breakBetweenCjk = new RegExp(`(?<=[${CJK}])[ \\t]*\\r?\\n[ \\t]*(?=[${CJK}])`, 'gu');

export function joinCjkLines(text) {
  return text.replace(breakAfterPunct, '').replace(breakBetweenCjk, '');
}

// Text inside these is left as written.
const KEEP_AS_IS = new Set(['pre', 'code', 'script', 'style', 'textarea']);
// Only elements that sit inside a sentence are read for the character next to a
// break; a break between blocks (</li>\n<li>) is not a gap in a sentence.
const IN_SENTENCE = new Set(['a', 'abbr', 'b', 'code', 'del', 'em', 'i', 'ins', 'kbd', 'mark', 'q', 's', 'small', 'span', 'strong', 'sub', 'sup', 'u']);

function edgeChar(node, fromEnd) {
  if (node.type === 'text') {
    const chars = [...node.value];
    return (fromEnd ? chars.at(-1) : chars[0]) ?? '';
  }
  if (node.type !== 'element' || !IN_SENTENCE.has(node.tagName)) return '';
  const kids = fromEnd ? [...node.children].reverse() : node.children;
  for (const kid of kids) {
    const c = edgeChar(kid, fromEnd);
    if (c) return c;
  }
  return '';
}

// A break can sit at the edge of a text node next to a link or inline code
// (「作っている。\n<a>…」), so the neighbours' characters are joined in before
// matching and cut off again afterwards.
export const joinCjkLinesPlugin = {
  name: 'join-cjk-lines',
  text(node, ctx) {
    if (!node.value.includes('\n')) return;
    for (let p = ctx.parent(node); p; p = ctx.parent(p)) {
      if (p.type === 'element' && KEEP_AS_IS.has(p.tagName)) return;
    }
    const siblings = ctx.parent(node).children;
    const i = ctx.indexOf(node);
    const before = i > 0 ? edgeChar(siblings[i - 1], true) : '';
    const after = i + 1 < siblings.length ? edgeChar(siblings[i + 1], false) : '';
    // A blank neighbour is left out: the regexes would otherwise remove it as
    // part of the break, and the slice below would cut a real character.
    const pre = /\S/u.test(before) ? before : '';
    const post = /\S/u.test(after) ? after : '';
    const joined = joinCjkLines(pre + node.value + post);
    const value = joined.slice(pre.length, joined.length - post.length);
    if (value !== node.value) return { type: 'text', value };
  },
};
