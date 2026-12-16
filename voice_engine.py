"""Voice assistant: wake word, system/app commands, dictation, notes, reminders, TTS."""
import datetime
import os
import subprocess
import sys
import threading
import time
import webbrowser
import pyautogui
import pyttsx3
import speech_recognition as sr

NAME = "kaal"                                   # change this to rename your assistant
ALIASES = {"kaal", "kal", "call", "kaul", "kal", "cal", "kaul", "kaala"}
WAKE_PHRASES = ("wake up", "wakeup", "start", "jaago", "uth")
SLEEP_PHRASES = ("go to sleep", "sleep", "so jao", "stand by")
IDLE_TIMEOUT = 60                               # seconds of silence before Kaal sleeps again
APPS = {
    "chrome": {"win32": "start chrome", "darwin": "open -a 'Google Chrome'", "linux": "google-chrome"},
    "notepad": {"win32": "notepad", "darwin": "open -a TextEdit", "linux": "gedit"},
    "calculator": {"win32": "calc", "darwin": "open -a Calculator", "linux": "gnome-calculator"},
}
SITES = {"youtube": "https://youtube.com", "google": "https://google.com", "gmail": "https://mail.google.com"}


class VoiceEngine:
    def __init__(self, on_event=print, get_pointer=lambda: None, language="en-IN"):
        self.on_event = on_event
        self.get_pointer = get_pointer
        self.language = language          # "hi-IN" for Hindi, "mr-IN" for Marathi
        self.running = False
        self.dictating = False
        self.awake = False
        self.last_active = 0.0
        self.tts = pyttsx3.init()
        self.rec = sr.Recognizer()

    def speak(self, text):
        self.on_event(f"Assistant: {text}")
        threading.Thread(target=lambda: (self.tts.say(text), self.tts.runAndWait()), daemon=True).start()

    def start(self):
        if self.running:
            return
        self.running = True
        threading.Thread(target=self._loop, daemon=True).start()

    def stop(self):
        self.running = False

    def _loop(self):
        try:
            mic = sr.Microphone()
        except Exception as e:
            self.on_event(f"Microphone error: {e}")
            self.running = False
            return
        with mic as src:
            self.rec.adjust_for_ambient_noise(src, duration=1)
        self.on_event(f"Sleeping... say '{NAME.capitalize()} wake up' to start")
        while self.running:
            try:
                with mic as src:
                    audio = self.rec.listen(src, timeout=4, phrase_time_limit=6)
                text = self.rec.recognize_google(audio, language=self.language).lower()
            except (sr.WaitTimeoutError, sr.UnknownValueError):
                continue
            except Exception as e:
                self.on_event(f"Voice error: {e}")
                time.sleep(2)
                continue
            self.on_event(f"You: {text}")
            self.process_text(text)

    def process_text(self, text):
        now = time.time()
        words = text.split()
        named = any(w in ALIASES for w in words)
        clean = " ".join(w for w in words if w not in ALIASES)

        if not self.awake:                           # sleeping: only listen for "Kaal wake up"
            if named and any(p in clean for p in WAKE_PHRASES):
                self.awake, self.last_active = True, now
                self.speak(f"{NAME.capitalize()} is online. How can I help you?")
            return

        if now - self.last_active > IDLE_TIMEOUT and not named:
            self.awake = False                       # idle too long: go back to sleep quietly
            self.on_event(f"{NAME.capitalize()} went to sleep. Say '{NAME.capitalize()} wake up'")
            return
        self.last_active = now

        if self.dictating:
            if "stop dictation" in clean:
                self.dictating = False
                self.speak("Dictation stopped")
            else:
                pyautogui.write(text + " ", interval=0.01)
            return
        if any(p in clean for p in SLEEP_PHRASES):
            self.awake = False
            self.speak("Going to sleep. Say wake up when you need me.")
            return
        self.handle(clean)

    def handle(self, cmd):
        if not cmd:
            self.speak("Yes?")
        elif "dictation" in cmd or "dictate" in cmd:
            self.dictating = True
            self.speak("Dictation on. Say stop dictation to end.")
        elif cmd in ("click", "open", "select") or cmd.startswith("click"):
            pyautogui.click()                       # combined mode: point with hand, confirm by voice
            self.speak("Clicked")
        elif "double click" in cmd:
            pyautogui.doubleClick()
        elif "time" in cmd:
            self.speak(datetime.datetime.now().strftime("It is %I:%M %p"))
        elif "date" in cmd or "today" in cmd:
            self.speak(datetime.datetime.now().strftime("Today is %A, %d %B %Y"))
        elif "search" in cmd:
            q = cmd.split("search", 1)[1].replace("for", "", 1).strip()
            webbrowser.open("https://www.google.com/search?q=" + q.replace(" ", "+"))
            self.speak(f"Searching for {q}")
        elif "play" in cmd and "youtube" in cmd or cmd.startswith("play "):
            q = cmd.replace("play", "").replace("on youtube", "").strip()
            webbrowser.open("https://www.youtube.com/results?search_query=" + q.replace(" ", "+"))
            self.speak(f"Playing {q}")
        elif cmd.startswith("open"):
            self.open_target(cmd[4:].strip())
        elif "volume up" in cmd:
            [pyautogui.press("volumeup") for _ in range(5)]
        elif "volume down" in cmd:
            [pyautogui.press("volumedown") for _ in range(5)]
        elif "mute" in cmd:
            pyautogui.press("volumemute")
        elif "screenshot" in cmd:
            path = os.path.join(os.path.expanduser("~"), f"screenshot_{int(time.time())}.png")
            pyautogui.screenshot(path)
            self.speak("Screenshot saved")
        elif "note" in cmd:
            note = cmd.split("note", 1)[1].strip()
            with open("notes.txt", "a", encoding="utf-8") as f:
                f.write(f"[{datetime.datetime.now():%Y-%m-%d %H:%M}] {note}\n")
            self.speak("Note saved")
        elif "remind" in cmd:
            self.set_reminder(cmd)
        elif "lock screen" in cmd:
            self.speak("Locking screen")
            if sys.platform == "win32":
                subprocess.Popen("rundll32.exe user32.dll,LockWorkStation")
        elif "joke" in cmd:
            self.speak("Why do programmers prefer dark mode? Because light attracts bugs.")
        else:
            self.speak("Sorry, I did not understand that")

    def open_target(self, name):
        if name in SITES:
            webbrowser.open(SITES[name]); self.speak(f"Opening {name}")
        elif name in APPS:
            subprocess.Popen(APPS[name].get(sys.platform, APPS[name]["linux"]), shell=True)
            self.speak(f"Opening {name}")
        else:
            self.speak(f"I don't know how to open {name}")

    def set_reminder(self, cmd):
        # e.g. "remind me in 5 minutes to drink water"
        words = cmd.split()
        try:
            n = int(next(w for w in words if w.isdigit()))
        except StopIteration:
            self.speak("Say for example: remind me in 5 minutes to drink water"); return
        msg = cmd.split(" to ", 1)[1] if " to " in cmd else "your reminder"
        threading.Timer(n * 60, lambda: self.speak(f"Reminder: {msg}")).start()
        self.speak(f"I will remind you in {n} minutes")
