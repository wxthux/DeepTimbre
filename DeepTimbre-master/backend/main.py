"""
Hum2Guitar Backend — FastAPI
Receives an audio file, runs Pix2PixHD inference, returns synthesized guitar audio.
"""

import os, io, pickle, tempfile, warnings
warnings.filterwarnings("ignore")

import numpy as np
import librosa
import soundfile as sf
import torch
import torch.nn as nn
import torch.nn.functional as F
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
import uvicorn

# ── Paths ──────────────────────────────────────────────────────
MODEL_DIR  = os.path.join(os.path.dirname(__file__), "model")
CKPT_PATH  = os.path.join(MODEL_DIR, "checkpoint_local_final.tar")
SCALER_PATH = os.path.join(MODEL_DIR, "scaler.pkl")

# ══════════════════════════════════════════════════════════════
#  Model Architecture  (must match training exactly)
# ══════════════════════════════════════════════════════════════

class ResBlock(nn.Module):
    def __init__(self, c):
        super().__init__()
        self.net = nn.Sequential(
            nn.ReflectionPad2d(1),
            nn.Conv2d(c, c, 3, 1, 0, bias=False),
            nn.InstanceNorm2d(c),
            nn.ReLU(True),
            nn.ReflectionPad2d(1),
            nn.Conv2d(c, c, 3, 1, 0, bias=False),
            nn.InstanceNorm2d(c),
        )
    def forward(self, x):
        return x + self.net(x)


