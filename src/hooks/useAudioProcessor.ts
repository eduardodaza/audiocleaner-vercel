import { useState, useCallback } from "react";

export interface AudioFile {
  id: string;
  originalName: string;
  originalFile: File;
  processedBlob?: Blob;
  processedUrl?: string;
  status: "pending" | "processing" | "done" | "error";
  error?: string;
}

async function decodeAudio(file: File): Promise<AudioBuffer> {
  const arrayBuffer = await file.arrayBuffer();
  const audioCtx = new AudioContext();
  try {
    return await audioCtx.decodeAudioData(arrayBuffer);
  } finally {
    await audioCtx.close();
  }
}

function findSpeechRegions(
  buffer: AudioBuffer,
  silenceThreshold = 0.01,
  minSilenceDuration = 0.5
): { start: number; end: number }[] {
  const sampleRate = buffer.sampleRate;
  const numChannels = buffer.numberOfChannels;
  const length = buffer.length;

  const mono = new Float32Array(length);
  for (let ch = 0; ch < numChannels; ch++) {
    const channelData = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) mono[i] += Math.abs(channelData[i]);
  }
  for (let i = 0; i < length; i++) mono[i] /= numChannels;

  const windowSize = Math.floor(sampleRate * 0.02);
  const regions: { start: number; end: number }[] = [];
  let speechStart = -1;
  let silenceStart = -1;

  for (let i = 0; i < length; i += windowSize) {
    const end = Math.min(i + windowSize, length);
    let rms = 0;
    for (let j = i; j < end; j++) rms += mono[j] * mono[j];
    rms = Math.sqrt(rms / (end - i));
    const isSilent = rms < silenceThreshold;

    if (!isSilent) {
      if (speechStart === -1) speechStart = i;
      silenceStart = -1;
    } else {
      if (speechStart !== -1 && silenceStart === -1) silenceStart = i;
      if (
        speechStart !== -1 &&
        silenceStart !== -1 &&
        (i - silenceStart) / sampleRate >= minSilenceDuration
      ) {
        regions.push({ start: speechStart / sampleRate, end: silenceStart / sampleRate });
        speechStart = -1;
        silenceStart = -1;
      }
    }
  }

  if (speechStart !== -1) {
    const endSample = silenceStart !== -1 ? silenceStart : length;
    regions.push({ start: speechStart / sampleRate, end: endSample / sampleRate });
  }

  return regions;
}

function buildCleanAudio(
  buffer: AudioBuffer,
  regions: { start: number; end: number }[]
): AudioBuffer {
  const sampleRate = buffer.sampleRate;
  const numChannels = buffer.numberOfChannels;
  const fadeSamples = Math.floor(sampleRate * 0.005);

  let totalSamples = 0;
  for (const r of regions) totalSamples += Math.floor((r.end - r.start) * sampleRate);

  const outputBuffer = new OfflineAudioContext(numChannels, Math.max(totalSamples, 1), sampleRate)
    .createBuffer(numChannels, Math.max(totalSamples, 1), sampleRate);

  let writeOffset = 0;
  for (const region of regions) {
    const startSample = Math.floor(region.start * sampleRate);
    const endSample = Math.floor(region.end * sampleRate);
    const regionLength = endSample - startSample;

    for (let ch = 0; ch < numChannels; ch++) {
      const srcData = buffer.getChannelData(ch);
      const dstData = outputBuffer.getChannelData(ch);
      for (let i = 0; i < regionLength && writeOffset + i < totalSamples; i++) {
        let sample = srcData[startSample + i];
        if (i < fadeSamples) sample *= i / fadeSamples;
        if (i > regionLength - fadeSamples) sample *= (regionLength - i) / fadeSamples;
        dstData[writeOffset + i] = sample;
      }
    }
    writeOffset += regionLength;
  }

  return outputBuffer;
}

function encodeWav(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const bitsPerSample = 16;
  const bytesPerSample = bitsPerSample / 8;
  const blockAlign = numChannels * bytesPerSample;
  const dataLength = buffer.length * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(arrayBuffer);

  const ws = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  ws(0, "RIFF");
  view.setUint32(4, 36 + dataLength, true);
  ws(8, "WAVE");
  ws(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  ws(36, "data");
  view.setUint32(40, dataLength, true);

  let offset = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, buffer.getChannelData(ch)[i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: "audio/wav" });
}

export function useAudioProcessor() {
  const [files, setFiles] = useState<AudioFile[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);

  const addFiles = useCallback((newFiles: File[]) => {
    const audioFiles: AudioFile[] = newFiles.map((file) => ({
      id: crypto.randomUUID(),
      originalName: file.name,
      originalFile: file,
      status: "pending" as const,
    }));
    setFiles((prev) => [...prev, ...audioFiles]);
    return audioFiles;
  }, []);

  const processFile = useCallback(async (audioFile: AudioFile) => {
    setFiles((prev) =>
      prev.map((f) => (f.id === audioFile.id ? { ...f, status: "processing" as const, error: undefined } : f))
    );

    try {
      const buffer = await decodeAudio(audioFile.originalFile);
      const regions = findSpeechRegions(buffer);

      if (regions.length === 0) throw new Error("No se detectó habla en el audio");

      const cleanBuffer = buildCleanAudio(buffer, regions);
      const blob = encodeWav(cleanBuffer);
      const url = URL.createObjectURL(blob);
      const baseName = audioFile.originalName.replace(/\.[^.]+$/, "");
      const outputName = `${baseName}_clean.wav`;

      setFiles((prev) =>
        prev.map((f) =>
          f.id === audioFile.id
            ? { ...f, status: "done" as const, processedBlob: blob, processedUrl: url, originalName: outputName }
            : f
        )
      );
    } catch (err: any) {
      console.error("Processing error:", err);
      setFiles((prev) =>
        prev.map((f) =>
          f.id === audioFile.id
            ? { ...f, status: "error" as const, error: err.message || "Error al procesar el audio" }
            : f
        )
      );
    }
  }, []);

  const processAll = useCallback(
    async (audioFiles: AudioFile[]) => {
      setIsProcessing(true);
      for (const file of audioFiles) await processFile(file);
      setIsProcessing(false);
    },
    [processFile]
  );

  const addAndProcess = useCallback(
    async (newFiles: File[]) => {
      const added = addFiles(newFiles);
      await processAll(added);
    },
    [addFiles, processAll]
  );

  const retryFile = useCallback(
    async (id: string) => {
      const file = files.find((f) => f.id === id);
      if (!file) return;
      const originalFile = file.originalFile;
      setFiles((prev) =>
        prev.map((f) => (f.id === id ? { ...f, originalName: originalFile.name, status: "pending" as const } : f))
      );
      await processFile({ ...file, originalName: originalFile.name, status: "pending" });
    },
    [files, processFile]
  );

  const removeFile = useCallback((id: string) => {
    setFiles((prev) => {
      const file = prev.find((f) => f.id === id);
      if (file?.processedUrl) URL.revokeObjectURL(file.processedUrl);
      return prev.filter((f) => f.id !== id);
    });
  }, []);

  const clearAll = useCallback(() => {
    setFiles((prev) => {
      prev.forEach((f) => { if (f.processedUrl) URL.revokeObjectURL(f.processedUrl); });
      return [];
    });
  }, []);

  return { files, isProcessing, addAndProcess, retryFile, removeFile, clearAll };
}
