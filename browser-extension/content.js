(() => {
  if (globalThis.__kaalGestureContentLoaded) return;
  globalThis.__kaalGestureContentLoaded = true;

  const markerId = "kaal-gesture-pointer";
  let marker = document.getElementById(markerId);
  let pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };

  if (!marker) {
    marker = document.createElement("div");
    marker.id = markerId;
    marker.setAttribute("aria-hidden", "true");
    Object.assign(marker.style, {
      position: "fixed",
      left: "0",
      top: "0",
      width: "22px",
      height: "22px",
      border: "3px solid #ff4d6d",
      borderRadius: "50%",
      boxSizing: "border-box",
      background: "rgba(255, 77, 109, 0.18)",
      boxShadow: "0 0 0 2px rgba(255,255,255,.8)",
      pointerEvents: "none",
      zIndex: "2147483647",
      transform: "translate(-50%, -50%)",
      display: "none"
    });
    document.documentElement.appendChild(marker);
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === "KAAL_MOVE") {
      pointer = {
        x: Math.max(0, Math.min(window.innerWidth, message.x * window.innerWidth)),
        y: Math.max(0, Math.min(window.innerHeight, message.y * window.innerHeight))
      };
      marker.style.left = `${pointer.x}px`;
      marker.style.top = `${pointer.y}px`;
      marker.style.display = "block";
      sendResponse({ ok: true });
      return;
    }

    if (message?.type === "KAAL_SCROLL") {
      window.scrollBy({ top: message.deltaY, behavior: "smooth" });
      sendResponse({ ok: true });
      return;
    }

    if (message?.type === "KAAL_HIDE") {
      marker.style.display = "none";
      sendResponse({ ok: true });
      return;
    }

    if (message?.type === "KAAL_CLICK") {
      const target = document.elementFromPoint(pointer.x, pointer.y);
      if (target && !target.closest(`#${markerId}`)) {
        target.click();
        sendResponse({ ok: true });
      } else {
        sendResponse({ ok: false });
      }
    }
  });
})();
