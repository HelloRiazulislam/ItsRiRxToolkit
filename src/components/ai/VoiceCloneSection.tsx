import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Info,
  Loader2,
  Mic,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Waves,
  X,
} from 'lucide-react';

export type CloneMethod = 'designed' | 'replicated' | 'style-fallback';

export interface ClonedVoiceProfile {
  gender: 'Male' | 'Female';
  recommendedVoice: string;
  customVoiceId?: string | null;
  cloneType?: CloneMethod;
  speed: number;
  pitch: number;
  energy: number;
  expressiveness: number;
  voiceDesignPrompt?: string;
  styleDirective: string;
  sourceLabel: string;
  notice?: string;
}

interface VoiceCloneSectionProps {
  isDark: boolean;
  isAnalyzing: boolean;
  activeProfile: ClonedVoiceProfile | null;
  voiceLabelForId: (voiceId: string) => string;
  onAnalyzeAudio: (blob: Blob, mimeType: string, sourceLabel: string) => Promise<void>;
  onReplicateAudio: (
    sourceBlob: Blob,
    sourceMime: string,
    consentBlob: Blob,
    consentMime: string,
    sourceLabel: string
  ) => Promise<void>;
  onCancelAnalyze?: () => void;
  onClearProfile: () => void;
  onError: (msg: string) => void;
  embedded?: boolean;
}

const MAX_SOURCE_AUDIO_BYTES = 10 * 1024 * 1024;
const MAX_UPLOAD_FALLBACK_BYTES = 5 * 1024 * 1024;
const MAX_ANALYSIS_SECONDS = 20;
const TARGET_SAMPLE_RATE = 16000;
const REPLICATE_SAMPLE_RATE = 24000;
const MAX_RECORD_SECONDS = 25;

const CONSENT_SCRIPT =
  'I am the owner of this voice and I consent to Google using this voice to create a synthetic voice model.';

