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
      role: 'Sole engineer — finetuning pipeline, Flutter UI, Kotlin services & llama.cpp ARMv8.6 build',
      summary:
        'Offline Android voice assistant and UI agent bundling seven local models inside one signed APK with a finetuned Qwen2.5-0.5B router.',
      description:
        'NORYX handles wake word ("Hey NORYX"), Silero VAD, Whisper Base ASR, Qwen2.5-0.5B intent routing, Kokoro English TTS, Piper Hindi TTS, and WeSpeaker voice matching on-device without internet or model downloads. First launch unpacks 751.35 MiB of weights (729 files) with SHA-256 verification and keeps cloud calls locked while listening.',
      context:
        'Most phone assistants send microphone audio to cloud APIs or force users to download separate weights after install. I packed the full stack into one 898.5 MiB signed APK and kept every consequential action behind deterministic Kotlin and Dart checks.',
      process:
        'Replaced pure-Dart SHA-256 (90+ second stall) with Android MessageDigest, rebuilt llama.cpp with ARMv8.6 I8MM dispatch (699 SDOT, 158 SMMLA, 8 FMLA_FP16), bundled the missing espeak-ng lexicon with chunked AudioTrack streaming, and finetuned Qwen2.5-0.5B with SFT + DPO on 4,431 multilingual rows.',
      impact:
        'Hit 100% valid JSON, 89.98% intent accuracy, and 0.8851 macro F1 on 489 unseen OOD rows (up from 12.47% base), plus 99.06% action accuracy and 100% safety-gate accuracy on 106 UI-agent steps. Verified on realme RMX3853 with 689 ms cold start and 205 / 205 passing Flutter tests.',
      metrics: [
        { label: 'OOD Intent Acc', value: '89.98% (0.8851 F1)' },
        { label: 'UI-Agent Safety', value: '100% (20 / 20)' },
        { label: 'Bundled APK', value: '898.5 MiB · 7 models' },
        { label: 'Cold Start', value: '689 ms · 205 tests' }
      ],
      tags: ['Flutter', 'Kotlin', 'llama.cpp', 'sherpa-onnx', 'Qwen2.5'],
      image: './projects/noryx-home-armed.webp',
      gallery: [
        { src: './projects/noryx-home-armed.webp', caption: 'Home screen armed for "Hey NORYX"' },
        { src: './projects/noryx-command.webp', caption: 'Command view answering locally offline' },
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
