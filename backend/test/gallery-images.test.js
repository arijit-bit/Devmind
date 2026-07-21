const test = require('node:test');
const assert = require('node:assert/strict');
const {
  extractGeneratedImages,
  extractStoragePath,
  getCaption,
  getCreatedAt,
} = require('../utils/gallery-images');

test('extractStoragePath accepts generated images only from the matching chat folder', () => {
  const url = 'https://project.supabase.co/storage/v1/object/public/projects/images/chat-123/1750000000000.png';
  assert.equal(extractStoragePath(url, 'chat-123'), 'images/chat-123/1750000000000.png');
  assert.equal(extractStoragePath(url, 'another-chat'), null);
});

test('extractGeneratedImages returns Supabase image markdown and ignores unrelated images', () => {
  const content = [
    '![Generated image](https://project.supabase.co/storage/v1/object/public/projects/images/chat-123/1750000000000.png)',
    'A finished image.',
    '![External](https://example.com/image.png)',
  ].join('\n\n');

  assert.deepEqual(extractGeneratedImages(content, 'chat-123'), [{
    url: 'https://project.supabase.co/storage/v1/object/public/projects/images/chat-123/1750000000000.png',
    storagePath: 'images/chat-123/1750000000000.png',
  }]);
  assert.equal(getCaption(content), 'A finished image.');
});

test('getCreatedAt uses the timestamp encoded in generated image filenames', () => {
  assert.equal(
    getCreatedAt('images/chat-123/1750000000000.png', new Date(0)).getTime(),
    1750000000000,
  );
});
