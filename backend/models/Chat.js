const mongoose = require('mongoose');

const chatSchema = new mongoose.Schema({
  user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true },
  is_project: { type: Boolean, default: false },
  chat_type: { type: String, enum: ['chatbot', 'agent'], default: 'chatbot', index: true },
  context: { type: String, default: '' },
  created_at: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Chat', chatSchema);
