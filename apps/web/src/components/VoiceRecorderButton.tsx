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
 * 1-Button Push-to-Talk Voice Recorder with Client-side VAD (Web Audio API RMS)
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

      // Client-side Voice Activity Detection (Web Audio API RMS meter)
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
        audioBitsPerSecond: 24_000, // Ultra-light Opus: ~25-45KB for 6-8s!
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

        // VAD Anti-Bot & Empty Audio Filter
        if (
          durationMs < VOICE_AUDIO_LIMITS.MIN_SPEECH_DURATION_MS ||
          peakRms < VOICE_AUDIO_LIMITS.VAD_RMS_THRESHOLD ||
          speechMs < 200
        ) {
          onError(
            'Chưa nghe thấy giọng nói rõ ràng (VAD lọc tạp âm/im lặng). Hãy bấm giữ và nói to hơn hoặc nhập chữ bên cạnh.',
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
      onError('Không có quyền truy cập Micro. Hãy cấp quyền Micro hoặc gõ nhu cầu vào ô chữ bên dưới.');
    }
  };

  return (
    <div className="flex flex-col items-center">
      <button
        type="button"
        data-testid="voice-ptt-button"
        disabled={disabled || processing}
        onClick={() => (recording ? stopRecording() : void startRecording())}
        aria-label={recording ? 'Dừng ghi âm và tìm Trạm' : 'Bấm để nói nhu cầu dân sinh'}
        className={`relative flex h-20 w-20 items-center justify-center rounded-full text-white shadow-2xl transition active:scale-95 disabled:opacity-60 ${
          recording
            ? 'bg-voice-pulse ring-8 ring-red-500/30'
            : 'bg-station-verified hover:bg-teal-800 ring-4 ring-teal-500/25'
        }`}
      >
        {processing ? (
          <Loader2 className="h-8 w-8 animate-spin" />
        ) : recording ? (
          <Square className="h-7 w-7 fill-white" />
        ) : (
          <Mic className="h-9 w-9" />
        )}
      </button>

      {/* Live Web Audio VAD Waveform & Status */}
      <div className="mt-2 flex h-5 items-center gap-1">
        {recording ? (
          <>
            {[0.4, 0.7, 1, 0.75, 0.45].map((mult, idx) => (
              <span
                key={idx}
                className="w-1.5 rounded-full bg-voice-pulse transition-all duration-75"
                style={{ height: `${Math.max(5, Math.min(20, Math.round(rmsLevel * 20 * mult + 4)))}px` }}
              />
            ))}
            <span className="ml-1.5 text-xs font-extrabold tabular-nums text-voice-pulse">
              Đang nghe {(elapsedMs / 1000).toFixed(1)}s — Bấm để gửi
            </span>
          </>
        ) : (
          <span className="text-xs font-bold text-slate-700">
            {processing ? 'Đang gửi Gemini Flash phân tích...' : 'Chạm Micro để nói (VAD 25–45KB)'}
          </span>
        )}
      </div>
    </div>
  );
}
