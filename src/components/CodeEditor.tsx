"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef } from "react";
import type { OnMount } from "@monaco-editor/react";
import { Loader2 } from "lucide-react";
import type { EditorTheme } from "@/lib/types";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-[#1e1e1e] text-sm text-zinc-400">
      <div className="flex items-center gap-2.5">
        <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
        <span>Loading Monaco Editor...</span>
      </div>
    </div>
  ),
});

interface CodeEditorProps {
  code: string;
  language: string;
  filename: string;
  theme: EditorTheme;
  fontSize: number;
  onChange: (value: string) => void;
  onRun: () => void;
}

export function CodeEditor({
  code,
  language,
  filename,
  theme,
  fontSize,
  onChange,
  onRun,
}: CodeEditorProps) {
  const onRunRef = useRef(onRun);

  useEffect(() => {
    onRunRef.current = onRun;
  }, [onRun]);

  const handleEditorMount: OnMount = (editor, monaco) => {
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
      onRunRef.current();
    });
  };

  return (
    <div
      className={`h-full w-full ${
        theme === "light" ? "bg-white" : "bg-[#1e1e1e]"
      }`}
    >
      <MonacoEditor
        height="100%"
        width="100%"
        path={filename}
        language={language}
        theme={theme}
        value={code}
        onChange={(value) => onChange(value ?? "")}
        onMount={handleEditorMount}
        options={{
          fontSize,
          fontFamily:
            "var(--font-geist-mono), ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
          fontLigatures: true,
          minimap: { enabled: false },
          automaticLayout: true,
          scrollBeyondLastLine: false,
          tabSize: 4,
          insertSpaces: true,
          wordWrap: "on",
          smoothScrolling: true,
          cursorBlinking: "smooth",
          cursorSmoothCaretAnimation: "on",
          renderLineHighlight: "all",
          bracketPairColorization: { enabled: true },
          padding: { top: 14, bottom: 14 },
          lineNumbersMinChars: 3,
          scrollbar: {
            verticalScrollbarSize: 10,
            horizontalScrollbarSize: 10,
          },
        }}
      />
    </div>
  );
}