function writeAscii(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

function encodeMonoWav16(samples: Float32Array, sampleRate: number): Blob {
  const dataSize = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

function findBestSpeechWindowStart(mono: Float32Array, sampleRate: number, clipSamples: number): number {
  if (mono.length <= clipSamples) return 0;
  const step = Math.max(1, Math.floor(sampleRate * 0.5));
  let bestStart = 0;
  let bestEnergy = -1;

  for (let start = 0; start + clipSamples <= mono.length; start += step) {
    let sumSq = 0;
    for (let i = start; i < start + clipSamples; i += 16) {
      sumSq += mono[i] * mono[i];
    }
    if (sumSq > bestEnergy) {
      bestEnergy = sumSq;
      bestStart = start;
    }
  }
  return bestStart;
}

async function prepareAudioForUpload(
  sourceBlob: Blob,
  fallbackMime: string,
  targetRate = TARGET_SAMPLE_RATE,
  maxSeconds = 15
): Promise<{ blob: Blob; mimeType: string; trimmedNote: string }> {
  try {
    const AudioCtxCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtxCtor) {
      return { blob: sourceBlob, mimeType: fallbackMime, trimmedNote: '' };
    }

    const tempCtx = new AudioCtxCtor();
    let decoded: AudioBuffer;
    try {
      const arrayBuf = await sourceBlob.arrayBuffer();
      decoded = await tempCtx.decodeAudioData(arrayBuf.slice(0));
    } finally {
      await tempCtx.close().catch(() => {});
    }

    const originalDuration = decoded.duration;
    if (!Number.isFinite(originalDuration) || originalDuration <= 0.2) {
      return { blob: sourceBlob, mimeType: fallbackMime, trimmedNote: '' };
    }

    const clipDuration = Math.min(originalDuration, maxSeconds);
    const clipSrcSamples = Math.min(decoded.length, Math.floor(clipDuration * decoded.sampleRate));

    const monoFull = new Float32Array(decoded.length);
    const channels = decoded.numberOfChannels;
    for (let ch = 0; ch < channels; ch++) {
      const chData = decoded.getChannelData(ch);
      for (let i = 0; i < decoded.length; i++) {
        monoFull[i] += chData[i] / channels;
      }
    }

    const startOffset = findBestSpeechWindowStart(monoFull, decoded.sampleRate, clipSrcSamples);
    const targetLength = Math.max(1, Math.floor(clipDuration * targetRate));

    const offlineCtx = new OfflineAudioContext(1, targetLength, targetRate);
    const sliceBuf = offlineCtx.createBuffer(1, clipSrcSamples, decoded.sampleRate);
    sliceBuf.getChannelData(0).set(monoFull.subarray(startOffset, startOffset + clipSrcSamples));

    const source = offlineCtx.createBufferSource();
    source.buffer = sliceBuf;
    source.connect(offlineCtx.destination);
    source.start(0);

    const rendered = await offlineCtx.startRendering();
    const wavBlob = encodeMonoWav16(rendered.getChannelData(0), targetRate);
    const trimmedNote =
      originalDuration > maxSeconds + 1
        ? `অডিওটি ${Math.round(originalDuration)} সেকেন্ডের — সবচেয়ে স্পষ্ট ${maxSeconds} সেকেন্ড ব্যবহার করা হচ্ছে।`
        : '';

    return { blob: wavBlob, mimeType: 'audio/wav', trimmedNote };
  } catch {
    return { blob: sourceBlob, mimeType: fallbackMime, trimmedNote: '' };
  }
}

function inferAudioMimeType(file: File): string {
  const direct = (file.type || '').split(';')[0].trim().toLowerCase();
  if (direct.startsWith('audio/')) {
    if (direct === 'audio/x-m4a' || direct === 'audio/m4a') return 'audio/mp4';
    if (direct === 'audio/x-wav' || direct === 'audio/wave') return 'audio/wav';
    if (direct === 'audio/mp3') return 'audio/mpeg';
    return direct;
  }

  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  switch (ext) {
    case 'mp3':
      return 'audio/mpeg';
    case 'wav':
      return 'audio/wav';
    case 'm4a':
    case 'mp4':
      return 'audio/mp4';
    case 'ogg':
    case 'opus':
      return 'audio/ogg';
    case 'webm':
      return 'audio/webm';
    case 'aac':
      return 'audio/aac';
    case 'flac':
      return 'audio/flac';
    default:
      return '';
  }
}

function pickSupportedRecorderMime(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return '';
}

function formatTimer(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = String(Math.floor(s / 60)).padStart(2, '0');
  const rem = String(s % 60).padStart(2, '0');
  return `${m}:${rem}`;
}

type CloneTab = 'design' | 'replicate';
type RecordTarget = 'source' | 'consent' | null;

export const VoiceCloneSection: React.FC<VoiceCloneSectionProps> = ({
  isDark,
  isAnalyzing,
  activeProfile,
  voiceLabelForId,
  onAnalyzeAudio,
  onReplicateAudio,
  onCancelAnalyze,
  onClearProfile,
  onError,
  embedded = false,
}) => {
  const [cloneTab, setCloneTab] = useState<CloneTab>('design');
  const [recordingTarget, setRecordingTarget] = useState<RecordTarget>(null);
  const [isPreparingAudio, setIsPreparingAudio] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);

  // Reference source sample
  const [sampleBlob, setSampleBlob] = useState<Blob | null>(null);
  const [sampleMime, setSampleMime] = useState<string>('audio/webm');
  const [sampleLabel, setSampleLabel] = useState<string>('');
  const [sampleUrl, setSampleUrl] = useState<string>('');
  const [sampleNote, setSampleNote] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);

  // Consent sample (required for true 1:1 Voice Replication)
  const [consentBlob, setConsentBlob] = useState<Blob | null>(null);
  const [consentMime, setConsentMime] = useState<string>('audio/webm');
  const [consentLabel, setConsentLabel] = useState<string>('');
  const [consentUrl, setConsentUrl] = useState<string>('');
  const [copiedConsent, setCopiedConsent] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const sampleUrlRef = useRef<string>('');
  const consentUrlRef = useRef<string>('');
  const activeTargetRef = useRef<RecordTarget>(null);

  const replaceSampleUrl = (nextUrl: string) => {
    const prev = sampleUrlRef.current;
    if (prev) setTimeout(() => URL.revokeObjectURL(prev), 1000);
    sampleUrlRef.current = nextUrl;
    setSampleUrl(nextUrl);
  };

  const replaceConsentUrl = (nextUrl: string) => {
    const prev = consentUrlRef.current;
    if (prev) setTimeout(() => URL.revokeObjectURL(prev), 1000);
    consentUrlRef.current = nextUrl;
    setConsentUrl(nextUrl);
  };

  const stopTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const stopRecordingTracks = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopTimer();
      stopRecordingTracks();
      if (sampleUrlRef.current) URL.revokeObjectURL(sampleUrlRef.current);
      if (consentUrlRef.current) URL.revokeObjectURL(consentUrlRef.current);
    };
  }, []);

  const runDesignAnalysis = async (sourceBlob: Blob, rawMime: string, label: string) => {
    setIsPreparingAudio(true);
    try {
      const prepared = await prepareAudioForUpload(sourceBlob, rawMime, TARGET_SAMPLE_RATE, 15);
      if (prepared.blob.size > MAX_UPLOAD_FALLBACK_BYTES) {
        onError('অডিও ফাইলটি কম্প্রেস করার পরও অনেক বড়। অনুগ্রহ করে ৫-২০ সেকেন্ডের ছোট অডিও দিন।');
        return;
      }
      setSampleNote(prepared.trimmedNote);
      setSampleBlob(prepared.blob);
      setSampleMime(prepared.mimeType);
      await onAnalyzeAudio(prepared.blob, prepared.mimeType, label);
    } finally {
      setIsPreparingAudio(false);
    }
  };

  const runReplication = async () => {
    if (!sampleBlob) {
      onError('প্রথমে রেফারেন্স অডিও রেকর্ড বা আপলোড করুন।');
      return;
    }
    if (!consentBlob) {
      onError('আসল ভয়েস ক্লোন করতে একই ব্যক্তির কণ্ঠে সম্মতি (Consent) অডিও দিন।');
      return;
    }
    setIsPreparingAudio(true);
    try {
      const prepSource = await prepareAudioForUpload(
        sampleBlob,
        sampleMime,
        REPLICATE_SAMPLE_RATE,
        MAX_ANALYSIS_SECONDS
      );
      const prepConsent = await prepareAudioForUpload(
        consentBlob,
        consentMime,
        REPLICATE_SAMPLE_RATE,
        15
      );
      if (
        prepSource.blob.size > MAX_UPLOAD_FALLBACK_BYTES ||
        prepConsent.blob.size > MAX_UPLOAD_FALLBACK_BYTES
      ) {
        onError('অডিও ফাইলটি অনেক বড়। ১০–২০ সেকেন্ডের পরিষ্কার অডিও দিন।');
        return;
      }
      setSampleNote(prepSource.trimmedNote);
      await onReplicateAudio(
        prepSource.blob,
        prepSource.mimeType,
        prepConsent.blob,
        prepConsent.mimeType,
        sampleLabel || 'নিজস্ব কণ্ঠ'
      );
    } finally {
      setIsPreparingAudio(false);
    }
  };

  const stopRecording = () => {
    stopTimer();
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    }
    setRecordingTarget(null);
  };

  const startRecording = async (target: 'source' | 'consent') => {
    if (isAnalyzing || isPreparingAudio) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      onError('আপনার ব্রাউজারে মাইক্রোফোন রেকর্ডিং সাপোর্টেড নয়। অডিও ফাইল আপলোড করে চেষ্টা করুন।');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;
      chunksRef.current = [];
      activeTargetRef.current = target;

      const chosenMime = pickSupportedRecorderMime();
      const recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        stopTimer();
        stopRecordingTracks();
        const completedTarget = activeTargetRef.current;
        activeTargetRef.current = null;
        const rawMime = (recorder.mimeType || chosenMime || 'audio/webm').split(';')[0].trim();
        const blob = new Blob(chunksRef.current, { type: rawMime || 'audio/webm' });

        if (blob.size < 1024) {
          onError('রেকর্ডিংটি খুব ছোট হয়েছে। অনুগ্রহ করে অন্তত ৩-১০ সেকেন্ড স্পষ্টভাবে কথা বলুন।');
          return;
        }
        if (blob.size > MAX_SOURCE_AUDIO_BYTES) {
          onError('রেকর্ডিং ফাইলটি অনেক বড় হয়ে গেছে। অনুগ্রহ করে ছোট ক্লিপ রেকর্ড করুন।');
          return;
        }

        if (completedTarget === 'consent') {
          setConsentBlob(blob);
          setConsentMime(rawMime || 'audio/webm');
          setConsentLabel('মাইক্রোফোন সম্মতি রেকর্ডিং');
          replaceConsentUrl(URL.createObjectURL(blob));
          return;
        }

        const label = 'মাইক্রোফোন রেকর্ডিং';
        setSampleBlob(blob);
        setSampleMime(rawMime || 'audio/webm');
        setSampleLabel(label);
        setSampleNote('');
        replaceSampleUrl(URL.createObjectURL(blob));

        if (cloneTab === 'design') {
          void runDesignAnalysis(blob, rawMime || 'audio/webm', label);
        }
      };

      recorder.start(250);
      setRecordingTarget(target);
      setRecordSeconds(0);

      timerRef.current = window.setInterval(() => {
        setRecordSeconds((prev) => {
          const next = prev + 1;
          if (next >= MAX_RECORD_SECONDS) {
            stopRecording();
          }
          return next;
        });
      }, 1000);
    } catch {
      onError('মাইক্রোফোন পারমিশন পাওয়া যায়নি। ব্রাউজার সেটিংস থেকে অনুমতি দিন অথবা অডিও ফাইল আপলোড করুন।');
    }
  };

  const processSourceFile = (file: File) => {
    if (isAnalyzing || isPreparingAudio) return;
    const inferredMime = inferAudioMimeType(file);
    if (!inferredMime) {
      onError('শুধুমাত্র অডিও ফাইল (.mp3, .wav, .m4a, .ogg, .webm, .aac, .flac) আপলোড করুন।');
      return;
    }
    if (file.size === 0) {
      onError('নির্বাচিত অডিও ফাইলটি খালি।');
      return;
    }
    if (file.size > MAX_SOURCE_AUDIO_BYTES) {
      onError('অডিও ফাইলটির সাইজ সর্বোচ্চ ১০ এমবি হতে হবে।');
      return;
    }

    const label = file.name;
    setSampleBlob(file);
    setSampleMime(inferredMime);
    setSampleLabel(label);
    setSampleNote('');
    replaceSampleUrl(URL.createObjectURL(file));

    if (cloneTab === 'design') {
      void runDesignAnalysis(file, inferredMime, label);
    }
  };

  const processConsentFile = (file: File) => {
    if (isAnalyzing || isPreparingAudio) return;
    const inferredMime = inferAudioMimeType(file);
    if (!inferredMime) {
      onError('শুধুমাত্র অডিও ফাইল (.mp3, .wav, .m4a, .ogg, .webm, .aac, .flac) আপলোড করুন।');
      return;
    }
    if (file.size === 0 || file.size > MAX_SOURCE_AUDIO_BYTES) {
      onError('সম্মতি অডিও ফাইলটি খালি বা ১০ এমবির বেশি।');
      return;
    }
    setConsentBlob(file);
    setConsentMime(inferredMime);
    setConsentLabel(file.name);
    replaceConsentUrl(URL.createObjectURL(file));
  };

  const handleCopyConsent = async () => {
    try {
      await navigator.clipboard.writeText(CONSENT_SCRIPT);
      setCopiedConsent(true);
      setTimeout(() => setCopiedConsent(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleClearAll = () => {
    if (recordingTarget) stopRecording();
    if (isAnalyzing) onCancelAnalyze?.();
    setSampleBlob(null);
    setSampleLabel('');
    setSampleNote('');
    replaceSampleUrl('');
    setConsentBlob(null);
    setConsentLabel('');
    replaceConsentUrl('');
    onClearProfile();
  };

  const busy = isAnalyzing || isPreparingAudio;
  const isRecordingSource = recordingTarget === 'source';
  const isRecordingConsent = recordingTarget === 'consent';

  const cardCls = isDark
    ? 'bg-zinc-900/75 border-zinc-800/90 text-zinc-100 shadow-[0_12px_40px_rgba(0,0,0,0.35)]'
    : 'bg-white/85 border-slate-200/90 text-slate-900 shadow-[0_12px_36px_rgba(15,23,42,0.05)]';

  const panelCls = isDark
    ? 'bg-zinc-950/60 border-zinc-800'
    : 'bg-slate-50/90 border-slate-200/80';

  const profileBadgeText =
    activeProfile?.cloneType === 'replicated'
      ? 'আসল ক্লোন (Replicated)'
      : activeProfile?.cloneType === 'designed'
      ? 'কাস্টম ডিজাইন ভয়েস'
      : 'স্টাইল ম্যাচ';

  return (
    <section
      className={
        embedded
          ? 'space-y-4 pt-1'
          : `rounded-3xl border backdrop-blur-2xl p-4 sm:p-6 space-y-5 ${cardCls}`
      }
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-rose-500 to-amber-500 flex items-center justify-center text-white shadow-md shadow-rose-500/20 shrink-0">
            <Waves className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base sm:text-lg font-bold tracking-tight">
                Voice Clone Studio
              </h3>
              {activeProfile && (
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                    isDark
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  }`}
                >
                  <CheckCircle2 className="w-3 h-3" />
                  {profileBadgeText}
                </span>
              )}
            </div>
            <p className={`text-xs ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
              কাস্টম ভয়েস ডিজাইন (১ অডিও) অথবা আসল ভয়েস ক্লোন (কনসেন্টসহ)
            </p>
          </div>
        </div>

        {(sampleBlob || consentBlob || activeProfile) && (
          <button
            type="button"
            onClick={handleClearAll}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              isDark
                ? 'border-zinc-700 text-rose-400 hover:bg-rose-950/40'
                : 'border-slate-200 text-rose-600 hover:bg-rose-50'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>ক্লোন মুছুন</span>
          </button>
        )}
      </div>

      {/* Sub-mode switcher: Custom Voice Design vs True Voice Replication */}
      <div className={`grid grid-cols-2 gap-1.5 p-1 rounded-2xl border ${panelCls}`}>
        <button
          type="button"
          onClick={() => setCloneTab('design')}
          className={`py-2 px-2.5 rounded-xl text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            cloneTab === 'design'
              ? isDark
                ? 'bg-zinc-800 text-amber-300 shadow-sm'
                : 'bg-white text-slate-900 shadow-sm border border-slate-200/70'
              : isDark
              ? 'text-zinc-400 hover:text-zinc-200'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>কাস্টম ভয়েস (১ অডিও)</span>
        </button>

        <button
          type="button"
          onClick={() => setCloneTab('replicate')}
          className={`py-2 px-2.5 rounded-xl text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            cloneTab === 'replicate'
              ? isDark
                ? 'bg-zinc-800 text-emerald-300 shadow-sm'
                : 'bg-white text-slate-900 shadow-sm border border-slate-200/70'
              : isDark
              ? 'text-zinc-400 hover:text-zinc-200'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>আসল ক্লোন (কনসেন্টসহ)</span>
        </button>
      </div>

      {/* Clear honest explanation */}
      <div
        className={`rounded-xl border px-3 py-2.5 text-[11px] sm:text-xs leading-relaxed flex items-start gap-2 ${
          isDark
            ? 'bg-sky-950/35 border-sky-800/50 text-sky-200'
            : 'bg-sky-50/90 border-sky-200/80 text-sky-900'
        }`}
      >
        <Info className="w-4 h-4 shrink-0 mt-0.5 opacity-80" />
        <span>
          {cloneTab === 'design'
            ? '১টি অডিও দিলে AI সেই কণ্ঠের বয়স, গভীরতা, টোন ও বাচনভঙ্গি বিশ্লেষণ করে একটি নতুন কাস্টম ভয়েস মডেল তৈরি করে (হুবহু একই মানুষ নয়, তবে কাছাকাছি টোন ও স্টাইল)।'
            : 'কোনো ব্যক্তির হুবহু আসল কণ্ঠ ক্লোন করতে Google API নিয়ম অনুযায়ী ২টি রেকর্ডিং লাগে—রেফারেন্স অডিও ও একই ব্যক্তির কণ্ঠে সম্মতি (Consent) রেকর্ডিং—এবং Paid Tier API Key।'}
        </span>
      </div>

      {/* Step 1: Reference Audio (Record + Upload) */}
      <div className="space-y-2">
        {cloneTab === 'replicate' && (
          <div className="text-xs font-bold px-0.5">
            ধাপ ১: রেফারেন্স অডিও (১০–২০ সেকেন্ড পরিষ্কার কথা)
          </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {/* Microphone Recorder Card */}
          <div
            className={`rounded-2xl border p-4 flex flex-col items-center justify-center text-center gap-2.5 transition-all ${
              isRecordingSource
                ? isDark
                  ? 'bg-rose-950/30 border-rose-500/60'
                  : 'bg-rose-50/80 border-rose-300'
                : panelCls
            }`}
          >
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center ${
                isRecordingSource
                  ? 'bg-rose-600 text-white animate-pulse'
                  : isDark
                  ? 'bg-zinc-800 text-rose-400'
                  : 'bg-white text-rose-600 border border-slate-200 shadow-sm'
              }`}
            >
              <Mic className="w-5 h-5" />
            </div>
            <div className="space-y-0.5">
              <h4 className="text-xs sm:text-sm font-bold">সরাসরি কণ্ঠ রেকর্ড করুন</h4>
              <p className={`text-[11px] ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                ১০–১৫ সেকেন্ড স্বাভাবিক গলায় বলুন
              </p>
            </div>
            <button
              type="button"
              disabled={busy || isRecordingConsent}
              onClick={() => (isRecordingSource ? stopRecording() : void startRecording('source'))}
              className={`px-4 py-2 rounded-xl font-semibold text-xs inline-flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer shadow-sm disabled:opacity-60 ${
                isRecordingSource
                  ? 'bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-950'
                  : 'bg-rose-600 hover:bg-rose-500 text-white'
              }`}
            >
              {isRecordingSource ? (
                <>
                  <Square className="w-3 h-3 fill-current" />
                  <span>থামান ({formatTimer(recordSeconds)})</span>
                </>
              ) : (
                <>
                  <Mic className="w-3.5 h-3.5" />
                  <span>রেকর্ড শুরু করুন</span>
                </>
              )}
            </button>
          </div>

          {/* Audio Upload Card */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) processSourceFile(file);
            }}
            className={`rounded-2xl border border-dashed p-4 flex flex-col items-center justify-center text-center gap-2.5 transition-all ${
              isDragging
                ? isDark
                  ? 'bg-amber-950/30 border-amber-400'
                  : 'bg-amber-50 border-amber-500'
                : panelCls
            }`}
          >
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center ${
                isDark
                  ? 'bg-zinc-800 text-amber-400'
                  : 'bg-white text-amber-600 border border-slate-200 shadow-sm'
              }`}
            >
              <Upload className="w-5 h-5" />
            </div>
            <div className="space-y-0.5">
              <h4 className="text-xs sm:text-sm font-bold">রেফারেন্স অডিও আপলোড করুন</h4>
              <p className={`text-[11px] ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                MP3, WAV, M4A, OGG, WEBM (সর্বোচ্চ ১০ এমবি)
              </p>
            </div>
            <label
              className={`px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 transition-all active:scale-95 shadow-sm cursor-pointer ${
                busy || Boolean(recordingTarget) ? 'opacity-60 pointer-events-none' : ''
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>অডিও ফাইল নির্বাচন করুন</span>
              <input
                type="file"
                accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm,.aac,.flac"
                className="hidden"
                disabled={busy || Boolean(recordingTarget)}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) processSourceFile(file);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </div>
      </div>

      {/* Step 2 (Only in True Replication mode): Consent Audio */}
      {cloneTab === 'replicate' && (
        <div className={`rounded-2xl border p-4 space-y-3 ${panelCls}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold">
              ধাপ ২: সম্মতি অডিও (Consent) — একই বক্তার কণ্ঠে নিচের বাক্যটি রেকর্ড বা আপলোড করুন
            </div>
            <button
              type="button"
              onClick={handleCopyConsent}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border inline-flex items-center gap-1 cursor-pointer ${
                isDark ? 'border-zinc-700 hover:bg-zinc-800' : 'border-slate-200 bg-white hover:bg-slate-100'
              }`}
            >
              {copiedConsent ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
              <span>{copiedConsent ? 'কপি হয়েছে' : 'কপি'}</span>
            </button>
          </div>

          <p
            className={`text-xs italic font-medium px-3 py-2 rounded-xl border ${
              isDark ? 'bg-zinc-900 border-zinc-800 text-zinc-200' : 'bg-white border-slate-200 text-slate-700'
            }`}
          >
            &ldquo;{CONSENT_SCRIPT}&rdquo;
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={busy || isRecordingSource}
              onClick={() => (isRecordingConsent ? stopRecording() : void startRecording('consent'))}
              className={`px-4 py-2 rounded-xl font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 ${
                isRecordingConsent
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                  : 'bg-rose-600 hover:bg-rose-500 text-white'
              }`}
            >
              {isRecordingConsent ? (
                <>
                  <Square className="w-3 h-3 fill-current" />
                  <span>থামান ({formatTimer(recordSeconds)})</span>
                </>
              ) : (
                <>
                  <Mic className="w-3.5 h-3.5" />
                  <span>সম্মতি রেকর্ড করুন</span>
                </>
              )}
            </button>

            <label
              className={`px-4 py-2 rounded-xl border font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer ${
                isDark
                  ? 'bg-zinc-900 border-zinc-700 hover:bg-zinc-800'
                  : 'bg-white border-slate-200 hover:bg-slate-100'
              } ${busy || Boolean(recordingTarget) ? 'opacity-60 pointer-events-none' : ''}`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>সম্মতি অডিও আপলোড</span>
              <input
                type="file"
                accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm,.aac,.flac"
                className="hidden"
                disabled={busy || Boolean(recordingTarget)}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) processConsentFile(file);
                  e.target.value = '';
                }}
              />
            </label>
          </div>

          {consentUrl && (
            <div className="space-y-1">
              <div className="text-[11px] opacity-70 truncate">সম্মতি স্যাম্পল: {consentLabel}</div>
              <audio controls src={consentUrl} className="w-full h-9 rounded-lg" />
            </div>
          )}

          <button
            type="button"
            disabled={busy || !sampleBlob || !consentBlob}
            onClick={() => void runReplication()}
            className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>আসল ক্লোন ভয়েস তৈরি করুন</span>
          </button>
        </div>
      )}

      {/* Reference Preview & Progress */}
      {(sampleUrl || busy) && (
        <div className={`rounded-2xl border p-4 space-y-3 ${panelCls}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-bold truncate">
                স্যাম্পল অডিও: {sampleLabel || 'অডিও ক্লিপ'}
              </div>
              <div className={`text-[11px] ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                {isPreparingAudio
                  ? 'অডিওটি অপ্টিমাইজ করা হচ্ছে...'
                  : isAnalyzing
                  ? 'AI আপনার কণ্ঠ বিশ্লেষণ করে কাস্টম ভয়েস মডেল তৈরি করছে...'
                  : 'নিচে শুনে নিন বা আবার বিশ্লেষণ করুন'}
              </div>
            </div>

            {cloneTab === 'design' && sampleBlob && !busy && (
              <button
                type="button"
                onClick={() => void runDesignAnalysis(sampleBlob, sampleMime, sampleLabel)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  isDark
                    ? 'bg-zinc-800 border-zinc-700 text-amber-300 hover:bg-zinc-700'
                    : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-100'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>পুনরায় কাস্টম ভয়েস বানান</span>
              </button>
            )}
          </div>

          {busy && (
            <div
              className={`flex flex-wrap items-center justify-between gap-2 text-xs font-semibold px-3 py-2.5 rounded-xl ${
                isDark ? 'bg-amber-500/15 text-amber-300' : 'bg-amber-50 text-amber-800'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>
                  {isPreparingAudio
                    ? 'অডিও প্রস্তুত হচ্ছে...'
                    : 'কাস্টম ভয়েস তৈরি হচ্ছে... সাধারণত ১৫–৩৫ সেকেন্ড সময় লাগে।'}
                </span>
              </div>
              {isAnalyzing && onCancelAnalyze && (
                <button
                  type="button"
                  onClick={onCancelAnalyze}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1 cursor-pointer transition-colors ${
                    isDark
                      ? 'border-amber-400/40 hover:bg-amber-500/20 text-amber-200'
                      : 'border-amber-300 hover:bg-amber-100 text-amber-900'
                  }`}
                >
                  <X className="w-3 h-3" />
                  <span>বাতিল</span>
                </button>
              )}
            </div>
          )}

          {sampleNote && (
            <p className={`text-[11px] ${isDark ? 'text-sky-300/90' : 'text-sky-700'}`}>
              {sampleNote}
            </p>
          )}

          {sampleUrl && (
            <audio controls src={sampleUrl} className="w-full h-10 rounded-lg" />
          )}
        </div>
      )}

      {/* Active Cloned Voice Profile Summary */}
      {activeProfile && (
        <div
          className={`rounded-2xl border p-4 space-y-3 ${
            isDark
              ? 'bg-emerald-950/25 border-emerald-700/50'
              : 'bg-emerald-50/70 border-emerald-200'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2
                className={`w-4 h-4 shrink-0 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}
              />
              <span className="text-xs sm:text-sm font-bold truncate">
                {profileBadgeText} সক্রিয় ({activeProfile.sourceLabel})
              </span>
            </div>
            <span
              className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                isDark ? 'bg-zinc-900 text-zinc-200' : 'bg-white text-slate-700 border border-slate-200'
              }`}
            >
              {activeProfile.customVoiceId
                ? activeProfile.cloneType === 'replicated'
                  ? 'Replicated Voice ID'
                  : 'Custom Designed ID'
                : `${activeProfile.gender === 'Male' ? 'পুরুষ কণ্ঠ' : 'নারী কণ্ঠ'} • ${voiceLabelForId(activeProfile.recommendedVoice)}`}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className={`rounded-xl p-2 text-center border ${isDark ? 'bg-zinc-900/70 border-zinc-800' : 'bg-white border-emerald-100'}`}>
              <div className="opacity-60 text-[11px]">গতি (Speed)</div>
              <div className="font-bold">{activeProfile.speed}x</div>
            </div>
            <div className={`rounded-xl p-2 text-center border ${isDark ? 'bg-zinc-900/70 border-zinc-800' : 'bg-white border-emerald-100'}`}>
              <div className="opacity-60 text-[11px]">পিচ (Pitch)</div>
              <div className="font-bold">
                {activeProfile.pitch > 0 ? `+${activeProfile.pitch}` : activeProfile.pitch}
              </div>
            </div>
            <div className={`rounded-xl p-2 text-center border ${isDark ? 'bg-zinc-900/70 border-zinc-800' : 'bg-white border-emerald-100'}`}>
              <div className="opacity-60 text-[11px]">শক্তি (Energy)</div>
              <div className="font-bold">{activeProfile.energy}%</div>
            </div>
            <div className={`rounded-xl p-2 text-center border ${isDark ? 'bg-zinc-900/70 border-zinc-800' : 'bg-white border-emerald-100'}`}>
              <div className="opacity-60 text-[11px]">অভিব্যক্তি</div>
              <div className="font-bold">{activeProfile.expressiveness}%</div>
            </div>
          </div>

          {(activeProfile.voiceDesignPrompt || activeProfile.styleDirective) && (
            <p className={`text-xs leading-relaxed ${isDark ? 'text-emerald-200/90' : 'text-emerald-900/80'}`}>
              <span className="font-semibold">শনাক্তকৃত ভয়েস প্রোফাইল:</span>{' '}
              {activeProfile.voiceDesignPrompt || activeProfile.styleDirective}
            </p>
          )}

          {activeProfile.notice && (
            <p className={`text-[11px] font-medium ${isDark ? 'text-amber-300' : 'text-amber-800'}`}>
              {activeProfile.notice}
            </p>
          )}
        </div>
      )}
    </section>
  );
};
