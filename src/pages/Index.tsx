import { Download, Trash2, RefreshCw } from "lucide-react";
import JSZip from "jszip";
import UploadZone from "@/components/UploadZone";
import ProcessedFileCard from "@/components/ProcessedFileCard";
import { useAudioProcessor } from "@/hooks/useAudioProcessor";

const Index = () => {
  const { files, isProcessing, addAndProcess, retryFile, removeFile, clearAll } = useAudioProcessor();

  const doneFiles = files.filter((f) => f.status === "done" && f.processedBlob);

  const downloadAll = async () => {
    if (doneFiles.length === 0) return;
    if (doneFiles.length === 1) {
      const f = doneFiles[0];
      const a = document.createElement("a");
      a.href = f.processedUrl!;
      a.download = f.originalName;
      a.click();
      return;
    }
    const zip = new JSZip();
    for (const f of doneFiles) zip.file(f.originalName, f.processedBlob!);
    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "audiocleaner.zip";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/50 backdrop-blur-md bg-background/80 sticky top-0 z-10">
        <div className="container max-w-3xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary/15 flex items-center justify-center">
              <span className="text-lg">🎧</span>
            </div>
            <h1 className="text-xl font-bold gradient-text">AudioCleaner</h1>
          </div>
          {files.length > 0 && (
            <button
              onClick={clearAll}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-secondary text-secondary-foreground hover:bg-secondary/80 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Nuevo trabajo
            </button>
          )}
        </div>
      </header>

      <main className="container max-w-3xl mx-auto px-4 py-8 space-y-6">
        <UploadZone onFilesSelected={addAndProcess} isProcessing={isProcessing} />

        {files.length > 0 && (
          <div className="flex items-center justify-between animate-fade-in">
            <p className="text-sm text-muted-foreground">
              {doneFiles.length} de {files.length} procesado{files.length !== 1 ? "s" : ""}
            </p>
            <div className="flex items-center gap-2">
              {doneFiles.length > 0 && (
                <button
                  onClick={downloadAll}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-opacity"
                >
                  <Download className="w-3.5 h-3.5" />
                  Descargar todo
                </button>
              )}
              <button
                onClick={clearAll}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-destructive/10 text-destructive hover:bg-destructive/20 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Eliminar todo
              </button>
            </div>
          </div>
        )}

        <div className="space-y-3">
          {files.map((file) => (
            <ProcessedFileCard
              key={file.id}
              file={file}
              onRemove={removeFile}
              onRetry={retryFile}
            />
          ))}
        </div>

        {files.length === 0 && (
          <div className="text-center py-12 animate-fade-in">
            <p className="text-muted-foreground text-sm">
              Sube tus audios y eliminaremos los silencios prolongados automáticamente
            </p>
          </div>
        )}
      </main>
    </div>
  );
};

export default Index;
