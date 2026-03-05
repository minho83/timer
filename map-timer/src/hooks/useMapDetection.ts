import { useEffect, useRef, useCallback } from 'react';
import { ImageComparisonService } from '../services/imageComparison';
import { screenCaptureService } from '../services/screenCapture';
import { ocrService } from '../services/ocrService';
import { useCaptureStore } from '../stores/captureStore';
import { useTimerStore } from '../stores/timerStore';
import { useAlarmStore } from '../stores/alarmStore';
import { useSettingsStore } from '../stores/settingsStore';
import { audioManager } from '../services/audioManager';
import { sensitivityToThreshold } from '../utils/constants';

export function useMapDetection() {
  const captureStore = useCaptureStore();
  const timerState = useTimerStore((s) => s.state);
  const addLap = useTimerStore((s) => s.addLap);
  const getLaps = useTimerStore((s) => s.laps);
  const getElapsed = useTimerStore((s) => s.getElapsed);
  const { sensitivity, detectionInterval, debounceDelay, autoDetect, alarmVolume } = useSettingsStore();
  const checkSplitAlarms = useAlarmStore((s) => s.checkSplitAlarms);

  const comparisonRef = useRef<ImageComparisonService | null>(null);
  const prevFrameRef = useRef<Uint8ClampedArray | null>(null);
  const lastChangeTimeRef = useRef<number>(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const ocrBusyRef = useRef(false);
  const ocrCounterRef = useRef(0);

  const runOCR = useCallback(async (imageData: ImageData) => {
    if (ocrBusyRef.current || !captureStore.ocrEnabled) return;
    ocrBusyRef.current = true;
    captureStore.setOcrLoading(true);

    try {
      const text = await ocrService.recognize(imageData);
      if (text) {
        captureStore.setOcrText(text);
      }
    } finally {
      ocrBusyRef.current = false;
      captureStore.setOcrLoading(false);
    }
  }, [captureStore]);

  const startDetection = useCallback(() => {
    if (!captureStore.roi || !captureStore.isCapturing) return;
    if (comparisonRef.current) return;

    comparisonRef.current = new ImageComparisonService();
    prevFrameRef.current = null;
    ocrCounterRef.current = 0;
    captureStore.setDetecting(true);

    // Pre-init OCR worker so it's ready when needed
    if (captureStore.ocrEnabled) {
      ocrService.init();
    }

    const threshold = sensitivityToThreshold(sensitivity);
    const roi = captureStore.roi;

    intervalRef.current = setInterval(async () => {
      if (!screenCaptureService.isCapturing || !comparisonRef.current) return;

      try {
        const imageData = screenCaptureService.captureROI({
          x: roi.x,
          y: roi.y,
          width: roi.width,
          height: roi.height,
        });

        const currData = imageData.data;

        if (!prevFrameRef.current) {
          prevFrameRef.current = new Uint8ClampedArray(currData);
          // Run initial OCR
          if (captureStore.ocrEnabled) {
            runOCR(imageData);
          }
          return;
        }

        const result = await comparisonRef.current.compare(
          prevFrameRef.current,
          currData,
          threshold
        );

        captureStore.setLastDiff(result.avgDiff);

        // Run OCR periodically (every 4th frame) or on change detection
        ocrCounterRef.current++;
        const shouldRunOCR = captureStore.ocrEnabled && (
          result.changeDetected || ocrCounterRef.current % 4 === 0
        );

        if (result.changeDetected) {
          const now = performance.now();
          if (now - lastChangeTimeRef.current > debounceDelay) {
            lastChangeTimeRef.current = now;

            // Run OCR to get the new map name
            if (captureStore.ocrEnabled) {
              runOCR(imageData);
            }

            if (timerState === 'running') {
              // Calculate split time before adding the new lap
              const elapsed = getElapsed();
              const laps = getLaps;
              const lastLapTime = laps.length > 0 ? laps[laps.length - 1].timestamp : 0;
              const splitTime = elapsed - lastLapTime;

              addLap('auto', captureStore.ocrText || undefined, result.avgDiff);

              // Check 'under' alarms: trigger if section time < target
              const triggered = checkSplitAlarms(splitTime);
              if (triggered) {
                audioManager.play(triggered.soundFile, alarmVolume);
              }
            }
          }
        } else if (shouldRunOCR) {
          runOCR(imageData);
        }

        prevFrameRef.current = new Uint8ClampedArray(currData);
      } catch {
        // frame capture can fail if stream ended
      }
    }, detectionInterval);
  }, [captureStore, sensitivity, detectionInterval, debounceDelay, timerState, addLap, getLaps, getElapsed, checkSplitAlarms, alarmVolume, runOCR]);

  const stopDetection = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    comparisonRef.current?.terminate();
    comparisonRef.current = null;
    prevFrameRef.current = null;
    captureStore.setDetecting(false);
    captureStore.setLastDiff(0);
  }, [captureStore]);

  // Auto-start detection when timer starts
  useEffect(() => {
    if (autoDetect && timerState === 'running' && captureStore.isCapturing && captureStore.roi && !captureStore.isDetecting) {
      startDetection();
    }
  }, [autoDetect, timerState, captureStore.isCapturing, captureStore.roi, captureStore.isDetecting, startDetection]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
      comparisonRef.current?.terminate();
      ocrService.terminate();
    };
  }, []);

  return {
    isDetecting: captureStore.isDetecting,
    lastDiff: captureStore.lastDiff,
    ocrText: captureStore.ocrText,
    ocrLoading: captureStore.ocrLoading,
    ocrEnabled: captureStore.ocrEnabled,
    setOcrEnabled: captureStore.setOcrEnabled,
    startDetection,
    stopDetection,
  };
}
