'use client';

import { useEffect, useRef, useState } from 'react';
import { VOICE_AUDIO_LIMITS } from '@tram-dan-sinh/shared';
import { Loader2, Mic, Square } from 'lucide-react';
import { blobToBase64 } from '@/lib/device';

interface VoiceRecorderButtonProps {
  disabled?: boolean;
  size?: 'hero' | 'compact';
  onRecorded: (payload: {
    audioBase64: string;
    mimeType: string;
    bytes: number;
    durationMs: number;
  }) => void;
  onError: (message: string) => void;
}

export function VoiceRecorderButton({
  disabled = false,
  size = 'hero',
  onRecorded,
  onError,
}: VoiceRecorderButtonProps) {
  const [recording, setRecording] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [rmsLevel, setRmsLevel] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startTimeRef = useRef(0);
  const peakRmsRef = useRef(0);
  const speechMsRef = useRef(0);
  const lastSampleTsRef = useRef(0);

  const cleanupMedia = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (timerRef.current) window.clearInterval(timerRef.current);
    rafRef.current = null;
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      void audioCtxRef.current.close();
    }
    audioCtxRef.current = null;
    setRmsLevel(0);
    setElapsedMs(0);
  };

  useEffect(() => () => cleanupMedia(), []);

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setRecording(false);
  };

  const startRecording = async () => {
    if (disabled || processing || recording) return;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      onError('Trình duyệt không hỗ trợ Micro — hãy bấm chọn 1 trong 4 nhu cầu hoặc gõ bên dưới.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
      streamRef.current = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      const buffer = new Float32Array(analyser.fftSize);

      peakRmsRef.current = 0;
      speechMsRef.current = 0;
      startTimeRef.current = Date.now();
      lastSampleTsRef.current = Date.now();

      const sampleVad = () => {
        analyser.getFloatTimeDomainData(buffer);
        let sumSq = 0;
        for (let i = 0; i < buffer.length; i += 1) {
          const v = buffer[i] ?? 0;
          sumSq += v * v;
        }
        const rms = Math.sqrt(sumSq / buffer.length);
        const now = Date.now();
        const dt = now - lastSampleTsRef.current;
        lastSampleTsRef.current = now;

        if (rms > peakRmsRef.current) peakRmsRef.current = rms;
        if (rms >= VOICE_AUDIO_LIMITS.VAD_RMS_THRESHOLD) speechMsRef.current += dt;
        setRmsLevel(Math.min(1, rms * 10));
        rafRef.current = requestAnimationFrame(sampleVad);
      };
      rafRef.current = requestAnimationFrame(sampleVad);

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';

      const recorder = new MediaRecorder(stream, {
        ...(mimeType ? { mimeType } : {}),
        audioBitsPerSecond: 24_000,
      });

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        const durationMs = Date.now() - startTimeRef.current;
        const peakRms = peakRmsRef.current;
        const speechMs = speechMsRef.current;
        cleanupMedia();

        if (
          durationMs < VOICE_AUDIO_LIMITS.MIN_SPEECH_DURATION_MS ||
          peakRms < VOICE_AUDIO_LIMITS.VAD_RMS_THRESHOLD ||
          speechMs < 200
        ) {
          onError(
            'Chưa nghe thấy giọng nói rõ (VAD lọc khoảng lặng). Hãy chạm Micro nói to hơn hoặc bấm nút nhanh.',
          );
          return;
        }

        const blob = new Blob(chunksRef.current, { type: mimeType || 'audio/webm' });
        if (blob.size > VOICE_AUDIO_LIMITS.MAX_AUDIO_BYTES) {
          onError('Đoạn ghi âm quá dài (>500KB). Vui lòng nói ngắn gọn trong 5–8 giây.');
          return;
        }

        setProcessing(true);
        try {
          const audioBase64 = await blobToBase64(blob);
          onRecorded({
            audioBase64,
            mimeType: mimeType || 'audio/webm',
            bytes: blob.size,
            durationMs,
          });
        } catch (err) {
          onError(err instanceof Error ? err.message : 'Lỗi nén âm thanh Opus.');
        } finally {
          setProcessing(false);
        }
      };

      recorderRef.current = recorder;
      recorder.start(200);
      setRecording(true);

      timerRef.current = window.setInterval(() => {
        const elapsed = Date.now() - startTimeRef.current;
        setElapsedMs(elapsed);
        if (elapsed >= VOICE_AUDIO_LIMITS.MAX_DURATION_MS) stopRecording();
      }, 150);
    } catch {
      cleanupMedia();
      onError('Chưa cấp quyền Micro. Vui lòng cho phép Micro hoặc gõ nhanh nhu cầu bên dưới.');
    }
  };

  const isHero = size === 'hero';

  return (
    <div className={`flex flex-col items-center ${isHero ? 'gap-3' : 'gap-2'}`}>
      <div className="relative flex items-center justify-center">
        {(recording || isHero) && (
          <span
            className={`pointer-events-none absolute rounded-full ${
              recording
                ? 'animate-radar-pulse inset-[-14px] bg-rose-500/25'
                : 'inset-[-10px] border border-blue-200/80 bg-blue-50/40'
            }`}
          />
        )}
        <button
          type="button"
          data-testid="voice-ptt-button"
          disabled={disabled || processing}
          onClick={() => (recording ? stopRecording() : void startRecording())}
          aria-label={recording ? 'Dừng nói và phát sóng tới thợ gần nhất' : 'Chạm để nói nhu cầu'}
          className={`relative flex items-center justify-center rounded-full transition active:scale-95 disabled:opacity-55 ${
            isHero ? 'h-24 w-24 sm:h-28 sm:w-28' : 'h-16 w-16'
          } ${recording ? 'btn-coral' : 'btn-cobalt'}`}
        >
          {processing ? (
            <Loader2 className={isHero ? 'h-10 w-10 animate-spin' : 'h-7 w-7 animate-spin'} />
          ) : recording ? (
            <Square className={isHero ? 'h-9 w-9 fill-white' : 'h-6 w-6 fill-white'} />
          ) : (
            <Mic className={isHero ? 'h-11 w-11' : 'h-7 w-7'} />
          )}
        </button>
      </div>

      <div className="flex min-h-[24px] flex-col items-center text-center">
        {recording ? (
          <div className="flex items-center gap-1.5">
            <div className="flex h-5 items-center gap-1">
              {[0.4, 0.75, 1, 0.8, 0.45].map((mult, idx) => (
                <span
                  key={idx}
                  className="w-1.5 rounded-full bg-rose-500 transition-all duration-75"
                  style={{
                    height: `${Math.max(5, Math.min(22, Math.round(rmsLevel * 22 * mult + 4)))}px`,
                  }}
                />
              ))}
            </div>
            <span className="text-sm font-extrabold tabular-nums text-rose-600">
              Đang nghe {(elapsedMs / 1000).toFixed(1)}s — Chạm để phát sóng
            </span>
          </div>
        ) : (
          <>
            <span className="text-sm font-extrabold text-slate-950">
              {processing ? 'Đang gửi Gemini Flash phân tích...' : 'Chạm Micro và nói tự nhiên'}
            </span>
            <span className="text-xs font-medium text-slate-500">
              VD: &ldquo;Xe bể bánh đường 3/2&rdquo; hoặc &ldquo;Gọi lại anh thợ hôm trước&rdquo;
            </span>
          </>
        )}
      </div>
    </div>
  );
}
