const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  chat_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Chat', required: true },
  role: { type: String, required: true, enum: ['user', 'ai'] },
  content: { type: String, required: true },
  usedModel: { type: String },
  attachments: [{
    name: String,
    url: String,
    fileType: String,
    size: Number
  }],
  timestamp: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Message', messageSchema);
