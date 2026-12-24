/**
 * news.js — Multi-source RSS news collection
 *
 * Collects news from international, regional, Pakistani,
 * technology and science sources.
 *
 * Pipeline:
 *
 * RSS feeds
 *   ↓
 * concurrent fetching
 *   ↓
 * normalize articles
 *   ↓
 * remove already-posted articles
 *   ↓
 * remove old articles
 *   ↓
 * remove duplicate URLs
 *   ↓
 * remove near-duplicate stories
 *   ↓
 * return top candidates to Gemini
 */

const Parser = require('rss-parser');
const { log } = require('./utils');

/* ─────────────────────────────────────────────────────────────
   RSS SOURCES
   ───────────────────────────────────────────────────────────── */

const RSS_FEEDS = [

  // ═══════════════════════════════════════════════════════════
  // GLOBAL / INTERNATIONAL
  // ═══════════════════════════════════════════════════════════

  {
    name: 'BBC World',
    url: 'https://feeds.bbci.co.uk/news/world/rss.xml'
  },

  {
    name: 'BBC News',
    url: 'http://feeds.bbci.co.uk/news/rss.xml'
  },

  {
    name: 'BBC Technology',
    url: 'https://feeds.bbci.co.uk/news/technology/rss.xml'
  },

  {
    name: 'Al Jazeera',
    url: 'https://www.aljazeera.com/xml/rss/all.xml'
  },

  {
    name: 'DW',
    url: 'https://rss.dw.com/rdf/rss-en-world'
  },

  {
    name: 'France 24',
    url: 'https://www.france24.com/en/rss'
  },

  {
    name: 'Euronews',
    url: 'https://www.euronews.com/rss?format=mrss&level=theme&name=news'
  },

  {
    name: 'Sky News',
    url: 'https://feeds.skynews.com/feeds/rss/world.xml'
  },

  {
    name: 'The Guardian World',
    url: 'https://www.theguardian.com/world/rss'
  },

  {
    name: 'The Guardian Technology',
    url: 'https://www.theguardian.com/technology/rss'
  },

  {
    name: 'NPR News',
    url: 'https://feeds.npr.org/1001/rss.xml'
  },

  {
    name: 'NPR World',
    url: 'https://feeds.npr.org/1004/rss.xml'
  },

  {
    name: 'CBC World',
    url: 'https://www.cbc.ca/webfeed/rss/rss-world'
  },

  {
    name: 'NHK World',
    url: 'https://www3.nhk.or.jp/rssxml/news/globalnewsroom.xml'
  },

  {
    name: 'VOA World',
    url: 'https://www.voanews.com/api/zq$yepqmy'
  },

  {
    name: 'PBS NewsHour',
    url: 'https://www.pbs.org/newshour/feeds/rss/headlines'
  },

  // ═══════════════════════════════════════════════════════════
  // UNITED STATES
  // ═══════════════════════════════════════════════════════════

  {
    name: 'CNN',
    url: 'http://rss.cnn.com/rss/edition.rss'
  },

  {
    name: 'CNN World',
    url: 'http://rss.cnn.com/rss/edition_world.rss'
  },

  {
    name: 'CBS News',
    url: 'https://www.cbsnews.com/latest/rss/main'
  },

  {
    name: 'NBC News',
    url: 'https://feeds.nbcnews.com/nbcnews/public/news'
  },

  {
    name: 'New York Times',
    url: 'https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml'
  },

  {
    name: 'New York Times World',
    url: 'https://rss.nytimes.com/services/xml/rss/nyt/World.xml'
  },

  {
    name: 'Politico',
    url: 'https://rss.politico.com/politics-news.xml'
  },

  {
    name: 'The Hill',
    url: 'https://thehill.com/feed/'
  },

  {
    name: 'ABC News',
    url: 'https://abcnews.go.com/abcnews/topstories'
  },

  // ═══════════════════════════════════════════════════════════
  // UK / EUROPE
  // ═══════════════════════════════════════════════════════════

  {
    name: 'The Independent',
    url: 'https://www.independent.co.uk/news/world/rss'
  },

  {
    name: 'Financial Times',
    url: 'https://www.ft.com/rss/home'
  },

  {
    name: 'The Economist',
    url: 'https://www.economist.com/the-world-this-week/rss.xml'
  },

  {
    name: 'Le Monde',
    url: 'https://www.lemonde.fr/en/rss/tag/international/'
  },

  // ═══════════════════════════════════════════════════════════
  // ASIA / PACIFIC
  // ═══════════════════════════════════════════════════════════

  {
    name: 'ABC Australia',
    url: 'https://www.abc.net.au/news/feed/51120/rss.xml'
  },

  {
    name: 'ABC Australia Business',
    url: 'https://www.abc.net.au/news/feed/51892/rss.xml'
  },

  {
    name: 'SBS Australia',
    url: 'https://www.sbs.com.au/news/feed'
  },

  {
    name: 'RNZ',
    url: 'https://www.rnz.co.nz/rss/world.xml'
  },

  // ═══════════════════════════════════════════════════════════
  // TECHNOLOGY
  // ═══════════════════════════════════════════════════════════

  {
    name: 'TechCrunch',
    url: 'https://techcrunch.com/feed/'
  },

  {
    name: 'The Verge',
    url: 'https://www.theverge.com/rss/index.xml'
  },

  {
    name: 'Ars Technica',
    url: 'https://feeds.arstechnica.com/arstechnica/index'
  },

  {
    name: 'Wired',
    url: 'https://www.wired.com/feed/rss'
  },

  {
    name: 'Engadget',
    url: 'https://www.engadget.com/rss.xml'
  },

  {
    name: 'VentureBeat',
    url: 'https://venturebeat.com/feed/'
  },

  {
    name: 'Hacker News',
    url: 'https://news.ycombinator.com/rss'
  },

  // ═══════════════════════════════════════════════════════════
  // SCIENCE
  // ═══════════════════════════════════════════════════════════

  {
    name: 'Nature',
    url: 'https://www.nature.com/nature.rss'
  },

  {
    name: 'ScienceDaily',
    url: 'https://www.sciencedaily.com/rss/all.xml'
  },

  {
    name: 'Space.com',
    url: 'https://www.space.com/feeds/all'
  },

  // ═══════════════════════════════════════════════════════════
  // PAKISTAN
  // ═══════════════════════════════════════════════════════════

  {
    name: 'Dawn',
    url: 'https://www.dawn.com/feeds/home'
  },

  {
    name: 'Dawn World',
    url: 'https://www.dawn.com/feeds/world'
  },

  {
    name: 'Dawn Business',
    url: 'https://www.dawn.com/feeds/business'
  },

  {
    name: 'The News International',
    url: 'https://www.thenews.com.pk/rss/1/1'
  },

  {
    name: 'Express Tribune',
    url: 'https://tribune.com.pk/rss'
  },

  {
    name: 'Business Recorder',
    url: 'https://www.brecorder.com/feeds/latest-news'
  },

  {
    name: 'ARY News',
    url: 'https://arynews.tv/feed/'
  },

  {
    name: 'Geo News',
    url: 'https://www.geo.tv/rss/1'
  },

  {
    name: 'Pakistan Today',
    url: 'https://www.pakistantoday.com.pk/feed/'
  },

  {
    name: 'The Nation Pakistan',
    url: 'https://nation.com.pk/feed'
  },

  // ═══════════════════════════════════════════════════════════
  // OTHER REGIONAL SOURCES
  // ═══════════════════════════════════════════════════════════

  {
    name: 'Arab News',
    url: 'https://www.arabnews.com/rss.xml'
  },

  {
    name: 'Middle East Eye',
    url: 'https://www.middleeasteye.net/rss'
  },

  {
    name: 'South China Morning Post',
    url: 'https://www.scmp.com/rss/91/feed'
  }

];

