import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  Check,
  ChevronDown,
  ClipboardPaste,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Highlighter,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  Snowflake,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';

export type WritingSystem = 'paraphrase' | 'humanize';
export type ParaphraseMode =
  | 'standard'
  | 'fluency'
  | 'humanize'
  | 'formal'
  | 'academic'
  | 'simple'
  | 'shorten'
  | 'creative';
export type HumanizeMode = 'standard' | 'academic' | 'professional' | 'casual';
type OutputLanguage = 'en' | 'auto';

interface QuillWritingStudioProps {
  initialSystem?: WritingSystem;
  onNotify?: (msg: string) => void;
  isDark?: boolean;
}

interface RewriteHistoryItem {
  id: string;
  system: WritingSystem;
  mode: string;
  sourceText: string;
  outputText: string;
  notes: string[];
  createdAt: string;
}

interface DiffToken {
  text: string;
  changed: boolean;
}

const API_KEY_STORAGE = 'rirx_user_gemini_api_key';
const AI_STUDIO_KEY_URL = 'https://aistudio.google.com/app/apikey';

const PARAPHRASE_MODES: { id: ParaphraseMode; label: string; hint: string }[] = [
  { id: 'standard', label: 'Standard', hint: 'Balanced rewording that keeps your original meaning intact' },
  { id: 'fluency', label: 'Fluency', hint: 'Fixes grammar, awkward phrasing, and improves sentence flow' },
  { id: 'humanize', label: 'Humanize', hint: 'Removes robotic patterns for natural human readability' },
  { id: 'formal', label: 'Formal', hint: 'Polished, respectful tone for business and official writing' },
  { id: 'academic', label: 'Academic', hint: 'Scholarly, objective tone suited for research and essays' },
  { id: 'simple', label: 'Simple', hint: 'Simplifies complex words into plain, clear everyday English' },
  { id: 'shorten', label: 'Shorten', hint: 'Condenses wordy text while keeping all essential points' },
  { id: 'creative', label: 'Creative', hint: 'Expressive rewriting with fresh phrasing and lively rhythm' },
];

const HUMANIZE_MODES: { id: HumanizeMode; label: string; hint: string }[] = [
  { id: 'standard', label: 'Standard', hint: 'Natural everyday human tone suitable for blogs and articles' },
  { id: 'academic', label: 'Academic', hint: 'Authentic human scholarly voice without robotic textbook clichés' },
  { id: 'professional', label: 'Professional', hint: 'Clear, persuasive workplace prose written like an industry specialist' },
  { id: 'casual', label: 'Casual', hint: 'Warm, relaxed, conversational human voice with effortless flow' },
];

const SAMPLE_AI_TEXTS: { id: string; label: string; text: string }[] = [
  {
    id: 'en-ai-sample',
    label: 'AI Draft Sample',
    text: `In today's rapidly evolving digital landscape, it is worth noting that artificial intelligence has underscored a pivotal transformation in how organizations operate. Moreover, these advanced tools delve into vast datasets, thereby creating a rich tapestry of automated insights. Furthermore, by leveraging such capabilities, businesses can not only optimize efficiency but also elevate productivity to unprecedented heights. In conclusion, adopting AI technologies remains a testament to modern innovation.`,
  },
  {
    id: 'en-essay-sample',
    label: 'Essay Sample',
    text: `Remote work policies have significantly reshaped modern urban economies by reducing daily commuter congestion and shifting spending patterns from central business districts to residential neighborhoods. Companies that invest in clear asynchronous documentation and outcome-driven team norms tend to sustain higher employee satisfaction over the long term.`,
  },
];

function countWords(text: string): number {
  const clean = text.trim();
  if (!clean) return 0;
  return clean.split(/\s+/).filter(Boolean).length;
}

function countSentences(text: string): number {
  const clean = text.trim();
  if (!clean) return 0;
  return clean.split(/[.!?]+/).filter((s) => s.trim().length > 0).length;
}

