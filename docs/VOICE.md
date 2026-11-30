# The voice: how Amigo speaks, and how it gets its own voice

Amigo reads answers aloud. This document is the whole system: what ships today,
what a reader hears, and the exact steps to replace the system voice with a
quantised model of the owner's own voice — the architecture set out in
*Global AI Voice Architectures & Self-Hosted Client-Side Voice System Blueprint*
(pages 4–7).

Everything runs in the browser on static Cloudflare Pages. There is no voice
API, no key, no per-word cost, and no audio leaves the device.

## What ships today

| File | Job |
|---|---|
| `assets/js/voice-clean.js` | Markdown, citations, URLs and tables out; spoken numbers, dates and currency in; sentences split at `.`, `?`, `!` and `।`; per-sentence language choice. |
| `assets/js/voice-prosody.js` | The timing and pitch plan for one sentence: a question lifts, a long sentence slows, a figure-heavy line gets a beat, and the gap after each sentence varies by a few tens of milliseconds so the rhythm never lands on the same grid twice. |
| `assets/js/voice-engine.js` | One queue, one rhythm, one place to stop. Ranks the system voices so a neural one beats the robotic fallback, speaks sentence by sentence, keeps desktop Chrome from cutting a long utterance off, and speaks an answer *while it is still streaming*. |
| `assets/js/voice-amigo.js` | The bridge: `amigo/app.js` is a classic script, so this module loads the engine and publishes `window.AmigoVoice`. |
| `assets/voice/manifest.json` | Says whether a custom model is installed. Today: `null`. |

A reader presses **Listen** on any answer. From that moment the *next* answer is
spoken as it arrives, sentence by sentence, so the first word lands in about a
second rather than after a ten-second wait. Pressing Listen again stops it.

The engine never speaks on its own, and never before a real click: browsers
require a user gesture, and a page that talks without being asked is a page
people close.

## What a listener actually hears

1. **No robot reading.** Citations (`[1]`, `[0.1.1]`), Markdown, tables and code
   are removed or announced — "code block" — before anything is spoken.
2. **The right language per sentence.** A Hindi sentence carrying English nouns
   keeps the Hindi voice; a pure English sentence switches to the English one.
   The router weighs Devanagari against Latin rather than tagging the page.
3. **Human timing.** Questions rise, statements settle, numbers slow down, and
   the silence between sentences is never exactly the same length twice.
4. **The right system voice.** Of the voices the device offers, the engine
   prefers a neural one ("Google हिन्दी", "Microsoft Swara", "Lekha") over the
   compact formant voice, which is what makes a phone read like a phone.
5. **It stops when you stop it** — and a stopped answer is kept on screen, not
   discarded.

## Replacing it with your own voice

The report's two-tier design, with tier 1 shipping now:

| | Tier 1 — browser (ships today) | Tier 2 — your model |
|---|---|---|
| Voice | the device's own neural voice | a VITS/Piper or Kokoro checkpoint fine-tuned on your recordings |
| Download | none | 25–60 MB, INT8 quantised ONNX |
| Backend | `SpeechSynthesis` | WASM SIMD everywhere, WebGPU where available |
| Latency | immediate | 120–350 ms per sentence |

### 1. Record

- Quiet room, curtains or soft furnishing, 6–8 inches from the microphone, pop
  filter on. Uncompressed WAV, 16-bit mono, 22.05 or 24 kHz. No Bluetooth.
- 45–60 minutes: about 25 minutes of conversational English (questions,
  explanations, numbers, dates) and 25 minutes of Hindi and Hinglish — the
  everyday mix this site is written in, not a news-reader register.
- Cut into 3–10 second clips, trim silence, normalise to −3 dB, and keep a
  `metadata.csv` of `clip_001.wav|exact spoken transcript`.

### 2. Train and export

- Fine-tune a multilingual VITS/Piper or StyleTTS 2 checkpoint on a Colab or
  Kaggle GPU, 1,500–3,000 epochs, learning rate around 1e-4.
- Export to ONNX, apply dynamic INT8 quantisation (roughly −65 % size), and
  check the file is under 60 MB.

### 3. Drop it in

```
assets/voice/
├── amigo-voice.onnx      ← the quantised model
├── amigo-voice.json      ← phoneme map, sample rate, voice id
└── manifest.json         ← "model": "amigo-voice.onnx"
```

`manifest.json` is read once by the engine. While `model` is `null` nothing is
downloaded — that is why the file ships saying `null` rather than being absent,
which would put a 404 in every reader's console.

### 4. Wire the inference

`assets/js/voice-engine.js` has exactly one place to change: `speakNext()`.
Today it builds a `SpeechSynthesisUtterance`. Tier 2 replaces that block with a
post to a worker:

```js
// voice-engine.js, inside speakNext(), when manifest.model is set
worker.postMessage({ type: 'speak', text: unit.text, lang: unit.lang, plan });
worker.onmessage = ({ data }) => { audioQueue.push(data.pcm, data.sampleRate); };
```

The worker loads `onnxruntime-web` and the phonemiser (`espeak-ng.wasm`) only
when a model exists, runs the model on the phoneme ids, and returns raw PCM to
the page; a `AudioContext` plays it through the same queue the prosody plan
already drives. `espeak-ng.wasm` is the IPA bridge the report describes: one
phonemiser, 100+ languages, so a Hinglish sentence is pronounced with one
consistent Indian accent instead of two voices stitched together.

## Rules this code keeps

- **No network without a reason.** No model, no fetch. No model, no 45 MB
  download on a phone on mobile data.
- **No audio leaves the device.** Nothing is recorded, uploaded or stored; the
  synthesiser is local and the text is the answer already on screen.
- **Failure is quiet.** An unsupported browser gets one sentence of explanation,
  not an error box; one bad sentence does not silence the rest of the answer.
- **Every rule is tested.** `test/voice-clean.test.mjs` pins the text rules and
  `test/voice-prosody.test.mjs` pins the timing, because both are the kind of
  thing that silently regresses and is only noticed by hearing it.
