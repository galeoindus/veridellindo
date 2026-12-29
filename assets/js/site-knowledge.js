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
    licence: 'CC BY-SA 4.0 for Wikipedia text and CC0 for Wikidata — the content, not the code',
    maker: 'Bhola Kumar',
    makerHandle: 'quietdune',
    makerUrl: 'https://github.com/quietdune',
    firstCommit: '20 October 2026',
    version: version,
    build: build,
    what: 'An independent, source-led knowledge reader and research workspace. It provides Wikimedia-backed article reading, cross-source discovery, structured answers, a local reading library and Amigo, a conversational assistant that can explain the wider world and how this site works.',
    stack: 'Plain HTML, CSS and JavaScript with no front-end framework, served from Cloudflare Pages. Cloudflare Pages Functions provide same-origin /api/chat, /api/research, /api/image and /api/wiki endpoints. OpenRouter is the preferred text provider when OPENROUTER_API_KEY is configured as a Cloudflare Pages Secret; otherwise Workers AI can provide text. Image generation remains on Workers AI.',
    independence: 'An independent project. It is not part of, or endorsed by, the Wikimedia Foundation; it reads Wikipedia through its public API and links every answer back to the article it came from.',
    languages: 'The interface is in English. Article content can be read in 117 languages through the Translate panel, and questions can be asked in any of them — including हिन्दी.',
    privacy: 'No account or sign-in is required. Bookmarks, reading history and chat history are stored locally in this browser (Amigo uses IndexedDB with a localStorage fallback). Factual chat questions select relevant sources by intent: Wikimedia, optional Brave Search for general/current web results, Crossref for scholarly metadata and Europe PMC for biomedical records. Writing, coding, translation and formatting tasks skip unnecessary source lookup. Site-specific questions use the published site guide. Chat messages and any attached content needed for an answer are sent to this site’s same-origin endpoint and then to the configured server-side AI provider (OpenRouter when its Secret is present, otherwise Workers AI). Provider credentials never reach the browser. Translation is a separate, user-initiated request to the selected translation service.',
    free: 'The site has no reader subscription tier or advertising and its own code is published at github.com/quietdune/veridellindo. Public APIs and free-tier services may have rate limits or change their terms; hosted AI model usage can incur costs for the site operator. No analytics or session replay runs on the site.',
  };

  var pages = [
    { path: '/', what: 'Home: ask a question, or open one of the suggested topics.' },
    { path: '#/ask?q=…', what: 'A direct answer to a question, in question-by-question lines, with its sources.' },
    { path: '#/search?q=…', what: 'Matching articles as cards.' },
    { path: '#/article/<Title>', what: 'An article opened as a Veridellindo breakdown: the full text, an infobox of facts, references, notes and the source attribution.' },
    { path: '#/today', what: 'On this day — events, births, deaths and holidays for any date.' },
    { path: '#/explore', what: 'Categories and the most-read articles right now.' },
    { path: '#/library?q=…', what: 'One search across every free, keyless source the site knows, grouped by source.' },
    { path: '#/sources', what: 'Every source, what it is, and the licence it is used under.' },
    { path: '#/bookmarks', what: 'Saved articles, kept on this device.' },
    { path: '#/history', what: 'Reading history, kept on this device.' },
    { path: '#/credits', what: 'Who made the site, what it runs on, and the licences.' },
    { path: '#/support', what: 'Support information and India helplines for urgent situations.' },
    { path: '#/feedback', what: 'A local feedback form that prepares an email draft or copies a report; it does not submit automatically.' },
    { path: '/articles/<slug>/', what: 'The 22 published topic articles, as complete, indexable pages.' },
    { path: '/topics/', what: 'Every topic the site publishes.' },
    { path: '/questions/', what: 'Common questions, each answered from a published article.' },
    { path: '/help/', what: 'How to use the site: search versus ask, saving, shortcuts, offline behaviour.' },
    { path: '/how-it-works/', what: 'How an answer is built, which APIs are used, and what the site never does.' },
    { path: '/amigo/', what: 'Amigo — this chat interface.' },
  ];

  var features = [
    'Ask a question and get a sourced answer; open the same thing as a structured article breakdown.',
    'Search, topics, an on-this-day timeline, an explore page and a cross-source library search.',
    'Twenty-two published articles with references, and every answer carries the passages it was built from.',
    'Translation of an article into 117 languages, with the source text kept beside it.',
    'Bookmarks and reading history that never leave the device.',
    'Light, dark and system themes, a reading-comfort mode, and a reading-progress bar.',
    'A Feedback form that prepares an email draft or copies a report on the reader’s device; nothing is sent automatically.',
    'Installable from the browser menu as a shortcut (manifest and icons); there is no service worker, so every page needs a connection to load.',
    'Amigo: a chat interface with saved local history, live-source research, file and photo reading, voice input, read-aloud and image generation.',
  ];

  var sources = [
    'Wikimedia: Wikipedia, Wikidata, Wikimedia Commons, Wikiquote, Wikisource, Wikinews, Wikibooks, Wikiversity, Wikivoyage, Wiktionary and Wikimedia Pageviews',
    'Books and archives: Project Gutenberg (Gutendex), Open Library and Internet Archive',
    'Research metadata and open-access discovery: Crossref, OpenAlex, Europe PMC, PubMed and DOAJ',
    'Translation services: Google Translate and MyMemory',
    'On-device semantic ranking: Transformers.js and Xenova/all-MiniLM-L6-v2',
    'AI providers: OpenRouter (preferred text provider when configured) and Cloudflare Workers AI (text fallback/selection and image generation)',
  ];

  var contributors = [
    'Bhola Kumar — human creator and maintainer; product direction, design, code, writing, review and releases',
    'Veridellindo project mark — the project identity, not a separate human contributor',
    'GitHub Actions — repository automation for build stamping and release workflows, not a person',
    'Dependabot — dependency-update automation, not a person',
    'Sarvam AI — acknowledged for AI-assisted development on parts of the code, writing and audits; not the live chat backend and not an endorser',
  ];

  var openSoftware = [
    'Transformers.js — Apache-2.0; optional in-browser semantic ranking',
    'Xenova/all-MiniLM-L6-v2 — Apache-2.0; optional sentence-embedding model',
    'Python 3 — PSF-2.0; static article generation runtime',
    'Beautiful Soup 4 — MIT; HTML parsing for article generation',
    'lxml — BSD-3-Clause; HTML/XML parsing for article generation',
    'Git — GPL-2.0-only; repository version control',
    'Chromium — BSD-3-Clause; automated browser testing',
    'Node.js — MIT; repository build and test runtime',
    'jsdom — MIT; development and DOM tests',
    'axe-core — MPL-2.0; accessibility audits',
    'sharp — Apache-2.0; build-time image processing',
    'ws — MIT; browser and integration test tooling',
  ];

  var hostedServices = [
    'Cloudflare Pages and Pages Functions — static hosting and same-origin server endpoints',
    'OpenRouter — preferred server-side text-model gateway when OPENROUTER_API_KEY is set as a Cloudflare Pages Secret; model pricing varies',
    'Cloudflare Workers AI — text provider when OpenRouter is not configured or is explicitly selected; image generation remains on Workers AI',
    'Google Translate and MyMemory — external translation services, invoked only when a reader starts translation',
    'GitHub Actions — hosted repository automation for the project’s public repository; hosted quotas and terms apply',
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
      en: 'Veridellindo is built and maintained by **Bhola Kumar** ([@quietdune on GitHub](https://github.com/quietdune)), as an independent project. The source code is public at https://github.com/quietdune/veridellindo, and the credits page (#/credits) lists the people, tools and open-knowledge projects behind it.',
      hi: 'Veridellindo को **भोला कुमार** ([GitHub पर @quietdune](https://github.com/quietdune)) ने बनाया है और संभालते हैं — यह एक स्वतंत्र प्रोजेक्ट है। सोर्स कोड https://github.com/quietdune/veridellindo पर सार्वजनिक है, और #/credits पेज पर साइट के पीछे के लोग, टूल और ओपन-नॉलेज प्रोजेक्ट्स दिए हैं।',
    },
    {
      id: 'started',
      test: /(?=.*(?:when|what year|kab|\u0915\u092c))(?=.*(?:site|website|web ?page|project|veridellindo|veridell|\u0938\u093e\u0907\u091f|\u0935\u0947\u092c\u0938\u093e\u0907\u091f))(?=.*(?:start|launch|built|build|made|created|released|went live|began|begin|bana|bani|shuru|\u092c\u0928\u093e|\u092c\u0928\u0940|\u092c\u0928\u093e\u092f\u093e|\u0936\u0941\u0930\u0942))/i,
      en: 'The project began on **20 October 2026** — that is the first commit in the project’s history. It has been rebuilt and renamed since: the site is **Veridellindo** now, and the version you are reading is **v' + version + (build ? ' (build ' + build + ')' : '') + '**.',
      hi: 'प्रोजेक्ट **20 अक्टूबर 2026** को शुरू हुआ — यही प्रोजेक्ट के इतिहास का पहला कमिट है। उसके बाद साइट कई बार बदली और नाम भी बदला: अब यह **Veridellindo** है, और आप जो वर्जन पढ़ रहे हैं वह **v' + version + (build ? ' (बिल्ड ' + build + ')' : '') + '** है।',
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
      en: 'The site’s own code is **public** at https://github.com/quietdune/veridellindo, under the MIT licence. What a reader can also reuse is the content: Wikipedia text is CC BY-SA 4.0 and Wikidata is CC0, and every article links back to its source. #/sources lists each source with its licence.',
      hi: 'साइट का अपना कोड https://github.com/quietdune/veridellindo पर **सार्वजनिक** है, MIT लाइसेंस के तहत। पाठक जिस सामग्री का भी पुनः उपयोग कर सकते हैं वह है: विकिपीडिया का टेक्स्ट CC BY-SA 4.0 है और विकिडेटा CC0, और हर आर्टिकल अपने सोर्स से जुड़ा है। #/sources पर हर सोर्स और उसका लाइसेंस दिया है।',
    },
    {
      id: 'code',
      test: /(?:\b(?:source code|open source|github|repository|repo)\b)/i,
      en: 'The source code is public at https://github.com/quietdune/veridellindo. Veridellindo is an independent project by Bhola Kumar, written in plain HTML, CSS and JavaScript with no framework, plus a few Cloudflare Pages Functions for the AI endpoints.',
      hi: 'सोर्स कोड https://github.com/quietdune/veridellindo पर सार्वजनिक है। Veridellindo भोला कुमार का एक स्वतंत्र प्रोजेक्ट है, जो सादा HTML, CSS और JavaScript में लिखा गया है — कोई फ्रेमवर्क नहीं — और AI एंडपॉइंट के लिए कुछ Cloudflare Pages Functions।',
    },
    {
      id: 'privacy',
      test: /(?:\b(?:privacy|track|tracking|store|stores|stored|save my|my data|cookies?)\b[\s\S]{0,30}\b(?:data|history|chat|question|site|you)\b)|(?:\bdo you (?:track|store|save)\b)/i,
      en: 'No account or sign-in is required. Bookmarks, reading history and Amigo chat history are stored locally in this browser (IndexedDB, with a localStorage fallback). Chat messages and any attached content needed for an answer are sent to the same-origin server endpoint and then to the configured AI provider: OpenRouter when its Cloudflare Pages Secret is present, otherwise Workers AI. Provider keys never reach the browser. Research queries are sent only to the providers selected for that request; research responses may be edge-cached for up to four minutes, but the app does not keep a durable research-query or chat-history database. Each provider applies its own privacy policy. Translation is sent to its provider only when you start that feature. No analytics or session replay runs.',
      hi: 'अकाउंट या साइन-इन की ज़रूरत नहीं है। बुकमार्क, रीडिंग हिस्ट्री और Amigo की चैट हिस्ट्री इसी ब्राउज़र में रहती है (IndexedDB और ज़रूरत पर localStorage)। चैट संदेश और जवाब के लिए ज़रूरी अटैचमेंट same-origin server endpoint से configured AI provider तक भेजे जाते हैं: Cloudflare Pages Secret मौजूद होने पर OpenRouter, अन्यथा Workers AI। Provider key ब्राउज़र तक नहीं जाती। Translation provider को टेक्स्ट तभी भेजा जाता है जब आप Translate शुरू करते हैं। कोई analytics या session replay नहीं चलता।',
    },
    {
      id: 'what',
      test: /(?:\bwhat (?:is|does) (?:this|the) (?:site|website|app|project)\b)|(?:\bwhat can (?:this|the) (?:site|website|app) do\b)|(?:yeh|yah|ye) site kya|(?:site kya hai)/i,
      en: 'Veridellindo turns a question into an answer you can check. Ask in your own words and you get a direct answer, the topics the source covers, facts from its infobox and links to the source — or open the same material as a structured article breakdown. The site also has search, topics, an on-this-day timeline, a cross-source library, 22 published articles, translation, bookmarks, reading history and Amigo, which can answer questions about the site itself.',
      hi: 'Veridellindo सवाल को ऐसे जवाब में बदलता है जिसे आप जांच सकें। अपने शब्दों में पूछिए और आपको सीधा जवाब, सोर्स के विषय, इन्फोबॉक्स के तथ्य और मूल स्रोत के लिंक मिलते हैं — या वही सामग्री एक संरचित आर्टिकल ब्रेकडाउन के रूप में। साइट पर सर्च, टॉपिक्स, आज का दिन, cross-source लाइब्रेरी, 22 प्रकाशित आर्टिकल, अनुवाद, बुकमार्क, रीडिंग हिस्ट्री और Amigo भी हैं, जो साइट के बारे में सवालों का जवाब दे सकता है।',
    },
    {
      id: 'free',
      test: /(?:\b(?:is|it|site)\b[\s\S]{0,15}\bfree\b)|(?:\bcost|price|paid|subscription\b)/i,
      en: 'The site has no reader subscription tier or advertising, and its own code is published at github.com/quietdune/veridellindo. Public APIs and free tiers may have rate limits or change their terms; hosted AI model usage can cost the site operator. No analytics or session replay runs.',
      hi: 'साइट पर कोई reader subscription tier या विज्ञापन नहीं है और इसका अपना कोड github.com/quietdune/veridellindo पर सार्वजनिक है। Public APIs और free tiers पर rate limits हो सकती हैं और उनकी शर्तें बदल सकती हैं; hosted AI model का खर्च साइट संचालक को हो सकता है। कोई analytics या session replay नहीं चलता।',
    },
    {
      id: 'languages',
      test: /(?:\b(?:which|what) languages?\b)|(?:\blanguages?\b[\s\S]{0,20}\b(?:site|supported|available)\b)|(?:\bkitni|kitne)\b[\s\S]{0,15}\b(?:bhasha|language)/i,
      en: 'The interface is in English. Article content can be read in 117 languages through the Translate panel, and you can ask a question in any of them, in any script.',
      hi: 'इंटरफ़ेस अंग्रेज़ी में है। अनुवाद पैनल से आर्टिकल की सामग्री 117 भाषाओं में पढ़ी जा सकती है, और सवाल किसी भी भाषा या लिपि में पूछा जा सकता है।',
    },
    {
      id: 'amigo',
      test: /(?:\bwho (?:is|are) amigo\b)|(?:\bwhat (?:is|does) amigo\b)|(?:\bwhat can amigo\b)|(?:amigo kaun|amigo kya)/i,
      en: 'Amigo is Veridellindo’s conversational assistant. It uses this site’s same-origin server endpoint; OpenRouter is preferred for text when its Cloudflare Pages Secret is configured, otherwise Workers AI can provide text. Image generation uses Workers AI. Amigo stores chat history locally, selects relevant reference, web, academic or biomedical sources for factual questions when available, skips unnecessary lookups for writing and coding tasks, and uses the site guide for questions about Veridellindo itself, can read supported files and images, accept voice input and read answers aloud.',
      hi: 'Amigo Veridellindo का conversational assistant है। यह साइट के same-origin server endpoint का उपयोग करता है; Cloudflare Pages Secret में OpenRouter key होने पर text के लिए OpenRouter प्राथमिक provider है, अन्यथा Workers AI text दे सकता है। Image generation Workers AI पर रहती है। Chat history इसी ब्राउज़र में रहती है; factual सवालों के लिए ज़रूरत के अनुसार reference, web, academic या biomedical sources चुने जाते हैं; writing और coding जैसे कामों में अनावश्यक search नहीं होती। साइट से जुड़े सवालों के लिए Veridellindo का अपना site guide इस्तेमाल होता है। यह समर्थित फ़ाइलें और तस्वीरें पढ़ सकता है, voice input ले सकता है और जवाब बोलकर सुना सकता है।',
    },
    {
      id: 'wikipedia',
      test: /(?:\b(?:part of|affiliated|related|connected)\b[\s\S]{0,20}\bwikipedia\b)|(?:\bwikimedia foundation\b)/i,
      en: 'No. Veridellindo is an independent project; it is not part of, or endorsed by, the Wikimedia Foundation. It reads Wikipedia through the public API and links every answer back to the article it came from.',
      hi: 'नहीं। Veridellindo एक स्वतंत्र प्रोजेक्ट है; यह विकिमीडिया फ़ाउंडेशन का हिस्सा नहीं है और उससे संबद्ध भी नहीं है। यह विकिपीडिया को पब्लिक API से पढ़ता है और हर जवाब को उसी आर्टिकल से जोड़ता है।',
    },
  ];

  var SITE_REFERENCE = /(?:\bveridellindo\b|\bthis (?:site|website|web ?app|app|project)\b|\bthe (?:site|website|app)\b|\bsite['’]s\b|\bwebsite['’]s\b|इस साइट|इस वेबसाइट|यह साइट|यह वेबसाइट|यह ऐप|वेबसाइट पर|साइट पर|साइट का|वेबसाइट का)/i;
  var SITE_FEATURE = /(?:\bcredits?\b|\bcontributors?\b|\bsources?\s*(?:&|and)\s*attribution\b|\battribution page\b|\barticle library\b|\breading history\b|\bbookmarks?\b|\bcontent language\b|\btranslate panel\b|\barticle of the day\b|\baotd\b|\bvoice input\b|\bread aloud\b|\bimage generation\b|\bfile upload\b|\bchat history\b|\breferences button\b|\breading comfort\b|\btheme toggle\b|\bdark mode\b|\bopen source software\b|\bopenrouter\b|\bworkers ai\b|\bcloudflare pages secret\b|\bsite guide\b|\bfeedback\b|\bfeedback page\b|\bfeedback form\b|\breport a problem\b|\breport an issue\b|\bsupport page\b|\bhow it works page\b|\bhelp page\b)/i;
  var SITE_CONTEXT = /(?:\bwhat can i do here\b|\bwhat features do you have\b|\bwhat features are available\b|\bwhat can i do on (?:this|the) (?:site|website|app)\b|\bhow do i use (?:amigo|this site|this website|this app)\b|\bhow does (?:this|the) (?:site|website|chat|reader|app) work\b|\bwhat pages (?:are available|can i open)\b|\bwhat is available here\b|यहाँ क्या कर सकते हैं|इस साइट का उपयोग कैसे|इस वेबसाइट का उपयोग कैसे|अमिगो का उपयोग कैसे)/i;
  var AMIGO_FEATURE = /(?:\bamigo\b[\s\S]{0,70}\b(?:settings?|engine|model|history|voice|files?|photos?|images?|research|provider|openrouter|workers ai|site|features?|chat interface|capabilities|tools|citations|sources)\b)|(?:\b(?:settings?|engine|model|history|voice|files?|photos?|images?|research|provider|capabilities|tools|citations|sources)\b[\s\S]{0,70}\bamigo\b)/i;

  function isSiteQuestion(question) {
    var q = String(question || '').trim();
    if (!q || q.length > 800) return false;
    if (SITE_REFERENCE.test(q) || SITE_FEATURE.test(q) || SITE_CONTEXT.test(q)) return true;
    if (/\bwhat is amigo\b|\bwho is amigo\b|\bwhat does amigo\b|\bwhat can amigo\b|\bhow does amigo work\b|\bhow do i use amigo\b|\bhow can i chat with amigo\b|amigo kya hai|amigo kaun hai|amigo kaise use kare|अमिगो क्या है|अमिगो कौन है|अमिगो का उपयोग कैसे/i.test(q)) return true;
    return AMIGO_FEATURE.test(q);
  }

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
    lines.push('You are running inside ' + facts.name + ' (' + facts.site + '). These are the site\'s own records. Use them whenever the reader asks about the site itself — who made it, when it started, which version they are on, what it does, what it stores, what it costs, where the code is, whether it is Wikipedia. Do not invent site facts; if something is not listed here, say you do not have it and point to /help, /how-it-works, #/credits or #/sources.');
    lines.push('- Name: ' + facts.name + ' — ' + facts.tagline);
    lines.push('- What it is: ' + facts.what);
    lines.push('- Made by: ' + facts.maker + ' (@' + facts.makerHandle + ' on GitHub), as an independent project.');
    lines.push('- First commit: ' + facts.firstCommit + '.');
    lines.push('- Version now: v' + facts.version + (facts.build ? ' (build ' + facts.build + ')' : '') + '.');
    lines.push('- Source code: public at https://github.com/quietdune/veridellindo (MIT). Licences a reader can reuse: ' + facts.licence + '.');
    lines.push('- Stack: ' + facts.stack);
    lines.push('- Languages: ' + facts.languages);
    lines.push('- Privacy: ' + facts.privacy);
    lines.push('- Cost: ' + facts.free);
    lines.push('- Independence: ' + facts.independence);
    lines.push('- Sources it reads: ' + sources.join('; ') + '.');
    lines.push('- People, project and automation contributors: ' + contributors.join('; ') + '.');
    lines.push('- Open-source software and model licences: ' + openSoftware.join('; ') + '.');
    lines.push('- Hosted platforms and services (not open-source dependencies): ' + hostedServices.join('; ') + '.');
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
    contributors: contributors,
    openSoftware: openSoftware,
    hostedServices: hostedServices,
    answer: answer,
    isSiteQuestion: isSiteQuestion,
    prompt: prompt,
    matchArticle: matchArticle,
  };

  if (typeof window !== 'undefined') window.VERIDELL_SITE = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
