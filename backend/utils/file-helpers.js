const https = require('https');

// Helper to fetch a file from a URL and return a Buffer
const fetchFileBuffer = (url) => {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      if (res.statusCode < 200 || res.statusCode >= 300) {
        return reject(new Error(`Failed to fetch file: ${res.statusCode}`));
      }
      const data = [];
      res.on('data', (chunk) => data.push(chunk));
      res.on('end', () => resolve(Buffer.concat(data)));
    }).on('error', reject);
  });
};

const isTextFile = (mimeType, filename) => {
  if (!mimeType && !filename) return false;
  
  const textMimes = [
    'text/plain', 'text/csv', 'text/markdown', 'text/html', 'text/css', 'text/javascript',
    'application/json', 'application/xml', 'application/javascript'
  ];
  if (mimeType && textMimes.some(t => mimeType.includes(t))) return true;

  const textExtensions = ['.txt', '.csv', '.md', '.json', '.js', '.ts', '.jsx', '.tsx', '.py', '.html', '.css', '.xml', '.yml', '.yaml', '.sh', '.env'];
  if (filename && textExtensions.some(ext => filename.toLowerCase().endsWith(ext))) return true;

  return false;
};

/**
 * Downloads and prepares a file for the LLM.
 * @param {Object} attachment - { name, url, fileType, size }
 * @returns {Promise<Object>} - { text, originalAttachment } for text files, { inlineData: { data, mimeType }, originalAttachment } for binary files
 */
const prepareAttachmentForLLM = async (attachment) => {
  const { url, fileType, name, data } = attachment;
  if (!url && !data) throw new Error('Attachment missing URL and data');

  let buffer;
  if (data) {
    buffer = Buffer.from(data.split(',').pop(), 'base64');
  } else {
    buffer = await fetchFileBuffer(url);
  }

  if (isTextFile(fileType, name)) {
    return { text: buffer.toString('utf-8'), originalAttachment: attachment };
  }

  // Treat as binary (image, pdf, etc.) for Gemini inlineData
  return {
    inlineData: {
      data: buffer.toString('base64'),
      mimeType: fileType || 'application/octet-stream'
    },
    originalAttachment: attachment
  };
};

module.exports = {
  prepareAttachmentForLLM,
  isTextFile
};

