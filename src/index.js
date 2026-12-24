/**
 * index.js — X News Bot entry point
 *
 * Workflow:
 *   Fetch RSS news → Filter duplicates → Gemini selects story →
 *   Gemini writes post → Validate → Publish (or dry-run) → Wait → Repeat
 */

require('dotenv').config();

const { fetchNews } = require('./news');
const gemini = require('./gemini');
const { publishPost } = require('./twitter');
const { log, validatePost, readPostedUrls, addPostedUrl } = require('./utils');
const readline = require('readline');

// ─── Configuration ───────────────────────────────────────────────────

const BOT_MODE = (process.env.BOT_MODE || 'dry-run').toLowerCase().trim();
const POST_INTERVAL_MINUTES = parseInt(process.env.POST_INTERVAL_MINUTES, 10) || 30;
const VALID_MODES = ['dry-run', 'manual', 'auto'];

let shuttingDown = false;
let cycleTimer = null;

// ─── Startup ─────────────────────────────────────────────────────────

function startup() {
  console.log('');
  console.log('========================================');
  console.log('         X NEWS BOT');
  console.log('========================================');
  console.log(`  Mode:     ${BOT_MODE}`);
  console.log(`  Interval: ${POST_INTERVAL_MINUTES} minutes`);
  console.log('========================================');
  console.log('');

  // Validate environment
  if (!process.env.GEMINI_API_KEY) {
    console.error('');
    console.error('✗ GEMINI_API_KEY is missing.');
    console.error('  Create a .env file from .env.example and add your Gemini API key.');
    console.error('');
    process.exit(1);
  }

  if (!VALID_MODES.includes(BOT_MODE)) {
    console.error(`✗ Invalid BOT_MODE: "${BOT_MODE}". Must be one of: ${VALID_MODES.join(', ')}`);
    process.exit(1);
  }

  // Initialize Gemini
  gemini.init();
}

// ─── Main Cycle ──────────────────────────────────────────────────────

async function runCycle() {
  if (shuttingDown) return;

  log('🚀 Starting news scan...');

  try {
    // 1. Read already-posted URLs
    const postedUrls = readPostedUrls();

    // 2. Fetch and filter news
    log('Fetching news...');
    const articles = await fetchNews(postedUrls);

    if (articles.length === 0) {
      log('No new articles found.');
      return;
    }

    // 3. Ask Gemini to select the best story
    log('Asking Gemini to select a story...');
    const selection = await gemini.selectStory(articles);

    if (!selection.selected) {
      log(`Gemini found no sufficiently important story. Reason: ${selection.reason}`);
      log('Nothing to publish.');
      return;
    }

    const article = selection.article;
    log(`Selected: ${article.title}`);
    log(`Reason: ${selection.reason}`);

    // 4. Generate and validate the post
    const post = await gemini.generateValidPost(article);

    if (!post) {
      log('Could not generate a valid post. Skipping.');
      return;
    }

    // 5. Validate the post
    const validation = validatePost(post);
    log(`Post length: ${validation.length} characters`);

    if (!validation.valid) {
      log(`✗ Post validation failed: ${validation.reason}`);
      return;
    }

    log('✓ Post length valid.');

    // 6. Display the generated post
    console.log('');
    console.log('─── Generated Post ────────────────────');
    console.log(post);
    console.log('───────────────────────────────────────');
    console.log('');

    // 7. Handle based on mode
    if (BOT_MODE === 'dry-run') {
      log('DRY RUN — nothing will be published.');
      return;
    }

    if (BOT_MODE === 'manual') {
      const confirmed = await askConfirmation('Publish this post? (y/n): ');
      if (!confirmed) {
        log('User declined. Skipping publication.');
        return;
      }
    }

    // 8. Publish (manual confirmed, or auto mode)
    log('Publishing to X...');
    const success = await publishPost(post);

    if (success) {
      // Only record after successful publish
      addPostedUrl(article.url);
      log('✓ Post published and recorded.');
    } else {
      log('✗ Publishing failed. URL NOT recorded.');
    }

  } catch (err) {
    log(`✗ Cycle error: ${err.message}`);
    // Don't crash — we'll try again next cycle
  }
}

// ─── Scheduler ───────────────────────────────────────────────────────

async function startScheduler() {
  // Run first cycle immediately
  await runCycle();

  if (shuttingDown) return;

  // Schedule repeating cycles
  const intervalMs = POST_INTERVAL_MINUTES * 60 * 1000;
  log(`Next scan in ${POST_INTERVAL_MINUTES} minutes.`);

  cycleTimer = setInterval(async () => {
    if (shuttingDown) return;
    await runCycle();
    if (!shuttingDown) {
      log(`Next scan in ${POST_INTERVAL_MINUTES} minutes.`);
    }
  }, intervalMs);
}

// ─── User Confirmation (Manual Mode) ─────────────────────────────────

function askConfirmation(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim().toLowerCase() === 'y');
    });
  });
}

// ─── Graceful Shutdown ───────────────────────────────────────────────

function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;

  console.log('');
  log('Shutting down X News Bot...');

  if (cycleTimer) {
    clearInterval(cycleTimer);
    cycleTimer = null;
  }

  log('Goodbye.');
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// ─── Entry Point ─────────────────────────────────────────────────────

startup();
startScheduler().catch((err) => {
  log(`✗ Fatal error: ${err.message}`);
  process.exit(1);
});
