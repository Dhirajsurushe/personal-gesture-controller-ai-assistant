import { FilesetResolver, HandLandmarker } from "./vendor/vision_bundle.mjs";
import { parseVoiceCommand } from "./commands.js";

const video = document.querySelector("#camera");
const gestureButton = document.querySelector("#gesture-button");
const voiceButton = document.querySelector("#voice-button");
const siteButton = document.querySelector("#site-button");
const statusText = document.querySelector("#status");
const siteStatus = document.querySelector("#site-status");
const gestureLabel = document.querySelector("#gesture-label");
const cameraPlaceholder = document.querySelector("#camera-placeholder");
const activity = document.querySelector("#activity");

let stream = null;
let handLandmarker = null;
let animationFrame = 0;
let lastVideoTime = -1;
let currentTabId = null;
let gesturesOn = false;
let gesturesLocked = true;
let voiceRecognition = null;
let heldGesture = "";
let holdStarted = 0;
let lastClick = 0;
let lastSwipe = 0;
let previousScrollY = null;
let palmHistory = [];

function log(message) {
  const item = document.createElement("li");
  item.textContent = message;
  activity.prepend(item);
  while (activity.children.length > 8) activity.lastElementChild.remove();
}

function reportStatus(message) {
  statusText.textContent = message;
}

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab || null;
}

async function canAccessSite(tab) {
  if (!tab?.url || !tab.id) return false;
  let origin;
  try {
    origin = new URL(tab.url).origin;
  } catch {
    return false;
  }
  if (!["http:", "https:"].includes(new URL(tab.url).protocol)) return false;
  return chrome.permissions.contains({ origins: [`${origin}/*`] });
}

async function injectIntoTab(tab) {
  if (!tab?.id || !(await canAccessSite(tab))) {
    currentTabId = null;
    siteStatus.textContent = "Enable this website to send page gestures to it.";
    return false;
  }

  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["content.js"]
    });
    currentTabId = tab.id;
    siteStatus.textContent = `Enabled for ${new URL(tab.url).hostname}.`;
    return true;
  } catch (error) {
    currentTabId = null;
    siteStatus.textContent = `Could not enable this page: ${error.message}`;
    return false;
  }
}

async function refreshActiveTab() {
  const tab = await activeTab();
  if (!tab?.url || !tab.id) {
    currentTabId = null;
    siteStatus.textContent = "This browser page does not allow extension controls.";
    return;
  }

  if (await canAccessSite(tab)) {
    await injectIntoTab(tab);
  } else {
    currentTabId = null;
    let hostname = tab.url;
    try {
      hostname = new URL(tab.url).hostname || tab.url;
    } catch {
      hostname = tab.url;
    }
    siteStatus.textContent = `Select “Enable this site” to allow controls on ${hostname}.`;
  }
}

siteButton.addEventListener("click", async () => {
  const tab = await activeTab();
  if (!tab?.id || !tab.url) {
    siteStatus.textContent = "Open a regular website first.";
    return;
  }

  let origin;
  try {
    const url = new URL(tab.url);
    if (!["http:", "https:"].includes(url.protocol)) {
      siteStatus.textContent = "Browser internal pages cannot be controlled.";
      return;
    }
    origin = url.origin;
  } catch {
    siteStatus.textContent = "This page does not allow extension controls.";
    return;
  }

  try {
    const granted = await chrome.permissions.request({
      origins: [`${origin}/*`]
    });
    if (!granted) {
      siteStatus.textContent = "Site access was not granted.";
      return;
    }
    await injectIntoTab(tab);
  } catch (error) {
    siteStatus.textContent = `Could not enable this site: ${error.message}`;
  }
});

chrome.tabs.onActivated.addListener(() => {
  refreshActiveTab();
});
chrome.tabs.onUpdated.addListener((_tabId, changeInfo, tab) => {
  if (tab.active && (changeInfo.status === "complete" || changeInfo.url)) {
    refreshActiveTab();
  }
});

