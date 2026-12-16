export interface RunCodeRequest {
  code: string;
  languageId: number;
  stdin?: string;
}

export interface RunCodeResponse {
  stdout: string;
  stderr: string;
  compileOutput: string;
  message: string;
  status: string;
  statusId: number;
  time: string | null;
  memory: number | null;
}

export interface RunCodeErrorResponse {
  error: string;
  retryAfterSeconds?: number;
}

export type EditorTheme = "vs-dark" | "light";
