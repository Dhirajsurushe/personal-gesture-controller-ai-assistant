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


## Project Demo & Screenshots

Here are some screenshots demonstrating the actual working interface and features of the AI Gesture Control + Voice Assistant project.

### 1. Hand Gesture Detection
![Hand Gesture Detection](<img width="1918" height="992" alt="Screenshot 2026-12-28 203827" src="https://github.com/user-attachments/assets/bde8de6a-7954-4f6d-b3d5-a90787c54826" />


### 2. Voice Assistant Interface
![Voice Assistant] (<img width="2688" height="1512" alt="Gesture controller_Image" src="https://github.com/user-attachments/assets/4c7e7cbf-4386-44a6-8445-94a2b5802d52" />

### 4. Gesture + Voice Combined Mode
![Combined Mode](<img width="1888" height="846" alt="Screenshot 2026-12-28 203649" src="https://github.com/user-attachments/assets/6ad4d967-63a4-4bed-8b55-11e3547c9acf" />


### 5. Command Execution & LOCKED GESTURE MODE
![Command Log](<img width="1897" height="972" alt="Screenshot 2026-12-28 203915" src="https://github.com/user-attachments/assets/cce8fb16-9f0a-4865-94ea-3b85b66391ca" />


### 6. Browser Extension
![Browser Extension](<img width="2688" height="1512" alt="kaalGestureAND_AI_Image" src="https://github.com/user-attachments/assets/b329f7c0-f372-407e-bd5f-fb80ec873b4d" />



## Next steps
Smart-home control (ESP32/Arduino relays), custom gestures, face-recognition login, offline voice (Vosk/Whisper).



