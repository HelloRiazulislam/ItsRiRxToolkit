import React, { useMemo, useRef, useState } from 'react';
import {
  AlignLeft,
  Check,
  ClipboardPaste,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  List,
  Loader2,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

type SummarizeMode = 'paragraph' | 'bullets' | 'custom';
type OutputLanguage = 'auto' | 'bn' | 'en';

interface SummarizeResponse {
  summary: string;
  bullets: string[];
  keywords: string[];
  takeaway: string;
}

interface SummaryHistoryItem {
  id: string;
  mode: SummarizeMode;
  length: number;
  outputLanguage: OutputLanguage;
  sourceText: string;
  result: SummarizeResponse;
  sourceWords: number;
  summaryWords: number;
  createdAt: string;
}

interface AiSummarizerStudioProps {
  onNotify?: (msg: string) => void;
  isDark?: boolean;
}

const API_KEY_STORAGE = 'rirx_user_gemini_api_key';
const AI_STUDIO_KEY_URL = 'https://aistudio.google.com/app/apikey';

const LENGTH_LABELS: Record<number, { title: string; short: string }> = {
  1: { title: 'খুব সংক্ষিপ্ত (Short)', short: 'সংক্ষিপ্ত' },
  2: { title: 'মাঝারি (Balanced)', short: 'মাঝারি' },
  3: { title: 'বিস্তারিত (Detailed)', short: 'বিস্তারিত' },
  4: { title: 'পূর্ণাঙ্গ (Comprehensive)', short: 'পূর্ণাঙ্গ' },
};

const SAMPLE_TEXTS: { id: string; label: string; text: string }[] = [
  {
    id: 'bn-ai',
    label: 'বাংলা আর্টিকেল (AI ও শিক্ষা)',
    text: `কৃত্রিম বুদ্ধিমত্তা বা আর্টিফিশিয়াল ইন্টেলিজেন্স (AI) বর্তমানে বিশ্বের শিক্ষাব্যবস্থা ও কর্মক্ষেত্রকে দ্রুত বদলে দিচ্ছে। একসময় শিক্ষার্থীরা তথ্য খোঁজার জন্য কেবল পাঠ্যবই ও লাইব্রেরির ওপর নির্ভর করত, কিন্তু এখন স্মার্ট এআই টুলসের মাধ্যমে যেকোনো জটিল বিষয় কয়েক সেকেন্ডের মধ্যে সহজ ভাষায় বুঝে নেওয়া সম্ভব হচ্ছে। গবেষণাপত্র বিশ্লেষণ, ভাষা অনুবাদ, কোডিং শেখা এবং বড় প্রবন্ধের সারসংক্ষেপ তৈরিতে এআই এখন ব্যক্তিগত শিক্ষকের মতো ভূমিকা পালন করছে।\n\nতবে বিশেষজ্ঞরা মনে করেন, এআই প্রযুক্তির অতিরিক্ত নির্ভরতা শিক্ষার্থীদের মৌলিক চিন্তাভাবনা ও সৃজনশীল লেখার দক্ষতাকে দুর্বল করে দিতে পারে। তাই শিক্ষা প্রতিষ্ঠানগুলোতে এআই-কে নিষিদ্ধ না করে বরং কীভাবে দায়িত্বশীল ও নৈতিকভাবে এই প্রযুক্তি ব্যবহার করে শেখার মান বাড়ানো যায়, সেদিকে গুরুত্ব দেওয়া হচ্ছে। সঠিক নির্দেশনা ও সমালোচনামূলক বিশ্লেষণের মাধ্যমে এআই ভবিষ্যতের দক্ষ জনশক্তি তৈরিতে অন্যতম প্রধান হাতিয়ার হয়ে উঠতে পারে।`,
  },
  {
    id: 'en-remote',
    label: 'English Article (Remote Work)',
    text: `Over the past five years, hybrid and remote work models have evolved from emergency measures into permanent organizational strategies across the global technology and service sectors. Companies that embrace asynchronous communication tools, clear outcome-based performance metrics, and flexible schedules consistently report stronger employee retention and wider access to international talent pools. Workers, meanwhile, save substantial commuting hours each week, allowing better focus during deep-work blocks and improved work-life balance.\n\nNevertheless, distributed teams still face notable challenges around spontaneous collaboration, onboarding junior team members, and preventing digital burnout when boundaries between home and office blur. Progressive leaders address these gaps by scheduling intentional in-person retreats twice a year, establishing documented knowledge bases, and encouraging strict focus hours free from unnecessary status meetings. Ultimately, the most resilient organizations are not simply replicating physical office habits online—they are redesigning workflows from the ground up for clarity, trust, and measurable results.`,
  },
];

const CUSTOM_PRESETS = [
  'সহজ ভাষায় (ELI5)',
  'পরীক্ষার জন্য মূল পয়েন্ট',
  'সুবিধা ও অসুবিধা (Pros & Cons)',
  'করণীয় ও অ্যাকশন আইটেম',
];

const STOPWORDS = new Set([
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'had', 'her', 'was', 'one',
  'our', 'out', 'day', 'get', 'has', 'him', 'his', 'how', 'man', 'new', 'now', 'old', 'see',
  'two', 'way', 'who', 'did', 'its', 'let', 'put', 'say', 'she', 'too', 'use', 'with', 'that',
  'this', 'from', 'they', 'have', 'been', 'will', 'more', 'when', 'make', 'like', 'time', 'just',
  'know', 'take', 'into', 'year', 'your', 'some', 'them', 'than', 'then', 'look', 'only', 'come',
  'over', 'also', 'back', 'work', 'well', 'even', 'want', 'because', 'these', 'most', 'still',
  'which', 'their', 'about', 'there', 'would', 'could', 'other', 'while', 'where', 'such', 'those',
  'এখন', 'এবং', 'কিন্তু', 'তবে', 'তাই', 'জন্য', 'থেক', 'থেকে', 'করে', 'করা', 'হয়ে', 'হয়', 'হচ্ছে',
  'ছিল', 'আছে', 'নয়', 'কোনো', 'কিছু', 'একটি', 'এই', 'সেই', 'তার', 'তাদের', 'আমাদের', 'আপনার',
  'মাধ্যমে', 'ওপর', 'মধ্যে', 'নিয়ে', 'দিয়ে', 'সাথে', 'পারে', 'যায়', 'হবে', 'যেন', 'অন্যতম',
]);

function countWords(text: string): number {
  const clean = text.trim();
  if (!clean) return 0;
  return clean.split(/\s+/).filter(Boolean).length;
}

function countSentences(text: string): number {
  const clean = text.trim();
  if (!clean) return 0;
  return clean.split(/[।.!?]+/).filter((s) => s.trim().length > 0).length;
}

function extractClientKeywords(text: string): string[] {
  const tokens = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w) && !/^\d+$/.test(w));

  const freq = new Map<string, number>();
  for (const token of tokens) {
    freq.set(token, (freq.get(token) || 0) + 1);
  }

  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 7)
    .map(([word]) => word);
}

