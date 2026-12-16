# myGDB — Multi-Language Online Compiler

An Online GDB–inspired multi-language web IDE and compiler built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Monaco Editor**, and a secure server-side **Judge0** execution proxy ready for deployment on **Vercel**.

## Features

- **5 Pre-Configured Languages** using universal Judge0 CE IDs:
  | Language | Judge0 ID | Monaco ID | Filename |
  | --- | --- | --- | --- |
  | C (GCC) | `50` | `c` | `main.c` |
  | C++ (G++) | `54` | `cpp` | `main.cpp` |
  | Java (OpenJDK) | `62` | `java` | `Main.java` |
  | Python 3 | `71` | `python` | `main.py` |
  | C# (Mono) | `51` | `csharp` | `Program.cs` |
- **Online GDB–Style Workspace:**
  - Resizable horizontal split-pane layout on desktop (~65% editor / ~35% I/O) and clean stacked layout on mobile/tablet
  - Monaco Editor dynamically loaded on the client (`ssr: false`)
  - Toolbar with Run (`Ctrl+Enter` / `Cmd+Enter`), Reset to Boilerplate, Copy Code, Download File, Font Size (`+/-`), and Dark/Light editor theme toggle
  - Automatic per-language `localStorage` persistence for code, `stdin`, font size, and editor theme
  - Dedicated `stdin` panel and Output Console with color-coded status badges, execution time (`s`), memory (`KB`), and formatted `compileOutput`, `stderr`, and `stdout`
- **Secure Serverless Proxy (`/api/run`):**
  - Server-only API credentials (no `NEXT_PUBLIC_` secrets)
  - Supports both Direct/Judge0-compatible gateways (`JUDGE0_API_URL` + optional `JUDGE0_API_KEY`) and RapidAPI (`RAPIDAPI_HOST` + `RAPIDAPI_KEY` or `JUDGE0_API_KEY`)
  - 100 KB payload limit (`413`), strict language validation (`400`), and per-IP in-memory rate limiting (`15 requests/min`, `429`)

---

## Local Development

1. **Install dependencies:**

   ```bash
   npm install
   ```

2. **Configure environment variables:**

   Copy `.env.example` to `.env.local`:

   ```bash
   cp .env.example .env.local
   ```

   Edit `.env.local` for either **Direct / Judge0-compatible mode** or **RapidAPI mode**:

   - **Option A — Direct / Judge0-Compatible Mode (default):**
     ```env
     JUDGE0_API_URL=https://api.onlinecompiler.io/api/judge0
     # Optional: sent as X-Auth-Token if provided
     JUDGE0_API_KEY=your-auth-token-if-required
     ```
     *(You can also point `JUDGE0_API_URL` to a self-hosted Judge0 instance such as `http://localhost:2358`.)*

   - **Option B — RapidAPI Mode:**
     ```env
     RAPIDAPI_HOST=judge0-ce.p.rapidapi.com
     RAPIDAPI_KEY=your-rapidapi-key
     JUDGE0_API_URL=https://judge0-ce.p.rapidapi.com
     ```
     *(If `RAPIDAPI_KEY` is omitted, `JUDGE0_API_KEY` is used as the `x-rapidapi-key` value.)*

3. **Run the development server:**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000) in your browser.

4. **Verify lint & production build locally:**

   ```bash
   npm run lint
   npm run build
   ```

---

## Deploying to Vercel

1. Push this repository to **GitHub**, **GitLab**, or **Bitbucket**.
2. Go to [vercel.com/new](https://vercel.com/new) and import your repository.
3. Keep the default **Next.js** framework preset (`npm run build`).
4. Under **Environment Variables**, add the server-side variables for your chosen Judge0 provider:
   - **Direct / Judge0-compatible:** `JUDGE0_API_URL` (and optionally `JUDGE0_API_KEY`)
   - **RapidAPI:** `RAPIDAPI_HOST`, `RAPIDAPI_KEY` (or `JUDGE0_API_KEY`), and optionally `JUDGE0_API_URL`
   > **Note:** Never prefix your API key with `NEXT_PUBLIC_`. All credentials are read exclusively inside `src/app/api/run/route.ts`.
5. Click **Deploy**. The execution route (`src/app/api/run/route.ts`) exports `maxDuration = 30` for Vercel Serverless Functions.
