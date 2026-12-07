'use client';
import { useEffect, useRef } from 'react';
import { api } from './api';

const INTERVAL_MS = 60_000;
const IDLE_AFTER_MS = 2 * 60_000;

/**
 * Reports active learning time: only while the tab is visible and the learner has interacted
 * within the last two minutes. The server caps credit by wall-clock time between beats.
 */
export function useActivityHeartbeat(enabled: boolean) {
  const lastInteraction = useRef(Date.now());
  const lastBeat = useRef(Date.now());

  useEffect(() => {
    if (!enabled) return;
    const mark = () => (lastInteraction.current = Date.now());
    const events = ['pointerdown', 'keydown', 'scroll', 'pointermove'] as const;
    events.forEach((e) => window.addEventListener(e, mark, { passive: true }));
    const timer = window.setInterval(() => {
      const now = Date.now();
      const active = document.visibilityState === 'visible' && now - lastInteraction.current < IDLE_AFTER_MS;
      const seconds = Math.min(120, Math.round((now - lastBeat.current) / 1000));
      lastBeat.current = now;
      if (active && seconds > 0) {
        api('/me/activity/heartbeat', { method: 'POST', json: { activeSeconds: seconds } }).catch(() => {});
      }
    }, INTERVAL_MS);
    return () => {
      window.clearInterval(timer);
      events.forEach((e) => window.removeEventListener(e, mark));
    };
  }, [enabled]);
}
