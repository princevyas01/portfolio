// Single source of truth for BOTH the Creative 3D View (Sakura Isles)
// and the preserved Professional View (editorial monochrome portfolio).
// All data verified directly from Prince Vyas's main & storybook-orrery branches.

export const portfolio = {
  name: 'Prince Vyas',
  brandCode: 'PV',
  role: 'Computer Engineering Student · Applied AI & Software',
  heroTagline: ['Learning.', 'Building.', 'Evolving.'],
  location: 'Pune, Maharashtra, India',
  institution: "Marathwada Mitra Mandal's College of Engineering (MMCOE), Pune",
  degree: 'B.Tech in Computer Engineering (2024 — 2028)',
  availability: 'Open to internships & junior software / applied AI roles · Remote or Pune',
  photo: './media/profile.webp',
  email: 'princevyas13456@gmail.com',
  github: 'https://github.com/princevyas01',
  portfolioRepo: 'https://github.com/princevyas01/portfolio',
  linkedin:
    'https://www.linkedin.com/in/prince-vyas-545398353?utm_source=share&utm_campaign=share_via&utm_content=profile&utm_medium=android_app',
  intro:
    "I'm a Computer Engineering student at MMCOE, Pune, building practical applications across software development and applied AI while exploring Web3 and real-time 3D web graphics.",
  aboutParagraphs: [
    "I'm a Computer Engineering student at MMCOE, Pune, interested in software development and applied AI. I enjoy building practical applications and exploring technologies beyond the classroom.",
    'Across web, mobile, and desktop tooling, I focus on reliable engineering, offline-first utility, and clear user interfaces.',
    'Currently exploring Web3, decentralized applications, and procedural WebGL/Three.js worlds alongside core software engineering and machine learning.'
  ],
  highlights: [
    { label: 'Primary Focus', value: 'Software & AI', detail: 'Full-stack apps & applied ML' },
    { label: 'Currently Exploring', value: 'Web3 & 3D Web', detail: 'dApps, Three.js & WebGL' },
    { label: 'Platforms', value: 'Web, Mobile, Desktop', detail: 'React, Flutter, FastAPI & Python' },
    { label: 'Engineering Base', value: 'MMCOE, Pune', detail: 'B.Tech Computer Engineering' }
  ],
  languages: [
    { name: 'English', level: 'Professional' },
    { name: 'Hindi', level: 'Native' },
    { name: 'Marathi', level: 'Fluent' },
    { name: 'Japanese', level: 'Basic' }
  ],
  strengths: ['Communication', 'Adaptability', 'Continuous Learning', 'Team Collaboration'],
  interests: ['Applied AI & ML', 'Software Architecture', 'Web3 & dApps', 'Offline-First Tools', 'Reading', 'Music'],

  projects: [
    {
      number: '01',
      slug: 'noryx',
      title: 'NORYX',
      category: 'AI & ML',
      year: '2026',
      status: 'FLAGSHIP',
      role: 'Sole engineer — ML finetuning pipeline, Flutter UI, Kotlin services & llama.cpp ARMv8.6 build',
      summary:
        'Offline Android voice assistant and UI agent bundling seven local models inside one signed APK with a finetuned Qwen2.5-0.5B router.',
      description:
        'NORYX runs wake word ("Hey NORYX"), Silero VAD, Whisper Base ASR, Qwen2.5-0.5B intent routing, Kokoro English TTS, Piper Hindi TTS, and WeSpeaker voice matching on-device without internet or post-install model downloads. First launch unpacks 751.35 MiB of weights (729 files) with SHA-256 verification and keeps cloud calls locked off while listening.',
      context:
        'Most phone assistants stream microphone audio to cloud APIs or force users to download large weights after install. I wanted one self-contained signed arm64 APK (898.51 MiB) that works offline from first launch, understands English, Hinglish, Hindi, and Marathi voice commands, reads noisy Whisper transcripts reliably, and still treats every model output as an untrusted proposal behind deterministic Kotlin and Dart security checks.',
      process:
        'The voice pipeline runs Zipformer2 GigaSpeech KWS (12 phonetic "@HEY_NORYX" variants verified against tokens.txt) into Silero VAD and Whisper Base int8 ASR, then routes simple commands instantly through ActionRouter and harder multilingual or screen-reading requests into the finetuned Qwen2.5-0.5B Q4_K_M router or 8-action Accessibility-tree UI agent. Pure-Dart SHA-256 stalled GGUF loading for 90+ seconds on CPU, so I moved hashing to Android MessageDigest on a background executor. Stock libggml-cpu.so shipped with zero SDOT or SMMLA ops, so I rebuilt llama.cpp with ARMv8.6 I8MM runtime dispatch (699 SDOT, 158 SMMLA, 8 FMLA_FP16). sherpa-onnx 2.0.4 removed espeak-ng and silenced both Piper and Kokoro voices, so I bundled the lexicon and switched to chunked AudioTrack streaming. The Qwen2.5-0.5B model was trained with SFT (4,431 combined rows: 3,963 router across 27 intents + 468 UI-agent steps, zero train/val/test leakage) and DPO (852 preference pairs), with 128 max-token default and a 90-second RAM-guarded warm state preserving Android\'s 20% memory reserve.',
      impact:
        'On 489 entity-disjoint OOD router rows, SFT+DPO raised valid JSON from 57.67% to 100.0%, intent accuracy from 12.47% to 89.98%, macro F1 from 0.0884 to 0.8851, and slot exact match from 1.83% to 82.72%, while cutting hard-negative false triggers from 60.0% to 13.33%. On 106 unseen UI-agent steps it reached 99.06% action accuracy (105 / 106) and 100% on the 20-case safety gate. Installed and verified on a realme RMX3853 (SM7675, Android 16, 7.14 GiB RAM) with 689 ms cold start and 205 / 205 passing Flutter tests.',
      metrics: [
        { label: 'OOD Intent Acc', value: '89.98% (0.8851 F1)' },
        { label: 'Valid JSON (OOD)', value: '100% (base 57.67%)' },
        { label: 'UI-Agent Accuracy', value: '99.06% (105 / 106)' },
        { label: 'Bundled Payload', value: '751.35 MiB · 729 files' },
        { label: 'Signed APK', value: '898.51 MiB (arm64)' },
        { label: 'Cold Start / Tests', value: '689 ms · 205 / 205' }
      ],
      detailSections: [
        {
          heading: 'BUNDLED OFFLINE MODELS (7 MODELS · 751.35 MiB · 729 FILES)',
          rows: [
            { label: 'LLM Router', value: 'NORYX Qwen2.5-0.5B SFT+DPO (Q4_K_M GGUF v3, 379.38 MiB, 290 tensors, 151,936 vocab)' },
            { label: 'Wake Word (KWS)', value: 'Zipformer2 GigaSpeech 3.3M EN int8 (5.01 MiB, 5 files, 12 @HEY_NORYX variants)' },
            { label: 'Voice Activity (VAD)', value: 'Silero VAD FP32 ONNX (0.61 MiB, 1 file)' },
            { label: 'Speech-to-Text (ASR)', value: 'Whisper Base Multilingual int8 (153.17 MiB, 3 files)' },
            { label: 'English TTS', value: 'Kokoro English v0.19 int8 (150.63 MiB, 359 files incl. espeak-ng-data)' },
            { label: 'Hindi TTS', value: 'Piper Hindi — Rohan medium int8 (34.62 MiB, 359 files incl. espeak-ng-data)' },
            { label: 'Owner Voice', value: 'WeSpeaker VoxCeleb CAM++ 16 kHz (27.93 MiB — personalization only, never auth)' }
          ],
          note: 'All weights ship uncompressed inside the arm64 APK and unpack on first launch to app-private storage (filesDir) with streaming SHA-256 checks and atomic renames.'
        },
        {
          heading: 'TRAINING DATASET & OOD BENCHMARKS (BASE → SFT → SFT+DPO)',
          rows: [
            { label: 'Dataset Splits', value: '3,963 router train / 213 val / 489 OOD · 468 UI-agent train / 58 val / 106 OOD · 852 DPO pairs (0 leakage)' },
            { label: 'Intent Accuracy', value: '12.47% base → 89.78% SFT → 89.98% SFT+DPO' },
            { label: 'Macro F1 / Slot EM', value: '0.0884 → 0.8851 F1 · 1.83% → 82.72% slot exact match' },
            { label: 'Hard-Negative Triggers', value: '60.00% base → 13.33% SFT+DPO (lower is better)' },
            { label: 'Call Confirm / Refusal', value: '92.79% call flag (SFT 93.69%) · 83.33% unsafe refusal (10 / 12)' },
            { label: 'By Language (SFT+DPO)', value: 'EN 94.12% · MR Devanagari 93.75% · MR Roman 88.17% · HI Devanagari 88.10% · Hinglish 85.19%' },
            { label: '1.00 F1 Intents (6)', value: 'draft_message, search_notes, delete_note, gemini_explicit, owner_voice, flashlight' },
            { label: 'Parked Classifier', value: 'DistilBERT multilingual INT8 ONNX (129.45 MiB, 89.37% OOD acc, 0.8725 F1) — not bundled yet' }
          ]
        },
        {
          heading: 'SECURITY, PRIVACY & HONEST CAVEATS',
          items: [
            'Deterministic code guardrails: because the LLM alone flagged 92.79% of call confirmations and refused 83.33% of unsafe prompts, ActionSecurityService, NoryxIntentExecutor, and NoryxAccessibilityService ignore needs_confirmation: false and enforce confirmation for calls, messages, note deletion, email sending, payments, orders, deletes, and Android permission taps.',
            'Strict offline boundary: optional Gemini requests are blocked while the foreground wake-word mic is armed and never act as a silent fallback.',
            'Screen privacy: the Accessibility tree serializer skips password fields and redacts OTP and card inputs before any UI-agent prompt is built.',
            'Personalization scope: WeSpeaker CAM++ speaker matching only adjusts greetings/personalization and never unlocks protected actions.',
            'Weakest SFT+DPO intents kept visible: morning_briefing (0.5714 F1, 0.40 recall), device_control (0.6667), refuse_unsafe (0.6667), device_ram (0.7500), email_action (0.8235), and list_reminders (0.8235).',
            'Open gaps: sherpa-onnx has no official Marathi Piper voice yet; the 129.45 MiB DistilBERT ONNX classifier lacks a native bridge (and its tokenizer_config.json flags is_local: false, requiring explicit offline loading); eval-env latencies (394.25 ms p50 / 638.92 ms p95) are not on-device RMX3853 numbers; the 20/20 UI-agent safety-gate set is a small sample.'
          ]
        }
      ],
      tags: ['Flutter', 'Kotlin', 'llama.cpp', 'sherpa-onnx', 'Qwen2.5', 'ONNX', 'SQLite'],
      image: './projects/noryx-home-armed.webp',
      gallery: [
        { src: './projects/noryx-home-armed.webp', caption: 'Home screen armed for "Hey NORYX"' },
        { src: './projects/noryx-model-manager.webp', caption: 'Model manager and live RMX3853 telemetry' },
        { src: './projects/noryx-lock-overlay.webp', caption: 'Dark lock-screen wake overlay' }
      ],
      url: null,
      liveUrl: null
    },
    {
      number: '02',
      slug: 'farmwatch-ai',
      title: 'FarmWatch AI',
      category: 'AI & ML',
      year: '2026',
      status: 'FLAGSHIP',
      role: 'Sole engineer — dataset audit, PyTorch training, FastAPI service & React UI',
      summary:
        'Crop leaf disease detection with Grad-CAM visual explanations, deduplicated PlantDoc benchmarks, and a FastAPI + React interface.',
      description:
        'FarmWatch AI classifies 11 visible field crop conditions from unconstrained photographs using a locally served MobileNetV3-Small model and Grad-CAM visual explanations. Raw PlantDoc files (2,581 images) were audited with SHA-256 digests to prevent duplicate leakage across splits.',
      context:
        'Unconstrained field leaf photos are noisy and prone to train/test leakage when naive datasets are split randomly. I owned the full pipeline: SHA-256 deduplication, two-stage PyTorch MobileNetV3-Small transfer learning, typed FastAPI inference endpoints, and the React UI with safe non-chemical advisories.',
      process:
        'A scratch CNN baseline stalled at 27.10% test accuracy with starved zero-F1 classes. Moving to MobileNetV3-Small with staged layer unfreezing and low-confidence (< 60%) caution flags solved both accuracy and laptop CPU latency.',
      impact:
        'Raised held-out test accuracy to 67.29% (144 / 214 images) and macro F1 to 66.52% with zero starved classes, running in 15.34 ms avg CPU latency with 28 / 28 passing automated tests.',
      metrics: [
        { label: 'Test Accuracy', value: '67.29% (144/214)' },
        { label: 'Macro F1-Score', value: '66.52% (0 starved)' },
        { label: 'Baseline', value: '27.10% · 21.74% F1' },
        { label: 'CPU Latency', value: '15.34 ms avg' }
      ],
      tags: ['PyTorch', 'MobileNetV3', 'FastAPI', 'React', 'TypeScript'],
      image: './projects/farmwatch-ui.png',
      gallery: [
        { src: './projects/farmwatch-ui.png', caption: 'Field Leaf Diagnosis & Grad-CAM interface' },
        { src: './projects/farmwatch-metrics.png', caption: 'Two-stage training & validation progression' },
        { src: './projects/farmwatch-gradcam.png', caption: 'Grad-CAM attention overlay on leaf sample' },
        { src: './projects/farmwatch-confusion.png', caption: '11-class confusion matrix (214 test images)' }
      ],
      url: 'https://github.com/princevyas01/Farmwatch-AI',
      liveUrl: null
    },
    {
      number: '03',
      slug: 'story-continuation-generator',
      title: 'Story Continuation Generator',
      category: 'AI & ML',
      year: '2026',
      status: 'FLAGSHIP',
      role: 'Sole engineer — tokenizer, LSTM training, FastAPI backend & React controls',
      summary:
        'Locally trained 4.58M-parameter LSTM language model served by FastAPI with interactive Temperature, Top-K, and Top-P sampling controls.',
      description:
        'Runs completely locally on laptop CPU so readers can steer autoregressive sampling directly without calling a hosted LLM API. Features a custom Byte-Level BPE tokenizer trained on 50,000 TinyStories documents and a 2-layer stacked LSTM in TensorFlow/Keras.',
      context:
        'Most writing demos wrap hosted APIs, hiding how tokenization and sampling actually work. I trained a custom 8,000-unit BPE tokenizer, built the stacked LSTM, exposed FastAPI inference with cancellation, and crafted a React + TypeScript prompt studio.',
      process:
        'Switched from word-level (v1) and masked (v2) loops to raw-logit subword prediction over a 128-token window with strict 90/5/5 document-level splits and repetition penalties.',
      impact:
        'Achieved 2.4181 nats/token test loss, 11.22 test perplexity, and 46.29% next-token accuracy inside 4,577,088 parameters, with live v2 vs v3 model switching.',
      metrics: [
        { label: 'Parameters', value: '4,577,088' },
        { label: 'Test Loss', value: '2.4181 nats/tok' },
        { label: 'Perplexity', value: '11.22' },
        { label: 'Next-Token Acc', value: '46.29%' }
      ],
      tags: ['TensorFlow/Keras', 'FastAPI', 'React', 'TypeScript', 'Python'],
      image: './projects/story-generator-ui.png',
      gallery: [
        { src: './projects/story-generator-ui.png', caption: 'Prompt editor & Temperature / Top-K / Top-P sliders' },
        { src: './projects/story-loss-curve.png', caption: 'LSTM training & validation loss curve' }
      ],
      url: 'https://github.com/princevyas01/story-continuation-generator-',
      liveUrl: null
    },
    {
      number: '04',
      slug: 'offline-pdf-reader',
      title: 'Offline PDF Reader & Companion',
      category: 'Mobile',
      year: '2026',
      status: 'FLAGSHIP',
      role: 'Sole Android engineer — Flutter UI, SQLite cache, OCR & llama.cpp bridge',
      summary:
        'Distraction-free Android PDF studio combining annotations, document utilities, ML Kit OCR, and on-device llama.cpp Q&A with zero cloud dependency.',
      description:
        'Keeps reading, markup, splitting/merging/compression, encryption, Latin OCR, TTS playback, and page-grounded Q&A entirely offline on Android (API 26+) using Qwen3 0.6B/1.7B GGUF models with chunked SHA-256 verified downloads.',
      context:
        'Students often upload private notes to ad-heavy cloud apps just to annotate or summarize PDFs. I unified viewing, 6 document tools, OCR, and AI study inside one offline Flutter Android app.',
      process:
        'Added resumable SHA-256 verified model downloads, automatic idle RAM unloading, and a deterministic local fallback extractor so study Q&A works even without downloaded LLM weights.',
      impact:
        'Zero external uploads needed for OCR, freehand markup, PDF utilities, TTS, or page-grounded Q&A on Android API 26+.',
      metrics: [
        { label: 'Platform', value: 'Android API 26+' },
        { label: 'Local Models', value: 'Qwen3 0.6B / 1.7B' },
        { label: 'Integrity', value: 'Chunked + SHA-256' },
        { label: 'Fallback', value: 'Offline extractor' }
      ],
      tags: ['Flutter', 'Dart', 'SQLite', 'llama.cpp'],
      image: './projects/pdf-reader.png',
      gallery: [{ src: './projects/pdf-reader.png', caption: 'Offline PDF Reader & Companion emblem' }],
      url: 'https://github.com/princevyas01/pdf',
      liveUrl: null
    },
    {
      number: '05',
      slug: 'carbonlens',
      title: 'CarbonLens',
      category: 'Web',
      year: '2026',
      status: 'LIVE',
      role: 'Sole full-stack web developer — Next.js App Router, data model & PWA deployment',
      summary:
        'Offline-first carbon footprint platform calibrated to Indian state electricity emission factors, with Recharts analytics and shareable impact cards.',
      description:
        'Replaces generic global emission averages with the Central Electricity Authority (CEA) CO2 Baseline Database for Indian states. Ships live on Vercel with zero-signup offline persistence, Eco Score XP streaks, and PNG impact card exports.',
      context:
        'Global grid constants distort household electricity footprints across Indian states. CarbonLens gives localized, privacy-friendly tracking without forced accounts.',
      process:
        'Anchored electricity math in India CEA state data, added full browser offline PWA storage, and guarded Gemini 2.0 Flash mitigation tips with rate limiting and offline fallbacks.',
      impact:
        'Live on Vercel with state-level emission factors, zero-signup local persistence, and exportable impact summaries.',
      metrics: [
        { label: 'Emission Basis', value: 'India CEA Grid Data' },
        { label: 'Offline Mode', value: 'PWA + Local Storage' },
        { label: 'Deployment', value: 'Live on Vercel' },
        { label: 'Resilience', value: 'Offline fallback' }
      ],
      tags: ['Next.js', 'TypeScript', 'Tailwind CSS', 'React'],
      image: './projects/carbonlens-dashboard.png',
      gallery: [{ src: './projects/carbonlens-dashboard.png', caption: 'Live CarbonLens emissions dashboard' }],
      url: 'https://github.com/princevyas01/Carbon-Footprint-Awareness-Platform',
      liveUrl: 'https://carbon-footprint-awareness-platforsdfsdfsd2736m-omega.vercel.app/'
    },
    {
      number: '06',
      slug: 'lexiguard',
      title: 'LexiGuard',
      category: 'Web',
      year: '2026',
      status: 'FLAGSHIP',
      role: 'Sole engineer — parser, BM25 retriever, security boundary & Next.js UI',
      summary:
        'Evidence-first contract-review prototype that grounds every flagged clause to verbatim character offsets with OWASP-aligned upload defenses.',
      description:
        'Five structured workflows in Next.js 14 + TypeScript (overview, 17-category risk inspection, diffing, grounded Q&A, checklists) guarded by a 6-layer verbatim EvidenceVerifier and magic-byte/ZIP-bomb upload defenses.',
      context:
        'Legal AI tools often hallucinate obligations. LexiGuard requires every flagged risk or deadline to map back to exact quoted character offsets inside the source contract.',
      process:
        'Hardened parsing with magic-byte checks, ZIP-bomb caps, Zod schemas, DOMPurify, CSP headers, and XML delimiters before passing BM25-retrieved chunks through exact-quote offset checks.',
      impact:
        'Covers 17 clause categories with a 6-layer verification gate, 1-click offline demo fixtures, and Vitest + Playwright + axe test coverage.',
      metrics: [
        { label: 'Risk Categories', value: '17 clause types' },
        { label: 'Verifier Gate', value: '6-layer exact quote' },
        { label: 'Retrieval', value: 'Deterministic BM25' },
        { label: 'Test Stack', value: 'Vitest · Playwright · axe' }
      ],
      tags: ['Next.js', 'TypeScript', 'Tailwind CSS', 'React'],
      image: './projects/lexiguard-ui.png',
      gallery: [{ src: './projects/lexiguard-ui.png', caption: 'Contract overview & verbatim evidence dashboard' }],
      url: 'https://github.com/princevyas01/LexiGuard-',
      liveUrl: null
    },
    {
      number: '07',
      slug: 'nudge-2',
      title: 'Nudge 2.0',
      category: 'Mobile',
      year: '2026',
      status: 'SHIPPED',
      role: 'Android Developer (Flutter)',
      summary:
        'Offline-first Android reminder app with exact native alarms, home widgets, and PBKDF2/AES encrypted backups.',
      description:
        'Separates exact native system alarms from todo nudges with conflict-aware restore policies, custom Android home-screen widgets, and locally encrypted backup archives.',
      context: 'Built to provide dependable offline reminders without cloud lock-in or background battery bloat.',
      process: 'Isolated Android AlarmManager exact triggers from task lists and secured local export/import via PBKDF2 + AES.',
      impact: 'Ships encrypted local backup/restore and reliable native alarm delivery.',
      metrics: [{ label: 'Platform', value: 'Android (Offline)' }, { label: 'Security', value: 'PBKDF2 / AES' }],
      tags: ['Flutter', 'Dart', 'SQLite'],
      image: './projects/nudge-home-dark.png',
      gallery: [
        { src: './projects/nudge-home-dark.png', caption: 'Nudge 2.0 dark mode home screen' },
        { src: './projects/nudge-alarm-dark.png', caption: 'Exact native alarm sheet' }
      ],
      url: 'https://github.com/princevyas01/nudge',
      liveUrl: null
    },
    {
      number: '08',
      slug: 'spinwave',
      title: 'SpinWave',
      category: 'Mobile',
      year: '2026',
      status: 'SHIPPED',
      role: 'Android Developer (Flutter)',
      summary:
        'Offline Android music player with gapless queue controls, equalizer presets, Hive persistence, and listening analytics.',
      description:
        'A focused local audio player featuring gapless playback, equalizer presets, shuffle/repeat queue recovery, and 71 automated unit & integration tests.',
      context: 'Crafted for clean offline audio playback with instant queue state restoration across restarts.',
      process: 'Persisted queue order and shuffle mappings inside Hive with comprehensive state-sync tests.',
      impact: '71 automated unit and integration tests covering queue restoration and shuffle sequence sync.',
      metrics: [{ label: 'Tests', value: '71 passing' }, { label: 'Storage', value: 'Hive local DB' }],
      tags: ['Flutter', 'Dart', 'Hive'],
      image: './projects/spinwave.png',
      gallery: [{ src: './projects/spinwave.png', caption: 'SpinWave music player emblem' }],
      url: 'https://github.com/princevyas01/Music-Player',
      liveUrl: null
    },
    {
      number: '09',
      slug: 'desktop-companion-pet',
      title: 'Desktop Companion Pet',
      category: 'Desktop',
      year: '2026',
      status: 'SHIPPED',
      role: 'Python / Desktop Engineer',
      summary:
        'Windows overlay with 14 interactive vector/sprite companions, autonomous mood state machines, Pomodoro timer, and local REST dashboard.',
      description:
        'Lightweight always-on-top Windows desktop pets rendered with pure QPainter vector graphics, single-instance Win32 locking, Pomodoro focus tracking, and a local control dashboard.',
      context: 'Explored responsive native Windows overlay engineering and autonomous state-machine behavior.',
      process: 'Packaged cleanly with PyInstaller using pure QPainter rendering and a local REST dashboard.',
      impact: '14 interactive companions with autonomous moods and integrated focus timer.',
      metrics: [{ label: 'Companions', value: '14 interactive' }, { label: 'Packaging', value: 'PyInstaller · Win32' }],
      tags: ['Python', 'PyQt5', 'Win32 API'],
      image: './projects/companion-dashboard.png',
      gallery: [
        { src: './projects/companion-dashboard.png', caption: 'Companion Control Center dashboard' },
        { src: './projects/companion-luffy.png', caption: 'Sprite companion preview' }
      ],
      url: 'https://github.com/princevyas01/companion',
      liveUrl: null
    },
    {
      number: '10',
      slug: 'stadiumpulse-ai',
      title: 'StadiumPulse AI',
      category: 'Web',
      year: '2026',
      status: 'PROTOTYPE',
      role: 'Full-Stack Web Developer',
      summary:
        'Three-portal stadium coordination concept separating Fan Wayfinding, Ops Command, and Organizer KPIs with cross-portal Accessibility Mode.',
      description:
        'Unified operational concept featuring Zod-bounded Gemini 2.0 Flash endpoints, rate limiting, high-contrast Accessibility Mode, and automated jest-axe accessibility checks.',
      context: 'Demonstrates role-scoped UI design across fans, operations staff, and organizers.',
      process: 'Validated every /api/* handler with Zod schemas and verified screen-reader ergonomics with jest-axe.',
      impact: 'Three cohesive role portals with validated AI wayfinding and verified accessibility.',
      metrics: [{ label: 'Portals', value: '3 role views' }, { label: 'A11y', value: 'jest-axe verified' }],
      tags: ['Next.js', 'TypeScript', 'Tailwind CSS', 'React'],
      image: './projects/stadiumpulse-portal.png',
      gallery: [
        { src: './projects/stadiumpulse-portal.png', caption: 'Role-scoped portal entry screen' },
        { src: './projects/stadiumpulse-fan.png', caption: 'Fan wayfinding view' }
      ],
      url: 'https://github.com/princevyas01/stadiumpulse-ai',
      liveUrl: null
    }
  ],

  experience: [
    {
      date: '2024 — 2028',
      title: 'B.Tech in Computer Engineering',
      org: "MMCOE, Pune",
      detail: 'Undergraduate coursework in programming, data structures, databases, operating systems, and applied machine learning. First Year CGPA: 8.59 / 10 · Second Year CGPA: 7.76 / 10.'
    },
    {
      date: 'NOV 2026',
      title: 'PromptWars Virtual — Top 400 Leaderboard',
      org: 'Google for Developers / Hack2Skill',
      detail: 'Ranked inside the Top 400 leaderboard during Challenge 3 (Build with AI) · Credential ID: 2026H2S06PWVCHL3-AT00124.'
    },
    {
      date: 'MAR 2026',
      title: 'In-House Product Development Competition',
      org: 'MMCOE, Pune',
      detail: 'Contributed hands-on product design and prototype engineering inside the college build competition.'
    },
    {
      date: '2024',
      title: 'Higher Secondary Education (12th HSC)',
      org: 'Dr. Kalmadi Shamarao Junior College, Pune',
      detail: 'Science stream focused on physics, chemistry, and mathematics · Score: 67.67%.'
    },
    {
      date: '2022',
      title: 'Secondary Education (10th SSC)',
      org: 'Shri P. B. Jog English Medium School, Pune',
      detail: 'Strong foundations in mathematics and science · Score: 88.20%.'
    }
  ],

  skills: [
    { group: 'PROGRAMMING', items: ['Python', 'Dart', 'JavaScript', 'TypeScript', 'Java', 'C', 'C++', 'SQL'] },
    { group: 'DEVELOPMENT & 3D', items: ['React', 'Next.js', 'Flutter', 'FastAPI', 'Tailwind CSS', 'Three.js', 'WebGL'] },
    { group: 'DATABASES', items: ['SQLite', 'Hive', 'MongoDB'] },
    { group: 'APPLIED AI', items: ['PyTorch', 'TensorFlow/Keras', 'MobileNetV3', 'llama.cpp'] },
    { group: 'CURRENTLY EXPLORING', items: ['Web3', 'Decentralized Applications', 'WebGPU / TSL'] }
  ],

  certifications: [
    {
      name: 'PromptWars Virtual — Top 400 Leaderboard (Challenge 3)',
      issuer: 'Google for Developers / Hack2Skill',
      year: 'Nov 8, 2026',
      type: 'achievement',
      credentialId: '2026H2S06PWVCHL3-AT00124',
      verifyUrl: null,
      image: './certificates/promptwars_hack2skill.png',
      summary: 'Top 400 Leaderboard position in Challenge 3 during PromptWars Virtual (Build with AI).'
    },
    {
      name: 'PyTorch Deep Learning Masterclass',
      issuer: 'Cursa',
      year: 'Oct 9, 2026',
      type: 'course',
      credentialId: '7914f474f0f39c1c98f938ce2fc5bf9c',
      verifyUrl: 'https://cursa.app/pt/my-certificate',
      image: './certificates/pytorch_deep_learning_cursa.png',
      summary: 'CNNs, Transformers, GANs, Autoencoders, and Diffusion models.'
    },
    {
      name: 'Fundamentals of Google Cloud Program (5 Badges)',
      issuer: 'Google Cloud / GeeksforGeeks',
      year: '2026',
      type: 'course',
      credentialId: null,
      verifyUrl: null,
      image: './certificates/google_cloud_fundamentals_gfg.png',
      summary: 'Completed Fundamentals of Google Cloud in collaboration with GeeksforGeeks, earning 5 badges.'
    },
    {
      name: 'Oracle Cloud Infrastructure 2025 AI Foundations Associate',
      issuer: 'Oracle University',
      year: 'Dec 17, 2025',
      type: 'professional',
      credentialId: '324566171OCI25AICFA',
      verifyUrl: null,
      image: './certificates/oracle_ai_foundations.png',
      summary: 'AI, ML, Deep Learning, Generative AI, NLP, and OCI AI Services.'
    },
    {
      name: '5-Day AI Agents Intensive Course with Google',
      issuer: 'Kaggle / Google',
      year: 'Dec 18, 2025',
      type: 'course',
      credentialId: null,
      verifyUrl: null,
      image: './certificates/ai_agents_kaggle.png',
      summary: 'Practical training on designing, building, and evaluating autonomous AI agents.'
    },
    {
      name: 'Responsive Web Development with HTML5, CSS3, JavaScript',
      issuer: 'Infosys Springboard',
      year: 'Apr 28, 2026',
      type: 'course',
      credentialId: null,
      verifyUrl: 'https://verify.onwingspan.com',
      image: './certificates/responsive_web_advanced_infosys.png',
      summary: 'Responsive front-end web interfaces using semantic HTML5, CSS3, and JavaScript.'
    },
    {
      name: 'Beginning Responsive Web Development with HTML and CSS',
      issuer: 'Infosys Springboard',
      year: 'Apr 15, 2026',
      type: 'course',
      credentialId: null,
      verifyUrl: 'https://verify.onwingspan.com',
      image: './certificates/responsive_web_beginning_infosys.png',
      summary: 'Core page structure, styling rules, and mobile-first responsive grid layouts.'
    },
    {
      name: 'Build a free website with WordPress',
      issuer: 'Coursera',
      year: 'Apr 30, 2026',
      type: 'course',
      credentialId: 'K8TJTCCBNF97',
      verifyUrl: 'https://coursera.org/verify/K8TJTCCBNF97',
      image: './certificates/wordpress_coursera.png',
      summary: 'Configured site templates, content workflows, and deployment settings.'
    },
    {
      name: 'Data Analytics Essentials',
      issuer: 'MMCOE / Cisco Networking Academy',
      year: 'Apr 26, 2025',
      type: 'course',
      credentialId: null,
      verifyUrl: null,
      image: './certificates/data_analytics_cisco.png',
      summary: 'Data lifecycle stages, exploratory analysis, visualization, and database schemas.'
    },
    {
      name: 'In-House Product Development Competition',
      issuer: 'MMCOE, Pune',
      year: 'Mar 13, 2026',
      type: 'achievement',
      credentialId: null,
      verifyUrl: null,
      image: './certificates/product_competition_mmcoe.png',
      summary: 'Contributed hands-on product design and prototype engineering at MMCOE.'
    }
  ]
};
