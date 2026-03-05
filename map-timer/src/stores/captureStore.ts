import { create } from 'zustand';
import type { ROIRect } from '../types';

interface CaptureStore {
  isCapturing: boolean;
  isDetecting: boolean;
  roi: ROIRect | null;
  streamDimensions: { width: number; height: number } | null;
  lastDiff: number;
  isSelectingROI: boolean;
  ocrText: string;
  ocrLoading: boolean;
  ocrEnabled: boolean;

  setCapturing: (value: boolean) => void;
  setDetecting: (value: boolean) => void;
  setROI: (roi: ROIRect | null) => void;
  setStreamDimensions: (dims: { width: number; height: number } | null) => void;
  setLastDiff: (diff: number) => void;
  setSelectingROI: (value: boolean) => void;
  setOcrText: (text: string) => void;
  setOcrLoading: (value: boolean) => void;
  setOcrEnabled: (value: boolean) => void;
  clearCapture: () => void;
}

export const useCaptureStore = create<CaptureStore>((set) => ({
  isCapturing: false,
  isDetecting: false,
  roi: null,
  streamDimensions: null,
  lastDiff: 0,
  isSelectingROI: false,
  ocrText: '',
  ocrLoading: false,
  ocrEnabled: true,

  setCapturing: (value) => set({ isCapturing: value }),
  setDetecting: (value) => set({ isDetecting: value }),
  setROI: (roi) => set({ roi }),
  setStreamDimensions: (dims) => set({ streamDimensions: dims }),
  setLastDiff: (diff) => set({ lastDiff: diff }),
  setSelectingROI: (value) => set({ isSelectingROI: value }),
  setOcrText: (text) => set({ ocrText: text }),
  setOcrLoading: (value) => set({ ocrLoading: value }),
  setOcrEnabled: (value) => set({ ocrEnabled: value }),
  clearCapture: () =>
    set({
      isCapturing: false,
      isDetecting: false,
      streamDimensions: null,
      lastDiff: 0,
      ocrText: '',
    }),
}));
