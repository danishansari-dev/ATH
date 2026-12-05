"use strict";
(() => {
  // src/engine/category-detector.ts
  var ALL_CATEGORIES = [
    "news",
    "blog",
    "education",
    "tutorial",
    "documentation",
    "ecommerce",
    "comparison",
    "wiki",
    "government",
    "finance",
    "jobs",
    "forum",
    "social",
    "recipe",
    "research",
    "reviews"
  ];
  function addScore(map, signals, category, points, reason) {
    map.set(category, (map.get(category) ?? 0) + points);
    signals.push(`${category}:${reason}`);
  }
  function detectPageCategory(meta, blocks) {
    const scores = /* @__PURE__ */ new Map();
    for (const cat of ALL_CATEGORIES) scores.set(cat, 0);
    const matchedSignals = [];
    const schemaJoined = meta.schemaTypes.join(" ").toLowerCase();
    const urlJoined = `${meta.hostname}${meta.pathname}`.toLowerCase();
    const titleHead = `${meta.title} ${meta.h1} ${meta.description}`.toLowerCase();
    const sampleText = blocks.slice(0, 40).map((b) => `${b.headingContext} ${b.text}`).join(" ").toLowerCase();
    if (/newsarticle|reportagenewsarticle/.test(schemaJoined)) {
      addScore(scores, matchedSignals, "news", 0.72, "schema:NewsArticle");
    }
    if (/blogposting/.test(schemaJoined)) {
      addScore(scores, matchedSignals, "blog", 0.65, "schema:BlogPosting");
    }
    if (/techarticle|apireference|softwareapplication/.test(schemaJoined)) {
      addScore(scores, matchedSignals, "documentation", 0.6, "schema:TechArticle");
    }
    if (/howto/.test(schemaJoined)) {
      addScore(scores, matchedSignals, "tutorial", 0.65, "schema:HowTo");
    }
    if (/course|learningresource|educational/.test(schemaJoined)) {
      addScore(scores, matchedSignals, "education", 0.65, "schema:LearningResource");
    }
    if (/product|offer/.test(schemaJoined)) {
      addScore(scores, matchedSignals, "ecommerce", 0.72, "schema:Product");
    }
    if (/jobposting/.test(schemaJoined)) {
      addScore(scores, matchedSignals, "jobs", 0.8, "schema:JobPosting");
    }
    if (/recipe/.test(schemaJoined)) {
      addScore(scores, matchedSignals, "recipe", 0.82, "schema:Recipe");
    }
    if (/scholarlyarticle|medicalscholarlyarticle/.test(schemaJoined)) {
      addScore(scores, matchedSignals, "research", 0.75, "schema:ScholarlyArticle");
    }
    if (/discussionforumposting|qapage|question|answer/.test(schemaJoined)) {
      addScore(scores, matchedSignals, "forum", 0.72, "schema:ForumOrQA");
    }
    if (/socialmediaposting/.test(schemaJoined)) {
      addScore(scores, matchedSignals, "social", 0.72, "schema:SocialPost");
    }
    if (/review|aggregaterating/.test(schemaJoined)) {
      addScore(scores, matchedSignals, "reviews", 0.6, "schema:Review");
    }
    if (/governmentservice/.test(schemaJoined)) {
      addScore(scores, matchedSignals, "government", 0.78, "schema:GovernmentService");
    }
    if (meta.ogType === "article") {
      addScore(scores, matchedSignals, "news", 0.16, "og:article");
      addScore(scores, matchedSignals, "blog", 0.18, "og:article");
    } else if (meta.ogType === "product") {
      addScore(scores, matchedSignals, "ecommerce", 0.45, "og:product");
    }
    if (/(wikipedia|wikimedia|wiktionary|britannica|fandom)\.org|\/wiki\//.test(urlJoined)) {
      addScore(scores, matchedSignals, "wiki", 0.68, "url:wiki");
    }
    if (/\.gov(\.[a-z]{2})?(\/|$)|\.mil(\/|$)/.test(urlJoined)) {
      addScore(scores, matchedSignals, "government", 0.74, "url:gov");
    }
    if (/\.edu(\.[a-z]{2})?(\/|$)|coursera|khanacademy|edx|ocw\./.test(urlJoined)) {
      addScore(scores, matchedSignals, "education", 0.45, "url:edu");
    }
    if (/arxiv\.org|scholar\.google|pubmed|ncbi\.nlm|sciencedirect|acm\.org|ieee\.org|springer|nature\.com\/articles/.test(urlJoined)) {
      addScore(scores, matchedSignals, "research", 0.56, "url:academic");
    }
    if (/\/docs\/|\/documentation\/|\/api\/|\/reference\/|readthedocs|developer\.|devdocs/.test(urlJoined)) {
      addScore(scores, matchedSignals, "documentation", 0.52, "url:docs");
    }
    if (/\/tutorial|\/guide|\/how-to|\/quickstart|\/getting-started/.test(urlJoined)) {
      addScore(scores, matchedSignals, "tutorial", 0.42, "url:tutorial");
    }
    if (/\/blog\/|medium\.com|substack\.com|dev\.to|hashnode/.test(urlJoined)) {
      addScore(scores, matchedSignals, "blog", 0.44, "url:blog");
    }
    if (/\/jobs\/|\/careers\/|\/job\/|greenhouse\.io|lever\.co|linkedin\.com\/jobs|indeed\.com/.test(urlJoined)) {
      addScore(scores, matchedSignals, "jobs", 0.52, "url:jobs");
    }
    if (/\/dp\/|\/product\/|\/shop\/|\/store\/|amazon\.|ebay\.|bestbuy\.|walmart\./.test(urlJoined)) {
      addScore(scores, matchedSignals, "ecommerce", 0.46, "url:shop");
    }
    if (/reddit\.com|stackoverflow\.com|stackexchange\.com|news\.ycombinator\.com|discourse|\/forum|\/questions\//.test(urlJoined)) {
      addScore(scores, matchedSignals, "forum", 0.56, "url:forum");
    }
    if (/x\.com|twitter\.com|mastodon|bsky\.app|threads\.net|linkedin\.com\/feed/.test(urlJoined)) {
      addScore(scores, matchedSignals, "social", 0.56, "url:social");
    }
    if (/\/recipe|allrecipes|seriouseats|bonappetit|foodnetwork/.test(urlJoined)) {
      addScore(scores, matchedSignals, "recipe", 0.48, "url:recipe");
    }
    if (/\/news\/|reuters\.|apnews\.|bbc\.|nytimes\.|theguardian\.|bloomberg\./.test(urlJoined)) {
      addScore(scores, matchedSignals, "news", 0.46, "url:news");
    }
    if (/tripadvisor|yelp|booking\.com|wirecutter|rtings|\/reviews?\/|\/best-/.test(urlJoined)) {
      addScore(scores, matchedSignals, "reviews", 0.44, "url:reviews");
    }
    if (/sec\.gov|investopedia|morningstar|nerdwallet|\/finance|\/investor|\/pricing|\/fees/.test(urlJoined)) {
      addScore(scores, matchedSignals, "finance", 0.44, "url:finance");
    }
    if (meta.citationMetaCount >= 2) {
      addScore(scores, matchedSignals, "research", 0.52, "meta:citation");
    }
    if (meta.preCodeCount >= 1) {
      addScore(scores, matchedSignals, "documentation", 0.24, "dom:code-blocks");
      addScore(scores, matchedSignals, "tutorial", 0.22, "dom:code-blocks");
    }
    if (meta.tableCount >= 1 && /\b(vs\.?|comparison|compare|spec|benchmark|winner)\b/i.test(`${titleHead} ${sampleText}`)) {
      addScore(scores, matchedSignals, "comparison", 0.44, "dom:comparison-table");
    }
    if (meta.feedContainerCount >= 1) {
      addScore(scores, matchedSignals, "social", 0.36, "dom:feed");
    }
    const countMatches = (re) => (sampleText.match(re) ?? []).length;
    if (/\b(how to|step \d|tutorial|walkthrough|quickstart)\b/i.test(titleHead) || countMatches(/\b(step \d|prerequisite|first,|next,|finally,)\b/gi) >= 2) {
      addScore(scores, matchedSignals, "tutorial", 0.34, "lex:tutorial-steps");
    }
    if (countMatches(/\b(api|endpoint|parameter|argument|deprecated|sdk|npm|pip|cli|config|middleware|returns)\b/gi) >= 3) {
      addScore(scores, matchedSignals, "documentation", 0.34, "lex:docs-terms");
    }
    if (countMatches(/\b(add to cart|free shipping|in stock|warranty|returns|discount|save \d+%|\$\d+(\.\d{2})?)\b/gi) >= 2) {
      addScore(scores, matchedSignals, "ecommerce", 0.35, "lex:commerce");
    }
    if (/\b(vs\.?|versus|comparison|best .+ of 20\d\d|top \d+)\b/i.test(titleHead) || countMatches(/\b(winner|runner-up|pros|cons|compared to|trade-?off)\b/gi) >= 2) {
      addScore(scores, matchedSignals, "comparison", 0.38, "lex:comparison");
    }
    if (countMatches(/\b(pros|cons|verdict|rating|\d(\.\d)?\/5|out of 10|hotel|flight|itinerary|traveler)\b/gi) >= 2) {
      addScore(scores, matchedSignals, "reviews", 0.36, "lex:reviews");
    }
    if (countMatches(/\b(salary|compensation|qualifications|responsibilities|apply|remote|benefits|experience|years of)\b/gi) >= 3) {
      addScore(scores, matchedSignals, "jobs", 0.38, "lex:jobs");
    }
    if (countMatches(/\b(apr|apy|dividend|interest rate|annual fee|disclosure|expense ratio|ebitda|revenue|quarter|guidance|fiduciary|risk)\b/gi) >= 3) {
      addScore(scores, matchedSignals, "finance", 0.44, "lex:finance");
    }
    if (countMatches(/\b(abstract|methodology|hypothesis|et al\.|p\s*[<≤=]\s*0\.\d|dataset|statistically significant|conclusion)\b/gi) >= 2) {
      addScore(scores, matchedSignals, "research", 0.42, "lex:research");
    }
    if (countMatches(/\b(is defined as|refers to|chapter|lesson|quiz|theorem|formula|concept|learning objective)\b/gi) >= 2) {
      addScore(scores, matchedSignals, "education", 0.35, "lex:education");
    }
    if (countMatches(/\b(eligibility|eligible|deadline|statute|regulation|agency|department of|public notice|application fee)\b/gi) >= 2) {
      addScore(scores, matchedSignals, "government", 0.36, "lex:government");
    }
    if (countMatches(/\b(prep time|cook time|servings|ingredients|preheat|tablespoon|teaspoon|simmer|bake at)\b/gi) >= 3) {
      addScore(scores, matchedSignals, "recipe", 0.48, "lex:recipe");
    }
    if (countMatches(/\b(accepted answer|upvotes?|reputation|op\b|reply|thread|edited \d+)\b/gi) >= 2) {
      addScore(scores, matchedSignals, "forum", 0.32, "lex:forum");
    }
    if (countMatches(/\b(reported|officials said|according to|spokesperson|announced today|statement|press release)\b/gi) >= 2) {
      addScore(scores, matchedSignals, "news", 0.3, "lex:news");
    }
    const ranked = [];
    for (const [category, raw] of scores.entries()) {
      if (raw > 0.08) {
        ranked.push({ category, confidence: Number(raw.toFixed(3)) });
      }
    }
    ranked.sort((a, b) => b.confidence - a.confidence);
    if (ranked.length === 0) {
      return {
        primary: "general",
        scores: [{ category: "general", confidence: 1 }],
        matchedSignals: ["default:general"]
      };
    }
    const maxRaw = Math.max(0.65, ranked[0].confidence);
    const normalized = ranked.slice(0, 4).map((entry) => ({
      category: entry.category,
      confidence: Number(Math.min(1, entry.confidence / maxRaw).toFixed(3))
    }));
    return {
      primary: normalized[0].category,
      scores: normalized,
      matchedSignals: matchedSignals.slice(0, 12)
    };
  }

  // src/engine/dom-extractor.ts
  var SKIP_SUBTREE_TAGS = /* @__PURE__ */ new Set([
    "SCRIPT",
    "STYLE",
    "NOSCRIPT",
    "SVG",
    "CANVAS",
    "TEMPLATE",
    "IFRAME",
    "OBJECT",
    "EMBED",
    "VIDEO",
    "AUDIO",
    "PICTURE",
    "MAP",
    "SELECT",
    "OPTION",
    "DATALIST",
    "INPUT",
    "TEXTAREA",
    "BUTTON",
    "MENU",
    "METER",
    "PROGRESS",
    "NAV",
    "FOOTER",
    "HEADER"
  ]);
  var INTERACTIVE_SKIP_TAGS = /* @__PURE__ */ new Set([
    "BUTTON",
    "INPUT",
    "SELECT",
    "TEXTAREA",
    "OPTION",
    "LABEL",
    "IMG",
    "SVG",
    "SCRIPT",
    "STYLE",
    "NOSCRIPT"
  ]);
  var BLOCK_CONTAINER_TAGS = /* @__PURE__ */ new Set([
    "P",
    "LI",
    "BLOCKQUOTE",
    "H1",
    "H2",
    "H3",
    "H4",
    "H5",
    "H6",
    "DT",
    "DD",
    "TR",
    "FIGCAPTION",
    "SUMMARY"
  ]);
  var BOILERPLATE_CLASS_RE = /\b(cookie|gdpr|consent|newsletter|subscribe|promo|advert|ad-slot|adsense|breadcrumb|pagination|pager|share-bar|social-share|related-links|related-posts|footer|navbar|nav-menu|sidebar|sidenav|side-nav|left-rail|right-rail|modal|popup|dialog|toc|toc-list|vector-toc|table-of-contents|vector-appearance|vector-menu|vector-dropdown|vector-page-toolbar|vector-pinnable|vector-sticky-header|mw-portlet|mw-editsection|mw-jump-link|catlinks|navbox|infobox-image|cdx-radio|cdx-checkbox|cdx-menu|dropdown-menu|toolbar|menubar|sr-only|visually-hidden|skip-link|mw-references|reflist)\b/i;
  var PRUNED_ARIA_ROLES = /* @__PURE__ */ new Set([
    "navigation",
    "banner",
    "contentinfo",
    "dialog",
    "alertdialog",
    "menu",
    "menubar",
    "menuitem",
    "menuitemcheckbox",
    "menuitemradio",
    "tablist",
    "tab",
    "tree",
    "treeitem",
    "toolbar",
    "complementary",
    "search",
    "listbox",
    "radiogroup",
    "combobox"
  ]);
  var POSITIVE_CONTENT_RE = /\b(article|post-content|entry-content|story-body|main-content|content-body|markdown-body|prose|callout|admonition|warning|notice|alert|tip|product|price|offer|spec|job|salary|qualification|recipe|ingredient|instruction|abstract|verdict|pros|cons|review|answer|comment-body|thread)\b/i;
  var CALLOUT_RE = /\b(callout|admonition|warning|caution|danger|alert|notice|note|tip|important|verdict|tldr|summary-box|key-takeaway)\b/i;
  var PRODUCT_OR_JOB_CARD_RE = /\b(product|buy-box|pricing|price-box|offer|salary|compensation|job-meta|spec|ingredients|recipe-meta|review-verdict|pros-cons)\b/i;
  function parseBackgroundLuminance(cssColor) {
    const match = cssColor.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/i);
    if (!match) return null;
    const alpha = match[4] !== void 0 ? Number.parseFloat(match[4]) : 1;
    if (Number.isFinite(alpha) && alpha < 0.15) return null;
    const r = Number(match[1]) / 255;
    const g = Number(match[2]) / 255;
    const b = Number(match[3]) / 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  var INLINE_SKIP_VISIBILITY_TAGS = /* @__PURE__ */ new Set([
    "SPAN",
    "A",
    "STRONG",
    "EM",
    "B",
    "I",
    "U",
    "S",
    "CODE",
    "SMALL",
    "ABBR",
    "TIME",
    "SUP",
    "SUB",
    "FONT",
    "MARK",
    "BR",
    "WBR"
  ]);
  function isElementVisible(el, doc) {
    if (el.hasAttribute("hidden") || el.hasAttribute("inert")) return false;
    if (el.getAttribute("aria-hidden") === "true") return false;
    const htmlEl = el;
    if (htmlEl.style) {
      if (htmlEl.style.display === "none" || htmlEl.style.visibility === "hidden" || htmlEl.style.opacity === "0") {
        return false;
      }
    }
    if (INLINE_SKIP_VISIBILITY_TAGS.has(el.tagName.toUpperCase())) {
      return true;
    }
    const maybeCheck = el.checkVisibility;
    if (typeof maybeCheck === "function") {
      try {
        return maybeCheck.call(el, { checkOpacity: false, checkVisibilityCSS: true });
      } catch {
      }
    }
    const win = doc.defaultView;
    if (win && typeof win.getComputedStyle === "function" && (el.hasAttribute("style") || doc.styleSheets.length > 0)) {
      const style = win.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
        return false;
      }
    }
    return true;
  }
  function shouldPruneSubtree(el, doc) {
    if (el.id === "ath-extension-root" || el.classList?.contains("ath-ignore")) {
      return true;
    }
    const tag = el.tagName.toUpperCase();
    if (SKIP_SUBTREE_TAGS.has(tag)) {
      if (tag === "HEADER" && el.closest("article") && el.querySelector("h1")) {
        return false;
      }
      return true;
    }
    if (!isElementVisible(el, doc)) {
      return true;
    }
    const roleAttr = (el.getAttribute("role") ?? "").toLowerCase();
    if (PRUNED_ARIA_ROLES.has(roleAttr)) {
      return true;
    }
    if (tag === "BODY" || tag === "HTML") {
      return false;
    }
    const descriptor = `${el.id} ${typeof el.className === "string" ? el.className : ""}`;
    if (tag === "ASIDE" && !POSITIVE_CONTENT_RE.test(descriptor)) {
      return true;
    }
    if (BOILERPLATE_CLASS_RE.test(descriptor) && !POSITIVE_CONTENT_RE.test(descriptor)) {
      if (tag === "MAT-SIDENAV-CONTENT" || /\bmat-sidenav-content\b/i.test(descriptor)) {
        return false;
      }
      if (el.querySelector('main, article, [role="main"]')) {
        return false;
      }
      return true;
    }
    return false;
  }
  function hasPrunedAncestor(el, doc) {
    let cur = el;
    while (cur && cur !== doc.body && cur !== doc.documentElement) {
      if (shouldPruneSubtree(cur, doc)) {
        return true;
      }
      cur = cur.parentElement;
    }
    return false;
  }
  function resolveSurfaceTheme(el, doc, cache) {
    const cached = cache.get(el);
    if (cached) return cached;
    const win = doc.defaultView;
    if (!win || typeof win.getComputedStyle !== "function") {
      return "light";
    }
    if (!el.hasAttribute("style") && doc.styleSheets.length === 0) {
      cache.set(el, "light");
      return "light";
    }
    const visited = [];
    let cur = el;
    let depth = 0;
    let resolved = "light";
    while (cur && depth < 5) {
      const cachedParent = cache.get(cur);
      if (cachedParent) {
        resolved = cachedParent;
        break;
      }
      visited.push(cur);
      const bg = win.getComputedStyle(cur).backgroundColor;
      const lum = parseBackgroundLuminance(bg);
      if (lum !== null) {
        resolved = lum < 0.42 ? "dark" : "light";
        break;
      }
      cur = cur.parentElement;
      depth += 1;
    }
    if (cur === null || depth >= 5) {
      const bodyCached = doc.body ? cache.get(doc.body) : void 0;
      if (bodyCached) {
        resolved = bodyCached;
      } else if (doc.body) {
        const bodyLum = parseBackgroundLuminance(win.getComputedStyle(doc.body).backgroundColor);
        resolved = bodyLum !== null && bodyLum < 0.42 ? "dark" : "light";
        cache.set(doc.body, resolved);
      }
    }
    for (const node of visited) {
      cache.set(node, resolved);
    }
    return resolved;
  }
  function computeFingerprint(input) {
    let hash = 2166136261;
    for (let i = 0; i < input.length; i++) {
      hash ^= input.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16);
  }
  function isExcludedInlineText(textNode, blockRoot) {
    let cur = textNode.parentElement;
    let insideLink = false;
    while (cur && cur !== blockRoot) {
      const tag = cur.tagName.toUpperCase();
      if (INTERACTIVE_SKIP_TAGS.has(tag)) {
        return { skip: true, insideLink };
      }
      if (cur.hasAttribute("hidden") || cur.getAttribute("aria-hidden") === "true") {
        return { skip: true, insideLink };
      }
      const roleAttr = (cur.getAttribute("role") ?? "").toLowerCase();
      if (roleAttr === "button" || roleAttr === "menuitem") {
        return { skip: true, insideLink };
      }
      const cls = typeof cur.className === "string" ? cur.className : "";
      if (/\b(mw-editsection|reference|copy-code|badge-ignore|ath-ignore)\b/i.test(cls)) {
        return { skip: true, insideLink };
      }
      if (tag === "SUP" && /^\s*\[[\d\w,\s-]+\]\s*$/.test(textNode.data)) {
        return { skip: true, insideLink };
      }
      if (tag === "A") {
        insideLink = true;
      }
      cur = cur.parentElement;
    }
    if (blockRoot.tagName.toUpperCase() === "A") {
      insideLink = true;
    }
    return { skip: false, insideLink };
  }
  function collectBlockTextRuns(blockEl, doc) {
    const walker = doc.createTreeWalker(
      blockEl,
      4
      /* NodeFilter.SHOW_TEXT */
    );
    const rawSegments = [];
    let currentNode = walker.nextNode();
    let lastWasSpace = true;
    while (currentNode) {
      const textNode = currentNode;
      const data = textNode.data;
      if (data.length > 0) {
        const { skip, insideLink } = isExcludedInlineText(textNode, blockEl);
        if (!skip) {
          let i = 0;
          while (i < data.length) {
            const ch = data[i];
            const isWs = ch === " " || ch === "\n" || ch === "\r" || ch === "	" || ch === "\f";
            if (isWs) {
              let j = i + 1;
              while (j < data.length && /\s/.test(data[j])) {
                j += 1;
              }
              if (!lastWasSpace) {
                rawSegments.push({
                  node: textNode,
                  startOffset: i,
                  endOffset: i + 1,
                  chunk: " ",
                  insideLink,
                  isSpace: true
                });
                lastWasSpace = true;
              }
              i = j;
            } else {
              let j = i + 1;
              while (j < data.length && !/\s/.test(data[j])) {
                j += 1;
              }
              rawSegments.push({
                node: textNode,
                startOffset: i,
                endOffset: j,
                chunk: data.slice(i, j),
                insideLink,
                isSpace: false
              });
              lastWasSpace = false;
              i = j;
            }
          }
        }
      }
      currentNode = walker.nextNode();
    }
    while (rawSegments.length > 0 && rawSegments[rawSegments.length - 1].isSpace) {
      rawSegments.pop();
    }
    let text = "";
    let linkChars = 0;
    const runs = [];
    for (const seg of rawSegments) {
      const textStart = text.length;
      text += seg.chunk;
      const textEnd = text.length;
      if (!seg.isSpace && seg.insideLink) {
        linkChars += seg.chunk.length;
      }
      const prev = runs[runs.length - 1];
      if (prev && prev.node === seg.node && prev.endOffset === seg.startOffset && prev.insideLink === seg.insideLink) {
        prev.endOffset = seg.endOffset;
        prev.textEnd = textEnd;
      } else {
        runs.push({
          node: seg.node,
          startOffset: seg.startOffset,
          endOffset: seg.endOffset,
          textStart,
          textEnd,
          insideLink: seg.insideLink
        });
      }
    }
    const nonSpaceLen = Math.max(1, text.replace(/\s+/g, "").length);
    const linkDensity = Math.min(1, linkChars / nonSpaceLen);
    return { text, runs, linkDensity };
  }
  var NON_LEAF_CHILD_TAGS = /* @__PURE__ */ new Set([
    "DIV",
    "SECTION",
    "ARTICLE",
    "MAIN",
    "ASIDE",
    "NAV",
    "HEADER",
    "FOOTER",
    "UL",
    "OL",
    "DL",
    "TABLE",
    "PRE",
    "FORM",
    "FIELDSET",
    "FIGURE",
    "DETAILS",
    "DIALOG",
    "HR"
  ]);
  function isLeafTextContainer(el) {
    const tag = el.tagName.toUpperCase();
    if (tag !== "DIV" && tag !== "SECTION" && tag !== "ARTICLE" && tag !== "DD" && tag !== "ASIDE") {
      return false;
    }
    if (!el.firstChild) {
      return false;
    }
    const childCount = el.children.length;
    for (let i = 0; i < childCount; i++) {
      const childTag = el.children[i].tagName.toUpperCase();
      if (BLOCK_CONTAINER_TAGS.has(childTag) || NON_LEAF_CHILD_TAGS.has(childTag)) {
        return false;
      }
    }
    if ((el.textContent?.trim().length ?? 0) < 18) {
      return false;
    }
    if (childCount > 0 && el.querySelector(
      'input, select, textarea, [role="radio"], [role="checkbox"], [role="menuitem"], [role="tab"]'
    )) {
      return false;
    }
    return true;
  }
  function inferBlockRole(el) {
    const tag = el.tagName.toUpperCase();
    const hints = [];
    const descriptor = `${el.id} ${typeof el.className === "string" ? el.className : ""}`;
    const parentDesc = el.parentElement ? `${el.parentElement.id} ${typeof el.parentElement.className === "string" ? el.parentElement.className : ""}` : "";
    const combinedDesc = `${descriptor} ${parentDesc}`;
    if (/^H[1-6]$/.test(tag)) return { role: "heading", hints };
    if (tag === "BLOCKQUOTE") return { role: "blockquote", hints: ["quote"] };
    if (tag === "DT" || tag === "DD") return { role: "definition", hints: ["definition-list"] };
    if (tag === "TR") return { role: "tableRow", hints: ["table-row"] };
    if (tag === "FIGCAPTION") return { role: "caption", hints: ["caption"] };
    if (CALLOUT_RE.test(combinedDesc) || el.getAttribute("role") === "alert" || el.getAttribute("role") === "note") {
      hints.push("callout");
      return { role: "callout", hints };
    }
    if (PRODUCT_OR_JOB_CARD_RE.test(combinedDesc)) {
      hints.push("structured-card");
      return { role: "productCard", hints };
    }
    if (/\b(accepted-answer|top-comment|comment-body|forum-post|answer)\b/i.test(combinedDesc)) {
      hints.push("forum-post");
      if (/\baccepted\b/i.test(combinedDesc)) hints.push("accepted-answer");
      return { role: "forumPost", hints };
    }
    if (tag === "LI") return { role: "listItem", hints: ["list-item"] };
    return { role: "paragraph", hints };
  }
  function extractPageMetadata(doc) {
    const url = doc.location?.href ?? "";
    let hostname = "";
    let pathname = "";
    try {
      const parsed = new URL(url);
      hostname = parsed.hostname.toLowerCase();
      pathname = parsed.pathname.toLowerCase();
    } catch {
    }
    const metaContent = (selector) => doc.querySelector(selector)?.getAttribute("content")?.trim() ?? "";
    const schemaTypes = [];
    const jsonLdScripts = doc.querySelectorAll('script[type="application/ld+json"]');
    for (let i = 0; i < Math.min(jsonLdScripts.length, 12); i++) {
      const raw = jsonLdScripts[i].textContent?.trim();
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw);
        const collectTypes = (node, depth) => {
          if (!node || depth > 4) return;
          if (Array.isArray(node)) {
            for (const item of node) collectTypes(item, depth + 1);
            return;
          }
          if (typeof node === "object") {
            const obj = node;
            const typeVal = obj["@type"];
            if (typeof typeVal === "string") {
              schemaTypes.push(typeVal);
            } else if (Array.isArray(typeVal)) {
              for (const entry of typeVal) {
                if (typeof entry === "string") schemaTypes.push(entry);
              }
            }
            if (obj["@graph"]) collectTypes(obj["@graph"], depth + 1);
            if (obj.mainEntity) collectTypes(obj.mainEntity, depth + 1);
            if (obj.offers) collectTypes(obj.offers, depth + 1);
          }
        };
        collectTypes(parsed, 0);
      } catch {
      }
    }
    const h1Text = doc.querySelector("h1")?.textContent?.replace(/\s+/g, " ").trim() ?? "";
    return {
      url,
      hostname,
      pathname,
      title: doc.title?.replace(/\s+/g, " ").trim() ?? "",
      h1: h1Text,
      description: metaContent('meta[name="description"]') || metaContent('meta[property="og:description"]'),
      ogType: metaContent('meta[property="og:type"]').toLowerCase(),
      siteName: metaContent('meta[property="og:site_name"]'),
      schemaTypes: Array.from(new Set(schemaTypes)),
      citationMetaCount: doc.querySelectorAll('meta[name^="citation_"]').length,
      preCodeCount: doc.querySelectorAll("pre").length,
      tableCount: doc.querySelectorAll("table").length,
      feedContainerCount: doc.querySelectorAll('[role="feed"], [data-testid="tweet"], .feed').length
    };
  }
  function detectMainContainers(blocks, doc) {
    const containerScores = /* @__PURE__ */ new Map();
    const explicitMain = /* @__PURE__ */ new Set();
    for (const selector of ["main", "article", '[role="main"]', "#mw-content-text"]) {
      const found = doc.querySelectorAll(selector);
      for (let i = 0; i < found.length; i++) {
        explicitMain.add(found[i]);
      }
    }
    for (const block of blocks) {
      if (block.role === "heading" || block.text.length < 25) continue;
      const commas = (block.text.match(/,/g) ?? []).length;
      const baseScore = 1 + commas + Math.min(3, Math.floor(block.text.length / 100));
      const weighted = baseScore * (1 - block.linkDensity * 0.85);
      let parent = block.element.parentElement;
      let level = 0;
      while (parent && parent !== doc.body && level < 4) {
        const divider = level === 0 ? 1 : level + 1;
        containerScores.set(parent, (containerScores.get(parent) ?? 0) + weighted / divider);
        parent = parent.parentElement;
        level += 1;
      }
    }
    let topContainer = null;
    let topScore = 0;
    for (const [el, score] of containerScores.entries()) {
      const desc = `${el.id} ${typeof el.className === "string" ? el.className : ""}`;
      let adjusted = score;
      if (POSITIVE_CONTENT_RE.test(desc)) adjusted *= 1.25;
      if (BOILERPLATE_CLASS_RE.test(desc)) adjusted *= 0.4;
      if (adjusted > topScore) {
        topScore = adjusted;
        topContainer = el;
      }
    }
    const winners = new Set(explicitMain);
    if (topContainer) winners.add(topContainer);
    return winners;
  }
  function extractContentBlocks(doc, options = {}) {
    const startMs = performance.now();
    const root = options.root ?? doc.body ?? doc.documentElement;
    if (!root) {
      return { blocks: [], processedNodes: 0, domTraversalMs: 0 };
    }
    if (!options.skipAncestorPrune && root !== doc.body && root !== doc.documentElement && hasPrunedAncestor(root, doc)) {
      return { blocks: [], processedNodes: 0, domTraversalMs: 0 };
    }
    const maxBlocks = options.maxBlocks ?? 1800;
    const surfaceCache = /* @__PURE__ */ new WeakMap();
    const win = doc.defaultView;
    const viewportHeight = win?.innerHeight ?? 900;
    let processedNodes = 0;
    let activeHeading = doc.querySelector("h1")?.textContent?.replace(/\s+/g, " ").trim() ?? "";
    let activeHeadingLevel = activeHeading ? 1 : 0;
    const rawBlocks = [];
    const candidateElements = [];
    const shadowRoots = [];
    const collectFromRoot = (walkRoot) => {
      const walker = doc.createTreeWalker(walkRoot, 1, {
        acceptNode(node) {
          processedNodes += 1;
          const el = node;
          if (options.skipElements?.has(el)) {
            return 2;
          }
          if (shouldPruneSubtree(el, doc)) {
            return 2;
          }
          if (el.shadowRoot) {
            shadowRoots.push(el.shadowRoot);
          }
          const tag = el.tagName.toUpperCase();
          if (BLOCK_CONTAINER_TAGS.has(tag) || isLeafTextContainer(el)) {
            return 1;
          }
          return 3;
        }
      });
      let nextEl = walker.nextNode();
      while (nextEl && candidateElements.length < maxBlocks) {
        candidateElements.push(nextEl);
        nextEl = walker.nextNode();
      }
    };
    if (root !== doc.body && root !== doc.documentElement && !shouldPruneSubtree(root, doc) && (BLOCK_CONTAINER_TAGS.has(root.tagName.toUpperCase()) || isLeafTextContainer(root))) {
      candidateElements.push(root);
    }
    collectFromRoot(root);
    for (let i = 0; i < shadowRoots.length && candidateElements.length < maxBlocks; i++) {
      collectFromRoot(shadowRoots[i]);
    }
    for (const el of candidateElements) {
      const tag = el.tagName.toUpperCase();
      const { text, runs, linkDensity } = collectBlockTextRuns(el, doc);
      if (!text) continue;
      const headingMatch = tag.match(/^H([1-6])$/);
      if (headingMatch) {
        activeHeading = text;
        activeHeadingLevel = Number(headingMatch[1]);
        continue;
      }
      const { role, hints } = inferBlockRole(el);
      const isStructuredShort = role === "productCard" || role === "definition" || role === "tableRow" || role === "callout" || /[$€£%]|\d{4}|\b(salary|price|deadline|warning|rating)\b/i.test(text);
      if (text.length < 18 && !isStructuredShort) continue;
      if (linkDensity > 0.72 && text.length < 160 && role !== "productCard") continue;
      const blockIndex = rawBlocks.length;
      const fingerprint = computeFingerprint(`${tag}|${text.slice(0, 120)}`);
      rawBlocks.push({
        id: `ath-b-${blockIndex}-${fingerprint}`,
        element: el,
        role,
        tagName: tag,
        text,
        runs,
        headingContext: activeHeading,
        headingLevel: activeHeadingLevel,
        inMainContent: false,
        linkDensity,
        isAboveFold: false,
        surfaceTheme: resolveSurfaceTheme(el, doc, surfaceCache),
        semanticHints: hints,
        blockIndex,
        totalBlocks: 0,
        fingerprint
      });
    }
    if (win && rawBlocks.length > 0 && typeof rawBlocks[0].element.getBoundingClientRect === "function") {
      for (const block of rawBlocks) {
        const rect = block.element.getBoundingClientRect();
        block.isAboveFold = rect.height > 0 && rect.top >= -40 && rect.top <= viewportHeight * 1.15;
      }
    }
    const mainContainers = detectMainContainers(rawBlocks, doc);
    const totalBlocks = rawBlocks.length;
    for (const block of rawBlocks) {
      block.totalBlocks = totalBlocks;
      let cur = block.element;
      while (cur && cur !== doc.body) {
        if (mainContainers.has(cur)) {
          block.inMainContent = true;
          break;
        }
        if (cur.parentElement) {
          cur = cur.parentElement;
        } else {
          const rootNode = cur.getRootNode?.();
          cur = rootNode && "host" in rootNode ? rootNode.host ?? null : null;
        }
      }
      if (mainContainers.size === 0) {
        block.inMainContent = true;
      }
    }
    const domTraversalMs = Number((performance.now() - startMs).toFixed(2));
    return { blocks: rawBlocks, processedNodes, domTraversalMs };
  }

  // src/shared/constants.ts
  var STORAGE_KEY_SETTINGS = "ath_extension_settings_v1";
  var SIGNAL_KEYS = [
    "semanticCentrality",
    "headingRelevance",
    "keywordImportance",
    "entityDensity",
    "numericStats",
    "datesDeadlines",
    "pricesDiscounts",
    "claimsEvidence",
    "definitions",
    "conclusionsVerdicts",
    "instructionsSteps",
    "warningsNotices",
    "prosCons",
    "structuralSalience",
    "positionSignal"
  ];
  var READING_MODE_CONFIG = {
    minimal: {
      targetRatio: 0.08,
      maxHighlights: 16,
      minScore: 0.36,
      maxConsecutiveInBlock: 1,
      supportingRatio: 0.2,
      refineLongSentences: true
    },
    balanced: {
      targetRatio: 0.16,
      maxHighlights: 34,
      minScore: 0.27,
      maxConsecutiveInBlock: 2,
      supportingRatio: 0.45,
      refineLongSentences: true
    },
    detailed: {
      targetRatio: 0.26,
      maxHighlights: 62,
      minScore: 0.2,
      maxConsecutiveInBlock: 2,
      supportingRatio: 0.55,
      refineLongSentences: false
    }
  };
  var HIGHLIGHT_PALETTES = {
    amber: {
      label: "Warm Amber",
      swatchHex: "#f59e0b",
      lightPrimaryBg: (a) => `rgba(250, 204, 21, ${a.toFixed(2)})`,
      lightSupportingBg: (a) => `rgba(253, 224, 71, ${(a * 0.62).toFixed(2)})`,
      darkPrimaryBg: (a) => `rgba(245, 158, 11, ${(a * 0.85).toFixed(2)})`,
      darkSupportingBg: (a) => `rgba(217, 119, 6, ${(a * 0.52).toFixed(2)})`,
      underlineColor: "rgba(217, 119, 6, 0.58)"
    },
    mint: {
      label: "Fresh Mint",
      swatchHex: "#10b981",
      lightPrimaryBg: (a) => `rgba(52, 211, 153, ${(a * 0.88).toFixed(2)})`,
      lightSupportingBg: (a) => `rgba(110, 231, 183, ${(a * 0.56).toFixed(2)})`,
      darkPrimaryBg: (a) => `rgba(16, 185, 129, ${(a * 0.78).toFixed(2)})`,
      darkSupportingBg: (a) => `rgba(5, 150, 105, ${(a * 0.48).toFixed(2)})`,
      underlineColor: "rgba(5, 150, 105, 0.55)"
    },
    sky: {
      label: "Clear Sky",
      swatchHex: "#0ea5e9",
      lightPrimaryBg: (a) => `rgba(56, 189, 248, ${(a * 0.86).toFixed(2)})`,
      lightSupportingBg: (a) => `rgba(125, 211, 252, ${(a * 0.55).toFixed(2)})`,
      darkPrimaryBg: (a) => `rgba(14, 165, 233, ${(a * 0.78).toFixed(2)})`,
      darkSupportingBg: (a) => `rgba(2, 132, 199, ${(a * 0.48).toFixed(2)})`,
      underlineColor: "rgba(2, 132, 199, 0.55)"
    },
    rose: {
      label: "Soft Coral",
      swatchHex: "#f43f5e",
      lightPrimaryBg: (a) => `rgba(251, 113, 133, ${(a * 0.8).toFixed(2)})`,
      lightSupportingBg: (a) => `rgba(253, 164, 175, ${(a * 0.52).toFixed(2)})`,
      darkPrimaryBg: (a) => `rgba(244, 63, 94, ${(a * 0.75).toFixed(2)})`,
      darkSupportingBg: (a) => `rgba(225, 29, 72, ${(a * 0.45).toFixed(2)})`,
      underlineColor: "rgba(225, 29, 72, 0.52)"
    },
    violet: {
      label: "Focus Violet",
      swatchHex: "#8b5cf6",
      lightPrimaryBg: (a) => `rgba(167, 139, 250, ${(a * 0.82).toFixed(2)})`,
      lightSupportingBg: (a) => `rgba(196, 181, 253, ${(a * 0.52).toFixed(2)})`,
      darkPrimaryBg: (a) => `rgba(139, 92, 246, ${(a * 0.82).toFixed(2)})`,
      darkSupportingBg: (a) => `rgba(124, 58, 237, ${(a * 0.5).toFixed(2)})`,
      underlineColor: "rgba(124, 58, 237, 0.55)"
    }
  };
  var INTENSITY_ALPHA = {
    subtle: 0.28,
    standard: 0.44,
    vivid: 0.62
  };
  function createDefaultSignalMultipliers() {
    return {
      semanticCentrality: 1,
      headingRelevance: 1,
      keywordImportance: 1,
      entityDensity: 1,
      numericStats: 1,
      datesDeadlines: 1,
      pricesDiscounts: 1,
      claimsEvidence: 1,
      definitions: 1,
      conclusionsVerdicts: 1,
      instructionsSteps: 1,
      warningsNotices: 1,
      prosCons: 1,
      structuralSalience: 1,
      positionSignal: 1
    };
  }
  var DEFAULT_LEARNING_PROFILE = {
    signalMultipliers: createDefaultSignalMultipliers(),
    categorySignalMultipliers: {},
    boostedTerms: {},
    suppressedTerms: {},
    stats: {
      usefulCount: 0,
      irrelevantCount: 0,
      missedCount: 0
    }
  };
  var DEFAULT_SETTINGS = {
    enabled: true,
    readingMode: "balanced",
    intensity: "subtle",
    color: "amber",
    pausedHosts: [],
    excludedPatterns: [],
    showFeedbackControls: true,
    learningProfile: DEFAULT_LEARNING_PROFILE
  };
  function buildProfile(overrides) {
    return {
      semanticCentrality: 0.16,
      headingRelevance: 0.12,
      keywordImportance: 0.1,
      entityDensity: 0.06,
      numericStats: 0.06,
      datesDeadlines: 0.04,
      pricesDiscounts: 0.02,
      claimsEvidence: 0.08,
      definitions: 0.05,
      conclusionsVerdicts: 0.09,
      instructionsSteps: 0.04,
      warningsNotices: 0.06,
      prosCons: 0.03,
      structuralSalience: 0.06,
      positionSignal: 0.03,
      ...overrides
    };
  }
  var CATEGORY_WEIGHT_PROFILES = {
    general: buildProfile({}),
    news: buildProfile({
      semanticCentrality: 0.18,
      headingRelevance: 0.14,
      entityDensity: 0.12,
      numericStats: 0.11,
      datesDeadlines: 0.09,
      claimsEvidence: 0.13,
      conclusionsVerdicts: 0.08,
      warningsNotices: 0.05,
      positionSignal: 0.04
    }),
    blog: buildProfile({
      semanticCentrality: 0.19,
      headingRelevance: 0.13,
      claimsEvidence: 0.14,
      conclusionsVerdicts: 0.16,
      definitions: 0.07,
      prosCons: 0.07,
      warningsNotices: 0.06,
      positionSignal: 0.02
    }),
    education: buildProfile({
      definitions: 0.22,
      semanticCentrality: 0.17,
      headingRelevance: 0.13,
      conclusionsVerdicts: 0.12,
      claimsEvidence: 0.1,
      numericStats: 0.06,
      warningsNotices: 0.06,
      structuralSalience: 0.07,
      positionSignal: 0.02
    }),
    tutorial: buildProfile({
      instructionsSteps: 0.24,
      warningsNotices: 0.17,
      headingRelevance: 0.12,
      conclusionsVerdicts: 0.1,
      definitions: 0.08,
      semanticCentrality: 0.11,
      structuralSalience: 0.09,
      positionSignal: 0.01
    }),
    documentation: buildProfile({
      warningsNotices: 0.2,
      instructionsSteps: 0.2,
      definitions: 0.14,
      entityDensity: 0.11,
      headingRelevance: 0.11,
      semanticCentrality: 0.09,
      structuralSalience: 0.09,
      positionSignal: 0.01
    }),
    ecommerce: buildProfile({
      pricesDiscounts: 0.25,
      prosCons: 0.14,
      numericStats: 0.14,
      warningsNotices: 0.11,
      conclusionsVerdicts: 0.1,
      entityDensity: 0.08,
      structuralSalience: 0.08,
      semanticCentrality: 0.06,
      positionSignal: 0.01
    }),
    comparison: buildProfile({
      conclusionsVerdicts: 0.21,
      prosCons: 0.2,
      pricesDiscounts: 0.15,
      numericStats: 0.13,
      claimsEvidence: 0.1,
      headingRelevance: 0.08,
      structuralSalience: 0.07,
      positionSignal: 0.01
    }),
    wiki: buildProfile({
      definitions: 0.21,
      semanticCentrality: 0.18,
      datesDeadlines: 0.11,
      entityDensity: 0.12,
      numericStats: 0.1,
      headingRelevance: 0.1,
      claimsEvidence: 0.09,
      positionSignal: 0.03
    }),
    government: buildProfile({
      warningsNotices: 0.2,
      datesDeadlines: 0.18,
      instructionsSteps: 0.16,
      pricesDiscounts: 0.11,
      definitions: 0.09,
      headingRelevance: 0.09,
      semanticCentrality: 0.09,
      positionSignal: 0.01
    }),
    finance: buildProfile({
      numericStats: 0.2,
      pricesDiscounts: 0.2,
      warningsNotices: 0.18,
      datesDeadlines: 0.11,
      claimsEvidence: 0.1,
      conclusionsVerdicts: 0.08,
      semanticCentrality: 0.07,
      positionSignal: 0.01
    }),
    jobs: buildProfile({
      pricesDiscounts: 0.19,
      datesDeadlines: 0.16,
      instructionsSteps: 0.14,
      warningsNotices: 0.13,
      entityDensity: 0.12,
      numericStats: 0.1,
      headingRelevance: 0.08,
      structuralSalience: 0.06,
      positionSignal: 0.01
    }),
    forum: buildProfile({
      conclusionsVerdicts: 0.19,
      instructionsSteps: 0.16,
      warningsNotices: 0.14,
      claimsEvidence: 0.14,
      structuralSalience: 0.14,
      semanticCentrality: 0.11,
      prosCons: 0.07,
      positionSignal: 0.01
    }),
    social: buildProfile({
      claimsEvidence: 0.18,
      numericStats: 0.14,
      conclusionsVerdicts: 0.14,
      entityDensity: 0.13,
      datesDeadlines: 0.1,
      semanticCentrality: 0.14,
      warningsNotices: 0.09,
      positionSignal: 0.02
    }),
    recipe: buildProfile({
      instructionsSteps: 0.25,
      numericStats: 0.21,
      warningsNotices: 0.16,
      datesDeadlines: 0.12,
      structuralSalience: 0.11,
      headingRelevance: 0.07,
      semanticCentrality: 0.05,
      positionSignal: 0.01
    }),
    research: buildProfile({
      claimsEvidence: 0.21,
      conclusionsVerdicts: 0.19,
      numericStats: 0.16,
      definitions: 0.12,
      semanticCentrality: 0.13,
      headingRelevance: 0.08,
      warningsNotices: 0.06,
      positionSignal: 0.01
    }),
    reviews: buildProfile({
      conclusionsVerdicts: 0.22,
      prosCons: 0.21,
      pricesDiscounts: 0.13,
      numericStats: 0.12,
      warningsNotices: 0.11,
      claimsEvidence: 0.09,
      semanticCentrality: 0.07,
      positionSignal: 0.01
    })
  };
  var STOPWORDS = /* @__PURE__ */ new Set([
    "a",
    "about",
    "above",
    "after",
    "again",
    "against",
    "all",
    "also",
    "am",
    "an",
    "and",
    "any",
    "are",
    "as",
    "at",
    "be",
    "because",
    "been",
    "before",
    "being",
    "below",
    "between",
    "both",
    "but",
    "by",
    "can",
    "could",
    "did",
    "do",
    "does",
    "doing",
    "down",
    "during",
    "each",
    "few",
    "for",
    "from",
    "further",
    "had",
    "has",
    "have",
    "having",
    "he",
    "her",
    "here",
    "hers",
    "herself",
    "him",
    "himself",
    "his",
    "how",
    "i",
    "if",
    "in",
    "into",
    "is",
    "it",
    "its",
    "itself",
    "just",
    "me",
    "more",
    "most",
    "my",
    "myself",
    "no",
    "nor",
    "not",
    "now",
    "of",
    "off",
    "on",
    "once",
    "only",
    "or",
    "other",
    "our",
    "ours",
    "ourselves",
    "out",
    "over",
    "own",
    "same",
    "she",
    "should",
    "so",
    "some",
    "such",
    "than",
    "that",
    "the",
    "their",
    "theirs",
    "them",
    "themselves",
    "then",
    "there",
    "these",
    "they",
    "this",
    "those",
    "through",
    "to",
    "too",
    "under",
    "until",
    "up",
    "very",
    "was",
    "we",
    "were",
    "what",
    "when",
    "where",
    "which",
    "while",
    "who",
    "whom",
    "why",
    "will",
    "with",
    "would",
    "you",
    "your",
    "yours",
    "yourself",
    "yourselves",
    "one",
    "two",
    "many",
    "well",
    "much",
    "even",
    "still",
    "get",
    "make",
    "like",
    "use",
    "using",
    "used",
    "via",
    "per",
    "etc"
  ]);

  // src/shared/storage.ts
  var memoryFallbackSettings = structuredClone(DEFAULT_SETTINGS);
  var MIN_MULTIPLIER = 0.65;
  var MAX_MULTIPLIER = 1.5;
  var MAX_TRACKED_TERMS = 120;
  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }
  function sanitizeSettings(raw) {
    if (!raw || typeof raw !== "object") {
      return structuredClone(DEFAULT_SETTINGS);
    }
    const input = raw;
    const defaults = structuredClone(DEFAULT_SETTINGS);
    const rawProfile = input.learningProfile;
    const safeMultipliers = createDefaultSignalMultipliers();
    if (rawProfile?.signalMultipliers) {
      for (const key of SIGNAL_KEYS) {
        const val = rawProfile.signalMultipliers[key];
        if (typeof val === "number" && Number.isFinite(val)) {
          safeMultipliers[key] = clamp(val, MIN_MULTIPLIER, MAX_MULTIPLIER);
        }
      }
    }
    return {
      enabled: typeof input.enabled === "boolean" ? input.enabled : defaults.enabled,
      readingMode: input.readingMode === "minimal" || input.readingMode === "balanced" || input.readingMode === "detailed" ? input.readingMode : defaults.readingMode,
      intensity: input.intensity === "subtle" || input.intensity === "standard" || input.intensity === "vivid" ? input.intensity : defaults.intensity,
      color: input.color === "amber" || input.color === "mint" || input.color === "sky" || input.color === "rose" || input.color === "violet" ? input.color : defaults.color,
      pausedHosts: Array.isArray(input.pausedHosts) ? Array.from(new Set(input.pausedHosts.filter((x) => typeof x === "string" && x.trim().length > 0))) : [],
      excludedPatterns: Array.isArray(input.excludedPatterns) ? Array.from(new Set(input.excludedPatterns.filter((x) => typeof x === "string" && x.trim().length > 0))) : [],
      showFeedbackControls: typeof input.showFeedbackControls === "boolean" ? input.showFeedbackControls : defaults.showFeedbackControls,
      learningProfile: {
        signalMultipliers: safeMultipliers,
        categorySignalMultipliers: rawProfile?.categorySignalMultipliers ?? {},
        boostedTerms: rawProfile?.boostedTerms ?? {},
        suppressedTerms: rawProfile?.suppressedTerms ?? {},
        stats: {
          usefulCount: rawProfile?.stats?.usefulCount ?? 0,
          irrelevantCount: rawProfile?.stats?.irrelevantCount ?? 0,
          missedCount: rawProfile?.stats?.missedCount ?? 0
        }
      }
    };
  }
  async function loadSettings() {
    if (typeof chrome !== "undefined" && chrome.storage?.local) {
      const result = await chrome.storage.local.get(STORAGE_KEY_SETTINGS);
      return sanitizeSettings(result[STORAGE_KEY_SETTINGS]);
    }
    return sanitizeSettings(memoryFallbackSettings);
  }
  async function saveSettings(settings) {
    const clean = sanitizeSettings(settings);
    if (typeof chrome !== "undefined" && chrome.storage?.local) {
      await chrome.storage.local.set({ [STORAGE_KEY_SETTINGS]: clean });
    } else {
      memoryFallbackSettings = structuredClone(clean);
    }
    return clean;
  }
  function extractFeedbackKeywords(text) {
    const matches = text.toLowerCase().match(/[a-z][a-z0-9-]{2,}/g) ?? [];
    const unique = [];
    for (const token of matches) {
      if (!STOPWORDS.has(token) && !unique.includes(token)) {
        unique.push(token);
        if (unique.length >= 8) break;
      }
    }
    return unique;
  }
  function pruneTermDictionary(map) {
    const entries = Object.entries(map);
    if (entries.length <= MAX_TRACKED_TERMS) return;
    entries.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
    const kept = entries.slice(0, MAX_TRACKED_TERMS);
    for (const key of Object.keys(map)) {
      delete map[key];
    }
    for (const [k, v] of kept) {
      map[k] = v;
    }
  }
  function applyFeedbackToProfile(profile, feedback) {
    const next = structuredClone(profile);
    const keywords = extractFeedbackKeywords(feedback.text);
    if (feedback.kind === "useful") {
      next.stats.usefulCount += 1;
    } else if (feedback.kind === "irrelevant") {
      next.stats.irrelevantCount += 1;
    } else {
      next.stats.missedCount += 1;
    }
    if (feedback.signals) {
      const direction = feedback.kind === "irrelevant" ? -1 : 1;
      const step = feedback.kind === "missed" ? 0.08 : 0.05;
      const catOverrides = next.categorySignalMultipliers[feedback.category] ?? {};
      for (const key of SIGNAL_KEYS) {
        const strength = feedback.signals[key];
        if (strength < 0.25) continue;
        const delta = direction * step * strength;
        next.signalMultipliers[key] = clamp(
          Number((next.signalMultipliers[key] + delta).toFixed(4)),
          MIN_MULTIPLIER,
          MAX_MULTIPLIER
        );
        const prevCatVal = catOverrides[key] ?? 1;
        catOverrides[key] = clamp(
          Number((prevCatVal + delta * 1.15).toFixed(4)),
          MIN_MULTIPLIER,
          MAX_MULTIPLIER
        );
      }
      next.categorySignalMultipliers[feedback.category] = catOverrides;
    }
    for (const kw of keywords) {
      if (feedback.kind === "irrelevant") {
        next.suppressedTerms[kw] = clamp((next.suppressedTerms[kw] ?? 0) + 0.03, 0, 0.14);
        if (next.boostedTerms[kw]) {
          next.boostedTerms[kw] = Math.max(0, next.boostedTerms[kw] - 0.03);
          if (next.boostedTerms[kw] === 0) delete next.boostedTerms[kw];
        }
      } else {
        const boostStep = feedback.kind === "missed" ? 0.045 : 0.03;
        next.boostedTerms[kw] = clamp((next.boostedTerms[kw] ?? 0) + boostStep, 0, 0.16);
        if (next.suppressedTerms[kw]) {
          next.suppressedTerms[kw] = Math.max(0, next.suppressedTerms[kw] - boostStep);
          if (next.suppressedTerms[kw] === 0) delete next.suppressedTerms[kw];
        }
      }
    }
    pruneTermDictionary(next.boostedTerms);
    pruneTermDictionary(next.suppressedTerms);
    return next;
  }
  async function recordFeedback(feedback) {
    const current = await loadSettings();
    const updatedProfile = applyFeedbackToProfile(current.learningProfile, feedback);
    return saveSettings({ ...current, learningProfile: updatedProfile });
  }
  function getEffectiveSignalMultiplier(profile, category, signalKey) {
    const globalVal = profile.signalMultipliers[signalKey] ?? 1;
    const catVal = profile.categorySignalMultipliers[category]?.[signalKey] ?? 1;
    return clamp(globalVal * 0.55 + catVal * 0.45, MIN_MULTIPLIER, MAX_MULTIPLIER);
  }

  // src/engine/segmenter.ts
  var ABBREVIATION_END_RE = /(?:\b(?:Dr|Mr|Mrs|Ms|Prof|Sr|Jr|St|vs|etc|Fig|No|Inc|Ltd|Corp|Co|Jan|Feb|Mar|Apr|Aug|Sept|Sep|Oct|Nov|Dec|e\.g|i\.e|U\.S|U\.K|al|approx|est|vol|pp|ed|v\d+)|\b[A-Z]\.|\b\d+)\.$/i;
  var CLAUSE_SPLIT_RE = /(?:;\s+|(?:\s+[—–-]{1,2}\s+)|:\s+|,\s+(?:however|whereas|though|although|which|meaning)\s+|\s+because\s+)/i;
  var cachedSegmenter;
  function getSentenceSegmenter() {
    if (cachedSegmenter !== void 0) return cachedSegmenter;
    if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
      cachedSegmenter = new Intl.Segmenter("en", { granularity: "sentence" });
    } else {
      cachedSegmenter = null;
    }
    return cachedSegmenter;
  }
  function countWords(text) {
    const matches = text.match(/[A-Za-z0-9$€£%]+(?:['’-][A-Za-z0-9]+)*/g);
    return matches ? matches.length : 0;
  }
  function splitIntoSentencesWithOffsets(text) {
    const rawChunks = [];
    const segmenter = getSentenceSegmenter();
    if (segmenter) {
      for (const part of segmenter.segment(text)) {
        rawChunks.push({
          start: part.index,
          end: part.index + part.segment.length
        });
      }
    } else {
      const regex = /[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g;
      let m = regex.exec(text);
      while (m) {
        rawChunks.push({ start: m.index, end: m.index + m[0].length });
        m = regex.exec(text);
      }
    }
    const merged = [];
    for (const chunk of rawChunks) {
      const prev = merged[merged.length - 1];
      if (prev) {
        const prevTrimmed = text.slice(prev.start, prev.end).trimEnd();
        const nextTrimmed = text.slice(chunk.start, chunk.end).trimStart();
        const startsLowerOrDigit = /^[a-z0-9(]/.test(nextTrimmed);
        if (ABBREVIATION_END_RE.test(prevTrimmed) && (startsLowerOrDigit || /\b(?:Jan|Feb|Mar|Apr|Aug|Sep|Sept|Oct|Nov|Dec)\.$/.test(prevTrimmed) || /\b(?:Dr|Mr|Mrs|Ms|Prof)\.$/.test(prevTrimmed) || /U\.S\.$|U\.K\.$/.test(prevTrimmed))) {
          prev.end = chunk.end;
          continue;
        }
        if (/[A-Za-z0-9]\.$/.test(prevTrimmed) && /^[a-z0-9]/.test(nextTrimmed)) {
          prev.end = chunk.end;
          continue;
        }
      }
      merged.push({ ...chunk });
    }
    const results = [];
    for (const span of merged) {
      let startChar = span.start;
      let endChar = span.end;
      while (startChar < endChar && /\s/.test(text[startChar])) startChar += 1;
      while (endChar > startChar && /\s/.test(text[endChar - 1])) endChar -= 1;
      if (endChar > startChar) {
        results.push({
          text: text.slice(startChar, endChar),
          startChar,
          endChar
        });
      }
    }
    return results;
  }
  function segmentContentBlocks(blocks) {
    const segments = [];
    for (const block of blocks) {
      const sentences = splitIntoSentencesWithOffsets(block.text);
      const totalSentencesInBlock = sentences.length;
      for (let i = 0; i < sentences.length; i++) {
        const s = sentences[i];
        const wordCount = countWords(s.text);
        const hasStructuredData = /[$€£%]|\d{2,4}|:\s*\S+/.test(s.text) && (block.role === "productCard" || block.role === "tableRow" || block.role === "definition" || block.role === "callout" || block.role === "listItem");
        if (wordCount < 4 && !hasStructuredData) {
          continue;
        }
        if (wordCount < 2) {
          continue;
        }
        segments.push({
          id: `${block.id}-s${i}`,
          blockId: block.id,
          block,
          text: s.text,
          startChar: s.startChar,
          endChar: s.endChar,
          sentenceIndexInBlock: i,
          totalSentencesInBlock,
          wordCount
        });
      }
    }
    return segments;
  }
  function splitLongSentenceIntoClauses(segment) {
    const text = segment.text;
    const clauses = [];
    let lastIndex = 0;
    const re = new RegExp(CLAUSE_SPLIT_RE.source, "gi");
    let match = re.exec(text);
    while (match) {
      const splitPoint = match.index;
      const rawPart = text.slice(lastIndex, splitPoint);
      const leadingTrim = rawPart.length - rawPart.trimStart().length;
      const trimmed = rawPart.trim();
      if (countWords(trimmed) >= 6) {
        const localStart = lastIndex + leadingTrim;
        const localEnd = localStart + trimmed.length;
        clauses.push({
          text: trimmed,
          startChar: segment.startChar + localStart,
          endChar: segment.startChar + localEnd
        });
      }
      lastIndex = match.index + match[0].length;
      match = re.exec(text);
    }
    const tailRaw = text.slice(lastIndex);
    const tailLead = tailRaw.length - tailRaw.trimStart().length;
    const tailTrimmed = tailRaw.trim();
    if (countWords(tailTrimmed) >= 6) {
      const localStart = lastIndex + tailLead;
      clauses.push({
        text: tailTrimmed,
        startChar: segment.startChar + localStart,
        endChar: segment.startChar + localStart + tailTrimmed.length
      });
    }
    return clauses.length >= 2 ? clauses : [{ text, startChar: segment.startChar, endChar: segment.endChar }];
  }

  // src/engine/signals.ts
  var DEFINITION_RE = /\b(is defined as|refers to|means that|stands for|denotes|is a type of|is an? [a-z]+ (?:that|which)|consists of|represents)\b/i;
  var CONCLUSION_RE = /\b(in conclusion|overall|bottom line|our verdict|key takeaway|to summarize|in summary|ultimately|therefore|thus|we recommend|winner|best overall|results show|findings demonstrate)\b/i;
  var CLAIM_EVIDENCE_G_RE = /\b(found that|demonstrates?|indicates?|revealed?|according to|confirms?|confirmed|showed that|shows that|proves?|proved|outperforms?|reduces?|increases?|improves?|causes?|leads to|associated with|p\s*[<≤=]\s*0\.\d+)\b/gi;
  var WARNING_G_RE = /\b(warning|caution|important|critical|danger|deprecated|do not|must not|must\b|never|avoid|required|mandatory|breaking change|side effect|risk|penalty|non-refundable|expires?|fails? if|limitation)\b/gi;
  var INSTRUCTION_RE = /^(?:step\s*\d+[:.)]?|\d+[.)]\s+|first,\s+|next,\s+|finally,\s+|before you|prerequisite[s]?:|to \w+,|run |install |configure |set |enable |disable |verify |check |apply |submit |preheat |bake |simmer |add |use )/i;
  var PRO_CON_G_RE = /\b(pros?:|cons?:|advantage|disadvantage|drawback|downside|trade-?off|limitation|weakness|strength|however|unfortunately|downside is|upside is)\b/gi;
  var PRICE_CURRENCY_G_RE = /(?:[$€£¥]\s?\d[\d,]*(?:\.\d{1,2})?|\b\d[\d,]*(?:\.\d{1,2})?\s?(?:USD|EUR|GBP|CAD)\b|\b(?:save \d+%|save [$€£]\d+|\d+%\s?off|free shipping|free returns|annual fee|apr|apy|salary|compensation|tuition|application fee)\b)/gi;
  var DATE_DEADLINE_G_RE = /\b(?:(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:,\s*\d{4})?|\d{4}-\d{2}-\d{2}|(?:deadline|due by|apply by|expires?|effective|starting|until|(?:within|every) \d+ (?:days?|weeks?|months?|hours?))|Q[1-4]\s+20\d{2})\b/gi;
  var NUMERIC_STAT_G_RE = /(?:\d+(?:\.\d+)?%|\b\d+(?:\.\d+)?x\b|\b\d[\d,]*\s*(?:ms|s|sec|seconds?|min|minutes?|hours?|hrs?|days?|years?|km|mi|gb|mb|tb|kg|g|mg|kcal|°[cf]|bps|million|billion|users?|trials?|samples?)\b|\bn\s*=\s*\d[\d,]*|\b\d(?:\.\d+)?\s*\/\s*(?:5|10|100)\b|\b\d+\+\s+years?\b)/gi;
  var ENTITY_ACRONYM_RE = /\b[A-Z]{2,6}\b/g;
  var PROPER_MULTI_WORD_RE = /\b[A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20})+\b/g;
  var CODE_TOKEN_RE = /(?:`[^`]+`|--[a-z0-9-]+|\b[a-z]+[A-Z][A-Za-z0-9]+\b|\b[a-z_]+\.[a-z_]+\b)/g;
  function normalizeStem(word) {
    if (word.length <= 4) return word;
    if (word.endsWith("ies") && word.length > 5) return `${word.slice(0, -3)}y`;
    if (word.endsWith("ing") && word.length > 6) return word.slice(0, -3);
    if (word.endsWith("ed") && word.length > 5) return word.slice(0, -2);
    if (word.endsWith("ly") && word.length > 5) return word.slice(0, -2);
    if (word.endsWith("es") && word.length > 5) return word.slice(0, -2);
    if (word.endsWith("s") && !word.endsWith("ss") && word.length > 4) return word.slice(0, -1);
    return word;
  }
  function tokenizeContent(text) {
    const raw = text.toLowerCase().match(/[a-z][a-z0-9-]{1,}/g);
    if (!raw) return [];
    const tokens = [];
    for (const w of raw) {
      if (STOPWORDS.has(w)) continue;
      const stem = normalizeStem(w);
      if (stem.length >= 2 && !STOPWORDS.has(stem)) {
        tokens.push(stem);
      }
    }
    return tokens;
  }
  function cosineToVector(tokens, vector, idf) {
    if (tokens.length === 0 || vector.size === 0) return 0;
    const tf = /* @__PURE__ */ new Map();
    for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
    let dot = 0;
    let normSq = 0;
    for (const [term, count] of tf.entries()) {
      const w = (1 + Math.log(count)) * (idf.get(term) ?? 1);
      normSq += w * w;
      const vecWeight = vector.get(term);
      if (vecWeight !== void 0) {
        dot += w * vecWeight;
      }
    }
    if (normSq === 0) return 0;
    return Math.min(1, dot / Math.sqrt(normSq));
  }
  function buildLexicalModel(blocks, title, h1) {
    const df = /* @__PURE__ */ new Map();
    const totalTf = /* @__PURE__ */ new Map();
    const numBlocks = Math.max(1, blocks.length);
    for (const block of blocks) {
      const tokens = tokenizeContent(block.text);
      const uniqueInBlock = /* @__PURE__ */ new Set();
      for (const token of tokens) {
        totalTf.set(token, (totalTf.get(token) ?? 0) + 1);
        uniqueInBlock.add(token);
      }
      for (const token of uniqueInBlock) {
        df.set(token, (df.get(token) ?? 0) + 1);
      }
    }
    const titleTokensList = tokenizeContent(`${title} ${h1}`);
    const titleTokens = new Set(titleTokensList);
    for (const t of titleTokensList) {
      totalTf.set(t, (totalTf.get(t) ?? 0) + 2.2);
    }
    const idf = /* @__PURE__ */ new Map();
    const rawCentroid = /* @__PURE__ */ new Map();
    let centroidNormSq = 0;
    for (const [term, tfVal] of totalTf.entries()) {
      const docFreq = df.get(term) ?? 1;
      const termIdf = Math.log(1 + (numBlocks - docFreq + 0.5) / (docFreq + 0.5));
      idf.set(term, termIdf);
      const centroidWeight = (1 + Math.log(tfVal)) * termIdf * (titleTokens.has(term) ? 1.5 : 1);
      rawCentroid.set(term, centroidWeight);
      centroidNormSq += centroidWeight * centroidWeight;
    }
    const centroid = /* @__PURE__ */ new Map();
    const denom = Math.sqrt(centroidNormSq) || 1;
    for (const [term, w] of rawCentroid.entries()) {
      centroid.set(term, w / denom);
    }
    return {
      idf,
      centroid,
      titleTokens,
      termBlockCoverage: df
    };
  }
  function extractSegmentSignals(segment, model) {
    const text = segment.text;
    const block = segment.block;
    const tokens = tokenizeContent(text);
    const reasons = [];
    const rawCent = cosineToVector(tokens, model.centroid, model.idf);
    let lengthFactor = 1;
    if (segment.wordCount < 6) lengthFactor = 0.72;
    else if (segment.wordCount > 45) lengthFactor = 0.85;
    const semanticCentrality = Math.min(1, rawCent * 1.45 * lengthFactor);
    const headingTokens = /* @__PURE__ */ new Set([
      ...model.titleTokens,
      ...tokenizeContent(block.headingContext)
    ]);
    let headingHits = 0;
    for (const t of new Set(tokens)) {
      if (headingTokens.has(t)) headingHits += 1;
    }
    const headingRelevance = headingTokens.size > 0 && tokens.length > 0 ? Math.min(1, headingHits / Math.min(4, Math.max(1, headingTokens.size * 0.6))) : 0;
    let idfSum = 0;
    let repeatedConceptHits = 0;
    const uniqueTokens = Array.from(new Set(tokens));
    for (const t of uniqueTokens) {
      idfSum += model.idf.get(t) ?? 0.5;
      if ((model.termBlockCoverage.get(t) ?? 0) >= 2) {
        repeatedConceptHits += 1;
      }
    }
    const meanIdf = uniqueTokens.length > 0 ? idfSum / uniqueTokens.length : 0;
    const repetitionRatio = uniqueTokens.length > 0 ? repeatedConceptHits / uniqueTokens.length : 0;
    const keywordImportance = Math.min(1, meanIdf / 3.2 * 0.65 + repetitionRatio * 0.45);
    const afterFirstWord = text.replace(/^[A-Za-z0-9"'(]+\s+/, "");
    const multiWordEntities = (afterFirstWord.match(PROPER_MULTI_WORD_RE) ?? []).length;
    const acronyms = (text.match(ENTITY_ACRONYM_RE) ?? []).length;
    const codeTokens = (text.match(CODE_TOKEN_RE) ?? []).length;
    const entityDensity = Math.min(1, multiWordEntities * 0.35 + acronyms * 0.25 + codeTokens * 0.3);
    const statMatches = text.match(NUMERIC_STAT_G_RE) ?? [];
    const numericStats = Math.min(1, statMatches.length * 0.45);
    if (numericStats >= 0.45) reasons.push("Key Metric");
    const dateMatches = text.match(DATE_DEADLINE_G_RE) ?? [];
    const hasDeadlineWord = /\b(deadline|due by|apply by|expires?|effective|within \d+)\b/i.test(text);
    const datesDeadlines = Math.min(1, dateMatches.length * 0.45 + (hasDeadlineWord ? 0.35 : 0));
    if (datesDeadlines >= 0.45) reasons.push(hasDeadlineWord ? "Deadline" : "Key Date");
    const priceMatches = text.match(PRICE_CURRENCY_G_RE) ?? [];
    const pricesDiscounts = Math.min(1, priceMatches.length * 0.52);
    if (pricesDiscounts >= 0.45) reasons.push("Price / Offer");
    const claimMatches = text.match(CLAIM_EVIDENCE_G_RE) ?? [];
    const hasQuote = /["“][^"”]{15,}["”]/.test(text);
    const claimsEvidence = Math.min(1, claimMatches.length * 0.45 + (hasQuote ? 0.25 : 0));
    if (claimsEvidence >= 0.4) reasons.push("Key Claim");
    const isDefList = block.role === "definition";
    const defMatch = DEFINITION_RE.test(text);
    const definitions = Math.min(1, (defMatch ? 0.78 : 0) + (isDefList ? 0.45 : 0));
    if (definitions >= 0.45) reasons.push("Definition");
    const conclusionHeading = /\b(abstract|summary|conclusion|verdict|tl;?dr|takeaway|bottom line)\b/i.test(
      block.headingContext
    );
    const conclusionPhrase = CONCLUSION_RE.test(text);
    const conclusionsVerdicts = Math.min(1, (conclusionPhrase ? 0.78 : 0) + (conclusionHeading ? 0.4 : 0));
    if (conclusionsVerdicts >= 0.45) reasons.push("Conclusion / Verdict");
    const isInstruction = INSTRUCTION_RE.test(text);
    const hasCliOrCode = /\b(npm|npx|pip|docker|git|curl|sudo|chmod|SELECT|GET|POST)\b/.test(text) || codeTokens > 0;
    const instructionsSteps = Math.min(
      1,
      (isInstruction ? 0.68 : 0) + (block.role === "listItem" ? 0.18 : 0) + (hasCliOrCode ? 0.3 : 0)
    );
    if (instructionsSteps >= 0.5) reasons.push("Action Step");
    const warnMatches = text.match(WARNING_G_RE) ?? [];
    const isCallout = block.role === "callout";
    const warningsNotices = Math.min(1, warnMatches.length * 0.48 + (isCallout ? 0.35 : 0));
    if (warningsNotices >= 0.45) reasons.push("Critical Notice");
    const proConMatches = text.match(PRO_CON_G_RE) ?? [];
    const prosCons = Math.min(1, proConMatches.length * 0.52);
    if (prosCons >= 0.45) reasons.push("Tradeoff");
    let structural = block.inMainContent ? 0.55 : 0.25;
    if (block.role === "callout" || block.role === "blockquote") structural += 0.3;
    if (block.semanticHints.includes("accepted-answer")) structural += 0.35;
    if (block.role === "productCard" || block.role === "definition") structural += 0.25;
    structural -= block.linkDensity * 0.65;
    const structuralSalience = Math.max(0, Math.min(1, structural));
    let pos = 0.15;
    if (conclusionHeading) pos += 0.55;
    else if (segment.sentenceIndexInBlock === 0 && segment.totalSentencesInBlock > 1) pos += 0.2;
    if (block.blockIndex <= 2 && block.inMainContent) pos += 0.15;
    const positionSignal = Math.min(1, pos);
    if (reasons.length === 0 && semanticCentrality >= 0.55) {
      reasons.push("Core Topic");
    }
    return {
      signals: {
        semanticCentrality,
        headingRelevance,
        keywordImportance,
        entityDensity,
        numericStats,
        datesDeadlines,
        pricesDiscounts,
        claimsEvidence,
        definitions,
        conclusionsVerdicts,
        instructionsSteps,
        warningsNotices,
        prosCons,
        structuralSalience,
        positionSignal
      },
      reasons: reasons.slice(0, 2),
      tokens
    };
  }

  // src/engine/scorer.ts
  var FOUNDATION_KEYS = [
    "semanticCentrality",
    "headingRelevance",
    "keywordImportance",
    "structuralSalience",
    "positionSignal"
  ];
  var SPECIALIZED_KEYS = [
    "entityDensity",
    "numericStats",
    "datesDeadlines",
    "pricesDiscounts",
    "claimsEvidence",
    "definitions",
    "conclusionsVerdicts",
    "instructionsSteps",
    "warningsNotices",
    "prosCons"
  ];
  function jaccardSimilarity(a, b) {
    if (a.size === 0 || b.size === 0) return 0;
    let intersection = 0;
    for (const item of a) {
      if (b.has(item)) intersection += 1;
    }
    const union = a.size + b.size - intersection;
    return union === 0 ? 0 : intersection / union;
  }
  function blendCategoryWeights(categoryResult) {
    const blended = {};
    for (const key of SIGNAL_KEYS) blended[key] = 0;
    let totalConfidence = 0;
    for (const entry of categoryResult.scores) {
      if (entry.confidence < 0.15) continue;
      const profile = CATEGORY_WEIGHT_PROFILES[entry.category] ?? CATEGORY_WEIGHT_PROFILES.general;
      totalConfidence += entry.confidence;
      for (const key of SIGNAL_KEYS) {
        blended[key] += profile[key] * entry.confidence;
      }
    }
    const norm = totalConfidence > 0 ? totalConfidence : 1;
    for (const key of SIGNAL_KEYS) {
      blended[key] = blended[key] / norm;
    }
    return blended;
  }
  function computeWeightedScore(signals, tokens, weights, settings, categoryResult) {
    let foundNum = 0;
    let foundDen = 0;
    for (const key of FOUNDATION_KEYS) {
      const mult = getEffectiveSignalMultiplier(
        settings.learningProfile,
        categoryResult.primary,
        key
      );
      const w = weights[key] * mult;
      foundNum += w * signals[key];
      foundDen += w;
    }
    const foundationScore = foundDen > 0 ? foundNum / foundDen : 0;
    let maxSpecWeight = 0.01;
    for (const key of SPECIALIZED_KEYS) {
      if (weights[key] > maxSpecWeight) maxSpecWeight = weights[key];
    }
    const activeSpecialized = [];
    for (const key of SPECIALIZED_KEYS) {
      const mult = getEffectiveSignalMultiplier(
        settings.learningProfile,
        categoryResult.primary,
        key
      );
      const relativeWeight = Math.min(1.35, weights[key] / maxSpecWeight * mult);
      const weightedVal = Math.min(1, signals[key] * (0.45 + 0.55 * relativeWeight));
      if (weightedVal > 0.04) {
        activeSpecialized.push(weightedVal);
      }
    }
    activeSpecialized.sort((a, b) => b - a);
    const top1 = activeSpecialized[0] ?? 0;
    const top2 = activeSpecialized[1] ?? 0;
    const top3 = activeSpecialized[2] ?? 0;
    const domainScore = Math.min(1, 0.78 * top1 + 0.22 * top2 + 0.1 * top3);
    let combined = 0.36 * foundationScore + 0.64 * domainScore;
    if (domainScore < foundationScore) {
      combined = Math.max(combined, 0.72 * foundationScore + 0.28 * domainScore);
    }
    if (top1 >= 0.45 && top2 >= 0.35) {
      combined += 0.08;
    }
    let termBias = 0;
    const unique = new Set(tokens);
    for (const t of unique) {
      termBias += settings.learningProfile.boostedTerms[t] ?? 0;
      termBias -= settings.learningProfile.suppressedTerms[t] ?? 0;
    }
    combined += Math.max(-0.12, Math.min(0.15, termBias));
    return Math.max(0, Math.min(1, Number(combined.toFixed(4))));
  }
  function resolveHighlightBounds(candidate, weights, settings, categoryResult, model, refineLongSentences) {
    const seg = candidate.segment;
    if (!refineLongSentences || seg.wordCount <= 34) {
      return { startChar: seg.startChar, endChar: seg.endChar, text: seg.text };
    }
    const clauses = splitLongSentenceIntoClauses(seg);
    if (clauses.length <= 1) {
      return { startChar: seg.startChar, endChar: seg.endChar, text: seg.text };
    }
    let bestClause = clauses[0];
    let bestClauseScore = -1;
    for (const clause of clauses) {
      const pseudoSegment = {
        ...seg,
        text: clause.text,
        startChar: clause.startChar,
        endChar: clause.endChar,
        wordCount: tokenizeContent(clause.text).length
      };
      const { signals, tokens } = extractSegmentSignals(pseudoSegment, model);
      const clauseScore = computeWeightedScore(signals, tokens, weights, settings, categoryResult);
      if (clauseScore > bestClauseScore) {
        bestClauseScore = clauseScore;
        bestClause = clause;
      }
    }
    return {
      startChar: bestClause.startChar,
      endChar: bestClause.endChar,
      text: bestClause.text
    };
  }
  function computeTargetHighlightBudget(totalSegments, readingMode) {
    const modeCfg = READING_MODE_CONFIG[readingMode];
    if (totalSegments <= 10) {
      const shortFloor = readingMode === "minimal" ? 1 : readingMode === "balanced" ? 3 : 4;
      return Math.min(totalSegments, Math.max(shortFloor, Math.ceil(totalSegments * modeCfg.targetRatio)));
    }
    return Math.max(
      1,
      Math.min(modeCfg.maxHighlights, Math.ceil(totalSegments * modeCfg.targetRatio))
    );
  }
  function scoreAndSelectHighlights(blocks, segments, meta, categoryResult, settings) {
    const startMs = performance.now();
    if (segments.length === 0) {
      return { highlights: [], scoringMs: 0 };
    }
    const model = buildLexicalModel(blocks, meta.title, meta.h1);
    const weights = blendCategoryWeights(categoryResult);
    const modeCfg = READING_MODE_CONFIG[settings.readingMode];
    const isStructuredCategory = ["ecommerce", "jobs", "recipe", "comparison", "reviews", "finance"].includes(
      categoryResult.primary
    );
    const mainContentSegmentCount = segments.filter((s) => s.block.inMainContent).length;
    const hasStrongMainContent = mainContentSegmentCount >= 5;
    const evaluated = [];
    let bestFallbackCandidate = null;
    for (const seg of segments) {
      const { signals, reasons, tokens } = extractSegmentSignals(seg, model);
      const score = computeWeightedScore(signals, tokens, weights, settings, categoryResult);
      const isPeripheral = !seg.block.inMainContent && !isStructuredCategory && signals.warningsNotices < 0.5 && signals.pricesDiscounts < 0.5;
      const adjustedScore = isPeripheral ? score * (hasStrongMainContent ? 0.35 : 0.72) : score;
      const dedupeSet = new Set(tokens);
      const literals = seg.text.match(/[$€£]?\d[\d.,]*%?/g);
      if (literals) {
        for (const lit of literals) dedupeSet.add(lit);
      }
      const candidateObj = {
        segment: seg,
        score: Number(adjustedScore.toFixed(4)),
        signals,
        reasons,
        tokens,
        tokenSet: dedupeSet
      };
      if (!bestFallbackCandidate || candidateObj.score > bestFallbackCandidate.score) {
        bestFallbackCandidate = candidateObj;
      }
      if (adjustedScore >= modeCfg.minScore) {
        evaluated.push(candidateObj);
      }
    }
    if (evaluated.length === 0) {
      if (bestFallbackCandidate && bestFallbackCandidate.score >= 0.16 && (segments.length >= 2 || bestFallbackCandidate.segment.block.inMainContent && bestFallbackCandidate.segment.wordCount >= 5)) {
        evaluated.push(bestFallbackCandidate);
      } else {
        return { highlights: [], scoringMs: Number((performance.now() - startMs).toFixed(2)) };
      }
    }
    const targetCount = computeTargetHighlightBudget(segments.length, settings.readingMode);
    const selected = [];
    const remaining = [...evaluated].sort((a, b) => b.score - a.score);
    const maxSims = new Float64Array(remaining.length);
    const blockSelectedIndices = /* @__PURE__ */ new Map();
    let lastWinner = null;
    while (selected.length < targetCount && remaining.length > 0) {
      let bestIdx = -1;
      let bestMmr = -Infinity;
      for (let i = 0; i < remaining.length; i++) {
        const cand = remaining[i];
        const seg = cand.segment;
        if (lastWinner) {
          const simToLast = jaccardSimilarity(cand.tokenSet, lastWinner.tokenSet);
          if (simToLast > maxSims[i]) maxSims[i] = simToLast;
        }
        if (maxSims[i] > 0.68) continue;
        const existingInBlock = blockSelectedIndices.get(seg.blockId);
        if (existingInBlock) {
          if (seg.totalSentencesInBlock >= 3 && existingInBlock.size / seg.totalSentencesInBlock > 0.45) {
            continue;
          }
          let consecutive = 0;
          let offset = 1;
          while (existingInBlock.has(seg.sentenceIndexInBlock - offset)) {
            consecutive += 1;
            offset += 1;
          }
          offset = 1;
          while (existingInBlock.has(seg.sentenceIndexInBlock + offset)) {
            consecutive += 1;
            offset += 1;
          }
          if (consecutive >= modeCfg.maxConsecutiveInBlock) {
            continue;
          }
        }
        const mmr = 0.78 * cand.score - 0.22 * maxSims[i];
        if (mmr > bestMmr) {
          bestMmr = mmr;
          bestIdx = i;
        }
      }
      if (bestIdx === -1) break;
      const winner = remaining.splice(bestIdx, 1)[0];
      for (let j = bestIdx; j < remaining.length; j++) {
        maxSims[j] = maxSims[j + 1];
      }
      selected.push(winner);
      lastWinner = winner;
      const idxSet = blockSelectedIndices.get(winner.segment.blockId) ?? /* @__PURE__ */ new Set();
      idxSet.add(winner.segment.sentenceIndexInBlock);
      blockSelectedIndices.set(winner.segment.blockId, idxSet);
    }
    selected.sort((a, b) => b.score - a.score);
    const supportingCount = Math.floor(selected.length * modeCfg.supportingRatio);
    const primaryCutoff = Math.max(1, selected.length - supportingCount);
    const highlights = selected.map((item, rankIdx) => {
      const tier = rankIdx < primaryCutoff ? "primary" : "supporting";
      const refined = resolveHighlightBounds(
        item,
        weights,
        settings,
        categoryResult,
        model,
        modeCfg.refineLongSentences
      );
      return {
        id: item.segment.id,
        segment: item.segment,
        score: item.score,
        tier,
        signals: item.signals,
        reasons: item.reasons.length > 0 ? item.reasons : ["High Relevance"],
        highlightStartChar: refined.startChar,
        highlightEndChar: refined.endChar,
        highlightedText: refined.text,
        surfaceTheme: item.segment.block.surfaceTheme
      };
    });
    highlights.sort((a, b) => {
      if (a.segment.block.blockIndex !== b.segment.block.blockIndex) {
        return a.segment.block.blockIndex - b.segment.block.blockIndex;
      }
      return a.highlightStartChar - b.highlightStartChar;
    });
    const scoringMs = Number((performance.now() - startMs).toFixed(2));
    return { highlights, scoringMs };
  }

  // src/engine/llm-chat.ts
  var KNOWN_LLM_HOSTS = /* @__PURE__ */ new Set([
    "chatgpt.com",
    "chat.openai.com",
    "claude.ai",
    "gemini.google.com",
    "aistudio.google.com",
    "notebooklm.google.com",
    "perplexity.ai",
    "www.perplexity.ai",
    "poe.com",
    "chat.deepseek.com",
    "copilot.microsoft.com",
    "chat.mistral.ai",
    "grok.com"
  ]);
  var ASSISTANT_TURN_SELECTOR_GROUPS = [
    '[data-message-author-role="assistant"]',
    'article[data-testid^="conversation-turn-"] .markdown',
    "model-response",
    'message-content.model-response-text, .model-response-text, [data-message-author-role="model"]',
    '[data-testid="assistant-message"], .font-claude-response, .font-claude-message',
    '.ds-markdown, [data-testid="assistant-response"], [data-role="assistant"], .assistant-message, .message-assistant',
    '[data-attrid*="ai_overview" i]',
    "main .markdown.prose, main .prose, main .markdown"
  ];
  var STREAMING_INDICATOR_SELECTOR = [
    '[data-is-streaming="true"]',
    ".result-streaming",
    'button[data-testid="stop-button"]',
    'button[aria-label*="Stop generating" i]',
    'button[aria-label*="Stop streaming" i]',
    'button[aria-label*="Stop response" i]'
  ].join(", ");
  function isLlmChatSite(doc) {
    const url = doc.location?.href ?? "";
    let hostname = "";
    try {
      hostname = new URL(url).hostname.toLowerCase();
    } catch {
    }
    if (hostname && KNOWN_LLM_HOSTS.has(hostname)) {
      return true;
    }
    for (const selector of ASSISTANT_TURN_SELECTOR_GROUPS) {
      if (selector.startsWith("main .") && !doc.querySelector('textarea, [contenteditable="true"][role="textbox"]')) {
        continue;
      }
      if (doc.querySelector(selector)) {
        return true;
      }
    }
    return false;
  }
  function isLlmStreaming(doc) {
    const nodes = doc.querySelectorAll(STREAMING_INDICATOR_SELECTOR);
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      if (el.hasAttribute("hidden") || el.hasAttribute("disabled") || el.getAttribute("aria-hidden") === "true" || el.getAttribute("aria-disabled") === "true") {
        continue;
      }
      if (el.style?.display === "none" || el.style?.visibility === "hidden" || el.style?.opacity === "0") {
        continue;
      }
      const maybeCheck = el.checkVisibility;
      if (typeof maybeCheck === "function") {
        try {
          if (!maybeCheck.call(el, { checkOpacity: true, checkVisibilityCSS: true })) continue;
        } catch {
        }
      }
      return true;
    }
    return false;
  }
  function findLlmAssistantTurns(doc, maxTurns = 2) {
    let matched = [];
    for (const selector of ASSISTANT_TURN_SELECTOR_GROUPS) {
      const found = Array.from(doc.querySelectorAll(selector));
      const nonEmpty = found.filter((el) => {
        if (el.closest("#ath-extension-root, nav, aside, header, footer")) return false;
        return (el.textContent?.trim().length ?? 0) >= 24;
      });
      if (nonEmpty.length > 0) {
        matched = nonEmpty;
        break;
      }
    }
    if (matched.length === 0) return [];
    const outermost = matched.filter(
      (el) => !matched.some((other) => other !== el && other.contains(el))
    );
    return outermost.slice(-Math.max(1, maxTurns));
  }
  function analyzeLlmRecentTurns(doc, settings) {
    const totalStartMs = performance.now();
    const metadata = extractPageMetadata(doc);
    const maxTurns = settings.readingMode === "detailed" ? 3 : 2;
    const recentTurns = findLlmAssistantTurns(doc, maxTurns);
    const combinedBlocks = [];
    let totalProcessedNodes = 0;
    let totalTraversalMs = 0;
    for (const turnEl of recentTurns) {
      const extraction = extractContentBlocks(doc, {
        root: turnEl,
        maxBlocks: 400,
        skipAncestorPrune: true
      });
      totalProcessedNodes += extraction.processedNodes;
      totalTraversalMs += extraction.domTraversalMs;
      for (const block of extraction.blocks) {
        block.inMainContent = true;
        block.blockIndex = combinedBlocks.length;
        combinedBlocks.push(block);
      }
    }
    for (const block of combinedBlocks) {
      block.totalBlocks = combinedBlocks.length;
    }
    const classStartMs = performance.now();
    const categoryResult = detectPageCategory(metadata, combinedBlocks);
    const classificationMs = Number((performance.now() - classStartMs).toFixed(2));
    const segments = segmentContentBlocks(combinedBlocks);
    const { highlights, scoringMs } = scoreAndSelectHighlights(
      combinedBlocks,
      segments,
      metadata,
      categoryResult,
      settings
    );
    const usedHeapBytes = doc.defaultView?.performance?.memory?.usedJSHeapSize;
    const usedHeapMB = typeof usedHeapBytes === "number" ? Number((usedHeapBytes / (1024 * 1024)).toFixed(2)) : null;
    const initialProcessingMs = Number((performance.now() - totalStartMs).toFixed(2));
    return {
      metadata,
      blocks: combinedBlocks,
      categoryResult,
      highlights,
      metrics: {
        initialProcessingMs,
        domTraversalMs: Number(totalTraversalMs.toFixed(2)),
        classificationMs,
        scoringMs,
        renderMs: 0,
        processedNodes: totalProcessedNodes,
        extractedBlocks: combinedBlocks.length,
        candidateSentences: segments.length,
        highlightedCount: highlights.length,
        usedHeapMB,
        lastUpdatedAt: Date.now()
      }
    };
  }

  // src/engine/pipeline.ts
  function analyzeDocument(doc, settings, options = {}) {
    if (!options.root && isLlmChatSite(doc)) {
      return analyzeLlmRecentTurns(doc, settings);
    }
    const totalStartMs = performance.now();
    const metadata = extractPageMetadata(doc);
    const extraction = extractContentBlocks(doc, options);
    const classStartMs = performance.now();
    const categoryResult = options.categoryOverride ?? detectPageCategory(metadata, extraction.blocks);
    const classificationMs = Number((performance.now() - classStartMs).toFixed(2));
    const segments = segmentContentBlocks(extraction.blocks);
    const { highlights, scoringMs } = scoreAndSelectHighlights(
      extraction.blocks,
      segments,
      metadata,
      categoryResult,
      settings
    );
    const usedHeapBytes = doc.defaultView?.performance?.memory?.usedJSHeapSize;
    const usedHeapMB = typeof usedHeapBytes === "number" ? Number((usedHeapBytes / (1024 * 1024)).toFixed(2)) : null;
    const initialProcessingMs = Number((performance.now() - totalStartMs).toFixed(2));
    return {
      metadata,
      blocks: extraction.blocks,
      categoryResult,
      highlights,
      metrics: {
        initialProcessingMs,
        domTraversalMs: extraction.domTraversalMs,
        classificationMs,
        scoringMs,
        renderMs: 0,
        processedNodes: extraction.processedNodes,
        extractedBlocks: extraction.blocks.length,
        candidateSentences: segments.length,
        highlightedCount: highlights.length,
        usedHeapMB,
        lastUpdatedAt: Date.now()
      }
    };
  }

  // src/engine/highlighter.ts
  var STYLE_ELEMENT_ID = "ath-dynamic-theme-styles";
  var REGISTRY_NAMES = {
    primaryLight: "ath-primary-light",
    primaryDark: "ath-primary-dark",
    supportingLight: "ath-supporting-light",
    supportingDark: "ath-supporting-dark"
  };
  var MEDIA_SELECTOR = "img, picture, svg, video, canvas, iframe";
  function resolveDomRangeForHighlight(doc, item) {
    const runs = item.segment.block.runs;
    if (runs.length === 0) return null;
    const targetStart = item.highlightStartChar;
    const targetEnd = item.highlightEndChar;
    if (targetEnd <= targetStart) return null;
    let startNode = null;
    let startOffset = 0;
    let endNode = null;
    let endOffset = 0;
    for (const run of runs) {
      if (!run.node.isConnected) continue;
      if (!startNode && run.textEnd > targetStart && run.textStart <= targetStart) {
        startNode = run.node;
        const rawOffset = run.startOffset + (targetStart - run.textStart);
        startOffset = Math.max(0, Math.min(run.node.data.length, rawOffset));
      }
      if (run.textEnd >= targetEnd && run.textStart < targetEnd) {
        endNode = run.node;
        const rawOffset = run.startOffset + (targetEnd - run.textStart);
        endOffset = Math.max(0, Math.min(run.node.data.length, rawOffset));
        break;
      }
    }
    if (!startNode || !endNode) return null;
    try {
      const range = doc.createRange();
      range.setStart(startNode, startOffset);
      range.setEnd(endNode, endOffset);
      if (range.collapsed) return null;
      return range;
    } catch {
      return null;
    }
  }
  function rangeIntersectsMedia(range) {
    const ancestor = range.commonAncestorContainer;
    if (ancestor.nodeType !== 1) return false;
    const mediaNodes = ancestor.querySelectorAll(MEDIA_SELECTOR);
    for (let i = 0; i < mediaNodes.length; i++) {
      try {
        if (range.intersectsNode(mediaNodes[i])) {
          return true;
        }
      } catch {
      }
    }
    return false;
  }
  function resolveDomRangesForHighlight(doc, item) {
    const single = resolveDomRangeForHighlight(doc, item);
    if (!single) return [];
    if (!rangeIntersectsMedia(single)) return [single];
    const targetStart = item.highlightStartChar;
    const targetEnd = item.highlightEndChar;
    const nodeBounds = /* @__PURE__ */ new Map();
    for (const run of item.segment.block.runs) {
      if (!run.node.isConnected) continue;
      if (run.textEnd <= targetStart || run.textStart >= targetEnd) continue;
      const s = Math.max(0, run.startOffset + Math.max(0, targetStart - run.textStart));
      const e = Math.min(
        run.node.data.length,
        run.startOffset + Math.min(run.textEnd - run.textStart, targetEnd - run.textStart)
      );
      if (e <= s) continue;
      const prev = nodeBounds.get(run.node);
      if (prev) {
        prev.start = Math.min(prev.start, s);
        prev.end = Math.max(prev.end, e);
      } else {
        nodeBounds.set(run.node, { start: s, end: e });
      }
    }
    const subRanges = [];
    for (const [textNode, bounds] of nodeBounds.entries()) {
      try {
        const r = doc.createRange();
        r.setStart(textNode, bounds.start);
        r.setEnd(textNode, bounds.end);
        if (!r.collapsed) subRanges.push(r);
      } catch {
      }
    }
    return subRanges;
  }
  function rangesOverlap(a, b) {
    try {
      return a.compareBoundaryPoints(3, b) < 0 && a.compareBoundaryPoints(1, b) > 0;
    } catch {
      return false;
    }
  }
  function buildThemeStylesheet(settings) {
    const palette = HIGHLIGHT_PALETTES[settings.color];
    const alpha = INTENSITY_ALPHA[settings.intensity];
    const primaryLight = palette.lightPrimaryBg(alpha);
    const supportingLight = palette.lightSupportingBg(alpha);
    const primaryDark = palette.darkPrimaryBg(alpha);
    const supportingDark = palette.darkSupportingBg(alpha);
    return `
    ::highlight(${REGISTRY_NAMES.primaryLight}) {
      background-color: ${primaryLight};
      text-decoration: underline;
      text-decoration-color: ${palette.underlineColor};
      text-decoration-thickness: 1.5px;
      text-underline-offset: 2px;
    }
    ::highlight(${REGISTRY_NAMES.supportingLight}) {
      background-color: ${supportingLight};
    }
    ::highlight(${REGISTRY_NAMES.primaryDark}) {
      background-color: ${primaryDark};
      color: #f8fafc;
      text-decoration: underline;
      text-decoration-color: ${palette.underlineColor};
      text-decoration-thickness: 1.5px;
      text-underline-offset: 2px;
    }
    ::highlight(${REGISTRY_NAMES.supportingDark}) {
      background-color: ${supportingDark};
      color: #f8fafc;
    }
    mark.ath-highlight-mark[data-tier="primary"] {
      background-color: ${primaryLight};
      color: inherit;
      border-radius: 2px;
      text-decoration: underline;
      text-decoration-color: ${palette.underlineColor};
    }
    mark.ath-highlight-mark[data-tier="supporting"] {
      background-color: ${supportingLight};
      color: inherit;
      border-radius: 2px;
    }
  `;
  }
  function supportsCssHighlightApi() {
    return typeof CSS !== "undefined" && "highlights" in CSS && typeof Highlight === "function";
  }
  var HighlightRenderer = class {
    doc;
    activeItems = /* @__PURE__ */ new Map();
    seenFingerprints = /* @__PURE__ */ new Set();
    rangeToId = /* @__PURE__ */ new WeakMap();
    fallbackMarks = [];
    dynamicSheet = null;
    lastThemeKey = null;
    /**
     * Constructs a renderer bound to a single Document.
     * @param doc - Target Document
     */
    constructor(doc) {
      this.doc = doc;
    }
    /**
     * Injects or updates the dynamic `::highlight()` theme stylesheet using `adoptedStyleSheets`
     * (CSP-safe on strict sites like ChatGPT/Gemini) with `<style>` fallback for JSDOM/legacy DOMs.
     * @param settings - Active ExtensionSettings
     */
    syncTheme(settings) {
      const themeKey = `${settings.color}:${settings.intensity}`;
      if (this.lastThemeKey === themeKey && (this.dynamicSheet || this.doc.getElementById(STYLE_ELEMENT_ID))) {
        return;
      }
      this.lastThemeKey = themeKey;
      const cssText = buildThemeStylesheet(settings);
      if (typeof CSSStyleSheet === "function" && "adoptedStyleSheets" in this.doc && Array.isArray(this.doc.adoptedStyleSheets)) {
        try {
          if (!this.dynamicSheet) {
            this.dynamicSheet = new CSSStyleSheet();
            this.dynamicSheet.replaceSync(cssText);
            this.doc.adoptedStyleSheets = [...this.doc.adoptedStyleSheets, this.dynamicSheet];
          } else {
            this.dynamicSheet.replaceSync(cssText);
          }
          return;
        } catch {
        }
      }
      let styleEl = this.doc.getElementById(STYLE_ELEMENT_ID);
      if (!styleEl) {
        styleEl = this.doc.createElement("style");
        styleEl.id = STYLE_ELEMENT_ID;
        const targetParent = this.doc.head ?? this.doc.documentElement;
        targetParent?.appendChild(styleEl);
      }
      if (styleEl.textContent !== cssText) {
        styleEl.textContent = cssText;
      }
    }
    /**
     * Removes all highlights from CSS.highlights, removes fallback `<mark>` tags safely,
     * and clears internal tracking indices.
     */
    clearAll() {
      if (supportsCssHighlightApi()) {
        for (const name of Object.values(REGISTRY_NAMES)) {
          CSS.highlights.delete(name);
        }
      }
      for (const mark of this.fallbackMarks) {
        const parent = mark.parentNode;
        if (!parent) continue;
        while (mark.firstChild) {
          parent.insertBefore(mark.firstChild, mark);
        }
        parent.removeChild(mark);
        parent.normalize();
      }
      this.fallbackMarks.length = 0;
      this.activeItems.clear();
      this.seenFingerprints.clear();
    }
    /**
     * Applies scored highlights either cleanly replacing previous highlights or incrementally
     * appending new highlights (for infinite-scroll batches) without duplicates or overlaps.
     * @param highlights - Ranked highlights to apply
     * @param settings - Active ExtensionSettings
     * @param replaceExisting - When true, clears prior highlights first
     * @returns Number of newly applied highlights
     */
    apply(highlights, settings, replaceExisting) {
      if (replaceExisting) {
        this.clearAll();
      }
      this.syncTheme(settings);
      const useNativeHighlight = supportsCssHighlightApi();
      let newlyApplied = 0;
      const existingRanges = [];
      for (const active of this.activeItems.values()) {
        existingRanges.push(...active.ranges);
      }
      for (const item of highlights) {
        const fp = computeFingerprint(item.highlightedText.toLowerCase());
        if (this.activeItems.has(item.id) || this.seenFingerprints.has(fp)) {
          continue;
        }
        const ranges = resolveDomRangesForHighlight(this.doc, item);
        if (ranges.length === 0) continue;
        let overlaps = false;
        for (const candidateRange of ranges) {
          for (const existing of existingRanges) {
            if (rangesOverlap(candidateRange, existing)) {
              overlaps = true;
              break;
            }
          }
          if (overlaps) break;
        }
        if (overlaps) continue;
        const registryName = item.tier === "primary" ? item.surfaceTheme === "dark" ? REGISTRY_NAMES.primaryDark : REGISTRY_NAMES.primaryLight : item.surfaceTheme === "dark" ? REGISTRY_NAMES.supportingDark : REGISTRY_NAMES.supportingLight;
        if (!useNativeHighlight) {
          for (const r of ranges) {
            this.wrapRangeWithSafeMarks(r, item);
          }
        }
        const record = {
          id: item.id,
          fingerprint: fp,
          highlight: item,
          range: ranges[0],
          ranges,
          registryName
        };
        this.activeItems.set(item.id, record);
        this.seenFingerprints.add(fp);
        for (const r of ranges) {
          this.rangeToId.set(r, item.id);
          existingRanges.push(r);
          if (this.dynamicSheet) {
            const rootNode = r.startContainer.getRootNode?.();
            if (rootNode && rootNode !== this.doc && "adoptedStyleSheets" in rootNode && Array.isArray(rootNode.adoptedStyleSheets) && !rootNode.adoptedStyleSheets.includes(this.dynamicSheet)) {
              try {
                rootNode.adoptedStyleSheets = [
                  ...rootNode.adoptedStyleSheets,
                  this.dynamicSheet
                ];
              } catch {
              }
            }
          }
        }
        newlyApplied += 1;
      }
      if (useNativeHighlight && newlyApplied > 0) {
        this.syncNativeRegistry();
      }
      return newlyApplied;
    }
    /**
     * Rebuilds the 4 luminance/tier Highlight buckets in `CSS.highlights` from active items.
     */
    syncNativeRegistry() {
      const buckets = {
        [REGISTRY_NAMES.primaryLight]: [],
        [REGISTRY_NAMES.primaryDark]: [],
        [REGISTRY_NAMES.supportingLight]: [],
        [REGISTRY_NAMES.supportingDark]: []
      };
      for (const [id, item] of this.activeItems.entries()) {
        const validRanges = item.ranges.filter((r) => r.startContainer.isConnected && !r.collapsed);
        if (validRanges.length === 0) {
          this.activeItems.delete(id);
          continue;
        }
        const bucket = buckets[item.registryName];
        if (bucket) {
          bucket.push(...validRanges);
        }
      }
      for (const [name, ranges] of Object.entries(buckets)) {
        if (ranges.length === 0) {
          CSS.highlights.delete(name);
        } else {
          CSS.highlights.set(name, new Highlight(...ranges));
        }
      }
    }
    /**
     * Safely wraps pure text-node slices inside a cross-element Range with `<mark>` tags
     * without breaking anchor links, emphasis tags, or button elements.
     * @param range - Target DOM Range
     * @param item - Highlight metadata
     */
    wrapRangeWithSafeMarks(range, item) {
      const ancestor = range.commonAncestorContainer;
      if (ancestor.nodeType === 3) {
        this.wrapSingleTextSlice(ancestor, range.startOffset, range.endOffset, item);
        return;
      }
      const walker = this.doc.createTreeWalker(
        ancestor,
        4
        /* NodeFilter.SHOW_TEXT */
      );
      const textSlices = [];
      let current = walker.nextNode();
      while (current) {
        const tNode = current;
        if (tNode.data.length > 0 && range.intersectsNode(tNode)) {
          const s = tNode === range.startContainer ? range.startOffset : 0;
          const e = tNode === range.endContainer ? range.endOffset : tNode.data.length;
          if (e > s) {
            textSlices.push({ node: tNode, start: s, end: e });
          }
        }
        current = walker.nextNode();
      }
      for (const slice of textSlices) {
        this.wrapSingleTextSlice(slice.node, slice.start, slice.end, item);
      }
    }
    /**
     * Splits and wraps a single Text node slice `[start, end)` in a `<mark>` element.
     * @param textNode - DOM Text node
     * @param start - Start offset inside textNode
     * @param end - End offset inside textNode
     * @param item - Highlight metadata
     */
    wrapSingleTextSlice(textNode, start, end, item) {
      const parent = textNode.parentNode;
      if (!parent || end <= start || start < 0 || end > textNode.data.length) return;
      let targetNode = textNode;
      if (start > 0) {
        targetNode = targetNode.splitText(start);
      }
      const targetLen = end - start;
      if (targetLen < targetNode.data.length) {
        targetNode.splitText(targetLen);
      }
      const mark = this.doc.createElement("mark");
      mark.className = "ath-highlight-mark";
      mark.dataset.athId = item.id;
      mark.dataset.tier = item.tier;
      parent.replaceChild(mark, targetNode);
      mark.appendChild(targetNode);
      this.fallbackMarks.push(mark);
    }
    /**
     * Returns total number of currently rendered active highlights.
     * @returns Active highlight count
     */
    getCount() {
      return this.activeItems.size;
    }
    /**
     * Prunes any active highlights whose underlying DOM nodes were detached (e.g. during
     * background SPA re-renders) and returns the remaining connected highlight count.
     * @returns Remaining active highlight count
     */
    pruneDisconnected() {
      if (this.activeItems.size === 0) return 0;
      if (supportsCssHighlightApi()) {
        this.syncNativeRegistry();
        return this.activeItems.size;
      }
      const connectedIds = /* @__PURE__ */ new Set();
      for (let i = this.fallbackMarks.length - 1; i >= 0; i--) {
        const mark = this.fallbackMarks[i];
        if (!mark.isConnected) {
          this.fallbackMarks.splice(i, 1);
        } else if (mark.dataset.athId) {
          connectedIds.add(mark.dataset.athId);
        }
      }
      for (const id of this.activeItems.keys()) {
        if (!connectedIds.has(id)) {
          this.activeItems.delete(id);
        }
      }
      return this.activeItems.size;
    }
    /**
     * Returns snapshot array of active highlights (used by popup/telemetry).
     * @returns Active AppliedHighlightItem list
     */
    getAppliedItems() {
      return Array.from(this.activeItems.values());
    }
    /**
     * Removes a single highlight immediately (e.g., when user marks it irrelevant).
     * @param id - Highlight ID to dismiss
     */
    dismissHighlight(id) {
      const existing = this.activeItems.get(id);
      if (!existing) return;
      this.activeItems.delete(id);
      if (supportsCssHighlightApi()) {
        this.syncNativeRegistry();
        return;
      }
      for (let i = this.fallbackMarks.length - 1; i >= 0; i--) {
        const mark = this.fallbackMarks[i];
        if (mark.dataset.athId === id) {
          const parent = mark.parentNode;
          if (parent) {
            while (mark.firstChild) parent.insertBefore(mark.firstChild, mark);
            parent.removeChild(mark);
            parent.normalize();
          }
          this.fallbackMarks.splice(i, 1);
        }
      }
    }
    /**
     * Hit-tests active custom highlights at viewport coordinates `(clientX, clientY)` using native
     * `CSS.highlights.highlightsFromPoint()` (Chrome 140+) or bounding-rect fallback.
     * @param clientX - Viewport X coordinate
     * @param clientY - Viewport Y coordinate
     * @returns Matching AppliedHighlightItem or null
     */
    findHighlightAtPoint(clientX, clientY) {
      if (this.activeItems.size === 0) return null;
      if (supportsCssHighlightApi() && typeof CSS.highlights.highlightsFromPoint === "function") {
        try {
          const hits = CSS.highlights.highlightsFromPoint(clientX, clientY);
          for (const hit of hits) {
            for (const abstractRange of hit.ranges) {
              const matchedId = this.rangeToId.get(abstractRange);
              if (matchedId) {
                const found = this.activeItems.get(matchedId);
                if (found) return found;
              }
            }
          }
          return null;
        } catch {
        }
      }
      for (const item of this.activeItems.values()) {
        for (const range of item.ranges) {
          if (!range.startContainer.isConnected) continue;
          const bbox = range.getBoundingClientRect();
          if (clientX < bbox.left - 2 || clientX > bbox.right + 2 || clientY < bbox.top - 2 || clientY > bbox.bottom + 2) {
            continue;
          }
          const rects = range.getClientRects();
          for (let i = 0; i < rects.length; i++) {
            const r = rects[i];
            if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
              return item;
            }
          }
        }
      }
      return null;
    }
  };

  // src/shared/url-matcher.ts
  function extractHostname(rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return "";
      }
      return parsed.hostname.toLowerCase();
    } catch {
      return "";
    }
  }
  function isSupportedWebUrl(rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }
  function compileExclusionPattern(pattern) {
    const trimmed = pattern.trim().toLowerCase();
    if (!trimmed) return null;
    const isUrlPattern = trimmed.includes("/") || trimmed.includes("://");
    const escaped = trimmed.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
    if (isUrlPattern) {
      return { mode: "url", regex: new RegExp(`^${escaped}`, "i") };
    }
    const hostPattern = trimmed.startsWith("*.") ? `^(.+\\.)?${escaped.slice(4)}$` : `^(.*\\.)?${escaped}$`;
    return { mode: "host", regex: new RegExp(hostPattern, "i") };
  }
  function isUrlExcluded(rawUrl, excludedPatterns) {
    if (!isSupportedWebUrl(rawUrl) || excludedPatterns.length === 0) {
      return false;
    }
    const normalizedUrl = rawUrl.toLowerCase();
    const hostname = extractHostname(rawUrl);
    if (!hostname) return true;
    for (const rule of excludedPatterns) {
      const compiled = compileExclusionPattern(rule);
      if (!compiled) continue;
      if (compiled.mode === "host" && compiled.regex.test(hostname)) {
        return true;
      }
      if (compiled.mode === "url" && compiled.regex.test(normalizedUrl)) {
        return true;
      }
    }
    return false;
  }
  function isHostPaused(hostname, pausedHosts) {
    if (!hostname) return false;
    const target = hostname.toLowerCase();
    return pausedHosts.some((h) => h.toLowerCase() === target);
  }

  // src/content/feedback-ui.ts
  var FeedbackOverlayController = class {
    doc;
    win;
    renderer;
    callbacks;
    host = null;
    pillEl = null;
    badgeEl = null;
    toastEl = null;
    currentItem = null;
    hoverTimer = null;
    hideTimer = null;
    lastMoveCheck = 0;
    enabled = true;
    pointerOverPill = false;
    /**
     * Initializes the feedback overlay controller.
     * @param win - Target Window
     * @param doc - Target Document
     * @param renderer - Active HighlightRenderer for hit-testing
     * @param callbacks - Feedback handler callbacks
     */
    constructor(win, doc, renderer, callbacks) {
      this.win = win;
      this.doc = doc;
      this.renderer = renderer;
      this.callbacks = callbacks;
    }
    /**
     * Attaches global throttled mouse listeners and mounts the Shadow DOM host lazily.
     */
    start() {
      this.doc.addEventListener("mousemove", this.onMouseMove, { passive: true });
      this.win.addEventListener("scroll", this.onViewportChange, { passive: true });
    }
    /**
     * Enables or disables hover pill visibility dynamically when settings change.
     * @param active - Whether feedback controls should appear
     */
    setEnabled(active) {
      this.enabled = active;
      if (!active) {
        this.hidePill();
      }
    }
    /**
     * Displays a concise ephemeral toast notification inside the isolated Shadow UI.
     * @param message - Toast message text
     */
    showToast(message) {
      this.ensureMounted();
      if (!this.toastEl) return;
      this.toastEl.textContent = message;
      this.toastEl.classList.add("visible");
      setTimeout(() => {
        this.toastEl?.classList.remove("visible");
      }, 2200);
    }
    /**
     * Cleans up all listeners, timers, and the Shadow DOM host node.
     */
    destroy() {
      this.doc.removeEventListener("mousemove", this.onMouseMove);
      this.win.removeEventListener("scroll", this.onViewportChange);
      if (this.hoverTimer) clearTimeout(this.hoverTimer);
      if (this.hideTimer) clearTimeout(this.hideTimer);
      this.host?.remove();
      this.host = null;
      this.pillEl = null;
    }
    /**
     * Creates the isolated closed Shadow DOM host once on demand.
     */
    ensureMounted() {
      if (this.host && this.host.isConnected) return;
      const host = this.doc.createElement("div");
      host.id = "ath-extension-root";
      host.className = "ath-ignore";
      host.style.cssText = "all: initial; position: fixed; z-index: 2147483646; pointer-events: none; top: 0; left: 0;";
      const shadow = host.attachShadow({ mode: "closed" });
      const style = this.doc.createElement("style");
      style.textContent = `
      .ath-pill {
        position: fixed;
        display: none;
        align-items: center;
        gap: 6px;
        padding: 4px 8px;
        border-radius: 999px;
        background: rgba(15, 23, 42, 0.94);
        color: #f8fafc;
        border: 1px solid rgba(148, 163, 184, 0.28);
        box-shadow: 0 8px 24px rgba(2, 6, 23, 0.35);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 11px;
        line-height: 1;
        pointer-events: auto;
        backdrop-filter: blur(8px);
        user-select: none;
      }
      .ath-pill.visible { display: inline-flex; }
      .ath-badge {
        color: #fde047;
        font-weight: 600;
        padding-right: 4px;
        border-right: 1px solid rgba(148, 163, 184, 0.25);
        white-space: nowrap;
      }
      .ath-btn {
        border: none;
        background: rgba(255, 255, 255, 0.08);
        color: #e2e8f0;
        border-radius: 999px;
        padding: 3px 7px;
        font-size: 11px;
        cursor: pointer;
        transition: background 120ms ease, color 120ms ease;
      }
      .ath-btn:hover { background: rgba(255, 255, 255, 0.18); color: #ffffff; }
      .ath-btn.good:hover { background: rgba(16, 185, 129, 0.3); color: #6ee7b7; }
      .ath-btn.bad:hover { background: rgba(244, 63, 94, 0.3); color: #fda4af; }
      .ath-toast {
        position: fixed;
        right: 18px;
        bottom: 18px;
        padding: 8px 13px;
        border-radius: 10px;
        background: rgba(15, 23, 42, 0.94);
        color: #f8fafc;
        border: 1px solid rgba(250, 204, 21, 0.35);
        box-shadow: 0 10px 25px rgba(2, 6, 23, 0.35);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 12px;
        opacity: 0;
        transform: translateY(6px);
        transition: opacity 150ms ease, transform 150ms ease;
        pointer-events: none;
      }
      .ath-toast.visible { opacity: 1; transform: translateY(0); }
    `;
      const pill = this.doc.createElement("div");
      pill.className = "ath-pill";
      pill.setAttribute("role", "toolbar");
      pill.setAttribute("aria-label", "ATH highlight feedback");
      const badge = this.doc.createElement("span");
      badge.className = "ath-badge";
      const usefulBtn = this.doc.createElement("button");
      usefulBtn.type = "button";
      usefulBtn.className = "ath-btn good";
      usefulBtn.textContent = "Useful";
      usefulBtn.title = "Mark this highlight as useful";
      usefulBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!this.currentItem) return;
        this.callbacks.onRateHighlight(this.currentItem, "useful");
        this.hidePill();
        this.showToast("Saved: useful highlight preference");
      });
      const badBtn = this.doc.createElement("button");
      badBtn.type = "button";
      badBtn.className = "ath-btn bad";
      badBtn.textContent = "Irrelevant";
      badBtn.title = "Hide this highlight and tune future scoring";
      badBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!this.currentItem) return;
        this.callbacks.onRateHighlight(this.currentItem, "irrelevant");
        this.hidePill();
        this.showToast("Removed & learned from feedback");
      });
      pill.addEventListener("mouseenter", () => {
        this.pointerOverPill = true;
        if (this.hideTimer) clearTimeout(this.hideTimer);
      });
      pill.addEventListener("mouseleave", () => {
        this.pointerOverPill = false;
        this.scheduleHide();
      });
      pill.append(badge, usefulBtn, badBtn);
      const toast = this.doc.createElement("div");
      toast.className = "ath-toast";
      shadow.append(style, pill, toast);
      (this.doc.documentElement ?? this.doc.body)?.appendChild(host);
      this.host = host;
      this.pillEl = pill;
      this.badgeEl = badge;
      this.toastEl = toast;
    }
    onMouseMove = (event) => {
      if (!this.enabled || this.pointerOverPill || this.renderer.getCount() === 0) return;
      const now = performance.now();
      if (now - this.lastMoveCheck < 120) return;
      this.lastMoveCheck = now;
      if (this.hoverTimer) {
        clearTimeout(this.hoverTimer);
        this.hoverTimer = null;
      }
      const hit = this.renderer.findHighlightAtPoint(event.clientX, event.clientY);
      if (!hit) {
        this.scheduleHide();
        return;
      }
      if (this.hideTimer) {
        clearTimeout(this.hideTimer);
        this.hideTimer = null;
      }
      this.hoverTimer = setTimeout(() => {
        this.showPillForItem(hit, event.clientX);
      }, 260);
    };
    onViewportChange = () => {
      this.hidePill();
    };
    /**
     * Positions and displays the feedback pill just above the hovered highlighted phrase.
     * @param item - Hit highlight item
     * @param cursorX - Pointer viewport X coordinate
     */
    showPillForItem(item, cursorX) {
      this.ensureMounted();
      if (!this.pillEl || !this.badgeEl || !item.range.startContainer.isConnected) return;
      this.currentItem = item;
      const reasonText = item.highlight.reasons[0] ?? "Key Insight";
      const pct = Math.round(item.highlight.score * 100);
      this.badgeEl.textContent = `${reasonText} \xB7 ${pct}%`;
      const rect = item.range.getBoundingClientRect();
      const topPos = rect.top > 40 ? rect.top - 32 : rect.bottom + 6;
      const leftPos = Math.max(12, Math.min(this.win.innerWidth - 230, cursorX - 95));
      this.pillEl.style.top = `${Math.round(topPos)}px`;
      this.pillEl.style.left = `${Math.round(leftPos)}px`;
      this.pillEl.classList.add("visible");
    }
    /**
     * Schedules a delayed hide so the user can move the pointer from the text onto the pill.
     */
    scheduleHide() {
      if (this.hideTimer) clearTimeout(this.hideTimer);
      this.hideTimer = setTimeout(() => {
        if (!this.pointerOverPill) {
          this.hidePill();
        }
      }, 280);
    }
    /**
     * Immediately hides the floating feedback pill.
     */
    hidePill() {
      if (this.hoverTimer) {
        clearTimeout(this.hoverTimer);
        this.hoverTimer = null;
      }
      this.pillEl?.classList.remove("visible");
      this.currentItem = null;
    }
  };

  // src/content/scheduler.ts
  function createDebounced(fn, delayMs) {
    let timerId = null;
    const debounced = (...args) => {
      if (timerId !== null) clearTimeout(timerId);
      timerId = setTimeout(() => {
        timerId = null;
        fn(...args);
      }, delayMs);
    };
    debounced.cancel = () => {
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
    };
    return debounced;
  }
  var IdleChunkScheduler = class {
    queue = [];
    pendingIdleId = null;
    pendingTimerId = null;
    destroyed = false;
    /**
     * Appends a unit of work and ensures an idle flush is scheduled.
     * @param task - Work callback
     */
    enqueue(task) {
      if (this.destroyed) return;
      this.queue.push(task);
      this.scheduleFlush();
    }
    /**
     * Cancels all queued work and pending browser callbacks without permanently disabling the scheduler.
     */
    clearPending() {
      this.queue.length = 0;
      if (this.pendingIdleId !== null && typeof cancelIdleCallback === "function") {
        cancelIdleCallback(this.pendingIdleId);
        this.pendingIdleId = null;
      }
      if (this.pendingTimerId !== null) {
        clearTimeout(this.pendingTimerId);
        this.pendingTimerId = null;
      }
    }
    /**
     * Permanently cancels pending work during content script teardown.
     */
    destroy() {
      this.destroyed = true;
      this.clearPending();
    }
    /**
     * Schedules the next idle execution window using requestIdleCallback or a 16ms fallback.
     */
    scheduleFlush() {
      if (this.pendingIdleId !== null || this.pendingTimerId !== null || this.queue.length === 0) {
        return;
      }
      if (typeof requestIdleCallback === "function") {
        this.pendingIdleId = requestIdleCallback(
          (deadline) => {
            this.pendingIdleId = null;
            this.drainSlice(deadline);
          },
          { timeout: 350 }
        );
      } else {
        this.pendingTimerId = setTimeout(() => {
          this.pendingTimerId = null;
          const start = performance.now();
          this.drainSlice({
            didTimeout: false,
            timeRemaining: () => Math.max(0, 6 - (performance.now() - start))
          });
        }, 16);
      }
    }
    /**
     * Executes queued callbacks until the idle budget expires or the queue empties.
     * @param deadline - IdleDeadline or fallback budget object
     */
    drainSlice(deadline) {
      if (this.destroyed) return;
      let ran = 0;
      while (this.queue.length > 0 && (deadline.timeRemaining() > 1.5 || deadline.didTimeout && ran === 0)) {
        const next = this.queue.shift();
        if (!next) break;
        next();
        ran += 1;
      }
      if (this.queue.length > 0) {
        this.scheduleFlush();
      }
    }
  };

  // src/content/observer-manager.ts
  var IGNORED_MUTATION_TAGS = /* @__PURE__ */ new Set([
    "SCRIPT",
    "STYLE",
    "LINK",
    "META",
    "NOSCRIPT",
    "SVG",
    "PATH",
    "BR",
    "HR"
  ]);
  var PageLifecycleManager = class {
    doc;
    win;
    handlers;
    mutationObserver = null;
    pendingElements = /* @__PURE__ */ new Set();
    lastUrl;
    flushIncremental;
    flushNavigation;
    started = false;
    /**
     * Creates a lifecycle manager bound to a window/document pair.
     * @param win - Target Window
     * @param doc - Target Document
     * @param handlers - Incremental node and SPA navigation callbacks
     */
    constructor(win, doc, handlers) {
      this.win = win;
      this.doc = doc;
      this.handlers = handlers;
      this.lastUrl = win.location.href;
      this.flushIncremental = createDebounced(() => {
        if (this.pendingElements.size === 0) return;
        const rawBatch = Array.from(this.pendingElements);
        this.pendingElements.clear();
        const batchSet = new Set(rawBatch);
        const batch = rawBatch.filter((el) => {
          let cur = el.parentElement;
          while (cur) {
            if (batchSet.has(cur)) return false;
            cur = cur.parentElement;
          }
          return true;
        });
        this.handlers.onIncrementalNodes(batch);
      }, 300);
      this.flushNavigation = createDebounced((nextUrl) => {
        this.pendingElements.clear();
        this.flushIncremental.cancel();
        this.handlers.onSpaNavigate(nextUrl);
      }, 280);
    }
    /**
     * Starts observing childList DOM additions and SPA navigation events.
     */
    start() {
      if (this.started) return;
      this.started = true;
      const target = this.doc.body ?? this.doc.documentElement;
      const MutationObsCtor = this.win.MutationObserver ?? (typeof MutationObserver === "function" ? MutationObserver : void 0);
      if (target && MutationObsCtor) {
        this.mutationObserver = new MutationObsCtor((mutations) => {
          this.handleMutations(mutations);
        });
        this.mutationObserver.observe(target, {
          childList: true,
          subtree: true,
          characterData: true
        });
      }
      this.win.addEventListener("popstate", this.onUrlEvent);
      this.win.addEventListener("hashchange", this.onUrlEvent);
      this.win.navigation?.addEventListener("navigatesuccess", this.onNavigationApiEvent);
    }
    /**
     * Temporarily pauses DOM mutation observation (e.g. when extension is disabled or site is paused)
     * without tearing down SPA navigation listeners.
     */
    pauseObserver() {
      this.flushIncremental.cancel();
      this.pendingElements.clear();
      if (this.mutationObserver) {
        this.mutationObserver.disconnect();
      }
    }
    /**
     * Resumes DOM mutation observation after being paused.
     */
    resumeObserver() {
      if (!this.started || !this.mutationObserver) return;
      const target = this.doc.body ?? this.doc.documentElement;
      if (target) {
        this.mutationObserver.observe(target, {
          childList: true,
          subtree: true,
          characterData: true
        });
      }
    }
    /**
     * Allows external signals (e.g., chrome.webNavigation.onHistoryStateUpdated from background)
     * to notify the manager of an SPA route transition immediately.
     * @param url - Reported new URL
     */
    notifyExternalNavigation(url) {
      if (!url || url === this.lastUrl) return;
      this.lastUrl = url;
      this.flushNavigation(url);
    }
    /**
     * Disconnects all observers, cancels pending timers, and unregisters window listeners.
     */
    destroy() {
      this.started = false;
      this.flushIncremental.cancel();
      this.flushNavigation.cancel();
      this.pendingElements.clear();
      if (this.mutationObserver) {
        this.mutationObserver.disconnect();
        this.mutationObserver = null;
      }
      this.win.removeEventListener("popstate", this.onUrlEvent);
      this.win.removeEventListener("hashchange", this.onUrlEvent);
      this.win.navigation?.removeEventListener("navigatesuccess", this.onNavigationApiEvent);
    }
    /**
     * Filters MutationObserver records to ignore extension-owned nodes and trivial non-text updates.
     * @param mutations - Browser MutationRecord list
     */
    handleMutations(mutations) {
      const currentUrl = this.win.location.href;
      if (currentUrl !== this.lastUrl) {
        this.lastUrl = currentUrl;
        this.flushNavigation(currentUrl);
        return;
      }
      let queuedAny = false;
      for (const m of mutations) {
        if (m.type === "characterData") {
          const parentEl = m.target.parentElement;
          if (parentEl && !IGNORED_MUTATION_TAGS.has(parentEl.tagName.toUpperCase()) && m.target.data.trim().length >= 20 && !parentEl.closest?.("#ath-extension-root, #ath-dynamic-theme-styles")) {
            this.pendingElements.add(parentEl);
            queuedAny = true;
          }
          continue;
        }
        if (m.type !== "childList" || m.addedNodes.length === 0) continue;
        const targetEl = m.target;
        if (targetEl && (targetEl.id === "ath-extension-root" || targetEl.id === "ath-dynamic-theme-styles" || targetEl.closest?.("#ath-extension-root, #ath-dynamic-theme-styles"))) {
          continue;
        }
        for (let i = 0; i < m.addedNodes.length; i++) {
          const node = m.addedNodes[i];
          if (node.nodeType === 3) {
            if (targetEl && targetEl.nodeType === 1 && !IGNORED_MUTATION_TAGS.has(targetEl.tagName.toUpperCase()) && node.data.trim().length >= 20) {
              this.pendingElements.add(targetEl);
              queuedAny = true;
            }
            continue;
          }
          if (node.nodeType !== 1) continue;
          const el = node;
          if (el.id === "ath-extension-root" || el.id === "ath-dynamic-theme-styles") continue;
          if (IGNORED_MUTATION_TAGS.has(el.tagName.toUpperCase())) continue;
          if (!el.firstChild) continue;
          if (el.firstChild === el.lastChild && el.firstChild.nodeType === 3 && el.firstChild.data.trim().length < 20) {
            continue;
          }
          this.pendingElements.add(el);
          queuedAny = true;
        }
      }
      if (queuedAny) {
        if (this.pendingElements.size > 160) {
          const trimmed = Array.from(this.pendingElements).slice(-120);
          this.pendingElements = new Set(trimmed);
        }
        this.flushIncremental();
      }
    }
    onUrlEvent = () => {
      const currentUrl = this.win.location.href;
      if (currentUrl !== this.lastUrl) {
        this.lastUrl = currentUrl;
        this.flushNavigation(currentUrl);
      }
    };
    onNavigationApiEvent = () => {
      const currentUrl = this.win.location.href;
      if (currentUrl !== this.lastUrl) {
        this.lastUrl = currentUrl;
        this.flushNavigation(currentUrl);
      }
    };
  };

  // src/content/content-script.ts
  var MAX_FINGERPRINT_CACHE = 1500;
  var AthContentRuntime = class {
    settings = structuredClone(DEFAULT_SETTINGS);
    renderer = new HighlightRenderer(document);
    scheduler = new IdleChunkScheduler();
    lifecycle;
    feedbackUi;
    processedElements = /* @__PURE__ */ new WeakSet();
    seenFingerprints = /* @__PURE__ */ new Set();
    lastAnalysis = null;
    manualCleared = false;
    pendingFullAnalysis = false;
    activeAnalysisPromise = null;
    cachedLlmSiteUrl = null;
    cachedLlmSiteValue = false;
    llmRefreshTimer = null;
    llmStreamingRetries = 0;
    metrics = {
      initialProcessingMs: 0,
      domTraversalMs: 0,
      classificationMs: 0,
      scoringMs: 0,
      renderMs: 0,
      processedNodes: 0,
      extractedBlocks: 0,
      candidateSentences: 0,
      highlightedCount: 0,
      usedHeapMB: null,
      lastUpdatedAt: Date.now()
    };
    /**
     * Constructs the runtime controller and binds lifecycle and feedback components.
     */
    constructor() {
      this.lifecycle = new PageLifecycleManager(window, document, {
        onIncrementalNodes: (roots) => this.queueIncrementalBatch(roots),
        onSpaNavigate: () => this.handleSpaNavigation()
      });
      this.feedbackUi = new FeedbackOverlayController(window, document, this.renderer, {
        onRateHighlight: (item, kind) => this.handleHighlightRating(item, kind)
      });
    }
    /**
     * Initializes storage preferences, observers, message handlers, and initial webpage scan.
     */
    async init() {
      if (!isSupportedWebUrl(location.href)) return;
      this.settings = await loadSettings();
      const state = this.getSiteActivityState();
      this.feedbackUi.setEnabled(state.shouldHighlight && this.settings.showFeedbackControls);
      this.feedbackUi.start();
      this.lifecycle.start();
      if (!state.shouldHighlight) {
        this.lifecycle.pauseObserver();
      }
      this.registerListeners();
      if (!state.shouldHighlight) {
        this.notifyBadge(0, state.paused, state.excluded);
        return;
      }
      this.pendingFullAnalysis = true;
      this.scheduler.enqueue(() => {
        this.pendingFullAnalysis = false;
        void this.runFullAnalysis();
      });
    }
    /**
     * Returns cached LLM chat site detection for the current URL to avoid repeated DOM queries.
     */
    checkIsLlmSite() {
      const href = location.href;
      if (this.cachedLlmSiteUrl !== href) {
        this.cachedLlmSiteUrl = href;
        this.cachedLlmSiteValue = isLlmChatSite(document);
      }
      return this.cachedLlmSiteValue;
    }
    /**
     * Evaluates whether highlighting is currently allowed on this URL under user settings.
     * @returns Activity flags for current page
     */
    getSiteActivityState() {
      const url = location.href;
      const hostname = extractHostname(url);
      const paused = isHostPaused(hostname, this.settings.pausedHosts);
      const excluded = isUrlExcluded(url, this.settings.excludedPatterns);
      const shouldHighlight = this.settings.enabled && !paused && !excluded && !this.manualCleared;
      return { hostname, paused, excluded, shouldHighlight };
    }
    /**
     * Performs a clean full-document extraction, classification, scoring, and render pass,
     * coalescing concurrent triggers (e.g., tab switch + visibilitychange).
     */
    async runFullAnalysis() {
      if (this.activeAnalysisPromise) {
        return this.activeAnalysisPromise;
      }
      const task = (async () => {
        this.pendingFullAnalysis = false;
        this.scheduler.clearPending();
        this.processedElements = /* @__PURE__ */ new WeakSet();
        this.seenFingerprints.clear();
        const state = this.getSiteActivityState();
        if (!state.shouldHighlight) {
          this.lifecycle.pauseObserver();
          this.feedbackUi.setEnabled(false);
          this.renderer.clearAll();
          this.metrics.highlightedCount = 0;
          this.metrics.lastUpdatedAt = Date.now();
          this.notifyBadge(0, state.paused, state.excluded);
          return;
        }
        this.lifecycle.resumeObserver();
        this.feedbackUi.setEnabled(this.settings.showFeedbackControls);
        const analysis = analyzeDocument(document, this.settings);
        this.lastAnalysis = analysis;
        for (const b of analysis.blocks) {
          this.processedElements.add(b.element);
          this.rememberFingerprint(b.fingerprint);
        }
        const renderStart = performance.now();
        const appliedCount = this.renderer.apply(analysis.highlights, this.settings, true);
        const renderMs = Number((performance.now() - renderStart).toFixed(2));
        this.metrics = {
          ...analysis.metrics,
          renderMs,
          highlightedCount: this.renderer.getCount(),
          lastUpdatedAt: Date.now()
        };
        this.notifyBadge(appliedCount, state.paused, state.excluded);
      })();
      this.activeAnalysisPromise = task;
      try {
        await task;
      } finally {
        if (this.activeAnalysisPromise === task) {
          this.activeAnalysisPromise = null;
        }
      }
    }
    /**
     * Queues newly added infinite-scroll or dynamic DOM subtrees into bounded idle frames.
     * On conversational LLM sites, waits for streaming to settle and re-highlights only the
     * latest 2-3 assistant turns from the bottom.
     * @param roots - Mutated root elements from MutationObserver
     */
    queueIncrementalBatch(roots) {
      const state = this.getSiteActivityState();
      if (!state.shouldHighlight) return;
      if (this.checkIsLlmSite()) {
        this.scheduleLlmRefresh();
        return;
      }
      if (!this.lastAnalysis || this.lastAnalysis.blocks.length === 0) {
        if (!this.pendingFullAnalysis) {
          this.pendingFullAnalysis = true;
          this.scheduler.enqueue(() => {
            this.pendingFullAnalysis = false;
            void this.runFullAnalysis();
          });
        }
        return;
      }
      for (const root of roots) {
        if (!root.isConnected || this.processedElements.has(root)) continue;
        this.scheduler.enqueue(() => {
          this.processIncrementalSubtree(root);
        });
      }
    }
    /**
     * Debounces LLM streaming mutations and refreshes highlights on the latest bottom turns
     * once generation settles.
     */
    scheduleLlmRefresh(delayMs = 750) {
      if (this.llmRefreshTimer !== null) {
        window.clearTimeout(this.llmRefreshTimer);
        this.llmRefreshTimer = null;
      }
      this.llmRefreshTimer = window.setTimeout(() => {
        this.llmRefreshTimer = null;
        const state = this.getSiteActivityState();
        if (!state.shouldHighlight) return;
        if (isLlmStreaming(document) && this.llmStreamingRetries < 20) {
          this.llmStreamingRetries += 1;
          this.scheduleLlmRefresh(650);
          return;
        }
        this.llmStreamingRetries = 0;
        void this.runFullAnalysis();
      }, delayMs);
    }
    /**
     * Analyzes and highlights only newly injected elements without re-scanning the entire page.
     * @param root - Newly mounted DOM subtree root
     */
    processIncrementalSubtree(root) {
      const state = this.getSiteActivityState();
      if (!state.shouldHighlight || !root.isConnected) return;
      const extraction = extractContentBlocks(document, {
        root,
        skipElements: this.processedElements,
        maxBlocks: 220
      });
      const freshBlocks = [];
      for (const b of extraction.blocks) {
        this.processedElements.add(b.element);
        if (!this.seenFingerprints.has(b.fingerprint)) {
          this.rememberFingerprint(b.fingerprint);
          freshBlocks.push(b);
        }
      }
      if (freshBlocks.length === 0) return;
      const metadata = this.lastAnalysis?.metadata ?? extractPageMetadata(document);
      const categoryResult = this.lastAnalysis?.categoryResult ?? {
        primary: "general",
        scores: [{ category: "general", confidence: 1 }],
        matchedSignals: []
      };
      const segments = segmentContentBlocks(freshBlocks);
      if (segments.length === 0) return;
      const { highlights } = scoreAndSelectHighlights(
        freshBlocks,
        segments,
        metadata,
        categoryResult,
        this.settings
      );
      if (highlights.length === 0) return;
      const renderStart = performance.now();
      this.renderer.apply(highlights, this.settings, false);
      const renderMs = Number((performance.now() - renderStart).toFixed(2));
      this.metrics = {
        ...this.metrics,
        processedNodes: this.metrics.processedNodes + extraction.processedNodes,
        extractedBlocks: this.metrics.extractedBlocks + freshBlocks.length,
        candidateSentences: this.metrics.candidateSentences + segments.length,
        renderMs: Number((this.metrics.renderMs + renderMs).toFixed(2)),
        highlightedCount: this.renderer.getCount(),
        lastUpdatedAt: Date.now()
      };
      this.notifyBadge(this.renderer.getCount(), state.paused, state.excluded);
    }
    /**
     * Resets stale route state cleanly when an SPA client-side route change completes.
     */
    async handleSpaNavigation() {
      if (this.llmRefreshTimer !== null) {
        window.clearTimeout(this.llmRefreshTimer);
        this.llmRefreshTimer = null;
      }
      this.cachedLlmSiteUrl = null;
      this.llmStreamingRetries = 0;
      this.manualCleared = false;
      this.renderer.clearAll();
      this.lastAnalysis = null;
      await this.runFullAnalysis();
    }
    /**
     * Stores user rating ("useful" / "irrelevant") locally and updates active highlights immediately.
     * @param item - Highlight item rated by the user
     * @param kind - Rating polarity
     */
    async handleHighlightRating(item, kind) {
      const category = this.lastAnalysis?.categoryResult.primary ?? "general";
      this.settings = await recordFeedback({
        kind,
        category,
        text: item.highlight.highlightedText,
        signals: item.highlight.signals
      });
      if (kind === "irrelevant") {
        this.renderer.dismissHighlight(item.id);
        const state = this.getSiteActivityState();
        this.metrics.highlightedCount = this.renderer.getCount();
        this.notifyBadge(this.renderer.getCount(), state.paused, state.excluded);
      }
    }
    /**
     * Learns from user-selected text marked as "missed something important".
     * @param selectionText - Explicitly selected webpage phrase
     */
    async handleMissedSelectionFeedback(selectionText) {
      const clean = selectionText.replace(/\s+/g, " ").trim();
      if (clean.length < 10) {
        this.feedbackUi.showToast("Select a full phrase or sentence first.");
        return;
      }
      const meta = this.lastAnalysis?.metadata ?? extractPageMetadata(document);
      const category = this.lastAnalysis?.categoryResult.primary ?? "general";
      const blocks = extractContentBlocks(document, { maxBlocks: 300 }).blocks;
      const model = buildLexicalModel(blocks, meta.title, meta.h1);
      const syntheticBlock = blocks[0] ?? {
        id: "ath-missed-synth",
        element: document.body,
        role: "paragraph",
        tagName: "P",
        text: clean,
        runs: [],
        headingContext: meta.h1 || meta.title,
        headingLevel: 1,
        inMainContent: true,
        linkDensity: 0,
        isAboveFold: true,
        surfaceTheme: "light",
        semanticHints: [],
        blockIndex: 0,
        totalBlocks: 1,
        fingerprint: "missed"
      };
      const { signals } = extractSegmentSignals(
        {
          id: "ath-missed-seg",
          blockId: syntheticBlock.id,
          block: syntheticBlock,
          text: clean,
          startChar: 0,
          endChar: clean.length,
          sentenceIndexInBlock: 0,
          totalSentencesInBlock: 1,
          wordCount: countWords(clean)
        },
        model
      );
      this.settings = await recordFeedback({
        kind: "missed",
        category,
        text: clean,
        signals
      });
      this.feedbackUi.showToast("Learned missed highlight preference locally");
    }
    /**
     * Keeps fingerprint cache bounded so infinite-scroll sessions never leak memory.
     * @param fp - Fingerprint string
     */
    rememberFingerprint(fp) {
      if (this.seenFingerprints.size >= MAX_FINGERPRINT_CACHE) {
        const oldest = this.seenFingerprints.values().next().value;
        if (oldest !== void 0) this.seenFingerprints.delete(oldest);
      }
      this.seenFingerprints.add(fp);
    }
    /**
     * Builds current page status snapshot for the Popup UI.
     * @returns Complete PageStatusSnapshot
     */
    buildStatusSnapshot() {
      const state = this.getSiteActivityState();
      const categoryResult = this.lastAnalysis?.categoryResult ?? {
        primary: "general",
        scores: [{ category: "general", confidence: 1 }],
        matchedSignals: []
      };
      const topReasons = Array.from(
        new Set(
          this.renderer.getAppliedItems().flatMap((i) => i.highlight.reasons)
        )
      ).slice(0, 4);
      return {
        url: location.href,
        hostname: state.hostname,
        isPausedOnSite: state.paused,
        isExcludedSite: state.excluded,
        enabled: this.settings.enabled,
        categoryResult,
        highlightCount: this.renderer.getCount(),
        topReasons,
        metrics: { ...this.metrics, highlightedCount: this.renderer.getCount() }
      };
    }
    /**
     * Registers MV3 message listeners and storage change listeners.
     */
    registerListeners() {
      if (typeof chrome !== "undefined" && chrome.runtime?.onMessage) {
        chrome.runtime.onMessage.addListener(
          (message, _sender, sendResponse) => {
            void this.handleMessage(message).then(sendResponse);
            return true;
          }
        );
      }
      if (typeof chrome !== "undefined" && chrome.storage?.onChanged) {
        chrome.storage.onChanged.addListener((changes, areaName) => {
          if (areaName !== "local" || !changes[STORAGE_KEY_SETTINGS]) return;
          const nextSettings = sanitizeSettings(changes[STORAGE_KEY_SETTINGS].newValue);
          void this.applyUpdatedSettings(nextSettings);
        });
      }
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) {
          void this.ensureHighlighted();
        }
      });
      window.addEventListener("pageshow", (event) => {
        if (event.persisted) {
          void this.ensureHighlighted();
        }
      });
      window.addEventListener("pagehide", (event) => {
        if (this.llmRefreshTimer !== null) {
          window.clearTimeout(this.llmRefreshTimer);
          this.llmRefreshTimer = null;
        }
        if (!event.persisted) {
          this.scheduler.destroy();
          this.lifecycle.destroy();
          this.feedbackUi.destroy();
        }
      });
    }
    /**
     * Ensures highlights and settings are synchronized when a tab becomes active/visible,
     * recovering from background throttling, missed storage events, or DOM re-renders.
     */
    async ensureHighlighted() {
      if (!isSupportedWebUrl(location.href)) return;
      this.lifecycle.notifyExternalNavigation(location.href);
      const latestSettings = await loadSettings();
      const settingsChanged = latestSettings.enabled !== this.settings.enabled || latestSettings.readingMode !== this.settings.readingMode || latestSettings.intensity !== this.settings.intensity || latestSettings.color !== this.settings.color || latestSettings.showFeedbackControls !== this.settings.showFeedbackControls || latestSettings.pausedHosts.length !== this.settings.pausedHosts.length || latestSettings.excludedPatterns.length !== this.settings.excludedPatterns.length || latestSettings.pausedHosts.some((h, i) => h !== this.settings.pausedHosts[i]) || latestSettings.excludedPatterns.some((p, i) => p !== this.settings.excludedPatterns[i]);
      if (settingsChanged) {
        await this.applyUpdatedSettings(latestSettings);
        return;
      }
      const state = this.getSiteActivityState();
      if (!state.shouldHighlight) {
        this.notifyBadge(0, state.paused, state.excluded);
        return;
      }
      const connectedCount = this.renderer.pruneDisconnected();
      if (this.pendingFullAnalysis || this.lastAnalysis === null || this.lastAnalysis.blocks.length === 0 || connectedCount === 0) {
        await this.runFullAnalysis();
        return;
      }
      this.notifyBadge(connectedCount, state.paused, state.excluded);
    }
    /**
     * Handles incoming popup or background messages safely.
     * @param message - Typed RuntimeMessage
     * @returns Response payload expected by caller
     */
    async handleMessage(message) {
      switch (message.type) {
        case "ATH_GET_STATUS":
          return this.buildStatusSnapshot();
        case "ATH_ENSURE_HIGHLIGHTED":
          await this.ensureHighlighted();
          return this.buildStatusSnapshot();
        case "ATH_REANALYZE":
          this.manualCleared = false;
          this.settings = await loadSettings();
          await this.runFullAnalysis();
          return this.buildStatusSnapshot();
        case "ATH_CLEAR_HIGHLIGHTS":
          this.manualCleared = true;
          if (this.llmRefreshTimer !== null) {
            window.clearTimeout(this.llmRefreshTimer);
            this.llmRefreshTimer = null;
          }
          this.scheduler.clearPending();
          this.renderer.clearAll();
          this.metrics.highlightedCount = 0;
          {
            const state = this.getSiteActivityState();
            this.notifyBadge(0, state.paused, state.excluded);
          }
          return this.buildStatusSnapshot();
        case "ATH_SETTINGS_UPDATED":
          this.manualCleared = false;
          await this.applyUpdatedSettings(sanitizeSettings(message.settings));
          return this.buildStatusSnapshot();
        case "ATH_SPA_NAVIGATED":
          this.lifecycle.notifyExternalNavigation(message.url);
          return { ok: true };
        case "ATH_MARK_MISSED_SELECTION": {
          const text = message.selectionText || window.getSelection()?.toString() || "";
          await this.handleMissedSelectionFeedback(text);
          return { ok: true };
        }
        default:
          return { ok: false };
      }
    }
    /**
     * Applies updated settings with minimal work: visual-only changes sync CSS in <1ms without
     * re-running extraction/scoring; reading-mode or activation changes trigger a fresh pass.
     * @param next - Updated ExtensionSettings
     */
    async applyUpdatedSettings(next) {
      const prev = this.settings;
      this.settings = next;
      this.feedbackUi.setEnabled(next.showFeedbackControls);
      const state = this.getSiteActivityState();
      if (!state.shouldHighlight) {
        this.lifecycle.pauseObserver();
        this.feedbackUi.setEnabled(false);
        this.scheduler.clearPending();
        this.renderer.clearAll();
        this.metrics.highlightedCount = 0;
        this.notifyBadge(0, state.paused, state.excluded);
        return;
      }
      this.lifecycle.resumeObserver();
      const requiresRescore = prev.readingMode !== next.readingMode || prev.enabled !== next.enabled || prev.pausedHosts.length !== next.pausedHosts.length || prev.excludedPatterns.length !== next.excludedPatterns.length || this.renderer.getCount() === 0;
      if (requiresRescore) {
        await this.runFullAnalysis();
      } else if (prev.color !== next.color || prev.intensity !== next.intensity) {
        this.renderer.syncTheme(next);
      }
    }
    /**
     * Sends tab badge status to the background service worker without throwing outside extension context.
     * @param count - Active highlight count
     * @param paused - Site pause state
     * @param excluded - Global exclusion state
     */
    notifyBadge(count, paused, excluded) {
      if (typeof chrome !== "undefined" && chrome.runtime?.sendMessage) {
        chrome.runtime.sendMessage({ type: "ATH_UPDATE_BADGE", count, paused, excluded }).catch(() => {
        });
      }
    }
  };
  if (typeof window !== "undefined" && !window.__ATH_CONTENT_SCRIPT_LOADED__) {
    window.__ATH_CONTENT_SCRIPT_LOADED__ = true;
    const runtime = new AthContentRuntime();
    void runtime.init();
  }
})();
