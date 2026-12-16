'use client';

import { useEffect, useRef, useState } from 'react';
import { VOICE_AUDIO_LIMITS } from '@tram-dan-sinh/shared';
import { Loader2, Mic, Square } from 'lucide-react';
import { blobToBase64 } from '@/lib/device';

interface VoiceRecorderButtonProps {
  disabled?: boolean;
  onRecorded: (payload: {
    audioBase64: string;
    mimeType: string;
    bytes: number;
    durationMs: number;
  }) => void;
  onError: (message: string) => void;
}

/**
 * 1-Button Push-to-Talk Luminous Voice Orb with Client-side VAD (Web Audio API RMS)
 * - Captures low-bitrate audio/webm;codecs=opus (5-8s ~ 25-45KB)
 * - Blocks empty/silent recordings & auto-bot triggers BEFORE calling Render/Gemini Flash
 */
export function VoiceRecorderButton({
  disabled = false,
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
      onError('Trình duyệt không hỗ trợ ghi âm Micro — hãy gõ nhanh vào ô văn bản bên cạnh.');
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
        if (rms >= VOICE_AUDIO_LIMITS.VAD_RMS_THRESHOLD) {
          speechMsRef.current += dt;
        }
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
            'Chưa nghe thấy giọng nói rõ ràng (VAD lọc tạp âm/im lặng). Hãy chạm Micro và nói rõ hơn hoặc gõ vào ô chữ bên dưới.',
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
          onError(err instanceof Error ? err.message : 'Lỗi đóng gói đoạn ghi âm.');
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
        if (elapsed >= VOICE_AUDIO_LIMITS.MAX_DURATION_MS) {
          stopRecording();
        }
      }, 150);
    } catch {
      cleanupMedia();
      onError(
        'Chưa được cấp quyền Micro. Hãy cho phép Micro hoặc gõ nhu cầu trực tiếp vào ô chữ bên dưới.',
      );
    }
  };

  return (
    <div className="flex items-center gap-3">
      <div className="relative flex items-center justify-center">
        {recording && (
          <span className="animate-pulse-ring pointer-events-none absolute inset-[-8px] rounded-full bg-pink-400/35" />
        )}
        <button
          type="button"
          data-testid="voice-ptt-button"
          disabled={disabled || processing}
          onClick={() => (recording ? stopRecording() : void startRecording())}
          aria-label={recording ? 'Dừng ghi âm và tìm Trạm' : 'Bấm để nói nhu cầu dân sinh'}
          className={`relative flex h-16 w-16 items-center justify-center rounded-full transition active:scale-95 disabled:opacity-60 sm:h-[68px] sm:w-[68px] ${
            recording ? 'btn-luminous-rose' : 'btn-luminous-violet'
          }`}
        >
          {processing ? (
            <Loader2 className="h-7 w-7 animate-spin" />
          ) : recording ? (
            <Square className="h-6 w-6 fill-white" />
          ) : (
            <Mic className="h-7 w-7" />
          )}
        </button>
      </div>

      {/* Live Web Audio VAD Spectrum & Status */}
      <div className="min-w-0">
        {recording ? (
          <div className="flex items-center gap-1.5">
            <div className="flex h-5 items-center gap-1">
              {[0.45, 0.75, 1, 0.8, 0.5].map((mult, idx) => (
                <span
                  key={idx}
                  className="w-1.5 rounded-full bg-gradient-to-t from-luminous-violet to-luminous-rose transition-all duration-75"
                  style={{
                    height: `${Math.max(5, Math.min(20, Math.round(rmsLevel * 20 * mult + 4)))}px`,
                  }}
                />
              ))}
            </div>
            <span className="text-xs font-extrabold tabular-nums text-pink-600">
              Đang nghe {(elapsedMs / 1000).toFixed(1)}s — Chạm để gửi
            </span>
          </div>
        ) : (
          <div>
            <div className="text-xs font-extrabold text-slate-900">
              {processing ? 'Đang gửi Gemini Flash...' : 'Chạm Micro để nói nhu cầu'}
            </div>
            <div className="text-[11px] font-medium text-slate-500">
              Hiểu giọng Bắc – Trung – Nam • Lọc tạp âm VAD
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
