/**
 * gemini.js — Gemini AI integration for story selection and post generation
 *
 * Two jobs:
 *   1. Select the most newsworthy article from a candidate list.
 *   2. Write a concise X post for the selected article.
 *   3. Shorten the post if it exceeds the hard 280-character limit.
 *
 * Final post format:
 *
 * [News statement]
 *
 * Source - [Outlet]
 *
 * Character target: 270–275
 * Absolute maximum: 280
 */

const { GoogleGenerativeAI } = require('@google/generative-ai');
const { log, MAX_POST_LENGTH } = require('./utils');

const DEFAULT_MODEL = 'gemini-3.6-flash';
const MAX_SHORTEN_ATTEMPTS = 2;

// Desired target range.
const TARGET_MIN_LENGTH = 270;
const TARGET_MAX_LENGTH = 275;

let genAI = null;
let modelName = null;

/**
 * Initialize Gemini.
 */
function init() {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is missing. Add it to your .env file.'
    );
  }

  modelName = process.env.GEMINI_MODEL || DEFAULT_MODEL;

  genAI = new GoogleGenerativeAI(apiKey);

  log(`Gemini model: ${modelName}`);
}

/**
 * Get Gemini model instance.
 */
function getModel(generationConfig = {}) {
  if (!genAI) {
    throw new Error('Gemini not initialized. Call init() first.');
  }

  return genAI.getGenerativeModel({
    model: modelName,
    generationConfig
  });
}

/* ─────────────────────────────────────────────────────────────
   JOB #1 — SELECT THE STORY
   ───────────────────────────────────────────────────────────── */

/**
 * Select the single most newsworthy article.
 *
 * @param {object[]} articles
 * @returns {Promise<{selected: boolean, article?: object, reason: string}>}
 */
async function selectStory(articles) {
  if (!articles || articles.length === 0) {
    return {
      selected: false,
      article: null,
      reason: 'No articles provided.'
    };
  }

  // Keep the prompt compact to reduce Gemini token usage.
  const summaries = articles
    .map((a, i) => (
      `[${i}] "${a.title}" — ${a.source} (${a.publishedAt || 'unknown date'})
   ${(a.description || '').slice(0, 150)}`
    ))
    .join('\n\n');

  const prompt = `You are a senior professional news editor.

Select the SINGLE most newsworthy article from the list below.

PRIORITY:

1. Major significance — affects many people or represents a meaningful development.
2. Concrete information — contains specific facts, actions, names, numbers or dates.
3. Recency — prefer the newest meaningful development.
4. Originality — prefer a genuinely new development over recycled coverage.
5. Clarity — enough information must be available to write an accurate short news post.

PREFER:

- Major AI and technology developments
- Major business and economic developments
- Major scientific developments
- Major international/world developments
- Important government or institutional decisions
- Significant events with broad public interest

REJECT:

- Minor product updates
- Generic corporate announcements
- Celebrity gossip or entertainment fluff
- Clickbait
- Listicles
- Opinion pieces
- Vague claims
- Speculation
- Old or recycled stories
- Articles with descriptions too thin to summarize accurately

IMPORTANT:

Do not select a story merely because the headline sounds dramatic.

Choose the story with the strongest combination of importance, recency and reliable factual information.

If none of the articles are sufficiently worthwhile, select nothing.

ARTICLES:

${summaries}

Respond with ONLY valid JSON.

If a suitable story exists:

{"selected":true,"articleIndex":0,"reason":"One short factual reason."}

If no suitable story exists:

{"selected":false,"articleIndex":null,"reason":"One short factual reason."}`;

  try {
    const model = getModel({
      responseMimeType: 'application/json'
    });

    const result = await model.generateContent(prompt);

    const text = result.response.text().trim();

    const parsed = JSON.parse(text);

    if (typeof parsed.selected !== 'boolean') {
      log('✗ Gemini returned invalid selection format.');

      return {
        selected: false,
        article: null,
        reason: 'Invalid Gemini response.'
      };
    }

    if (!parsed.selected) {
      return {
        selected: false,
        article: null,
        reason: parsed.reason || 'No worthwhile story.'
      };
    }

    const idx = parsed.articleIndex;

    if (
      typeof idx !== 'number' ||
      idx < 0 ||
      idx >= articles.length
    ) {
      log(`✗ Gemini returned invalid articleIndex: ${idx}`);

      return {
        selected: false,
        article: null,
        reason: 'Invalid article index from Gemini.'
      };
    }

    return {
      selected: true,
      article: articles[idx],
      reason: parsed.reason || 'Selected by Gemini.'
    };

  } catch (err) {
    log(`✗ Gemini selection failed: ${err.message}`);

    return {
      selected: false,
      article: null,
      reason: `Gemini error: ${err.message}`
    };
  }
}

/* ─────────────────────────────────────────────────────────────
   JOB #2 — WRITE THE POST
   ───────────────────────────────────────────────────────────── */