async function sendToPage(message) {
  if (!currentTabId) return false;
  try {
    await chrome.tabs.sendMessage(currentTabId, message);
    return true;
  } catch {
    currentTabId = null;
    siteStatus.textContent = "Re-enable this site to restore page controls.";
    return false;
  }
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function fingersUp(landmarks) {
  return [
    landmarks[8].y < landmarks[6].y,
    landmarks[12].y < landmarks[10].y,
    landmarks[16].y < landmarks[14].y,
    landmarks[20].y < landmarks[18].y
  ];
}

function heldFor(name, durationMs, now) {
  if (heldGesture !== name) {
    heldGesture = name;
    holdStarted = now;
    return false;
  }
  if (now - holdStarted < durationMs) return false;
  heldGesture = "";
  return true;
}

async function nextOrPreviousTab(direction) {
  const tabs = await chrome.tabs.query({ currentWindow: true });
  if (tabs.length < 2) {
    reportStatus("Open another tab first.");
    return;
  }
  const index = tabs.findIndex((tab) => tab.active);
  const nextIndex = (index + direction + tabs.length) % tabs.length;
  await chrome.tabs.update(tabs[nextIndex].id, { active: true });
  log(direction > 0 ? "Switched to next tab" : "Switched to previous tab");
}

async function processHand(landmarks) {
  const now = performance.now();
  const up = fingersUp(landmarks);
  const count = up.filter(Boolean).length;
  const pinch = distance(landmarks[4], landmarks[8]) < 0.055;

  if (gesturesLocked) {
    gestureLabel.textContent = count === 4 ? "Gesture: open palm — hold to unlock" : "Gesture: locked";
    if (count === 4 && heldFor("unlock", 1000, now)) {
      gesturesLocked = false;
      lastSwipe = now;
      reportStatus("Gestures unlocked. Hold a fist for one second to lock.");
      log("Gestures unlocked");
    } else if (count !== 4) {
      heldGesture = "";
    }
    return;
  }

  if (count === 0 && heldFor("lock", 1000, now)) {
    gesturesLocked = true;
    previousScrollY = null;
    palmHistory = [];
    reportStatus("Gestures locked.");
    log("Gestures locked");
    return;
  } else if (count !== 0 && heldGesture === "lock") {
    heldGesture = "";
  }

  if (!currentTabId) {
    gestureLabel.textContent = "Gesture: enable the current site first";
    return;
  }

  const index = landmarks[8];
  if (pinch) {
    gestureLabel.textContent = "Gesture: pinch = click";
    if (now - lastClick > 700) {
      await sendToPage({ type: "KAAL_CLICK" });
      lastClick = now;
      log("Page click");
    }
    return;
  }

  if (up[0] && !up[1] && !up[2] && !up[3]) {
    gestureLabel.textContent = "Gesture: index = move";
    previousScrollY = null;
    await sendToPage({
      type: "KAAL_MOVE",
      x: 1 - index.x,
      y: index.y
    });
    return;
  }

  if (up[0] && up[1] && !up[2] && !up[3]) {
    gestureLabel.textContent = "Gesture: two fingers = scroll";
    if (previousScrollY !== null) {
      const deltaY = (index.y - previousScrollY) * 900;
      if (Math.abs(deltaY) > 5) {
        await sendToPage({ type: "KAAL_SCROLL", deltaY });
      }
    }
    previousScrollY = index.y;
    return;
  }

  previousScrollY = null;
  if (count === 4) {
    gestureLabel.textContent = "Gesture: open palm = switch tab";
    palmHistory.push({ time: now, x: landmarks[0].x });
    palmHistory = palmHistory.filter((point) => now - point.time < 450);
    if (palmHistory.length > 2 && now - lastSwipe > 1000) {
      const deltaX = palmHistory[palmHistory.length - 1].x - palmHistory[0].x;
      if (Math.abs(deltaX) > 0.28) {
        await nextOrPreviousTab(deltaX > 0 ? 1 : -1);
        lastSwipe = now;
        palmHistory = [];
      }
    }
  } else {
    gestureLabel.textContent = "Gesture: idle";
    palmHistory = [];
  }
}

async function loadHandLandmarker() {
  if (handLandmarker) return handLandmarker;
  const vision = await FilesetResolver.forVisionTasks(
    chrome.runtime.getURL("vendor/wasm")
  );
  const options = {
    baseOptions: { modelAssetPath: chrome.runtime.getURL("models/hand_landmarker.task") },
    runningMode: "VIDEO",
    numHands: 1,
    minHandDetectionConfidence: 0.6,
    minHandPresenceConfidence: 0.6,
    minTrackingConfidence: 0.5
  };
  try {
    handLandmarker = await HandLandmarker.createFromOptions(vision, {
      ...options,
      baseOptions: { ...options.baseOptions, delegate: "GPU" }
    });
  } catch (error) {
    reportStatus(`GPU tracking unavailable; using CPU. ${error.message}`);
    handLandmarker = await HandLandmarker.createFromOptions(vision, options);
  }
  return handLandmarker;
}

async function renderFrame() {
  if (!gesturesOn) return;
  if (video.readyState >= 2 && video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    try {
      const result = handLandmarker.detectForVideo(video, performance.now());
      if (result.landmarks.length) {
        await processHand(result.landmarks[0]);
      } else {
        gestureLabel.textContent = "Gesture: no hand";
        heldGesture = "";
        previousScrollY = null;
        palmHistory = [];
      }
    } catch (error) {
      reportStatus(`Hand tracking stopped: ${error.message}`);
      stopGestures();
      return;
    }
  }
  animationFrame = requestAnimationFrame(renderFrame);
}

async function stopGestures() {
  gesturesOn = false;
  cancelAnimationFrame(animationFrame);
  await sendToPage({ type: "KAAL_HIDE" });
  if (stream) {
    stream.getTracks().forEach((track) => track.stop());
    stream = null;
  }
  video.srcObject = null;
  cameraPlaceholder.hidden = false;
  gestureButton.textContent = "Start gestures";
  gestureLabel.textContent = "Gesture: waiting";
  if (handLandmarker) {
    handLandmarker.close();
    handLandmarker = null;
  }
}

window.addEventListener("pagehide", () => {
  cancelAnimationFrame(animationFrame);
  stream?.getTracks().forEach((track) => track.stop());
  if (voiceRecognition) {
    voiceRecognition.onend = null;
    voiceRecognition.stop();
  }
});

gestureButton.addEventListener("click", async () => {
  if (gesturesOn) {
    await stopGestures();
    reportStatus("Camera stopped. Gestures are locked.");
    gesturesLocked = true;
    return;
  }

  gestureButton.disabled = true;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }
    });
    video.srcObject = stream;
    await video.play();
    await loadHandLandmarker();
    gesturesOn = true;
    gesturesLocked = true;
    lastVideoTime = -1;
    cameraPlaceholder.hidden = true;
    gestureButton.textContent = "Stop gestures";
    reportStatus("Camera on. Hold an open palm for one second to unlock gestures.");
    animationFrame = requestAnimationFrame(renderFrame);
  } catch (error) {
    await stopGestures();
    reportStatus(`Could not start camera/hand tracking: ${error.message}`);
  } finally {
    gestureButton.disabled = false;
  }
});

