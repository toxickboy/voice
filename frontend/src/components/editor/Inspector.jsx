import { Scissors, SplitSquareHorizontal, Crop, Sliders } from "lucide-react";

export default function Inspector({
  track,
  onUpdateEffect,
  onSplit,
  onCut,
  onTrim,
  hasSelection,
}) {
  if (!track) {
    return (
      <aside
        className="w-[320px] flex-shrink-0 bg-[hsl(var(--surface-elevated))] border border-border rounded-sm p-6 overflow-y-auto scrollbar-thin"
        data-testid="inspector-empty"
      >
        <div className="label-cap mb-4">Inspector</div>
        <div className="text-muted-foreground text-xs leading-relaxed">
          Select a track to view and edit its properties, apply effects, and
          process audio.
        </div>
      </aside>
    );
  }

  const fx = track.effects;
  const set = (k, v) => onUpdateEffect(track.id, k, v);

  return (
    <aside
      className="w-[320px] flex-shrink-0 bg-[hsl(var(--surface-elevated))] border border-border rounded-sm overflow-y-auto scrollbar-thin flex flex-col"
      data-testid="inspector"
    >
      <div className="p-5 border-b border-border">
        <div className="label-cap mb-2">Inspector</div>
        <div className="flex items-center gap-2">
          <div
            className="w-3 h-6 rounded-sm"
            style={{ background: track.color }}
          />
          <div className="font-bold text-sm truncate" data-testid="inspector-track-name">
            {track.name}
          </div>
        </div>
        <div className="label-cap text-[9px] mt-1 font-data">
          {track.buffer ? `${track.buffer.duration.toFixed(2)}s · ${track.buffer.sampleRate}Hz · ${track.buffer.numberOfChannels}ch` : ""}
        </div>
      </div>

      {/* Edit operations */}
      <Section title="Edit" icon={<Scissors className="w-3.5 h-3.5" />}>
        <div className="grid grid-cols-3 gap-2">
          <EditBtn
            label="Split"
            onClick={() => onSplit(track.id)}
            testId="btn-split"
            icon={<SplitSquareHorizontal className="w-3.5 h-3.5" />}
          />
          <EditBtn
            label="Cut"
            onClick={() => onCut(track.id)}
            disabled={!hasSelection}
            testId="btn-cut"
            icon={<Scissors className="w-3.5 h-3.5" />}
          />
          <EditBtn
            label="Trim"
            onClick={() => onTrim(track.id)}
            disabled={!hasSelection}
            testId="btn-trim"
            icon={<Crop className="w-3.5 h-3.5" />}
          />
        </div>
        {!hasSelection && (
          <div className="mt-2 text-[10px] text-muted-foreground/80 leading-snug">
            Hold Shift + drag on the timeline to create a selection. Split uses
            the playhead.
          </div>
        )}
      </Section>

      {/* Pan + Speed + Pitch */}
      <Section title="Shape" icon={<Sliders className="w-3.5 h-3.5" />}>
        <SliderRow
          label="Pan"
          value={fx.pan}
          min={-1}
          max={1}
          step={0.01}
          format={(v) => (v === 0 ? "C" : v < 0 ? `L${Math.abs(v * 100).toFixed(0)}` : `R${(v * 100).toFixed(0)}`)}
          onChange={(v) => set("pan", v)}
          testId="slider-pan"
        />
        <SliderRow
          label="Speed"
          value={fx.speed}
          min={0.5}
          max={2}
          step={0.01}
          format={(v) => `${v.toFixed(2)}×`}
          onChange={(v) => set("speed", v)}
          testId="slider-speed"
        />
        <SliderRow
          label="Pitch"
          value={fx.pitchSemis}
          min={-12}
          max={12}
          step={1}
          format={(v) => `${v > 0 ? "+" : ""}${v}st`}
          onChange={(v) => set("pitchSemis", v)}
          testId="slider-pitch"
        />
        <SliderRow
          label="Fade in"
          value={fx.fadeIn}
          min={0}
          max={5}
          step={0.1}
          format={(v) => `${v.toFixed(1)}s`}
          onChange={(v) => set("fadeIn", v)}
          testId="slider-fadein"
        />
        <SliderRow
          label="Fade out"
          value={fx.fadeOut}
          min={0}
          max={5}
          step={0.1}
          format={(v) => `${v.toFixed(1)}s`}
          onChange={(v) => set("fadeOut", v)}
          testId="slider-fadeout"
        />
      </Section>

      {/* EQ */}
      <Section title="Equalizer" icon={null}>
        <div className="flex items-end justify-between gap-1 h-36 px-1">
          <EqBand label="60" value={fx.eq.low} onChange={(v) => set("eq.low", v)} testId="eq-low" />
          <EqBand label="400" value={fx.eq.lowMid} onChange={(v) => set("eq.lowMid", v)} testId="eq-lowmid" />
          <EqBand label="1.2k" value={fx.eq.mid} onChange={(v) => set("eq.mid", v)} testId="eq-mid" />
          <EqBand label="3.5k" value={fx.eq.highMid} onChange={(v) => set("eq.highMid", v)} testId="eq-highmid" />
          <EqBand label="9k" value={fx.eq.high} onChange={(v) => set("eq.high", v)} testId="eq-high" />
        </div>
      </Section>

      {/* Effects */}
      <Section title="Effects" icon={null}>
        <SliderRow
          label="Reverb"
          value={fx.reverb}
          min={0}
          max={1}
          step={0.01}
          format={(v) => `${Math.round(v * 100)}%`}
          onChange={(v) => set("reverb", v)}
          testId="slider-reverb"
        />
        <SliderRow
          label="Delay"
          value={fx.delay.amount}
          min={0}
          max={1}
          step={0.01}
          format={(v) => `${Math.round(v * 100)}%`}
          onChange={(v) => set("delay.amount", v)}
          testId="slider-delay"
        />
        <SliderRow
          label="Delay time"
          value={fx.delay.time}
          min={0.05}
          max={1.5}
          step={0.01}
          format={(v) => `${(v * 1000).toFixed(0)}ms`}
          onChange={(v) => set("delay.time", v)}
          testId="slider-delay-time"
        />
        <SliderRow
          label="Feedback"
          value={fx.delay.feedback}
          min={0}
          max={0.9}
          step={0.01}
          format={(v) => `${Math.round(v * 100)}%`}
          onChange={(v) => set("delay.feedback", v)}
          testId="slider-delay-feedback"
        />
        <SliderRow
          label="Noise gate"
          value={fx.noiseGate}
          min={0}
          max={1}
          step={0.01}
          format={(v) => `${Math.round(v * 100)}%`}
          onChange={(v) => set("noiseGate", v)}
          testId="slider-noisegate"
        />
      </Section>
    </aside>
  );
}

