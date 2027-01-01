# BRO ALIVE Core

Local voice capture for Russian-language desktop projects. This standalone preview
extracts the PCM encoder and energy-based speech detector from BRO ALIVE 0.10.5.
It adds a small Russian browser UI and an optional local whisper.cpp CLI adapter.
It contains no assistant memory, personas, game integrations, model weights or API keys.

## Быстрый запуск / Quick start

Install Node.js 24 LTS. In the extracted directory run `node server.mjs`
(or double-click `start.cmd` on Windows). Open http://127.0.0.1:8765/ in a modern
desktop browser. No npm install is needed. Stop the server with Ctrl+C.

Нажмите «Включить микрофон», разрешите доступ, скажите фразу и подождите секунду.
Нажмите «Остановить» и прослушайте результат. Остановка обрывает незавершённую
фразу. Чтобы проверить запись, распознавание включать не нужно.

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
