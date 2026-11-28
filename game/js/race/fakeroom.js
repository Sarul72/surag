// localhost-only stand-in for a Usions room: an in-memory relay plus bot racers that run the
// real race session logic. Never loaded on real hosts.
import { createRaceSession } from './session.js';

const BOT_NAMES = ['Болд', 'Сарнай', 'Тэмүүлэн', 'Анар', 'Билгүүн', 'Номин', 'Ган'];
const later = fn => setTimeout(fn, 20 + Math.random() * 60);

function createHub() {
  const members = new Map();
  const roster = () => [...members.keys()];
  return {
    join(id) {
      const ls = { action: [], realtime: [], roster: [], left: [] };
      members.set(id, ls);
      return {
        myId: id,
        async action(type, data) {
          later(() => { for (const m of members.values()) m.action.forEach(cb => cb({ playerId: id, type, data })); });
          return { success: true };
        },
        realtime(type, data) {
          later(() => { for (const [mid, m] of members) if (mid !== id) m.realtime.forEach(cb => cb({ playerId: id, type, data })); });
        },
        reportResult(r) { console.info('reportResult', r); },
        on(ev, cb) { ls[ev].push(cb); },
        async invite() { console.info('invite (fake)'); return { success: true }; },
      };
    },
    announce() {
      const ids = roster();
      for (const m of members.values()) m.roster.forEach(cb => cb({ playerIds: ids }));
    },
    leave(id) {
      members.delete(id);
      const ids = roster();
      for (const m of members.values()) m.left.forEach(cb => cb({ playerId: id, playerIds: ids }));
    },
  };
}

export function createFakeRoom({ size = 3, raceMs }) {
  const hub = createHub();
  const net = hub.join('me');
  const bots = [];
  return {
    net,
    hub,
    begin() {
      for (let i = 1; i < Math.min(8, Math.max(2, size)); i++) {
        const id = 'bot' + i;
        let score = 0;
        let timer = null;
        let readyPending = false;
        const s = createRaceSession({
          net: hub.join(id),
          me: { name: BOT_NAMES[(i - 1) % BOT_NAMES.length] },
          raceMs,
          onChange: () => {
            const v = s.view();
            if (v.phase === 'lobby' && !v.lobby.info[id]?.ready && !readyPending) {
              readyPending = true;
              setTimeout(() => { readyPending = false; s.setReady(true); }, 300 + i * 200);
            }
            if (v.phase === 'racing' && !timer) {
              score = 0;
              timer = setInterval(() => { score += 1 + Math.floor(Math.random() * 25); s.progress(score, true); }, 400 + Math.random() * 500);
            }
            if (v.phase === 'results') {
              if (timer) { clearInterval(timer); timer = null; }
              if (!readyPending) { readyPending = true; setTimeout(() => { readyPending = false; s.rematch(); }, 1500); }
            }
          },
        });
        s.onTimeUp(() => { clearInterval(timer); timer = null; s.finish(score); });
        setInterval(() => s.tick(), 250);
        bots.push(s);
      }
      hub.announce();
    },
  };
}
