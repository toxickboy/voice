import { useState } from "react";
import { toast } from "sonner";
import { Download, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { encodeWav, encodeMp3, downloadBlob } from "@/audio/encoders";

export default function ExportDialog({
  open,
  onOpenChange,
  tracks,
  duration,
  masterVolume,
  engine,
}) {
  const [format, setFormat] = useState("mp3");
  const [bitrate, setBitrate] = useState(192);
  const [filename, setFilename] = useState("waveforge-export");
  const [busy, setBusy] = useState(false);

  const doExport = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const rendered = await engine.renderMix(tracks, duration, masterVolume);
      let blob, ext;
      if (format === "wav") {
        blob = encodeWav(rendered);
        ext = "wav";
      } else {
        blob = encodeMp3(rendered, bitrate);
        ext = "mp3";
      }
      const clean = (filename || "export").replace(/[^\w\-]/g, "_");
      downloadBlob(blob, `${clean}.${ext}`);
      toast.success(`Exported ${clean}.${ext}`);
      onOpenChange(false);
    } catch (e) {
      console.error(e);
      toast.error("Export failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="bg-[hsl(var(--surface-elevated))] border border-border text-white max-w-md rounded-sm"
        data-testid="export-dialog"
      >
        <DialogHeader>
          <DialogTitle className="font-black tracking-tight text-2xl">
            Export Master
          </DialogTitle>
          <DialogDescription className="text-muted-foreground text-xs">
            Render all tracks with effects and download instantly. All
            processing happens in your browser.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 pt-2">
          <div>
            <label className="label-cap block mb-2">Filename</label>
            <input
              type="text"
              value={filename}
              onChange={(e) => setFilename(e.target.value)}
              className="w-full bg-[hsl(var(--surface))] border border-border rounded-sm px-3 h-9 text-sm font-data outline-none focus:border-[hsl(var(--primary))]"
              data-testid="export-filename"
            />
          </div>

          <div>
            <label className="label-cap block mb-2">Format</label>
            <div className="grid grid-cols-2 gap-2">
              <FormatCard
                active={format === "mp3"}
                onClick={() => setFormat("mp3")}
                label="MP3"
                desc="Smaller · universal"
                testId="format-mp3"
              />
              <FormatCard
                active={format === "wav"}
                onClick={() => setFormat("wav")}
                label="WAV"
                desc="Lossless · 16-bit PCM"
                testId="format-wav"
              />
            </div>
          </div>

          {format === "mp3" && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="label-cap">Bitrate</label>
                <span className="font-data text-xs">{bitrate} kbps</span>
              </div>
              <div className="flex gap-2">
                {[128, 192, 256, 320].map((b) => (
                  <button
                    key={b}
                    onClick={() => setBitrate(b)}
                    className={`flex-1 py-1.5 text-xs font-bold rounded-sm border transition-colors ${
                      bitrate === b
                        ? "border-[hsl(var(--primary))] text-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.08)]"
                        : "border-border text-muted-foreground hover:text-white"
                    }`}
                    data-testid={`bitrate-${b}`}
                  >
                    {b}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="pt-2 flex gap-2">
            <button
              onClick={() => onOpenChange(false)}
              className="flex-1 h-10 border border-border text-white text-xs tracking-wider uppercase font-bold rounded-sm hover:border-white/40 transition-colors"
              data-testid="btn-export-cancel"
            >
              Cancel
            </button>
            <button
              onClick={doExport}
              disabled={busy}
              className="flex-[2] h-10 btn-primary text-xs tracking-wider uppercase inline-flex items-center justify-center gap-2 rounded-sm"
              data-testid="btn-export-confirm"
            >
              {busy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Rendering…
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  Render & Download
                </>
              )}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function FormatCard({ active, onClick, label, desc, testId }) {
  return (
    <button
      onClick={onClick}
      className={`p-3 border rounded-sm text-left transition-all ${
        active
          ? "border-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.06)]"
          : "border-border hover:border-white/30"
      }`}
      data-testid={testId}
    >
      <div className="font-black text-lg leading-none mb-1">{label}</div>
      <div className="text-[10px] text-muted-foreground">{desc}</div>
    </button>
  );
}
