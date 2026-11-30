# The voice slot

`manifest.json` is read once by `assets/js/voice-engine.js`. While `model` is
`null` the site speaks with the reader's own system voice — chosen per sentence,
ranked so a neural voice beats the robotic fallback — and nothing else is
downloaded.

When your own voice model exists, this folder holds it:

```
assets/voice/
├── manifest.json            ← set "model": "amigo-voice.onnx"
├── amigo-voice.onnx         ← quantised (INT8), 25–60 MB
└── amigo-voice.json         ← phoneme map, sample rate, voice id
```

`docs/VOICE.md` has the recording, training and export steps, and the one place
in `voice-engine.js` where the model is wired in.
