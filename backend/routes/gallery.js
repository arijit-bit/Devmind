const express = require('express');
const router = express.Router();
const Chat = require('../models/Chat');
const Message = require('../models/Message');
const GalleryImage = require('../models/GalleryImage');
const authMiddleware = require('../middleware/authMiddleware');
const { indexGeneratedImagesFromMessages } = require('../utils/gallery-images');

router.use(authMiddleware);

const formatGalleryImage = (image) => ({
  id: String(image._id),
  chatId: String(image.chat_id),
  storagePath: image.storage_path,
  url: image.url,
  prompt: image.prompt || '',
  caption: image.caption || '',
  isStarred: Boolean(image.is_starred),
  createdAt: image.created_at,
});

const backfillUserGallery = async (userId) => {
  const chats = await Chat.find({ user_id: userId }).select('_id').lean();
  if (chats.length === 0) return;

  const messages = await Message.find({
    chat_id: { $in: chats.map((chat) => chat._id) },
  }).sort({ timestamp: 1 }).lean();

  await indexGeneratedImagesFromMessages({ userId, messages });
};

router.get('/', async (req, res) => {
  try {
    await backfillUserGallery(req.user.id);
    const images = await GalleryImage.find({ user_id: req.user.id })
      .sort({ created_at: -1 })
      .lean();
    res.json(images.map(formatGalleryImage));
  } catch (error) {
    console.error('[Gallery] Failed to load images:', error);
    res.status(500).json({ error: 'Server error fetching gallery images' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const image = await GalleryImage.findOne({
      _id: req.params.id,
      user_id: req.user.id,
    }).lean();

    if (!image) return res.status(404).json({ error: 'Gallery image not found' });
    res.json(formatGalleryImage(image));
  } catch (error) {
    console.error('[Gallery] Failed to load image:', error);
    res.status(500).json({ error: 'Server error fetching gallery image' });
  }
});

router.patch('/:id/star', async (req, res) => {
  try {
    if (typeof req.body.starred !== 'boolean') {
      return res.status(400).json({ error: 'starred must be a boolean' });
    }

    const image = await GalleryImage.findOneAndUpdate(
      { _id: req.params.id, user_id: req.user.id },
      { is_starred: req.body.starred, updated_at: new Date() },
      { new: true },
    ).lean();

    if (!image) return res.status(404).json({ error: 'Gallery image not found' });
    res.json(formatGalleryImage(image));
  } catch (error) {
    console.error('[Gallery] Failed to update star:', error);
    res.status(500).json({ error: 'Server error updating gallery image' });
  }
});

// The client removes the object through Supabase Storage first. This endpoint
// then removes the authenticated user's metadata and cleans the chat message.
router.delete('/:id', async (req, res) => {
  try {
    const image = await GalleryImage.findOne({
      _id: req.params.id,
      user_id: req.user.id,
    });

    if (!image) return res.status(404).json({ error: 'Gallery image not found' });

    if (image.message_id) {
      const message = await Message.findOne({
        _id: image.message_id,
        chat_id: image.chat_id,
      });

      if (message) {
        const escapedUrl = image.url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const imageMarkdown = new RegExp(`!\\[[^\\]]*\\]\\(${escapedUrl}\\)`, 'g');
        const remaining = message.content.replace(imageMarkdown, '').trim();
        message.content = remaining || 'This generated image was deleted from Gallery.';
        await message.save();
      }
    }

    await image.deleteOne();
    res.json({ success: true });
  } catch (error) {
    console.error('[Gallery] Failed to delete image:', error);
    res.status(500).json({ error: 'Server error deleting gallery image' });
  }
});

module.exports = router;
