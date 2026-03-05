import { useEffect, useRef } from 'react';
import { useAlarmStore } from '../stores/alarmStore';
import { useTimerStore } from '../stores/timerStore';
import { useSettingsStore } from '../stores/settingsStore';
import { audioManager } from '../services/audioManager';

export function useAlarms() {
  const alarms = useAlarmStore((s) => s.alarms);
  const activeAlarmId = useAlarmStore((s) => s.activeAlarmId);
  const triggerAlarm = useAlarmStore((s) => s.triggerAlarm);
  const dismissAlarm = useAlarmStore((s) => s.dismissAlarm);
  const timerState = useTimerStore((s) => s.state);
  const getElapsed = useTimerStore((s) => s.getElapsed);
  const alarmVolume = useSettingsStore((s) => s.alarmVolume);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (timerState !== 'running') {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    intervalRef.current = setInterval(() => {
      const elapsed = getElapsed();
      for (const alarm of alarms) {
        if (!alarm.enabled || alarm.triggered || alarm.type === 'under') continue;
        if (elapsed >= alarm.targetTime) {
          triggerAlarm(alarm.id);
          audioManager.play(alarm.soundFile, alarmVolume);
          break;
        }
      }
    }, 100);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [timerState, alarms, getElapsed, triggerAlarm, alarmVolume]);

  const activeAlarm = alarms.find((a) => a.id === activeAlarmId) || null;

  return {
    alarms,
    activeAlarm,
    dismissAlarm,
  };
}
