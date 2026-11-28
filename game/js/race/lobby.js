// Waiting hall state: who is present (roster order), their name/avatar/ready, and who hosts.

export function lobbyInit(hostId) {
  return { present: [], info: {}, hostId: hostId ?? null };
}

export function lobbyReduce(state, ev) {
  switch (ev.type) {
    case 'roster': {
      const present = [...ev.playerIds];
      return { ...state, present, hostId: present[0] ?? state.hostId };
    }
    case 'left':
      return { ...state, present: state.present.filter(id => id !== ev.playerId) };
    case 'info': {
      const prev = state.info[ev.playerId] || {};
      const next = { name: ev.name ?? prev.name ?? null, avatar: ev.avatar ?? prev.avatar ?? null, ready: !!ev.ready };
      return { ...state, info: { ...state.info, [ev.playerId]: next } };
    }
    case 'resetReady': {
      const info = {};
      for (const [id, v] of Object.entries(state.info)) info[id] = { ...v, ready: false };
      return { ...state, info };
    }
    default:
      return state;
  }
}

export const readyPlayers = state => state.present.filter(id => state.info[id]?.ready);

export function canStart(state, myId) {
  return myId === state.hostId && state.present.length >= 2 && state.present.every(id => state.info[id]?.ready);
}
