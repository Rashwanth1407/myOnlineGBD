# myGDB — Multi-Language Online Compiler

An Online GDB–inspired multi-language web IDE and compiler built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Monaco Editor**, and a secure server-side **OnlineCompiler.io** execution proxy ready for deployment on **Vercel**.

## Features

- **5 Pre-Configured Languages** using OnlineCompiler.io synchronous compiler IDs:
  | Language | Compiler ID | Monaco ID | Filename |
  | --- | --- | --- | --- |
  | C (GCC) | `gcc-15` | `c` | `main.c` |
  | C++ (G++) | `g++-15` | `cpp` | `main.cpp` |
  | Java (OpenJDK) | `openjdk-25` | `java` | `Main.java` |
  | Python 3 | `python-3.14` | `python` | `main.py` |
  | C# (.NET) | `dotnet-csharp-10` | `csharp` | `Program.cs` |
- **Online GDB–Style Workspace:**
  - Resizable horizontal split-pane layout on desktop (~65% editor / ~35% I/O) and clean stacked layout on mobile/tablet
  - Monaco Editor dynamically loaded on the client (`ssr: false`)
  - Toolbar with Run (`Ctrl+Enter` / `Cmd+Enter`), Reset to Boilerplate, Copy Code, Download File, Font Size (`+/-`), and Dark/Light editor theme toggle
  - Automatic per-language `localStorage` persistence for code, `stdin`, font size, and editor theme
  - Dedicated `stdin` panel and Output Console with color-coded status badges, execution time (`s`), memory (`KB`), and formatted `stderr` and `stdout`
- **Secure Serverless Proxy (`/api/run`):**
  - Server-only API credentials (`ONLINECOMPILER_API_KEY`, never `NEXT_PUBLIC_`)
  - Synchronous execution via `https://api.onlinecompiler.io/api/run-code-sync/`
  - 100 KB payload limit (`413`), strict compiler validation (`400`), and per-IP in-memory rate limiting (`15 requests/min`, `429`)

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

   Edit `.env.local` and set your OnlineCompiler.io API key:

   ```env
   ONLINECOMPILER_API_URL=https://api.onlinecompiler.io/api/run-code-sync/
   ONLINECOMPILER_API_KEY=your-onlinecompiler-api-key
   ```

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
4. Under **Environment Variables**, add:
   - `ONLINECOMPILER_API_KEY` (required)
   - `ONLINECOMPILER_API_URL` (optional, defaults to `https://api.onlinecompiler.io/api/run-code-sync/`)
   > **Note:** Never prefix your API key with `NEXT_PUBLIC_`. All credentials are read exclusively inside `src/app/api/run/route.ts`.
5. Click **Deploy**. The execution route (`src/app/api/run/route.ts`) exports `maxDuration = 30` for Vercel Serverless Functions.
