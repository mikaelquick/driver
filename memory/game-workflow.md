---
name: game-workflow
description: "How to work on Ocean Heat '99 — test in Chrome before reporting, commit/push only on request, cache gotcha"
metadata:
  type: feedback
---

Implement the whole feature, then verify it in Chrome (local `python3 -m http.server 8765`, drive the game via javascript_tool + screenshots, check console errors) before reporting. Only commit/push when the user says "commita och pusha" / "commita".

**Why:** the user praised this flow ("du har gjort riktigt bra jobb") — they want playable, tested features, and control over when things ship.

**How to apply:** after edits, `node --check` every JS file, then test in browser. Chrome caches the script tags: before `location.reload()` run `await fetch('<file>.js', {cache:'reload'})` for each changed file, or you'll test stale code. Catch runtime errors with `window.onerror` pushing into `window.__errs` after reload, and drive tests by calling game functions directly (doAct('play'), setWaypoint, spawnPack, setRel...).

Related: [[ocean-heat-game]], [[user-swedish]]
