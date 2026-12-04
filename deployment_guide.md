# ✅ What I Built (Done Automatically)

| File | What Changed |
|---|---|
| `services/cloud_storage.py` | NEW — uploads files to Cloudinary in prod, local disk in dev |
| `services/hf_voice_service.py` | NEW — calls your HF Space for voice cloning in production |
| `services/voice_service.py` | Updated — auto-switches between local Coqui (dev) and HF Space (prod) |
| `config.py` | Added `CLOUDINARY_*`, `HF_SPACE_URL`, `ALLOWED_ORIGINS` settings |
| `main.py` | CORS now reads from env variable (works for Vercel URL) |
| `routes/memory_routes.py` | Uploads files to Cloudinary, deletes from cloud on removal |
| `routes/chat_routes.py` | Generated audio uploaded to Cloudinary, served via CDN URL |
| `requirements.txt` | Added `cloudinary`, `gradio_client`, `psycopg2-binary` |
| `requirements_prod.txt` | NEW — Render-safe version WITHOUT the heavy TTS packages |
| `.env.example` (backend) | Updated with all new env variable instructions |
| `hf_space/app.py` | NEW — The Gradio script to deploy on Hugging Face |
| `hf_space/requirements.txt` | NEW — Requirements just for HF Space |
| `render.yaml` | NEW — One-click Render deploy config |
| `frontend/src/utils/api.js` | Reads `VITE_API_URL` env variable for production |
| `frontend/.env.example` | NEW — Shows how to set `VITE_API_URL` for Vercel |

---

# 🛠️ Remaining Steps For You (Manual)

These are things that cannot be done by code — they require you to create accounts and click through websites.

---

## STEP 1 — Install Coqui on your PC (For Local Testing)

Open a terminal in your backend folder and run:
```bash
pip install TTS>=0.22.0 faster-whisper>=1.0.0
```
Then download the model (one-time, ~1.8 GB):
```bash
python -c "from TTS.api import TTS; TTS('tts_models/multilingual/multi-dataset/xtts_v2')"
```
Type `y` when it asks you to accept the license.

---

## STEP 2 — Create a Free Supabase Database

> [!IMPORTANT]
> Render's free tier does NOT include a database. You need an external one.

1. Go to [supabase.com](https://supabase.com) → Create a free account.
2. Click **"New Project"** and choose a region close to India (e.g. Singapore).
3. After the project is created, go to **Project Settings → Database**.
4. Copy the **Connection String (URI)** — it looks like: `postgresql+psycopg2://postgres:your-password@db.xxxx.supabase.co:5432/postgres`
5. Paste this into your backend `.env` as `DATABASE_URL=`.

---

## STEP 3 — Create a Free Cloudinary Account

1. Go to [cloudinary.com](https://cloudinary.com) → Create a free account.
2. After login, go to your **Dashboard**.
3. Copy these three values:
   - `Cloud Name`
   - `API Key`
   - `API Secret`
4. Paste them into your backend `.env`:
   ```
   CLOUDINARY_CLOUD_NAME=your-cloud-name
   CLOUDINARY_API_KEY=your-api-key
   CLOUDINARY_API_SECRET=your-api-secret
   ```

---

## STEP 4 — Deploy the Hugging Face Space

1. Go to [huggingface.co](https://huggingface.co) → Create a free account.
2. Click **"New Space"** → Name it something like `memory-tts`.
3. Choose **Gradio** as the SDK.
4. Choose **CPU Basic** as hardware (it's free).
5. Upload **two files** from your project:
   - `backend/hf_space/app.py`
   - `backend/hf_space/requirements.txt`
6. The Space will build automatically (takes ~5 minutes to download the 1.8 GB model).
7. After it's running, copy the Space URL, e.g. `https://your-username-memory-tts.hf.space`
8. Paste into your backend's **Render env variable**: `HF_SPACE_URL=https://...`

---

## STEP 5 — Deploy Backend to Render

1. Push your entire project to GitHub (if not done already).
2. Go to [render.com](https://render.com) → Create a free account.
3. Click **"New Web Service"** → Connect your GitHub repo.
4. Set **Build Command**: `pip install -r backend/requirements_prod.txt`
5. Set **Start Command**: `cd backend && uvicorn main:app --host 0.0.0.0 --port $PORT`
6. In the **Environment Variables** section, add all the values from your `.env`:
   - `DATABASE_URL` (Supabase URL)
   - `GROQ_API_KEY`
   - `SECRET_KEY` (any long random string)
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
   - `HF_SPACE_URL`
   - `ALLOWED_ORIGINS` (you'll update this after deploying Vercel in Step 6)
7. Click **Deploy**. After it finishes, copy the URL, e.g.: `https://memory-companion-api.onrender.com`

---

## STEP 6 — Deploy Frontend to Vercel

1. Go to [vercel.com](https://vercel.com) → Create a free account.
2. Click **"New Project"** → Import your GitHub repo.
3. Set **Root Directory** to `frontend`.
4. In **Environment Variables**, add:
   - `VITE_API_URL` = `https://memory-companion-api.onrender.com` ← (your Render URL from Step 5)
5. Click **Deploy**. After it finishes, copy the Vercel URL, e.g.: `https://memory-companion.vercel.app`
6. **Go back to Render** → Update the `ALLOWED_ORIGINS` env var to include your Vercel URL:
   ```
   ALLOWED_ORIGINS=https://memory-companion.vercel.app,http://localhost:5173
   ```
7. Trigger a re-deploy on Render.

---

## Summary

| Step | Service | Time | Cost |
|---|---|---|---|
| 1 | Install Coqui locally | ~10 min | Free |
| 2 | Supabase (database) | ~5 min | Free |
| 3 | Cloudinary (file storage) | ~3 min | Free |
| 4 | Hugging Face Space (AI voice) | ~10 min | Free |
| 5 | Render (backend) | ~5 min | Free |
| 6 | Vercel (frontend) | ~3 min | Free |

**Total cost: $0/month 🎉**
