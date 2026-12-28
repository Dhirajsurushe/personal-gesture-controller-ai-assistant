# Kaal Browser Extension

This Chrome/Edge Manifest V3 extension brings a browser-only version of Kaal's gesture and voice controls. It does not control desktop apps or the operating system.

## Features

- Hand tracking runs locally using MediaPipe Tasks Vision.
- Open palm held for one second unlocks gestures; a fist held for one second locks them.
- Index finger moves an on-page pointer, a pinch clicks, and two fingers scroll the active page.
- Palm swipes switch tabs.
- Voice commands open an allowlisted website, search Google, create/close tabs, and switch tabs.
- The last open tab is not closed.

## Demo screenshots

Add screenshots of the extension side panel and gesture/voice controls here. Upload the image files to a `screenshots/` directory, then embed them with Markdown, for example: `![Gesture controls](screenshots/gesture-controls.png)`.

## Permissions and privacy

- The camera is requested only after pressing **Start gestures** and stops when gestures are stopped or the panel is closed.
- The microphone is requested only after pressing **Start voice**. Chrome/Edge speech recognition may send audio to the browser's online speech service. Hand tracking itself is local.
- **Enable this site** requests access to only the active website's origin. The extension does not request access to every website at installation.
- The extension uses the browser's Tabs API to switch or open tabs. It does not access desktop applications, system volume, or the operating-system cursor.

## Build and load locally

From this directory:

```powershell
npm install
npm run build
```

Download the official MediaPipe Hand Landmarker model and save it as `models/hand_landmarker.task`:

```powershell
New-Item -ItemType Directory -Force models | Out-Null
Invoke-WebRequest `
  -Uri "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task" `
  -OutFile "models/hand_landmarker.task"
```

Then open `chrome://extensions` in Chrome or `edge://extensions` in Edge, enable **Developer mode**, choose **Load unpacked**, and select this directory. Click the extension icon to open the side panel, enable the current site, and start a mode.

The extension requires Chrome/Edge 116 or newer. Browser-store distribution requires packaging and submitting the extension separately; this folder alone is not a hosted web demo.
