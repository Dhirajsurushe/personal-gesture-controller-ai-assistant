const SITES = {
  google: "https://www.google.com/",
  youtube: "https://www.youtube.com/",
  gmail: "https://mail.google.com/"
};

export function parseVoiceCommand(phrase) {
  const command = phrase.trim().toLowerCase().replace(/^kaal[\s,]*/, "");

  if (/^(new|open) tab$/.test(command)) {
    return { type: "newTab" };
  }
  if (/^(close|close this) tab$/.test(command)) {
    return { type: "closeTab" };
  }
  if (/^(next|switch to next) tab$/.test(command)) {
    return { type: "nextTab" };
  }
  if (/^(previous|prev|switch to previous) tab$/.test(command)) {
    return { type: "previousTab" };
  }
  if (command === "click") {
    return { type: "click" };
  }

  const siteMatch = command.match(/^open (google|youtube|gmail)$/);
  if (siteMatch) {
    return { type: "openUrl", url: SITES[siteMatch[1]] };
  }

  const searchMatch = command.match(/^search(?: for)?\s+(.+)$/);
  if (searchMatch) {
    return { type: "search", query: searchMatch[1].trim() };
  }

  return null;
}
