import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { toast } from "sonner";
import {
  getEngine,
  defaultEffects,
  makeId,
  TRACK_COLORS,
  MAX_DURATION,
  cutRange,
} from "@/audio/engine";
import TopBar from "@/components/editor/TopBar";
import EmptyState from "@/components/editor/EmptyState";
import TrackList from "@/components/editor/TrackList";
import Timeline from "@/components/editor/Timeline";
import Inspector from "@/components/editor/Inspector";
import Transport from "@/components/editor/Transport";
import ExportDialog from "@/components/editor/ExportDialog";
import KeyboardHints from "@/components/editor/KeyboardHints";

const DEFAULT_ZOOM = 60; // pixels per second
const MIN_ZOOM = 20;
const MAX_ZOOM = 240;

export default function Editor() {
  const engine = useMemo(() => getEngine(), []);

  const [tracks, setTracks] = useState([]);
  const [selectedTrackId, setSelectedTrackId] = useState(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [masterVolume, setMasterVolume] = useState(1.0);
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [selection, setSelection] = useState(null); // { start, end } in seconds
  const [exportOpen, setExportOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [isRendering, setIsRendering] = useState(false);

  // Undo history
  const historyRef = useRef({ past: [], future: [] });
  const suppressHistoryRef = useRef(false);

  // Project duration = max of track (startTime + effective segment duration)
  const duration = useMemo(() => {
    let max = 0;
    for (const t of tracks) {
      const rate = (t.effects.speed || 1) * Math.pow(2, (t.effects.pitchSemis || 0) / 12);
      const trimStart = t.trimStart || 0;
      const trimEnd = t.trimEnd ?? (t.buffer ? t.buffer.duration : 0);
      const segDur = Math.max(0, trimEnd - trimStart);
      const end = (t.startTime || 0) + segDur / rate;
      if (end > max) max = end;
    }
    return Math.max(max, 10);
  }, [tracks]);

  const selectedTrack = tracks.find((t) => t.id === selectedTrackId) || null;

  // Push snapshot for undo
  const pushHistory = useCallback(() => {
    if (suppressHistoryRef.current) return;
    const snapshot = tracks.map((t) => ({
      ...t,
      effects: JSON.parse(JSON.stringify(t.effects)),
    }));
    historyRef.current.past.push(snapshot);
    if (historyRef.current.past.length > 50) historyRef.current.past.shift();
    historyRef.current.future = [];
  }, [tracks]);

  // Engine tick updates playhead
  useEffect(() => {
    engine.onTick = (t) => {
      setCurrentTime(t);
      if (t >= duration) {
        engine.stop();
        setIsPlaying(false);
        setCurrentTime(0);
      }
    };
    return () => {
      engine.onTick = null;
    };
  }, [engine, duration]);

  // Master volume sync
  useEffect(() => {
    engine.setMasterVolume(masterVolume);
  }, [engine, masterVolume]);

  // --- Import ---
  const importFiles = useCallback(
    async (files) => {
      const list = Array.from(files || []);
      if (list.length === 0) return;
      pushHistory();
      let appended = [...tracks];
      for (const file of list) {
        try {
          const buffer = await engine.decodeFile(file);
          const usedColors = appended.map((t) => t.color);
          const color =
            TRACK_COLORS.find((c) => !usedColors.includes(c)) ||
            TRACK_COLORS[appended.length % TRACK_COLORS.length];
          const newTrack = {
            id: makeId(),
            name: file.name.replace(/\.[^.]+$/, ""),
            buffer,
            color,
            startTime: 0,
            trimStart: 0,
            trimEnd: buffer.duration,
            effects: defaultEffects(),
          };
          appended = [...appended, newTrack];
          if (buffer.duration >= MAX_DURATION - 0.01) {
            toast.warning(
              `"${newTrack.name}" exceeded 5-minute limit — truncated.`
            );
          } else {
            toast.success(`Imported "${newTrack.name}"`);
          }
        } catch (err) {
          toast.error(`Failed to decode "${file.name}"`);
        }
      }
      setTracks(appended);
      if (!selectedTrackId && appended.length > 0) {
        setSelectedTrackId(appended[0].id);
      }
    },
    [engine, tracks, selectedTrackId, pushHistory]
  );

  // --- Track operations ---
  const updateTrack = useCallback((id, patch) => {
    setTracks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  }, []);

  const updateEffect = useCallback((id, key, value) => {
    setTracks((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              effects: applyEffectPatch(t.effects, key, value),
            }
          : t
      )
    );
  }, []);

  const removeTrack = useCallback(
    (id) => {
      pushHistory();
      setTracks((prev) => prev.filter((t) => t.id !== id));
      if (selectedTrackId === id) setSelectedTrackId(null);
    },
    [selectedTrackId, pushHistory]
  );

  const duplicateTrack = useCallback(
    (id) => {
      pushHistory();
      setTracks((prev) => {
        const t = prev.find((x) => x.id === id);
        if (!t) return prev;
        const copy = {
          ...t,
          id: makeId(),
          name: `${t.name} copy`,
          effects: JSON.parse(JSON.stringify(t.effects)),
        };
        return [...prev, copy];
      });
    },
    [pushHistory]
  );

  const splitAtPlayhead = useCallback(
    (id) => {
      const t = tracks.find((x) => x.id === id);
      if (!t) return;
      const localTime = (currentTime - (t.startTime || 0)) *
        (t.effects.speed || 1) *
        Math.pow(2, (t.effects.pitchSemis || 0) / 12);
      const splitAt = (t.trimStart || 0) + localTime;
      const trimEnd = t.trimEnd ?? t.buffer.duration;
      if (splitAt <= (t.trimStart || 0) + 0.05 || splitAt >= trimEnd - 0.05) {
        toast.error("Place playhead inside this track to split.");
        return;
      }
      pushHistory();
      const left = { ...t, trimEnd: splitAt, effects: JSON.parse(JSON.stringify(t.effects)) };
      const rate = (t.effects.speed || 1) * Math.pow(2, (t.effects.pitchSemis || 0) / 12);
      const rightStart = (t.startTime || 0) + (splitAt - (t.trimStart || 0)) / rate;
      const right = {
        ...t,
        id: makeId(),
        name: `${t.name} (b)`,
        trimStart: splitAt,
        trimEnd,
        startTime: rightStart,
        effects: JSON.parse(JSON.stringify(t.effects)),
      };
      setTracks((prev) => {
        const idx = prev.findIndex((x) => x.id === id);
        const next = [...prev];
        next.splice(idx, 1, left, right);
        return next;
      });
      toast.success("Track split");
    },
    [tracks, currentTime, pushHistory]
  );

  const cutSelectionFromTrack = useCallback(
    (id) => {
      if (!selection) {
        toast.error("Drag on the timeline to create a selection first.");
        return;
      }
      const t = tracks.find((x) => x.id === id);
      if (!t) return;
      const rate = (t.effects.speed || 1) * Math.pow(2, (t.effects.pitchSemis || 0) / 12);
      const trackLocalStart = Math.max(0, (selection.start - (t.startTime || 0)) * rate);
      const trackLocalEnd = Math.max(0, (selection.end - (t.startTime || 0)) * rate);
      const absStart = (t.trimStart || 0) + trackLocalStart;
      const absEnd = (t.trimStart || 0) + trackLocalEnd;
      if (absEnd <= absStart) {
        toast.error("Selection does not overlap this track.");
        return;
      }
      pushHistory();
      const newBuffer = cutRange(t.buffer, absStart, absEnd);
      updateTrack(id, {
        buffer: newBuffer,
        trimStart: 0,
        trimEnd: newBuffer.duration,
      });
      setSelection(null);
      toast.success("Range cut from track");
    },
    [tracks, selection, pushHistory, updateTrack]
  );

  const trimToSelection = useCallback(
    (id) => {
      if (!selection) {
        toast.error("Drag on the timeline to create a selection first.");
        return;
      }
      const t = tracks.find((x) => x.id === id);
      if (!t) return;
      const rate = (t.effects.speed || 1) * Math.pow(2, (t.effects.pitchSemis || 0) / 12);
      const localStart = Math.max(0, (selection.start - (t.startTime || 0)) * rate);
      const localEnd = Math.max(0, (selection.end - (t.startTime || 0)) * rate);
      const absStart = (t.trimStart || 0) + localStart;
      const absEnd = Math.min(t.buffer.duration, (t.trimStart || 0) + localEnd);
      if (absEnd <= absStart) {
        toast.error("Selection does not overlap this track.");
        return;
      }
      pushHistory();
      updateTrack(id, {
        trimStart: absStart,
        trimEnd: absEnd,
        startTime: selection.start,
      });
      setSelection(null);
      toast.success("Trimmed to selection");
    },
    [tracks, selection, pushHistory, updateTrack]
  );

  const mergeAllTracks = useCallback(async () => {
    if (tracks.length < 2) {
      toast.error("Need at least 2 tracks to merge.");
      return;
    }
    pushHistory();
    setIsRendering(true);
    try {
      const rendered = await engine.renderMix(tracks, duration, 1.0);
      const merged = {
        id: makeId(),
        name: "Merged Track",
        buffer: rendered,
        color: TRACK_COLORS[0],
        startTime: 0,
        trimStart: 0,
        trimEnd: rendered.duration,
        effects: defaultEffects(),
      };
      setTracks([merged]);
      setSelectedTrackId(merged.id);
      toast.success("Tracks merged");
    } catch (e) {
      toast.error("Merge failed");
    } finally {
      setIsRendering(false);
    }
  }, [engine, tracks, duration, pushHistory]);

  // --- Transport ---
  const play = useCallback(() => {
    if (tracks.length === 0) return;
    const hasSolo = tracks.some((t) => t.effects.solo);
    engine.play(tracks, currentTime, hasSolo);
    setIsPlaying(true);
  }, [engine, tracks, currentTime]);

  const pause = useCallback(() => {
    engine.pause();
    setIsPlaying(false);
  }, [engine]);

  const stop = useCallback(() => {
    engine.stop();
    engine.startOffset = 0;
    setIsPlaying(false);
    setCurrentTime(0);
  }, [engine]);

  const seek = useCallback(
    (t) => {
      const clamped = Math.max(0, Math.min(duration, t));
      const wasPlaying = isPlaying;
      engine.stop();
      engine.startOffset = clamped;
      setCurrentTime(clamped);
      if (wasPlaying) {
        const hasSolo = tracks.some((tr) => tr.effects.solo);
        engine.play(tracks, clamped, hasSolo);
        setIsPlaying(true);
      }
    },
    [engine, tracks, duration, isPlaying]
  );

  // Restart currently playing audio when tracks/effects change
  useEffect(() => {
    if (!isPlaying) return;
    const pos = engine.getCurrentTime();
    const hasSolo = tracks.some((t) => t.effects.solo);
    engine.play(tracks, pos, hasSolo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tracks]);

  // --- Undo / Redo ---
  const undo = useCallback(() => {
    const past = historyRef.current.past;
    if (past.length === 0) return;
    const prev = past.pop();
    historyRef.current.future.push(tracks);
    suppressHistoryRef.current = true;
    setTracks(prev);
    setTimeout(() => {
      suppressHistoryRef.current = false;
    }, 0);
  }, [tracks]);

  const redo = useCallback(() => {
    const future = historyRef.current.future;
    if (future.length === 0) return;
    const next = future.pop();
    historyRef.current.past.push(tracks);
    suppressHistoryRef.current = true;
    setTracks(next);
    setTimeout(() => {
      suppressHistoryRef.current = false;
    }, 0);
  }, [tracks]);

  // --- Keyboard shortcuts ---
  useEffect(() => {
    const onKey = (e) => {
      // ignore while typing
      const tag = (e.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea") return;
      if (e.code === "Space") {
        e.preventDefault();
        isPlaying ? pause() : play();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedTrackId) {
          e.preventDefault();
          removeTrack(selectedTrackId);
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (e.key.toLowerCase() === "m" && selectedTrackId) {
        const t = tracks.find((x) => x.id === selectedTrackId);
        if (t) updateEffect(selectedTrackId, "muted", !t.effects.muted);
      } else if (e.key.toLowerCase() === "s" && selectedTrackId) {
        const t = tracks.find((x) => x.id === selectedTrackId);
        if (t) updateEffect(selectedTrackId, "solo", !t.effects.solo);
      } else if (e.key.toLowerCase() === "?") {
        setHelpOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isPlaying, play, pause, selectedTrackId, tracks, removeTrack, undo, redo, updateEffect]);

  return (
    <div
      className="h-screen w-full flex flex-col text-white relative"
      style={{ background: "hsl(var(--app-bg))" }}
      data-testid="editor-root"
    >
      <TopBar
        onImport={importFiles}
        onExport={() => {
          if (tracks.length === 0) {
            toast.error("Import some audio first.");
            return;
          }
          setExportOpen(true);
        }}
        onUndo={undo}
        onRedo={redo}
        onHelp={() => setHelpOpen(true)}
        onMerge={mergeAllTracks}
        tracksCount={tracks.length}
        isRendering={isRendering}
      />

      {tracks.length === 0 ? (
        <EmptyState onImport={importFiles} />
      ) : (
        <div className="flex flex-1 overflow-hidden gap-3 px-3 pt-3 pb-28 min-h-0">
          <TrackList
            tracks={tracks}
            selectedTrackId={selectedTrackId}
            onSelect={setSelectedTrackId}
            onUpdateEffect={updateEffect}
            onRemove={removeTrack}
            onDuplicate={duplicateTrack}
            onRename={(id, name) => updateTrack(id, { name })}
          />

          <Timeline
            tracks={tracks}
            selectedTrackId={selectedTrackId}
            onSelectTrack={setSelectedTrackId}
            duration={duration}
            currentTime={currentTime}
            zoom={zoom}
            onZoomChange={setZoom}
            minZoom={MIN_ZOOM}
            maxZoom={MAX_ZOOM}
            onSeek={seek}
            selection={selection}
            onSelectionChange={setSelection}
          />

          <Inspector
            track={selectedTrack}
            onUpdateEffect={updateEffect}
            onSplit={splitAtPlayhead}
            onCut={cutSelectionFromTrack}
            onTrim={trimToSelection}
            hasSelection={!!selection}
          />
        </div>
      )}

      <Transport
        isPlaying={isPlaying}
        onPlay={play}
        onPause={pause}
        onStop={stop}
        currentTime={currentTime}
        duration={duration}
        masterVolume={masterVolume}
        onMasterVolume={setMasterVolume}
      />

      <ExportDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        tracks={tracks}
        duration={duration}
        masterVolume={masterVolume}
        engine={engine}
      />
      <KeyboardHints open={helpOpen} onOpenChange={setHelpOpen} />
    </div>
  );
}

function applyEffectPatch(effects, key, value) {
  // key may be dotted path like "eq.low" or "delay.time"
  const parts = key.split(".");
  const next = JSON.parse(JSON.stringify(effects));
  let cur = next;
  for (let i = 0; i < parts.length - 1; i++) {
    cur = cur[parts[i]];
  }
  cur[parts[parts.length - 1]] = value;
  return next;
}
