import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

const SHORTCUTS = [
  { keys: ["Space"], action: "Play / Pause" },
  { keys: ["Del", "Backspace"], action: "Delete selected track" },
  { keys: ["M"], action: "Mute selected track" },
  { keys: ["S"], action: "Solo selected track" },
  { keys: ["⌘/Ctrl", "Z"], action: "Undo" },
  { keys: ["⌘/Ctrl", "Shift", "Z"], action: "Redo" },
  { keys: ["Shift", "Drag"], action: "Select range on timeline" },
  { keys: ["?"], action: "Show this help" },
];

export default function KeyboardHints({ open, onOpenChange }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="bg-[hsl(var(--surface-elevated))] border border-border text-white max-w-lg rounded-sm"
        data-testid="help-dialog"
      >
        <DialogHeader>
          <DialogTitle className="font-black tracking-tight text-2xl">
            Keyboard Shortcuts
          </DialogTitle>
          <DialogDescription className="text-muted-foreground text-xs">
            Work faster with these shortcuts.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2 pt-2">
          {SHORTCUTS.map((s, i) => (
            <div
              key={i}
              className="flex items-center justify-between py-2 border-b border-border last:border-b-0"
            >
              <span className="text-sm">{s.action}</span>
              <div className="flex items-center gap-1">
                {s.keys.map((k, j) => (
                  <kbd
                    key={j}
                    className="font-data text-[10px] px-2 py-1 bg-[hsl(var(--surface))] border border-border rounded-sm"
                  >
                    {k}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
