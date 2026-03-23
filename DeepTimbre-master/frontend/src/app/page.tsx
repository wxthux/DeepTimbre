/* page.tsx */
'use client'

import { useState, useRef, useCallback, useEffect } from 'react'

type Stage = 'idle' | 'selected' | 'generating' | 'done' | 'error'

// Waveform visualizer
function WaveBars({ active, count = 24 }: { active: boolean; count?: number }) {
  return (
    <div className="flex items-end gap-[2px] h-12">
      {Array.from({ length: count }).map((_, i) => {
        const height = Math.random() * 40 + 20
        const delay = (i * 0.05).toFixed(2)
        return (
          <span
            key={i}
            className="wave-bar transition-all duration-300"
            style={{
              height: active ? `${height}%` : '20%',
              animationDelay: `${delay}s`,
              animationPlayState: active ? 'running' : 'paused',
              opacity: active ? 1 : 0.3,
            }}
          />
        )
      })}
    </div>
  )
}

// Visualizer circle
function VisualizerCircle({ active }: { active: boolean }) {
  return (
    <div className="relative w-20 h-20">
      <div className={`absolute inset-0 rounded-full bg-gradient-to-r from-orange-500 to-purple-600 opacity-20 transition-all duration-300 ${active ? 'scale-110' : 'scale-100'}`} />
      <div className={`absolute inset-2 rounded-full bg-gradient-to-r from-orange-500 to-purple-600 opacity-40 transition-all duration-300 ${active ? 'scale-105' : 'scale-100'}`} />
      <div className="absolute inset-4 rounded-full bg-gradient-to-r from-orange-500 to-purple-600 flex items-center justify-center">
        <svg className={`w-8 h-8 text-white transition-all duration-300 ${active ? 'scale-110' : 'scale-100'}`} fill="currentColor" viewBox="0 0 24 24">
          <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/>
        </svg>
      </div>
      {active && (
        <div className="absolute inset-0 rounded-full animate-ping bg-orange-500 opacity-20" />
      )}
    </div>
  )
}

// Audio player component
function AudioPlayer({ url, label }: { url: string; label: string }) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(0.7)

  const toggle = () => {
    const a = audioRef.current
    if (!a) return
    if (playing) {
      a.pause()
    } else {
      a.play()
    }
    setPlaying(!playing)
  }

  const formatTime = (s: number) => {
    if (isNaN(s)) return '0:00'
    const minutes = Math.floor(s / 60)
    const seconds = Math.floor(s % 60)
    return `${minutes}:${seconds.toString().padStart(2, '0')}`
  }

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume
    }
  }, [volume])

  return (
    <div className="glass-card rounded-2xl p-6 slide-up">
      <audio
        ref={audioRef}
        src={url}
        onTimeUpdate={e => {
          const a = e.currentTarget
          setProgress(a.duration ? a.currentTime / a.duration : 0)
        }}
        onLoadedMetadata={e => setDuration(e.currentTarget.duration)}
        onEnded={() => setPlaying(false)}
      />

      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <VisualizerCircle active={playing} />
          <div>
            <h3 className="font-semibold text-white text-lg">{label}</h3>
            <p className="text-sm text-gray-400">Acoustic Guitar</p>
          </div>
        </div>
        <WaveBars active={playing} count={16} />
      </div>

      {/* Progress bar */}
      <div className="space-y-2">
        <div
          className="h-1 bg-gray-700 rounded-full overflow-hidden cursor-pointer group"
          onClick={e => {
            const rect = e.currentTarget.getBoundingClientRect()
            const pct = (e.clientX - rect.left) / rect.width
            if (audioRef.current) {
              audioRef.current.currentTime = pct * duration
              setProgress(pct)
            }
          }}
        >
          <div
            className="h-full bg-gradient-to-r from-orange-500 to-purple-600 rounded-full transition-all duration-300 group-hover:scale-y-150"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
        
        <div className="flex items-center justify-between text-xs text-gray-400">
          <span>{formatTime(audioRef.current?.currentTime ?? 0)}</span>
          <span>{formatTime(duration)}</span>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-between mt-4 gap-3">
        <button
          onClick={toggle}
          className="w-12 h-12 rounded-full bg-gradient-to-r from-orange-500 to-purple-600 flex items-center justify-center text-white hover:scale-110 transition-all duration-300 shadow-lg"
        >
          {playing ? (
            <svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24">
              <rect x="6" y="4" width="4" height="16" />
              <rect x="14" y="4" width="4" height="16" />
            </svg>
          ) : (
            <svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24">
              <polygon points="5,3 19,12 5,21" />
            </svg>
          )}
        </button>

        <div className="flex items-center gap-2 flex-1">
          <svg width="16" height="16" fill="currentColor" viewBox="0 0 24 24" className="text-gray-400">
            <path d="M3 9v6h4l5 5V4L7 9H3z"/>
          </svg>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={volume}
            onChange={e => setVolume(parseFloat(e.target.value))}
            className="flex-1 h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-orange-500"
          />
          <svg width="16" height="16" fill="currentColor" viewBox="0 0 24 24" className="text-gray-400">
            <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z"/>
          </svg>
        </div>

        <a
          href={url}
          download="guitar_output.wav"
          className="px-4 py-2 rounded-lg border border-gray-600 text-gray-300 hover:border-orange-500 hover:text-orange-500 transition-all duration-300 text-sm font-medium flex items-center gap-2"
        >
          <svg width="14" height="14" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 16l-6-6h4V4h4v6h4l-6 6zM4 20h16v-2H4v2z"/>
          </svg>
          Download
        </a>
      </div>
    </div>
  )
}

