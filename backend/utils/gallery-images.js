const GalleryImage = require('../models/GalleryImage');

const MARKDOWN_IMAGE_PATTERN = /!\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/g;
const STORAGE_PATH_MARKERS = [
  '/storage/v1/object/public/projects/',
  '/storage/v1/object/sign/projects/',
  '/storage/v1/render/image/public/projects/',
];

const getDocumentValue = (document, key) => document?.[key];

const extractStoragePath = (imageUrl, chatId) => {
  try {
    const pathname = new URL(imageUrl).pathname;
    const marker = STORAGE_PATH_MARKERS.find((candidate) => pathname.includes(candidate));
    if (!marker) return null;

    const storagePath = decodeURIComponent(pathname.split(marker)[1] || '');
    const expectedPrefix = `images/${chatId}/`;
    return storagePath.startsWith(expectedPrefix) ? storagePath : null;
  } catch {
    return null;
  }
};

const extractGeneratedImages = (content, chatId) => {
  if (typeof content !== 'string') return [];

  const images = [];
  for (const match of content.matchAll(MARKDOWN_IMAGE_PATTERN)) {
    const url = match[1];
    const storagePath = extractStoragePath(url, chatId);
    if (storagePath) images.push({ url, storagePath });
  }
  return images;
};

const getCaption = (content) => {
  if (typeof content !== 'string') return '';
  return content.replace(MARKDOWN_IMAGE_PATTERN, '').trim();
};

const getCreatedAt = (storagePath, fallback) => {
  const fileName = storagePath.split('/').pop() || '';
  const timestamp = fileName.match(/^(\d{13})(?:\D|$)/)?.[1];
  const parsed = timestamp ? new Date(Number(timestamp)) : new Date(fallback || Date.now());
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
};

const indexGeneratedImageMessage = async ({ userId, chatId, message, prompt = '' }) => {
  const resolvedChatId = String(chatId);
  const content = getDocumentValue(message, 'content');
  const images = extractGeneratedImages(content, resolvedChatId);
  const caption = getCaption(content);
  const messageId = getDocumentValue(message, '_id') || getDocumentValue(message, 'id');
  const timestamp = getDocumentValue(message, 'timestamp');

  return Promise.all(images.map(({ url, storagePath }) => GalleryImage.findOneAndUpdate(
    { user_id: userId, storage_path: storagePath },
    {
      $set: {
        chat_id: chatId,
        message_id: messageId,
        url,
        prompt,
        caption,
        created_at: getCreatedAt(storagePath, timestamp),
        updated_at: new Date(),
      },
      $setOnInsert: { user_id: userId, is_starred: false },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  )));
};

const indexGeneratedImagesFromMessages = async ({ userId, messages }) => {
  const lastPromptByChat = new Map();
  const indexed = [];

  for (const message of messages) {
    const chatId = String(getDocumentValue(message, 'chat_id'));
    if (getDocumentValue(message, 'role') === 'user') {
      lastPromptByChat.set(chatId, getDocumentValue(message, 'content') || '');
      continue;
    }

    const records = await indexGeneratedImageMessage({
      userId,
      chatId: getDocumentValue(message, 'chat_id'),
      message,
      prompt: lastPromptByChat.get(chatId) || '',
    });
    indexed.push(...records);
  }

  return indexed;
};

module.exports = {
  extractGeneratedImages,
  extractStoragePath,
  getCaption,
  getCreatedAt,
  indexGeneratedImageMessage,
  indexGeneratedImagesFromMessages,
};
