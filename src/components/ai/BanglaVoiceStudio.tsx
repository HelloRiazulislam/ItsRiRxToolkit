import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Loader2,
  Mic,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import { ClonedVoiceProfile, VoiceCloneSection } from './VoiceCloneSection';

interface EmotionOption {
  id: string;
  label: string;
}

interface VoiceOption {
  id: string;
  label: string;
  gender: 'Female' | 'Male';
  tag: string;
}

type PaceFlow = 'unhurried' | 'smooth' | 'natural' | 'crisp';

type DemoKey =
  | 'mayajaal'
  | 'news'
  | 'story'
  | 'ad'
  | 'documentary'
  | 'horror'
  | 'motivational'
  | 'podcast'
  | 'poetry'
  | 'shorts';

interface DemoScript {
  id: DemoKey;
  badge: string;
  hint: string;
  emotion: string;
  voice: string;
  speed: number;
  paceFlow: PaceFlow;
  pitch: number;
  energy: number;
  expr: number;
  text: string;
}

interface HistoryItem {
  id: string;
  script: string;
  emotionLabel: string;
  voiceName: string;
  generatedSpeed: number;
  audioBuffer: AudioBuffer;
}

interface GroundedSource {
  url: string;
  title?: string;
}

const API_KEY_STORAGE = 'rirx_user_gemini_api_key';
const AI_STUDIO_KEY_URL = 'https://aistudio.google.com/app/apikey';

const EMOTIONS: EmotionOption[] = [
  { id: 'auto', label: '🤖 স্বয়ংক্রিয় আবেগ (Auto Emotion)' },
  { id: 'neutral', label: '🎧 সাধারণ আলাপ (Neutral Talk)' },
  { id: 'news', label: '📰 সংবাদ পাঠ (News Reading)' },
  { id: 'presentation', label: '🎙️ উপস্থাপনা (Presentation Tone)' },
  { id: 'explaining', label: '🎓 ব্যাখ্যামূলক (Explaining Tone)' },
  { id: 'documentary', label: '🎬 ডকুমেন্টারি (Documentary)' },
  { id: 'mayajaal', label: '🔮 মায়াজাল স্টাইল (Mayajaal Style)' },
  { id: 'storytelling', label: '📖 গল্প বলা (Storytelling)' },
  { id: 'horror', label: '👻 ভৌতিক ও থ্রিলার (Horror Thriller)' },
  { id: 'motivational', label: '🔥 মোটিভেশনাল (Motivational)' },
  { id: 'podcast', label: '🎙️ পডকাস্ট আলাপ (Podcast Host)' },
  { id: 'poetry', label: '🪶 কবিতা আবৃত্তি (Poetry Recitation)' },
  { id: 'happy', label: '😊 সুখী (Happy)' },
  { id: 'sad', label: '😢 দুঃখিত (Sad)' },
  { id: 'angry', label: '😠 রাগান্বিত (Angry)' },
  { id: 'surprised', label: '😲 অবাক (Surprised)' },
  { id: 'excited', label: '🎉 আনন্দিত (Excited)' },
  { id: 'whispering', label: '🤫 ফিসফিস (Whispering)' },
  { id: 'formal', label: '🏛️ আনুষ্ঠানিক (Formal)' },
];

const VOICES: VoiceOption[] = [
  { id: 'Aoede', label: 'নুসরাত — সাবলীল ও মিষ্টি', gender: 'Female', tag: 'Female A' },
  { id: 'Kore', label: 'তাহমিনা — প্রফেশনাল নিউজ', gender: 'Female', tag: 'Female B' },
  { id: 'Leda', label: 'মৌমিতা — গল্প ও আবেগ', gender: 'Female', tag: 'Female C' },
  { id: 'Zephyr', label: 'জারা — আধুনিক প্রেজেন্টার', gender: 'Female', tag: 'Female D' },
  { id: 'Charon', label: 'রাফি — মায়াজাল ও নিউজ', gender: 'Male', tag: 'Male A' },
  { id: 'Puck', label: 'তানভীর — প্রাণবন্ত ও তরুণ', gender: 'Male', tag: 'Male B' },
  { id: 'Fenrir', label: 'আরিফ — গম্ভীর ও রোমাঞ্চকর', gender: 'Male', tag: 'Male C' },
  { id: 'Orus', label: 'সাদমান — প্রামাণ্যচিত্র', gender: 'Male', tag: 'Male D' },
];

const PACE_FLOW_OPTIONS: { id: PaceFlow; label: string; desc: string }[] = [
  { id: 'unhurried', label: '⏳ সময় নিয়ে ও ধীরে', desc: 'বিরতি ও শ্বাস নিয়ে আরামসে' },
  { id: 'smooth', label: '🌊 মসৃণ ও সাবলীল', desc: 'ঝাঁকুনিহীন স্মুথ প্রবাহ' },
  { id: 'natural', label: '🎙️ স্বাভাবিক ছন্দ', desc: 'মানুষের স্বাভাবিক গতি' },
  { id: 'crisp', label: '⚡ দ্রুত ও প্রাণবন্ত', desc: 'কম বিরতিতে টাইট ডেলিভারি' },
];

const DEMO_SCRIPTS: Record<DemoKey, DemoScript> = {
  mayajaal: {
    id: 'mayajaal',
    badge: '🔮 মায়াজাল স্টাইল',
    hint: 'রহস্য ও রোমাঞ্চ (Charon · 1.05x)',
    emotion: 'mayajaal',
    voice: 'Charon',
    speed: 1.05,
    paceFlow: 'smooth',
    pitch: -1,
    energy: 80,
    expr: 95,
    text: 'পৃথিবীর সবচেয়ে রহস্যময় জায়গাগুলোর মধ্যে বারমুডা ট্রায়াঙ্গেল অন্যতম। কিন্তু আপনি কি জানেন, আমাদের এই বাংলাতেই লুকিয়ে আছে এমন এক রহস্য, যার কোনো ব্যাখ্যা আজ পর্যন্ত বিজ্ঞানীরা খুঁজে পাননি! কী হয়েছিল সেই কালরাতে? চলুন জেনে নেওয়া যাক আজকের এই রোমাঞ্চকর পর্বে।',
  },
  news: {
    id: 'news',
    badge: '📰 ব্রেকিং নিউজ',
    hint: 'টিভি সংবাদ (Kore · 1.0x)',
    emotion: 'news',
    voice: 'Kore',
    speed: 1.0,
    paceFlow: 'crisp',
    pitch: 0,
    energy: 65,
    expr: 60,
    text: 'শিরোনামগুলোতে নজর রাখছি। দেশের তথ্যপ্রযুক্তি খাতে যুক্ত হলো এক নতুন মাইলফলক। এখন থেকে কৃত্রিম বুদ্ধিমত্তা বা এআই প্রযুক্তির মাধ্যমেই তৈরি করা যাবে সম্পূর্ণ প্রাকৃতিক ও আবেগপূর্ণ বাংলা ভয়েস ওভার।',
  },
  story: {
    id: 'story',
    badge: '📖 গল্প ও উপন্যাস',
    hint: 'আবেগী গল্প (Leda · 0.90x)',
    emotion: 'storytelling',
    voice: 'Leda',
    speed: 0.9,
    paceFlow: 'unhurried',
    pitch: 0,
    energy: 45,
    expr: 85,
    text: 'তখন শ্রাবণ মাসের শেষ। বাইরে ঝুম বৃষ্টি নামতেই পুরনো জমিদার বাড়ির কাঠের জানালাটা হঠাৎ ক্যাঁচ করে খুলে গেল। টেবিলের ওপর রাখা হারিকেনের আলোটা দপ করে নিভে যাওয়ার আগে নীলা স্পষ্ট দেখতে পেল—দেয়ালের আয়নায় দাঁড়িয়ে আছে অচেনা এক ছায়ামূর্তি!',
  },
  ad: {
    id: 'ad',
    badge: '📣 বিজ্ঞাপন',
    hint: 'প্রোমো ও অফার (Puck · 1.10x)',
    emotion: 'excited',
    voice: 'Puck',
    speed: 1.1,
    paceFlow: 'crisp',
    pitch: 1,
    energy: 90,
    expr: 90,
    text: 'কন্টেন্ট ক্রিয়েটরদের জন্য দারুণ সুখবর! আপনার ইউটিউব কিংবা ফেসবুক ভিডিওর জন্য প্রফেশনাল ভয়েস ওভার নিয়ে আর চিন্তা নেই। মাত্র এক ক্লিকেই তৈরি করুন স্টুডিও কোয়ালিটি বাংলা ভয়েস ওভার!',
  },
  documentary: {
    id: 'documentary',
    badge: '🎬 ডকুমেন্টারি',
    hint: 'গম্ভীর প্রামাণ্যচিত্র (Orus · 0.90x)',
    emotion: 'documentary',
    voice: 'Orus',
    speed: 0.9,
    paceFlow: 'unhurried',
    pitch: -2,
    energy: 60,
    expr: 80,
    text: 'হাজার বছরের প্রাচীন এই জনপদের প্রতিটি ইট-পাথরে জড়িয়ে আছে এক বিস্মৃত সভ্যতার গল্প। কালের স্রোতে বহু সাম্রাজ্য হারিয়ে গেলেও, নদীর তীরের এই নীরব ধ্বংসাবশেষ আজও বহন করে চলেছে মানুষের অদম্য সৃষ্টিশীলতার সাক্ষ্য।',
  },
  horror: {
    id: 'horror',
    badge: '👻 ভৌতিক থ্রিলার',
    hint: 'রাতের রহস্য গল্প (Fenrir · 0.85x)',
    emotion: 'horror',
    voice: 'Fenrir',
    speed: 0.85,
    paceFlow: 'unhurried',
    pitch: -3,
    energy: 35,
    expr: 95,
    text: 'রাত ঠিক দুইটা বাজতেই ফাঁকা স্টেশনের প্ল্যাটফর্মে শীতল বাতাস বইতে শুরু করল। হঠাৎ কানের একদম কাছে কেউ যেন ফিসফিস করে ডাকল। পেছন ফিরে তাকাতেই দেখা গেল—কুয়াশার ভেতর দাঁড়িয়ে থাকা মানুষটার কোনো ছায়া নেই!',
  },
  motivational: {
    id: 'motivational',
    badge: '🔥 মোটিভেশনাল',
    hint: 'অনুপ্রেরণা ও রিলস (Fenrir · 0.90x)',
    emotion: 'motivational',
    voice: 'Fenrir',
    speed: 0.9,
    paceFlow: 'unhurried',
    pitch: -1,
    energy: 75,
    expr: 90,
    text: 'জীবনের সবচেয়ে কঠিন সময়টাই আপনাকে সবচেয়ে শক্তিশালী করে গড়ে তোলে। আজ যে মানুষগুলো আপনার স্বপ্ন নিয়ে হাসছে, কাল তারাই আপনার সাফল্যের গল্প শুনতে অপেক্ষা করবে। তাই হাল ছাড়বেন না—নিজের ওপর বিশ্বাস রাখুন।',
  },
  podcast: {
    id: 'podcast',
    badge: '🎧 পডকাস্ট ও টেক',
    hint: 'সাবলীল আড্ডা (Aoede · 0.95x)',
    emotion: 'podcast',
    voice: 'Aoede',
    speed: 0.95,
    paceFlow: 'smooth',
    pitch: 0,
    energy: 55,
    expr: 75,
    text: 'স্বাগতম আজকের নতুন পর্বে! প্রযুক্তির এই দ্রুত পরিবর্তনশীল সময়ে আমাদের দৈনন্দিন কাজগুলো কীভাবে আরও সহজ করা যায়, আজ আমরা তা নিয়েই সহজ ভাষায় কথা বলব। চলুন, চা-কফি নিয়ে আরাম করে শুরু করা যাক।',
  },
  poetry: {
    id: 'poetry',
    badge: '🪶 কবিতা আবৃত্তি',
    hint: 'ধীরে ও আবেগী (Leda · 0.80x)',
    emotion: 'poetry',
    voice: 'Leda',
    speed: 0.8,
    paceFlow: 'unhurried',
    pitch: -1,
    energy: 35,
    expr: 95,
    text: 'আকাশের ওই নীল সীমানায় মেঘেরা যখন ঘর বাঁধে, তখন মনে পড়ে যায় ফেলে আসা বিকেলগুলোর কথা। সময় তো বয়ে যায় নদীর স্রোতের মতো, শুধু স্মৃতিগুলো থেকে যায় মনের গহীনে—চিরসবুজ হয়ে।',
  },
  shorts: {
    id: 'shorts',
    badge: '⚡ শর্টস / রিলস হুক',
    hint: 'ভাইরাল ফ্যাক্ট (Zephyr · 1.15x)',
    emotion: 'surprised',
    voice: 'Zephyr',
    speed: 1.15,
    paceFlow: 'crisp',
    pitch: 1,
    energy: 90,
    expr: 95,
    text: 'থামুন! আপনি কি জানেন, আমাদের মস্তিষ্ক প্রতিদিন প্রায় সত্তর হাজারেরও বেশি চিন্তা তৈরি করে? এর মধ্যে নব্বই শতাংশই নাকি আমাদের অবচেতন মন থেকে আসে! অবিশ্বাস্য, তাই না?',
  },
};