function stopVoice() {
  if (voiceRecognition) {
    voiceRecognition.onend = null;
    voiceRecognition.stop();
    voiceRecognition = null;
  }
  voiceButton.textContent = "Start voice";
}

async function executeCommand(command) {
  switch (command.type) {
    case "newTab":
      await chrome.tabs.create({});
      log("Opened a new tab");
      break;
    case "closeTab": {
      const tabs = await chrome.tabs.query({ currentWindow: true });
      const tab = tabs.find((item) => item.active);
      if (tabs.length < 2 || !tab?.id) {
        reportStatus("Keeping the last tab open.");
        return;
      }
      await chrome.tabs.remove(tab.id);
      log("Closed the current tab");
      break;
    }
    case "nextTab":
      await nextOrPreviousTab(1);
      break;
    case "previousTab":
      await nextOrPreviousTab(-1);
      break;
    case "openUrl":
      await chrome.tabs.create({ url: command.url });
      log(`Opened ${new URL(command.url).hostname}`);
      break;
    case "search": {
      const url = new URL("https://www.google.com/search");
      url.searchParams.set("q", command.query);
      await chrome.tabs.create({ url: url.toString() });
      log(`Searched for ${command.query}`);
      break;
    }
    case "click":
      if (!(await sendToPage({ type: "KAAL_CLICK" }))) {
        reportStatus("Enable the current site before using page clicks.");
      } else {
        log("Clicked at the on-page pointer");
      }
      break;
  }
}

voiceButton.addEventListener("click", () => {
  if (voiceRecognition) {
    stopVoice();
    reportStatus("Voice listening stopped.");
    return;
  }

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    reportStatus("Speech recognition is not available in this browser.");
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = "en-IN";
  recognition.continuous = true;
  recognition.interimResults = false;
  recognition.onresult = async (event) => {
    const phrase = event.results[event.results.length - 1][0].transcript;
    log(`Heard: ${phrase}`);
    const command = parseVoiceCommand(phrase);
    if (command) {
      try {
        await executeCommand(command);
      } catch (error) {
        reportStatus(`Could not run command: ${error.message}`);
      }
    } else {
      reportStatus("Command not recognized. See the supported phrases below.");
    }
  };
  recognition.onerror = (event) => {
    reportStatus(`Voice recognition error: ${event.error}`);
    if (["not-allowed", "service-not-allowed", "audio-capture", "network"].includes(event.error)) {
      stopVoice();
    }
  };
  recognition.onend = () => {
    if (voiceRecognition === recognition) {
      try {
        recognition.start();
      } catch (error) {
        stopVoice();
        reportStatus(`Could not continue voice recognition: ${error.message}`);
      }
    }
  };

  try {
    recognition.start();
    voiceRecognition = recognition;
    voiceButton.textContent = "Stop voice";
    reportStatus("Listening. Voice recognition may use your browser’s online speech service.");
  } catch (error) {
    reportStatus(`Could not start voice recognition: ${error.message}`);
  }
});

refreshActiveTab();
