const mongoose = require('mongoose');
const { normalizeEmail, isValidEmail } = require('../utils/email');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true,
    set: normalizeEmail,
    validate: {
      validator: isValidEmail,
      message: 'Invalid email address'
    }
  },
  password_hash: { type: String, required: true }
});

module.exports = mongoose.model('User', userSchema);
