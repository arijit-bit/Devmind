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
const { prepareAttachmentForLLM } = require('../utils/file-helpers');

router.use(authMiddleware);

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

router.get('/:id/messages', async (req, res) => {
  try {
    if (req.params.id.startsWith('temp-')) {
      return res.json([]);
    }
    const chat = await Chat.findOne({ _id: req.params.id, user_id: req.user.id });
    if (!chat) return res.status(404).json({ error: 'Chat not found' });
    const messages = await Message.find({ chat_id: req.params.id }).sort({ timestamp: 1 });
    res.json(messages.map(formatDoc));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error fetching messages' });
  }
});

router.post('/:id/messages', async (req, res) => {
  const { content, skipAI, aiContent, selectedModel, webSearch, timeZone, attachments } = req.body;
  if (!content) return res.status(400).json({ error: 'Content is required' });

  const isTemp = req.params.id.startsWith('temp-');

  try {
    let chat = null;
    if (!isTemp) {
      chat = await Chat.findOne({ _id: req.params.id, user_id: req.user.id });
      if (!chat) return res.status(404).json({ error: 'Chat not found' });
      // Debug logging for context as requested
      console.log(`[DEBUG] Chat Context for ${req.params.id}:`, chat.context);
    }

    const userMessage = new Message({ chat_id: isTemp ? null : req.params.id, role: 'user', content, attachments: attachments || [] });
    if (!isTemp) {
      await userMessage.save();
    } else {
      userMessage._id = require('mongoose').Types.ObjectId();
    }

    if (skipAI) {
      const responseMessages = [formatDoc(userMessage)];
      if (aiContent) {
        const aiMessage = new Message({ chat_id: isTemp ? null : req.params.id, role: 'ai', content: aiContent });
        if (!isTemp) {
          await aiMessage.save();
          await indexGeneratedImageMessage({
            userId: req.user.id,
            chatId: chat._id,
            message: aiMessage,
            prompt: content,
          }).catch((error) => console.error('[Gallery] Failed to index generated image:', error));
          // Update context
          chat.context += `\nUser: ${content}\nAssistant: ${aiContent}`;
          await chat.save();
        } else {
          aiMessage._id = require('mongoose').Types.ObjectId();
        }
        responseMessages.push(formatDoc(aiMessage));
      }
      return res.status(201).json(responseMessages);
    }

    let historyText = '';
    let finalPrompt = content;
    let previousTurns = [];
    
    if (isTemp) {
      // Temp chats don't have DB context. If frontend passes historyMessages, we could use it.
      // But for now, we'll just use the content directly.
      if (req.body.historyText) {
        historyText = req.body.historyText;
        finalPrompt = `Previous conversation history (this chat only):\n${historyText}\n\nCurrent user request: ${content}`;
      }
    } else {
      historyText = chat.context || '';
      if (historyText.length > 0) {
        finalPrompt = `Previous conversation history (this chat only):\n${historyText}\n\nCurrent user request: ${content}`;
      }
      // Load last few messages to see if web search should continue (hack for shouldContinueWebSearch)
      previousTurns = await Message.find({ chat_id: req.params.id }).sort({ timestamp: -1 }).limit(10).then(msgs => msgs.reverse());
    }

    if (req.body.visionAnalysis) {
      finalPrompt = `[System Note: The user uploaded an image. Vision Analysis: ${req.body.visionAnalysis}]\n\n` + finalPrompt;
    }

    let parsedAttachments = [];
    if (attachments && attachments.length > 0) {
      try {
        parsedAttachments = await Promise.all(
          attachments.map(att => prepareAttachmentForLLM(att))
        );
      } catch (err) {
        console.error('[Attachment Error]:', err.message);
      }
    }

    let aiResponse = "";
    let usedModel = "";
    const effectiveWebSearch = webSearch === true || shouldContinueWebSearch(content, previousTurns);

    try {
      const result = effectiveWebSearch
        ? await answerWithWebSearch({ question: content, conversationHistory: historyText, selectedModel, timeZone })
        : await generateLLMResponse(finalPrompt, selectedModel, {
            systemPrompt: `${CHAT_SYSTEM_PROMPT}\n\n${buildDepthInstruction(content)}`,
            reasoningEffort: 'low',
            parsedAttachments,
          });
      aiResponse = result.text;
      usedModel = result.usedModel;
    } catch (e) {
      console.error(effectiveWebSearch ? '[Web Search Error]:' : '[LLM Error]:', e.message);
      aiResponse = effectiveWebSearch
        ? "I couldn't complete the web search right now. Please try again shortly."
        : e.message;
      usedModel = "none";
    }

    const aiMessage = new Message({ chat_id: isTemp ? null : req.params.id, role: 'ai', content: aiResponse, usedModel });
    if (!isTemp) {
      await aiMessage.save();
      // Update context in DB
      chat.context += `\nUser: ${content}\nAssistant: ${aiResponse}`;
      await chat.save();
    } else {
      aiMessage._id = require('mongoose').Types.ObjectId();
    }

    res.status(201).json([formatDoc(userMessage), formatDoc(aiMessage)]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error sending message' });
  }
});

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

router.delete('/:id', async (req, res) => {
  try {
    const chat = await Chat.findOne({ _id: req.params.id, user_id: req.user.id });
    if (!chat) return res.status(404).json({ error: 'Chat not found' });
    const messages = await Message.find({ chat_id: req.params.id }).sort({ timestamp: 1 });
    
    // Cleanup gallery images associated with this chat from the database
    const GalleryImage = require('../models/GalleryImage');
    await GalleryImage.deleteMany({ chat_id: req.params.id });
    
    await Message.deleteMany({ chat_id: req.params.id });
    await Chat.deleteOne({ _id: req.params.id });
    res.status(200).json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error deleting chat' });
  }
});

module.exports = router;