function Section({ title, icon, children }) {
  return (
    <div className="p-5 border-b border-border">
      <div className="flex items-center gap-2 mb-3">
        <div className="label-cap">{title}</div>
        {icon && <div className="text-muted-foreground">{icon}</div>}
        <div className="flex-1 h-px bg-border" />
      </div>
      <div className="flex flex-col gap-2.5">{children}</div>
    </div>
  );
}

function SliderRow({ label, value, min, max, step, format, onChange, testId }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-[11px] text-muted-foreground">{label}</span>
        <span className="font-data text-[10px] text-white">{format(value)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="range-input range-accent w-full"
        data-testid={testId}
      />
    </div>
  );
}

function EqBand({ label, value, onChange, testId }) {
  return (
    <div className="flex flex-col items-center gap-1 flex-1">
      <span className="font-data text-[9px] text-white">
        {value > 0 ? "+" : ""}
        {value.toFixed(0)}
      </span>
      <input
        type="range"
        min={-12}
        max={12}
        step={1}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="range-input range-accent"
        style={{
          writingMode: "vertical-lr",
          WebkitAppearance: "slider-vertical",
          appearance: "slider-vertical",
          width: 4,
          height: 100,
          padding: 0,
        }}
        data-testid={testId}
      />
      <span className="label-cap text-[8px]">{label}</span>
    </div>
  );
}

function EditBtn({ label, onClick, disabled, testId, icon }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`flex flex-col items-center gap-1 p-2 border rounded-sm transition-colors ${
        disabled
          ? "border-border/50 text-muted-foreground/40 cursor-not-allowed"
          : "border-border text-white hover:border-[hsl(var(--primary))] hover:bg-[hsl(var(--primary)/0.05)]"
      }`}
      data-testid={testId}
    >
      {icon}
      <span className="text-[10px] font-bold tracking-wider uppercase">
        {label}
      </span>
    </button>
  );
}
