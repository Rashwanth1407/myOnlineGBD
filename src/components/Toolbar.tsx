"use client";

import { useEffect, useState } from "react";
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  Loader2,
  Minus,
  Moon,
  Play,
  Plus,
  RotateCcw,
  Sun,
  Terminal,
  X,
} from "lucide-react";
import type { LanguageConfig, LanguageKey } from "@/lib/languages";
import type { EditorTheme } from "@/lib/types";

interface ToolbarProps {
  languages: readonly LanguageConfig[];
  selectedLanguage: LanguageConfig;
  isRunning: boolean;
  canRun: boolean;
  isAtBoilerplate: boolean;
  fontSize: number;
  minFontSize: number;
  maxFontSize: number;
  editorTheme: EditorTheme;
  onSelectLanguage: (key: LanguageKey) => void;
  onRun: () => void;
  onReset: () => void;
  onCopyCode: () => Promise<void>;
  onDownloadCode: () => void;
  onDecreaseFontSize: () => void;
  onIncreaseFontSize: () => void;
  onToggleTheme: () => void;
}

export function Toolbar({
  languages,
  selectedLanguage,
  isRunning,
  canRun,
  isAtBoilerplate,
  fontSize,
  minFontSize,
  maxFontSize,
  editorTheme,
  onSelectLanguage,
  onRun,
  onReset,
  onCopyCode,
  onDownloadCode,
  onDecreaseFontSize,
  onIncreaseFontSize,
  onToggleTheme,
}: ToolbarProps) {
  const [copied, setCopied] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);

  useEffect(() => {
    if (!confirmingReset) return;
    const timer = window.setTimeout(() => {
      setConfirmingReset(false);
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [confirmingReset]);

  const handleCopyClick = async () => {
    await onCopyCode();
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleResetClick = () => {
    if (!confirmingReset) {
      setConfirmingReset(true);
      return;
    }
    onReset();
    setConfirmingReset(false);
  };

  return (
    <header className="flex flex-wrap items-center justify-between gap-2.5 border-b border-zinc-800 bg-zinc-950/95 px-3 py-2.5 sm:px-4">
      {/* Left: Brand & Language Selector */}
      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
            <Terminal className="h-4 w-4" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold tracking-tight text-zinc-100 sm:text-base">
                myGDB
              </span>
              <span className="hidden rounded border border-zinc-700/80 bg-zinc-900 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-zinc-400 sm:inline-block">
                IDE
              </span>
            </div>
            <p className="hidden text-[11px] text-zinc-500 md:block">
              Online Multi-Language Compiler
            </p>
          </div>
        </div>

        <div className="hidden h-6 w-px bg-zinc-800 sm:block" />

        {/* Language Dropdown */}
        <div className="relative flex items-center">
          <select
            aria-label="Select programming language"
            value={selectedLanguage.key}
            onChange={(e) => {
              setConfirmingReset(false);
              onSelectLanguage(e.target.value as LanguageKey);
            }}
            className="h-9 cursor-pointer appearance-none rounded-lg border border-zinc-700/80 bg-zinc-900 pl-3 pr-8 text-xs font-medium text-zinc-100 transition hover:border-zinc-600 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 sm:text-sm"
          >
            {languages.map((lang) => (
              <option key={lang.key} value={lang.key} className="bg-zinc-900">
                {lang.name}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-zinc-400" />
        </div>

        <span className="hidden rounded-md border border-zinc-800 bg-zinc-900/70 px-2 py-1 font-mono text-xs text-zinc-400 xl:inline-block">
          {selectedLanguage.filename}
        </span>
      </div>

      {/* Right: Run & Utility Actions */}
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
        {/* Prominent Run Button */}
        <button
          type="button"
          onClick={onRun}
          disabled={isRunning || !canRun}
          title="Run code (Ctrl+Enter or Cmd+Enter)"
          className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white shadow-sm shadow-emerald-950/50 transition hover:bg-emerald-500 active:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 sm:px-4 sm:text-sm"
        >
          {isRunning ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Running...</span>
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Run</span>
              <kbd className="hidden rounded bg-emerald-700/80 px-1.5 py-0.5 font-mono text-[10px] font-medium text-emerald-100 md:inline-block">
                ⌘/Ctrl+↵
              </kbd>
            </>
          )}
        </button>

        <div className="mx-0.5 hidden h-6 w-px bg-zinc-800 sm:block" />

        {/* Reset to Boilerplate */}
        {confirmingReset ? (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleResetClick}
              title="Click again to confirm resetting code to boilerplate"
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-500/15 px-2.5 text-xs font-medium text-amber-300 transition hover:bg-amber-500/25"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Confirm?</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmingReset(false)}
              title="Cancel reset"
              aria-label="Cancel reset"
              className="inline-flex h-9 w-8 cursor-pointer items-center justify-center rounded-lg border border-zinc-700/80 bg-zinc-900 text-zinc-400 transition hover:border-zinc-600 hover:text-zinc-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleResetClick}
            disabled={isRunning || isAtBoilerplate}
            title="Reset code to starter boilerplate"
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>
        )}

        {/* Copy Code */}
        <button
          type="button"
          onClick={handleCopyClick}
          title="Copy code to clipboard"
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-zinc-100"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              <span className="hidden text-emerald-400 sm:inline">Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Copy</span>
            </>
          )}
        </button>

        {/* Download File */}
        <button
          type="button"
          onClick={onDownloadCode}
          title={`Download ${selectedLanguage.filename}`}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-zinc-100"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Download</span>
        </button>

        {/* Font Size (+/-) */}
        <div
          className="flex h-9 items-center rounded-lg border border-zinc-800 bg-zinc-900"
          role="group"
          aria-label="Editor font size"
        >
          <button
            type="button"
            onClick={onDecreaseFontSize}
            disabled={fontSize <= minFontSize}
            title="Decrease editor font size"
            aria-label="Decrease font size"
            className="flex h-full w-7 cursor-pointer items-center justify-center rounded-l-lg text-zinc-300 transition hover:bg-zinc-800 hover:text-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-[2.4rem] select-none px-1 text-center font-mono text-[11px] text-zinc-300">
            {fontSize}px
          </span>
          <button
            type="button"
            onClick={onIncreaseFontSize}
            disabled={fontSize >= maxFontSize}
            title="Increase editor font size"
            aria-label="Increase font size"
            className="flex h-full w-7 cursor-pointer items-center justify-center rounded-r-lg text-zinc-300 transition hover:bg-zinc-800 hover:text-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Editor Dark/Light Theme Toggle */}
        <button
          type="button"
          onClick={onToggleTheme}
          title={
            editorTheme === "vs-dark"
              ? "Switch editor to Light theme"
              : "Switch editor to Dark theme"
          }
          aria-label="Toggle editor theme"
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-zinc-100"
        >
          {editorTheme === "vs-dark" ? (
            <>
              <Sun className="h-3.5 w-3.5 text-amber-400" />
              <span className="hidden lg:inline">Light</span>
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5 text-indigo-400" />
              <span className="hidden lg:inline">Dark</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
}
