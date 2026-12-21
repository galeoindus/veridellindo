/* Veridellindo — the voice engine: one queue, one rhythm, one place to stop.
 *
 * This is the piece that makes an answer sound spoken rather than printed. It
 * takes the units from voice-clean.js, the timing plan from voice-prosody.js,
 * and plays them through the browser's own speech synthesiser, sentence by
 * sentence, with the pauses the plan asks for. A listener hears the first
 * sentence while the rest of the answer is still being written.
 *
 * One tier ships today: `browser`, SpeechSynthesis, which every phone and
 * laptop has and which needs no download, no key and no network. The second
 * tier the architecture report describes — a quantised ONNX voice of the
 * owner's own, run in a worker — is a slot, not a stub: assets/voice/manifest.json
 * says whether a model is installed, and docs/VOICE.md gives the three files to
 * add and the one place to wire them. Nothing is fetched while that manifest
 * says null, so the site stays exactly as light as it is now.
 *
 * The engine never speaks on its own. A reader presses Listen (a real user
 * gesture, which browsers require), and from then on the answer can be spoken
 * as it streams.
 */

import { prepare, sentences, speakable, langFor, scriptOf } from './voice-clean.js';
import { planFor, worthSpeaking } from './voice-prosody.js';

const MANIFEST_URL = '/assets/voice/manifest.json';

/** Desktop Chrome cuts an utterance off after ~15 s unless it is nudged. */
const KEEPALIVE_MS = 8000;

