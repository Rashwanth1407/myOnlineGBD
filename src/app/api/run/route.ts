import { NextResponse } from "next/server";
import { isSupportedCompiler } from "@/lib/languages";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import type { RunCodeErrorResponse, RunCodeResponse } from "@/lib/types";

export const maxDuration = 30;

const DEFAULT_ONLINECOMPILER_API_URL =
  "https://api.onlinecompiler.io/api/run-code-sync/";
const MAX_CODE_BYTES = 100 * 1024; // 100 KB
const MAX_STDIN_BYTES = 100 * 1024; // 100 KB
const REQUEST_TIMEOUT_MS = 28_000;
const RATE_LIMIT_MAX_REQUESTS = 15;
const RATE_LIMIT_WINDOW_MS = 60_000;

const SIGNAL_NAMES: Readonly<Record<number, string>> = {
  6: "SIGABRT",
  8: "SIGFPE",
  9: "SIGKILL",
  11: "SIGSEGV",
  13: "SIGPIPE",
  15: "SIGTERM",
};

interface OnlineCompilerSyncResponse {
  output?: string | null;
  error?: string | null;
  status?: string | null;
  exit_code?: number | null;
  signal?: number | null;
  truncated?: boolean;
  time?: string | null;
  memory?: string | number | null;
}

interface OnlineCompilerClientConfig {
  apiUrl: string;
  headers: Record<string, string>;
}

function getOnlineCompilerConfig():
  | { ok: true; config: OnlineCompilerClientConfig }
  | { ok: false; error: string } {
  const apiUrl =
    process.env.ONLINECOMPILER_API_URL?.trim() ||
    DEFAULT_ONLINECOMPILER_API_URL;
  const apiKey = process.env.ONLINECOMPILER_API_KEY?.trim();

  if (!apiKey) {
    return {
      ok: false,
      error:
        "Compiler backend is not configured. Set ONLINECOMPILER_API_KEY in your environment variables.",
    };
  }

  return {
    ok: true,
    config: {
      apiUrl,
      headers: {
        Authorization: apiKey,
        "Content-Type": "application/json",
      },
    },
  };
}

function parseMemoryKb(value: string | number | null | undefined): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) && value >= 0 ? value : null;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  }
  return null;
}

function buildSystemMessage(data: OnlineCompilerSyncResponse): string {
  const parts: string[] = [];

  if (typeof data.signal === "number") {
    const signalName = SIGNAL_NAMES[data.signal];
    parts.push(
      signalName
        ? `Process terminated by signal ${data.signal} (${signalName}).`
        : `Process terminated by signal ${data.signal}.`,
    );
  } else if (
    typeof data.exit_code === "number" &&
    data.exit_code !== 0 &&
    !(typeof data.error === "string" && data.error.trim())
  ) {
    parts.push(`Process exited with code ${data.exit_code}.`);
  }

  if (data.truncated === true) {
    parts.push("Output was truncated by the execution sandbox.");
  }

  return parts.join("\n");
}

async function extractUpstreamError(response: Response): Promise<string> {
  try {
    const text = await response.text();
    if (!text) {
      return `Execution service returned HTTP ${response.status}.`;
    }
    try {
      const parsed = JSON.parse(text) as { error?: string; message?: string };
      return (
        parsed.error ||
        parsed.message ||
        `Execution service returned HTTP ${response.status}.`
      );
    } catch {
      return `Execution service returned HTTP ${response.status}: ${text.slice(0, 200)}`;
    }
  } catch {
    return `Execution service returned HTTP ${response.status}.`;
  }
}

