require('dotenv').config();
const mongoose = require('mongoose');
const Database = require('better-sqlite3');
const path = require('path');
const User = require('./models/User');
const Chat = require('./models/Chat');
const Message = require('./models/Message');

const migrate = async () => {
  try {
    // Connect to MongoDB
    console.log('Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB.');

    // Connect to SQLite
    console.log('Connecting to SQLite...');
    const sqliteDb = new Database(path.join(__dirname, 'devminds.db'));
    console.log('Connected to SQLite.');

    // Clear existing MongoDB data to prevent duplicates if script is run multiple times
    console.log('Clearing existing MongoDB data...');
    await User.deleteMany({});
    await Chat.deleteMany({});
    await Message.deleteMany({});

    // Mappings from SQLite ID to MongoDB ObjectId
    const userMap = {};
    const chatMap = {};

    // 1. Migrate Users
    console.log('Migrating users...');
    const users = sqliteDb.prepare('SELECT * FROM users').all();
    for (const u of users) {
      const user = new User({
        name: u.name,
        email: u.email,
        password_hash: u.password_hash
      });
      await user.save();
      userMap[u.id] = user._id;
    }
    console.log(`Migrated ${users.length} users.`);

    // 2. Migrate Chats
    console.log('Migrating chats...');
    const chats = sqliteDb.prepare('SELECT * FROM chats').all();
    for (const c of chats) {
      // If user was deleted but chat remained in sqlite, skip it
      if (!userMap[c.user_id]) continue;
      
      const chat = new Chat({
        user_id: userMap[c.user_id],
        title: c.title,
        chat_type: 'chatbot',
        created_at: new Date(c.created_at) // SQLite stores as string usually (CURRENT_TIMESTAMP)
      });
      await chat.save();
      chatMap[c.id] = chat._id;
    }
    console.log(`Migrated ${chats.length} chats.`);

    // 3. Migrate Messages
    console.log('Migrating messages...');
    const messages = sqliteDb.prepare('SELECT * FROM messages').all();
    let migratedMessages = 0;
    for (const m of messages) {
      // If chat was deleted but msg remained, skip it
      if (!chatMap[m.chat_id]) continue;

      const message = new Message({
        chat_id: chatMap[m.chat_id],
        role: m.role,
        content: m.content,
        timestamp: new Date(m.timestamp)
      });
      await message.save();
      migratedMessages++;
    }
    console.log(`Migrated ${migratedMessages} messages.`);

    console.log('Migration completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
};

migrate();
