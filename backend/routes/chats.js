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
    const { title, is_project } = req.body;
    const chat = new Chat({
      user_id: req.user.id,
      title: title || 'New Chat',
      is_project: !!is_project
    });
    await chat.save();
    res.status(201).json({ id: chat._id, title: chat.title, is_project: chat.is_project });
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
  const { content, skipAI, aiContent, selectedModel } = req.body;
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

    // ── Build Context-Aware Prompt ──
    const previousMessages = await Message.find({ chat_id: req.params.id, role: 'user' }).sort({ timestamp: 1 });
    
    // Filter out the newly saved userMessage just to be safe
    const previousUserRequests = previousMessages
      .filter(m => m._id.toString() !== userMessage._id.toString())
      .map(m => m.content);

    let finalPrompt = content;
    if (previousUserRequests.length > 0) {
      finalPrompt = `${previousUserRequests.join('\n')}\nthese were previous user request, if current user request is relevent from it use this as context,\ncurrent user request : ${content}`;
    }

    // ── Isolated API Calling Functions ──
    const callRaiden = async (prompt) => {
      const url = new URL("https://api.raiden.ovh/ai/generate");
      url.searchParams.set("model", "claude-sonnet-4");
      url.searchParams.set("text", prompt);
      const response = await fetch(url.toString(), {
          method: "GET",
          headers: { Accept: "application/json" }
      });
      if (!response.ok) throw new Error("Raiden API returned " + response.status);
      const data = await response.json();
      if (!data.success) throw new Error("Raiden API success=false");
      return data.generated_text;
    };

    const callGemini = async (prompt) => {
      const { GoogleGenAI } = require("@google/genai");
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const geminiResult = await ai.models.generateContent({
        model: "gemini-2.5-flash-lite",
        contents: prompt,
      });
      if (!geminiResult.text) throw new Error("Empty Gemini response");
      return geminiResult.text;
    };

    const callGroq = async (prompt) => {
      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${process.env.GROQ_API_KEY}`
        },
        body: JSON.stringify({
          model: "llama-3.1-8b-instant",
          messages: [{ role: "user", content: prompt }]
        })
      });
      if (!response.ok) throw new Error("Groq API returned " + response.status);
      const data = await response.json();
      return data.choices[0].message.content;
    };

    const callOpenRouter = async (prompt) => {
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`
        },
        body: JSON.stringify({
          model: "openai/gpt-3.5-turbo",
          messages: [{ role: "user", content: prompt }]
        })
      });
      if (!response.ok) throw new Error("OpenRouter API returned " + response.status);
      const data = await response.json();
      return data.choices[0].message.content;
    };

    const callHuggingFace = async (prompt) => {
      const response = await fetch("https://api-inference.huggingface.co/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${process.env.HUGGINGFACE_API_KEY}`
        },
        body: JSON.stringify({
          model: "meta-llama/Meta-Llama-3-8B-Instruct",
          messages: [{ role: "user", content: prompt }],
          max_tokens: 2048
        })
      });
      if (!response.ok) throw new Error("HuggingFace API returned " + response.status);
      const data = await response.json();
      return data.choices[0].message.content;
    };

    // ── AI Fallback Integration ──
    let aiResponse = "";
    let usedModel = "";
    let failureLog = [];
    
    const tryModel = async (name, fn) => {
        try {
            aiResponse = await fn(finalPrompt);
            usedModel = name;
            return true;
        } catch (e) {
            console.error(`${name} failed:`, e.message);
            failureLog.push(`${name} fails`);
            return false;
        }
    };

    const targetModel = selectedModel || 'auto';

    if (targetModel === 'auto') {
        // Fallback chain
        let success = await tryModel('raiden', callRaiden);
        if (!success) success = await tryModel('gemini', callGemini);
        if (!success) success = await tryModel('groq', callGroq);
        if (!success) success = await tryModel('openrouter', callOpenRouter);
        if (!success) success = await tryModel('huggingface', callHuggingFace);

        if (!success) {
            aiResponse = "Unable to process request \npls try after some times\n\nList of failures:\n" + failureLog.join("\n");
            usedModel = "none";
        }
    } else {
        // Explicit model
        let success = false;
        if (targetModel === 'raiden') success = await tryModel('raiden', callRaiden);
        else if (targetModel === 'gemini') success = await tryModel('gemini', callGemini);
        else if (targetModel === 'groq') success = await tryModel('groq', callGroq);
        else if (targetModel === 'openrouter') success = await tryModel('openrouter', callOpenRouter);
        else if (targetModel === 'huggingface') success = await tryModel('huggingface', callHuggingFace);

        if (!success) {
            aiResponse = "Unable to process request \npls try after some times\n\nList of failures:\n" + failureLog.join("\n");
            usedModel = "none";
        }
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


//test
