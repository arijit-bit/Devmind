const test = require('node:test');
const assert = require('node:assert/strict');
const {
  buildDepthInstruction,
  shouldContinueWebSearch,
} = require('../utils/response-guidance');

test('buildDepthInstruction asks for substantive expansion on detail follow-ups', () => {
  const instruction = buildDepthInstruction('gimme some more details');
  assert.match(instruction, /700-1,100 words/);
  assert.match(instruction, /Do not merely rephrase/);
});

test('buildDepthInstruction keeps explicit brief requests compact', () => {
  assert.match(buildDepthInstruction('give me a brief summary'), /explicitly wants brevity/);
});

test('broad discovery prompts receive multi-development guidance', () => {
  assert.match(buildDepthInstruction('recent tech finds'), /several distinct developments/);
});

test('detail follow-ups continue web search after a sourced answer', () => {
  const previousTurns = [
    { role: 'ai', content: 'Grounded answer\n\n### Sources\n\n1. [Example](https://example.com)' },
  ];

  assert.equal(shouldContinueWebSearch('gimme some more details', previousTurns), true);
  assert.equal(shouldContinueWebSearch('write a poem', previousTurns), false);
  assert.equal(shouldContinueWebSearch('gimme some more details', []), false);
});
