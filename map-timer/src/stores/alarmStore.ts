import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Alarm } from '../types';

interface AlarmStore {
  alarms: Alarm[];
  activeAlarmId: string | null;

  addAlarm: (alarm: Omit<Alarm, 'id' | 'triggered'>) => void;
  removeAlarm: (id: string) => void;
  updateAlarm: (id: string, updates: Partial<Alarm>) => void;
  triggerAlarm: (id: string) => void;
  dismissAlarm: () => void;
  resetAllTriggers: () => void;
  /** Check 'under' alarms against a lap's split time. Returns the triggered alarm or null. */
  checkSplitAlarms: (splitTimeMs: number) => Alarm | null;
}

export const useAlarmStore = create<AlarmStore>()(
  persist(
    (set, get) => ({
      alarms: [],
      activeAlarmId: null,

      addAlarm: (alarm) =>
        set((s) => ({
          alarms: [
            ...s.alarms,
            { ...alarm, id: crypto.randomUUID(), triggered: false },
          ],
        })),

      removeAlarm: (id) =>
        set((s) => ({ alarms: s.alarms.filter((a) => a.id !== id) })),

      updateAlarm: (id, updates) =>
        set((s) => ({
          alarms: s.alarms.map((a) => (a.id === id ? { ...a, ...updates } : a)),
        })),

      triggerAlarm: (id) =>
        set((s) => ({
          activeAlarmId: id,
          alarms: s.alarms.map((a) =>
            a.id === id ? { ...a, triggered: true } : a
          ),
        })),

      dismissAlarm: () => set({ activeAlarmId: null }),

      resetAllTriggers: () =>
        set((s) => ({
          alarms: s.alarms.map((a) => ({ ...a, triggered: false })),
          activeAlarmId: null,
        })),

      checkSplitAlarms: (splitTimeMs) => {
        const { alarms } = get();
        for (const alarm of alarms) {
          if (!alarm.enabled || alarm.type !== 'under') continue;
          if (splitTimeMs < alarm.targetTime) {
            // Trigger the under alarm - set as active but don't mark triggered
            // so it can fire again on the next map change
            set({ activeAlarmId: alarm.id });
            return alarm;
          }
        }
        return null;
      },
    }),
    { name: 'map-timer-alarms' }
  )
);
