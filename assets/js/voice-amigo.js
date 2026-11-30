/* Veridellindo — the bridge between Amigo's classic script and the voice engine.
 *
 * amigo/app.js is a classic script (its tests read it as text, and the page has
 * always loaded it that way), so it cannot `import`. This module loads the ES
 * modules once and publishes a single object on `window.AmigoVoice`; the chat
 * uses it when it is there and falls back to plain speech synthesis when it is
 * not. Nothing here runs on its own — no audio, no download, no permission
 * prompt until a reader presses Listen.
 */

import { createVoiceEngine } from './voice-engine.js';
import { prepare, speakable } from './voice-clean.js';

const engine = createVoiceEngine();

/* Remember the reader's choices across visits, in the same JSON format the rest
   of the site uses for preferences. A refused write (private mode) is not an
   error: the session simply keeps its defaults. */
const PACE_KEY = 'veridell:voice-pace';
const WARMTH_KEY = 'veridell:voice-warmth';

function readNumber(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw == null) return fallback;
    const value = Number(JSON.parse(raw));
    return Number.isFinite(value) ? value : fallback;
  } catch { return fallback; }
}

function writeNumber(key, value) {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ }
}

engine.setPace(readNumber(PACE_KEY, 1));
engine.setWarmth(readNumber(WARMTH_KEY, 0.6));

window.AmigoVoice = {
  engine,
  prepare,
  speakable,
  setPace(value) { const pace = engine.setPace(value); writeNumber(PACE_KEY, pace); return pace; },
  setWarmth(value) { const warmth = engine.setWarmth(value); writeNumber(WARMTH_KEY, warmth); return warmth; },
};

document.dispatchEvent(new CustomEvent('amigo:voice-ready'));
