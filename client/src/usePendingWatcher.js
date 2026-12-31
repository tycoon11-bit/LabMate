// FR-04, BR-08 (A-22): QL tự nhận yêu cầu mới mỗi 5 giây, thông báo góc phải trên + âm báo
import { useEffect, useRef, useState } from 'react';
import { App as AntApp } from 'antd';
import { api } from './api.js';
import { ROLE, fmtDate } from './format.js';

const POLL_MS = 5000;

// Âm báo ngắn 2 nốt bằng Web Audio (không cần file âm thanh)
let audioCtx = null;
function playChime() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    [880, 1320].forEach((freq, i) => {
      const t = audioCtx.currentTime + i * 0.14;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  } catch {
    /* trình duyệt chặn âm thanh: bỏ qua, vẫn có thông báo */
  }
}

export function usePendingWatcher(enabled) {
  const { notification } = AntApp.useApp();
  const [pendingKey, setPendingKey] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const seen = useRef(null);

  useEffect(() => {
    if (!enabled) return undefined;
    let stopped = false;
    const tick = async () => {
      try {
        const { bookings } = await api('/bookings/pending', { background: true });
        if (stopped) return;
        const ids = new Set(bookings.map((b) => b.id));
        if (seen.current) {
          const fresh = bookings.filter((b) => !seen.current.has(b.id));
          if (fresh.length) {
            playChime();
            fresh.slice(0, 3).forEach((b) =>
              notification.info({
                key: `booking-${b.id}`,
                placement: 'topRight',
                duration: 8,
                title: 'Yêu cầu đặt phòng mới',
                description: `${b.user.fullName} (${ROLE[b.user.role]}) · ${b.room.code} ${b.start}-${b.end} ngày ${fmtDate(b.date)} · ${b.attendees} người`,
              }),
            );
          }
          const removed = [...seen.current].some((id) => !ids.has(id));
          if (fresh.length || removed) setPendingKey((k) => k + 1);
        }
        seen.current = ids;
        setPendingCount(bookings.length);
      } catch {
        /* lỗi mạng tạm thời: thử lại ở lần sau */
      }
    };
    tick();
    const timer = setInterval(tick, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
      seen.current = null;
    };
  }, [enabled, notification]);

  return { pendingKey, pendingCount };
}
