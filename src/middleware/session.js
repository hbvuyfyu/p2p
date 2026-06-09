const SESSION_STORE = new Map();

function getSession(userId) {
  if (!SESSION_STORE.has(userId)) {
    SESSION_STORE.set(userId, { state: null, data: {} });
  }
  return SESSION_STORE.get(userId);
}

function setSession(userId, state, data = {}) {
  SESSION_STORE.set(userId, { state, data });
}

function clearSession(userId) {
  SESSION_STORE.delete(userId);
}

function updateSessionData(userId, updates) {
  const session = getSession(userId);
  SESSION_STORE.set(userId, {
    ...session,
    data: { ...session.data, ...updates },
  });
}

module.exports = { getSession, setSession, clearSession, updateSessionData };
