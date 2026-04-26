import { Download, Trash2, Loader2, AlertCircle, FileAudio, RotateCcw } from "lucide-react";
import AudioPlayer from "./AudioPlayer";
import type { AudioFile } from "@/hooks/useAudioProcessor";

interface ProcessedFileCardProps {
  file: AudioFile;
  onRemove: (id: string) => void;
  onRetry: (id: string) => void;
}

const ProcessedFileCard = ({ file, onRemove, onRetry }: ProcessedFileCardProps) => {
  const handleDownload = () => {
    if (!file.processedUrl || !file.processedBlob) return;
    const a = document.createElement("a");
    a.href = file.processedUrl;
    a.download = file.originalName;
    a.click();
  };

  return (
    <div className="glass-card p-4 animate-slide-up">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
          <FileAudio className="w-5 h-5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-foreground truncate">{file.originalName}</p>

          {file.status === "processing" && (
            <div className="flex items-center gap-2 mt-2 text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
              <span className="text-xs">Eliminando silencios...</span>
            </div>
          )}

          {file.status === "error" && (
            <div className="mt-2 space-y-2">
              <div className="flex items-center gap-2 text-destructive">
                <AlertCircle className="w-4 h-4" />
                <span className="text-xs">{file.error}</span>
              </div>
              <button
                onClick={() => onRetry(file.id)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reintentar
              </button>
            </div>
          )}

          {file.status === "done" && file.processedUrl && (
            <div className="mt-3">
              <AudioPlayer url={file.processedUrl} name={file.originalName} />
            </div>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {file.status === "done" && (
            <button
              onClick={handleDownload}
              className="p-2 rounded-lg hover:bg-secondary transition-colors text-muted-foreground hover:text-primary"
              title="Descargar"
            >
              <Download className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={() => onRemove(file.id)}
            className="p-2 rounded-lg hover:bg-destructive/10 transition-colors text-muted-foreground hover:text-destructive"
            title="Eliminar"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default ProcessedFileCard;
