# AnchorPoint

a place to set something down.

---

## Test / dev commands

Add `?dev` to any page URL to get a small panel in the corner. Console helpers are also always available.

### Layer 1 — `index.html?dev`
Panel buttons: **dream · normal · eyes · palette · reset**

| console | effect |
|---|---|
| `AP.dream()` | force the next load to render as **DreamScape** (sets the cadence, reloads) |
| `AP.normal()` | reset the cadence to a normal load |
| `AP.eyes()` | trigger the 1-in-100 eyes takeover now (needs `img/eyes.png`) |
| `AP.palette()` | toggle the 1-in-100 green-accent drift |
| `AP.reset()` | wipe **all** AnchorPoint + Ledger localStorage and reload |
| `AP.state()` | `{ pos, gap, dreaming }` for the reload cadence |

Cadence: 7–10 normal loads, then 2 shown as "DreamScape", repeat.

### Layer 2 — `ledger/`
No dev panel. `ledger/?revisar` marks the paragraphs that are still drafts.
All text lives in `ledger/data.js` (`body`/`line` = final, `draft` = awaiting approval, `lote` = release batch).
`ledger/cipher.js` is not part of the Ledger: `stillwater.html` uses it.

### localStorage keys

`ap_pos` `ap_gap` `ap_lastMessage` · `st_visits` `st_seenDark` `st_seenLight` · `lg3_lote` `lg3_n` `lg3_mute` (`lg_*` = old Ledger, still wiped)

Full wipe from `index.html` console: `AP.reset()`.

---

## Map

**Layer 1 (AnchorPoint):** `index.html` → `still.html` → `feed.html` → `clearance.html` → `notcrazy.html` → `ledger/`
**Layer 2 (The Ledger):** one page (`ledger/#file`): photo board, reading pages, sound. The previous loose-leaf version is in git history.

`call-sim.html` — the simulated outgoing call, reached from the discreet number in the `index.html` footer.
