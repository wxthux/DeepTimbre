# 🎸 Hum2Guitar — Full Stack App

Hum into your mic → AI generates acoustic guitar audio.  
Built with **FastAPI + PyTorch** backend and **Next.js 14** frontend.

---

## 📁 Project Structure

```
hum2guitar/
├── backend/
│   ├── main.py              ← FastAPI server + inference pipeline
│   ├── requirements.txt     ← Python dependencies
│   └── model/               ← PUT YOUR MODEL FILES HERE
│       ├── README.md
│       ├── checkpoint_local_final.tar   ← required
│       └── scaler.pkl                  ← required
│
├── frontend/
│   ├── src/app/
│   │   ├── page.tsx         ← Main UI
│   │   ├── layout.tsx
│   │   └── globals.css
│   ├── package.json
│   ├── next.config.js       ← proxies /api/* → localhost:8000
│   └── tsconfig.json
│
├── COLAB_DOWNLOAD_CELL.py   ← Run this in Colab to download model
└── README.md
```

---

## 🚀 Setup (Step by Step)

### Step 1 — Download model from Colab

In your Colab notebook, run the contents of `COLAB_DOWNLOAD_CELL.py`.  
It will download a zip containing:
- `checkpoint_local_final.tar`
- `scaler.pkl`

Extract the zip and place both files into `backend/model/`.

---

### Step 2 — Backend setup

```bash
cd backend

# Create virtual environment
python -m venv venv

# Activate (Mac/Linux)
source venv/bin/activate

# Activate (Windows)
venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Start the API server
python main.py
```

Server runs at → http://localhost:8000  
Health check  → http://localhost:8000/health

---

### Step 3 — Frontend setup

Open a new terminal:

```bash
cd frontend

# Install npm packages
npm install

# Start dev server
npm run dev
```

Frontend runs at → http://localhost:3000

---

### Step 4 — Open the app

Visit **http://localhost:3000**  
Upload a humming audio → click Generate → listen and download the guitar output.

---

## 🔁 Replacing with an enhanced model later

When you have a better trained model from Colab, just:

1. Run the download cell in Colab again
2. Replace `backend/model/checkpoint_local_final.tar` and `scaler.pkl`
3. Restart the backend (`Ctrl+C` then `python main.py`)

No frontend changes needed.


## 🎵 Supported input formats

WAV · MP3 · FLAC · OGG · M4A · WebM (max 30 MB)

---

## 📦 Versions tested

- Python 3.10 / 3.11
- Node.js 18 / 20
- PyTorch 2.3.0
- Next.js 14.2.3
