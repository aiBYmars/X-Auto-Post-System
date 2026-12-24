/**
 * test.js — Basic tests for X News Bot
 *
 * Run with: npm test
 */

require('dotenv').config();

const { validatePost, readPostedUrls, addPostedUrl, MAX_POST_LENGTH } = require('../src/utils');
const path = require('path');
const fs = require('fs');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.log(`  ✗ ${name}`);
    console.log(`    ${err.message}`);
    failed++;
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

// ─── Post Validation Tests ───────────────────────────────────────────

console.log('\n=== Post Validation ===');

test('empty string → invalid', () => {
  const result = validatePost('');
  assert(!result.valid, 'Should be invalid');
  assert(result.length === 0);
});

test('null → invalid', () => {
  const result = validatePost(null);
  assert(!result.valid);
});

test('undefined → invalid', () => {
  const result = validatePost(undefined);
  assert(!result.valid);
});

test('very short post → invalid', () => {
  const result = validatePost('Hi');
  assert(!result.valid);
  assert(result.reason.includes('too short'));
});

test('normal post → valid', () => {
  const result = validatePost('OpenAI has announced a new model that improves reasoning capabilities significantly.');
  assert(result.valid);
  assert(result.length > 10);
});

test('exactly 280 characters → valid', () => {
  const text = 'A'.repeat(280);
  const result = validatePost(text);
  assert(result.valid, `Should be valid, got: ${result.reason}`);
  assert(result.length === 280);
});

test('281 characters → invalid', () => {
  const text = 'A'.repeat(281);
  const result = validatePost(text);
  assert(!result.valid);
  assert(result.length === 281);
});

test('280 characters with real text → valid', () => {
  const text = 'This is a perfectly normal post that contains real information about the world. '.repeat(4).trim().slice(0, 280);
  const result = validatePost(text);
  assert(result.valid, `Should be valid at ${result.length} chars`);
});

test('post with Gemini meta-language → invalid', () => {
  const result = validatePost('Here is the post: OpenAI has released a new model.');
  assert(!result.valid);
  assert(result.reason.includes('meta-language'));
});

test('post with "as an AI" → invalid', () => {
  const result = validatePost('As an AI language model, I think this news is important.');
  assert(!result.valid);
});

// ─── Posted URLs Tests ───────────────────────────────────────────────

console.log('\n=== Posted URLs ===');

test('readPostedUrls returns array', () => {
  const urls = readPostedUrls();
  assert(Array.isArray(urls), 'Should return an array');
});

test('posted.json file exists', () => {
  const filePath = path.join(__dirname, '..', 'data', 'posted.json');
  assert(fs.existsSync(filePath), 'data/posted.json should exist');
});

// ─── Environment Tests ──────────────────────────────────────────────

console.log('\n=== Environment ===');

test('.env.example exists', () => {
  const filePath = path.join(__dirname, '..', '.env.example');
  assert(fs.existsSync(filePath), '.env.example should exist');
});

test('.env.example contains required keys', () => {
  const filePath = path.join(__dirname, '..', '.env.example');
  const content = fs.readFileSync(filePath, 'utf8');
  assert(content.includes('GEMINI_API_KEY'), 'Should contain GEMINI_API_KEY');
  assert(content.includes('BOT_MODE'), 'Should contain BOT_MODE');
  assert(content.includes('POST_INTERVAL_MINUTES'), 'Should contain POST_INTERVAL_MINUTES');
});

// ─── Module Import Tests ─────────────────────────────────────────────

console.log('\n=== Module Imports ===');

test('news.js loads without error', () => {
  const news = require('../src/news');
  assert(typeof news.fetchNews === 'function');
});

test('gemini.js loads without error', () => {
  const gemini = require('../src/gemini');
  assert(typeof gemini.init === 'function');
  assert(typeof gemini.selectStory === 'function');
  assert(typeof gemini.generateValidPost === 'function');
});

test('twitter.js loads without error', () => {
  const twitter = require('../src/twitter');
  assert(typeof twitter.publishPost === 'function');
});

test('utils.js exports MAX_POST_LENGTH = 280', () => {
  assert(MAX_POST_LENGTH === 280, `Expected 280, got ${MAX_POST_LENGTH}`);
});

// ─── News Module Tests ───────────────────────────────────────────────

console.log('\n=== News Module ===');

test('RSS_FEEDS is a non-empty array', () => {
  const { RSS_FEEDS } = require('../src/news');
  assert(Array.isArray(RSS_FEEDS));
  assert(RSS_FEEDS.length >= 5, `Expected >= 5 feeds, got ${RSS_FEEDS.length}`);
});

test('each feed has name and url', () => {
  const { RSS_FEEDS } = require('../src/news');
  for (const feed of RSS_FEEDS) {
    assert(feed.name, 'Feed must have a name');
    assert(feed.url, 'Feed must have a url');
    assert(feed.url.startsWith('http'), `Feed URL must start with http: ${feed.url}`);
  }
});

// ─── Character Limit Edge Cases ──────────────────────────────────────

console.log('\n=== Character Limit Edge Cases ===');

test('0 characters → invalid', () => {
  const result = validatePost('');
  assert(!result.valid);
  assert(result.length === 0);
});

test('10 characters → valid', () => {
  const result = validatePost('1234567890');
  assert(result.valid);
});

test('279 characters → valid', () => {
  const text = 'X'.repeat(279);
  const result = validatePost(text);
  assert(result.valid);
});

test('280 characters → valid', () => {
  const text = 'X'.repeat(280);
  const result = validatePost(text);
  assert(result.valid);
});

test('281 characters → invalid', () => {
  const text = 'X'.repeat(281);
  const result = validatePost(text);
  assert(!result.valid);
});

test('500 characters → invalid', () => {
  const text = 'X'.repeat(500);
  const result = validatePost(text);
  assert(!result.valid);
});

// ─── Summary ─────────────────────────────────────────────────────────

console.log('\n========================================');
console.log(`  Results: ${passed} passed, ${failed} failed`);
console.log('========================================\n');

process.exit(failed > 0 ? 1 : 0);
