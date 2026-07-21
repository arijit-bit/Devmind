const mongoose = require('mongoose');

const galleryImageSchema = new mongoose.Schema({
  user_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  chat_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Chat',
    required: true,
    index: true,
  },
  message_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Message',
  },
  storage_path: { type: String, required: true },
  url: { type: String, required: true },
  prompt: { type: String, default: '' },
  caption: { type: String, default: '' },
  is_starred: { type: Boolean, default: false, index: true },
  created_at: { type: Date, default: Date.now, index: true },
  updated_at: { type: Date, default: Date.now },
});

galleryImageSchema.index({ user_id: 1, storage_path: 1 }, { unique: true });

module.exports = mongoose.model('GalleryImage', galleryImageSchema);
