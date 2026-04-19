import { useEffect, useRef, useState, useCallback } from "react";
import { drawWaveform, drawPlayhead } from "@/audio/waveform";
import { ZoomIn, ZoomOut } from "lucide-react";

export default function Timeline({
  tracks,
  selectedTrackId,
  onSelectTrack,
  duration,
  currentTime,
  zoom,
  onZoomChange,
  minZoom,
  maxZoom,
  onSeek,
  selection,
  onSelectionChange,
}) {
  const contentRef = useRef(null);
  const scrollRef = useRef(null);
  const [isSelecting, setIsSelecting] = useState(false);
  const [dragStart, setDragStart] = useState(0);

  const contentWidth = duration * zoom;

  const timeToPx = useCallback((t) => t * zoom, [zoom]);
  const pxToTime = useCallback((px) => px / zoom, [zoom]);

  // Timeline interaction (seek + selection)
  const onMouseDown = (e) => {
    if (!contentRef.current) return;
    const rect = contentRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const t = Math.max(0, Math.min(duration, pxToTime(x)));
    if (e.shiftKey) {
      setIsSelecting(true);
      setDragStart(t);
      onSelectionChange({ start: t, end: t });
    } else {
      onSelectionChange(null);
      onSeek(t);
      setIsSelecting(true);
      setDragStart(t);
    }
  };

  useEffect(() => {
    if (!isSelecting) return;
    const onMove = (e) => {
      if (!contentRef.current) return;
      const rect = contentRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const t = Math.max(0, Math.min(duration, pxToTime(x)));
      if (Math.abs(t - dragStart) > 0.05) {
        onSelectionChange({
          start: Math.min(dragStart, t),
          end: Math.max(dragStart, t),
        });
      }
    };
    const onUp = () => setIsSelecting(false);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [isSelecting, dragStart, duration, pxToTime, onSelectionChange]);

  return (
    <div
      className="flex-1 min-w-0 flex flex-col bg-[hsl(var(--surface))] border border-border rounded-sm overflow-hidden"
      data-testid="timeline"
    >
      <TimelineHeader
        duration={duration}
        zoom={zoom}
        onZoom={onZoomChange}
        minZoom={minZoom}
        maxZoom={maxZoom}
      />
      <div
        ref={scrollRef}
        className="flex-1 overflow-auto scrollbar-thin relative"
        onMouseDown={onMouseDown}
      >
        <div
          ref={contentRef}
          className="relative"
          style={{
            width: Math.max(contentWidth, 800),
            minHeight: "100%",
          }}
        >
          <Ruler duration={duration} zoom={zoom} />
          <div className="flex flex-col divide-y divide-[hsl(var(--border))]">
            {tracks.map((t) => (
              <TrackRow
                key={t.id}
                track={t}
                selected={t.id === selectedTrackId}
                onSelect={() => onSelectTrack(t.id)}
                zoom={zoom}
                timeToPx={timeToPx}
              />
            ))}
          </div>

          {selection && (
            <div
              className="absolute top-0 bottom-0 bg-[hsl(var(--primary)/0.15)] border-x border-[hsl(var(--primary))] pointer-events-none z-20"
              style={{
                left: timeToPx(selection.start),
                width: Math.max(2, timeToPx(selection.end - selection.start)),
              }}
              data-testid="selection-overlay"
            />
          )}

          <Playhead
            currentTime={currentTime}
            timeToPx={timeToPx}
          />
        </div>
      </div>
      <div className="px-3 py-1.5 flex items-center gap-2 border-t border-border bg-[hsl(var(--surface))] text-[10px]">
        <span className="label-cap">
          shift-drag to select · click to seek
        </span>
        <div className="flex-1" />
        {selection && (
          <span className="font-data text-[10px] text-[hsl(var(--primary))]">
            SEL {formatTime(selection.start)} → {formatTime(selection.end)} ·{" "}
            {(selection.end - selection.start).toFixed(2)}s
          </span>
        )}
      </div>
    </div>
  );
}

function TimelineHeader({ duration, zoom, onZoom, minZoom, maxZoom }) {
  return (
    <div className="h-9 flex items-center gap-3 px-3 border-b border-border bg-[hsl(var(--surface-elevated))] flex-shrink-0">
      <span className="label-cap">Timeline</span>
      <span className="font-data text-[10px] text-muted-foreground">
        {formatTime(duration)}
      </span>
      <div className="flex-1" />
      <button
        onClick={() => onZoom(Math.max(minZoom, zoom - 20))}
        className="w-7 h-7 flex items-center justify-center text-muted-foreground hover:text-white hover:bg-white/5 rounded-sm"
        data-testid="btn-zoom-out"
      >
        <ZoomOut className="w-3.5 h-3.5" />
      </button>
      <span className="font-data text-[10px] text-muted-foreground w-16 text-center">
        {zoom} px/s
      </span>
      <button
        onClick={() => onZoom(Math.min(maxZoom, zoom + 20))}
        className="w-7 h-7 flex items-center justify-center text-muted-foreground hover:text-white hover:bg-white/5 rounded-sm"
        data-testid="btn-zoom-in"
      >
        <ZoomIn className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

function Ruler({ duration, zoom }) {
  // tick every second for zoom>=40, every 0.5s for higher, every 5s for low
  const step = zoom >= 120 ? 0.5 : zoom >= 40 ? 1 : 5;
  const ticks = [];
  for (let t = 0; t <= duration + step; t += step) {
    ticks.push(t);
  }
  return (
    <div className="h-7 bg-[hsl(var(--surface-elevated))] border-b border-border relative sticky top-0 z-10">
      {ticks.map((t) => (
        <div
          key={t}
          className="absolute top-0 h-full flex flex-col items-start pl-1"
          style={{ left: t * zoom }}
        >
          <div className="w-px h-2 bg-[hsl(var(--border))]" />
          <div className="font-data text-[9px] text-muted-foreground mt-0.5">
            {formatTime(t)}
          </div>
        </div>
      ))}
    </div>
  );
}

function TrackRow({ track, selected, onSelect, zoom, timeToPx }) {
  const canvasRef = useRef(null);
  const trimStart = track.trimStart || 0;
  const trimEnd = track.trimEnd ?? (track.buffer ? track.buffer.duration : 0);
  const rate = (track.effects.speed || 1) * Math.pow(2, (track.effects.pitchSemis || 0) / 12);
  const segDur = Math.max(0, trimEnd - trimStart);
  const effDur = segDur / rate;
  const width = Math.max(4, effDur * zoom);
  const left = timeToPx(track.startTime || 0);

  useEffect(() => {
    if (canvasRef.current && track.buffer) {
      drawWaveform(canvasRef.current, track.buffer, {
        color: track.color,
        trimStart,
        trimEnd,
      });
    }
  }, [track.buffer, trimStart, trimEnd, track.color, width]);

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      className={`relative h-24 stripe-bg ${
        selected ? "bg-white/[0.02]" : ""
      }`}
    >
      <div
        className={`absolute top-2 bottom-2 rounded-sm border cursor-pointer transition-all ${
          selected
            ? "border-[hsl(var(--primary))] shadow-[0_0_0_1px_hsl(var(--primary))]"
            : "border-border hover:border-white/30"
        }`}
        style={{
          left,
          width,
          background: `${track.color.replace(")", " / 0.08)").replace("hsl(", "hsl(")}`,
        }}
      >
        <div className="absolute top-1 left-2 font-data text-[10px] text-white/80 select-none">
          {track.name}
        </div>
        <canvas
          ref={canvasRef}
          className="w-full h-full"
          style={{ display: "block" }}
        />
      </div>
    </div>
  );
}

function Playhead({ currentTime, timeToPx }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) {
      ref.current.style.transform = `translateX(${timeToPx(currentTime)}px)`;
    }
  }, [currentTime, timeToPx]);

  return (
    <div
      ref={ref}
      className="absolute top-0 bottom-0 w-px bg-white pointer-events-none z-30"
      style={{ left: 0 }}
    >
      <div className="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[6px] border-t-white -ml-[5.5px]" />
    </div>
  );
}

function formatTime(s) {
  if (!isFinite(s)) return "0:00.00";
  const m = Math.floor(s / 60);
  const sec = s - m * 60;
  return `${m}:${sec.toFixed(2).padStart(5, "0")}`;
}