export async function POST(request: Request) {
  const clientIp = getClientIp(request);
  const rateLimit = checkRateLimit(
    clientIp,
    RATE_LIMIT_MAX_REQUESTS,
    RATE_LIMIT_WINDOW_MS,
  );

  const rateLimitHeaders = {
    "X-RateLimit-Limit": String(rateLimit.limit),
    "X-RateLimit-Remaining": String(rateLimit.remaining),
  };

  if (!rateLimit.allowed) {
    const errorPayload: RunCodeErrorResponse = {
      error: `Rate limit exceeded. Maximum ${rateLimit.limit} runs per minute. Please try again in ${rateLimit.retryAfterSeconds}s.`,
      retryAfterSeconds: rateLimit.retryAfterSeconds,
    };
    return NextResponse.json(errorPayload, {
      status: 429,
      headers: {
        ...rateLimitHeaders,
        "Retry-After": String(rateLimit.retryAfterSeconds),
      },
    });
  }

  const compilerConfigResult = getOnlineCompilerConfig();
  if (!compilerConfigResult.ok) {
    return NextResponse.json<RunCodeErrorResponse>(
      { error: compilerConfigResult.error },
      { status: 500, headers: rateLimitHeaders },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json<RunCodeErrorResponse>(
      { error: "Invalid JSON request body." },
      { status: 400, headers: rateLimitHeaders },
    );
  }

  if (typeof rawBody !== "object" || rawBody === null) {
    return NextResponse.json<RunCodeErrorResponse>(
      { error: "Request body must be a JSON object." },
      { status: 400, headers: rateLimitHeaders },
    );
  }

  const { code, compiler, stdin } = rawBody as {
    code?: unknown;
    compiler?: unknown;
    stdin?: unknown;
  };

  if (typeof code !== "string") {
    return NextResponse.json<RunCodeErrorResponse>(
      { error: "Field 'code' is required and must be a string." },
      { status: 400, headers: rateLimitHeaders },
    );
  }

  if (Buffer.byteLength(code, "utf8") > MAX_CODE_BYTES) {
    return NextResponse.json<RunCodeErrorResponse>(
      { error: "Source code exceeds the 100 KB size limit." },
      { status: 413, headers: rateLimitHeaders },
    );
  }

  if (code.trim().length === 0) {
    return NextResponse.json<RunCodeErrorResponse>(
      { error: "Source code cannot be empty." },
      { status: 400, headers: rateLimitHeaders },
    );
  }

  if (typeof compiler !== "string" || !isSupportedCompiler(compiler)) {
    return NextResponse.json<RunCodeErrorResponse>(
      { error: "Unsupported or invalid 'compiler'." },
      { status: 400, headers: rateLimitHeaders },
    );
  }

  if (stdin !== undefined && typeof stdin !== "string") {
    return NextResponse.json<RunCodeErrorResponse>(
      { error: "Field 'stdin' must be a string when provided." },
      { status: 400, headers: rateLimitHeaders },
    );
  }

  const normalizedStdin = stdin ?? "";
  if (Buffer.byteLength(normalizedStdin, "utf8") > MAX_STDIN_BYTES) {
    return NextResponse.json<RunCodeErrorResponse>(
      { error: "Standard input (stdin) exceeds the 100 KB size limit." },
      { status: 413, headers: rateLimitHeaders },
    );
  }

  const { apiUrl, headers } = compilerConfigResult.config;

  try {
    const upstreamResponse = await fetch(apiUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({
        compiler,
        code,
        input: normalizedStdin,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!upstreamResponse.ok) {
      const upstreamError = await extractUpstreamError(upstreamResponse);
      const status =
        upstreamResponse.status === 400 || upstreamResponse.status === 429
          ? upstreamResponse.status
          : 502;
      return NextResponse.json<RunCodeErrorResponse>(
        { error: upstreamError },
        { status, headers: rateLimitHeaders },
      );
    }

    const data = (await upstreamResponse.json()) as OnlineCompilerSyncResponse;
    const status =
      typeof data.status === "string" && data.status.trim()
        ? data.status.trim().toLowerCase()
        : data.exit_code === 0
          ? "success"
          : "error";

    const result: RunCodeResponse = {
      stdout: typeof data.output === "string" ? data.output : "",
      stderr: typeof data.error === "string" ? data.error : "",
      message: buildSystemMessage(data),
      status,
      exitCode: typeof data.exit_code === "number" ? data.exit_code : null,
      signal: typeof data.signal === "number" ? data.signal : null,
      time:
        typeof data.time === "string" && data.time.trim()
          ? data.time.trim()
          : null,
      memory: parseMemoryKb(data.memory),
    };

    return NextResponse.json(result, {
      status: 200,
      headers: rateLimitHeaders,
    });
  } catch (error) {
    if (
      (error instanceof DOMException || error instanceof Error) &&
      error.name === "TimeoutError"
    ) {
      return NextResponse.json<RunCodeErrorResponse>(
        {
          error:
            "Upstream execution service request timed out. Please try again.",
        },
        { status: 504, headers: rateLimitHeaders },
      );
    }

    return NextResponse.json<RunCodeErrorResponse>(
      {
        error:
          error instanceof Error
            ? `Failed to reach compiler service: ${error.message}`
            : "Failed to execute code due to an unexpected server error.",
      },
      { status: 502, headers: rateLimitHeaders },
    );
  }
}