export const AiSummarizerStudio: React.FC<AiSummarizerStudioProps> = ({
  onNotify,
  isDark = false,
}) => {
  const [sourceText, setSourceText] = useState<string>('');
  const [mode, setMode] = useState<SummarizeMode>('paragraph');
  const [lengthLevel, setLengthLevel] = useState<number>(2);
  const [outputLanguage, setOutputLanguage] = useState<OutputLanguage>('auto');
  const [customInstruction, setCustomInstruction] = useState<string>('');
  const [focusKeywords, setFocusKeywords] = useState<string[]>([]);
  const [customKeywordInput, setCustomKeywordInput] = useState<string>('');

  const [result, setResult] = useState<SummarizeResponse | null>(null);
  const [isSummarizing, setIsSummarizing] = useState<boolean>(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [copiedOutput, setCopiedOutput] = useState<boolean>(false);
  const [history, setHistory] = useState<SummaryHistoryItem[]>([]);
  const [userApiKey, setUserApiKey] = useState<string>(() => {
    try {
      return localStorage.getItem(API_KEY_STORAGE) || '';
    } catch {
      return '';
    }
  });
  const [showApiKeyBox, setShowApiKeyBox] = useState<boolean>(false);
  const [revealApiKey, setRevealApiKey] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleApiKeyChange = (val: string) => {
    setUserApiKey(val);
    try {
      const trimmed = val.trim();
      if (trimmed) {
        localStorage.setItem(API_KEY_STORAGE, trimmed);
      } else {
        localStorage.removeItem(API_KEY_STORAGE);
      }
    } catch {
      // Ignore storage errors
    }
  };

  const sourceWords = useMemo(() => countWords(sourceText), [sourceText]);
  const sourceChars = sourceText.length;
  const sourceSentences = useMemo(() => countSentences(sourceText), [sourceText]);
  const readingMinutes = Math.max(1, Math.ceil(sourceWords / 200));

  const suggestedKeywords = useMemo(() => {
    const aiKeys = result?.keywords || [];
    const localKeys = sourceWords >= 8 ? extractClientKeywords(sourceText) : [];
    const merged: string[] = [];
    const seen = new Set<string>();
    for (const kw of [...aiKeys, ...focusKeywords, ...localKeys]) {
      const clean = kw.trim();
      const lower = clean.toLowerCase();
      if (clean && !seen.has(lower)) {
        seen.add(lower);
        merged.push(clean);
      }
      if (merged.length >= 10) break;
    }
    return merged;
  }, [result?.keywords, focusKeywords, sourceText, sourceWords]);

  const formattedOutputText = useMemo(() => {
    if (!result) return '';
    if (mode === 'bullets' && result.bullets.length > 0) {
      return result.bullets.map((b) => `• ${b}`).join('\n');
    }
    if (mode === 'custom' && result.bullets.length > 0 && !result.summary) {
      return result.bullets.map((b) => `• ${b}`).join('\n');
    }
    return result.summary;
  }, [result, mode]);

  const summaryWords = useMemo(() => {
    if (!result) return 0;
    if (mode === 'bullets' && result.bullets.length > 0) {
      return countWords(result.bullets.join(' '));
    }
    return countWords(result.summary);
  }, [result, mode]);

  const reductionPercent = useMemo(() => {
    if (!result || sourceWords <= 0 || summaryWords <= 0) return 0;
    return Math.max(0, Math.min(99, Math.round(((sourceWords - summaryWords) / sourceWords) * 100)));
  }, [result, sourceWords, summaryWords]);

  const toggleKeyword = (kw: string) => {
    setFocusKeywords((prev) => {
      const exists = prev.some((k) => k.toLowerCase() === kw.toLowerCase());
      if (exists) {
        return prev.filter((k) => k.toLowerCase() !== kw.toLowerCase());
      }
      if (prev.length >= 8) {
        onNotify?.('সর্বোচ্চ ৮টি ফোকাস কীওয়ার্ড সিলেক্ট করা যাবে।');
        return prev;
      }
      return [...prev, kw];
    });
  };

  const handleAddCustomKeyword = () => {
    const clean = customKeywordInput.trim();
    if (!clean) return;
    if (!focusKeywords.some((k) => k.toLowerCase() === clean.toLowerCase())) {
      if (focusKeywords.length >= 8) {
        onNotify?.('সর্বোচ্চ ৮টি ফোকাস কীওয়ার্ড যোগ করা যাবে।');
        return;
      }
      setFocusKeywords((prev) => [...prev, clean]);
    }
    setCustomKeywordInput('');
  };

  const handlePasteClipboard = async () => {
    try {
      const clipText = await navigator.clipboard.readText();
      if (clipText) {
        setSourceText(clipText.slice(0, 24000));
        setErrorBanner(null);
      } else {
        setErrorBanner('ক্লিপবোর্ডে কোনো টেক্সট পাওয়া যায়নি।');
      }
    } catch {
      setErrorBanner('ব্রাউজার থেকে সরাসরি পেস্ট করার অনুমতি নেই—বক্সে Ctrl+V দিয়ে পেস্ট করুন।');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setErrorBanner('ফাইলটি অনেক বড়। অনুগ্রহ করে ২ এমবির কম .txt বা .md ফাইল দিন।');
      return;
    }
    try {
      const text = await file.text();
      setSourceText(text.slice(0, 24000));
      setErrorBanner(null);
      onNotify?.(`Loaded "${file.name}"`);
    } catch {
      setErrorBanner('ফাইলটি পড়া যায়নি। অনুগ্রহ করে UTF-8 টেক্সট ফাইল দিন।');
    }
  };

  const runSummarize = async (overrideKeywords?: string[]) => {
    const trimmed = sourceText.trim();
    if (trimmed.length < 30) {
      setErrorBanner('সারসংক্ষেপ তৈরি করতে অন্তত ৩০ অক্ষরের টেক্সট দিন বা নমুনা টেক্সট লোড করুন।');
      return;
    }

    setIsSummarizing(true);
    setErrorBanner(null);

    const activeKeys = overrideKeywords ?? focusKeywords;
    const trimmedKey = userApiKey.trim();

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (trimmedKey) {
      headers['X-Gemini-Api-Key'] = trimmedKey;
    }

    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 35_000);
      const response = await fetch('/api/ai/summarize', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          text: trimmed.slice(0, 24000),
          mode,
          length: lengthLevel,
          outputLanguage,
          focusKeywords: activeKeys,
          customInstruction: mode === 'custom' ? customInstruction.trim() : '',
        }),
        signal: controller.signal,
      });
      window.clearTimeout(timer);

      const data = (await response.json().catch(() => ({}))) as Partial<SummarizeResponse> & {
        error?: string;
      };

      if (!response.ok) {
        if (response.status === 401 || response.status === 403 || response.status === 429) {
          setShowApiKeyBox(true);
        }
        throw new Error(data.error || `সার্ভার ত্রুটি (${response.status})`);
      }

      const cleanResult: SummarizeResponse = {
        summary: data.summary || '',
        bullets: Array.isArray(data.bullets) ? data.bullets : [],
        keywords: Array.isArray(data.keywords) ? data.keywords : [],
        takeaway: data.takeaway || '',
      };

      setResult(cleanResult);
      const outWords =
        mode === 'bullets' && cleanResult.bullets.length > 0
          ? countWords(cleanResult.bullets.join(' '))
          : countWords(cleanResult.summary);

      setHistory((prev) =>
        [
          {
            id: `${Date.now()}`,
            mode,
            length: lengthLevel,
            outputLanguage,
            sourceText: trimmed,
            result: cleanResult,
            sourceWords: countWords(trimmed),
            summaryWords: outWords,
            createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
          ...prev,
        ].slice(0, 5)
      );
      onNotify?.('Summary generated!');
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        setErrorBanner('সার্ভার থেকে উত্তর আসতে বেশি সময় লাগছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
      } else {
        setErrorBanner(
          err instanceof Error ? err.message : 'সামারাইজ করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।'
        );
      }
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleCopySummary = async () => {
    if (!result) return;
    const textParts: string[] = [];
    if (mode === 'bullets' && result.bullets.length > 0) {
      textParts.push(result.bullets.map((b) => `• ${b}`).join('\n'));
    } else if (mode === 'custom') {
      if (result.summary) textParts.push(result.summary);
      if (result.bullets.length > 0) {
        textParts.push(result.bullets.map((b) => `• ${b}`).join('\n'));
      }
    } else {
      textParts.push(result.summary);
    }
    if (result.takeaway) {
      textParts.push(`\nKey Takeaway: ${result.takeaway}`);
    }

    try {
      await navigator.clipboard.writeText(textParts.join('\n\n'));
      setCopiedOutput(true);
      onNotify?.('Summary copied to clipboard!');
      window.setTimeout(() => setCopiedOutput(false), 2000);
    } catch {
      setErrorBanner('ক্লিপবোর্ডে কপি করা যায়নি।');
    }
  };

  const handleDownloadSummary = () => {
    if (!result) return;
    const lines: string[] = [
      `Mode: ${mode.toUpperCase()} | Length: ${LENGTH_LABELS[lengthLevel]?.short || 'Medium'}`,
      `Stats: ${sourceWords} words -> ${summaryWords} words (${reductionPercent}% shorter)`,
      '',
    ];
    if (result.takeaway) {
      lines.push(`Key Takeaway: ${result.takeaway}`, '');
    }
    if (mode === 'bullets' && result.bullets.length > 0) {
      lines.push(...result.bullets.map((b) => `• ${b}`));
    } else {
      if (result.summary) lines.push(result.summary);
      if (result.bullets.length > 0) {
        lines.push('', 'Key Points:', ...result.bullets.map((b) => `• ${b}`));
      }
    }
    if (result.keywords.length > 0) {
      lines.push('', `Keywords: ${result.keywords.join(', ')}`);
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ai-summary-${Date.now()}.txt`;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    onNotify?.('Exported summary (.txt)');
  };

  const handleResetAll = () => {
    setSourceText('');
    setResult(null);
    setFocusKeywords([]);
    setCustomInstruction('');
    setErrorBanner(null);
  };

  const surfaceCls = isDark
    ? 'bg-zinc-900/75 border-zinc-800/90 text-zinc-100 shadow-[0_12px_40px_rgba(0,0,0,0.35)]'
    : 'bg-white/90 border-slate-200/90 text-slate-900 shadow-[0_12px_36px_rgba(15,23,42,0.05)]';

  const subtleBorderCls = isDark ? 'border-zinc-800' : 'border-slate-200/90';

  const mutedTextCls = isDark ? 'text-zinc-400' : 'text-slate-500';

  return (
    <div className="space-y-4">
      {/* Unified QuillBot-style Summarizer Workbench */}
      <div className={`rounded-3xl border backdrop-blur-2xl overflow-hidden ${surfaceCls}`}>
        {/* Top Controls Ribbon: Modes, Length Slider & Output Language */}
        <div className={`p-4 sm:px-6 border-b space-y-4 ${subtleBorderCls}`}>
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            {/* Left: Tool Title & Mode Switcher */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2.5 mr-2">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-500 flex items-center justify-center text-white shadow-sm shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold tracking-tight leading-tight">
                    AI Summarizer
                  </h2>
                  <p className={`text-xs ${mutedTextCls}`}>
                    প্যারাগ্রাফ, বুলেট ও কীওয়ার্ড ফোকাস সামারি
                  </p>
                </div>
              </div>

              {/* Mode Segmented Control */}
              <div
                role="tablist"
                aria-label="Summary Format Mode"
                className={`inline-flex items-center p-1 rounded-xl border ${
                  isDark ? 'bg-zinc-950/70 border-zinc-800' : 'bg-slate-100 border-slate-200'
                }`}
              >
                {(
                  [
                    { id: 'paragraph', label: 'Paragraph', icon: AlignLeft },
                    { id: 'bullets', label: 'Bullet Points', icon: List },
                    { id: 'custom', label: 'Custom', icon: SlidersHorizontal },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = mode === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setMode(item.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                        active
                          ? isDark
                            ? 'bg-emerald-500 text-slate-950 shadow-sm'
                            : 'bg-white text-emerald-700 shadow-sm'
                          : isDark
                          ? 'text-zinc-400 hover:text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right: QuillBot Length Slider + Language */}
            <div className="flex flex-wrap items-center gap-4 sm:gap-5">
              {/* Summary Length Slider */}
              <div className="flex items-center gap-3 min-w-[230px]">
                <span className={`text-xs font-semibold whitespace-nowrap ${mutedTextCls}`}>
                  দৈর্ঘ্য:
                </span>
                <span className="text-[11px] font-medium whitespace-nowrap">Short</span>
                <input
                  type="range"
                  min={1}
                  max={4}
                  step={1}
                  value={lengthLevel}
                  aria-label="Summary length"
                  onChange={(e) => setLengthLevel(parseInt(e.target.value, 10))}
                  className="w-24 sm:w-28 accent-emerald-500 cursor-pointer"
                />
                <span className="text-[11px] font-medium whitespace-nowrap">Long</span>
                <span
                  className={`text-xs font-bold tabular-nums whitespace-nowrap ${
                    isDark ? 'text-emerald-400' : 'text-emerald-700'
                  }`}
                >
                  · {LENGTH_LABELS[lengthLevel]?.short}
                </span>
              </div>

              {/* Output Language Segmented Control */}
              <div
                className={`inline-flex items-center p-1 rounded-xl border ${
                  isDark ? 'bg-zinc-950/70 border-zinc-800' : 'bg-slate-100 border-slate-200'
                }`}
              >
                {(
                  [
                    { id: 'auto', label: 'Auto' },
                    { id: 'bn', label: 'বাংলা' },
                    { id: 'en', label: 'English' },
                  ] as const
                ).map((lang) => {
                  const active = outputLanguage === lang.id;
                  return (
                    <button
                      key={lang.id}
                      type="button"
                      onClick={() => setOutputLanguage(lang.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                        active
                          ? isDark
                            ? 'bg-zinc-800 text-white shadow-sm'
                            : 'bg-white text-slate-900 shadow-sm'
                          : isDark
                          ? 'text-zinc-400 hover:text-zinc-200'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {lang.label}
                    </button>
                  );
                })}
              </div>

              {/* Optional User Gemini API Key Toggle */}
              <button
                type="button"
                onClick={() => setShowApiKeyBox((prev) => !prev)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  userApiKey.trim()
                    ? isDark
                      ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300'
                      : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : isDark
                    ? 'border-zinc-800 bg-zinc-950/60 text-zinc-300 hover:border-zinc-700'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5 shrink-0" />
                <span>{userApiKey.trim() ? 'API Key যুক্ত আছে' : 'API Key বসান'}</span>
              </button>
            </div>
          </div>

          {/* Collapsible Optional User Gemini API Key Bar */}
          {showApiKeyBox && (
            <div
              className={`rounded-2xl border p-3.5 flex flex-col sm:flex-row sm:items-center gap-3 ${
                isDark
                  ? 'bg-zinc-950/80 border-zinc-800'
                  : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-emerald-500" />
                    <span>নিজস্ব Gemini API Key (ঐচ্ছিক — প্রয়োজনে ব্যবহার করুন)</span>
                  </span>
                  <a
                    href={AI_STUDIO_KEY_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`text-[11px] font-semibold inline-flex items-center gap-1 hover:underline ${
                      isDark ? 'text-emerald-400' : 'text-emerald-700'
                    }`}
                  >
                    <span>ফ্রি API Key নিন</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type={revealApiKey ? 'text' : 'password'}
                      value={userApiKey}
                      onChange={(e) => handleApiKeyChange(e.target.value)}
                      placeholder="AIzaSy... (সব AI টুলের জন্য ব্রাউজারে সেভ থাকবে)"
                      autoComplete="off"
                      spellCheck={false}
                      className={`w-full rounded-xl border px-3 py-2 pr-9 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/25 ${
                        isDark
                          ? 'bg-zinc-900 border-zinc-700 text-zinc-100 placeholder-zinc-500'
                          : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setRevealApiKey((r) => !r)}
                      aria-label="Toggle key visibility"
                      className={`absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer ${mutedTextCls}`}
                    >
                      {revealApiKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  {userApiKey && (
                    <button
                      type="button"
                      onClick={() => handleApiKeyChange('')}
                      className="px-2.5 py-2 rounded-xl border border-rose-300/60 text-rose-500 text-xs font-semibold hover:bg-rose-500/10 cursor-pointer shrink-0"
                    >
                      মুছুন
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Optional Custom Prompt Row when Custom mode is active */}
          {mode === 'custom' && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
              <input
                type="text"
                value={customInstruction}
                onChange={(e) => setCustomInstruction(e.target.value)}
                maxLength={300}
                placeholder="কিভাবে সামারি করতে চান লিখুন (যেমন: সহজ ভাষায় পয়েন্ট আকারে, অথবা পরীক্ষার প্রস্তুতির জন্য)..."
                className={`flex-1 rounded-xl border px-3.5 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 ${
                  isDark
                    ? 'bg-zinc-950/70 border-zinc-800 text-zinc-100 placeholder-zinc-500'
                    : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400'
                }`}
              />
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {CUSTOM_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setCustomInstruction(preset)}
                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      customInstruction === preset
                        ? 'bg-emerald-500 text-slate-950 border-emerald-500 font-semibold'
                        : isDark
                        ? 'bg-zinc-950/60 border-zinc-800 text-zinc-300 hover:border-emerald-500/50'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-emerald-400'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Main Split Two-Column Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/80 dark:divide-zinc-800">
          {/* LEFT PANE: Original Text Input */}
          <div className="flex flex-col">
            {/* Pane Toolbar */}
            <div className={`px-4 sm:px-5 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 ${subtleBorderCls}`}>
              <span className={`text-xs font-semibold ${mutedTextCls}`}>
                মূল টেক্সট (Original Text)
              </span>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handlePasteClipboard()}
                  className={`px-2.5 py-1 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                    isDark
                      ? 'border-zinc-800 bg-zinc-950/60 text-zinc-300 hover:text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  <span>Paste</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className={`px-2.5 py-1 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                    isDark
                      ? 'border-zinc-800 bg-zinc-950/60 text-zinc-300 hover:text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload .txt</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.md,.csv,text/plain"
                  onChange={handleFileUpload}
                  className="hidden"
                />

                {SAMPLE_TEXTS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => {
                      setSourceText(sample.text);
                      setErrorBanner(null);
                    }}
                    className={`px-2.5 py-1 rounded-lg border text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      isDark
                        ? 'border-zinc-800 bg-zinc-950/60 text-emerald-400 hover:border-emerald-500/50'
                        : 'border-slate-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100'
                    }`}
                  >
                    {sample.id === 'bn-ai' ? 'বাংলা ডেমো' : 'English Demo'}
                  </button>
                ))}

                {sourceText && (
                  <button
                    type="button"
                    onClick={handleResetAll}
                    title="Clear all text"
                    className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                      isDark
                        ? 'text-zinc-400 hover:text-rose-400 hover:bg-rose-950/40'
                        : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Source Textarea */}
            <textarea
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              maxLength={24000}
              placeholder="এখানে আপনার বাংলা বা ইংরেজি আর্টিকেল, রচনা, নোট বা বড় যেকোনো টেক্সট পেস্ট করুন অথবা .txt ফাইল আপলোড করুন..."
              className={`w-full flex-1 min-h-[300px] lg:min-h-[360px] p-4 sm:p-5 text-[15px] leading-relaxed resize-none bg-transparent focus:outline-none ${
                isDark ? 'text-zinc-100 placeholder-zinc-500' : 'text-slate-800 placeholder-slate-400'
              }`}
            />

            {/* Left Footer Metadata + Primary Summarize CTA */}
            <div className={`px-4 sm:px-5 py-3 border-t flex flex-wrap items-center justify-between gap-3 ${subtleBorderCls}`}>
              <div className={`flex items-center gap-2 text-xs tabular-nums ${mutedTextCls}`}>
                <span>{sourceWords} শব্দ</span>
                <span aria-hidden="true">·</span>
                <span>{sourceSentences} বাক্য</span>
                <span aria-hidden="true">·</span>
                <span>{sourceChars}/২৪০০০</span>
                {sourceWords > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>~{readingMinutes} মি. পড়া</span>
                  </>
                )}
              </div>

              <button
                type="button"
                disabled={isSummarizing}
                onClick={() => void runSummarize()}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 disabled:opacity-60 text-slate-950 font-bold text-xs sm:text-sm shadow-md shadow-emerald-500/20 inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-all active:scale-95 cursor-pointer"
              >
                {isSummarizing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>সামারাইজ হচ্ছে...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>{result ? 'আবার সামারাইজ করুন' : 'Summarize করুন'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* RIGHT PANE: AI Summary Output */}
          <div className="flex flex-col">
            {/* Output Toolbar */}
            <div className={`px-4 sm:px-5 py-2.5 border-b flex items-center justify-between gap-2 ${subtleBorderCls}`}>
              <span className={`text-xs font-semibold ${mutedTextCls}`}>
                সারসংক্ষেপ ({mode === 'bullets' ? 'Bullet Points' : mode === 'custom' ? 'Custom Summary' : 'Paragraph'})
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={!result}
                  onClick={() => void handleCopySummary()}
                  className={`px-2.5 py-1 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors ${
                    isDark
                      ? 'border-zinc-800 bg-zinc-950/60 text-zinc-200 hover:border-emerald-500/50'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {copiedOutput ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      <span>কপি হয়েছে</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={!result}
                  onClick={handleDownloadSummary}
                  className={`px-2.5 py-1 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors ${
                    isDark
                      ? 'border-zinc-800 bg-zinc-950/60 text-zinc-200 hover:border-emerald-500/50'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export .txt</span>
                </button>
              </div>
            </div>

            {/* Summary Content Canvas */}
            <div className="flex-1 min-h-[300px] lg:min-h-[360px] p-4 sm:p-5 flex flex-col justify-between gap-4 overflow-y-auto">
              {isSummarizing ? (
                <div className="space-y-3 animate-pulse pt-2">
                  <div className={`h-4 rounded w-11/12 ${isDark ? 'bg-zinc-800' : 'bg-slate-200'}`} />
                  <div className={`h-4 rounded w-full ${isDark ? 'bg-zinc-800' : 'bg-slate-200'}`} />
                  <div className={`h-4 rounded w-5/6 ${isDark ? 'bg-zinc-800' : 'bg-slate-200'}`} />
                  <div className={`h-4 rounded w-4/6 ${isDark ? 'bg-zinc-800' : 'bg-slate-200'}`} />
                  <div className="pt-4 space-y-2.5">
                    <div className={`h-3.5 rounded w-3/4 ${isDark ? 'bg-zinc-800/70' : 'bg-slate-200/70'}`} />
                    <div className={`h-3.5 rounded w-2/3 ${isDark ? 'bg-zinc-800/70' : 'bg-slate-200/70'}`} />
                  </div>
                </div>
              ) : result ? (
                <>
                  <div className="space-y-4">
                    {mode === 'bullets' && result.bullets.length > 0 ? (
                      <ul className="space-y-2.5">
                        {result.bullets.map((bullet, idx) => (
                          <li key={idx} className="flex items-start gap-2.5 text-[15px] leading-relaxed">
                            <span
                              className={`text-xs font-mono font-bold tabular-nums mt-1.5 shrink-0 ${
                                isDark ? 'text-emerald-400' : 'text-emerald-600'
                              }`}
                            >
                              {String(idx + 1).padStart(2, '0')}.
                            </span>
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>
                    ) : mode === 'custom' ? (
                      <div className="space-y-3">
                        {result.summary && (
                          <p className="text-[15px] leading-relaxed whitespace-pre-line">
                            {result.summary}
                          </p>
                        )}
                        {result.bullets.length > 0 && (
                          <ul className="space-y-2 pt-2 border-t border-slate-200/70 dark:border-zinc-800">
                            {result.bullets.map((bullet, idx) => (
                              <li key={idx} className="flex items-start gap-2 text-sm leading-relaxed">
                                <span className="text-emerald-500 font-bold mt-0.5">•</span>
                                <span>{bullet}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ) : (
                      <p className="text-[15px] leading-relaxed whitespace-pre-line">
                        {formattedOutputText}
                      </p>
                    )}
                  </div>

                  {/* Key Takeaway Footer Note inside Output */}
                  {result.takeaway && (
                    <div className={`pt-3 border-t text-xs sm:text-sm space-y-1 ${subtleBorderCls}`}>
                      <div className={`text-[11px] font-bold uppercase tracking-wider ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>
                        মূল নির্যাস (Key Takeaway)
                      </div>
                      <p className={isDark ? 'text-zinc-300' : 'text-slate-700'}>
                        {result.takeaway}
                      </p>
                    </div>
                  )}
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-10 space-y-3">
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                      isDark ? 'bg-zinc-800/80 text-emerald-400' : 'bg-emerald-50 text-emerald-600'
                    }`}
                  >
                    <AlignLeft className="w-5 h-5" />
                  </div>
                  <div className="space-y-1 max-w-sm">
                    <h3 className="text-sm font-bold">আপনার সারসংক্ষেপ এখানে দেখা যাবে</h3>
                    <p className={`text-xs leading-relaxed ${mutedTextCls}`}>
                      বামপাশে যেকোনো বাংলা বা ইংরেজি লেখা দিন, উপরে Paragraph বা Bullet Points ও দৈর্ঘ্য বেছে নিয়ে Summarize বাটনে ক্লিক করুন।
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Right Footer Reduction Stats */}
            <div className={`px-4 sm:px-5 py-3 border-t flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums ${subtleBorderCls}`}>
              {result ? (
                <div className={`flex items-center gap-2 ${mutedTextCls}`}>
                  <span className={isDark ? 'text-zinc-200 font-semibold' : 'text-slate-800 font-semibold'}>
                    {summaryWords} শব্দ
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {sourceWords} → {summaryWords} শব্দ
                  </span>
                  {reductionPercent > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className={isDark ? 'text-emerald-400 font-semibold' : 'text-emerald-700 font-semibold'}>
                        {reductionPercent}% সংক্ষিপ্ত
                      </span>
                    </>
                  )}
                </div>
              ) : (
                <span className={mutedTextCls}>প্রস্তুত · দৈর্ঘ্য: {LENGTH_LABELS[lengthLevel]?.title}</span>
              )}

              {result && focusKeywords.length > 0 && (
                <span className={`text-[11px] ${mutedTextCls}`}>
                  ফোকাস: {focusKeywords.join(', ')}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* QuillBot Signature Focus Keywords Bar */}
        {(suggestedKeywords.length > 0 || focusKeywords.length > 0 || sourceWords >= 8) && (
          <div className={`px-4 sm:px-6 py-3.5 border-t space-y-2.5 ${subtleBorderCls}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-bold">ফোকাস কীওয়ার্ড নির্বাচন (Select Keywords):</span>
                <span className={mutedTextCls}>
                  যেসব শব্দের ওপর গুরুত্ব দিয়ে সামারি চান সেগুলোতে ক্লিক করুন
                </span>
              </div>

              {focusKeywords.length > 0 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void runSummarize(focusKeywords)}
                    disabled={isSummarizing || sourceText.trim().length < 30}
                    className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer disabled:opacity-50"
                  >
                    এই কীওয়ার্ডে রি-সামারাইজ করুন
                  </button>
                  <button
                    type="button"
                    onClick={() => setFocusKeywords([])}
                    className={`text-xs hover:underline cursor-pointer ${mutedTextCls}`}
                  >
                    রিসেট
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {suggestedKeywords.map((kw) => {
                const selected = focusKeywords.some((k) => k.toLowerCase() === kw.toLowerCase());
                return (
                  <button
                    key={kw}
                    type="button"
                    onClick={() => toggleKeyword(kw)}
                    className={`px-3 py-1 rounded-lg border text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                      selected
                        ? 'bg-emerald-500 text-slate-950 border-emerald-500 font-semibold'
                        : isDark
                        ? 'bg-zinc-950/60 border-zinc-800 text-zinc-300 hover:border-emerald-500/50'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-emerald-400'
                    }`}
                  >
                    {selected ? `✓ ${kw}` : kw}
                  </button>
                );
              })}

              {/* Add custom keyword inline */}
              <div className="inline-flex items-center gap-1 ml-1">
                <input
                  type="text"
                  value={customKeywordInput}
                  onChange={(e) => setCustomKeywordInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomKeyword();
                    }
                  }}
                  maxLength={32}
                  placeholder="+ কাস্টম কীওয়ার্ড"
                  className={`w-32 px-2.5 py-1 rounded-lg border text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500 ${
                    isDark
                      ? 'bg-zinc-950/70 border-zinc-800 text-zinc-200 placeholder-zinc-500'
                      : 'bg-white border-slate-200 text-slate-800 placeholder-slate-400'
                  }`}
                />
                {customKeywordInput.trim() && (
                  <button
                    type="button"
                    onClick={handleAddCustomKeyword}
                    aria-label="Add keyword"
                    className="p-1 rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Error Banner */}
      {errorBanner && (
        <div
          className={`px-4 py-3 rounded-2xl border text-xs sm:text-sm flex items-start justify-between gap-2 ${
            isDark
              ? 'bg-rose-950/60 border-rose-700/60 text-rose-300'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span className="leading-relaxed">{errorBanner}</span>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            aria-label="Dismiss error"
            className="opacity-70 hover:opacity-100 shrink-0 cursor-pointer mt-0.5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Recent Summaries History */}
      {history.length > 0 && (
        <div className={`rounded-3xl border backdrop-blur-2xl p-4 sm:p-5 space-y-3 ${surfaceCls}`}>
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider opacity-75">
              সাম্প্রতিক সারসংক্ষেপ ({history.length})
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

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {history.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSourceText(item.sourceText);
                  setMode(item.mode);
                  setLengthLevel(item.length);
                  setOutputLanguage(item.outputLanguage);
                  setResult(item.result);
                  setErrorBanner(null);
                }}
                className={`text-left rounded-2xl border p-3 space-y-1.5 transition-all cursor-pointer ${
                  isDark
                    ? 'bg-zinc-950/60 border-zinc-800 hover:border-emerald-500/50'
                    : 'bg-slate-50 border-slate-200 hover:border-emerald-400'
                }`}
              >
                <div className="text-xs font-semibold line-clamp-1">
                  {item.result.takeaway || item.result.summary || item.sourceText}
                </div>
                <div className={`text-[11px] tabular-nums flex items-center gap-1.5 ${mutedTextCls}`}>
                  <span>{item.mode === 'bullets' ? 'Bullets' : item.mode === 'custom' ? 'Custom' : 'Paragraph'}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {item.sourceWords}→{item.summaryWords} শব্দ
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{item.createdAt}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