/**
 * Generate the X post.
 *
 * IMPORTANT:
 * The article URL is NOT included.
 *
 * Only the source/outlet name is included.
 *
 * Example:
 *
 * Iceland is voting on whether to restart talks on joining
 * the European Union, with fishing rights a key issue.
 *
 * Source - BBC
 *
 * Target: 270–275 characters
 * Maximum: 280 characters
 *
 * @param {object} article
 * @returns {Promise<string|null>}
 */
async function writePost(article) {
  const sourceName = article.source || 'Unknown source';

  const prompt = `Write ONE high-quality news post for X based ONLY on the supplied article information.

ARTICLE:

Title: ${article.title}

Source/Outlet: ${sourceName}

Published: ${article.publishedAt || 'recently'}

Description:
${(article.description || '').slice(0, 500)}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
STRICT FACTUAL ACCURACY
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

ONLY use facts explicitly contained in the supplied article title and description.

DO NOT use your general knowledge to add information.

DO NOT infer or invent:

- causes
- motivations
- reasons
- consequences
- political implications
- background
- context
- people's intentions
- relationships between events
IMPORTANT — DO NOT INFER RELATIONSHIPS:

Do not create a connection, cause-and-effect relationship, or explanation between two facts unless that relationship is explicitly stated in the supplied article information.

For example:

If the source says:
"The vote was brought forward."

DO NOT rewrite this as:
"International affairs brought the vote forward."

unless the source explicitly says that international affairs caused the vote to be brought forward.

Similarly, do not turn surrounding context into a cause, motivation, consequence, or explanation.

When in doubt, leave the relationship out and state only the individual confirmed facts.

Use the simplest accurate wording possible.

unless that information is explicitly supported by the supplied article information.

If you are unsure whether a statement is supported, OMIT IT.

A shorter factual post is better than an unsupported claim.

Never fabricate:

- numbers
- statistics
- quotes
- dates
- names
- locations
- motivations
- consequences

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
WRITING STYLE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Write like a professional news reporter.

Requirements:

- Natural English
- Clear and direct
- Concise
- Informative
- Strong opening
- Professional tone
- No personal opinion
- No analysis
- No exaggeration
- No clickbait
- No unnecessary filler

Do NOT use:

- "BREAKING"
- "HUGE"
- "game-changing"
- "you won't believe"
- excessive emojis
- excessive hashtags
- artificial AI-sounding language

Avoid awkward phrases such as:

"brought forward by..."
"against a backdrop of..."
"signaling..."
"highlighting..."
"amid growing..."
"in a move that..."
"marking a major..."
"underscoring..."
"raising questions..."

unless the supplied article explicitly supports that meaning.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SOURCE ATTRIBUTION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

The final post MUST contain the name of the source/outlet.

Use EXACTLY this format on a separate final line:

Source - ${sourceName}

Do NOT include the article URL.

Do NOT include a URL of the news outlet.

Do NOT invent or modify the source name.

The final structure MUST be:

[news statement]

Source - ${sourceName}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CHARACTER REQUIREMENT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

The ENTIRE post counts toward the character limit.

This includes:

- news text
- spaces
- line breaks
- "Source -"
- source name

TARGET:

${TARGET_MIN_LENGTH}-${TARGET_MAX_LENGTH} characters total.

ABSOLUTE MAXIMUM:

${MAX_POST_LENGTH} characters.

NEVER exceed ${MAX_POST_LENGTH} characters.

Try to use the available character space naturally.

Do NOT add meaningless filler simply to reach the target.

If the factual information is limited, keep the post shorter rather than inventing information.

The source attribution MUST remain.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
OUTPUT FORMAT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Output ONLY the final post.

No quotation marks.

No markdown.

No explanation.

No character count.

No labels.

No "Here is the post".

No article URL.

No outlet URL.

Only:

[news statement]

Source - ${sourceName}`;

  try {
    const model = getModel();

    const result = await model.generateContent(prompt);

    let text = result.response.text().trim();

    // Remove accidental wrapping quotes.
    if (
      (text.startsWith('"') && text.endsWith('"')) ||
      (text.startsWith("'") && text.endsWith("'"))
    ) {
      text = text.slice(1, -1).trim();
    }

    return text || null;

  } catch (err) {
    log(`✗ Gemini post generation failed: ${err.message}`);

    return null;
  }
}

/* ─────────────────────────────────────────────────────────────
   JOB #3 — SHORTEN POST
   ───────────────────────────────────────────────────────────── */

/**
 * Shorten an oversized post.
 *
 * The URL is NOT required.
 * Source attribution MUST remain.
 *
 * @param {string} text
 * @param {object} article
 * @returns {Promise<string|null>}
 */
