# LianXing AI OS

Desktop foundation built with Tauri 2, React, TypeScript, and Vite.

## Prerequisites

- Node.js and npm
- Rust and Cargo
- Tauri 2 platform prerequisites for your operating system

## Install

```bash
npm install
```

## Run the frontend

```bash
npm run dev
```

## Run the desktop application

```bash
npm run tauri dev
```

## Build the frontend

```bash
npm run build
```

## Check the Rust project

```bash
cd src-tauri
cargo check
```

## DeepSeek development configuration

DeepSeek requests pass through the Tauri Rust backend. The frontend never
receives the API key or constructs the authorization header.

1. Copy `.env.example` to `.env` and set `DEEPSEEK_API_KEY`, or define
   `DEEPSEEK_API_KEY` as a user environment variable.
2. Optionally configure the backend-only base URL, model, and timeout variables
   shown in `.env.example`.
3. Restart the Vite and Tauri development processes after changing variables.
4. Never commit `.env` or any local environment file.

For packaged applications, provision user-owned keys securely at deployment or
runtime. Compiling a secret into an executable is not secure. Operating-system
credential storage is not implemented yet.

## Local Whisper.cpp development configuration

Real local speech recognition is optional. Mock STT remains the default.

1. Install a compatible `whisper.cpp` command-line executable and a Whisper
   model file locally.
2. Install FFmpeg and make it available on `PATH`, or set `FFMPEG_PATH`.
3. Set `WHISPER_CPP_PATH` and `WHISPER_MODEL_PATH` in the local `.env` file or
   as user environment variables. Optional language, thread, and timeout values
   are listed in `.env.example`.
4. Restart Tauri, open Chat, and select `Whisper.cpp` under Speech recognition.

Recorded audio is converted and transcribed in the Rust backend. Temporary
audio, WAV, and transcript files are removed after success, failure,
cancellation, or timeout and must never be committed.
