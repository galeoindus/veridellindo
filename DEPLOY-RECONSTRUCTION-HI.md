# Veridellindo 7.1.0 — नया Aurora Editorial design

इस ZIP में Veridellindo का नया frontend और responsive article reader है। यह सिर्फ रंग बदलने वाला patch नहीं है: homepage discovery layout, controls, article heading area, Contents rail, infoboxes, figures, tables और references के visual rules को एक साथ फिर से व्यवस्थित किया गया है।

## डिजाइन में क्या बदला है

- Veridellindo logo के नीले, बैंगनी और teal रंगों से नया palette।
- **Glassmorphism:** sticky header, Contents panel और mobile navigation में हल्का frosted-glass effect।
- **Neumorphism:** search और छोटे utility controls पर सीमित soft depth; text का contrast कम नहीं किया गया।
- **Clay-inspired surfaces:** subject cards और Amigo feature panel में rounded, layered highlights।
- **Aurora gradients:** homepage hero, title accent और article header में रंगीन gradient treatment।
- **Bento-style grouping:** subjects और popular articles responsive grids में।
- Article का text किसी fixed-height card या clipped area में नहीं है। लेख सामान्य page flow में पूरा नीचे तक बढ़ता है।

सभी morphic styles हर जगह नहीं लगाए गए हैं। वे navigation, controls और discovery cards में इस्तेमाल होते हैं; लंबा article पढ़ने के लिए background और text साफ और शांत रखे गए हैं।

## Local preview

1. ZIP extract करें।
2. Node.js 22.12 या नया version install रखें।
3. Project folder में `npm install` चलाएँ।
4. `npm run dev` चलाएँ और दिखाए गए local URL पर site खोलें।

`npm run dev` Cloudflare Pages Functions के साथ preview देता है, इसलिए Wikimedia fetch और Amigo endpoints भी उसी environment में चल सकते हैं।

## Live website पर publish

पहले local preview में homepage, एक छोटा article और एक लंबा article जाँचें। फिर सही Cloudflare account में Wrangler authenticate करें। वैकल्पिक रूप से `CLOUDFLARE_API_TOKEN` और `CLOUDFLARE_ACCOUNT_ID` deployment environment में दें। इसके बाद `npm run deploy` चलाएँ। इस ZIP को बनाते समय live website deploy नहीं की गई है।

## सुरक्षित रखी गई चीजें

Google Search Console और Bing Webmaster verification meta tags के values नहीं बदले गए। Wikimedia API/parser, Cloudflare Pages Functions, Amigo runtime, existing project domain, canonical/robots/structured metadata, sitemap और PWA assets सुरक्षित रखे गए हैं।

## जरूरी फाइलें

- `index.html` — नया site shell और brand header।
- `assets/js/reconstruction/app.js` — homepage, search, article fetch और contents navigation।
- `assets/css/reconstruction.css` — Aurora Editorial responsive design system।
- `docs/AURORA-EDITORIAL-DESIGN-v7.1.0.md` — design decisions और morphism placement की technical detail।