async function shortenPost(text, article) {
  const sourceName = article.source || 'Unknown source';

  const prompt = `Shorten the following X news post.

CURRENT POST:

${text}

SOURCE/OUTLET:

${sourceName}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
REQUIREMENTS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. The entire final post MUST be ${MAX_POST_LENGTH} characters or fewer.

2. Target ${TARGET_MIN_LENGTH}-${TARGET_MAX_LENGTH} characters.

3. Keep the most important factual information.

4. Remove secondary information before removing the core fact.

5. Use natural professional news language.

6. Remove filler words.

7. Do NOT add new information.

8. Do NOT infer causes, motivations, consequences, context or implications.

9. Do NOT add commentary or opinion.

10. Do NOT add emojis.

11. Do NOT add unnecessary hashtags.

12. Do NOT use clickbait or hype.

13. Do NOT include any article URL.

14. Do NOT include any news outlet URL.

15. The source attribution MUST remain exactly:

Source - ${sourceName}

16. Keep the source attribution on its own final line.

17. The source name MUST remain exactly as supplied.

18. The final output MUST be natural and factual.

IMPORTANT:

Use as much of the available character limit as naturally possible.

Target ${TARGET_MIN_LENGTH}-${TARGET_MAX_LENGTH} characters.

Do NOT add meaningless filler simply to reach 270 characters.

OUTPUT ONLY THE FINAL POST.

Required structure:

[news statement]

Source - ${sourceName}`;

  try {
    const model = getModel();

    const result = await model.generateContent(prompt);

    let shortened = result.response.text().trim();

    // Remove accidental wrapping quotes.
    if (
      (shortened.startsWith('"') && shortened.endsWith('"')) ||
      (shortened.startsWith("'") && shortened.endsWith("'"))
    ) {
      shortened = shortened.slice(1, -1).trim();
    }

    return shortened || null;

  } catch (err) {
    log(`✗ Gemini shortening failed: ${err.message}`);

    return null;
  }
}

/* ─────────────────────────────────────────────────────────────
   FINAL VALIDATION
   ───────────────────────────────────────────────────────────── */

/**
 * Generate and validate a final X post.
 *
 * Requirements:
 *
 * - Target: 270–275 characters
 * - Hard maximum: 280 characters
 * - Source attribution required
 * - No article URL
 *
 * @param {object} article
 * @returns {Promise<string|null>}
 */
async function generateValidPost(article) {
  log('Generating X post...');

  let post = await writePost(article);

  if (!post) {
    log('✗ Failed to generate post.');
    return null;
  }

  log(`Post length: ${post.length} characters`);

  // If over the absolute limit, ask Gemini to shorten.
  if (post.length > MAX_POST_LENGTH) {
    log(`⚠ Post exceeds ${MAX_POST_LENGTH} characters.`);

    for (
      let attempt = 1;
      attempt <= MAX_SHORTEN_ATTEMPTS;
      attempt++
    ) {
      log(
        `Asking Gemini to shorten ` +
        `(attempt ${attempt}/${MAX_SHORTEN_ATTEMPTS})...`
      );

      post = await shortenPost(post, article);

      if (!post) {
        log('✗ Shortening failed.');
        return null;
      }

      log(`Shortened post: ${post.length} characters`);

      if (post.length <= MAX_POST_LENGTH) {
        log('✓ Post is within the hard character limit.');
        break;
      }

      log(
        `⚠ Shortened post still exceeds ` +
        `${MAX_POST_LENGTH} characters.`
      );
    }

    // Absolute rejection.
    if (post.length > MAX_POST_LENGTH) {
      log(
        `✗ Post exceeds ${MAX_POST_LENGTH} characters after ` +
        `${MAX_SHORTEN_ATTEMPTS} shortening attempts.`
      );

      log('Skipping publication.');

      return null;
    }
  }

  /* ───────────────────────────────────────────────────────────
     FINAL SOURCE VALIDATION
     ─────────────────────────────────────────────────────────── */

  const expectedSourceLine =
    `Source - ${article.source || 'Unknown source'}`;

  // Source attribution is mandatory.
  if (!post.includes(expectedSourceLine)) {
    log('✗ Post does not contain the required source attribution.');
    log('Skipping publication.');
    return null;
  }

  // The article URL must NOT appear.
  if (article.url && post.includes(article.url)) {
    log('✗ Post contains the article URL, which is not allowed.');
    log('Skipping publication.');
    return null;
  }

  // Basic empty-post check.
  if (!post.trim()) {
    log('✗ Generated post is empty.');
    return null;
  }

  // Absolute final safety check.
  if (post.length > MAX_POST_LENGTH) {
    log(
      `✗ FINAL SAFETY CHECK FAILED: ${post.length} characters.`
    );

    return null;
  }

  log(`Post length: ${post.length} characters`);
  log(`✓ Post length valid.`);
  log(`✓ Source attribution included.`);

  if (
    post.length >= TARGET_MIN_LENGTH &&
    post.length <= TARGET_MAX_LENGTH
  ) {
    log(
      `✓ Post is within target range ` +
      `(${TARGET_MIN_LENGTH}-${TARGET_MAX_LENGTH}).`
    );
  } else {
    log(
      `ℹ Post is outside the preferred target range ` +
      `(${TARGET_MIN_LENGTH}-${TARGET_MAX_LENGTH}), ` +
      `but within the hard ${MAX_POST_LENGTH}-character limit.`
    );
  }

  return post;
}

module.exports = {
  init,
  selectStory,
  generateValidPost
};