/**
 * @file client/src/hooks/useRedAlertMonitor.js
 * @description Custom React hook monitoring unacknowledged active RED-level
 * incidents for coordinators. Plays an audible emergency tone on first arrival
 * and re-alerts periodically until acknowledged.
 */

import { useEffect, useMemo, useRef } from 'react';
import { playRedAlertSound } from '../utils/soundAlert';

/**
 * Monitor active unacknowledged RED incidents and trigger periodic sound alerts.
 *
 * @param {Array<object>} incidents - Current incidents visible on the board.
 * @param {object} options - Hook configuration.
 * @param {boolean} options.enabled - Only true for coordinator views.
 * @param {boolean} options.soundMuted - User mute preference.
 * @param {number} [options.realertSeconds=45] - Interval before re-alerting unacked RED incidents.
 * @returns {{ unacknowledgedRedIncidents: Array<object>, triggerTestSound: Function }}
 */
export function useRedAlertMonitor(
  incidents,
  { enabled, soundMuted, realertSeconds = 45 }
) {
  const lastAlertMapRef = useRef(new Map());

  const unacknowledgedRedIncidents = useMemo(
    () =>
      (incidents || []).filter(
        (inc) =>
          inc.status !== 'Resolved' &&
          inc.triageLevel === 'red' &&
          !inc.redAlertAcknowledged
      ),
    [incidents]
  );

  useEffect(() => {
    if (!enabled || soundMuted || unacknowledgedRedIncidents.length === 0) {
      return;
    }

    const checkAndPlay = () => {
      const now = Date.now();
      let shouldBeep = false;

      for (const inc of unacknowledgedRedIncidents) {
        const lastPlayed = lastAlertMapRef.current.get(inc._id) || 0;
        if (now - lastPlayed >= realertSeconds * 1000) {
          shouldBeep = true;
          lastAlertMapRef.current.set(inc._id, now);
        }
      }

      if (shouldBeep) {
        playRedAlertSound();
      }
    };

    // Play immediately when a new unacknowledged RED incident appears.
    checkAndPlay();
    const timer = setInterval(checkAndPlay, 5000);
    return () => clearInterval(timer);
  }, [enabled, soundMuted, unacknowledgedRedIncidents, realertSeconds]);

  return {
    unacknowledgedRedIncidents,
    triggerTestSound: playRedAlertSound,
  };
}
