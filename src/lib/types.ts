export interface RunCodeRequest {
  code: string;
  compiler: string;
  stdin?: string;
}

export interface RunCodeResponse {
  stdout: string;
  stderr: string;
  message: string;
  status: string;
  exitCode: number | null;
  signal: number | null;
  time: string | null;
  memory: number | null;
}

export interface RunCodeErrorResponse {
  error: string;
  retryAfterSeconds?: number;
}

export type EditorTheme = "vs-dark" | "light";
