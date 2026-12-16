"use client";

import { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Cpu,
  Loader2,
  TerminalSquare,
  Trash2,
  XCircle,
} from "lucide-react";
import type { RunCodeResponse } from "@/lib/types";

interface OutputConsoleProps {
  isRunning: boolean;
  result: RunCodeResponse | null;
  requestError: string | null;
  onClear: () => void;
}

interface StatusStyle {
  badgeClass: string;
  label: string;
  tone: "idle" | "running" | "success" | "warning" | "error";
}

function getStatusStyle(
  isRunning: boolean,
  result: RunCodeResponse | null,
  requestError: string | null,
): StatusStyle {
  if (isRunning) {
    return {
      badgeClass:
        "border-sky-500/40 bg-sky-500/15 text-sky-300",
      label: "Running...",
      tone: "running",
    };
  }

  if (requestError) {
    return {
      badgeClass:
        "border-rose-500/40 bg-rose-500/15 text-rose-300",
      label: "Request Error",
      tone: "error",
    };
  }

  if (!result) {
    return {
      badgeClass:
        "border-zinc-700/80 bg-zinc-800/80 text-zinc-400",
      label: "Ready",
      tone: "idle",
    };
  }

  // Judge0 status IDs:
  // 3 = Accepted
  // 5 = Time Limit Exceeded, 6 = Compilation Error
  // 7..14 = Runtime / Internal / Exec Format Errors
  if (result.statusId === 3) {
    return {
      badgeClass:
        "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
      label: result.status || "Accepted",
      tone: "success",
    };
  }

  if (result.statusId === 5 || result.statusId === 6) {
    return {
      badgeClass:
        "border-amber-500/40 bg-amber-500/15 text-amber-300",
      label:
        result.status ||
        (result.statusId === 6 ? "Compilation Error" : "Time Limit Exceeded"),
      tone: "warning",
    };
  }

  return {
    badgeClass:
      "border-rose-500/40 bg-rose-500/15 text-rose-300",
    label: result.status || "Runtime Error",
    tone: "error",
  };
}

function buildCopyText(
  result: RunCodeResponse | null,
  requestError: string | null,
): string {
  if (requestError) return requestError;
  if (!result) return "";

  const sections: string[] = [];
  if (result.compileOutput) {
    sections.push(`--- Compiler Output ---\n${result.compileOutput}`);
  }
  if (result.stderr) {
    sections.push(`--- Standard Error ---\n${result.stderr}`);
  }
  if (result.stdout) {
    sections.push(result.stdout);
  }
  if (result.message) {
    sections.push(`--- System Message ---\n${result.message}`);
  }
  return sections.join("\n\n").trimEnd();
}

