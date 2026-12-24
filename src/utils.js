/**
 * utils.js — Shared utilities (logging, file I/O, validation)
 */

const fs = require('fs');
const path = require('path');

const POSTED_FILE = path.join(__dirname, '..', 'data', 'posted.json');
const MAX_POST_LENGTH = 280;

/**
 * Log a message with timestamp.
 */
function log(message) {
  const time = new Date().toLocaleTimeString('en-US', { hour12: false });
  console.log(`[${time}] ${message}`);
}

// ─── Post Validation ─────────────────────────────────────────────────

/**
 * Validate that a post meets all requirements.
 * Returns { valid: boolean, length: number, reason?: string }
 */
function validatePost(text) {
  if (!text || typeof text !== 'string') {
    return { valid: false, length: 0, reason: 'Post text is empty or not a string.' };
  }

  const trimmed = text.trim();

  if (trimmed.length === 0) {
    return { valid: false, length: 0, reason: 'Post text is empty.' };
  }

  if (trimmed.length < 10) {
    return { valid: false, length: trimmed.length, reason: 'Post is too short to be meaningful.' };
  }

  if (trimmed.length > MAX_POST_LENGTH) {
    return { valid: false, length: trimmed.length, reason: `Post exceeds ${MAX_POST_LENGTH} characters (${trimmed.length}).` };
  }

  // Check for Gemini meta-language leaking through
  const metaPhrases = [
    'here is the post',
    'here is your post',
    'here\'s the post',
    'here\'s your post',
    'sure, here',
    'certainly, here',
    'i\'d be happy to',
    'as an ai',
    'as a language model',
    '[placeholder',
    '{placeholder',
  ];
  const lower = trimmed.toLowerCase();
  for (const phrase of metaPhrases) {
    if (lower.includes(phrase)) {
      return { valid: false, length: trimmed.length, reason: `Post contains AI meta-language: "${phrase}"` };
    }
  }

  return { valid: true, length: trimmed.length };
}

// ─── Posted History (JSON File) ──────────────────────────────────────

/**
 * Read the list of already-posted URLs from data/posted.json.
 * Returns [] if the file is missing, empty, or corrupt.
 */
function readPostedUrls() {
  try {
    // Ensure data directory exists
    const dir = path.dirname(POSTED_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    if (!fs.existsSync(POSTED_FILE)) {
      fs.writeFileSync(POSTED_FILE, '[]', 'utf8');
      return [];
    }

    const raw = fs.readFileSync(POSTED_FILE, 'utf8').trim();
    if (!raw) return [];

    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : [];
  } catch (err) {
    log(`⚠ Could not read posted.json: ${err.message}`);
    return [];
  }
}

/**
 * Add a URL to the posted list using a safe-write approach.
 * Writes to a temp file first, then renames.
 */
function addPostedUrl(url) {
  try {
    const urls = readPostedUrls();
    if (!urls.includes(url)) {
      urls.push(url);
    }

    const dir = path.dirname(POSTED_FILE);
    const tmpFile = path.join(dir, `.tmp_posted_${Date.now()}.json`);

    fs.writeFileSync(tmpFile, JSON.stringify(urls, null, 2), 'utf8');
    fs.renameSync(tmpFile, POSTED_FILE);

    log(`Recorded posted URL: ${url}`);
  } catch (err) {
    log(`✗ Failed to save posted URL: ${err.message}`);
  }
}

module.exports = {
  log,
  validatePost,
  readPostedUrls,
  addPostedUrl,
  MAX_POST_LENGTH,
};
