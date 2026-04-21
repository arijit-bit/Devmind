const express = require('express');
const router = express.Router();
const Chat = require('../models/Chat');
const Message = require('../models/Message');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

// Helper to format documents for frontend (converting _id to id)
const formatDoc = (doc) => {
  const obj = doc.toObject();
  obj.id = obj._id;
  delete obj._id;
  delete obj.__v;
  return obj;
};

// Get all chats for a user
router.get('/', async (req, res) => {
  try {
    const chats = await Chat.find({ user_id: req.user.id }).sort({ created_at: -1 });
    res.json(chats.map(formatDoc));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error fetching chats' });
  }
});

// Create a new chat
router.post('/', async (req, res) => {
  try {
    const { title } = req.body;
    const chat = new Chat({
      user_id: req.user.id,
      title: title || 'New Chat'
    });
    await chat.save();
    res.status(201).json({ id: chat._id, title: chat.title });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error creating chat' });
  }
});

// Get messages for a specific chat
router.get('/:id/messages', async (req, res) => {
  try {
    // verify chat belongs to user
    const chat = await Chat.findOne({ _id: req.params.id, user_id: req.user.id });
    
    if (!chat) {
        return res.status(404).json({ error: 'Chat not found' });
    }

    const messages = await Message.find({ chat_id: req.params.id }).sort({ timestamp: 1 });
    res.json(messages.map(formatDoc));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error fetching messages' });
  }
});

// Post a new message and get an AI response
router.post('/:id/messages', async (req, res) => {
  const { content, skipAI, aiContent } = req.body;
  if (!content) return res.status(400).json({ error: 'Content is required' });

  try {
    // Verify chat ownership
    const chat = await Chat.findOne({ _id: req.params.id, user_id: req.user.id });
    
    if (!chat) {
        return res.status(404).json({ error: 'Chat not found' });
    }

    // Insert User Message
    const userMessage = new Message({ chat_id: req.params.id, role: 'user', content });
    await userMessage.save();

    // If skipAI is true (agent page sends its own AI response), just persist
    if (skipAI) {
      const responseMessages = [formatDoc(userMessage)];
      if (aiContent) {
        const aiMessage = new Message({ chat_id: req.params.id, role: 'ai', content: aiContent });
        await aiMessage.save();
        responseMessages.push(formatDoc(aiMessage));
      }
      return res.status(201).json(responseMessages);
    }

    // ── Gemini AI integration (for regular chat, not agent) ──
    let aiResponse = "Error communicating with AI.";
    try {
      const { GoogleGenAI } = require("@google/genai");
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const geminiResult = await ai.models.generateContent({
        model: "gemini-2.5-flash-lite",
        contents: content,
      });
      if (geminiResult.text) {
        aiResponse = geminiResult.text;
      }
    } catch (apiError) {
      console.error('Gemini API Error:', apiError);
    }
    
    const aiMessage = new Message({ chat_id: req.params.id, role: 'ai', content: aiResponse });
    await aiMessage.save();

    res.status(201).json([
        formatDoc(userMessage),
        formatDoc(aiMessage)
    ]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error sending message' });
  }
});

// Rename a chat
router.patch('/:id', async (req, res) => {
  try {
    const { title } = req.body;
    if (!title || !title.trim()) return res.status(400).json({ error: 'Title is required' });
    
    const chat = await Chat.findOneAndUpdate(
      { _id: req.params.id, user_id: req.user.id },
      { title: title.trim() },
      { new: true }
    );
    
    if (!chat) return res.status(404).json({ error: 'Chat not found' });
    res.json({ id: chat._id, title: chat.title });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error updating chat' });
  }
});

// Delete a chat and all its messages
router.delete('/:id', async (req, res) => {
  try {
    const chat = await Chat.findOne({ _id: req.params.id, user_id: req.user.id });
    if (!chat) {
      return res.status(404).json({ error: 'Chat not found' });
    }
    
    await Message.deleteMany({ chat_id: req.params.id });
    await Chat.deleteOne({ _id: req.params.id });
    res.status(200).json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error deleting chat' });
  }
});

module.exports = router;
