const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeEmail, isValidEmail } = require('../utils/email');

test('normalizeEmail trims whitespace and lowercases the address', () => {
  assert.equal(
    normalizeEmail('  Example@Gmail.COM  '),
    'example@gmail.com'
  );
});

test('normalizeEmail rejects non-string values', () => {
  assert.equal(normalizeEmail(null), '');
  assert.equal(normalizeEmail({}), '');
});

test('isValidEmail accepts a normal email address', () => {
  assert.equal(isValidEmail('example@gmail.com'), true);
});

test('isValidEmail rejects an address without a dotted domain', () => {
  assert.equal(isValidEmail('example@abc'), false);
});

test('email casing normalizes to one account identifier', () => {
  assert.equal(
    normalizeEmail('Example@gmail.com'),
    normalizeEmail('example@gmail.com')
  );
});
