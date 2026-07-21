const express = require('express');
const router = express.Router();
const Chat = require('../models/Chat');
const Message = require('../models/Message');
const authMiddleware = require('../middleware/authMiddleware');
const { generateLLMResponse } = require('../utils/llm-api');
const { answerWithWebSearch } = require('../utils/web-search');
const { indexGeneratedImageMessage, indexGeneratedImagesFromMessages } = require('../utils/gallery-images');
const {
  CHAT_SYSTEM_PROMPT,
  buildDepthInstruction,
  shouldContinueWebSearch,
} = require('../utils/response-guidance');

router.use(authMiddleware);

// Helper to format documents for frontend (converting _id to id)
const formatDoc = (doc) => {
  const obj = doc.toObject();
  obj.id = obj._id;
  delete obj._id;
  delete obj.__v;
  return obj;
};

const parseChatType = (value) => {
  return value === 'agent' ? 'agent' : 'chatbot';
};

const buildChatFilter = (userId, chatType) => {
  if (chatType === 'agent') {
    return {
      user_id: userId,
      $or: [
        { chat_type: 'agent' },
        { is_project: true },
      ],
    };
  }

  return {
    user_id: userId,
    is_project: { $ne: true },
    $or: [
      { chat_type: 'chatbot' },
      { chat_type: { $exists: false } },
    ],
  };
};

// Get all chats for a user
router.get('/', async (req, res) => {
  try {
    const chatType = parseChatType(req.query.type);
    const chats = await Chat.find(buildChatFilter(req.user.id, chatType)).sort({ created_at: -1 });
    res.json(chats.map(formatDoc));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error fetching chats' });
  }
});

// Create a new chat
router.post('/', async (req, res) => {
  try {
    const { title, is_project, chat_type } = req.body;
    const resolvedChatType = parseChatType(chat_type);
    const chat = new Chat({
      user_id: req.user.id,
      title: title || 'New Chat',
      is_project: !!is_project,
      chat_type: resolvedChatType,
    });
    await chat.save();
    res.status(201).json({ id: chat._id, title: chat.title, is_project: chat.is_project, chat_type: chat.chat_type });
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
  const { content, skipAI, aiContent, selectedModel, webSearch, timeZone } = req.body;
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
        await indexGeneratedImageMessage({
          userId: req.user.id,
          chatId: chat._id,
          message: aiMessage,
          prompt: content,
        }).catch((error) => console.error('[Gallery] Failed to index generated image:', error));
        responseMessages.push(formatDoc(aiMessage));
      }
      return res.status(201).json(responseMessages);
    }

    // ── Build Context-Aware Prompt ──
    // Fetch the last 20 messages (≈10 turns) of THIS chat only.
    // The chat_id filter is the sole isolation boundary — never leaks context from other chats.
    const historyMessages = (await Message
      .find({ chat_id: req.params.id })
      .sort({ timestamp: -1 })
      .limit(20))
      .reverse();

    // Exclude the message we just saved (it's appended as "current request" below)
    const previousTurns = historyMessages
      .filter(m => m._id.toString() !== userMessage._id.toString());

    let historyText = '';
    let finalPrompt = content;
    if (previousTurns.length > 0) {
      historyText = previousTurns
        .map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
        .join('\n');

      finalPrompt = `Previous conversation history (this chat only — use as context if relevant, ignore if not):\n${historyText}\n\nCurrent user request: ${content}`;
    }

    // ── AI Integration via Unified Service ──
    let aiResponse = "";
    let usedModel = "";
    const effectiveWebSearch = webSearch === true
      || shouldContinueWebSearch(content, previousTurns);

    try {
        const result = effectiveWebSearch
          ? await answerWithWebSearch({
              question: content,
              conversationHistory: historyText,
              selectedModel,
              timeZone,
            })
          : await generateLLMResponse(finalPrompt, selectedModel, {
              systemPrompt: `${CHAT_SYSTEM_PROMPT}\n\n${buildDepthInstruction(content)}`,
              reasoningEffort: 'low',
            });
        aiResponse = result.text;
        usedModel = result.usedModel;
    } catch (e) {
        console.error(effectiveWebSearch ? '[Web Search Error]:' : '[LLM Error]:', e.message);
        aiResponse = effectiveWebSearch
          ? "I couldn't complete the web search right now. Please try again shortly."
          : e.message; // Contains the failure log from the utility
        usedModel = "none";
    }
    
    const aiMessage = new Message({ chat_id: req.params.id, role: 'ai', content: aiResponse, usedModel: usedModel });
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
    res.json({ id: chat._id, title: chat.title, chat_type: chat.chat_type, is_project: chat.is_project });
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
    
    const messages = await Message.find({ chat_id: req.params.id }).sort({ timestamp: 1 });
    await indexGeneratedImagesFromMessages({
      userId: req.user.id,
      messages,
    }).catch((error) => console.error('[Gallery] Failed to preserve chat images:', error));

    await Message.deleteMany({ chat_id: req.params.id });
    await Chat.deleteOne({ _id: req.params.id });
    res.status(200).json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error deleting chat' });
  }
});

module.exports = router;


//test
