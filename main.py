"""AI Gesture Control + Voice Assistant - GUI dashboard.  Run: python main.py"""
import datetime
import tkinter as tk
from tkinter import scrolledtext
import cv2
from PIL import Image, ImageTk
from gesture_engine import GestureEngine
from voice_engine import VoiceEngine

BG, FG, ACCENT = "#1e1e2e", "#cdd6f4", "#89b4fa"


class App:
    def __init__(self, root):
        self.root = root
        root.title("AI Gesture & Voice Control")
        root.configure(bg=BG)
        root.protocol("WM_DELETE_WINDOW", self.close)

        self.gesture = GestureEngine(on_event=self.log)
        self.voice = VoiceEngine(on_event=self.log, get_pointer=lambda: self.gesture.pointer)
        self.cap = None
        self.gesture_on = False

        # camera view
        self.video = tk.Label(root, bg="black", width=640, height=480)
        self.video.grid(row=0, column=0, rowspan=2, padx=10, pady=10)

        # controls
        panel = tk.Frame(root, bg=BG)
        panel.grid(row=0, column=1, sticky="n", padx=10, pady=10)
        self.btn_g = self.button(panel, "Start Gesture Mode", self.toggle_gesture)
        self.btn_v = self.button(panel, "Start Voice Mode", self.toggle_voice)
        self.button(panel, "Lock / Unlock Gestures", self.toggle_lock)
        self.button(panel, "Combined Mode (Both ON)", self.combined)

        tk.Label(panel, text="Gesture sensitivity", bg=BG, fg=FG).pack(pady=(12, 0))
        s = tk.Scale(panel, from_=0.5, to=2.0, resolution=0.1, orient="horizontal",
                     bg=BG, fg=FG, highlightthickness=0, command=lambda v: setattr(self.gesture, "sensitivity", float(v)))
        s.set(1.0); s.pack(fill="x")

        tk.Label(panel, text="Voice language", bg=BG, fg=FG).pack(pady=(12, 0))
        self.lang = tk.StringVar(value="en-IN")
        for text, code in (("English", "en-IN"), ("Hindi", "hi-IN"), ("Marathi", "mr-IN")):
            tk.Radiobutton(panel, text=text, value=code, variable=self.lang, bg=BG, fg=FG, selectcolor=BG,
                           command=lambda: setattr(self.voice, "language", self.lang.get())).pack(anchor="w")

        # command log
        tk.Label(root, text="Command log", bg=BG, fg=ACCENT).grid(row=1, column=1, sticky="nw", padx=10)
        self.logbox = scrolledtext.ScrolledText(root, width=40, height=12, bg="#11111b", fg=FG, state="disabled")
        self.logbox.grid(row=1, column=1, sticky="sew", padx=10, pady=10)

        tips = ("Gestures: open palm 1s = unlock | fist 1s = lock | index = move | pinch = click | "
                "2 fingers = scroll | 3 fingers = volume | palm swipe = next/prev")
        tk.Label(root, text=tips, bg=BG, fg=FG, wraplength=900).grid(row=2, column=0, columnspan=2, pady=(0, 10))
        self.log("Ready. Start voice mode, then say 'Kaal wake up'.")

    def button(self, parent, text, cmd):
        b = tk.Button(parent, text=text, command=cmd, bg=ACCENT, fg="#11111b", relief="flat", padx=10, pady=6)
        b.pack(fill="x", pady=4)
        return b

    def log(self, text):
        def write():
            self.logbox.configure(state="normal")
            self.logbox.insert("end", f"{datetime.datetime.now():%H:%M:%S}  {text}\n")
            self.logbox.see("end")
            self.logbox.configure(state="disabled")
        self.root.after(0, write)

    def toggle_gesture(self):
        if self.gesture_on:
            self.gesture_on = False
            if self.cap: self.cap.release()
            self.video.configure(image="")
            self.btn_g.configure(text="Start Gesture Mode")
            self.log("Gesture mode stopped")
        else:
            self.cap = cv2.VideoCapture(0)
            self.cap.set(3, 640); self.cap.set(4, 480)
            self.gesture_on = True
            self.btn_g.configure(text="Stop Gesture Mode")
            self.log("Gesture mode started (locked)")
            self.update_frame()

    def toggle_voice(self):
        if self.voice.running:
            self.voice.stop(); self.btn_v.configure(text="Start Voice Mode"); self.log("Voice mode stopped")
        else:
            self.voice.start(); self.btn_v.configure(text="Stop Voice Mode")

    def toggle_lock(self):
        self.gesture.locked = not self.gesture.locked
        self.log("Gestures " + ("locked" if self.gesture.locked else "unlocked"))

    def combined(self):
        if not self.gesture_on: self.toggle_gesture()
        if not self.voice.running: self.toggle_voice()
        self.log("Combined mode: point with your hand, say 'Kaal click'")

    def update_frame(self):
        if not self.gesture_on:
            return
        ok, frame = self.cap.read()
        if ok:
            frame = self.gesture.process(frame)
            img = ImageTk.PhotoImage(Image.fromarray(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)))
            self.video.imgtk = img
            self.video.configure(image=img)
        self.root.after(15, self.update_frame)

    def close(self):
        self.gesture_on = False
        self.voice.stop()
        if self.cap: self.cap.release()
        self.root.destroy()


if __name__ == "__main__":
    root = tk.Tk()
    App(root)
    root.mainloop()
