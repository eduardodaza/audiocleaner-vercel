import { useState, useRef, useCallback } from "react";
import { Upload, Music } from "lucide-react";

interface UploadZoneProps {
  onFilesSelected: (files: File[]) => void;
  isProcessing: boolean;
}

const UploadZone = ({ onFilesSelected, isProcessing }: UploadZoneProps) => {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      if (isProcessing) return;
      const files = Array.from(e.dataTransfer.files).filter((f) =>
        f.type.startsWith("audio/")
      );
      if (files.length) onFilesSelected(files);
    },
    [isProcessing, onFilesSelected]
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files || []);
      if (files.length) onFilesSelected(files);
      e.target.value = "";
    },
    [onFilesSelected]
  );

  return (
    <div
      className={`upload-zone p-10 md:p-14 flex flex-col items-center justify-center gap-4 cursor-pointer transition-all duration-300 ${
        dragging ? "dragging border-primary/60 bg-primary/5" : "hover:bg-card/40"
      } ${isProcessing ? "opacity-50 pointer-events-none" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      onClick={() => inputRef.current?.click()}
    >
      <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-2">
        {dragging ? (
          <Music className="w-8 h-8 text-primary animate-pulse-glow" />
        ) : (
          <Upload className="w-8 h-8 text-primary" />
        )}
      </div>
      <p className="text-lg font-semibold text-foreground">
        {isProcessing ? "Procesando..." : "Arrastra tus audios aquí"}
      </p>
      <p className="text-sm text-muted-foreground">
        o haz clic para seleccionar archivos • cualquier formato de audio
      </p>
      <input
        ref={inputRef}
        type="file"
        accept="audio/*"
        multiple
        className="hidden"
        onChange={handleChange}
      />
    </div>
  );
};

export default UploadZone;
