"use client";

import { Keyboard, Trash2 } from "lucide-react";

interface InputPanelProps {
  stdin: string;
  onChange: (value: string) => void;
  onClear: () => void;
  onRun: () => void;
}

export function InputPanel({
  stdin,
  onChange,
  onClear,
  onRun,
}: InputPanelProps) {
  const lineCount = stdin.length === 0 ? 0 : stdin.split("\n").length;

  return (
    <section className="flex h-full min-h-0 flex-col bg-zinc-950">
      <div className="flex items-center justify-between border-b border-zinc-800/90 bg-zinc-900/70 px-3.5 py-2">
        <div className="flex items-center gap-2">
          <Keyboard className="h-3.5 w-3.5 text-sky-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-200">
            Standard Input (stdin)
          </h2>
          {lineCount > 0 && (
            <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
              {lineCount} {lineCount === 1 ? "line" : "lines"}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onClear}
          disabled={stdin.length === 0}
          title="Clear standard input"
          className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-200 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Trash2 className="h-3 w-3" />
          <span>Clear</span>
        </button>
      </div>

      <textarea
        aria-label="Standard input (stdin)"
        value={stdin}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
            e.preventDefault();
            onRun();
          }
        }}
        spellCheck={false}
        placeholder={"Enter program input (stdin) here...\nExample:\nAlice"}
        className="w-full flex-1 resize-none bg-zinc-950 px-3.5 py-3 font-mono text-xs leading-relaxed text-zinc-100 placeholder:text-zinc-600 focus:outline-none sm:text-[13px]"
      />
    </section>
  );
}
