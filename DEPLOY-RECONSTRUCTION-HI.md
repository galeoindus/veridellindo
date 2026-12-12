# Veridellindo के नए source को चलाने और publish करने का तरीका

इस ZIP में पूरी वेबसाइट का source code है। नया homepage और article reader अलग frontend से चलते हैं। Wikipedia से लेख fetch करने और Amigo/AI के लिए मौजूदा Cloudflare Pages Functions सुरक्षित रखे गए हैं।

## पहले local preview देखें

1. ZIP को extract करके project folder खोलें।
2. सिस्टम पर Node.js 22.12 या नया version रखें।
3. Terminal में `npm install` चलाएँ।
4. फिर `npm run dev` चलाएँ। इससे Cloudflare Pages Functions सहित local preview खुलेगा।

## Live website पर publish करें

Project पहले से `veridellindo` नाम के Cloudflare Pages project के लिए configured है। Cloudflare में सही account के साथ Wrangler login करें, या deployment environment में `CLOUDFLARE_API_TOKEN` और `CLOUDFLARE_ACCOUNT_ID` उपलब्ध कराएँ। इसके बाद `npm run deploy` चलाएँ।

`npm run deploy` build stamp बनाकर उसी Pages project पर deploy करता है। इस chat में live website पर deployment नहीं किया गया है; publish करने से पहले local preview जाँचें। API token या account secrets को ZIP, source code या public repository में न डालें।

## कौन-सा हिस्सा नया है

- `index.html`: नया site shell और navigation.
- `assets/js/reconstruction/app.js`: नया search, article, contents navigation और reading flow.
- `assets/css/reconstruction.css`: responsive Wikipedia-जैसा document layout.
- `scripts/gen_articles.py`: आगे generate होने वाले static article pages में वही article styling जोड़ता है.
- `scripts/stamp-build.mjs`: नए CSS layer को पुराने CSS build layers से अलग रखता है.

Google Search Console और Bing Webmaster के verification meta tags को जस का तस रखा गया है।
