"""Hand-gesture engine: tracking, lock/unlock, cursor, click, scroll, volume, swipe."""
import time
import cv2
import numpy as np
import pyautogui
import mediapipe as mp

pyautogui.FAILSAFE = False
pyautogui.PAUSE = 0

mp_hands = mp.solutions.hands
mp_draw = mp.solutions.drawing_utils


class GestureEngine:
    def __init__(self, on_event=print, sensitivity=1.0):
        self.on_event = on_event          # callback(text) for log + voice feedback
        self.sensitivity = sensitivity    # 0.5 - 2.0
        self.locked = True                # starts locked so nothing triggers by accident
        self.hands = mp_hands.Hands(max_num_hands=1, min_detection_confidence=0.7,
                                    min_tracking_confidence=0.6)
        self.screen_w, self.screen_h = pyautogui.size()
        self.margin = 100                 # active area margin (px) in 640x480 frame
        self.prev = np.array([0.0, 0.0])
        self.hold_gesture, self.hold_start = None, 0.0
        self.last_click = self.last_swipe = self.last_vol = 0.0
        self.prev_scroll_y = None
        self.prev_vol_y = None
        self.wrist_hist = []
        self.current_gesture = "none"
        self.pointer = (0, 0)             # last cursor position (used by combined mode)

    # ---------- helpers ----------
    @staticmethod
    def fingers_up(lm, label):
        """Return [thumb, index, middle, ring, pinky] as 0/1."""
        tips, pips = [8, 12, 16, 20], [6, 10, 14, 18]
        f = [1 if lm[t].y < lm[p].y else 0 for t, p in zip(tips, pips)]
        thumb = lm[4].x < lm[3].x if label == "Right" else lm[4].x > lm[3].x
        return [1 if thumb else 0] + f

    @staticmethod
    def dist(a, b):
        return float(np.hypot(a.x - b.x, a.y - b.y))

    def _held(self, name, seconds):
        """True once `name` has been held continuously for `seconds`."""
        now = time.time()
        if self.hold_gesture != name:
            self.hold_gesture, self.hold_start = name, now
            return False
        if now - self.hold_start >= seconds:
            self.hold_start = now + 999   # prevent re-trigger until gesture changes
            return True
        return False

    # ---------- main per-frame processing ----------
    def process(self, frame):
        frame = cv2.flip(frame, 1)
        h, w = frame.shape[:2]
        res = self.hands.process(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
        self.current_gesture = "no hand"
        self.wrist_hist = self.wrist_hist[-8:]

        if res.multi_hand_landmarks:
            hand = res.multi_hand_landmarks[0]
            label = res.multi_handedness[0].classification[0].label
            lm = hand.landmark
            mp_draw.draw_landmarks(frame, hand, mp_hands.HAND_CONNECTIONS)
            fu = self.fingers_up(lm, label)
            self._handle(lm, fu, w, h)
        else:
            self.prev_scroll_y = self.prev_vol_y = None
            self.hold_gesture = None

        color = (0, 0, 255) if self.locked else (0, 200, 0)
        status = "LOCKED (show open palm 1s)" if self.locked else "ACTIVE (fist 1s to lock)"
        cv2.rectangle(frame, (self.margin, self.margin), (w - self.margin, h - self.margin), color, 2)
        cv2.putText(frame, status, (10, 25), cv2.FONT_HERSHEY_SIMPLEX, 0.6, color, 2)
        cv2.putText(frame, f"Gesture: {self.current_gesture}", (10, 55),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 0), 2)
        return frame

    def _handle(self, lm, fu, w, h):
        thumb, idx, mid, ring, pinky = fu
        pinch = self.dist(lm[4], lm[8]) < 0.05
        count = sum(fu[1:])

        # --- lock / unlock (safety gestures) ---
        if self.locked:
            self.current_gesture = "open palm" if count == 4 else "locked"
            if count == 4 and thumb and self._held("unlock", 1.0):
                self.locked = False
                self.on_event("Gestures unlocked")
            return
        if count == 0 and not thumb and self._held("lock", 1.0):
            self.locked = True
            self.on_event("Gestures locked")
            return

        now = time.time()
        wrist = lm[0]

        # --- click (pinch thumb + index) ---
        if pinch:
            self.current_gesture = "pinch = click"
            if now - self.last_click > 0.6:
                pyautogui.click()
                self.last_click = now
                self.on_event("Click")
            return

        # --- move cursor (index only) ---
        if idx and not mid and not ring and not pinky:
            self.current_gesture = "index = move"
            self.prev_scroll_y = self.prev_vol_y = None
            x = np.interp(lm[8].x * w, (self.margin, w - self.margin), (0, self.screen_w))
            y = np.interp(lm[8].y * h, (self.margin, h - self.margin), (0, self.screen_h))
            target = np.array([x, y])
            smooth = max(2.0, 7.0 / self.sensitivity)
            self.prev = self.prev + (target - self.prev) / smooth
            px, py = int(np.clip(self.prev[0], 0, self.screen_w - 1)), int(np.clip(self.prev[1], 0, self.screen_h - 1))
            pyautogui.moveTo(px, py)
            self.pointer = (px, py)

        # --- scroll (index + middle, move hand up/down) ---
        elif idx and mid and not ring and not pinky:
            self.current_gesture = "two fingers = scroll"
            if self.prev_scroll_y is not None:
                dy = (self.prev_scroll_y - lm[8].y) * 1500 * self.sensitivity
                if abs(dy) > 5:
                    pyautogui.scroll(int(dy))
            self.prev_scroll_y = lm[8].y

        # --- volume (three fingers, move hand up/down) ---
        elif idx and mid and ring and not pinky:
            self.current_gesture = "three fingers = volume"
            if self.prev_vol_y is not None and now - self.last_vol > 0.12:
                d = self.prev_vol_y - lm[8].y
                if abs(d) > 0.02:
                    pyautogui.press("volumeup" if d > 0 else "volumedown")
                    self.last_vol = now
                    self.prev_vol_y = lm[8].y
            elif self.prev_vol_y is None:
                self.prev_vol_y = lm[8].y

        # --- swipe left/right with open palm (next/prev slide or tab) ---
        elif count == 4:
            self.current_gesture = "open palm = swipe"
            self.wrist_hist.append((now, wrist.x))
            self.wrist_hist = [p for p in self.wrist_hist if now - p[0] < 0.4]
            if len(self.wrist_hist) > 2 and now - self.last_swipe > 1.0:
                dx = self.wrist_hist[-1][1] - self.wrist_hist[0][1]
                if abs(dx) > 0.30:
                    pyautogui.press("right" if dx > 0 else "left")
                    self.on_event("Swipe " + ("right" if dx > 0 else "left"))
                    self.last_swipe = now
                    self.wrist_hist.clear()
        else:
            self.current_gesture = "idle"
            self.prev_scroll_y = self.prev_vol_y = None