export function createVoiceEngine({ win = window, fetchImpl = null, manifestUrl = MANIFEST_URL } = {}) {
  const synth = win && win.speechSynthesis;
  const Utterance = win && win.SpeechSynthesisUtterance;
  const supported = Boolean(synth && Utterance);
  const listeners = new Set();

  let state = 'idle';            // idle | speaking | paused
  let queue = [];                // [{ unit, plan }]
  let cursor = 0;
  let timer = null;
  let current = null;            // the utterance being spoken
  let keepAlive = null;
  let manifest = null;           // { model } once read
  let manifestRead = null;       // the in-flight read, shared by every caller
  const voiceCache = new Map();
  let pace = 1;
  let warmth = 0.6;

  function emit(event) {
    for (const fn of listeners) {
      try { fn(event); } catch { /* a listener must not stop playback */ }
    }
  }

  function setState(next) {
    if (state === next) return;
    state = next;
    emit({ type: 'state', state });
  }

  /* ── voices ─────────────────────────────────────────────────────────────
   * The browser ships whatever the operating system has. A local neural voice
   * ("Google हिन्दी", "Microsoft Swara", "Lekha") sounds far better than the
   * fallback formant voice, so rank the list and take the best per language
   * instead of the first match — which is how a page ends up on the robotic
   * default and sounds like a machine reading. */
  function rankVoice(voice, lang) {
    const tag = String(voice.lang || '').toLowerCase().replace('_', '-');
    const want = String(lang || '').toLowerCase();
    const name = String(voice.name || '').toLowerCase();
    let score = 0;
    if (tag === want) score += 40;
    else if (tag.startsWith(want.slice(0, 2))) score += 25;
    if (/\b(neural|natural|premium|enhanced|siri)\b/.test(name)) score += 30;
    if (/google|microsoft|apple/.test(name)) score += 8;
    if (voice.localService) score += 4;
    if (/compact|espeak|festival|pico|robot/.test(name)) score -= 20;
    return score;
  }

  function voiceFor(lang) {
    if (!synth || !synth.getVoices) return null;
    const voices = synth.getVoices() || [];
    if (!voices.length) return null;
    const cached = voiceCache.get(lang);
    if (cached) {
      // The OS can replace its voice objects; re-resolve by name and language.
      const live = voices.find((v) => v.name === cached.name && v.lang === cached.lang);
      if (live) return live;
    }
    const best = voices
      .map((v) => ({ v, score: rankVoice(v, lang) }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)[0];
    if (!best) return null;
    voiceCache.set(lang, best.v);
    return best.v;
  }

  /* ── the model slot ─────────────────────────────────────────────────────
   * Read once. A 404 here would be a console error on every page load, so the
   * manifest ships in the repository saying `model: null` and nothing else is
   * requested until a model is installed.
   *
   * The promise is what is memoised, not a placeholder: a second caller during
   * the first fetch used to be handed `{ model: null }`, and hasModel() then
   * said no model was installed, so the installed-voice tier quietly switched
   * itself off for the rest of the visit. */
  async function readManifest() {
    if (manifest !== null) return manifest;
    if (!manifestRead) manifestRead = loadManifest();
    manifest = await manifestRead;
    return manifest;
  }

  async function loadManifest() {
    try {
      const doFetch = fetchImpl || (win && win.fetch ? win.fetch.bind(win) : null);
      if (!doFetch) return { model: null };
      const response = await doFetch(manifestUrl, { cache: 'force-cache' });
      if (response && response.ok) {
        const data = await response.json();
        if (data && typeof data.model === 'string' && data.model.trim()) return { model: data.model.trim() };
      }
    } catch { /* no model installed is the normal state */ }
    return { model: null };
  }

  /* ── playback ──────────────────────────────────────────────────────────── */
  function clearTimers() {
    if (timer) { win.clearTimeout(timer); timer = null; }
    if (keepAlive) { win.clearInterval(keepAlive); keepAlive = null; }
  }

  function finish() {
    clearTimers();
    current = null;
    queue = [];
    cursor = 0;
    setState('idle');
    emit({ type: 'done' });
  }

  function speakNext() {
    if (state !== 'speaking') return;
    const next = queue[cursor];
    if (!next) { finish(); return; }
    cursor += 1;

    const { unit, plan } = next;
    if (!worthSpeaking(unit.text)) { timer = win.setTimeout(speakNext, 40); return; }

    const utterance = new Utterance(unit.text);
    utterance.lang = unit.lang;
    utterance.rate = plan.rate;
    utterance.pitch = plan.pitch;
    utterance.volume = plan.volume;
    const voice = voiceFor(unit.lang);
    if (voice) utterance.voice = voice;

    utterance.onend = () => {
      current = null;
      if (state !== 'speaking') return;
      emit({ type: 'sentence', unit });
      timer = win.setTimeout(speakNext, plan.pauseAfter);
    };
    utterance.onerror = (event) => {
      current = null;
      const reason = (event && event.error) || 'unknown';
      // "interrupted" and "canceled" are what Stop looks like, not a failure.
      if (reason === 'interrupted' || reason === 'canceled') return;
      emit({ type: 'error', reason });
      if (reason === 'not-allowed') { finish(); return; }
      // One bad sentence must not silence the rest of the answer.
      timer = win.setTimeout(speakNext, 60);
    };

    current = utterance;
    try {
      synth.speak(utterance);
      if (!keepAlive) {
        keepAlive = win.setInterval(() => {
          // Pause/resume is the documented workaround for the desktop Chrome
          // cutoff; on every other engine it is a no-op.
          if (state === 'speaking' && synth.speaking && !synth.paused) { synth.pause(); synth.resume(); }
        }, KEEPALIVE_MS);
      }
    } catch (error) {
      emit({ type: 'error', reason: String((error && error.message) || error) });
      finish();
    }
  }

  function enqueueUnits(units, options = {}) {
    const paragraphStarts = options.paragraphStarts instanceof Set ? options.paragraphStarts : new Set();
    units.forEach((unit, index) => {
      queue.push({
        unit,
        plan: planFor(unit, { pace, warmth, newParagraph: paragraphStarts.has(index) }),
      });
    });
  }

  function startIfIdle() {
    if (state === 'idle') {
      setState('speaking');
      speakNext();
    }
  }

  /** One finished sentence, shaped like the units prepare() returns. */
  function unitOf(text, index, last) {
    return {
      text,
      index,
      last,
      lang: langFor(text),
      script: scriptOf(text),
      question: /[?\uFF1F]\s*$/.test(text),
      exclaim: /[!\uFF01]\s*$/.test(text),
    };
  }

  /* ── the public surface ────────────────────────────────────────────────── */
  return {
    get supported() { return supported; },
    get state() { return state; },
    get tier() { return 'browser'; },

    /** Whether a custom ONNX voice is installed (manifest says so). */
    async hasModel() {
      const data = await readManifest();
      return Boolean(data && data.model);
    },

    /** Subscribe to state/sentence/error events. Returns an unsubscribe. */
    on(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    /** Speak a complete answer from the beginning. */
    speak(text, options = {}) {
      if (!supported) { emit({ type: 'error', reason: 'unsupported' }); return false; }
      this.stop();
      const units = prepare(text, options);
      if (!units.length) { emit({ type: 'error', reason: 'empty' }); return false; }
      enqueueUnits(units, options);
      emit({ type: 'start' });
      startIfIdle();
      return true;
    },

    /**
     * Speak an answer while it is still arriving.
     *
     * push() takes the text so far; every sentence that has finished is spoken
     * now and the unfinished tail waits for more. end() flushes the tail. This
     * is what keeps the first word under a second away on a long answer, which
     * is the difference between a voice that feels alive and one that makes the
     * reader wait ten seconds in silence.
     */
    stream() {
      let buffer = '';
      let enqueued = 0;
      let started = false;

      const flush = (final) => {
        const units = sentences(speakable(buffer), { maxChars: 320 });
        if (!units.length) return;
        const ready = final ? units : units.slice(0, -1);
        if (ready.length <= enqueued) return;
        const fresh = [];
        for (let i = enqueued; i < ready.length; i += 1) {
          fresh.push(unitOf(ready[i], i, final && i === ready.length - 1));
        }
        enqueued = ready.length;
        if (!started) { started = true; emit({ type: 'start' }); }
        enqueueUnits(fresh);
        startIfIdle();
      };

      return {
        push: (chunk) => { buffer += String(chunk == null ? '' : chunk); flush(false); },
        end: () => { flush(true); },
      };
    },

    /** Add one more piece of text to what is already playing. */
    say(text) {
      if (!supported) return false;
      const units = prepare(text);
      if (!units.length) return false;
      enqueueUnits(units);
      startIfIdle();
      return true;
    },

    pause() {
      if (!supported || state !== 'speaking') return;
      try { synth.pause(); } catch { /* some engines refuse; the queue keeps its place */ }
      clearTimers();
      setState('paused');
    },

    resume() {
      if (!supported || state !== 'paused') return;
      setState('speaking');
      try { synth.resume(); } catch { /* fall through to the queue */ }
      if (!current) speakNext();
    },

    stop() {
      clearTimers();
      current = null;
      queue = [];
      cursor = 0;
      if (synth) { try { synth.cancel(); } catch { /* already idle */ } }
      if (state !== 'idle') { setState('idle'); emit({ type: 'stopped' }); }
    },

    /** Speed of the whole answer: 0.8 slow, 1.25 brisk. */
    setPace(value) {
      const next = Number(value);
      if (Number.isFinite(next)) pace = Math.min(1.25, Math.max(0.8, next));
      return pace;
    },

    /** 0 flat, 1 warm — nudges pitch, nothing else. */
    setWarmth(value) {
      const next = Number(value);
      if (Number.isFinite(next)) warmth = Math.min(1, Math.max(0, next));
      return warmth;
    },
  };
}
