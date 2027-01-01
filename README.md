# BRO ALIVE Core

**Local voice capture for the browser** · 16 kHz mono WAV · Optional Russian transcription

Speak, pause, then play back or save the last phrase. A six-second level meter
shows what the microphone picks up. Recording works without a cloud account,
model download or package installation.

[Download ZIP](https://github.com/dokindog95-droid/BRO-ALIVE-Core/archive/refs/heads/main.zip) · [Быстрый запуск](#start) · [Whisper](#whisper) · [Report an issue](https://github.com/dokindog95-droid/BRO-ALIVE-Core/issues)

![BRO ALIVE Core recording a simulated microphone signal in Chromium](preview.png)

<a id="start"></a>
## Быстрый запуск

1. Установите [Node.js 24 LTS](https://nodejs.org/) и распакуйте ZIP.
2. На Windows запустите `start.cmd`. На других системах выполните `node server.mjs` из папки проекта.
3. Откройте [локальную страницу](http://127.0.0.1:8765/). Нажмите **Включить микрофон** и разрешите доступ.
4. Скажите фразу и подождите секунду. Нажмите **Остановить**, затем **Скачать WAV**.

Остановка прерывает незавершённую фразу. Сохраните нужную запись до следующей фразы.
Чтобы завершить работу сервера, нажмите Ctrl+C в терминале.

## Quick start

With Node.js 24 LTS installed, extract the ZIP, run `node server.mjs` in the
project directory and open http://127.0.0.1:8765/. Click **Включить микрофон**
to start. Speak and wait one second before clicking **Остановить** to stop.
Choose **Скачать WAV** to save the last clip. The UI is in Russian.

| Module | Responsibility |
| --- | --- |
| [voice-activity.ts](voice-activity.ts) | Detects phrases using a volume threshold and a pause |
| [microphone.ts](microphone.ts) | Converts samples to 16-bit mono WAV |
| [app.js](app.js) | Displays input levels, plays clips and exports WAV |
| [server.mjs](server.mjs) | Serves the local UI and optionally runs whisper.cpp |

<a id="whisper"></a>
## Optional Russian transcription

Use a trusted local whisper.cpp executable and a multilingual GGML model.
Set the actual paths in PowerShell before starting the server:

```powershell
$env:WHISPER_CLI = 'C:\whisper\whisper-cli.exe'
$env:WHISPER_MODEL = 'C:\whisper\ggml-base.bin'
node server.mjs
```

Enable the transcription checkbox before speaking. Only the latest clip is shown.
The local server writes a temporary WAV for the CLI and attempts removal when
the process exits. A crash can leave a file behind. Stopping capture does not
cancel a transcription already running on the server. No external service is required.

## Limits and testing

Run `node --test test.mjs`. Node may warn about experimental TS stripping.
The RMS gate can trigger on noise. Defaults are 0.025 RMS, 320 ms of activity,
750 ms of silence and a 10.5 s cap. The detector buffers two waiting phrases.
Audio is mono 16 kHz PCM16. The Web Audio adapter uses legacy ScriptProcessorNode.
Test with real hardware and your own model before relying on transcription.
This is a recorder and transcription demo, without conversational replies.


## Project scope

This preview uses the PCM encoder and voice detector from BRO ALIVE 0.10.5.
It does not include memory, personas, model weights or game integrations.
The screenshot shows a simulated microphone input in Chromium.
If reporting a bug, include the browser, OS, Node version and reproduction steps.
Avoid posting personal recordings or credentials.