/* ─────────────────────────────────────────────────────────────
   CONFIGURATION
   ───────────────────────────────────────────────────────────── */

// Maximum age of articles.
const MAX_ARTICLE_AGE_HOURS = 24;

// Maximum candidates sent to Gemini.
const MAX_ARTICLES = 30;

// Maximum number of items read from each feed.
const ITEMS_PER_FEED = 15;

// Timeout for each feed.
const FEED_TIMEOUT = 15000;

// Concurrent feed requests.
const CONCURRENT_FEEDS = 10;

/* ─────────────────────────────────────────────────────────────
   RSS PARSER
   ───────────────────────────────────────────────────────────── */

const parser = new Parser({
  timeout: FEED_TIMEOUT,

  headers: {
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 XNewsBot/1.0'
  }
});

/* ─────────────────────────────────────────────────────────────
   FETCH NEWS
   ───────────────────────────────────────────────────────────── */

/**
 * Fetch all RSS feeds.
 *
 * Feeds are fetched concurrently in small batches so the
 * application does not wait for every feed sequentially.
 *
 * @param {string[]} postedUrls
 * @returns {Promise<object[]>}
 */
async function fetchNews(postedUrls = []) {

  const postedSet = new Set(
    postedUrls.map(url => String(url).toLowerCase())
  );

  const allArticles = [];

  log(
    `Fetching news from ${RSS_FEEDS.length} sources...`
  );

  /*
   * Process feeds in batches.
   *
   * This prevents 50+ simultaneous connections while still
   * being significantly faster than sequential fetching.
   */

  for (
    let i = 0;
    i < RSS_FEEDS.length;
    i += CONCURRENT_FEEDS
  ) {

    const batch = RSS_FEEDS.slice(
      i,
      i + CONCURRENT_FEEDS
    );

    const results = await Promise.all(
      batch.map(feed => fetchFeed(feed))
    );

    for (const result of results) {

      if (!result.success) {
        continue;
      }

      allArticles.push(...result.articles);
    }
  }

  log(
    `Found ${allArticles.length} articles from ` +
    `${RSS_FEEDS.length} feeds.`
  );

  /* ───────────────────────────────────────────────────────────
     FILTERING
     ─────────────────────────────────────────────────────────── */

  let filtered = allArticles;

  // Remove articles that have already been posted.
  filtered = filtered.filter(article =>
    !postedSet.has(article.url.toLowerCase())
  );

  // Remove old articles.
  const cutoff =
    Date.now() -
    MAX_ARTICLE_AGE_HOURS * 60 * 60 * 1000;

  filtered = filtered.filter(article => {

    if (!article.publishedAt) {
      return true;
    }

    const timestamp =
      new Date(article.publishedAt).getTime();

    if (isNaN(timestamp)) {
      return true;
    }

    return timestamp > cutoff;
  });

  // Remove duplicate URLs.
  filtered = deduplicateByUrl(filtered);

  // Remove near-duplicate stories.
  filtered = deduplicateByTitle(filtered);

  /*
   * Sort newest first.
   *
   * Articles without dates remain at the end.
   */
  filtered.sort((a, b) => {

    const dateA =
      a.publishedAt
        ? new Date(a.publishedAt).getTime()
        : 0;

    const dateB =
      b.publishedAt
        ? new Date(b.publishedAt).getTime()
        : 0;

    return dateB - dateA;
  });

  // Keep only the best manageable number for Gemini.
  filtered = filtered.slice(0, MAX_ARTICLES);

  log(
    `${filtered.length} new articles after filtering.`
  );

  return filtered;
}

