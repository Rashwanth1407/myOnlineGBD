import { NextResponse } from "next/server";
import { isSupportedLanguageId } from "@/lib/languages";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import type { RunCodeErrorResponse, RunCodeResponse } from "@/lib/types";

export const maxDuration = 30;

const MAX_CODE_BYTES = 100 * 1024; // 100 KB
const MAX_STDIN_BYTES = 100 * 1024; // 100 KB
const POLL_INTERVAL_MS = 600;
const MAX_POLL_ATTEMPTS = 25;
const REQUEST_TIMEOUT_MS = 10_000;
const RATE_LIMIT_MAX_REQUESTS = 15;
const RATE_LIMIT_WINDOW_MS = 60_000;

interface Judge0SubmissionCreateResponse {
  token?: string;
  error?: string;
  message?: string;
}

interface Judge0SubmissionStatusResponse {
  stdout?: string | null;
  stderr?: string | null;
  compile_output?: string | null;
  message?: string | null;
  time?: string | null;
  memory?: number | null;
  status?: {
    id?: number;
    description?: string;
  };
}

interface Judge0ClientConfig {
  baseUrl: string;
  headers: Record<string, string>;
}

function getJudge0Config():
  | { ok: true; config: Judge0ClientConfig }
  | { ok: false; error: string } {
  const rapidApiHost = process.env.RAPIDAPI_HOST?.trim();
  const configuredUrl = process.env.JUDGE0_API_URL?.trim();
  const judge0ApiKey = process.env.JUDGE0_API_KEY?.trim();
  const rapidApiKey = process.env.RAPIDAPI_KEY?.trim();

  if (rapidApiHost) {
    const key = rapidApiKey || judge0ApiKey;
    if (!key) {
      return {
        ok: false,
        error:
          "Server configuration error: RAPIDAPI_HOST is configured, but RAPIDAPI_KEY (or JUDGE0_API_KEY) is missing.",
      };
    }

    const baseUrl = (configuredUrl || `https://${rapidApiHost}`).replace(
      /\/+$/,
      "",
    );

    return {
      ok: true,
      config: {
        baseUrl,
        headers: {
          "Content-Type": "application/json",
          "x-rapidapi-key": key,
          "x-rapidapi-host": rapidApiHost,
        },
      },
    };
  }

  if (!configuredUrl) {
    return {
      ok: false,
      error:
        "Compiler backend is not configured. Set JUDGE0_API_URL (or RAPIDAPI_HOST) in your environment variables.",
    };
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (judge0ApiKey) {
    headers["X-Auth-Token"] = judge0ApiKey;
  }

  return {
    ok: true,
    config: {
      baseUrl: configuredUrl.replace(/\/+$/, ""),
      headers,
    },
  };
}

function decodeBase64(value: string | null | undefined): string {
  if (!value) return "";
  try {
    return Buffer.from(value, "base64").toString("utf8");
  } catch {
    return value;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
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

  const judge0ConfigResult = getJudge0Config();
  if (!judge0ConfigResult.ok) {
    return NextResponse.json<RunCodeErrorResponse>(
      { error: judge0ConfigResult.error },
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

  const { code, languageId, stdin } = rawBody as {
    code?: unknown;
    languageId?: unknown;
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

  if (
    typeof languageId !== "number" ||
    !Number.isInteger(languageId) ||
    !isSupportedLanguageId(languageId)
  ) {
    return NextResponse.json<RunCodeErrorResponse>(
      { error: "Unsupported or invalid 'languageId'." },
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

  const { baseUrl, headers } = judge0ConfigResult.config;

  try {
    const createResponse = await fetch(
      `${baseUrl}/submissions?base64_encoded=true&wait=false`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          language_id: languageId,
          source_code: Buffer.from(code, "utf8").toString("base64"),
          stdin: Buffer.from(normalizedStdin, "utf8").toString("base64"),
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      },
    );

    if (!createResponse.ok) {
      const upstreamError = await extractUpstreamError(createResponse);
      return NextResponse.json<RunCodeErrorResponse>(
        { error: upstreamError },
        { status: createResponse.status >= 500 ? 502 : createResponse.status, headers: rateLimitHeaders },
      );
    }

    const created =
      (await createResponse.json()) as Judge0SubmissionCreateResponse;
    const token = created.token;

    if (!token) {
      return NextResponse.json<RunCodeErrorResponse>(
        {
          error:
            created.error ||
            created.message ||
            "Execution service did not return a submission token.",
        },
        { status: 502, headers: rateLimitHeaders },
      );
    }

    let finalSubmission: Judge0SubmissionStatusResponse | null = null;

    for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt++) {
      await sleep(POLL_INTERVAL_MS);

      const pollResponse = await fetch(
        `${baseUrl}/submissions/${encodeURIComponent(token)}?base64_encoded=true`,
        {
          method: "GET",
          headers,
          cache: "no-store",
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        },
      );

      if (!pollResponse.ok) {
        const upstreamError = await extractUpstreamError(pollResponse);
        return NextResponse.json<RunCodeErrorResponse>(
          { error: upstreamError },
          { status: 502, headers: rateLimitHeaders },
        );
      }

      const submission =
        (await pollResponse.json()) as Judge0SubmissionStatusResponse;
      const statusId = submission.status?.id ?? 0;

      if (statusId > 2) {
        finalSubmission = submission;
        break;
      }
    }

    if (!finalSubmission) {
      return NextResponse.json<RunCodeErrorResponse>(
        {
          error:
            "Execution timed out while waiting for the compiler queue. Please try again.",
        },
        { status: 504, headers: rateLimitHeaders },
      );
    }

    const result: RunCodeResponse = {
      stdout: decodeBase64(finalSubmission.stdout),
      stderr: decodeBase64(finalSubmission.stderr),
      compileOutput: decodeBase64(finalSubmission.compile_output),
      message: decodeBase64(finalSubmission.message),
      status: finalSubmission.status?.description ?? "Unknown",
      statusId:
        typeof finalSubmission.status?.id === "number"
          ? finalSubmission.status.id
          : 0,
      time: finalSubmission.time ?? null,
      memory:
        typeof finalSubmission.memory === "number"
          ? finalSubmission.memory
          : null,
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