// Main page component
export default function Home() {
  const [stage, setStage] = useState<Stage>('idle')
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [outputUrl, setOutputUrl] = useState<string | null>(null)
  const [error, setError] = useState<string>('')
  const [dragOver, setDragOver] = useState(false)
  const [progress, setProgress] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
      if (outputUrl) URL.revokeObjectURL(outputUrl)
    }
  }, [previewUrl, outputUrl])

  const acceptFile = useCallback((f: File) => {
    const allowed = ['audio/wav', 'audio/mpeg', 'audio/mp3', 'audio/flac', 'audio/ogg', 'audio/mp4', 'audio/webm', 'audio/x-wav']
    if (!allowed.includes(f.type) && !f.name.match(/\.(wav|mp3|flac|ogg|m4a|webm)$/i)) {
      setError('Please upload an audio file (WAV, MP3, FLAC, OGG, M4A)')
      setStage('error')
      return
    }
    setFile(f)
    setPreviewUrl(URL.createObjectURL(f))
    setOutputUrl(null)
    setStage('selected')
    setError('')
    setProgress(0)
  }, [])

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const f = e.dataTransfer.files[0]
    if (f) acceptFile(f)
  }, [acceptFile])

  const generate = async () => {
    if (!file) return
    setStage('generating')
    setError('')
    setOutputUrl(null)

    const form = new FormData()
    form.append('file', file)

    try {
      const res = await fetch('/api/generate', { method: 'POST', body: form })
      
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.detail || `Server error ${res.status}`)
      }

      const blob = await res.blob()
      setOutputUrl(URL.createObjectURL(blob))
      setStage('done')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Generation failed')
      setStage('error')
    }
  }

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    if (outputUrl) URL.revokeObjectURL(outputUrl)
    setFile(null)
    setPreviewUrl(null)
    setOutputUrl(null)
    setStage('idle')
    setError('')
    setProgress(0)
  }

  return (
    <main className="relative min-h-screen flex flex-col items-center justify-center px-4 py-8 z-10">
      {/* Header */}
      <div className="text-center mb-12 slide-up">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-orange-500/10 to-purple-600/10 border border-orange-500/20 mb-6">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-500 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-orange-500"></span>
          </span>
          <span className="text-xs font-mono text-orange-400 tracking-wider">AI-POWERED TIMBRE TRANSFER</span>
        </div>
        
        <h1 className="text-6xl md:text-7xl font-bold mb-4 bg-gradient-to-r from-orange-500 via-purple-500 to-cyan-500 bg-clip-text text-transparent">
          DeepTimbre
        </h1>
        
        <p className="text-xl text-gray-300 max-w-2xl mx-auto mb-8">
          Transform your voice into acoustic guitar with 
          <span className="text-orange-400 font-semibold"> state-of-the-art AI</span>
        </p>
        
        <div className="flex gap-2 justify-center">
          {['Pix2PixHD', 'CNN+LSTM', 'Real-time'].map((badge, i) => (
            <span key={i} className="px-3 py-1 rounded-full bg-gray-800/50 text-xs text-gray-400 border border-gray-700">
              {badge}
            </span>
          ))}
        </div>
      </div>

      {/* Step indicators */}
      <div className="flex items-center gap-4 mb-12 slide-up">
        {[
          { name: 'Upload', icon: '🎵', stage: 'idle' },
          { name: 'Generate', icon: '⚡', stage: 'generating' },
          { name: 'Listen', icon: '🎸', stage: 'done' }
        ].map((step, i) => {
          const isActive = (i === 0 && ['idle', 'selected', 'error'].includes(stage)) ||
                          (i === 1 && stage === 'generating') ||
                          (i === 2 && stage === 'done')
          const isCompleted = (i === 0 && ['generating', 'done'].includes(stage)) ||
                             (i === 1 && stage === 'done')
          
          return (
            <div key={step.name} className="flex items-center gap-4">
              <div className="flex flex-col items-center">
                <div className={`w-12 h-12 rounded-full flex items-center justify-center text-xl transition-all duration-300 ${
                  isActive 
                    ? 'bg-gradient-to-r from-orange-500 to-purple-600 shadow-lg scale-110' 
                    : isCompleted
                      ? 'bg-green-500/20 border border-green-500'
                      : 'bg-gray-800 border border-gray-700'
                }`}>
                  {isCompleted ? '✓' : step.icon}
                </div>
                <span className={`text-xs mt-2 font-medium ${
                  isActive ? 'text-orange-400' : isCompleted ? 'text-green-400' : 'text-gray-500'
                }`}>
                  {step.name}
                </span>
              </div>
              {i < 2 && (
                <div className={`w-12 h-px transition-all duration-300 ${
                  isCompleted ? 'bg-gradient-to-r from-orange-500 to-purple-600' : 'bg-gray-700'
                }`} />
              )}
            </div>
          )
        })}
      </div>

      {/* Upload zone */}
      <div
        onDrop={onDrop}
        onDragOver={e => { e.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
        onClick={() => stage === 'idle' && inputRef.current?.click()}
        className={`relative w-full max-w-2xl rounded-2xl transition-all duration-300 cursor-pointer overflow-hidden ${
          dragOver
            ? 'border-2 border-orange-500 shadow-lg scale-[1.02]'
            : stage === 'selected' || stage === 'done'
              ? 'border border-green-500/30'
              : stage === 'error'
                ? 'border-2 border-red-500'
                : 'border-2 border-dashed border-gray-700 hover:border-orange-500 hover:scale-[1.01]'
        }`}
      >
        <div className="glass-card p-8">
          <input
            ref={inputRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={e => { const f = e.target.files?.[0]; if (f) acceptFile(f) }}
          />

          {stage === 'idle' && (
            <div className="flex flex-col items-center gap-4 py-8">
              <div className="w-24 h-24 rounded-full bg-gradient-to-r from-orange-500/20 to-purple-600/20 flex items-center justify-center text-4xl animate-pulse">
                🎤
              </div>
              <h3 className="text-2xl font-semibold text-white">Drop your humming here</h3>
              <p className="text-gray-400 text-center max-w-md">
                Upload any audio file and watch AI transform it into beautiful acoustic guitar
              </p>
              <div className="flex gap-2 text-xs text-gray-500">
                <span className="px-2 py-1 rounded bg-gray-800">WAV</span>
                <span className="px-2 py-1 rounded bg-gray-800">MP3</span>
                <span className="px-2 py-1 rounded bg-gray-800">FLAC</span>
                <span className="px-2 py-1 rounded bg-gray-800">OGG</span>
              </div>
            </div>
          )}

          {(stage === 'selected' || stage === 'generating' || stage === 'done') && file && (
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-4 flex-1">
                <div className="w-14 h-14 rounded-full bg-gradient-to-r from-orange-500 to-purple-600 flex items-center justify-center text-2xl">
                  🎵
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-white truncate">{file.name}</p>
                  <p className="text-sm text-gray-400">
                    {(file.size / 1024).toFixed(0)} KB · Ready to generate
                  </p>
                  {stage === 'generating' && (
                    <div className="mt-2">
                      <div className="h-1 bg-gray-700 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-gradient-to-r from-orange-500 to-purple-600 rounded-full transition-all duration-300"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <p className="text-xs text-orange-400 mt-1">Processing your audio...</p>
                    </div>
                  )}
                </div>
              </div>
              {stage === 'selected' && (
                <button
                  onClick={e => { e.stopPropagation(); reset() }}
                  className="w-8 h-8 rounded-full bg-gray-800 hover:bg-red-500/20 text-gray-400 hover:text-red-500 transition-all duration-300 flex items-center justify-center"
                >
                  ✕
                </button>
              )}
            </div>
          )}

          {stage === 'error' && (
            <div className="flex flex-col items-center gap-3 py-6">
              <div className="w-16 h-16 rounded-full bg-red-500/20 flex items-center justify-center text-3xl">
                ⚠️
              </div>
              <p className="text-red-400 text-center font-medium">{error}</p>
              <button
                onClick={e => { e.stopPropagation(); reset() }}
                className="px-4 py-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-white text-sm transition-all duration-300"
              >
                Try Again
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Input preview */}
      {previewUrl && stage !== 'idle' && (
        <div className="w-full max-w-2xl mt-6 slide-up">
          <div className="glass-card rounded-xl p-4">
            <p className="text-sm text-gray-400 mb-2 flex items-center gap-2">
              <span>🎤</span> Your Input
            </p>
            <audio controls src={previewUrl} className="w-full h-10 rounded-lg" />
          </div>
        </div>
      )}

      {/* Generate button */}
      {(stage === 'selected' || stage === 'generating') && (
        <button
          onClick={generate}
          disabled={stage === 'generating'}
          className={`btn-primary mt-8 min-w-[280px] relative overflow-hidden ${
            stage === 'generating' ? 'opacity-50 cursor-not-allowed' : 'pulse-ring'
          }`}
        >
          {stage === 'generating' ? (
            <span className="flex items-center justify-center gap-3">
              <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              Synthesizing Guitar...
            </span>
          ) : (
            <span className="flex items-center justify-center gap-2">
              ⚡ Generate Guitar Timbre
            </span>
          )}
        </button>
      )}

      {/* Output player */}
      {stage === 'done' && outputUrl && (
        <div className="w-full max-w-2xl mt-8">
          <AudioPlayer url={outputUrl} label="Synthesized Output" />
          <button
            onClick={reset}
            className="w-full mt-4 py-3 rounded-xl border border-gray-700 text-gray-400 hover:border-orange-500 hover:text-orange-500 transition-all duration-300 font-medium"
          >
            ↻ Try Another Song
          </button>
        </div>
      )}

      {/* Footer */}
      <footer className="mt-16 text-center">
        <p className="text-xs text-gray-600 font-mono">
          Powered by Pix2PixHD · Trained on GuitarSet · Real-time Mel Spectrogram Synthesis
        </p>
      </footer>
    </main>
  )
}