import { useState } from "react";
import { Volume2, VolumeX, Radio, Copy, Trash2, Pencil } from "lucide-react";

export default function TrackList({
  tracks,
  selectedTrackId,
  onSelect,
  onUpdateEffect,
  onRemove,
  onDuplicate,
  onRename,
}) {
  return (
    <aside
      className="w-[260px] flex-shrink-0 flex flex-col gap-2 bg-[hsl(var(--surface))] border border-border rounded-sm p-3 overflow-y-auto scrollbar-thin"
      data-testid="track-list"
    >
      <div className="label-cap mb-1 pl-1">Tracks</div>
      {tracks.map((t, idx) => (
        <TrackRow
          key={t.id}
          track={t}
          index={idx}
          selected={t.id === selectedTrackId}
          onSelect={() => onSelect(t.id)}
          onUpdateEffect={onUpdateEffect}
          onRemove={onRemove}
          onDuplicate={onDuplicate}
          onRename={onRename}
        />
      ))}
    </aside>
  );
}

function TrackRow({
  track,
  index,
  selected,
  onSelect,
  onUpdateEffect,
  onRemove,
  onDuplicate,
  onRename,
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(track.name);

  const commitRename = () => {
    setEditing(false);
    if (name.trim()) onRename(track.id, name.trim());
    else setName(track.name);
  };

  return (
    <div
      onClick={onSelect}
      className={`relative border rounded-sm p-3 cursor-pointer transition-all ${
        selected
          ? "border-[hsl(var(--primary))] bg-white/[0.04]"
          : "border-border hover:border-white/20"
      }`}
      data-testid={`track-row-${track.id}`}
    >
      <div className="flex items-center gap-2 mb-2">
        <div
          className="w-2 h-6 rounded-sm flex-shrink-0"
          style={{ background: track.color }}
        />
        <div className="flex-1 min-w-0">
          {editing ? (
            <input
              className="w-full bg-transparent border-b border-[hsl(var(--primary))] text-sm font-bold outline-none"
              value={name}
              autoFocus
              onChange={(e) => setName(e.target.value)}
              onBlur={commitRename}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitRename();
                if (e.key === "Escape") {
                  setName(track.name);
                  setEditing(false);
                }
              }}
              onClick={(e) => e.stopPropagation()}
              data-testid={`track-rename-input-${track.id}`}
            />
          ) : (
            <div
              className="text-sm font-bold truncate"
              onDoubleClick={(e) => {
                e.stopPropagation();
                setEditing(true);
              }}
              title="Double-click to rename"
            >
              {track.name}
            </div>
          )}
          <div className="label-cap text-[9px] mt-0.5">
            {String(index + 1).padStart(2, "0")} ·{" "}
            {track.buffer
              ? `${track.buffer.duration.toFixed(1)}s`
              : "—"}
          </div>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            setEditing(true);
          }}
          className="w-6 h-6 flex items-center justify-center rounded-sm text-muted-foreground hover:text-white hover:bg-white/10 transition-colors"
          data-testid={`btn-track-rename-${track.id}`}
          title="Rename"
        >
          <Pencil className="w-3 h-3" />
        </button>
      </div>

      <div className="flex items-center gap-1.5 mb-2">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onUpdateEffect(track.id, "muted", !track.effects.muted);
          }}
          className={`px-2 py-1 text-[10px] font-bold tracking-wider uppercase rounded-sm border transition-colors ${
            track.effects.muted
              ? "bg-[hsl(var(--destructive))] text-white border-transparent"
              : "border-border text-muted-foreground hover:text-white hover:border-white/40"
          }`}
          data-testid={`btn-mute-${track.id}`}
        >
          {track.effects.muted ? <VolumeX className="w-3 h-3" /> : "M"}
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onUpdateEffect(track.id, "solo", !track.effects.solo);
          }}
          className={`px-2 py-1 text-[10px] font-bold tracking-wider uppercase rounded-sm border transition-colors ${
            track.effects.solo
              ? "bg-[hsl(var(--secondary))] text-black border-transparent"
              : "border-border text-muted-foreground hover:text-white hover:border-white/40"
          }`}
          data-testid={`btn-solo-${track.id}`}
        >
          S
        </button>
        <div className="flex-1" />
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDuplicate(track.id);
          }}
          className="w-6 h-6 flex items-center justify-center rounded-sm text-muted-foreground hover:text-white hover:bg-white/10 transition-colors"
          title="Duplicate"
          data-testid={`btn-dup-${track.id}`}
        >
          <Copy className="w-3 h-3" />
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onRemove(track.id);
          }}
          className="w-6 h-6 flex items-center justify-center rounded-sm text-muted-foreground hover:text-[hsl(var(--destructive))] hover:bg-white/5 transition-colors"
          title="Delete"
          data-testid={`btn-delete-${track.id}`}
        >
          <Trash2 className="w-3 h-3" />
        </button>
      </div>

      <div className="flex items-center gap-2">
        <Volume2 className="w-3 h-3 text-muted-foreground" />
        <input
          type="range"
          min={0}
          max={1.5}
          step={0.01}
          value={track.effects.volume}
          onChange={(e) =>
            onUpdateEffect(track.id, "volume", parseFloat(e.target.value))
          }
          onClick={(e) => e.stopPropagation()}
          className="range-input range-accent flex-1"
          data-testid={`volume-${track.id}`}
        />
        <span className="font-data text-[10px] w-8 text-right text-muted-foreground">
          {Math.round(track.effects.volume * 100)}
        </span>
      </div>

      {track.effects.solo && (
        <div className="absolute top-0 right-0 w-0 h-0 border-t-[12px] border-l-[12px] border-t-[hsl(var(--secondary))] border-l-transparent" />
      )}
    </div>
  );
}