const DEMO_LIST: DemoScript[] = Object.values(DEMO_SCRIPTS);

const DEFAULT_SCRIPT =
  'পৃথিবীর সবচেয়ে রহস্যময় জায়গাগুলোর মধ্যে বারমুডা ট্রায়াঙ্গেল অন্যতম। কিন্তু আপনি কি জানেন, আমাদের এই বাংলাতেই লুকিয়ে আছে এমন এক রহস্য, যার কোনো ব্যাখ্যা আজ পর্যন্ত বিজ্ঞানীরা খুঁজে পাননি! চলুন জেনে নেওয়া যাক।';

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

function toBanglaDigits(num: number): string {
  return String(num).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
}

function formatSeconds(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mins = String(Math.floor(s / 60)).padStart(2, '0');
  const secs = String(s % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binaryString = window.atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
}

function writeAscii(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

function pcmToWav(pcm16: Int16Array, sampleRate: number): Blob {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcm16.byteLength;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  const pcmBytes = new Uint8Array(pcm16.buffer);
  const targetBytes = new Uint8Array(buffer, 44);
  targetBytes.set(pcmBytes);

  return new Blob([buffer], { type: 'audio/wav' });
}

// Pitch-preserving WSOLA time-stretching so adjusting speed keeps voice natural without chipmunk/slow-mo pitch shifts
function timeStretchAudioBuffer(
  ctx: BaseAudioContext,
  sourceBuffer: AudioBuffer,
  tempoFactor: number
): AudioBuffer {
  const safeTempo = Math.min(2.0, Math.max(0.5, tempoFactor));
  if (Math.abs(safeTempo - 1.0) < 0.015) {
    return sourceBuffer;
  }

  const sr = sourceBuffer.sampleRate;
  const input = sourceBuffer.getChannelData(0);
  const inLen = input.length;

  const winSize = Math.max(512, Math.round(sr * 0.048) & ~1);
  const hopOut = Math.floor(winSize / 2);
  const seekRadius = Math.round(sr * 0.012);
  const outLen = Math.max(winSize, Math.round(inLen / safeTempo));

  if (inLen < winSize * 2) {
    return sourceBuffer;
  }

  const hann = new Float32Array(winSize);
  for (let i = 0; i < winSize; i++) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / winSize));
  }

  const outData = new Float32Array(outLen);
  const normWeight = new Float32Array(outLen);

  // Copy first window smoothly
  for (let i = 0; i < winSize && i < inLen && i < outLen; i++) {
    outData[i] = input[i] * hann[i];
    normWeight[i] = hann[i];
  }

  let outPos = hopOut;
  let inPosExact = hopOut * safeTempo;
  const maxInStart = inLen - winSize;

  while (outPos + winSize <= outLen && inPosExact < maxInStart) {
    const nominalIn = Math.round(inPosExact);
    const searchStart = Math.max(0, nominalIn - seekRadius);
    const searchEnd = Math.min(maxInStart, nominalIn + seekRadius);

    // Overlap region of already synthesized output for similarity matching
    let bestOffset = nominalIn;
    let bestCorr = -Infinity;

    for (let cand = searchStart; cand <= searchEnd; cand += 2) {
      let dot = 0;
      let energyIn = 0;
      for (let j = 0; j < hopOut; j += 3) {
        const refSample = outData[outPos + j];
        const candSample = input[cand + j];
        dot += refSample * candSample;
        energyIn += candSample * candSample;
      }
      const normCorr = energyIn > 1e-8 ? dot / Math.sqrt(energyIn) : dot;
      if (normCorr > bestCorr) {
        bestCorr = normCorr;
        bestOffset = cand;
      }
    }

    for (let i = 0; i < winSize; i++) {
      const w = hann[i];
      outData[outPos + i] += input[bestOffset + i] * w;
      normWeight[outPos + i] += w;
    }

    outPos += hopOut;
    inPosExact += hopOut * safeTempo;
  }

  for (let i = 0; i < outLen; i++) {
    if (normWeight[i] > 1e-4) {
      outData[i] /= normWeight[i];
    }
  }

  const outBuffer = ctx.createBuffer(1, outLen, sr);
  outBuffer.copyToChannel(outData, 0);
  return outBuffer;
}

function blobToBase64Data(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64String = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64String);
    };
    reader.onerror = () => reject(new Error('ফাইল পড়তে সমস্যা হয়েছে।'));
    reader.readAsDataURL(blob);
  });
}

interface RequestOptions {
  maxRetries?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
}

async function postJsonWithRetry<T>(
  url: string,
  payload: unknown,
  userApiKey: string,
  options: RequestOptions = {}
): Promise<T> {
  const { maxRetries = 2, timeoutMs = 35_000, signal } = options;
  let delay = 800;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const trimmedKey = userApiKey.trim();
  if (trimmedKey) {
    headers['X-Gemini-Api-Key'] = trimmedKey;
  }

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const controller = new AbortController();
    let timedOut = false;
    const onExternalAbort = () => controller.abort();
    if (signal) {
      if (signal.aborted) {
        throw new DOMException('Request aborted', 'AbortError');
      }
      signal.addEventListener('abort', onExternalAbort, { once: true });
    }
    const timer = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (response.ok) {
        return (await response.json()) as T;
      }

      if ((response.status === 502 || response.status === 503) && attempt < maxRetries - 1) {
        await new Promise((r) => setTimeout(r, delay));
        delay *= 2;
        continue;
      }

      const errData = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(errData?.error || `সার্ভার ত্রুটি (${response.status})`);
    } catch (err) {
      if (signal?.aborted) {
        throw new DOMException('Request aborted', 'AbortError');
      }
      if (timedOut) {
        throw new Error('সার্ভার থেকে উত্তর আসতে বেশি সময় লাগছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
      }
      throw err;
    } finally {
      window.clearTimeout(timer);
      if (signal) {
        signal.removeEventListener('abort', onExternalAbort);
      }
    }
  }
  throw new Error('অনুরোধ সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।');
}

