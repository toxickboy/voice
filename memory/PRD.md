# WAVEFORGE — Product Requirements Document

## Original Problem Statement
> "build me a saas for audio editing it can edit audio of upto 5 minutes at one time it should has all necessary features a audio editing app should have plus user can perform all operation that can be performed on any audio like importing audio merging audio like without any complication"

## User Choices (confirmed 2026-02)
- All audio editing features
- No auth (single-user for now, scalable to 1000+ concurrent users because processing is client-side)
- Browser-only processing with instant download
- No AI features
- Design: agent-chosen (Swiss high-contrast DAW studio console aesthetic)

## Architecture
- **Frontend-heavy** React app using Web Audio API for all decoding, effects, mixing, and offline rendering. Each user's browser does its own work — backend load is negligible which scales linearly.
- **Backend** (FastAPI + MongoDB) kept minimal (status boilerplate only). Ready to host project persistence / auth when needed.
- Libraries added: `@breezystack/lamejs` (MP3 encoding). Custom WAV encoder. Custom canvas waveform renderer (no wavesurfer dep).

## User Personas
1. **Podcaster / Creator** — trims, merges, and cleans up episodes; needs fast exports.
2. **Musician / Producer** — layers stems, applies EQ/reverb/delay for quick mockups.
3. **Journalist / Student** — cuts interview segments, exports shareable MP3s.

## Core Requirements (static)
- Import MP3/WAV/OGG/M4A/FLAC, up to 5 minutes per clip (auto-truncated beyond).
- Multi-track timeline with per-track waveform, color, selection, rename, mute/solo/duplicate/delete.
- Edit operations: Trim, Cut, Split (at playhead), Merge (offline render to single track).
- Per-track effects: volume, pan, fade-in/out, speed (0.5×–2×), pitch (±12 semitones), 5-band EQ, reverb, delay (time + feedback + amount), noise gate.
- Transport: play/pause/stop, seek, master volume, timecode, zoomable timeline, shift+drag selection.
- Export: MP3 (128/192/256/320 kbps) and WAV (16-bit PCM) with instant download.
- Undo/Redo, keyboard shortcuts.

## What's Implemented (2026-02)
- [x] Empty state with drag-and-drop + import CTA
- [x] Multi-file import with auto-coloring and 5-min truncation
- [x] Track list with mute/solo/volume/rename/duplicate/delete
- [x] Timeline: ruler, zoom, playhead, waveforms, shift+drag selection
- [x] Inspector: Split / Cut / Trim, 15+ sliders, 5-band EQ, full effects chain
- [x] Transport bar with timecode, master volume, play/pause/stop
- [x] Export dialog — MP3 + WAV with bitrate selection
- [x] Undo / Redo (snapshot stack)
- [x] Keyboard shortcuts (Space, M, S, Delete, Ctrl+Z/Shift+Z, ?)
- [x] Merge-all-tracks offline render
- [x] Help dialog
- [x] Frontend E2E tested — 100% pass

## Prioritized Backlog
### P0 (next iteration)
- Drag track clips horizontally on the timeline to reposition (currently startTime is set programmatically only).
- Visual peak/VU meters on transport bar.
- Project save/load (localStorage) — non-blocking, pure FE.

### P1
- Auth (JWT or Emergent Google) and cloud project persistence (MongoDB collection + backend CRUD).
- Shareable export links via cloud storage.
- More effects: compressor, chorus, flanger, distortion.
- True independent pitch/time (phase vocoder or soundtouch-js).
- OGG/Opus export via MediaRecorder.

### P2
- Real-time collaboration.
- Stem separation via AI (vocals/instruments).
- Batch export / automation.
- Mobile-responsive layout.

## Next Tasks
- Gather user feedback on first MVP drop.
- If approved, implement P0 items (draggable clips + meters + save/load).
