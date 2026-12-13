import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { joinCjkLinesPlugin } from '../src/utils/join-cjk-lines.mjs';
import { excerpt } from '../src/utils/excerpt.ts';

// Load satteri as the site build sees it (through @astrojs/markdown-satteri), so
// the tests and the build cannot end up on different versions.
const fromMarkdown = createRequire(createRequire(import.meta.url).resolve('@astrojs/markdown-satteri'));
const { markdownToHtml } = await import(pathToFileURL(fromMarkdown.resolve('satteri')).href);

const render = (md) => markdownToHtml(md, { hastPlugins: [joinCjkLinesPlugin] }).html.trim();

test('joins sentences written one per line', () => {
  assert.equal(render('一文目です。\n二文目です。'), '<p>一文目です。二文目です。</p>');
});

test('joins after Japanese punctuation even before Latin text', () => {
  assert.equal(render('聞き直した。\nVoiceOver は'), '<p>聞き直した。VoiceOver は</p>');
});

test('keeps the space between Japanese and Latin text', () => {
  assert.equal(render('使う\niPhone\nアプリ'), '<p>使う\niPhone\nアプリ</p>');
});

test('joins across a link at the edge of a line', () => {
  assert.equal(
    render('リンク前の文。\n[リンク](https://e.com)\nリンク後の文。'),
    '<p>リンク前の文。<a href="https://e.com">リンク</a>リンク後の文。</p>'
  );
});

test('reads the character inside inline code next to a break', () => {
  assert.equal(render('`コード`\nを使う。'), '<p><code>コード</code>を使う。</p>');
});

test('keeps the full stop when the next link starts with a space', () => {
  assert.equal(render('前の文。\n[ 空白](u)'), '<p>前の文。<a href="u"> 空白</a></p>');
});

test('handles kanji outside the basic plane and CRLF line endings', () => {
  assert.equal(render('𠮷\n野家です。'), '<p>𠮷野家です。</p>');
  assert.equal(render('一文目。\r\n二文目。'), '<p>一文目。二文目。</p>');
});

test('leaves breaks between blocks alone', () => {
  assert.equal(render('- 一。\n- 二'), '<ul>\n<li>一。</li>\n<li>二</li>\n</ul>');
});

test('leaves code blocks and inline code as written', () => {
  assert.equal(render('```\n一行目。\n二行目。\n```'), '<pre><code>一行目。\n二行目。\n</code></pre>');
  assert.equal(render('`一。\n二`'), '<p><code>一。 二</code></p>');
});

test('keeps an explicit line break', () => {
  // The break after <br> starts a new line, so it is not seen as a space.
  assert.equal(render('一行目。  \n二行目。'), '<p>一行目。<br>\n二行目。</p>');
});

test('excerpt joins lines that end in markup like the body does', () => {
  assert.equal(excerpt('リンク前の文。\n[リンク](https://e.com)\nリンク後の文。'), 'リンク前の文。リンクリンク後の文。');
  assert.equal(excerpt('**強調**\n強調の後。'), '強調強調の後。');
  assert.equal(excerpt('> 引用一行目。\n> 引用二行目。'), '引用一行目。引用二行目。');
});
