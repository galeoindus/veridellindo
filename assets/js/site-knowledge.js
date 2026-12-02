/* Veridellindo — the site's own record of itself.
 *
 * The assistant could research the world and say nothing reliable about the
 * page it was running on. This file is the answer to that: the facts a reader
 * asks about the site itself — who made it, when it started, which version they
 * are on, what it does, what it stores and where the code lives — written down
 * once, here, and used in two places:
 *
 *   1. `prompt()` is appended to the assistant's system prompt, so a model
 *      answer about the site is grounded in these lines instead of guessed.
 *   2. `answer()` answers the exact-fact questions (who, when, which version,
 *      licence, source code) without calling a model at all — the same answer
 *      on a phone with no network, and no chance of a wrong version number.
 *
 * Plain script, no imports: /amigo/ loads it with a normal <script> tag.
 * Nothing here is private — it is the same information the site publishes on
 * /help, /how-it-works and #/credits.
 */
(function () {
  'use strict';

  function meta(name) {
    try {
      var node = document.querySelector('meta[name="' + name + '"]');
      return node ? String(node.getAttribute('content') || '') : '';
    } catch (e) { return ''; }
  }

  var version = meta('veridell-version') || 'unknown';
  var build = meta('veridell-build') || '';

  var facts = {
    name: 'Veridellindo',
    tagline: 'Every answer, with its source.',
    site: 'https://veridellindo.pages.dev',
    repo: 'https://github.com/galeoindus/veridellindo',
    licence: 'MIT',
    maker: 'Bhola Kumar',
    makerHandle: 'galeoindus',
    makerUrl: 'https://github.com/galeoindus',
    firstCommit: '14 November 2026',
    version: version,
    build: build,
    what: 'A knowledge research and discovery site: ask a question in your own words and get a direct answer built from Wikipedia and Wikidata, with the source attached — or open the topic as a structured breakdown.',
    stack: 'Plain HTML, CSS and JavaScript with no front-end framework, served as static files from Cloudflare Pages. Cloudflare Pages Functions serve the AI endpoints and /api/wiki, the same-origin Wikimedia reader every page reads through; no key is needed.',
    independence: 'An independent project. It is not part of, or endorsed by, the Wikimedia Foundation; it reads Wikipedia through its public API and links every answer back to the article it came from.',
    languages: 'The interface is English and हिन्दी. Content can be read in 117 languages, and questions can be asked in any of them.',
    privacy: 'No account and no sign-in. Bookmarks, reading history, saved answers and chat history stay in this browser (IndexedDB with a localStorage fallback). Questions go to the site’s own endpoint, which holds the model credentials on the server; no key is ever sent to the browser.',
    free: 'Free to use and open source under the MIT licence. There is no paid tier and no ad. The one third-party script is Microsoft Clarity, which measures page use; the Privacy page describes it and a Do Not Track signal stops it loading.',
  };

  var pages = [
    { path: '/', what: 'Home: ask a question, or open one of the suggested topics.' },
    { path: '#/ask?q=…', what: 'A direct answer to a question, in question-by-question lines, with its sources.' },
    { path: '#/search?q=…', what: 'Matching articles as cards.' },
    { path: '#/article/<Title>', what: 'An article opened as a Veridellindo breakdown: evidence, numbered topics, facts, sources, method, plus the full text and Markdown.' },
    { path: '#/today', what: 'On this day — events, births, deaths and holidays for any date.' },
    { path: '#/explore', what: 'Categories and the most-read articles right now.' },
    { path: '#/library?q=…', what: 'One search across every free, keyless source the site knows, grouped by source.' },
    { path: '#/sources', what: 'Every source, what it is, and the licence it is used under.' },
    { path: '#/bookmarks', what: 'Saved articles, kept on this device.' },
    { path: '#/history', what: 'Reading history, kept on this device.' },
    { path: '#/credits', what: 'Who made the site, what it runs on, and the licences.' },
    { path: '/articles/<slug>/', what: 'The 13 published topic articles, as complete, indexable pages.' },
    { path: '/topics/', what: 'Every topic the site publishes.' },
    { path: '/questions/', what: 'Common questions, each answered from a published article.' },
    { path: '/help/', what: 'How to use the site: search versus ask, saving, shortcuts, offline behaviour.' },
    { path: '/how-it-works/', what: 'How an answer is built, which APIs are used, and what the site never does.' },
    { path: '/amigo/', what: 'Amigo — this chat interface.' },
  ];

  var features = [
    'Ask a question and get a sourced answer; open the same thing as a structured article breakdown.',
    'Search, topics, an on-this-day timeline, an explore page and a cross-source library search.',
    'Thirteen published articles with references, plus Markdown export of any answer or article.',
    'Translation of an article into 117 languages, with the source text kept beside it.',
    'Bookmarks and reading history that never leave the device.',
    'Light, dark and system themes, a reading-comfort mode, and a reading-progress bar.',
    'Installable from the browser menu as a shortcut (manifest and icons); there is no service worker, so every page needs a connection to load.',
    'Amigo: a chat interface with saved local history, live-source research, file and photo reading, voice input, read-aloud and image generation.',
  ];

  var sources = [
    'Wikipedia (article text, summaries and search)', 'Wikidata (facts and identifiers)',
    'Wikimedia Commons (images)', 'Open Library and Gutendex (books)',
    'Crossref, OpenAlex, Europe PMC, DOAJ and NCBI (research papers)',
    'DuckDuckGo (web results)', 'Hacker News and GDELT (news)', 'GitHub (repositories and issues)',
    'Open-Meteo (weather)', 'MyMemory and Google Translate (translation)',
  ];

  /* The exact-fact questions. Each pattern is deliberately narrow: a question
     that merely contains the word "site" is not a question about this site, and
     a chat that hijacks ordinary conversation to recite its own version number
     is worse than one that does not. */
  var FAQ = [
    {
      id: 'maker',
      // Order-independent on purpose: "who built this site" and "when was this
      // website launched" put the same three ideas in different orders.
      test: /(?=.*(?:who|whose|developer|creator|owner|maker|maintainer|founder|kisne|kaun|\u0915\u093f\u0938\u0928\u0947|\u0915\u094c\u0928))(?=.*(?:site|website|web ?page|app\b|project|veridellindo|veridell|\u0938\u093e\u0907\u091f|\u0935\u0947\u092c\u0938\u093e\u0907\u091f))(?=.*(?:made|built|develop|created|wrote|coded|designed|owns|runs|maintain|banaya|banai|\u092c\u0928\u093e\u092f\u093e|\u092c\u0928\u093e\u0908|\u092c\u0928\u093e))/i,
      en: 'Veridellindo is built and maintained by **Bhola Kumar** ([@galeoindus on GitHub](https://github.com/galeoindus)), as an independent project. The source is public at [github.com/galeoindus/veridellindo](https://github.com/galeoindus/veridellindo), and the credits page (#/credits) lists the people, tools and open-knowledge projects behind it.',
      hi: 'Veridellindo को **भोला कुमार** ([GitHub पर @galeoindus](https://github.com/galeoindus)) ने बनाया है और संभालते हैं — यह एक स्वतंत्र प्रोजेक्ट है। सोर्स कोड [github.com/galeoindus/veridellindo](https://github.com/galeoindus/veridellindo) पर सार्वजनिक है, और #/credits पेज पर साइट के पीछे के लोग, टूल और ओपन-नॉलेज प्रोजेक्ट्स दिए हैं।',
    },
    {
      id: 'started',
      test: /(?=.*(?:when|what year|kab|\u0915\u092c))(?=.*(?:site|website|web ?page|project|veridellindo|veridell|\u0938\u093e\u0907\u091f|\u0935\u0947\u092c\u0938\u093e\u0907\u091f))(?=.*(?:start|launch|built|build|made|created|released|went live|began|begin|bana|bani|shuru|\u092c\u0928\u093e|\u092c\u0928\u0940|\u092c\u0928\u093e\u092f\u093e|\u0936\u0941\u0930\u0942))/i,
      en: 'The project began on **14 November 2026** — that is the first commit in the public repository. It has been rebuilt and renamed since: the site is **Veridellindo** now, and the version you are reading is **v' + version + (build ? ' (build ' + build + ')' : '') + '**.',
      hi: 'प्रोजेक्ट **14 नवंबर 2026** को शुरू हुआ — यही पब्लिक रिपॉज़िटरी का पहला कमिट है। उसके बाद साइट कई बार बदली और नाम भी बदला: अब यह **Veridellindo** है, और आप जो वर्जन पढ़ रहे हैं वह **v' + version + (build ? ' (बिल्ड ' + build + ')' : '') + '** है।',
    },
    {
      id: 'version',
      test: /(?:\bversion\b[\s\S]{0,30}\b(?:site|this|veridellindo|app|you)\b)|(?:\bwhat(?:'s| is)? the (?:current )?(?:version|build)\b)|(?:\bveridellindo version\b)|(?:(?:konsa|kaunsa|kaun sa)\b[\s\S]{0,20}\bversion)|(?:\u0935\u0930\u094d\u091c\u0928|\u0938\u0902\u0938\u094d\u0915\u0930\u0923)/i,
      en: 'This build is **Veridellindo v' + version + '**' + (build ? ' (build `' + build + '`)' : '') + '. The version and the build id are stamped on every page and shown in the footer; the same stamp is in the page source as `veridell-version` and `veridell-build`.',
      hi: 'यह बिल्ड **Veridellindo v' + version + '** है' + (build ? ' (बिल्ड `' + build + '`)' : '') + '। वर्जन और बिल्ड आईडी हर पेज पर फुटर में दिखते हैं, और पेज सोर्स में `veridell-version` तथा `veridell-build` के रूप में भी मौजूद हैं।',
    },
    {
      id: 'licence',
      test: /(?:\b(?:licence|license)\b[\s\S]{0,25}\b(?:site|this|project|code|veridellindo)\b)|(?:\bwhat (?:licence|license)\b)/i,
      en: 'The site’s own code is **MIT licensed**. The knowledge is not the site’s: Wikipedia text is CC BY-SA 4.0 and Wikidata is CC0, and every article links back to its source. #/sources lists each source with its licence.',
      hi: 'साइट का अपना कोड **MIT लाइसेंस** के तहत है। ज्ञान साइट का नहीं है: विकिपीडिया का टेक्स्ट CC BY-SA 4.0 है और विकिडेटा CC0, और हर आर्टिकल अपने सोर्स से जुड़ा है। #/sources पर हर सोर्स और उसका लाइसेंस दिया है।',
    },
    {
      id: 'code',
      test: /(?:\b(?:source code|open source|github|repository|repo)\b)/i,
      en: 'The source is public: [github.com/galeoindus/veridellindo](https://github.com/galeoindus/veridellindo), MIT licensed. It is plain HTML, CSS and JavaScript with no framework, plus a few Cloudflare Pages Functions for the AI endpoints.',
      hi: 'सोर्स कोड सार्वजनिक है: [github.com/galeoindus/veridellindo](https://github.com/galeoindus/veridellindo), MIT लाइसेंस। यह सादा HTML, CSS और JavaScript है — कोई फ्रेमवर्क नहीं — और AI एंडपॉइंट के लिए कुछ Cloudflare Pages Functions।',
    },
    {
      id: 'privacy',
      test: /(?:\b(?:privacy|track|tracking|store|stores|stored|save my|my data|cookies?)\b[\s\S]{0,30}\b(?:data|history|chat|question|site|you)\b)|(?:\bdo you (?:track|store|save)\b)/i,
      en: 'No account and no sign-in. Bookmarks, reading history, saved answers and chat history stay in this browser (IndexedDB, with a localStorage fallback). Questions go to the site’s own endpoint, which holds the model credentials on the server — no key is sent to the browser. One third-party script, Microsoft Clarity, measures page use for the site’s owner; it is described on the Privacy page, and switching on Do Not Track in your browser stops it loading.',
      hi: 'कोई अकाउंट नहीं और कोई साइन-इन नहीं। बुकमार्क, रीडिंग हिस्ट्री, सेव किए जवाब और चैट हिस्ट्री इसी ब्राउज़र में रहते हैं (IndexedDB, और ज़रूरत पर localStorage)। सवाल साइट के अपने एंडपॉइंट पर जाते हैं, जहां मॉडल की चाबियां सर्वर पर रहती हैं — ब्राउज़र में कोई key नहीं जाती। एक तीसरी-पक्ष स्क्रिप्ट, Microsoft Clarity, साइट के मालिक के लिए पेज उपयोग मापती है; यह प्राइवेसी पेज पर बताई गई है, और ब्राउज़र में Do Not Track चालू होने पर लोड नहीं होती।',
    },
    {
      id: 'what',
      test: /(?:\bwhat (?:is|does) (?:this|the) (?:site|website|app|project)\b)|(?:\bwhat can (?:this|the) (?:site|website|app) do\b)|(?:yeh|yah|ye) site kya|(?:site kya hai)/i,
      en: 'Veridellindo turns a question into an answer you can check. Ask in your own words and you get a direct answer, the topics the source covers, the facts from its infobox and a link to every source — or open the same material as a structured article breakdown. Around that: search, topics, an on-this-day timeline, a cross-source library, thirteen published articles, translation, Markdown export, bookmarks, reading history, and this chat.',
      hi: 'Veridellindo सवाल को ऐसे जवाब में बदलता है जिसे आप जांच सकें। अपने शब्दों में पूछिए और आपको सीधा जवाब, सोर्स के विषय, इन्फोबॉक्स के तथ्य और हर सोर्स का लिंक मिलता है — या वही सामग्री एक संरचित आर्टिकल ब्रेकडाउन के रूप में। इसके अलावा: सर्च, टॉपिक्स, आज का दिन, लाइब्रेरी, तेरह प्रकाशित आर्टिकल, अनुवाद, Markdown एक्सपोर्ट, बुकमार्क, रीडिंग हिस्ट्री और यह चैट।',
    },
    {
      id: 'free',
      test: /(?:\b(?:is|it|site)\b[\s\S]{0,15}\bfree\b)|(?:\bcost|price|paid|subscription\b)/i,
      en: 'Free, with no paid tier and no ad. The code is open source under the MIT licence. The one third-party script is Microsoft Clarity, described on the Privacy page.',
      hi: 'मुफ़्त — कोई पेड टियर नहीं और कोई विज्ञापन नहीं। कोड MIT लाइसेंस के तहत ओपन सोर्स है। एक तीसरी-पक्ष स्क्रिप्ट Microsoft Clarity है, जिसका ज़िक्र प्राइवेसी पेज पर है।',
    },
    {
      id: 'languages',
      test: /(?:\b(?:which|what) languages?\b)|(?:\blanguages?\b[\s\S]{0,20}\b(?:site|supported|available)\b)|(?:\bkitni|kitne)\b[\s\S]{0,15}\b(?:bhasha|language)/i,
      en: 'The interface is English and हिन्दी. Article content can be read in 117 languages through the Translate panel, and you can ask a question in any of them.',
      hi: 'इंटरफ़ेस अंग्रेज़ी और हिन्दी में है। अनुवाद पैनल से आर्टिकल की सामग्री 117 भाषाओं में पढ़ी जा सकती है, और सवाल किसी भी भाषा में पूछा जा सकता है।',
    },
    {
      id: 'amigo',
      test: /(?:\bwho (?:is|are) amigo\b)|(?:\bwhat is amigo\b)|(?:amigo kaun|amigo kya)/i,
      en: 'Amigo is the assistant you are talking to. It runs on this site’s own endpoint (Cloudflare Workers AI, with OpenRouter as a fallback), keeps your chat history in this browser, can research live sources such as Wikipedia and Wikidata before answering, read a file or photo you attach, speak an answer aloud, and draw an image when you ask for one.',
      hi: 'Amigo वही असिस्टेंट है जिससे आप बात कर रहे हैं। यह साइट के अपने एंडपॉइंट पर चलता है (Cloudflare Workers AI, ज़रूरत पर OpenRouter), आपकी चैट हिस्ट्री इसी ब्राउज़र में रखता है, जवाब देने से पहले विकिपीडिया और विकिडेटा जैसे लाइव सोर्स देख सकता है, आपकी भेजी फ़ाइल या फ़ोटो पढ़ सकता है, जवाब बोलकर सुना सकता है, और कहने पर चित्र बना सकता है।',
    },
    {
      id: 'wikipedia',
      test: /(?:\b(?:part of|affiliated|related|connected)\b[\s\S]{0,20}\bwikipedia\b)|(?:\bwikimedia foundation\b)/i,
      en: 'No. Veridellindo is an independent project; it is not part of, or endorsed by, the Wikimedia Foundation. It reads Wikipedia through the public API and links every answer back to the article it came from.',
      hi: 'नहीं। Veridellindo एक स्वतंत्र प्रोजेक्ट है; यह विकिमीडिया फ़ाउंडेशन का हिस्सा नहीं है और उससे संबद्ध भी नहीं है। यह विकिपीडिया को पब्लिक API से पढ़ता है और हर जवाब को उसी आर्टिकल से जोड़ता है।',
    },
  ];

  function isHindi(text) {
    return /[\u0900-\u097f]/.test(String(text || ''));
  }

  /* A short, deterministic answer to an exact-fact question about this site.
     Returns null when the question is not one of these — the caller then uses
     the model, which has the same facts in its prompt. */
  function answer(question) {
    var q = String(question || '').trim();
    if (!q || q.length > 400) return null;
    for (var i = 0; i < FAQ.length; i++) {
      if (FAQ[i].test.test(q)) {
        var text = isHindi(q) && FAQ[i].hi ? FAQ[i].hi : FAQ[i].en;
        return { id: FAQ[i].id, text: text };
      }
    }
    return null;
  }

  /* The same facts, written for a model rather than for a reader. */
  function prompt() {
    var lines = [];
    lines.push('# This site — facts you can rely on');
    lines.push('You are running inside ' + facts.name + ' (' + facts.site + '). These are the site\'s own records. Use them whenever the reader asks about the site itself — who made it, when it started, which version they are on, what it does, what it stores, what it costs, where the code is, whether it is Wikipedia. Do not invent site facts; if something is not listed here, say you do not have it and point to /help, /how-it-works or #/credits.');
    lines.push('- Name: ' + facts.name + ' — ' + facts.tagline);
    lines.push('- What it is: ' + facts.what);
    lines.push('- Made by: ' + facts.maker + ' (@' + facts.makerHandle + ' on GitHub), as an independent project.');
    lines.push('- First commit: ' + facts.firstCommit + '.');
    lines.push('- Version now: v' + facts.version + (facts.build ? ' (build ' + facts.build + ')' : '') + '.');
    lines.push('- Source code: ' + facts.repo + ' — ' + facts.licence + ' licensed.');
    lines.push('- Stack: ' + facts.stack);
    lines.push('- Languages: ' + facts.languages);
    lines.push('- Privacy: ' + facts.privacy);
    lines.push('- Cost: ' + facts.free);
    lines.push('- Independence: ' + facts.independence);
    lines.push('- Sources it reads: ' + sources.join('; ') + '.');
    lines.push('- Pages: ' + pages.map(function (p) { return p.path + ' (' + p.what + ')'; }).join(' '));
    lines.push('- What it can do: ' + features.join(' '));
    return lines.join('\n');
  }

  /* Which of the site's own published articles answers this question?
   *
   * The first version scored every word of the question against the title, the
   * headings and the summary together, and it answered "What is the capital of
   * Peru?" with the Photosynthesis article — three words that appear in every
   * summary were enough. Two changes make it honest: the words that carry no
   * meaning are dropped first, and a hit in the title or the opening line of
   * the lead counts for far more than a hit buried in a summary. Below the
   * threshold it returns nothing, and the chat answers from Wikipedia instead
   * of quoting an article that only shares a word. */
  var STOP = {};
  ('what whats is are was were the a an of in on at for to from by with and or it its this that these those who whom ' +
   'whose when where why how does do did can could would should will shall tell me my we our you your about please ' +
   'explain give show say know like want need use using work works working mean means meaning there their they he she ' +
   'his her them then than so if but not no yes any some all more most much many very just also into over under again ' +
   'one two').split(' ').forEach(function (w) { STOP[w] = true; });

  function tokens(text) {
    return String(text || '').toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter(function (w) { return w.length >= 3 && !STOP[w]; });
  }

  function matchArticle(question, items) {
    if (!Array.isArray(items)) return null;
    // A word that turns up in most of the library cannot identify one article:
    // "world" is in the title of World Wide Web and in the lead of half the
    // rest, which is how "who won the 1994 football World Cup" used to be
    // answered with an article about the web. Words shared by more than two
    // articles are dropped before scoring.
    var seen = {};
    items.forEach(function (item) {
      var bag = {};
      tokens(String(item.title || '') + ' ' + String(item.lead || item.summary || '').slice(0, 400))
        .forEach(function (w) { bag[w] = true; });
      Object.keys(bag).forEach(function (w) { seen[w] = (seen[w] || 0) + 1; });
    });
    var words = tokens(question).filter(function (w) { return (seen[w] || 0) <= 2; });
    if (!words.length) return null;
    // A token the reader wrote in capitals ("UPI") is a name, not a word.
    var upper = {};
    (String(question).match(/\b[A-Z][A-Z0-9]{1,5}\b/g) || []).forEach(function (t) { upper[t.toLowerCase()] = true; });

    var asked = String(question || '').toLowerCase();
    var best = null, bestScore = 0;
    items.forEach(function (item) {
      var title = String(item.title || '').toLowerCase();
      var lead = String(item.lead || item.summary || '').toLowerCase().slice(0, 220);
      var summary = String(item.summary || '').toLowerCase();
      var heads = (item.sections || []).map(function (sec) { return String(sec.h || '').toLowerCase(); }).join(' ');
      var titleWords = tokens(title);
      var score = 0;
      var matched = [];
      if (title && asked.indexOf(title) !== -1) { score += 10; matched.push(title); }
      words.forEach(function (w) {
        var hit = false;
        if (titleWords.indexOf(w) !== -1) { score += 4; hit = true; }
        else if (title.indexOf(w) !== -1) { score += 3; hit = true; }
        if (lead.indexOf(w) !== -1) { score += 2; hit = true; }
        if (heads.indexOf(w) !== -1) { score += 1; hit = true; }
        if (summary.indexOf(w) !== -1) { score += 0.5; hit = true; }
        if (hit) matched.push(w);
      });
      // One short, ordinary word that happens to appear somewhere is not
      // evidence. Either two of the reader's words land in the article, or the
      // single one that landed is a name: long, written in capitals, or the
      // whole title.
      var specific = matched.length >= 2
        || (matched.length === 1 && (matched[0].length >= 6 || upper[matched[0]]
            || (titleWords.length === 1 && titleWords[0] === matched[0])));
      if (!specific) score = 0;
      if (score > bestScore) { bestScore = score; best = item; }
    });
    return bestScore >= 2 ? best : null;
  }

  var api = {
    facts: facts,
    pages: pages,
    features: features,
    sources: sources,
    answer: answer,
    prompt: prompt,
    matchArticle: matchArticle,
  };

  if (typeof window !== 'undefined') window.VERIDELL_SITE = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