/* ─────────────────────────────────────────────────────────────
   FETCH ONE FEED
   ───────────────────────────────────────────────────────────── */

/**
 * Fetch one RSS source.
 *
 * A failure here never crashes the whole application.
 *
 * @param {object} feed
 * @returns {Promise<object>}
 */
async function fetchFeed(feed) {

  try {

    const result =
      await parser.parseURL(feed.url);

    const items =
      (result.items || []).slice(
        0,
        ITEMS_PER_FEED
      );

    const articles = [];

    for (const item of items) {

      const article =
        normalizeArticle(
          item,
          feed.name
        );

      if (article) {
        articles.push(article);
      }
    }

    log(
      `✓ ${feed.name}: ${articles.length} articles`
    );

    return {
      success: true,
      articles
    };

  } catch (err) {

    log(
      `⚠ ${feed.name}: ${err.message}`
    );

    return {
      success: false,
      articles: []
    };
  }
}

/* ─────────────────────────────────────────────────────────────
   NORMALIZE ARTICLE
   ───────────────────────────────────────────────────────────── */

/**
 * Normalize an RSS item.
 *
 * @param {object} item
 * @param {string} sourceName
 * @returns {object|null}
 */
function normalizeArticle(item, sourceName) {

  const title =
    (item.title || '').trim();

  const url =
    (item.link || item.guid || '').trim();

  // Reject malformed entries.
  if (!title || !url) {
    return null;
  }

  // Reject non-HTTP URLs.
  if (
    !url.startsWith('http://') &&
    !url.startsWith('https://')
  ) {
    return null;
  }

  /*
   * Prefer the clean RSS snippet/summary.
   *
   * Some feeds have very large content fields, so cap
   * the description.
   */

  const description = (

    item.contentSnippet ||

    item.summary ||

    item.description ||

    item.content ||

    ''

  )
    .trim()
    .slice(0, 500);

  return {

    title,

    url,

    source: sourceName,

    publishedAt:
      item.isoDate ||
      item.pubDate ||
      item.date ||
      null,

    description:
      stripHtml(description)

  };
}

