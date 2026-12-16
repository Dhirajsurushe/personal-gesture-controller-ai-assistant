import test from "node:test";
import assert from "node:assert/strict";
import { parseVoiceCommand } from "../commands.js";

test("parses supported tab commands with the wake word", () => {
  assert.deepEqual(parseVoiceCommand("Kaal, next tab"), { type: "nextTab" });
  assert.deepEqual(parseVoiceCommand("previous tab"), { type: "previousTab" });
  assert.deepEqual(parseVoiceCommand("close tab"), { type: "closeTab" });
  assert.deepEqual(parseVoiceCommand("new tab"), { type: "newTab" });
});

test("parses allowlisted sites and encodes search queries", () => {
  assert.deepEqual(parseVoiceCommand("open youtube"), {
    type: "openUrl",
    url: "https://www.youtube.com/"
  });
  assert.deepEqual(parseVoiceCommand("search for cats & dogs"), {
    type: "search",
    query: "cats & dogs"
  });
});

test("ignores unsupported phrases", () => {
  assert.equal(parseVoiceCommand("delete my account"), null);
});
