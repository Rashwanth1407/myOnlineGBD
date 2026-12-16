"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Code2 } from "lucide-react";
import {
  DEFAULT_LANGUAGE,
  SUPPORTED_LANGUAGES,
  getLanguageByKey,
  type LanguageKey,
} from "@/lib/languages";
import { useLocalStorageString } from "@/lib/storage";
import type {
  EditorTheme,
  RunCodeErrorResponse,
  RunCodeResponse,
} from "@/lib/types";
import { CodeEditor } from "./CodeEditor";
import { InputPanel } from "./InputPanel";
import { OutputConsole } from "./OutputConsole";
import { Toolbar } from "./Toolbar";

const STORAGE_KEYS = {
  language: "mygdb:v1:language",
  stdin: "mygdb:v1:stdin",
  theme: "mygdb:v1:theme",
  fontSize: "mygdb:v1:fontSize",
  codePrefix: "mygdb:v1:code:",
} as const;

const MIN_FONT_SIZE = 11;
const MAX_FONT_SIZE = 24;
const DEFAULT_FONT_SIZE = 14;
const DEFAULT_SPLIT_PERCENT = 65;
const MIN_SPLIT_PERCENT = 32;
const MAX_SPLIT_PERCENT = 78;
const MAX_CODE_BYTES = 100 * 1024;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function IdeWorkspace() {
  const [storedLanguageKey, setStoredLanguageKey] = useLocalStorageString(
    STORAGE_KEYS.language,
    DEFAULT_LANGUAGE.key,
  );
  const selectedLanguage = useMemo(
    () => getLanguageByKey(storedLanguageKey) ?? DEFAULT_LANGUAGE,
    [storedLanguageKey],
  );

  const [code, setCode] = useLocalStorageString(
    `${STORAGE_KEYS.codePrefix}${selectedLanguage.key}`,
    selectedLanguage.boilerplate,
  );
  const [stdin, setStdin] = useLocalStorageString(STORAGE_KEYS.stdin, "");
  const [storedTheme, setStoredTheme] = useLocalStorageString(
    STORAGE_KEYS.theme,
    "vs-dark",
  );
  const editorTheme: EditorTheme =
    storedTheme === "light" ? "light" : "vs-dark";

  const [storedFontSize, setStoredFontSize] = useLocalStorageString(
    STORAGE_KEYS.fontSize,
    String(DEFAULT_FONT_SIZE),
  );
  const fontSize = useMemo(() => {
    const parsed = Number.parseInt(storedFontSize, 10);
    if (Number.isNaN(parsed)) return DEFAULT_FONT_SIZE;
    return clamp(parsed, MIN_FONT_SIZE, MAX_FONT_SIZE);
  }, [storedFontSize]);

  const [isRunning, setIsRunning] = useState(false);
  const [result, setResult] = useState<RunCodeResponse | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);

  const [splitPercent, setSplitPercent] = useState(DEFAULT_SPLIT_PERCENT);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);

  const workspaceContainerRef = useRef<HTMLDivElement>(null);
  const isRunningRef = useRef(false);

  useEffect(() => {
    isRunningRef.current = isRunning;
  }, [isRunning]);

  const codeByteLength = useMemo(() => {
    return new TextEncoder().encode(code).length;
  }, [code]);

  const isCodeTooLarge = codeByteLength > MAX_CODE_BYTES;
  const canRun = code.trim().length > 0 && !isCodeTooLarge;

  const handleRun = useCallback(async () => {
    if (isRunningRef.current) return;
    if (!code.trim()) {
      setRequestError("Source code cannot be empty.");
      return;
    }
    if (new TextEncoder().encode(code).length > MAX_CODE_BYTES) {
      setRequestError("Source code exceeds the 100 KB limit.");
      return;
    }

    setIsRunning(true);
    setRequestError(null);

    try {
      const response = await fetch("/api/run", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          code,
          compiler: selectedLanguage.compiler,
          stdin,
        }),
      });

      const payload = (await response.json()) as
        | RunCodeResponse
        | RunCodeErrorResponse;

      if (!response.ok) {
        const message =
          "error" in payload && payload.error
            ? payload.error
            : `Execution failed with HTTP ${response.status}.`;
        setResult(null);
        setRequestError(message);
        return;
      }

      setResult(payload as RunCodeResponse);
    } catch (error) {
      setResult(null);
      setRequestError(
        error instanceof Error
          ? `Network error: ${error.message}`
          : "Unable to reach the execution server.",
      );
    } finally {
      setIsRunning(false);
    }
  }, [code, selectedLanguage.compiler, stdin]);

  const handleRunRef = useRef(handleRun);
  useEffect(() => {
    handleRunRef.current = handleRun;
  }, [handleRun]);

  // Global Ctrl+Enter / Cmd+Enter shortcut (works anywhere outside/inside inputs)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        void handleRunRef.current();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Desktop split-pane drag handler
  useEffect(() => {
    if (!isDraggingSplit) return;

    const handlePointerMove = (event: PointerEvent) => {
      const container = workspaceContainerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;

      const rawPercent = ((event.clientX - rect.left) / rect.width) * 100;
      setSplitPercent(clamp(rawPercent, MIN_SPLIT_PERCENT, MAX_SPLIT_PERCENT));
    };

    const handlePointerUp = () => {
      setIsDraggingSplit(false);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
    };
  }, [isDraggingSplit]);

  const handleSelectLanguage = (key: LanguageKey) => {
    setStoredLanguageKey(key);
    setRequestError(null);
  };

  const handleResetToBoilerplate = () => {
    setCode(selectedLanguage.boilerplate);
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  const handleDownloadCode = () => {
    const blob = new Blob([code], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = selectedLanguage.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDecreaseFontSize = () => {
    setStoredFontSize(
      String(clamp(fontSize - 1, MIN_FONT_SIZE, MAX_FONT_SIZE)),
    );
  };

  const handleIncreaseFontSize = () => {
    setStoredFontSize(
      String(clamp(fontSize + 1, MIN_FONT_SIZE, MAX_FONT_SIZE)),
    );
  };

  const handleToggleTheme = () => {
    setStoredTheme(editorTheme === "vs-dark" ? "light" : "vs-dark");
  };

  const handleClearOutput = () => {
    setResult(null);
    setRequestError(null);
  };

  const formattedSizeKb = (codeByteLength / 1024).toFixed(1);

  return (
    <div className="flex min-h-dvh flex-col bg-zinc-950 text-zinc-100 lg:h-dvh lg:overflow-hidden">
      <Toolbar
        languages={SUPPORTED_LANGUAGES}
        selectedLanguage={selectedLanguage}
        isRunning={isRunning}
        canRun={canRun}
        isAtBoilerplate={code === selectedLanguage.boilerplate}
        fontSize={fontSize}
        minFontSize={MIN_FONT_SIZE}
        maxFontSize={MAX_FONT_SIZE}
        editorTheme={editorTheme}
        onSelectLanguage={handleSelectLanguage}
        onRun={() => void handleRun()}
        onReset={handleResetToBoilerplate}
        onCopyCode={handleCopyCode}
        onDownloadCode={handleDownloadCode}
        onDecreaseFontSize={handleDecreaseFontSize}
        onIncreaseFontSize={handleIncreaseFontSize}
        onToggleTheme={handleToggleTheme}
      />

      {/* Transparent overlay during drag so Monaco does not steal pointer events */}
      {isDraggingSplit && (
        <div className="fixed inset-0 z-50 cursor-col-resize select-none" />
      )}

      {/* Main Split Workspace */}
      <main
        ref={workspaceContainerRef}
        className="flex flex-1 flex-col lg:min-h-0 lg:flex-row"
      >
        {/* Left Pane: Code Editor */}
        <section
          style={{ "--editor-width": `${splitPercent}%` } as React.CSSProperties}
          className="flex h-[54vh] min-h-[340px] flex-col border-b border-zinc-800 lg:h-full lg:w-[var(--editor-width)] lg:shrink-0 lg:border-b-0"
        >
          {/* Editor Tab / Status Bar */}
          <div className="flex items-center justify-between border-b border-zinc-800/90 bg-zinc-900/70 px-3.5 py-2">
            <div className="flex items-center gap-2">
              <Code2 className="h-3.5 w-3.5 text-emerald-400" />
              <span className="font-mono text-xs font-medium text-zinc-100">
                {selectedLanguage.filename}
              </span>
              <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-medium text-zinc-400">
                {selectedLanguage.runtimeLabel}
              </span>
            </div>

            <div className="flex items-center gap-2 text-[11px]">
              <span
                className={`font-mono ${
                  isCodeTooLarge
                    ? "font-semibold text-rose-400"
                    : codeByteLength > MAX_CODE_BYTES * 0.85
                      ? "text-amber-400"
                      : "text-zinc-500"
                }`}
              >
                {formattedSizeKb} / 100 KB
              </span>
            </div>
          </div>

          {/* Monaco Editor */}
          <div className="min-h-0 flex-1">
            <CodeEditor
              code={code}
              language={selectedLanguage.monacoId}
              filename={selectedLanguage.filename}
              theme={editorTheme}
              fontSize={fontSize}
              onChange={setCode}
              onRun={() => void handleRun()}
            />
          </div>
        </section>

        {/* Desktop Resizable Divider */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize editor and input/output panes"
          aria-valuemin={MIN_SPLIT_PERCENT}
          aria-valuemax={MAX_SPLIT_PERCENT}
          aria-valuenow={Math.round(splitPercent)}
          tabIndex={0}
          onPointerDown={(e) => {
            e.preventDefault();
            setIsDraggingSplit(true);
          }}
          onDoubleClick={() => setSplitPercent(DEFAULT_SPLIT_PERCENT)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") {
              e.preventDefault();
              setSplitPercent((prev) =>
                clamp(prev - 2, MIN_SPLIT_PERCENT, MAX_SPLIT_PERCENT),
              );
            } else if (e.key === "ArrowRight") {
              e.preventDefault();
              setSplitPercent((prev) =>
                clamp(prev + 2, MIN_SPLIT_PERCENT, MAX_SPLIT_PERCENT),
              );
            }
          }}
          title="Drag to resize panes (double-click to reset)"
          className="group hidden w-2 shrink-0 cursor-col-resize items-center justify-center border-x border-zinc-800/80 bg-zinc-900/60 transition hover:bg-emerald-500/20 focus:bg-emerald-500/20 focus:outline-none lg:flex"
        >
          <div className="h-10 w-0.5 rounded-full bg-zinc-700 transition group-hover:bg-emerald-400" />
        </div>

        {/* Right Pane: Standard Input & Output Console */}
        <div className="flex min-w-0 flex-1 flex-col lg:min-h-0">
          <div className="h-[170px] border-b border-zinc-800 lg:h-[34%] lg:min-h-[150px]">
            <InputPanel
              stdin={stdin}
              onChange={setStdin}
              onClear={() => setStdin("")}
              onRun={() => void handleRun()}
            />
          </div>

          <div className="min-h-[260px] flex-1 lg:min-h-0">
            <OutputConsole
              isRunning={isRunning}
              result={result}
              requestError={requestError}
              onClear={handleClearOutput}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
