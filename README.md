# AI Gesture Control + Voice Assistant (Hands-Free)

Control your computer without touching it, using hand gestures (OpenCV + MediaPipe) and voice commands.

## Setup
```
pip install -r requirements.txt
python main.py
```
(PyAudio on Windows: `pip install pipwin && pipwin install pyaudio` if the normal install fails.)

## Gestures
| Gesture | Action |
|---|---|
| Open palm held 1s | Unlock gestures |
| Fist held 1s | Lock gestures (safety) |
| Index finger | Move cursor |
| Thumb + index pinch | Click |
| Index + middle, move up/down | Scroll |
| Three fingers, move up/down | Volume |
| Open palm, swipe left/right | Previous / next slide or tab |

## Voice
Start voice mode, then say **"Kaal, wake up"**. Kaal replies and starts listening. Say **"Kaal, sleep"** to put it back to sleep (it also sleeps after 60s of silence). Rename it by changing `NAME` in `voice_engine.py`.

Commands:
open youtube / chrome / notepad, search for ..., play ..., what time is it, what's the date,
volume up/down, mute, take screenshot, note ..., remind me in 5 minutes to ..., start dictation,
click (combined mode: point with hand, say "Kaal click"), tell me a joke.
Languages: English, Hindi, Marathi (choose in the GUI).

## Features
GUI dashboard, lock/unlock safety gesture, combined gesture+voice mode, adjustable sensitivity,
voice feedback, command log, dictation, notes, reminders, multilingual voice.

## Browser extension
The `browser-extension` folder contains a Chrome/Edge extension version with browser-tab controls,
on-page gestures, and voice commands. It requires separate installation and site permissions; it
does not control desktop apps. See [browser-extension/README.md](browser-extension/README.md).

## Next steps
Smart-home control (ESP32/Arduino relays), custom gestures, face-recognition login, offline voice (Vosk/Whisper).
