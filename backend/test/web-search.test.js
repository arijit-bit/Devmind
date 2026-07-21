const test = require('node:test');
const assert = require('node:assert/strict');
const {
  buildWebContext,
  cleanSearchQuery,
  getCurrentDate,
  isNewsQuery,
  isTavilyLimitError,
  normalizeTavilyResults,
  searchWithTavily,
  searchWithTavilyClients,
} = require('../utils/web-search');

test('getCurrentDate resolves today in the browser timezone instead of UTC', () => {
  const nearMidnightInIndia = new Date('2026-07-20T19:08:00.000Z');
  assert.equal(getCurrentDate('Asia/Kolkata', nearMidnightInIndia), '2026-07-21');
  assert.equal(getCurrentDate('UTC', nearMidnightInIndia), '2026-07-20');
});

test('cleanSearchQuery removes model formatting and limits the query length', () => {
  assert.equal(cleanSearchQuery('Query: "NBA finals score June 2026"', 'fallback'), 'NBA finals score June 2026');
  assert.equal(cleanSearchQuery('', 'original question'), 'original question');
  assert.equal(cleanSearchQuery('x'.repeat(500), 'fallback').length, 300);
});

test('isNewsQuery detects time-sensitive searches without classifying stable questions as news', () => {
  assert.equal(isNewsQuery('current updates CJP protest Sansad Bhawan'), true);
  assert.equal(isNewsQuery('latest React releases'), true);
  assert.equal(isNewsQuery('explain how binary search works'), false);
});

test('normalizeTavilyResults prefers relevant excerpts and filters unsafe or duplicate URLs', () => {
  const sources = normalizeTavilyResults({
    results: [
      {
        title: 'Current report',
        url: 'https://example.com/report',
        content: 'Short result content',
        rawContent: '# Full report\n\nCleaned Markdown content.',
        score: 0.98,
        publishedDate: '2026-07-20',
      },
      {
        title: 'Duplicate report',
        url: 'https://example.com/report',
        content: 'Duplicate',
      },
      {
        title: 'Unsafe result',
        url: 'javascript:alert(1)',
        content: 'Unsafe',
      },
    ],
  });

  assert.equal(sources.length, 1);
  assert.equal(sources[0].content, 'Short result content');
  assert.equal(sources[0].publishedDate, '2026-07-20');
});

test('normalizeTavilyResults limits repeated domains to keep discovery results diverse', () => {
  const results = [1, 2, 3].map((index) => ({
    title: `Same publisher ${index}`,
    url: `https://news.example.com/report-${index}`,
    content: `Report ${index}`,
    score: 1 - index / 10,
  }));
  results.push({
    title: 'Different publisher',
    url: 'https://different.example.org/report',
    content: 'Different report',
    score: 0.5,
  });

  const sources = normalizeTavilyResults({ results });
  assert.equal(sources.length, 3);
  assert.equal(sources.filter(({ url }) => url.includes('news.example.com')).length, 2);
  assert.ok(sources.some(({ url }) => url.includes('different.example.org')));
});

test('searchWithTavily requests compact relevance chunks for current news queries', async () => {
  let captured;
  const fakeClient = {
    search: async (query, options) => {
      captured = { query, options };
      return {
        results: [{
          title: 'Live report',
          url: 'https://example.com/live',
          content: 'Live report content',
          score: 0.9,
        }],
      };
    },
  };

  const { sources } = await searchWithTavily('current protest updates', fakeClient);
  assert.equal(sources.length, 1);
  assert.equal(captured.options.topic, 'news');
  assert.equal(captured.options.searchDepth, 'advanced');
  assert.equal(captured.options.days, 7);
  assert.equal(captured.options.chunksPerSource, 2);
  assert.equal(captured.options.includeRawContent, false);
  assert.equal(captured.options.includeAnswer, 'basic');
});

test('Tavily fallback is used only when the primary key reaches a limit', async () => {
  let fallbackCalls = 0;
  const limitError = new Error('This request exceeds your plan usage limit');
  limitError.response = { status: 432, data: { detail: { error: limitError.message } } };

  const { sources } = await searchWithTavilyClients('stable technical question', {
    primary: { search: async () => { throw limitError; } },
    fallback: {
      search: async () => {
        fallbackCalls += 1;
        return {
          results: [{
            title: 'Fallback result',
            url: 'https://example.com/fallback',
            content: 'Fallback result content',
            score: 0.8,
          }],
        };
      },
    },
  });

  assert.equal(isTavilyLimitError(limitError), true);
  assert.equal(fallbackCalls, 1);
  assert.equal(sources[0].title, 'Fallback result');
});

test('Tavily fallback is not used for unrelated provider errors', async () => {
  let fallbackCalls = 0;
  await assert.rejects(
    searchWithTavilyClients('stable technical question', {
      primary: { search: async () => { throw new Error('Internal Server Error'); } },
      fallback: { search: async () => { fallbackCalls += 1; } },
    }),
    /Internal Server Error/,
  );
  assert.equal(fallbackCalls, 0);
});

test('buildWebContext numbers sources and enforces the total context budget', () => {
  const context = buildWebContext([
    { title: 'First result', url: 'https://example.com/one', content: 'First source text' },
    { title: 'Second result', url: 'https://example.com/two', content: 'Second source text' },
    { title: 'Large result', url: 'https://example.com/large', content: 'x'.repeat(30_000) },
  ], 'Concise provider summary');

  assert.match(context, /SEARCH PROVIDER SUMMARY/);
  assert.match(context, /SOURCE \[1\]/);
  assert.match(context, /SOURCE \[2\]/);
  assert.ok(context.length <= 24_000);
});