/* ─────────────────────────────────────────────────────────────
   URL DEDUPLICATION
   ───────────────────────────────────────────────────────────── */

/**
 * Remove duplicate URLs.
 */
function deduplicateByUrl(articles) {

  const seen = new Set();

  return articles.filter(article => {

    /*
     * Remove common tracking parameters when comparing URLs.
     * The original URL is still preserved for the article.
     */

    const key =
      normalizeUrlForComparison(article.url);

    if (seen.has(key)) {
      return false;
    }

    seen.add(key);

    return true;
  });
}

/**
 * Normalize URL for duplicate comparison.
 */
function normalizeUrlForComparison(url) {

  try {

    const parsed =
      new URL(url);

    // Remove common tracking parameters.
    const trackingParams = [
      'utm_source',
      'utm_medium',
      'utm_campaign',
      'utm_content',
      'utm_term',
      'at_medium',
      'at_campaign',
      'ref',
      'source'
    ];

    for (const param of trackingParams) {
      parsed.searchParams.delete(param);
    }

    return (
      parsed.origin +
      parsed.pathname +
      parsed.search
    )
      .toLowerCase()
      .replace(/\/$/, '');

  } catch {

    return url
      .toLowerCase()
      .replace(/\/$/, '');
  }
}

/* ─────────────────────────────────────────────────────────────
   TITLE DEDUPLICATION
   ───────────────────────────────────────────────────────────── */

/**
 * Remove near-duplicate stories.
 *
 * Example:
 *
 * BBC:
 * "OpenAI launches new AI model"
 *
 * CNN:
 * "OpenAI launches its newest AI model"
 *
 * These should normally be treated as one story.
 */
function deduplicateByTitle(articles) {

  const kept = [];

  const normalizedTitles = [];

  for (const article of articles) {

    const words =
      normalizeTitleWords(article.title);

    let isDuplicate = false;

    for (
      const existingWords
      of normalizedTitles
    ) {

      if (
        titleOverlap(
          words,
          existingWords
        ) > 0.6
      ) {

        isDuplicate = true;

        break;
      }
    }

    if (!isDuplicate) {

      kept.push(article);

      normalizedTitles.push(words);
    }
  }

  return kept;
}

/**
 * Normalize title into meaningful words.
 */
function normalizeTitleWords(title) {

  return title

    .toLowerCase()

    .replace(/[^a-z0-9\s]/g, '')

    .split(/\s+/)

    .filter(word =>
      word.length > 2
    );
}

/**
 * Calculate title word overlap.
 *
 * Returns 0–1.
 */
function titleOverlap(wordsA, wordsB) {

  if (
    wordsA.length === 0 ||
    wordsB.length === 0
  ) {
    return 0;
  }

  const setA =
    new Set(wordsA);

  const setB =
    new Set(wordsB);

  let overlap = 0;

  for (const word of setA) {

    if (setB.has(word)) {
      overlap++;
    }
  }

  const minLen =
    Math.min(
      setA.size,
      setB.size
    );

  return minLen > 0
    ? overlap / minLen
    : 0;
}

/* ─────────────────────────────────────────────────────────────
   HTML CLEANUP
   ───────────────────────────────────────────────────────────── */

/**
 * Strip HTML from RSS descriptions.
 */
function stripHtml(str) {

  return String(str)

    .replace(/<[^>]*>/g, '')

    .replace(/&nbsp;/gi, ' ')

    .replace(/&amp;/gi, '&')

    .replace(/&quot;/gi, '"')

    .replace(/&#39;/gi, "'")

    .replace(/\s+/g, ' ')

    .trim();
}

/* ─────────────────────────────────────────────────────────────
   EXPORTS
   ───────────────────────────────────────────────────────────── */

module.exports = {
  fetchNews,
  RSS_FEEDS
};