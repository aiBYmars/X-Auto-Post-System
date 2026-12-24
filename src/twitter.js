/**
 * twitter.js — Playwright publisher for X (Twitter)
 *
 * Uses a persistent Chromium browser profile so you only need to log in once.
 * The browser data directory survives restarts.
 *
 * This module does NOT store credentials, tokens, or cookies in code.
 * Login is done manually through the browser the first time.
 */

const { chromium } = require('playwright');
const path = require('path');
const { log, MAX_POST_LENGTH } = require('./utils');

// Persistent browser profile directory
const BROWSER_DATA_DIR = path.join(__dirname, '..', 'browser-data');

// Timeouts
const NAVIGATION_TIMEOUT = 30000;  // 30s
const ACTION_TIMEOUT = 15000;      // 15s
const LOGIN_WAIT_TIMEOUT = 300000; // 5 minutes for manual login

/**
 * Publish a post to X using Playwright with a persistent browser session.
 *
 * @param {string} text - The post text to publish
 * @returns {Promise<boolean>} true if published successfully
 */
async function publishPost(text) {
  // ─── SAFETY CHECK (Layer 2) ──────────────────────────────────────
  // This is the publisher's own independent validation.
  // Even if the caller says the post is valid, we check again.
  if (!text || typeof text !== 'string') {
    throw new Error('Publisher safety check: post text is empty or not a string.');
  }

  const trimmed = text.trim();

  if (trimmed.length === 0) {
    throw new Error('Publisher safety check: post text is empty.');
  }

  if (trimmed.length > MAX_POST_LENGTH) {
    throw new Error(
      `Publisher safety check: post is ${trimmed.length} characters ` +
      `(max ${MAX_POST_LENGTH}). REFUSING to publish.`
    );
  }

  log('Launching browser...');
  let context = null;

  try {
    // Launch persistent Chromium context (reuses login session)
    context = await chromium.launchPersistentContext(BROWSER_DATA_DIR, {
      headless: false,
      viewport: { width: 1280, height: 900 },
      args: [
        '--disable-blink-features=AutomationControlled',
      ],
    });

    const page = context.pages()[0] || await context.newPage();

    // Navigate to X
    log('Navigating to X...');
    await page.goto('https://x.com', {
      waitUntil: 'domcontentloaded',
      timeout: NAVIGATION_TIMEOUT,
    });

    // Wait a moment for the page to settle
    await page.waitForTimeout(3000);

    // Check if we need to log in
    const needsLogin = await checkIfLoginRequired(page);

    if (needsLogin) {
      log('⚠ Login required. Please log into X in the browser window.');
      log('Waiting up to 5 minutes for manual login...');

      // Wait for the user to log in manually
      const loggedIn = await waitForLogin(page);

      if (!loggedIn) {
        log('✗ Login timeout. Could not verify login.');
        return false;
      }

      log('✓ Login detected. Continuing...');
      await page.waitForTimeout(2000);
    }

    // Navigate to compose
    log('Opening compose...');
    await page.goto('https://x.com/compose/post', {
      waitUntil: 'domcontentloaded',
      timeout: NAVIGATION_TIMEOUT,
    });

    await page.waitForTimeout(2000);

    // Find the compose text box
    const textbox = await findComposeBox(page);
    if (!textbox) {
      log('✗ Could not find the compose text box.');
      return false;
    }

    // Type the post
    log('Typing post...');
    await textbox.click();
    await page.waitForTimeout(500);

    // Type character by character with small delays to seem natural
    await textbox.fill(trimmed);
    await page.waitForTimeout(1000);

    // Find and click the Post button
    const postButton = await findPostButton(page);
    if (!postButton) {
      log('✗ Could not find the Post button.');
      return false;
    }

    log('Submitting post...');
    await postButton.click();

    // Wait for the post to be submitted
    await page.waitForTimeout(5000);

    // Basic success check — the compose dialog should close
    const success = await checkPostSuccess(page);

    if (success) {
      log('✓ Post published successfully!');
    } else {
      log('⚠ Could not confirm post success. Check X manually.');
    }

    return success;
  } catch (err) {
    log(`✗ Publishing failed: ${err.message}`);
    return false;
  } finally {
    if (context) {
      try {
        await context.close();
      } catch (e) {
        // Ignore close errors
      }
    }
  }
}

/**
 * Check if X is showing a login page.
 */
async function checkIfLoginRequired(page) {
  try {
    const url = page.url();

    // Check URL-based indicators
    if (url.includes('/login') || url.includes('/i/flow/login')) {
      return true;
    }

    // Check for login form elements
    const loginForm = await page.$('[data-testid="loginButton"], [data-testid="LoginForm_Login_Button"], input[name="text"][autocomplete="username"]');
    if (loginForm) return true;

    // Check for the compose button (indicates we're logged in)
    const composeBtn = await page.$('[data-testid="SideNav_NewTweet_Button"], [href="/compose/post"], [data-testid="tweetButtonInline"]');
    if (composeBtn) return false;

    // If we can't determine, try to navigate to compose and see what happens
    return false;
  } catch {
    return false;
  }
}

/**
 * Wait for the user to manually log in.
 * Polls every 5 seconds to check if login succeeded.
 */
async function waitForLogin(page) {
  const startTime = Date.now();

  while (Date.now() - startTime < LOGIN_WAIT_TIMEOUT) {
    await page.waitForTimeout(5000);

    const url = page.url();
    const isLoginPage = url.includes('/login') || url.includes('/i/flow/login');

    if (!isLoginPage) {
      // Check for logged-in indicators
      const homeIndicator = await page.$('[data-testid="SideNav_NewTweet_Button"], [data-testid="AppTabBar_Home_Link"]');
      if (homeIndicator) return true;
    }
  }

  return false;
}

/**
 * Find the compose text box using multiple selector strategies.
 */
async function findComposeBox(page) {
  const selectors = [
    '[data-testid="tweetTextarea_0"]',
    '[data-testid="tweetTextarea_0RichTextInputContainer"]',
    'div[role="textbox"][data-testid="tweetTextarea_0"]',
    'div[role="textbox"]',
    '.public-DraftEditor-content',
  ];

  for (const selector of selectors) {
    try {
      const el = await page.waitForSelector(selector, { timeout: ACTION_TIMEOUT });
      if (el) return el;
    } catch {
      // Try next selector
    }
  }

  return null;
}

/**
 * Find the Post/Tweet submit button.
 */
async function findPostButton(page) {
  const selectors = [
    '[data-testid="tweetButton"]',
    '[data-testid="tweetButtonInline"]',
    'button[data-testid="tweetButton"]',
  ];

  for (const selector of selectors) {
    try {
      const el = await page.waitForSelector(selector, { timeout: ACTION_TIMEOUT });
      if (el) {
        const isEnabled = await el.isEnabled();
        if (isEnabled) return el;
      }
    } catch {
      // Try next selector
    }
  }

  return null;
}

/**
 * Basic check whether the post was submitted successfully.
 * The compose modal/page should close after posting.
 */
async function checkPostSuccess(page) {
  try {
    const url = page.url();

    // If we're no longer on the compose page, it likely succeeded
    if (!url.includes('/compose/post')) {
      return true;
    }

    // Check if the compose box is still visible (would indicate failure)
    const composeBox = await page.$('[data-testid="tweetTextarea_0"]');
    return !composeBox;
  } catch {
    return false;
  }
}

module.exports = { publishPost };