function computeWordDiff(source: string, target: string): DiffToken[] {
  const srcWords = new Set(
    source
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 1)
  );

  const tokens = target.split(/(\s+)/);
  return tokens.map((tok) => {
    if (/^\s+$/.test(tok)) {
      return { text: tok, changed: false };
    }
    const clean = tok.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
    if (!clean || clean.length <= 1) {
      return { text: tok, changed: false };
    }
    return { text: tok, changed: !srcWords.has(clean) };
  });
}

export const QuillWritingStudio: React.FC<QuillWritingStudioProps> = ({
  initialSystem = 'paraphrase',
  onNotify,
  isDark = false,
}) => {
  const [system, setSystem] = useState<WritingSystem>(initialSystem);
  const [paraphraseMode, setParaphraseMode] = useState<ParaphraseMode>('standard');
  const [humanizeMode, setHumanizeMode] = useState<HumanizeMode>('standard');
  const [intensity, setIntensity] = useState<number>(2);
  const [outputLanguage, setOutputLanguage] = useState<OutputLanguage>('en');

  const [sourceText, setSourceText] = useState<string>('');
  const [outputText, setOutputText] = useState<string>('');
  const [notes, setNotes] = useState<string[]>([]);
  const [highlightChanges, setHighlightChanges] = useState<boolean>(true);

  const [freezeWords, setFreezeWords] = useState<string[]>([]);
  const [freezeInput, setFreezeInput] = useState<string>('');

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [copiedOutput, setCopiedOutput] = useState<boolean>(false);
  const [history, setHistory] = useState<RewriteHistoryItem[]>([]);

  // Optional user Gemini API key (shared across AI tools via localStorage)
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
  const [apiPanelOpen, setApiPanelOpen] = useState<boolean>(false);
  const [showApiKey, setShowApiKey] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const apiKeyInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setSystem(initialSystem);
  }, [initialSystem]);

  useEffect(() => {
    try {
      const trimmed = userApiKey.trim();
      if (trimmed) {
        localStorage.setItem(API_KEY_STORAGE, trimmed);
      } else {
        localStorage.removeItem(API_KEY_STORAGE);
      }
    } catch {
      // ignore storage quota errors
    }
  }, [userApiKey]);

  const sourceWords = useMemo(() => countWords(sourceText), [sourceText]);
  const sourceSentences = useMemo(() => countSentences(sourceText), [sourceText]);
  const outputWords = useMemo(() => countWords(outputText), [outputText]);

  const diffTokens = useMemo(
    () => (outputText ? computeWordDiff(sourceText, outputText) : []),
    [sourceText, outputText]
  );

  const changedRatio = useMemo(() => {
    if (!outputText || diffTokens.length === 0) return 0;
    const wordTokens = diffTokens.filter((t) => t.text.trim().length > 0);
    if (wordTokens.length === 0) return 0;
    const changedCount = wordTokens.filter((t) => t.changed).length;
    return Math.round((changedCount / wordTokens.length) * 100);
  }, [outputText, diffTokens]);

  const handleAddFreezeWord = () => {
    const clean = freezeInput.trim();
    if (!clean) return;
    if (!freezeWords.some((w) => w.toLowerCase() === clean.toLowerCase())) {
      if (freezeWords.length >= 15) {
        onNotify?.('You can freeze up to 15 words or phrases.');
        return;
      }
      setFreezeWords((prev) => [...prev, clean]);
    }
    setFreezeInput('');
  };

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setSourceText(text.slice(0, 15000));
        setErrorBanner(null);
      } else {
        setErrorBanner('Your clipboard is empty.');
      }
    } catch {
      setErrorBanner('Clipboard access denied. Press Ctrl+V inside the text box to paste.');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setErrorBanner('File is too large. Please upload a .txt or .md file under 2 MB.');
      return;
    }
    try {
      const text = await file.text();
      setSourceText(text.slice(0, 15000));
      setErrorBanner(null);
      onNotify?.(`Loaded "${file.name}"`);
    } catch {
      setErrorBanner('Could not read file. Please provide a plain UTF-8 text file.');
    }
  };

  const runRewrite = async (overrideMode?: string) => {
    const trimmed = sourceText.trim();
    const minLen = system === 'humanize' ? 15 : 10;
    if (trimmed.length < minLen) {
      setErrorBanner(
        system === 'humanize'
          ? 'Please enter at least 15 characters to humanize, or load a sample draft.'
          : 'Please enter at least 10 characters to paraphrase, or load a sample draft.'
      );
      return;
    }

    const activeMode =
      overrideMode || (system === 'paraphrase' ? paraphraseMode : humanizeMode);
    const endpoint = system === 'paraphrase' ? '/api/ai/paraphrase' : '/api/ai/humanize';

    setIsProcessing(true);
    setErrorBanner(null);

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const trimmedKey = userApiKey.trim();
    if (trimmedKey) {
      headers['X-Gemini-Api-Key'] = trimmedKey;
    }

    const bodyPayload =
      system === 'paraphrase'
        ? {
            text: trimmed.slice(0, 15000),
            mode: activeMode,
            synonymLevel: intensity,
            outputLanguage,
            freezeWords,
          }
        : {
            text: trimmed.slice(0, 15000),
            mode: activeMode,
            intensity,
            outputLanguage,
            freezeWords,
          };

    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 40_000);
      const response = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(bodyPayload),
        signal: controller.signal,
      });
      window.clearTimeout(timer);

      const data = (await response.json().catch(() => ({}))) as {
        output?: string;
        notes?: string[];
        fixes?: string[];
        error?: string;
      };

      if (!response.ok) {
        if (response.status === 401 || response.status === 403 || response.status === 429) {
          setApiPanelOpen(true);
          window.setTimeout(() => apiKeyInputRef.current?.focus(), 100);
        }
        throw new Error(data.error || `Server error (${response.status})`);
      }

      const generated = (data.output || '').trim();
      const list = Array.isArray(data.notes)
        ? data.notes
        : Array.isArray(data.fixes)
        ? data.fixes
        : [];

      if (!generated) {
        throw new Error('No output generated. Please try again.');
      }

      setOutputText(generated);
      setNotes(list);
      setHistory((prev) =>
        [
          {
            id: `${Date.now()}`,
            system,
            mode: activeMode,
            sourceText: trimmed,
            outputText: generated,
            notes: list,
            createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
          ...prev,
        ].slice(0, 6)
      );
      onNotify?.(
        system === 'paraphrase' ? 'Paraphrasing complete!' : 'Humanized successfully!'
      );
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        setErrorBanner('Request timed out. Please try again.');
      } else {
        setErrorBanner(
          err instanceof Error ? err.message : 'Something went wrong while processing your text.'
        );
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCopyOutput = async () => {
    if (!outputText) return;
    try {
      await navigator.clipboard.writeText(outputText);
      setCopiedOutput(true);
      onNotify?.('Copied to clipboard!');
      window.setTimeout(() => setCopiedOutput(false), 2000);
    } catch {
      setErrorBanner('Could not copy to clipboard.');
    }
  };

  const handleDownloadOutput = () => {
    if (!outputText) return;
    const blob = new Blob([outputText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${system}-${system === 'paraphrase' ? paraphraseMode : humanizeMode}-${Date.now()}.txt`;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    onNotify?.('Exported .txt file!');
  };

  const handleTransferOutputToInput = () => {
    if (!outputText) return;
    const nextSystem: WritingSystem = system === 'paraphrase' ? 'humanize' : 'paraphrase';
    setSourceText(outputText);
    setOutputText('');
    setNotes([]);
    setSystem(nextSystem);
    onNotify?.(
      nextSystem === 'humanize'
        ? 'Sent output to AI Humanizer!'
        : 'Sent output to Paraphraser!'
    );
  };

  const surfaceCls = isDark
    ? 'bg-zinc-900/75 border-zinc-800/90 text-zinc-100 shadow-[0_12px_40px_rgba(0,0,0,0.35)]'
    : 'bg-white/90 border-slate-200/90 text-slate-900 shadow-[0_12px_36px_rgba(15,23,42,0.05)]';

  const subtleBorderCls = isDark ? 'border-zinc-800' : 'border-slate-200/90';
  const mutedTextCls = isDark ? 'text-zinc-400' : 'text-slate-500';

  const activeModes = system === 'paraphrase' ? PARAPHRASE_MODES : HUMANIZE_MODES;
  const currentModeId = system === 'paraphrase' ? paraphraseMode : humanizeMode;
  const activeHint =
    activeModes.find((m) => m.id === currentModeId)?.hint || '';

  return (
    <div className="space-y-4">
      <div className={`rounded-3xl border backdrop-blur-2xl overflow-hidden ${surfaceCls}`}>
        {/* Top Row: 2-System Switcher + Intensity + Language + Optional API Key */}
        <div className={`p-4 sm:px-6 border-b space-y-4 ${subtleBorderCls}`}>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* 2 Systems Switcher: Paraphraser vs AI Humanizer */}
            <div className="flex flex-wrap items-center gap-3">
              <div
                role="tablist"
                aria-label="Writing Tool System"
                className={`inline-flex items-center p-1 rounded-2xl border ${
                  isDark ? 'bg-zinc-950/75 border-zinc-800' : 'bg-slate-100 border-slate-200'
                }`}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={system === 'paraphrase'}
                  onClick={() => {
                    setSystem('paraphrase');
                    setErrorBanner(null);
                  }}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    system === 'paraphrase'
                      ? isDark
                        ? 'bg-emerald-500 text-slate-950 shadow-sm'
                        : 'bg-slate-900 text-white shadow-sm'
                      : isDark
                      ? 'text-zinc-400 hover:text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <RefreshCw className="w-4 h-4 shrink-0" />
                  <span>Paraphraser</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={system === 'humanize'}
                  onClick={() => {
                    setSystem('humanize');
                    setErrorBanner(null);
                  }}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    system === 'humanize'
                      ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm'
                      : isDark
                      ? 'text-zinc-400 hover:text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <UserCheck className="w-4 h-4 shrink-0" />
                  <span>AI Humanizer</span>
                </button>
              </div>

              <span className={`text-xs hidden sm:inline ${mutedTextCls}`}>
                {system === 'paraphrase'
                  ? '8 writing modes with synonym intensity & diff highlights'
                  : '4 humanizer modes to remove AI patterns and restore natural cadence'}
              </span>
            </div>

            {/* Right Controls: Intensity Slider, Output Language & Optional API Key Toggle */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2.5">
                <span className={`text-xs font-semibold whitespace-nowrap ${mutedTextCls}`}>
                  {system === 'paraphrase' ? 'Synonyms:' : 'Depth:'}
                </span>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={1}
                  value={intensity}
                  aria-label={system === 'paraphrase' ? 'Synonyms level' : 'Humanization depth'}
                  onChange={(e) => setIntensity(parseInt(e.target.value, 10))}
                  className={`w-20 sm:w-24 cursor-pointer ${
                    system === 'humanize' ? 'accent-violet-500' : 'accent-emerald-500'
                  }`}
                />
                <span className="text-xs font-semibold tabular-nums whitespace-nowrap">
                  {intensity === 1
                    ? 'Low'
                    : intensity === 2
                    ? 'Medium'
                    : system === 'paraphrase'
                    ? 'High'
                    : 'Deep'}
                </span>
              </div>

              {/* Output Language Selector */}
              <div
                className={`inline-flex items-center p-1 rounded-xl border ${
                  isDark ? 'bg-zinc-950/70 border-zinc-800' : 'bg-slate-100 border-slate-200'
                }`}
              >
                {(
                  [
                    { id: 'en', label: 'English' },
                    { id: 'auto', label: 'Auto' },
                  ] as const
                ).map((lang) => (
                  <button
                    key={lang.id}
                    type="button"
                    onClick={() => setOutputLanguage(lang.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                      outputLanguage === lang.id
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
                ))}
              </div>

              {/* Optional Gemini API Key Button */}
              <button
                type="button"
                onClick={() => setApiPanelOpen((v) => !v)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  userApiKey.trim()
                    ? isDark
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                      : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : isDark
                    ? 'border-zinc-700 bg-zinc-950/70 text-amber-300 hover:border-amber-500/50'
                    : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{userApiKey.trim() ? 'API Key Active' : 'Set API Key'}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${apiPanelOpen ? 'rotate-180' : ''}`}
                />
              </button>
            </div>
          </div>

          {/* Expandable Optional Gemini API Key Panel */}
          {apiPanelOpen && (
            <div
              className={`rounded-2xl border p-3.5 space-y-2.5 ${
                isDark ? 'bg-zinc-950/70 border-zinc-800' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs">
                  <span className="font-bold">Custom Gemini API Key</span>{' '}
                  <span className={mutedTextCls}>
                    (Optional — saved locally in your browser and shared across AI tools)
                  </span>
                </div>
                <a
                  href={AI_STUDIO_KEY_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`text-xs font-semibold inline-flex items-center gap-1 hover:underline ${
                    isDark ? 'text-amber-400' : 'text-amber-700'
                  }`}
                >
                  <span>Get a free key from Google AI Studio</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <input
                    ref={apiKeyInputRef}
                    type={showApiKey ? 'text' : 'password'}
                    value={userApiKey}
                    onChange={(e) => setUserApiKey(e.target.value)}
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="AIza... Paste your Gemini API key here (optional)"
                    className={`w-full rounded-xl border px-3.5 py-2 pr-9 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/20 ${
                      isDark
                        ? 'bg-zinc-900 border-zinc-700 text-zinc-100 placeholder-zinc-500'
                        : 'bg-white border-slate-200 text-slate-900 placeholder-slate-400'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowApiKey((v) => !v)}
                    aria-label={showApiKey ? 'Hide API key' : 'Show API key'}
                    className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-1 cursor-pointer ${mutedTextCls}`}
                  >
                    {showApiKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>

                {userApiKey.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      setUserApiKey('');
                      onNotify?.('API key cleared from browser.');
                    }}
                    title="Clear API Key"
                    className={`p-2 rounded-xl border cursor-pointer ${
                      isDark
                        ? 'border-zinc-800 text-zinc-400 hover:text-rose-400'
                        : 'border-slate-200 text-slate-500 hover:text-rose-600'
                    }`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Modes Bar (8 modes for Paraphraser, 4 modes for Humanizer) */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`text-xs font-semibold mr-1 ${mutedTextCls}`}>Modes:</span>
              {activeModes.map((m) => {
                const active = currentModeId === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    title={m.hint}
                    onClick={() => {
                      if (system === 'paraphrase') {
                        setParaphraseMode(m.id as ParaphraseMode);
                      } else {
                        setHumanizeMode(m.id as HumanizeMode);
                      }
                      if (sourceText.trim().length >= 15 && outputText) {
                        void runRewrite(m.id);
                      }
                    }}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                      active
                        ? system === 'humanize'
                          ? 'bg-violet-600 text-white border-violet-600 shadow-sm'
                          : 'bg-emerald-500 text-slate-950 border-emerald-500 shadow-sm'
                        : isDark
                        ? 'bg-zinc-950/60 border-zinc-800 text-zinc-300 hover:border-zinc-600'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
            <p className={`text-[11px] ${mutedTextCls}`}>
              {activeHint}
            </p>
          </div>
        </div>

        {/* Split Dual-Pane Editor Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/80 dark:divide-zinc-800">
          {/* LEFT PANE: Source Input */}
          <div className="flex flex-col">
            <div
              className={`px-4 sm:px-5 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 ${subtleBorderCls}`}
            >
              <span className={`text-xs font-semibold ${mutedTextCls}`}>
                Input Text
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

                {SAMPLE_AI_TEXTS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setSourceText(s.text);
                      setErrorBanner(null);
                    }}
                    className={`px-2.5 py-1 rounded-lg border text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      isDark
                        ? 'border-zinc-800 bg-zinc-950/60 text-emerald-400 hover:border-emerald-500/50'
                        : 'border-slate-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}

                {sourceText && (
                  <button
                    type="button"
                    onClick={() => {
                      setSourceText('');
                      setOutputText('');
                      setNotes([]);
                      setErrorBanner(null);
                    }}
                    title="Clear text"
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

            <textarea
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              maxLength={15000}
              placeholder={
                system === 'paraphrase'
                  ? 'Enter or paste the text you want to paraphrase here, or upload a .txt file...'
                  : 'Paste AI-generated text (e.g., from ChatGPT or any draft) to rewrite into natural human prose...'
              }
              className={`w-full flex-1 min-h-[290px] lg:min-h-[340px] p-4 sm:p-5 text-[15px] leading-relaxed resize-none bg-transparent focus:outline-none ${
                isDark ? 'text-zinc-100 placeholder-zinc-500' : 'text-slate-800 placeholder-slate-400'
              }`}
            />

            <div
              className={`px-4 sm:px-5 py-3 border-t flex flex-wrap items-center justify-between gap-3 ${subtleBorderCls}`}
            >
              <div className={`flex items-center gap-2 text-xs tabular-nums ${mutedTextCls}`}>
                <span>{sourceWords} words</span>
                <span aria-hidden="true">·</span>
                <span>{sourceSentences} sentences</span>
                <span aria-hidden="true">·</span>
                <span>{sourceText.length}/15000</span>
              </div>

              <button
                type="button"
                disabled={isProcessing}
                onClick={() => void runRewrite()}
                className={`px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm shadow-md inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-all active:scale-95 cursor-pointer disabled:opacity-60 ${
                  system === 'humanize'
                    ? 'bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white shadow-violet-500/20'
                    : 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 shadow-emerald-500/20'
                }`}
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{system === 'humanize' ? 'Humanizing...' : 'Paraphrasing...'}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {system === 'humanize'
                        ? outputText
                          ? 'Humanize Again'
                          : 'Humanize Text'
                        : outputText
                        ? 'Paraphrase Again'
                        : 'Paraphrase'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* RIGHT PANE: Output Result */}
          <div className="flex flex-col">
            <div
              className={`px-4 sm:px-5 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 ${subtleBorderCls}`}
            >
              <div className="flex items-center gap-2">
                <span className={`text-xs font-semibold ${mutedTextCls}`}>
                  Output ({currentModeId.charAt(0).toUpperCase() + currentModeId.slice(1)})
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={!outputText}
                  onClick={() => setHighlightChanges((v) => !v)}
                  title="Toggle word change highlights"
                  className={`px-2.5 py-1 rounded-lg border text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors ${
                    highlightChanges && outputText
                      ? isDark
                        ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                        : 'border-amber-300 bg-amber-50 text-amber-800'
                      : isDark
                      ? 'border-zinc-800 bg-zinc-950/60 text-zinc-300'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  <Highlighter className="w-3.5 h-3.5" />
                  <span>Diff</span>
                </button>

                <button
                  type="button"
                  disabled={!outputText}
                  onClick={handleTransferOutputToInput}
                  title={
                    system === 'paraphrase'
                      ? 'Send this result to AI Humanizer'
                      : 'Send this result to Paraphraser'
                  }
                  className={`px-2.5 py-1 rounded-lg border text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors ${
                    isDark
                      ? 'border-zinc-800 bg-zinc-950/60 text-zinc-200 hover:border-violet-500/50'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                  <span>{system === 'paraphrase' ? 'Send to Humanizer' : 'Send to Paraphraser'}</span>
                </button>

                <button
                  type="button"
                  disabled={!outputText}
                  onClick={() => void handleCopyOutput()}
                  className={`px-2.5 py-1 rounded-lg border text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors ${
                    isDark
                      ? 'border-zinc-800 bg-zinc-950/60 text-zinc-200 hover:border-emerald-500/50'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {copiedOutput ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Copied</span>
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
                  disabled={!outputText}
                  onClick={handleDownloadOutput}
                  title="Download .txt"
                  className={`px-2.5 py-1 rounded-lg border text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors ${
                    isDark
                      ? 'border-zinc-800 bg-zinc-950/60 text-zinc-200 hover:border-emerald-500/50'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-[290px] lg:min-h-[340px] p-4 sm:p-5 flex flex-col justify-between gap-4 overflow-y-auto">
              {isProcessing ? (
                <div className="space-y-3 animate-pulse pt-2">
                  <div className={`h-4 rounded w-11/12 ${isDark ? 'bg-zinc-800' : 'bg-slate-200'}`} />
                  <div className={`h-4 rounded w-full ${isDark ? 'bg-zinc-800' : 'bg-slate-200'}`} />
                  <div className={`h-4 rounded w-5/6 ${isDark ? 'bg-zinc-800' : 'bg-slate-200'}`} />
                  <div className={`h-4 rounded w-3/4 ${isDark ? 'bg-zinc-800' : 'bg-slate-200'}`} />
                </div>
              ) : outputText ? (
                <>
                  <div className="text-[15px] leading-relaxed whitespace-pre-wrap select-text">
                    {highlightChanges
                      ? diffTokens.map((tok, idx) =>
                          tok.changed ? (
                            <span
                              key={idx}
                              className={
                                system === 'humanize'
                                  ? isDark
                                    ? 'text-violet-300 bg-violet-500/15 rounded px-0.5'
                                    : 'text-violet-900 bg-violet-100/80 rounded px-0.5'
                                  : isDark
                                  ? 'text-emerald-300 bg-emerald-500/15 rounded px-0.5'
                                  : 'text-emerald-900 bg-emerald-100/80 rounded px-0.5'
                              }
                            >
                              {tok.text}
                            </span>
                          ) : (
                            <React.Fragment key={idx}>{tok.text}</React.Fragment>
                          )
                        )
                      : outputText}
                  </div>

                  {notes.length > 0 && (
                    <div className={`pt-3 border-t text-xs space-y-1.5 ${subtleBorderCls}`}>
                      <div
                        className={`text-[11px] font-bold uppercase tracking-wider ${
                          system === 'humanize'
                            ? isDark
                              ? 'text-violet-400'
                              : 'text-violet-700'
                            : isDark
                            ? 'text-emerald-400'
                            : 'text-emerald-700'
                        }`}
                      >
                        {system === 'humanize' ? 'AI Patterns Fixed' : 'Key Improvements'}
                      </div>
                      <ul className={`space-y-1 ${mutedTextCls}`}>
                        {notes.map((note, idx) => (
                          <li key={idx}>• {note}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-10 space-y-3">
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                      system === 'humanize'
                        ? isDark
                          ? 'bg-violet-500/15 text-violet-400'
                          : 'bg-violet-50 text-violet-600'
                        : isDark
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : 'bg-emerald-50 text-emerald-600'
                    }`}
                  >
                    {system === 'humanize' ? (
                      <UserCheck className="w-5 h-5" />
                    ) : (
                      <RefreshCw className="w-5 h-5" />
                    )}
                  </div>
                  <div className="space-y-1 max-w-sm">
                    <h3 className="text-sm font-bold">
                      {system === 'humanize'
                        ? 'Humanized output will appear here'
                        : 'Paraphrased text will appear here'}
                    </h3>
                    <p className={`text-xs leading-relaxed ${mutedTextCls}`}>
                      {system === 'humanize'
                        ? 'Paste your draft on the left, pick Standard, Academic, Professional, or Casual mode, and click Humanize Text.'
                        : 'Choose any writing mode and Synonyms level above, then click Paraphrase.'}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div
              className={`px-4 sm:px-5 py-3 border-t flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums ${subtleBorderCls}`}
            >
              {outputText ? (
                <div className={`flex items-center gap-2 ${mutedTextCls}`}>
                  <span className={isDark ? 'text-zinc-200 font-semibold' : 'text-slate-800 font-semibold'}>
                    {outputWords} words
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {sourceWords} → {outputWords} words
                  </span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      system === 'humanize'
                        ? isDark
                          ? 'text-violet-400 font-semibold'
                          : 'text-violet-700 font-semibold'
                        : isDark
                        ? 'text-emerald-400 font-semibold'
                        : 'text-emerald-700 font-semibold'
                    }
                  >
                    ~{changedRatio}% rewritten
                  </span>
                </div>
              ) : (
                <span className={mutedTextCls}>Ready</span>
              )}
            </div>
          </div>
        </div>

        {/* Freeze Words Bar */}
        <div className={`px-4 sm:px-6 py-3 border-t flex flex-wrap items-center gap-2 ${subtleBorderCls}`}>
          <div className="flex items-center gap-1.5 text-xs font-semibold">
            <Snowflake className="w-3.5 h-3.5 text-sky-500 shrink-0" />
            <span>Freeze Words:</span>
          </div>

          {freezeWords.map((word) => (
            <button
              key={word}
              type="button"
              onClick={() => setFreezeWords((prev) => prev.filter((w) => w !== word))}
              className={`px-2.5 py-1 rounded-lg border text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
                isDark
                  ? 'bg-sky-500/15 border-sky-500/30 text-sky-300'
                  : 'bg-sky-50 border-sky-200 text-sky-800'
              }`}
            >
              <span>{word}</span>
              <X className="w-3 h-3" />
            </button>
          ))}

          <div className="inline-flex items-center gap-1">
            <input
              type="text"
              value={freezeInput}
              onChange={(e) => setFreezeInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddFreezeWord();
                }
              }}
              maxLength={40}
              placeholder="Add term to keep unchanged + Enter"
              className={`w-60 px-2.5 py-1 rounded-lg border text-xs focus:outline-none focus:ring-1 focus:ring-sky-500 ${
                isDark
                  ? 'bg-zinc-950/70 border-zinc-800 text-zinc-200 placeholder-zinc-500'
                  : 'bg-slate-50 border-slate-200 text-slate-800 placeholder-slate-400'
              }`}
            />
            {freezeInput.trim() && (
              <button
                type="button"
                onClick={handleAddFreezeWord}
                aria-label="Freeze word"
                className="p-1 rounded-lg bg-sky-500 text-white hover:bg-sky-400 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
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

      {/* Recent Rewrites History */}
      {history.length > 0 && (
        <div className={`rounded-3xl border backdrop-blur-2xl p-4 sm:p-5 space-y-3 ${surfaceCls}`}>
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider opacity-75">
              Recent History ({history.length})
            </h3>
            <button
              type="button"
              onClick={() => setHistory([])}
              className={`text-xs font-semibold hover:underline cursor-pointer ${
                isDark ? 'text-rose-400' : 'text-rose-600'
              }`}
            >
              Clear All
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {history.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSystem(item.system);
                  if (item.system === 'paraphrase') {
                    setParaphraseMode(item.mode as ParaphraseMode);
                  } else {
                    setHumanizeMode(item.mode as HumanizeMode);
                  }
                  setSourceText(item.sourceText);
                  setOutputText(item.outputText);
                  setNotes(item.notes);
                  setErrorBanner(null);
                }}
                className={`text-left rounded-2xl border p-3 space-y-1.5 transition-all cursor-pointer ${
                  isDark
                    ? 'bg-zinc-950/60 border-zinc-800 hover:border-emerald-500/50'
                    : 'bg-slate-50 border-slate-200 hover:border-emerald-400'
                }`}
              >
                <div className="text-xs font-semibold line-clamp-1">{item.outputText}</div>
                <div className={`text-[11px] tabular-nums flex items-center gap-1.5 ${mutedTextCls}`}>
                  <span>{item.system === 'humanize' ? 'AI Humanizer' : 'Paraphraser'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="capitalize">{item.mode}</span>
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
