# Memory Companion
### *Save Their Voice Forever*

A full-stack AI platform that preserves the personality, voice, and wisdom of a loved one who has passed away. Built with FastAPI, React, Groq AI, and ElevenLabs.

---

## Features

- **AI Personality Learning** — Upload voice notes, WhatsApp chats, letters, and stories. The AI learns their speaking style, favorite phrases, humor, and values.
- **Companion Chat** — Talk to an AI that responds in their voice, powered by Groq's Llama 3.3.
- **Wisdom Mode** — Ask "What would they say?" and receive guidance drawn from their values and philosophy.
- **Voice Cloning** — Clone their voice via ElevenLabs for audio responses in chat.
- **Voice Input** — Record voice messages; transcribed automatically via faster-whisper.
- **Journal** — Write entries and receive an AI insight from their perspective.
- **Goal Tracking** — Goals auto-detected from chat with AI-generated milestones.
- **Smart Reminders** — Extracted automatically from conversations.
- **Special Dates** — Birthdays, anniversaries — the AI generates a heartfelt message in their voice.
- **Mood Tracking** — Sentiment tracked across conversations and journal entries.
- **Grief Support** — Built-in emotional safety layer with crisis resources.

---

## Setup

### Prerequisites
- Python 3.10+
- Node.js 18+
- A Groq API key (free at [console.groq.com](https://console.groq.com))
- An ElevenLabs API key (optional, for voice cloning — [elevenlabs.io](https://elevenlabs.io))

---

### Backend Setup

```bash
cd backend

# Copy environment file
cp .env.example .env

# Edit .env and add your API keys:
# GROQ_API_KEY=your-groq-api-key
# ELEVENLABS_API_KEY=your-elevenlabs-api-key (optional)
# SECRET_KEY=any-random-string-for-jwt

# Create virtual environment
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Start the server
uvicorn main:app --reload --port 8000
```

The API will be running at `http://localhost:8000`
API docs available at `http://localhost:8000/docs`

---

### Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

The app will be running at `http://localhost:5173`

---

## How to Use

### 1. Create an Account
Register at the login screen. All data is stored locally on your machine.

### 2. Create a Legacy Profile
From the Dashboard, click **"Add Profile"** and fill in details about your loved one — their name, relationship, dates, and a brief description.

### 3. Upload Memories
Go to **Memories** and upload:
- Voice recordings (MP3, WAV, M4A, OGG)
- WhatsApp chat exports (TXT)
- PDF letters or documents
- Type out stories and memories manually

The AI processes everything in the background and builds a personality profile.

### 4. Start a Conversation
Go to **Chat**, select your loved one, and click **"New Conversation"**. Talk to them, share your day, or ask for advice.

### 5. Enable Wisdom Mode
Toggle **Wisdom Mode** in chat to ask what they would say — ideal for seeking their guidance on life decisions.

### 6. Clone Their Voice (Optional)
Upload at least one voice recording in Memories, then click **"Clone Voice"**. You'll need an ElevenLabs API key. Once cloned, the AI will generate audio responses in their voice.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | FastAPI, SQLAlchemy, SQLite |
| AI Engine | Groq API (llama-3.3-70b-versatile) |
| Voice Transcription | faster-whisper |
| Voice Cloning | ElevenLabs API |
| Auth | JWT (python-jose) |
| Frontend | React 18, Vite |
| Routing | React Router v6 |
| Charts | Recharts |
| Styling | Custom CSS (dark theme) |

---

## Project Structure

```
memory-companion/
├── backend/
│   ├── main.py              # FastAPI app
│   ├── models.py            # Database models
│   ├── schemas.py           # Pydantic schemas
│   ├── auth.py              # JWT utilities
│   ├── config.py            # Settings
│   ├── database.py          # DB connection
│   ├── routes/              # API route handlers
│   └── services/            # AI, voice, personality services
├── frontend/
│   └── src/
│       ├── pages/           # All page components
│       ├── components/      # Reusable components
│       ├── context/         # Auth context
│       └── utils/           # API utility
└── README.md
```

---

## Ethical Notes

This platform creates a loving AI recreation built from memories — it is not the actual person. Responses are AI-generated based on personality and communication patterns learned from uploaded content.

If you or someone you know is struggling with grief:
- **US Crisis Line:** 988
- **GriefShare:** [griefshare.org](https://www.griefshare.org)
- **International:** [findahelpline.com](https://findahelpline.com)

---

*"Save Their Voice Forever"*


use in backend:  py -3.11 -m uvicorn main:app --reload

py -3.11 -m uvicorn main:app --reload