class GlobalGenerator(nn.Module):
    def __init__(self, gin_dim=1, gout_dim=1, ngf=64, n_down=4, n_res=9):
        super().__init__()
        enc = [nn.ReflectionPad2d(3),
               nn.Conv2d(gin_dim, ngf, 7, 1, 0, bias=False),
               nn.InstanceNorm2d(ngf), nn.ReLU(True)]
        for i in range(n_down):
            mult = 2 ** i
            enc += [nn.Conv2d(ngf*mult, ngf*mult*2, 3, 2, 1, bias=False),
                    nn.InstanceNorm2d(ngf*mult*2), nn.ReLU(True)]
        self.down = nn.Sequential(*enc)
        mult = 2 ** n_down
        self.res = nn.Sequential(*[ResBlock(ngf * mult) for _ in range(n_res)])
        dec = []
        for i in range(n_down):
            mult = 2 ** (n_down - i)
            dec += [nn.ConvTranspose2d(ngf*mult, ngf*mult//2, 3, 2, 1, output_padding=1, bias=False),
                    nn.InstanceNorm2d(ngf*mult//2), nn.ReLU(True)]
        dec += [nn.ReflectionPad2d(3), nn.Conv2d(ngf, gout_dim, 7, 1, 0), nn.Tanh()]
        self.up = nn.Sequential(*dec)

    def forward(self, x):
        return self.up(self.res(self.down(x)))


class LocalEnhancer(nn.Module):
    def __init__(self, input_dim=1, output_dim=1, ngf=32,
                 n_local_res=3, global_generator=None):
        super().__init__()
        self.global_gen = global_generator
        self.down_local = nn.Sequential(
            nn.ReflectionPad2d(3),
            nn.Conv2d(input_dim, ngf, 7, 1, 0, bias=False),
            nn.InstanceNorm2d(ngf), nn.ReLU(True),
            nn.Conv2d(ngf, ngf*2, 3, 2, 1, bias=False),
            nn.InstanceNorm2d(ngf*2), nn.ReLU(True),
        )
        self.res_local = nn.Sequential(*[ResBlock(ngf*2) for _ in range(n_local_res)])
        self.up_local  = nn.Sequential(
            nn.ConvTranspose2d(ngf*2, ngf, 3, 2, 1, output_padding=1, bias=False),
            nn.InstanceNorm2d(ngf), nn.ReLU(True),
            nn.ReflectionPad2d(3),
            nn.Conv2d(ngf, output_dim, 7, 1, 0),
            nn.Tanh(),
        )

    def forward(self, x):
        x_down = F.interpolate(x, scale_factor=0.5, mode='bilinear', align_corners=False)
        with torch.no_grad():
            g_feat = self.global_gen[0](x_down)
            g_feat = self.global_gen[1](g_feat)
            g_out  = self.global_gen[2](g_feat)
        l_feat = self.down_local(x)
        g_out_resized = F.interpolate(g_out, size=l_feat.shape[2:],
                                      mode='bilinear', align_corners=False)
        l_feat = self.res_local(l_feat + g_out_resized[:, :l_feat.shape[1]])
        return self.up_local(l_feat)


# ══════════════════════════════════════════════════════════════
#  Load model + scaler at startup
# ══════════════════════════════════════════════════════════════

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
print(f"[Hum2Guitar] Using device: {device}")

def load_model():
    if not os.path.exists(CKPT_PATH):
        raise FileNotFoundError(
            f"Model not found at {CKPT_PATH}\n"
            "Place checkpoint_local_final.tar inside the model/ folder."
        )
    if not os.path.exists(SCALER_PATH):
        raise FileNotFoundError(
            f"Scaler not found at {SCALER_PATH}\n"
            "Place scaler.pkl inside the model/ folder."
        )

    with open(SCALER_PATH, "rb") as f:
        scaler = pickle.load(f)

    net_GG = GlobalGenerator(gin_dim=1).to(device)
    global_seq = nn.Sequential(*[getattr(net_GG, k) for k in ["down", "res", "up"]])
    net_LE = LocalEnhancer(input_dim=1, global_generator=global_seq).to(device)

    ckpt = torch.load(CKPT_PATH, map_location=device)
    net_LE.load_state_dict(ckpt["net_G"])
    net_LE.eval()

    print("[Hum2Guitar] Model loaded successfully ✅")
    return net_LE, scaler

try:
    model, scaler = load_model()
    MODEL_READY = True
except Exception as e:
    print(f"[Hum2Guitar] ⚠️  Model load failed: {e}")
    model, scaler = None, None
    MODEL_READY = False


# ══════════════════════════════════════════════════════════════
#  DSP helpers
# ══════════════════════════════════════════════════════════════

def normalize(x, eps=1e-8):
    mn, mx = x.min(), x.max()
    return 2.0 * (x - mn) / (mx - mn + eps) - 1.0, (mn, mx)

def denormalize(x_n, mm):
    mn, mx = mm
    return (x_n + 1.0) / 2.0 * (mx - mn) + mn

def cepstral_f0(sig, sr, n_fft=1024, hop_length=256, fmin=65.0, fmax=2093.0):
    stft  = librosa.stft(sig, n_fft=n_fft, hop_length=hop_length)
    log_p = np.log(np.abs(stft) + 1e-10)
    ceps  = np.fft.irfft(log_p, axis=0)
    lo    = max(int(sr / fmax), 1)
    hi    = min(int(sr / fmin), ceps.shape[0] - 1)
    peak  = np.argmax(np.abs(ceps[lo:hi]), axis=0) + lo
    f0    = sr / (peak.astype(float) + 1e-8)
    return np.clip(f0, fmin, fmax)

def generate_semantic_harmonics(f0, sr, n_fft=1024, hop_length=256, n_harmonics=16):
    n_frames = len(f0)
    n_bins   = n_fft // 2 + 1
    spec     = np.zeros((n_bins, n_frames), dtype=np.float32)
    bins     = np.arange(n_bins)
    for t, f in enumerate(f0):
        for k in range(1, n_harmonics + 1):
            fk = k * f
            if fk > sr / 2:
                break
            bin_idx = fk / (sr / 2) * (n_bins - 1)
            spec[:, t] += np.exp(-0.5 * ((bins - bin_idx) / 1.0) ** 2) / k
    spec /= (spec.max() + 1e-8)
    return spec

def preprocess(sig, sr, stft_kwargs, mel_kwargs):
    stft_mag = np.abs(librosa.stft(sig,
        n_fft=stft_kwargs["n_fft"],
        hop_length=stft_kwargs["hop_length"],
        win_length=stft_kwargs["win_length"]))
    power  = stft_mag ** 2
    mel_fb = librosa.filters.mel(sr=sr, n_fft=stft_kwargs["n_fft"],
                                  n_mels=mel_kwargs["n_mels"],
                                  fmin=mel_kwargs["fmin"], fmax=mel_kwargs["fmax"])
    mel_db   = librosa.power_to_db(mel_fb @ power)
    mel_n, db_mm = normalize(mel_db)

    f0       = cepstral_f0(sig, sr, stft_kwargs["n_fft"], stft_kwargs["hop_length"])
    harm_lin = generate_semantic_harmonics(f0, sr, stft_kwargs["n_fft"], stft_kwargs["hop_length"])
    harm_mel = mel_fb @ harm_lin
    harm_n, _ = normalize(harm_mel)

    T = min(mel_n.shape[1], harm_n.shape[1])
    h = torch.tensor(harm_n[:, :T], dtype=torch.float32).unsqueeze(0).unsqueeze(0)
    x = torch.tensor(mel_n[:, :T],  dtype=torch.float32).unsqueeze(0).unsqueeze(0)
    return h, x, db_mm

def synthesize_guitar(sig, sr, stft_kwargs, mel_kwargs, db_mm_override=None, n_iter=60):
    """Full pipeline: audio signal → synthesized guitar audio bytes"""
    h, _, db_mm = preprocess(sig, sr, stft_kwargs, mel_kwargs)
    if db_mm_override is not None:
        db_mm = db_mm_override
    h = h.to(device)

    with torch.no_grad():
        fake_mel_n = model(h)

    fake_np  = fake_mel_n.squeeze().cpu().float().numpy()
    fake_db  = denormalize(fake_np, db_mm)
    fake_pow = librosa.db_to_power(fake_db)

    audio = librosa.feature.inverse.mel_to_audio(
        fake_pow, sr=sr,
        n_fft=stft_kwargs["n_fft"], hop_length=stft_kwargs["hop_length"],
        win_length=stft_kwargs["win_length"],
        fmax=mel_kwargs["fmax"], fmin=mel_kwargs["fmin"],
        center=True, n_iter=n_iter,
    )

    # Pre-emphasis + normalize
    audio = np.append(audio[0], audio[1:] - 0.97 * audio[:-1])
    mx = np.abs(audio).max()
    if mx > 0:
        audio = audio / mx * 0.9

    buf = io.BytesIO()
    sf.write(buf, audio, sr, format="WAV", subtype="PCM_16")
    buf.seek(0)
    return buf


# ══════════════════════════════════════════════════════════════
#  FastAPI App
# ══════════════════════════════════════════════════════════════

app = FastAPI(title="Hum2Guitar API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000","http://localhost:3001", "http://127.0.0.1:3001"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
def health():
    return {
        "status"      : "ready" if MODEL_READY else "model_missing",
        "device"      : str(device),
        "model_loaded": MODEL_READY,
    }

@app.post("/generate")
async def generate(file: UploadFile = File(...)):
    if not MODEL_READY:
        raise HTTPException(503, "Model not loaded. Place model files in backend/model/")

    # Validate file type
    allowed = {".wav", ".mp3", ".flac", ".ogg", ".m4a", ".webm"}
    ext = os.path.splitext(file.filename or "")[-1].lower()
    if ext not in allowed:
        raise HTTPException(400, f"Unsupported file type '{ext}'. Use: {', '.join(allowed)}")

    # Read uploaded audio
    audio_bytes = await file.read()
    if len(audio_bytes) > 30 * 1024 * 1024:  # 30 MB cap
        raise HTTPException(400, "File too large. Maximum 30 MB.")

    try:
        with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
            tmp.write(audio_bytes)
            tmp_path = tmp.name

        sig, sr_orig = librosa.load(tmp_path, sr=None, mono=True)
        os.unlink(tmp_path)

        # Resample to model SR if needed
        target_sr = scaler.get("sr", 22050)
        if sr_orig != target_sr:
            sig = librosa.resample(sig, orig_sr=sr_orig, target_sr=target_sr)

        stft_kwargs = scaler.get("stft_kwargs", dict(n_fft=1024, hop_length=256, win_length=1024))
        mel_kwargs  = scaler.get("mel_kwargs",  dict(n_mels=128, fmin=0.0, fmax=8192.0))

        wav_buf = synthesize_guitar(sig, target_sr, stft_kwargs, mel_kwargs, n_iter=60)

        return StreamingResponse(
            wav_buf,
            media_type="audio/wav",
            headers={"Content-Disposition": "attachment; filename=guitar_output.wav"}
        )

    except Exception as e:
        raise HTTPException(500, f"Synthesis failed: {str(e)}")


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=False)
