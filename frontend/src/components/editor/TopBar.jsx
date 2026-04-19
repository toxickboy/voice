import { useRef } from "react";
import {
  FileAudio,
  Download,
  Undo2,
  Redo2,
  HelpCircle,
  Merge,
  Loader2,
} from "lucide-react";

export default function TopBar({
  onImport,
  onExport,
  onUndo,
  onRedo,
  onHelp,
  onMerge,
  tracksCount,
  isRendering,
}) {
  const fileRef = useRef(null);

  const handleImportClick = () => fileRef.current?.click();
  const handleFiles = (e) => {
    const files = e.target.files;
    onImport(files);
    e.target.value = "";
  };

  return (
    <header
      className="h-14 flex items-center justify-between px-5 border-b border-border bg-[hsl(var(--surface))] flex-shrink-0"
      data-testid="topbar"
    >
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-sm bg-[hsl(var(--primary))] flex items-center justify-center">
            <div className="w-3 h-3 bg-black" />
          </div>
          <div className="flex flex-col leading-none">
            <span className="font-black text-[15px] tracking-tight">WAVEFORGE</span>
            <span className="text-[9px] tracking-[0.25em] text-muted-foreground uppercase">
              browser studio
            </span>
          </div>
        </div>
        <div className="h-6 w-px bg-border mx-2" />
        <span className="label-cap" data-testid="topbar-track-count">
          {tracksCount} {tracksCount === 1 ? "track" : "tracks"}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <IconBtn onClick={onUndo} label="Undo" testId="btn-undo">
          <Undo2 className="w-4 h-4" />
        </IconBtn>
        <IconBtn onClick={onRedo} label="Redo" testId="btn-redo">
          <Redo2 className="w-4 h-4" />
        </IconBtn>
        <IconBtn onClick={onMerge} label="Merge all" testId="btn-merge">
          {isRendering ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Merge className="w-4 h-4" />
          )}
        </IconBtn>
        <IconBtn onClick={onHelp} label="Help (?)" testId="btn-help">
          <HelpCircle className="w-4 h-4" />
        </IconBtn>

        <div className="h-6 w-px bg-border mx-1" />

        <button
          onClick={handleImportClick}
          className="inline-flex items-center gap-2 px-3.5 h-9 border border-border hover:border-white/40 text-white text-xs tracking-wider uppercase font-bold rounded-sm transition-colors"
          data-testid="btn-import"
        >
          <FileAudio className="w-4 h-4" />
          Import
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="audio/*"
          multiple
          hidden
          onChange={handleFiles}
          data-testid="file-input"
        />
        <button
          onClick={onExport}
          className="btn-primary inline-flex items-center gap-2 px-3.5 h-9 text-xs tracking-wider uppercase rounded-sm transition-all"
          data-testid="btn-export"
        >
          <Download className="w-4 h-4" />
          Export
        </button>
      </div>
    </header>
  );
}

function IconBtn({ children, onClick, label, testId }) {
  return (
    <button
      onClick={onClick}
      title={label}
      className="w-9 h-9 inline-flex items-center justify-center rounded-sm text-muted-foreground hover:text-white hover:bg-white/5 transition-colors"
      data-testid={testId}
    >
      {children}
    </button>
  );
}
