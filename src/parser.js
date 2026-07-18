/**
 * Shared parsing logic for turning a line of text from a school supply list
 * into an Amazon search link. Loaded as a plain script (no ES modules) so it
 * can be shared, unmodified, between the content script and the popup.
 *
 * Exposes `self.SupplyParser` (works as `window.SupplyParser` in both the
 * content script world and the popup page).
 */
(function (root) {
  "use strict";

  // Longer/more specific phrases must come before shorter ones they contain
  // (e.g. "colored pencil" before "pencil") since matching picks the first hit.
  const KEYWORDS = [
    "colored pencil", "colored pencils",
    "pencil pouch", "pencil case", "pencil box", "pencil bag", "pencil sharpener",
    "pencil", "pencils", "ticonderoga",
    "crayon", "crayons", "crayola",
    "dry erase marker", "dry-erase marker", "expo marker", "whiteboard marker",
    "marker", "markers",
    "glue stick", "glue sticks", "glue bottle", "liquid glue", "glue",
    "scissors", "fiskars",
    "two-pocket folder", "pocket folder", "folder", "folders",
    "composition notebook", "composition book", "spiral notebook",
    "spiral-bound notebook", "notebook", "notebooks",
    "three-ring binder", "3-ring binder", "1-inch binder", "1.5-inch binder",
    "2-inch binder", "binder", "binders",
    "backpack", "book bag",
    "highlighter", "highlighters",
    "pink eraser", "cap eraser", "eraser", "erasers",
    "ballpoint pen", "pen", "pens",
    "loose leaf paper", "loose-leaf paper", "notebook paper", "filler paper",
    "graph paper", "construction paper",
    "index card", "index cards",
    "sticky note", "sticky notes", "post-it note", "post-it notes", "post-it",
    "tissue", "tissues", "kleenex",
    "paper towel", "paper towels",
    "hand sanitizer",
    "disinfecting wipe", "disinfecting wipes", "clorox wipe", "clorox wipes",
    "antibacterial wipe", "antibacterial wipes",
    "gallon bag", "gallon bags", "quart bag", "quart bags",
    "sandwich bag", "sandwich bags", "freezer bag", "freezer bags", "ziploc",
    "headphone", "headphones", "earbud", "earbuds", "ear buds",
    "scientific calculator", "graphing calculator", "calculator",
    "dry erase board", "dry-erase board", "whiteboard",
    "water bottle", "water bottles",
    "lunch box", "lunchbox",
    "watercolor paint", "watercolors", "watercolor", "tempera paint", "paint",
    "painter's tape", "masking tape", "scotch tape", "tape",
    "stapler", "staples",
    "clipboard",
    "page protector", "page protectors", "sheet protector", "sheet protectors",
    "divider", "dividers",
    "book cover", "book covers",
    "ruler", "rulers",
    "art smock",
    "flash cards", "flashcards",
    "composition paper",
  ];

  // Sort once, longest phrase first, so specific matches win over generic ones.
  const SORTED_KEYWORDS = KEYWORDS.slice().sort((a, b) => b.length - a.length);

  // Escape a keyword for safe use inside a RegExp.
  function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  const KEYWORD_PATTERN = new RegExp(
    "\\b(" + SORTED_KEYWORDS.map(escapeRegExp).join("|") + ")\\b",
    "i"
  );

  // Phrases that add noise to a search query without helping find the product.
  const NOISE_PATTERNS = [
    /\(optional\)/gi,
    /\boptional\b/gi,
    /\bper (student|child|pupil)\b/gi,
    /\ball students\b/gi,
    /\bplease label( it)?( with (his\/her |child'?s |student'?s )?name)?\b/gi,
    /\blabel(?:ed)? with name\b/gi,
    /\bwith (?:child'?s |student'?s )?name\b/gi,
    /\bno substitutions?\b/gi,
    /\brequired\b/gi,
    /\bplease\b/gi,
    /\bbring to (class|school)\b/gi,
    /\bdue by\b/gi,
    /\bfor (boys|girls)\b/gi,
  ];

  const LEADING_BULLET = /^\s*(?:[-•●▪◦*]|\d+[.)]|\[\s?\])\s*/;

  function stripNoise(text) {
    let out = text;
    for (const re of NOISE_PATTERNS) out = out.replace(re, " ");
    return out.replace(/\s{2,}/g, " ").trim();
  }

  /**
   * Does this line of text look like a single school-supply-list item?
   * Returns { keyword } on match, or null.
   */
  function matchSupplyItem(rawText) {
    if (!rawText) return null;
    const text = rawText.replace(LEADING_BULLET, "").trim();
    if (text.length < 3 || text.length > 200) return null;

    const match = KEYWORD_PATTERN.exec(text);
    if (!match) return null;

    return { keyword: match[1].toLowerCase(), cleanedText: text };
  }

  /**
   * Build a concise Amazon search query from a matched line, keeping the
   * keyword plus nearby quantity/size/brand cues and dropping instructional
   * filler ("optional", "per student", ...).
   */
  function buildSearchQuery(cleanedText, keyword) {
    const stripped = stripNoise(cleanedText)
      .replace(/[():]/g, " ")
      .replace(/\s{2,}/g, " ")
      .trim();

    const words = stripped.split(/\s+/).filter((w) => /[a-zA-Z0-9]/.test(w));
    const MAX_WORDS = 10;
    if (words.length <= MAX_WORDS) {
      return words.join(" ");
    }

    // Line is long (e.g. a full sentence) — keep a window of words centered
    // on the keyword so the query stays focused on the product itself.
    const lowerWords = words.map((w) => w.toLowerCase());
    const keywordFirstWord = keyword.split(" ")[0];
    let idx = lowerWords.findIndex((w) => w.includes(keywordFirstWord));
    if (idx === -1) idx = 0;

    const half = Math.floor(MAX_WORDS / 2);
    let start = Math.max(0, idx - half);
    let end = Math.min(words.length, start + MAX_WORDS);
    start = Math.max(0, end - MAX_WORDS);

    return words.slice(start, end).join(" ");
  }

  function buildAmazonSearchUrl(query, affiliateTag) {
    const params = new URLSearchParams({ k: query });
    if (affiliateTag) params.set("tag", affiliateTag);
    return "https://www.amazon.com/s?" + params.toString();
  }

  root.SupplyParser = {
    matchSupplyItem,
    buildSearchQuery,
    buildAmazonSearchUrl,
  };
})(typeof self !== "undefined" ? self : this);
