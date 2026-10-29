import React, { useState, useRef, useEffect } from 'react';
import { Mic, Square, Pause, Play, AlertCircle, Sparkles, Globe, ShieldCheck, RefreshCw } from 'lucide-react';
import { MeetingRecord } from '../types/meeting';
import { safeFetchJson } from '../utils/apiClient';

interface LiveMeetingRecorderProps {
  onMeetingCreated: (meeting: MeetingRecord) => void;
  onRequestConsent: (onConsentGranted: () => void) => void;
}

export const LiveMeetingRecorder: React.FC<LiveMeetingRecorderProps> = ({
  onMeetingCreated,
  onRequestConsent,
}) => {
  const [meetingTitle, setMeetingTitle] = useState('');
  const [targetLanguage, setTargetLanguage] = useState<'en' | 'hi' | 'mr' | 'auto'>('en');
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStep, setProcessingStep] = useState<string>('');
  const [recordedBlobInfo, setRecordedBlobInfo] = useState<{ size: number; mime: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hasConsent, setHasConsent] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const [audioLevel, setAudioLevel] = useState<number>(0);

  useEffect(() => {
    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close().catch(() => {});
      }
    };
  }, []);

  const formatTimer = (totalSecs: number) => {
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const startRecording = async () => {
    setError(null);

    if (!hasConsent) {
      onRequestConsent(() => {
        setHasConsent(true);
        executeStartRecording();
      });
      return;
    }

    executeStartRecording();
  };

  const executeStartRecording = async () => {
    setError(null);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('MediaDevices API is not supported in this browser environment.');
      }

      console.log('[INGRAIN MEET AI] Requesting microphone access...');
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      // Audio visualizer setup
      try {
        const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtxClass) {
          const audioCtx = new AudioCtxClass();
          const analyser = audioCtx.createAnalyser();
          const source = audioCtx.createMediaStreamSource(stream);
          source.connect(analyser);
          analyser.fftSize = 64;
          audioContextRef.current = audioCtx;
          analyserRef.current = analyser;

          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          const updateLevel = () => {
            if (analyserRef.current) {
              analyserRef.current.getByteFrequencyData(dataArray);
              let sum = 0;
              for (let i = 0; i < dataArray.length; i++) {
                sum += dataArray[i];
              }
              const avg = sum / dataArray.length;
              setAudioLevel(Math.min(100, Math.round((avg / 128) * 100)));
            }
            animationFrameRef.current = requestAnimationFrame(updateLevel);
          };
          updateLevel();
        }
      } catch (e) {
        console.warn('Audio visualization initialisation warning:', e);
      }

      // Determine supported MIME type for MediaRecorder
      let chosenMime = 'audio/webm';
      if (typeof MediaRecorder !== 'undefined') {
        if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
          chosenMime = 'audio/webm;codecs=opus';
        } else if (MediaRecorder.isTypeSupported('audio/webm')) {
          chosenMime = 'audio/webm';
        } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
          chosenMime = 'audio/mp4';
        } else if (MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')) {
          chosenMime = 'audio/ogg;codecs=opus';
        }
      }

      const mediaRecorder = new MediaRecorder(stream, { mimeType: chosenMime });
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
          console.log(`[INGRAIN MEET AI] Received audio chunk: ${event.data.size} bytes`);
        }
      };

      mediaRecorder.onerror = (e: any) => {
        console.error('MediaRecorder error:', e);
        setError(`Recording device error: ${e?.error?.message || 'Unknown recording error'}`);
      };

      mediaRecorder.start(1000); // 1-second chunks
      mediaRecorderRef.current = mediaRecorder;

      setIsRecording(true);
      setIsPaused(false);
      setSecondsElapsed(0);
      setRecordedBlobInfo(null);

      timerIntervalRef.current = setInterval(() => {
        setSecondsElapsed((prev) => prev + 1);
      }, 1000);
    } catch (err: any) {
      console.error('Microphone error:', err);
      let userMsg = err?.message || 'Could not access microphone.';
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        userMsg = 'Microphone permission was denied. Please allow microphone access in your browser address bar/settings, then try again.';
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        userMsg = 'No microphone device was detected. Please connect an audio input device or use the Upload Recording tab.';
      } else if (err.name === 'NotReadableError') {
        userMsg = 'Microphone is already in use by another application or conference call.';
      }
      setError(userMsg);
    }
  };

  const pauseRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.pause();
      setIsPaused(true);
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    }
  };

  const resumeRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'paused') {
      mediaRecorderRef.current.resume();
      setIsPaused(false);
      timerIntervalRef.current = setInterval(() => {
        setSecondsElapsed((prev) => prev + 1);
      }, 1000);
    }
  };

  const stopAndProcessRecording = () => {
    if (!mediaRecorderRef.current) return;

    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);

    // Request final audio slice before stopping
    try {
      if (mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.requestData();
      }
    } catch (e) {
      console.warn('requestData error:', e);
    }

    mediaRecorderRef.current.onstop = async () => {
      setIsRecording(false);
      setIsPaused(false);

      const mimeType = mediaRecorderRef.current?.mimeType || 'audio/webm';
      const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });

      // Stop mic hardware tracks immediately
      mediaRecorderRef.current?.stream.getTracks().forEach((track) => track.stop());

      console.log(`[INGRAIN MEET AI] Final Audio Blob: ${audioBlob.size} bytes, MIME: ${mimeType}`);

      if (audioBlob.size === 0) {
        setError('Recorded audio file is empty (0 bytes). Please ensure microphone audio is capturing sound and try again.');
        return;
      }

      setRecordedBlobInfo({ size: audioBlob.size, mime: mimeType });
      setIsProcessing(true);
      const sizeKb = (audioBlob.size / 1024).toFixed(1);
      setProcessingStep(`Uploading audio recording (${sizeKb} KB, ${mimeType.split(';')[0]})...`);

      try {
        const formData = new FormData();
        const ext = mimeType.includes('mp4') ? 'mp4' : mimeType.includes('wav') ? 'wav' : 'webm';
        formData.append('recording', audioBlob, `live_meeting_${Date.now()}.${ext}`);
        formData.append('title', meetingTitle.trim() || 'Ingrain Live Architectural Session');
        formData.append('duration', `${Math.max(1, Math.round(secondsElapsed / 60))} mins`);
        formData.append('targetLanguage', targetLanguage);
        formData.append('participantConsent', 'true');

        setProcessingStep('Transcribing multilingual speech with Whisper STT...');

        const data = await safeFetchJson<{ success: boolean; meeting: MeetingRecord }>('/api/meetings/live', {
          method: 'POST',
          body: formData,
        });

        if (data.success && data.meeting) {
          onMeetingCreated(data.meeting);
        } else {
          throw new Error('Invalid meeting response format from server');
        }
      } catch (err: any) {
        console.error('Processing error:', err);
        setError(err.message || 'Error processing live audio with Whisper and Ollama');
      } finally {
        setIsProcessing(false);
        setProcessingStep('');
      }
    };

    mediaRecorderRef.current.stop();
  };

  return (
    <div className="bg-white rounded-xl border border-zinc-200 p-6 shadow-xs">
      <div className="flex items-center justify-between pb-4 border-b border-zinc-100 mb-6">
        <div>
          <h2 className="text-base font-bold text-zinc-900 tracking-tight">Live Meeting Audio Note-Taking</h2>
          <p className="text-xs text-zinc-500">Record in-person discussions or speaker audio during Google Meet, Zoom, or Teams calls</p>
        </div>
        <div className="flex items-center space-x-1.5 text-xs text-zinc-500 bg-zinc-50 px-2.5 py-1 rounded-md border border-zinc-200">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span>Consent Required</span>
        </div>
      </div>

      {error && (
        <div className="mb-5 p-3.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 flex items-start space-x-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="flex-1">
            <span className="font-semibold">Recording Error:</span> {error}
          </div>
          <button
            onClick={() => setError(null)}
            className="text-xs text-rose-500 hover:text-rose-800 font-bold"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Configuration Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <div>
          <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
            Meeting Title / Project Code
          </label>
          <input
            type="text"
            disabled={isRecording || isProcessing}
            value={meetingTitle}
            onChange={(e) => setMeetingTitle(e.target.value)}
            placeholder="e.g. Bandra Villa - Plumbing & MEP Coordination"
            className="w-full text-sm px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-zinc-900 focus:bg-white transition-all disabled:opacity-60"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-zinc-700 mb-1.5 flex items-center justify-between">
            <span>MOM Output Language</span>
            <span className="text-[10px] text-zinc-400 font-normal">Auto-detects spoken dialect</span>
          </label>
          <div className="relative">
            <select
              disabled={isRecording || isProcessing}
              value={targetLanguage}
              onChange={(e) => setTargetLanguage(e.target.value as any)}
              className="w-full text-sm px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-zinc-900 focus:bg-white transition-all appearance-none cursor-pointer disabled:opacity-60"
            >
              <option value="en">English (Official Client MOM)</option>
              <option value="hi">Hindi (हिंदी - Devanagari)</option>
              <option value="mr">Marathi (मराठी - Devanagari)</option>
              <option value="auto">Same as Spoken Language (Original)</option>
            </select>
            <Globe className="w-4 h-4 text-zinc-400 absolute right-3 top-2.5 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Recording Visualizer & Status */}
      {isRecording ? (
        <div className="bg-zinc-900 rounded-xl p-6 text-white text-center mb-6 shadow-sm">
          <div className="flex items-center justify-center space-x-2 text-rose-400 text-xs font-semibold tracking-wide uppercase mb-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500"></span>
            </span>
            <span>{isPaused ? 'Recording Paused' : 'Listening & Capturing Discussion...'}</span>
          </div>

          <div className="text-4xl font-mono font-bold tracking-tight mb-4">
            {formatTimer(secondsElapsed)}
          </div>

          {/* Audio Waveform Meter */}
          <div className="flex items-center justify-center space-x-1.5 h-10 mb-5">
            {[...Array(16)].map((_, i) => {
              const height = isPaused ? 4 : Math.max(6, Math.min(36, Math.round((audioLevel * ((i % 4) + 1)) / 4)));
              return (
                <div
                  key={i}
                  style={{ height: `${height}px` }}
                  className={`w-1.5 rounded-full transition-all duration-75 ${
                    isPaused ? 'bg-zinc-700' : 'bg-emerald-400'
                  }`}
                />
              );
            })}
          </div>

          {/* Live Action Buttons */}
          <div className="flex items-center justify-center space-x-3">
            {isPaused ? (
              <button
                type="button"
                onClick={resumeRecording}
                className="flex items-center space-x-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg text-xs font-semibold transition-colors"
              >
                <Play className="w-4 h-4 text-emerald-400" />
                <span>Resume</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={pauseRecording}
                className="flex items-center space-x-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg text-xs font-semibold transition-colors"
              >
                <Pause className="w-4 h-4 text-amber-400" />
                <span>Pause</span>
              </button>
            )}

            <button
              type="button"
              onClick={stopAndProcessRecording}
              className="flex items-center space-x-2 px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-bold transition-colors shadow-xs"
            >
              <Square className="w-4 h-4 fill-white" />
              <span>Finish & Generate MOM</span>
            </button>
          </div>
        </div>
      ) : isProcessing ? (
        <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-8 text-center mb-6">
          <div className="w-12 h-12 border-3 border-zinc-900 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <h3 className="text-sm font-bold text-zinc-900 mb-1">Processing Architectural Discussion</h3>
          <p className="text-xs text-zinc-600 font-medium">{processingStep || 'Transcribing with Whisper & Ollama...'}</p>
          {recordedBlobInfo && (
            <p className="text-[11px] text-zinc-400 mt-1">
              Audio data: {(recordedBlobInfo.size / 1024).toFixed(1)} KB ({recordedBlobInfo.mime.split(';')[0]})
            </p>
          )}
          <div className="mt-4 max-w-xs mx-auto bg-zinc-200 rounded-full h-1.5 overflow-hidden">
            <div className="bg-zinc-900 h-full w-2/3 animate-pulse" />
          </div>
        </div>
      ) : (
        <div className="bg-zinc-50 border border-dashed border-zinc-300 rounded-xl p-8 text-center mb-6">
          <div className="w-12 h-12 rounded-full bg-white border border-zinc-200 flex items-center justify-center text-zinc-800 mx-auto mb-3 shadow-2xs">
            <Mic className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-semibold text-zinc-900 mb-1">Ready to Record Meeting</h3>
          <p className="text-xs text-zinc-500 max-w-md mx-auto mb-5">
            Click Start Recording to capture discussion audio. Real microphone audio is transcribed locally via Whisper with automatic language detection (English, Hindi, Marathi, and mixed dialects) and structured into Minutes of Meeting via Ollama.
          </p>

          <button
            type="button"
            onClick={startRecording}
            className="inline-flex items-center space-x-2 px-5 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg text-xs font-semibold transition-colors shadow-xs"
          >
            <Mic className="w-4 h-4 text-rose-400" />
            <span>Start Live Recording</span>
          </button>
        </div>
      )}
    </div>
  );
};