interface BanglaVoiceStudioProps {
  onNotify?: (msg: string) => void;
  isDark?: boolean;
}

type StudioTab = 'tweaks' | 'upload' | 'link';
type VoiceMode = 'preset' | 'clone';

export const BanglaVoiceStudio: React.FC<BanglaVoiceStudioProps> = ({
  onNotify,
  isDark = false,
}) => {
  const [userApiKey, setUserApiKey] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      try {
        return localStorage.getItem(API_KEY_STORAGE) || '';
      } catch {
        return '';
      }
    }
    return '';
  });
  const [showApiKey, setShowApiKey] = useState<boolean>(false);

  const [voiceMode, setVoiceMode] = useState<VoiceMode>('preset');
  const [script, setScript] = useState<string>(DEFAULT_SCRIPT);
  const [selectedEmotion, setSelectedEmotion] = useState<EmotionOption>(EMOTIONS[0]);
  const [selectedVoice, setSelectedVoice] = useState<string>('Aoede');
  const [emotionOpen, setEmotionOpen] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<StudioTab>('tweaks');

  // Slider controls
  const [speed, setSpeed] = useState<number>(1.0);
  const [paceFlow, setPaceFlow] = useState<PaceFlow>('smooth');
  const [pitch, setPitch] = useState<number>(0);
  const [energy, setEnergy] = useState<number>(50);
  const [expr, setExpr] = useState<number>(75);
  const [activeDemoKey, setActiveDemoKey] = useState<DemoKey | null>(null);
  const [clonedDirective, setClonedDirective] = useState<string>('');

  // Status & loading states
  const [statusBanner, setStatusBanner] = useState<{
    text: string;
    variant: 'info' | 'success' | 'error' | 'warn';
  } | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isPolishing, setIsPolishing] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [hasAudio, setHasAudio] = useState<boolean>(false);
  const [activeVoiceMeta, setActiveVoiceMeta] = useState<string>('প্রস্তুত');
  const [durationLabel, setDurationLabel] = useState<string>('00:00 / 00:00');
  const [history, setHistory] = useState<HistoryItem[]>([]);

  // Voice clone state
  const [isAnalyzingClone, setIsAnalyzingClone] = useState<boolean>(false);
  const [activeCloneProfile, setActiveCloneProfile] = useState<ClonedVoiceProfile | null>(null);

  // Upload state (for .txt scripts)
  const [uploadStatusText, setUploadStatusText] = useState<string>('');

  // Link / Topic state
  const [linkTopicInput, setLinkTopicInput] = useState<string>('');
  const [isGeneratingFromTopic, setIsGeneratingFromTopic] = useState<boolean>(false);
  const [topicSources, setTopicSources] = useState<GroundedSource[]>([]);

  // Refs for Web Audio API & DOM
  const emotionDropdownRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const apiKeyInputRef = useRef<HTMLInputElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rawBufferRef = useRef<AudioBuffer | null>(null);
  const generatedSpeedRef = useRef<number>(1.0);
  const playbackMetaRef = useRef<{
    ctxStart: number;
    offset: number;
    totalDuration: number;
  }>({ ctxStart: 0, offset: 0, totalDuration: 0 });
  const lastSignatureRef = useRef<string>('');
  const animFrameRef = useRef<number | null>(null);
  const isPlayingRef = useRef<boolean>(false);
  const analyzeAbortRef = useRef<AbortController | null>(null);
  const analyzeReqIdRef = useRef<number>(0);

  // Save user API key locally in browser storage
  useEffect(() => {
    try {
      const trimmed = userApiKey.trim();
      if (trimmed) {
        localStorage.setItem(API_KEY_STORAGE, trimmed);
      } else {
        localStorage.removeItem(API_KEY_STORAGE);
      }
    } catch {
      // ignore storage quota / privacy mode errors
    }
  }, [userApiKey]);

  // Close emotion dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        emotionDropdownRef.current &&
        !emotionDropdownRef.current.contains(event.target as Node)
      ) {
        setEmotionOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Cleanup audio resources on unmount
  useEffect(() => {
    return () => {
      analyzeAbortRef.current?.abort();
      stopAudioPlayback();
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  // Live update pitch during playback without distorting speed
  useEffect(() => {
    if (sourceNodeRef.current && isPlayingRef.current) {
      sourceNodeRef.current.detune.value = pitch * 100;
    }
  }, [pitch]);

  // Smoothly re-apply pitch-preserving time stretch when user changes speed mid-playback
  useEffect(() => {
    if (!isPlayingRef.current || !rawBufferRef.current) return;
    const timer = window.setTimeout(() => {
      if (!isPlayingRef.current || !rawBufferRef.current || !audioCtxRef.current) return;
      const meta = playbackMetaRef.current;
      const elapsed = Math.max(0, audioCtxRef.current.currentTime - meta.ctxStart + meta.offset);
      const progress = meta.totalDuration > 0 ? Math.min(0.96, elapsed / meta.totalDuration) : 0;
      void playDecodedBuffer(rawBufferRef.current, generatedSpeedRef.current, progress);
    }, 150);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speed]);

  const showBanner = (text: string, variant: 'info' | 'success' | 'error' | 'warn' = 'info') => {
    setStatusBanner({ text, variant });
  };

  const getAudioContext = async (): Promise<AudioContext> => {
    if (!audioCtxRef.current) {
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtxRef.current = new AudioCtxCtor();
    }
    if (audioCtxRef.current.state === 'suspended') {
      await audioCtxRef.current.resume();
    }
    return audioCtxRef.current;
  };

  const stopAudioPlayback = () => {
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.onended = null;
        sourceNodeRef.current.stop();
        sourceNodeRef.current.disconnect();
      } catch {
        // node already stopped
      }
      sourceNodeRef.current = null;
    }
    isPlayingRef.current = false;
    setIsPlaying(false);
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
  };

  const drawLiveWaveform = (
    audioCtx: AudioContext,
    startTime: number,
    startOffset: number,
    totalDuration: number
  ) => {
    const canvas = canvasRef.current;
    const analyser = analyserRef.current;
    if (!canvas || !analyser) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = canvas.clientWidth || 420;
    canvas.height = canvas.clientHeight || 64;

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const renderFrame = () => {
      if (!isPlayingRef.current) return;
      animFrameRef.current = requestAnimationFrame(renderFrame);

      analyser.getByteFrequencyData(dataArray);
      const elapsed = Math.min(
        totalDuration,
        Math.max(0, audioCtx.currentTime - startTime + startOffset)
      );
      setDurationLabel(`${formatSeconds(elapsed)} / ${formatSeconds(totalDuration)}`);

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const bars = Math.min(bufferLength, 42);
      const gap = 3;
      const barWidth = Math.max(2, (canvas.width - gap * bars) / bars);

      for (let i = 0; i < bars; i++) {
        const value = dataArray[i] / 255;
        const barHeight = Math.max(4, value * canvas.height * 0.9);
        const x = i * (barWidth + gap);
        const y = (canvas.height - barHeight) / 2;

        const grad = ctx.createLinearGradient(0, y, 0, y + barHeight);
        grad.addColorStop(0, '#f59e0b');
        grad.addColorStop(1, '#10b981');
        ctx.fillStyle = grad;
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(x, y, barWidth, barHeight, 4);
        } else {
          ctx.rect(x, y, barWidth, barHeight);
        }
        ctx.fill();
      }
    };
    renderFrame();
  };

  const playDecodedBuffer = async (
    buffer: AudioBuffer,
    baseGeneratedSpeed = generatedSpeedRef.current,
    startProgress = 0
  ) => {
    stopAudioPlayback();
    const audioCtx = await getAudioContext();

    const relativeTempo = Math.min(2.0, Math.max(0.5, speed / Math.max(0.5, baseGeneratedSpeed)));
    const stretchedBuffer = timeStretchAudioBuffer(audioCtx, buffer, relativeTempo);

    const source = audioCtx.createBufferSource();
    source.buffer = stretchedBuffer;
    source.playbackRate.value = 1.0;
    source.detune.value = pitch * 100;

    const filterNode = audioCtx.createBiquadFilter();
    filterNode.type = 'peaking';
    filterNode.frequency.value = 2800;
    filterNode.gain.value = (energy - 50) * 0.08;

    const gainNode = audioCtx.createGain();
    gainNode.gain.value = 0.85 + (energy / 100) * 0.35;

    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 128;

    source.connect(filterNode);
    filterNode.connect(gainNode);
    gainNode.connect(analyser);
    analyser.connect(audioCtx.destination);

    sourceNodeRef.current = source;
    analyserRef.current = analyser;
    isPlayingRef.current = true;
    setIsPlaying(true);

    const totalDuration = stretchedBuffer.duration;
    const startOffset = Math.min(totalDuration * 0.96, Math.max(0, startProgress * totalDuration));
    const startTime = audioCtx.currentTime;
    playbackMetaRef.current = { ctxStart: startTime, offset: startOffset, totalDuration };

    source.onended = () => {
      if (sourceNodeRef.current === source) {
        isPlayingRef.current = false;
        setIsPlaying(false);
        if (animFrameRef.current !== null) {
          cancelAnimationFrame(animFrameRef.current);
          animFrameRef.current = null;
        }
      }
    };

    source.start(0, startOffset);
    requestAnimationFrame(() => drawLiveWaveform(audioCtx, startTime, startOffset, totalDuration));
  };

  const handleSelectEmotion = (emotion: EmotionOption) => {
    setSelectedEmotion(emotion);
    setEmotionOpen(false);
    setActiveDemoKey(null);
    if (emotion.id === 'mayajaal') {
      setExpr(95);
      setEnergy(80);
      setPaceFlow('smooth');
    } else if (emotion.id === 'whispering') {
      setEnergy(20);
      setPaceFlow('unhurried');
    } else if (emotion.id === 'documentary') {
      setSpeed(0.9);
      setPaceFlow('unhurried');
      setEnergy(60);
      setExpr(80);
    } else if (emotion.id === 'horror') {
      setSpeed(0.85);
      setPaceFlow('unhurried');
      setEnergy(35);
      setExpr(95);
    } else if (emotion.id === 'motivational') {
      setSpeed(0.9);
      setPaceFlow('unhurried');
      setEnergy(75);
      setExpr(90);
    } else if (emotion.id === 'podcast') {
      setSpeed(0.95);
      setPaceFlow('smooth');
      setEnergy(55);
      setExpr(75);
    } else if (emotion.id === 'poetry') {
      setSpeed(0.8);
      setPaceFlow('unhurried');
      setEnergy(35);
      setExpr(95);
    }
  };

  const loadSampleScript = (key: DemoKey) => {
    const sample = DEMO_SCRIPTS[key];
    setVoiceMode('preset');
    setActiveDemoKey(key);
    setScript(sample.text);
    const foundEmotion = EMOTIONS.find((e) => e.id === sample.emotion);
    if (foundEmotion) setSelectedEmotion(foundEmotion);
    setSelectedVoice(sample.voice);
    setSpeed(sample.speed);
    setPaceFlow(sample.paceFlow);
    setPitch(sample.pitch);
    setEnergy(sample.energy);
    setExpr(sample.expr);
    setStatusBanner({
      text: `${sample.badge} ডেমো লোড হয়েছে (${sample.hint}) — এখন "ভয়েস তৈরি করুন" চাপুন।`,
      variant: 'info',
    });
  };

  const resetSliders = () => {
    setSpeed(1.0);
    setPaceFlow('smooth');
    setPitch(0);
    setEnergy(50);
    setExpr(75);
    setActiveDemoKey(null);
    setClonedDirective('');
    setActiveCloneProfile(null);
    lastSignatureRef.current = '';
    showBanner('সব ভয়েস সেটিংস ডিফল্ট মানে রিসেট করা হয়েছে।', 'info');
  };

  const buildSignature = () => {
    if (voiceMode === 'clone') {
      const voiceKey = activeCloneProfile?.customVoiceId || activeCloneProfile?.recommendedVoice || '';
      return `clone|${script.trim()}|${voiceKey}|${activeCloneProfile?.speed || 1}|${activeCloneProfile?.energy || 50}|${activeCloneProfile?.expressiveness || 75}|${activeCloneProfile?.styleDirective || ''}`;
    }
    return `preset|${script.trim()}|${selectedVoice}|${selectedEmotion.id}|${speed.toFixed(2)}|${paceFlow}|${energy}|${expr}`;
  };

  const decodeServerAudioToBuffer = async (
    audioBase64: string,
    mimeType: string
  ): Promise<AudioBuffer> => {
    const audioCtx = await getAudioContext();
    const rawArrayBuffer = base64ToArrayBuffer(audioBase64);
    const lowerMime = mimeType.toLowerCase();

    if (lowerMime.includes('l16') || lowerMime.includes('pcm')) {
      const rateMatch = mimeType.match(/rate=(\d+)/);
      const sampleRate = rateMatch ? parseInt(rateMatch[1], 10) : 24000;
      const pcm16 = new Int16Array(rawArrayBuffer);
      const floatBuffer = audioCtx.createBuffer(1, pcm16.length, sampleRate);
      const ch = floatBuffer.getChannelData(0);
      for (let i = 0; i < pcm16.length; i++) {
        ch[i] = pcm16[i] / 32768.0;
      }
      return floatBuffer;
    }

    return await audioCtx.decodeAudioData(rawArrayBuffer.slice(0));
  };

  const handleApiErrorHint = (msg: string) => {
    showBanner(msg, 'error');
    if (msg.includes('API Key') || msg.includes('অনুমোদন')) {
      apiKeyInputRef.current?.focus();
    }
  };

  const handlePlayOrGenerate = async () => {
    if (isPlaying) {
      stopAudioPlayback();
      return;
    }

    const trimmed = script.trim();
    if (!trimmed) {
      showBanner('অনুগ্রহ করে প্রথমে বাংলা স্ক্রিপ্ট বক্সে কিছু লিখুন।', 'warn');
      return;
    }

    if (voiceMode === 'clone' && !activeCloneProfile) {
      showBanner(
        'ক্লোন ভয়েস তৈরি করতে আগে নিচে কণ্ঠ রেকর্ড করুন অথবা অডিও ফাইল আপলোড করুন।',
        'warn'
      );
      return;
    }

    const signature = buildSignature();
    if (rawBufferRef.current && lastSignatureRef.current === signature) {
      await playDecodedBuffer(rawBufferRef.current, generatedSpeedRef.current);
      return;
    }

    if (isGenerating) return;
    setIsGenerating(true);
    setStatusBanner(null);

    const cloneVoiceId =
      activeCloneProfile?.customVoiceId || activeCloneProfile?.recommendedVoice || 'Charon';
    const requestSpeed =
      voiceMode === 'clone' && activeCloneProfile ? activeCloneProfile.speed : speed;

    const payload =
      voiceMode === 'clone' && activeCloneProfile
        ? {
            mode: 'clone' as const,
            script: trimmed,
            voiceName: cloneVoiceId,
            emotionId: 'auto',
            speed: requestSpeed,
            paceFlow,
            energy: activeCloneProfile.energy,
            expressiveness: activeCloneProfile.expressiveness,
            cloneStyleDirective: activeCloneProfile.styleDirective,
          }
        : {
            mode: 'preset' as const,
            script: trimmed,
            voiceName: selectedVoice,
            emotionId: selectedEmotion.id,
            speed: requestSpeed,
            paceFlow,
            energy,
            expressiveness: expr,
            cloneStyleDirective: '',
          };

    try {
      const res = await postJsonWithRetry<{ audioBase64: string; mimeType: string }>(
        '/api/ai/tts',
        payload,
        userApiKey,
        { maxRetries: 2, timeoutMs: 65_000 }
      );

      if (!res.audioBase64) {
        throw new Error('অডিও ডেটা পাওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
      }

      const decoded = await decodeServerAudioToBuffer(
        res.audioBase64,
        res.mimeType || 'audio/wav'
      );

      rawBufferRef.current = decoded;
      generatedSpeedRef.current = requestSpeed;
      lastSignatureRef.current = signature;
      setHasAudio(true);

      const usedVoiceId =
        voiceMode === 'clone' && activeCloneProfile
          ? cloneVoiceId
          : selectedVoice;
      const voiceObj = VOICES.find((v) => v.id === usedVoiceId);
      const voiceLabelFull =
        voiceMode === 'clone' && activeCloneProfile?.customVoiceId
          ? activeCloneProfile.cloneType === 'replicated'
            ? 'Replicated Clone Voice'
            : 'Custom Designed Voice'
          : voiceObj
          ? `${voiceObj.tag} (${voiceObj.label.split('—')[0].trim()})`
          : usedVoiceId;
      const metaLabel =
        voiceMode === 'clone' && activeCloneProfile
          ? `${activeCloneProfile.cloneType === 'replicated' ? 'আসল ক্লোন' : 'কাস্টম ভয়েস'} • ${activeCloneProfile.sourceLabel}`
          : `${voiceLabelFull} • ${selectedEmotion.label.split('(')[0].trim()}`;
      setActiveVoiceMeta(metaLabel);

      setHistory((prev) =>
        [
          {
            id: `${Date.now()}`,
            script: trimmed,
            emotionLabel:
              voiceMode === 'clone' ? 'ক্লোন ভয়েস (Cloned)' : selectedEmotion.label,
            voiceName: voiceLabelFull,
            generatedSpeed: requestSpeed,
            audioBuffer: decoded,
          },
          ...prev,
        ].slice(0, 6)
      );

      await playDecodedBuffer(decoded, requestSpeed);
      onNotify?.('Bangla voiceover generated!');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'ভয়েস তৈরি করতে সমস্যা হয়েছে।';
      handleApiErrorHint(msg);
    } finally {
      setIsGenerating(false);
    }
  };

  const downloadProcessedWav = async () => {
    const buffer = rawBufferRef.current;
    if (!buffer) return;

    try {
      const audioCtx = await getAudioContext();
      const relativeTempo = Math.min(
        2.0,
        Math.max(0.5, speed / Math.max(0.5, generatedSpeedRef.current))
      );
      const detuneFactor = Math.pow(2, (pitch * 100) / 1200);
      const stretchedBuffer = timeStretchAudioBuffer(audioCtx, buffer, relativeTempo);
      const outputLength = Math.max(1, Math.floor(stretchedBuffer.length / detuneFactor));

      const offlineCtx = new OfflineAudioContext(1, outputLength, buffer.sampleRate);
      const source = offlineCtx.createBufferSource();
      source.buffer = stretchedBuffer;
      source.playbackRate.value = 1.0;
      source.detune.value = pitch * 100;

      const filterNode = offlineCtx.createBiquadFilter();
      filterNode.type = 'peaking';
      filterNode.frequency.value = 2800;
      filterNode.gain.value = (energy - 50) * 0.08;

      const gainNode = offlineCtx.createGain();
      gainNode.gain.value = 0.85 + (energy / 100) * 0.35;

      source.connect(filterNode);
      filterNode.connect(gainNode);
      gainNode.connect(offlineCtx.destination);
      source.start(0);

      const renderedBuffer = await offlineCtx.startRendering();
      const floatData = renderedBuffer.getChannelData(0);
      const pcm16 = new Int16Array(floatData.length);
      for (let i = 0; i < floatData.length; i++) {
        const s = Math.max(-1, Math.min(1, floatData[i]));
        pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
      }

      const wavBlob = pcmToWav(pcm16, renderedBuffer.sampleRate);
      const url = URL.createObjectURL(wavBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bangla-voice-${selectedEmotion.id}-${Date.now()}.wav`;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 15000);
      onNotify?.('Exported WAV file!');
    } catch {
      showBanner('WAV ফাইল সেভ করতে সমস্যা হয়েছে।', 'error');
    }
  };

  const enhanceScriptWithAI = async () => {
    const trimmed = script.trim();
    if (!trimmed) {
      showBanner('পলিশ করার জন্য আগে কিছু বাংলা টেক্সট লিখুন।', 'warn');
      return;
    }
    setIsPolishing(true);
    try {
      const res = await postJsonWithRetry<{ script: string }>(
        '/api/ai/polish',
        { script: trimmed, emotionId: selectedEmotion.id },
        userApiKey,
        { maxRetries: 1, timeoutMs: 25_000 }
      );
      if (res.script) {
        setScript(res.script);
        showBanner('AI দিয়ে আপনার স্ক্রিপ্টের যতিচিহ্ন ও ছন্দ নিখুঁত করা হয়েছে!', 'success');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'স্ক্রিপ্ট পলিশ করতে সমস্যা হয়েছে।';
      handleApiErrorHint(msg);
    } finally {
      setIsPolishing(false);
    }
  };

  const handleCancelAnalyze = () => {
    analyzeReqIdRef.current += 1;
    analyzeAbortRef.current?.abort();
    analyzeAbortRef.current = null;
    setIsAnalyzingClone(false);
    showBanner('ভয়েস বিশ্লেষণ বাতিল করা হয়েছে।', 'info');
  };

  const deleteStoredVoiceIfNeeded = (voiceId?: string | null) => {
    if (!voiceId || !voiceId.startsWith('voice_')) return;
    void postJsonWithRetry('/api/ai/delete-voice', { voiceId }, userApiKey, {
      maxRetries: 1,
      timeoutMs: 10_000,
    }).catch(() => {});
  };

  const applyCloneResponse = (
    parsed: {
      gender: 'Male' | 'Female';
      recommendedVoice: string;
      customVoiceId?: string | null;
      cloneType?: 'designed' | 'replicated' | 'style-fallback';
      speed: number;
      pitch: number;
      energy: number;
      expressiveness: number;
      voiceDesignPrompt?: string;
      styleDirective: string;
      notice?: string;
    },
    sourceLabel: string
  ) => {
    if (VOICES.some((v) => v.id === parsed.recommendedVoice)) {
      setSelectedVoice(parsed.recommendedVoice);
    }
    if (typeof parsed.speed === 'number') {
      setSpeed(parsed.speed);
      setPaceFlow(parsed.speed < 0.92 ? 'unhurried' : parsed.speed > 1.12 ? 'crisp' : 'smooth');
    }
    if (typeof parsed.pitch === 'number') setPitch(parsed.pitch);
    if (typeof parsed.energy === 'number') setEnergy(parsed.energy);
    if (typeof parsed.expressiveness === 'number') setExpr(parsed.expressiveness);

    const directive = parsed.styleDirective || '';
    setClonedDirective(directive);
    setActiveCloneProfile({
      gender: parsed.gender === 'Male' ? 'Male' : 'Female',
      recommendedVoice: parsed.recommendedVoice,
      customVoiceId: parsed.customVoiceId || null,
      cloneType: parsed.cloneType || 'style-fallback',
      speed: parsed.speed,
      pitch: parsed.pitch,
      energy: parsed.energy,
      expressiveness: parsed.expressiveness,
      voiceDesignPrompt: parsed.voiceDesignPrompt || '',
      styleDirective: directive,
      sourceLabel,
      notice: parsed.notice || '',
    });
    lastSignatureRef.current = '';
    const readyMsg =
      parsed.cloneType === 'replicated'
        ? 'আসল ক্লোন ভয়েস (Replicated) তৈরি হয়েছে! এখন ডানপাশের "ক্লোন ভয়েস তৈরি করুন" বাটনে ক্লিক করে শুনুন।'
        : parsed.cloneType === 'designed'
        ? 'কাস্টম ভয়েস মডেল তৈরি হয়েছে! এখন ডানপাশের "ক্লোন ভয়েস তৈরি করুন" বাটনে ক্লিক করে শুনুন।'
        : 'স্টাইল-ম্যাচ প্রোফাইল তৈরি হয়েছে! এখন ডানপাশের "ক্লোন ভয়েস তৈরি করুন" বাটনে ক্লিক করে শুনুন।';
    showBanner(readyMsg, 'success');
    onNotify?.('Custom voice profile ready!');
  };

  const analyzeVoiceSampleForCloning = async (
    audioBlob: Blob,
    mimeType: string,
    sourceLabel: string
  ) => {
    analyzeAbortRef.current?.abort();
    const controller = new AbortController();
    analyzeAbortRef.current = controller;
    const reqId = ++analyzeReqIdRef.current;

    const previousVoiceId = activeCloneProfile?.customVoiceId || '';
    setIsAnalyzingClone(true);
    setStatusBanner(null);
    try {
      const base64Audio = await blobToBase64Data(audioBlob);
      if (reqId !== analyzeReqIdRef.current) return;

      const parsed = await postJsonWithRetry<{
        gender: 'Male' | 'Female';
        recommendedVoice: string;
        customVoiceId?: string | null;
        cloneType?: 'designed' | 'replicated' | 'style-fallback';
        speed: number;
        pitch: number;
        energy: number;
        expressiveness: number;
        voiceDesignPrompt?: string;
        styleDirective: string;
        notice?: string;
      }>(
        '/api/ai/analyze-voice',
        { audioBase64: base64Audio, mimeType, previousVoiceId },
        userApiKey,
        { maxRetries: 1, timeoutMs: 75_000, signal: controller.signal }
      );

      if (reqId !== analyzeReqIdRef.current) return;
      applyCloneResponse(parsed, sourceLabel);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError' || reqId !== analyzeReqIdRef.current) {
        return;
      }
      const msg = err instanceof Error ? err.message : 'অডিও বিশ্লেষণ করতে সমস্যা হয়েছে।';
      handleApiErrorHint(msg);
    } finally {
      if (reqId === analyzeReqIdRef.current) {
        analyzeAbortRef.current = null;
        setIsAnalyzingClone(false);
      }
    }
  };

  const handleReplicateVoiceSample = async (
    sourceBlob: Blob,
    sourceMime: string,
    consentBlob: Blob,
    consentMime: string,
    sourceLabel: string
  ) => {
    analyzeAbortRef.current?.abort();
    const controller = new AbortController();
    analyzeAbortRef.current = controller;
    const reqId = ++analyzeReqIdRef.current;

    setIsAnalyzingClone(true);
    setStatusBanner(null);
    try {
      const [sourceAudioBase64, consentAudioBase64] = await Promise.all([
        blobToBase64Data(sourceBlob),
        blobToBase64Data(consentBlob),
      ]);
      if (reqId !== analyzeReqIdRef.current) return;

      const parsed = await postJsonWithRetry<{
        gender: 'Male' | 'Female';
        recommendedVoice: string;
        customVoiceId?: string | null;
        cloneType?: 'designed' | 'replicated' | 'style-fallback';
        speed: number;
        pitch: number;
        energy: number;
        expressiveness: number;
        voiceDesignPrompt?: string;
        styleDirective: string;
        notice?: string;
      }>(
        '/api/ai/replicate-voice',
        {
          sourceAudioBase64,
          sourceMimeType: sourceMime,
          consentAudioBase64,
          consentMimeType: consentMime,
          displayName: sourceLabel.slice(0, 50),
        },
        userApiKey,
        { maxRetries: 1, timeoutMs: 75_000, signal: controller.signal }
      );

      if (reqId !== analyzeReqIdRef.current) return;
      deleteStoredVoiceIfNeeded(activeCloneProfile?.customVoiceId);
      applyCloneResponse(parsed, sourceLabel);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError' || reqId !== analyzeReqIdRef.current) {
        return;
      }
      const msg = err instanceof Error ? err.message : 'আসল ভয়েস ক্লোন করতে সমস্যা হয়েছে।';
      handleApiErrorHint(msg);
    } finally {
      if (reqId === analyzeReqIdRef.current) {
        analyzeAbortRef.current = null;
        setIsAnalyzingClone(false);
      }
    }
  };

  const handleClearCloneProfile = () => {
    analyzeReqIdRef.current += 1;
    analyzeAbortRef.current?.abort();
    analyzeAbortRef.current = null;
    deleteStoredVoiceIfNeeded(activeCloneProfile?.customVoiceId);
    setIsAnalyzingClone(false);
    setActiveCloneProfile(null);
    setClonedDirective('');
    lastSignatureRef.current = '';
    showBanner('ক্লোনড ভয়েস প্রোফাইল সরানো হয়েছে।', 'info');
  };

  const handleScriptFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.name.toLowerCase().endsWith('.txt')) {
      const text = await file.text();
      setScript(text.slice(0, 4000));
      setUploadStatusText(`"${file.name}" থেকে স্ক্রিপ্ট লোড করা হয়েছে!`);
      showBanner(`"${file.name}" ফাইল থেকে স্ক্রিপ্ট লোড হয়েছে।`, 'success');
    } else {
      setUploadStatusText('এখানে শুধুমাত্র .txt স্ক্রিপ্ট ফাইল দিন। অডিও ক্লোন করার জন্য নিচের Voice Clone Studio ব্যবহার করুন।');
    }
    event.target.value = '';
  };

  const getVoiceLabelForId = (voiceId: string) => {
    const found = VOICES.find((v) => v.id === voiceId);
    return found ? `${found.tag} (${found.label.split('—')[0].trim()})` : voiceId;
  };

  const generateScriptFromLink = async () => {
    const topic = linkTopicInput.trim();
    if (!topic) {
      showBanner('একটি টপিক বা ওয়েব লিঙ্ক লিখুন।', 'warn');
      return;
    }
    setIsGeneratingFromTopic(true);
    setTopicSources([]);
    try {
      const res = await postJsonWithRetry<{ script: string; sources?: GroundedSource[] }>(
        '/api/ai/script-from-topic',
        { topic, emotionId: selectedEmotion.id },
        userApiKey,
        { maxRetries: 1, timeoutMs: 35_000 }
      );
      if (res.script) {
        setScript(res.script);
        setTopicSources(Array.isArray(res.sources) ? res.sources : []);
        showBanner('টপিক/লিঙ্ক থেকে নতুন বাংলা ভয়েসওভার স্ক্রিপ্ট তৈরি হয়েছে!', 'success');
        setActiveTab('tweaks');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'স্ক্রিপ্ট তৈরি করতে সমস্যা হয়েছে।';
      handleApiErrorHint(msg);
    } finally {
      setIsGeneratingFromTopic(false);
    }
  };

  const playHistoryItem = async (item: HistoryItem) => {
    rawBufferRef.current = item.audioBuffer;
    generatedSpeedRef.current = item.generatedSpeed;
    setHasAudio(true);
    setActiveVoiceMeta(
      `${item.voiceName} • ${item.emotionLabel.split('(')[0].trim()}`
    );
    await playDecodedBuffer(item.audioBuffer, item.generatedSpeed);
  };

  // Dynamic slider badges
  const speedBadge =
    speed <= 0.75
      ? `অনেক ধীরে (${speed}x)`
      : speed <= 0.9
      ? `সময় নিয়ে (${speed}x)`
      : speed < 1.0
      ? `একটু ধীরে (${speed}x)`
      : speed === 1.0
      ? 'স্বাভাবিক (1.0x)'
      : speed <= 1.15
      ? `একটু দ্রুত (${speed}x)`
      : `দ্রুত (${speed}x)`;
  const pitchBadge =
    pitch < -1 ? `Deep (${pitch})` : pitch > 1 ? `High (+${pitch})` : pitch !== 0 ? (pitch > 0 ? `+${pitch}` : `${pitch}`) : 'Normal';
  const energyBadge = energy < 35 ? 'Soft' : energy > 70 ? 'High' : 'Normal';
  const exprBadge =
    expr < 35 ? 'Calm' : expr >= 90 ? 'Dramatic' : expr >= 65 ? 'Expressive' : 'Normal';
  const isSignatureSynced = hasAudio && lastSignatureRef.current === buildSignature();

  // Reusable glass surface helpers matching the rest of the site
  const cardCls = isDark
    ? 'bg-zinc-900/75 border-zinc-800/90 text-zinc-100 shadow-[0_12px_40px_rgba(0,0,0,0.35)]'
    : 'bg-white/85 border-slate-200/90 text-slate-900 shadow-[0_12px_36px_rgba(15,23,42,0.05)]';

  const subtleCardCls = isDark
    ? 'bg-zinc-950/60 border-zinc-800'
    : 'bg-slate-50/90 border-slate-200/80';

  const inputCls = isDark
    ? 'bg-zinc-950/70 border-zinc-700/80 text-zinc-100 placeholder-zinc-500 focus:border-amber-500/80'
    : 'bg-white border-slate-200 text-slate-900 placeholder-slate-400 focus:border-amber-500';

  const bannerCls =
    statusBanner?.variant === 'success'
      ? isDark
        ? 'bg-emerald-950/60 border-emerald-700/60 text-emerald-300'
        : 'bg-emerald-50 border-emerald-200 text-emerald-800'
      : statusBanner?.variant === 'error'
      ? isDark
        ? 'bg-rose-950/60 border-rose-700/60 text-rose-300'
        : 'bg-rose-50 border-rose-200 text-rose-800'
      : statusBanner?.variant === 'warn'
      ? isDark
        ? 'bg-amber-950/60 border-amber-700/60 text-amber-300'
        : 'bg-amber-50 border-amber-200 text-amber-800'
      : isDark
      ? 'bg-sky-950/60 border-sky-700/60 text-sky-300'
      : 'bg-sky-50 border-sky-200 text-sky-800';

  return (
    <div className="bangla-voice-scope space-y-5">
      {/* Studio Grid: Main Workspace (left) + API Key & Playback Control Deck (right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Script Editor, Voice Controls & AI Utilities */}
        <div className={`lg:col-span-7 rounded-3xl border backdrop-blur-2xl p-4 sm:p-6 space-y-5 ${cardCls}`}>
          {/* Studio Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-amber-500 via-orange-500 to-rose-500 flex items-center justify-center text-white shadow-lg shadow-amber-500/20 shrink-0">
                <Volume2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-lg sm:text-xl font-bold tracking-tight truncate">
                  Bangla Voice Studio
                </h2>
                <p className={`text-xs ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                  {toBanglaDigits(EMOTIONS.length)}টি ইমোশন ও {toBanglaDigits(VOICES.length)}টি প্রাকৃতিক বাংলা কণ্ঠে প্রফেশনাল ভয়েসওভার
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={enhanceScriptWithAI}
              disabled={isPolishing}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 disabled:opacity-60 text-white text-xs font-semibold shadow-sm transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              {isPolishing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>পলিশ হচ্ছে...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>AI স্ক্রিপ্ট পলিশ</span>
                </>
              )}
            </button>
          </div>

          {/* Primary Voice Mode Switcher: Preset Voice vs Clone Voice */}
          <div
            className={`grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl border ${subtleCardCls}`}
            role="tablist"
            aria-label="Voice generation mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={voiceMode === 'preset'}
              onClick={() => {
                setVoiceMode('preset');
                setStatusBanner(null);
              }}
              className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                voiceMode === 'preset'
                  ? isDark
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'bg-slate-900 text-white shadow-sm'
                  : isDark
                  ? 'text-zinc-400 hover:text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>প্রিসেট ভয়েস</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={voiceMode === 'clone'}
              onClick={() => {
                setVoiceMode('clone');
                setEmotionOpen(false);
                setStatusBanner(null);
              }}
              className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                voiceMode === 'clone'
                  ? 'bg-gradient-to-r from-rose-600 to-amber-500 text-white shadow-sm'
                  : isDark
                  ? 'text-zinc-400 hover:text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Mic className="w-4 h-4 shrink-0" />
              <span>ভয়েস ক্লোন</span>
              {activeCloneProfile && (
                <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" title="Clone profile ready" />
              )}
            </button>
          </div>

          {/* Preset Demo Pills (Auto-configures Emotion, Voice, Speed, Reading Flow & Tone) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className={`text-xs font-semibold ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                স্টাইল ডেমো (এক ক্লিকে সেরা সেটিংস অটো সিলেক্ট হবে):
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {DEMO_LIST.map((demo) => {
                const isActiveDemo = activeDemoKey === demo.id;
                return (
                  <button
                    key={demo.id}
                    type="button"
                    title={demo.hint}
                    onClick={() => loadSampleScript(demo.id)}
                    className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-all cursor-pointer ${
                      isActiveDemo
                        ? isDark
                          ? 'bg-amber-500/20 border-amber-400 text-amber-300 shadow-sm'
                          : 'bg-amber-100 border-amber-400 text-amber-900 shadow-sm'
                        : isDark
                        ? 'bg-zinc-800/80 border-zinc-700 text-zinc-200 hover:border-amber-500/60 hover:text-amber-300'
                        : 'bg-slate-100/90 border-slate-200 text-slate-700 hover:bg-amber-50 hover:border-amber-300 hover:text-amber-800'
                    }`}
                  >
                    {demo.badge}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Main Script Textarea */}
          <div className="space-y-1.5">
            <textarea
              rows={5}
              value={script}
              onChange={(e) => setScript(e.target.value)}
              maxLength={4000}
              placeholder="এখানে আপনার বাংলা স্ক্রিপ্ট লিখুন..."
              className={`w-full rounded-2xl border p-4 text-sm sm:text-base leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-amber-500/20 transition-all ${inputCls}`}
            />
            <div className="flex items-center justify-between px-1 text-xs">
              <span className={isDark ? 'text-zinc-400' : 'text-slate-500'}>
                {toBanglaDigits(script.length)} / ৪০০০ অক্ষর
              </span>
              <button
                type="button"
                onClick={() => setScript('')}
                className={`font-medium hover:underline cursor-pointer ${
                  isDark ? 'text-rose-400' : 'text-rose-600'
                }`}
              >
                স্ক্রিপ্ট মুছুন
              </button>
            </div>
          </div>

          {/* MODE-SPECIFIC CONTROLS */}
          {voiceMode === 'preset' ? (
            <>
              {/* Emotion & Voice Selectors */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Emotion Custom Dropdown */}
                <div className="relative" ref={emotionDropdownRef}>
                  <label
                    className={`block text-xs font-semibold mb-1.5 ${
                      isDark ? 'text-zinc-300' : 'text-slate-700'
                    }`}
                  >
                    ভাব / আবেগ (Emotion)
                  </label>
                  <button
                    type="button"
                    onClick={() => setEmotionOpen((prev) => !prev)}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-left text-sm font-medium flex items-center justify-between cursor-pointer transition-all ${inputCls}`}
                  >
                    <span className="truncate">{selectedEmotion.label}</span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 ml-2 transition-transform ${
                        emotionOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {emotionOpen && (
                    <div
                      className={`absolute left-0 right-0 top-full mt-1.5 max-h-72 overflow-y-auto rounded-2xl border shadow-2xl z-50 p-1.5 backdrop-blur-2xl ${
                        isDark
                          ? 'bg-zinc-900/98 border-zinc-700'
                          : 'bg-white/98 border-slate-200'
                      }`}
                    >
                      {EMOTIONS.map((em) => {
                        const isSelected = em.id === selectedEmotion.id;
                        return (
                          <button
                            key={em.id}
                            type="button"
                            onClick={() => handleSelectEmotion(em)}
                            className={`w-full text-left px-3 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-amber-500 text-slate-950 font-semibold'
                                : isDark
                                ? 'text-zinc-200 hover:bg-zinc-800'
                                : 'text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            <span className="truncate block">{em.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Voice Selector */}
                <div>
                  <label
                    htmlFor="studio-voice-select"
                    className={`block text-xs font-semibold mb-1.5 ${
                      isDark ? 'text-zinc-300' : 'text-slate-700'
                    }`}
                  >
                    কণ্ঠ নির্বাচন (Voice)
                  </label>
                  <div className="relative">
                    <select
                      id="studio-voice-select"
                      value={selectedVoice}
                      onChange={(e) => setSelectedVoice(e.target.value)}
                      className={`w-full px-3.5 py-2.5 pr-9 rounded-xl border text-sm font-medium appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-500/20 ${inputCls}`}
                    >
                      {VOICES.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.tag} · {v.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 opacity-60" />
                  </div>
                </div>
              </div>

              {/* Tabbed Studio Deck */}
              <div className={`rounded-2xl border p-3.5 sm:p-4 space-y-4 ${subtleCardCls}`}>
                <div className="flex flex-wrap items-center gap-1.5 pb-3 border-b border-slate-200/70 dark:border-zinc-800">
                  {(
                    [
                      { id: 'tweaks', label: 'ভয়েস টিউনিং', icon: SlidersHorizontal },
                      { id: 'upload', label: 'স্ক্রিপ্ট (.txt)', icon: Upload },
                      { id: 'link', label: 'টপিক / লিঙ্ক', icon: Link2 },
                    ] as const
                  ).map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                          active
                            ? isDark
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                              : 'bg-white text-slate-900 border border-slate-200 shadow-sm'
                            : isDark
                            ? 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                            : 'text-slate-600 hover:text-slate-900 border border-transparent'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={resetSliders}
                    className={`ml-auto text-xs font-medium inline-flex items-center gap-1 hover:underline cursor-pointer ${
                      isDark ? 'text-zinc-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>রিসেট</span>
                  </button>
                </div>

                {activeTab === 'tweaks' && (
                  <div className="space-y-4 pt-1">
                    {/* Reading Flow / Pacing Style Selector */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">পড়ার ছন্দ ও বিরতি (Reading Flow)</span>
                        <span className={`text-[11px] ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                          {PACE_FLOW_OPTIONS.find((f) => f.id === paceFlow)?.desc}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {PACE_FLOW_OPTIONS.map((flow) => {
                          const active = paceFlow === flow.id;
                          return (
                            <button
                              key={flow.id}
                              type="button"
                              onClick={() => setPaceFlow(flow.id)}
                              className={`px-2.5 py-2 rounded-xl border text-[11px] font-semibold text-center transition-all cursor-pointer ${
                                active
                                  ? isDark
                                    ? 'bg-amber-500/20 border-amber-400 text-amber-300 shadow-sm'
                                    : 'bg-amber-100 border-amber-400 text-amber-900 shadow-sm'
                                  : isDark
                                  ? 'bg-zinc-900/70 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                                  : 'bg-white border-slate-200 text-slate-700 hover:border-amber-300'
                              }`}
                            >
                              {flow.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-semibold">গতি (Speed)</span>
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                              isDark ? 'bg-amber-500/15 text-amber-300' : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {speedBadge}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.6}
                          max={1.5}
                          step={0.05}
                          value={speed}
                          onChange={(e) => setSpeed(parseFloat(e.target.value))}
                          className="studio-slider"
                        />
                        <div className="flex flex-wrap gap-1 mt-2">
                          {[
                            { val: 0.75, label: 'ধীরে ০.৭৫x', flow: 'unhurried' as PaceFlow },
                            { val: 0.85, label: 'সময় নিয়ে ০.৮৫x', flow: 'unhurried' as PaceFlow },
                            { val: 1.0, label: 'স্বাভাবিক ১.০x', flow: 'smooth' as PaceFlow },
                            { val: 1.15, label: 'দ্রুত ১.১৫x', flow: 'crisp' as PaceFlow },
                            { val: 1.3, label: 'ফাস্ট ১.৩x', flow: 'crisp' as PaceFlow },
                          ].map((p) => {
                            const selected = Math.abs(speed - p.val) < 0.01;
                            return (
                              <button
                                key={p.val}
                                type="button"
                                onClick={() => {
                                  setSpeed(p.val);
                                  setPaceFlow(p.flow);
                                }}
                                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border transition-colors cursor-pointer ${
                                  selected
                                    ? isDark
                                      ? 'bg-amber-500 text-slate-950 border-amber-500'
                                      : 'bg-slate-900 text-white border-slate-900'
                                    : isDark
                                    ? 'bg-zinc-900/80 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                                    : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                {p.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-semibold">পিচ (Pitch)</span>
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                              isDark ? 'bg-cyan-500/15 text-cyan-300' : 'bg-cyan-100 text-cyan-800'
                            }`}
                          >
                            {pitchBadge}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-6}
                          max={6}
                          step={1}
                          value={pitch}
                          onChange={(e) => setPitch(parseInt(e.target.value, 10))}
                          className="studio-slider"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-semibold">শক্তি (Energy)</span>
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                              isDark ? 'bg-emerald-500/15 text-emerald-300' : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {energyBadge}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={energy}
                          onChange={(e) => setEnergy(parseInt(e.target.value, 10))}
                          className="studio-slider"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-semibold">অভিব্যক্তি (Expression)</span>
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                              isDark ? 'bg-violet-500/15 text-violet-300' : 'bg-violet-100 text-violet-800'
                            }`}
                          >
                            {exprBadge}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={expr}
                          onChange={(e) => setExpr(parseInt(e.target.value, 10))}
                          className="studio-slider"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'upload' && (
                  <div className="text-center py-2 space-y-3">
                    <p className={`text-xs sm:text-sm ${isDark ? 'text-zinc-300' : 'text-slate-600'}`}>
                      বাংলা স্ক্রিপ্টের টেক্সট ফাইল (.txt) আপলোড করুন। অডিও থেকে ভয়েস ক্লোন করতে উপরের{' '}
                      <span className="font-semibold">ভয়েস ক্লোন</span> মোড বেছে নিন।
                    </p>
                    <label className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer transition-all shadow-sm">
                      <Upload className="w-4 h-4" />
                      <span>স্ক্রিপ্ট ফাইল (.txt) দিন</span>
                      <input
                        type="file"
                        accept=".txt,text/plain"
                        className="hidden"
                        onChange={handleScriptFileUpload}
                      />
                    </label>
                    {uploadStatusText && (
                      <p className={`text-xs font-medium ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>
                        {uploadStatusText}
                      </p>
                    )}
                  </div>
                )}

                {activeTab === 'link' && (
                  <div className="space-y-2.5 py-1">
                    <p className={`text-xs sm:text-sm ${isDark ? 'text-zinc-300' : 'text-slate-600'}`}>
                      যেকোনো টপিক বা ওয়েব লিঙ্ক দিন, AI বাংলা ভয়েসওভার স্ক্রিপ্ট লিখে দেবে।
                    </p>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={linkTopicInput}
                        onChange={(e) => setLinkTopicInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void generateScriptFromLink();
                          }
                        }}
                        placeholder="যেমন: পিরামিডের গোপন রহস্য বা যেকোনো ওয়েব লিঙ্ক..."
                        className={`flex-1 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/20 ${inputCls}`}
                      />
                      <button
                        type="button"
                        onClick={generateScriptFromLink}
                        disabled={isGeneratingFromTopic}
                        className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-semibold text-xs sm:text-sm shrink-0 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                      >
                        {isGeneratingFromTopic ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>তৈরি হচ্ছে...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>স্ক্রিপ্ট তৈরি করুন</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className={`rounded-2xl border p-4 ${subtleCardCls}`}>
              <VoiceCloneSection
                embedded
                isDark={isDark}
                isAnalyzing={isAnalyzingClone}
                activeProfile={activeCloneProfile}
                voiceLabelForId={getVoiceLabelForId}
                onAnalyzeAudio={analyzeVoiceSampleForCloning}
                onReplicateAudio={handleReplicateVoiceSample}
                onCancelAnalyze={handleCancelAnalyze}
                onClearProfile={handleClearCloneProfile}
                onError={(msg) => showBanner(msg, 'warn')}
              />
            </div>
          )}

          {/* Status Banner */}
          {statusBanner && (
            <div className={`px-4 py-3 rounded-xl border text-xs sm:text-sm flex items-start justify-between gap-2 ${bannerCls}`}>
              <span className="leading-relaxed">{statusBanner.text}</span>
              <button
                type="button"
                onClick={() => setStatusBanner(null)}
                aria-label="Close message"
                className="opacity-70 hover:opacity-100 shrink-0 cursor-pointer mt-0.5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Grounded Sources */}
          {topicSources.length > 0 && (
            <div className={`px-4 py-3 rounded-xl border text-xs space-y-1.5 ${subtleCardCls}`}>
              <div className="font-semibold">তথ্যসূত্র (Sources):</div>
              <div className="flex flex-wrap gap-2">
                {topicSources.slice(0, 4).map((src) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center gap-1 hover:underline font-medium ${
                      isDark ? 'text-sky-400' : 'text-sky-700'
                    }`}
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span className="truncate max-w-[220px]">{src.title || src.url}</span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: API Key Setup, Playback Deck & Recent History */}
        <div className="lg:col-span-5 space-y-5">
          {/* USER GEMINI API KEY CARD */}
          <div className={`rounded-3xl border backdrop-blur-2xl p-4 sm:p-5 space-y-3 ${cardCls}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                    isDark ? 'bg-amber-500/15 text-amber-400' : 'bg-amber-100 text-amber-700'
                  }`}
                >
                  <KeyRound className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-sm font-bold leading-tight">নিজের Gemini API Key</h3>
                  <p className={`text-[11px] ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                    আপনার ব্রাউজারেই লোকালি সংরক্ষিত থাকে
                  </p>
                </div>
              </div>
              {userApiKey.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setUserApiKey('');
                    onNotify?.('Saved API key cleared from this browser');
                  }}
                  title="API Key মুছুন"
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    isDark
                      ? 'text-zinc-400 hover:text-rose-400 hover:bg-rose-950/40'
                      : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                  }`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="relative">
              <input
                ref={apiKeyInputRef}
                type={showApiKey ? 'text' : 'password'}
                value={userApiKey}
                onChange={(e) => setUserApiKey(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                placeholder="AIza... আপনার Gemini API Key এখানে বসান"
                className={`w-full rounded-xl border px-3.5 py-2.5 pr-10 text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-amber-500/25 ${inputCls}`}
              />
              <button
                type="button"
                onClick={() => setShowApiKey((v) => !v)}
                aria-label={showApiKey ? 'Hide API key' : 'Show API key'}
                className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md cursor-pointer ${
                  isDark ? 'text-zinc-400 hover:text-white' : 'text-slate-400 hover:text-slate-700'
                }`}
              >
                {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {/* Direct Link to Google AI Studio API Key Page */}
            <a
              href={AI_STUDIO_KEY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 transition-all group ${
                isDark
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20'
                  : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span className="truncate">Google AI Studio থেকে ফ্রি API Key তৈরি করুন</span>
              </span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" />
            </a>
          </div>

          {/* PLAYBACK & EXPORT DECK */}
          <div className={`rounded-3xl border backdrop-blur-2xl p-4 sm:p-5 space-y-4 ${cardCls}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                    isPlaying
                      ? 'bg-emerald-500 animate-pulse'
                      : hasAudio
                      ? 'bg-amber-500'
                      : isDark
                      ? 'bg-zinc-600'
                      : 'bg-slate-300'
                  }`}
                />
                <span className="text-xs font-semibold truncate">
                  {hasAudio
                    ? activeVoiceMeta
                    : voiceMode === 'clone'
                    ? activeCloneProfile
                      ? `ক্লোন প্রস্তুত • ${activeCloneProfile.sourceLabel}`
                      : 'ভয়েস ক্লোন মোড (অডিও দিন)'
                    : 'প্রিসেট ভয়েস মোড প্রস্তুত'}
                </span>
              </div>
              <span className={`text-xs font-mono shrink-0 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                {durationLabel}
              </span>
            </div>

            {/* Waveform Canvas Box */}
            <div
              className={`rounded-2xl border p-3 h-24 flex items-center justify-center relative overflow-hidden ${
                isDark
                  ? 'bg-zinc-950/80 border-zinc-800'
                  : 'bg-slate-900 border-slate-800'
              }`}
            >
              {hasAudio ? (
                <canvas ref={canvasRef} className="w-full h-16 block" />
              ) : (
                <div className="flex items-center gap-1.5 opacity-45">
                  {[16, 28, 40, 22, 46, 30, 18, 36, 26, 44, 20, 32].map((h, i) => (
                    <span
                      key={i}
                      style={{ height: `${h}px` }}
                      className="w-1.5 rounded-full bg-gradient-to-t from-emerald-500 to-amber-400"
                    />
                  ))}
                </div>
              )}
            </div>

            {hasAudio && (
              <div className="flex items-center justify-between text-[11px]">
                <span className={isDark ? 'text-zinc-400' : 'text-slate-500'}>
                  পিচ-অক্ষুণ্ণ স্পিড ও টিউনিং সক্রিয় ({speedBadge})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (rawBufferRef.current) void playDecodedBuffer(rawBufferRef.current, generatedSpeedRef.current);
                  }}
                  className={`font-semibold hover:underline cursor-pointer ${
                    isDark ? 'text-emerald-400' : 'text-emerald-600'
                  }`}
                >
                  আবার শুনুন
                </button>
              </div>
            )}

            {/* Main Action Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={isGenerating}
                onClick={() => void handlePlayOrGenerate()}
                className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 disabled:opacity-65 text-slate-950 font-bold text-sm shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>তৈরি হচ্ছে...</span>
                  </>
                ) : isPlaying ? (
                  <>
                    <Square className="w-4 h-4 fill-current" />
                    <span>থামুন</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    <span>
                      {voiceMode === 'clone'
                        ? isSignatureSynced
                          ? 'প্লে করুন'
                          : 'ক্লোন ভয়েস তৈরি করুন'
                        : isSignatureSynced
                        ? 'প্লে করুন'
                        : hasAudio
                        ? 'নতুন সেটিংসে তৈরি করুন'
                        : 'ভয়েস তৈরি করুন'}
                    </span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={!hasAudio}
                onClick={() => void downloadProcessedWav()}
                className={`w-full py-3 px-4 rounded-2xl font-bold text-sm border flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  isDark
                    ? 'bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-amber-300'
                    : 'bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-900'
                }`}
              >
                <Download className="w-4 h-4" />
                <span>সেভ (.wav)</span>
              </button>
            </div>
          </div>

          {/* RECENT HISTORY */}
          {history.length > 0 && (
            <div className={`rounded-3xl border backdrop-blur-2xl p-4 sm:p-5 space-y-3 ${cardCls}`}>
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider opacity-75">
                  সাম্প্রতিক ভয়েস ওভার ({toBanglaDigits(history.length)})
                </h3>
                <button
                  type="button"
                  onClick={() => setHistory([])}
                  className={`text-xs font-semibold hover:underline cursor-pointer ${
                    isDark ? 'text-rose-400' : 'text-rose-600'
                  }`}
                >
                  সব মুছুন
                </button>
              </div>
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-2.5 flex items-center justify-between gap-2.5 ${subtleCardCls}`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold truncate">{item.script}</div>
                      <div className={`text-[11px] truncate ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                        {item.emotionLabel.split('(')[0].trim()} • {item.voiceName}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void playHistoryItem(item)}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-400 text-xs font-semibold shrink-0 inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>শুনুন</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
