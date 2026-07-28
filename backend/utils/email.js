const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const normalizeEmail = (value) => (
  typeof value === 'string' ? value.trim().toLowerCase() : ''
);

const isValidEmail = (value) => {
  const email = normalizeEmail(value);
  return email.length <= 320 && EMAIL_PATTERN.test(email);
};

module.exports = {
  normalizeEmail,
  isValidEmail
};
