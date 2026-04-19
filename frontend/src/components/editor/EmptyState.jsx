import { useRef, useState } from "react";
import { UploadCloud } from "lucide-react";

export default function EmptyState({ onImport }) {
  const fileRef = useRef(null);
  const [hover, setHover] = useState(false);

  const onDrop = (e) => {
    e.preventDefault();
    setHover(false);
    onImport(e.dataTransfer.files);
  };

  return (
    <div
      className="flex-1 flex items-center justify-center p-8 relative overflow-hidden"
      onDragOver={(e) => {
        e.preventDefault();
        setHover(true);
      }}
      onDragLeave={() => setHover(false)}
      onDrop={onDrop}
      data-testid="empty-state"
    >
      <div
        className="absolute inset-0 opacity-[0.08] pointer-events-none"
        style={{
          backgroundImage: `url("https://static.prod-images.emergentagent.com/jobs/a9972be7-a4de-404f-bce6-618a67833aeb/images/c6f598b79374c3c6b959c2c5bb749e9396676e520ef237956d6a03bab6d8791d.png")`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      />
      <div className="relative z-10 max-w-xl w-full text-center fade-in">
        <div className="label-cap mb-6 text-[hsl(var(--primary))]">
          · welcome to the studio ·
        </div>
        <h1 className="text-5xl md:text-6xl font-black tracking-tight leading-[0.95] mb-5">
          Cut. Merge. Sculpt.
          <br />
          <span className="text-[hsl(var(--primary))]">Sound you own.</span>
        </h1>
        <p className="text-muted-foreground text-sm max-w-md mx-auto mb-10">
          A precision, browser-based audio workstation. Drop a file to begin —
          nothing leaves your machine. Max 5 minutes per clip.
        </p>

        <button
          onClick={() => fileRef.current?.click()}
          className={`group relative w-full max-w-md mx-auto h-40 border-2 border-dashed transition-all rounded-sm flex flex-col items-center justify-center gap-2 ${
            hover
              ? "border-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.06)]"
              : "border-border hover:border-white/50"
          }`}
          data-testid="empty-drop-zone"
        >
          <UploadCloud className="w-7 h-7 text-muted-foreground group-hover:text-white transition-colors" />
          <div className="text-sm tracking-wide">
            <span className="font-bold">Drop audio</span>{" "}
            <span className="text-muted-foreground">or click to import</span>
          </div>
          <div className="label-cap text-[9px]">MP3 · WAV · OGG · M4A · FLAC</div>
        </button>

        <input
          ref={fileRef}
          type="file"
          accept="audio/*"
          multiple
          hidden
          onChange={(e) => {
            onImport(e.target.files);
            e.target.value = "";
          }}
        />

        <div className="mt-10 flex items-center justify-center gap-8 label-cap">
          <span>· trim</span>
          <span>· split</span>
          <span>· merge</span>
          <span>· eq</span>
          <span>· reverb</span>
          <span>· export</span>
        </div>
      </div>
    </div>
  );
}
