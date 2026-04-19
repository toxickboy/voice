import { Play, Pause, Square, Volume2 } from "lucide-react";

export default function Transport({
  isPlaying,
  onPlay,
  onPause,
  onStop,
  currentTime,
  duration,
  masterVolume,
  onMasterVolume,
}) {
  return (
    <div
      className="fixed bottom-5 left-1/2 -translate-x-1/2 h-[68px] px-6 rounded-full panel-glass shadow-[0_12px_48px_rgba(0,0,0,0.7)] flex items-center gap-5 z-40 fade-in"
      data-testid="transport"
    >
      <button
        onClick={onStop}
        className="w-10 h-10 flex items-center justify-center rounded-full text-muted-foreground hover:text-white hover:bg-white/5 transition-colors"
        data-testid="btn-stop"
        title="Stop"
      >
        <Square className="w-4 h-4" />
      </button>

      <button
        onClick={isPlaying ? onPause : onPlay}
        className={`w-12 h-12 flex items-center justify-center rounded-full transition-all ${
          isPlaying
            ? "bg-[hsl(var(--secondary))] text-black pulse-cyan"
            : "bg-[hsl(var(--primary))] text-black hover:brightness-110"
        }`}
        data-testid="btn-playpause"
        title={isPlaying ? "Pause (Space)" : "Play (Space)"}
      >
        {isPlaying ? (
          <Pause className="w-5 h-5" />
        ) : (
          <Play className="w-5 h-5 ml-0.5" />
        )}
      </button>

      <div className="h-8 w-px bg-border" />

      <div className="flex items-baseline gap-1">
        <span
          className="font-data text-2xl tracking-tighter text-white tabular-nums"
          data-testid="timecode-current"
        >
          {formatTime(currentTime)}
        </span>
        <span className="font-data text-xs text-muted-foreground">
          / {formatTime(duration)}
        </span>
      </div>

      <div className="h-8 w-px bg-border" />

      <div className="flex items-center gap-2 w-36">
        <Volume2 className="w-3.5 h-3.5 text-muted-foreground" />
        <input
          type="range"
          min={0}
          max={1.5}
          step={0.01}
          value={masterVolume}
          onChange={(e) => onMasterVolume(parseFloat(e.target.value))}
          className="range-input range-accent flex-1"
          data-testid="master-volume"
        />
        <span className="font-data text-[10px] text-white w-8 text-right">
          {Math.round(masterVolume * 100)}
        </span>
      </div>
    </div>
  );
}

function formatTime(s) {
  if (!isFinite(s)) return "0:00.00";
  const m = Math.floor(s / 60);
  const sec = s - m * 60;
  return `${m}:${sec.toFixed(2).padStart(5, "0")}`;
}
