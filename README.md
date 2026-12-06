# FluentUp AI — Personal English-Speaking Friend, Mentor & Coach

**FluentUp AI** is a modern, full-stack AI-powered spoken English companion built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Framer Motion**, **Web Speech + Web Audio APIs**, and **SQLite (`node:sqlite`)**.

Instead of feeling like a rigid textbook quiz app, FluentUp AI acts as a supportive daily speaking friend and coach that listens to your voice, responds naturally, upgrades awkward sentences, refines accent clarity, and tracks genuine progress over time.

---

## Key Features

1. **Interactive Dashboard & Quick Voice Console (`/`)**
   - Live animated AI voice orb & reactive 28-bar microphone waveform (`Web Audio API`).
   - Instant quick-start voice session with live transcription, speaking timer, and end-of-session report.
   - Real-time streak, speaking minutes, vocabulary mastered, grammar accuracy, pronunciation clarity, fluency poise, and 7-day consistency graph (strictly backed by actual SQLite records — zero fabricated numbers).
2. **AI Speaking Room (`/speaking-room`)**
   - **Daily AI Meeting (10–20 min guided sessions)** with rotating daily topics, **Free Friendly Chat**, and **Live Roleplay** modes.
   - Hands-free auto-send after natural silence pauses or manual mic control.
   - Switch anytime between **Instant Corrections** (non-intrusive 5-point correction cards + *"Repeat Aloud"* button) and **End-of-Session Feedback**.
   - Remembers recurring mistakes and weaves today's vocabulary into conversation.
3. **Daily Vocabulary Builder (`/vocabulary`)**
   - 6 curated practical words/idioms daily (+ optional AI-generated personalized batches) with IPA, audio playback, everyday usage tips, synonyms, and live **Speaking Challenges**.
4. **Speak Better Today — Sentence Upgrades (`/sentence-upgrades`)**
   - 5 daily ordinary-to-natural sentence upgrades with model audio and live spoken accuracy checking.
5. **Accent & Pronunciation Lab (`/pronunciation-lab`)**
   - Supports **Neutral / International English**, **American English**, **British English**, and **Indian English clarity & intelligibility** without treating any accent as incorrect.
   - Word-by-word alignment, difficult sound coaching (`/θ/ & /ð/`, `/v/ vs /w/`, `-ed` endings, consonant clusters, syllable stress), WPM, pause & filler detection, and **Attempt #1 → Attempt #N improvement comparison**.
6. **Roleplay Scenarios (`/roleplay`)**
   - 10 real-life scenarios: Job Interviews, College Presentations, Group Discussions, Ordering Food, Travelling Abroad, Talking to New People, Team Standups, Public Speaking, Casual Coffee Catch-Ups, and Asking Questions Confidently.
7. **Progress & Analytics (`/progress`)**, **Conversation History (`/history`)**, and **Profile & Settings (`/settings`)** (including 5-step onboarding, dark/light theme, custom companion name, and voice selection).

---

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and add **at least one** LLM API key (or configure it inside the app via **Settings → Manage API Keys**):

```bash
cp .env.example .env.local
```

| Variable | Required | Description |
|---|---|---|
| `AUTH_SECRET` | Recommended | Secret string used to sign HTTP-only session cookies |
| `GEMINI_API_KEY` | Any 1 LLM key | Google Gemini API key (`gemini-2.5-flash` default) |
| `GROQ_API_KEY` | Any 1 LLM key | Groq API key (`llama-3.3-70b-versatile` + Whisper Large v3 Turbo STT) |
| `OPENAI_API_KEY` | Any 1 LLM key | OpenAI API key (`gpt-4o-mini` + Neural `tts-1` + Whisper STT) |
| `ANTHROPIC_API_KEY` | Any 1 LLM key | Anthropic Claude API key (`claude-3-5-haiku-latest`) |
| `ELEVENLABS_API_KEY` | Optional | Optional ElevenLabs neural voice synthesis |

### 3. Run the Development Server

```bash
npm run dev
```

Open `http://localhost:3000` in **Google Chrome** or **Microsoft Edge** (recommended for native low-latency `SpeechRecognition` + neural voices) and allow microphone access when prompted.