export function OutputConsole({
  isRunning,
  result,
  requestError,
  onClear,
}: OutputConsoleProps) {
  const [copied, setCopied] = useState(false);

  const statusInfo = getStatusStyle(isRunning, result, requestError);
  const copyableText = buildCopyText(result, requestError);
  const hasOutput = Boolean(result || requestError);

  const handleCopyOutput = async () => {
    if (!copyableText) return;
    try {
      await navigator.clipboard.writeText(copyableText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be blocked in insecure contexts
    }
  };

  const renderStatusIcon = () => {
    switch (statusInfo.tone) {
      case "running":
        return <Loader2 className="h-3.5 w-3.5 animate-spin" />;
      case "success":
        return <CheckCircle2 className="h-3.5 w-3.5" />;
      case "warning":
        return <AlertTriangle className="h-3.5 w-3.5" />;
      case "error":
        return <XCircle className="h-3.5 w-3.5" />;
      default:
        return null;
    }
  };

  const hasAnyStreams = Boolean(
    result &&
      (result.compileOutput ||
        result.stderr ||
        result.stdout ||
        result.message),
  );

  return (
    <section className="flex h-full min-h-0 flex-col bg-zinc-950">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/90 bg-zinc-900/70 px-3.5 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <TerminalSquare className="h-3.5 w-3.5 text-emerald-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-200">
            Output Console
          </h2>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${statusInfo.badgeClass}`}
          >
            {renderStatusIcon()}
            <span>{statusInfo.label}</span>
          </span>

          {result && result.time !== null && (
            <span
              title="Execution time"
              className="inline-flex items-center gap-1 rounded-full border border-zinc-700/80 bg-zinc-800/80 px-2 py-0.5 font-mono text-[11px] text-zinc-300"
            >
              <Clock className="h-3 w-3 text-zinc-400" />
              <span>{result.time} s</span>
            </span>
          )}

          {result && result.memory !== null && (
            <span
              title="Peak memory usage"
              className="inline-flex items-center gap-1 rounded-full border border-zinc-700/80 bg-zinc-800/80 px-2 py-0.5 font-mono text-[11px] text-zinc-300"
            >
              <Cpu className="h-3 w-3 text-zinc-400" />
              <span>{result.memory.toLocaleString()} KB</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleCopyOutput}
            disabled={!copyableText}
            title="Copy output"
            className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-200 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-emerald-400" />
                <span className="text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                <span>Copy</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onClear}
            disabled={!hasOutput || isRunning}
            title="Clear output"
            className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-200 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Trash2 className="h-3 w-3" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Console Body */}
      <div className="flex-1 overflow-auto p-3.5 font-mono text-xs leading-relaxed sm:text-[13px]">
        {isRunning && (
          <div className="flex h-full min-h-[120px] flex-col items-center justify-center gap-2 text-zinc-400">
            <Loader2 className="h-5 w-5 animate-spin text-emerald-400" />
            <p className="font-sans text-xs">
              Compiling and executing your code...
            </p>
          </div>
        )}

        {!isRunning && requestError && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-rose-200">
            <div className="mb-1 flex items-center gap-2 font-sans text-xs font-semibold text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>Execution Request Failed</span>
            </div>
            <pre className="whitespace-pre-wrap break-words text-xs text-rose-200/90">
              {requestError}
            </pre>
          </div>
        )}

        {!isRunning && !requestError && !result && (
          <div className="flex h-full min-h-[120px] flex-col items-center justify-center gap-1.5 text-center font-sans text-zinc-500">
            <p className="text-sm font-medium text-zinc-400">
              Ready to compile &amp; execute
            </p>
            <p className="max-w-xs text-xs text-zinc-500">
              Click <span className="font-semibold text-emerald-400">Run</span>{" "}
              or press{" "}
              <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                Ctrl+Enter
              </kbd>{" "}
              /{" "}
              <kbd className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                ⌘+Enter
              </kbd>{" "}
              to see output here.
            </p>
          </div>
        )}

        {!isRunning && !requestError && result && (
          <div className="space-y-3">
            {result.compileOutput && (
              <div className="overflow-hidden rounded-lg border border-amber-500/30 bg-amber-500/5">
                <div className="border-b border-amber-500/20 bg-amber-500/10 px-3 py-1.5 font-sans text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                  Compiler Output
                </div>
                <pre className="whitespace-pre-wrap break-words p-3 text-amber-100">
                  {result.compileOutput}
                </pre>
              </div>
            )}

            {result.stderr && (
              <div className="overflow-hidden rounded-lg border border-rose-500/30 bg-rose-500/5">
                <div className="border-b border-rose-500/20 bg-rose-500/10 px-3 py-1.5 font-sans text-[11px] font-semibold uppercase tracking-wider text-rose-300">
                  Standard Error (stderr)
                </div>
                <pre className="whitespace-pre-wrap break-words p-3 text-rose-200">
                  {result.stderr}
                </pre>
              </div>
            )}

            {result.stdout && (
              <div className="overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900/50">
                <div className="border-b border-zinc-800 bg-zinc-900/80 px-3 py-1.5 font-sans text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Standard Output (stdout)
                </div>
                <pre className="whitespace-pre-wrap break-words p-3 text-zinc-100">
                  {result.stdout}
                </pre>
              </div>
            )}

            {result.message && (
              <div className="overflow-hidden rounded-lg border border-zinc-700/70 bg-zinc-900/40">
                <div className="border-b border-zinc-800 bg-zinc-900/70 px-3 py-1.5 font-sans text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  System Message
                </div>
                <pre className="whitespace-pre-wrap break-words p-3 text-zinc-300">
                  {result.message}
                </pre>
              </div>
            )}

            {!hasAnyStreams && (
              <p className="font-sans text-xs italic text-zinc-500">
                Program finished with status &ldquo;{statusInfo.label}&rdquo; and
                produced no output.
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
