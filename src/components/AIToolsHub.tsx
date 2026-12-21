import React, { useState } from 'react';
import { Mic, PenTool, Sparkles } from 'lucide-react';
import { BanglaVoiceStudio } from './ai/BanglaVoiceStudio';
import { QuillWritingStudio } from './ai/QuillWritingStudio';

export type AIToolId = 'bangla-voice' | 'writing-tools';

export interface AIToolDefinition {
  id: AIToolId;
  name: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
  render: (props: { onNotify: (msg: string) => void; isDark: boolean }) => React.ReactNode;
}

// Registry-driven architecture: append new AI tools here in the future
export const AI_TOOLS_REGISTRY: AIToolDefinition[] = [
  {
    id: 'bangla-voice',
    name: 'Bangla Voice Studio',
    description:
      'AI Bangla voiceover generator with 19 emotions, voice style cloning, script polish, and WAV export.',
    icon: Mic,
    accentClass: 'from-amber-400 to-orange-500 text-black',
    render: ({ onNotify, isDark }) => (
      <BanglaVoiceStudio onNotify={onNotify} isDark={isDark} />
    ),
  },
  {
    id: 'writing-tools',
    name: 'Writing Tools',
    description:
      'Paraphraser (8 modes) & AI Humanizer (4 modes) with synonym control, diff highlight, and optional API key.',
    icon: PenTool,
    accentClass: 'from-emerald-400 to-teal-500 text-slate-950',
    render: ({ onNotify, isDark }) => (
      <QuillWritingStudio initialSystem="paraphrase" onNotify={onNotify} isDark={isDark} />
    ),
  },
];

interface AIToolsHubProps {
  onNotify: (msg: string) => void;
  isDark?: boolean;
}

export const AIToolsHub: React.FC<AIToolsHubProps> = ({ onNotify, isDark = false }) => {
  const [activeToolId, setActiveToolId] = useState<AIToolId>(AI_TOOLS_REGISTRY[0].id);

  const activeTool =
    AI_TOOLS_REGISTRY.find((tool) => tool.id === activeToolId) || AI_TOOLS_REGISTRY[0];

  return (
    <div className="space-y-6">
      {/* Compact Extensible AI Tools Hub Header */}
      <section
        className={`rounded-3xl p-4 sm:p-6 border backdrop-blur-2xl transition-all ${
          isDark
            ? 'bg-zinc-900/75 border-zinc-800/90 shadow-[0_12px_40px_rgba(0,0,0,0.35)]'
            : 'bg-white/80 border-slate-200/90 shadow-[0_12px_36px_rgba(0,0,0,0.04)]'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-2 w-2 rounded-full bg-amber-500" />
              <span
                className={`text-xs font-bold uppercase tracking-wider ${
                  isDark ? 'text-amber-400' : 'text-amber-600'
                }`}
              >
                AI Tools Workspace
              </span>
            </div>
            <h1
              className={`text-xl sm:text-2xl font-bold tracking-tight flex items-center gap-2 ${
                isDark ? 'text-white' : 'text-slate-900'
              }`}
            >
              <Sparkles className="w-5 h-5 text-amber-500 shrink-0" />
              <span>AI Studio Hub</span>
            </h1>
            <p className={`text-xs sm:text-sm ${isDark ? 'text-zinc-400' : 'text-slate-600'}`}>
              Bangla Voice Studio &amp; Writing Tools (Paraphraser and AI Humanizer) in one workspace.
            </p>
          </div>
        </div>

        {/* Tool Switcher Strip */}
        <div className="mt-4 flex items-center gap-2.5 overflow-x-auto pb-1">
          {AI_TOOLS_REGISTRY.map((tool) => {
            const Icon = tool.icon;
            const isActive = tool.id === activeTool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => setActiveToolId(tool.id)}
                className={`shrink-0 flex items-center gap-2.5 px-4 py-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                  isActive
                    ? isDark
                      ? 'bg-zinc-800 border-amber-400/70 text-white shadow-md'
                      : 'bg-slate-900 border-slate-900 text-white shadow-md'
                    : isDark
                    ? 'bg-zinc-900/60 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-white'
                }`}
              >
                <span
                  className={`w-8 h-8 rounded-xl bg-gradient-to-tr ${tool.accentClass} flex items-center justify-center shrink-0`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <span className="text-xs sm:text-sm font-bold whitespace-nowrap">
                  {tool.name}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active AI Tool Canvas */}
      <section>{activeTool.render({ onNotify, isDark })}</section>
    </div>
  );
};
