/**
 * localStorage read/write helpers. Nothing here ever leaves the browser.
 */
const Storage = (() => {
  const KEYS = {
    setup: "truecost_setup_v1",
    subscriptions: "truecost_subscriptions_v1",
    tasks: "truecost_tasks_v1",
  };

  function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function saveSetup(setup) {
    try {
      localStorage.setItem(KEYS.setup, JSON.stringify(setup));
    } catch (e) {
      /* localStorage unavailable (e.g. private mode) — fail silently */
    }
  }

  function loadSetup() {
    try {
      const raw = localStorage.getItem(KEYS.setup);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function clearSetup() {
    try {
      localStorage.removeItem(KEYS.setup);
    } catch (e) {}
  }

  function saveSubscriptions(list) {
    try {
      localStorage.setItem(KEYS.subscriptions, JSON.stringify(list));
    } catch (e) {}
  }

  function loadSubscriptions() {
    try {
      const raw = localStorage.getItem(KEYS.subscriptions);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  // Tasks are scoped to "today" — a stale date means a fresh day, so callers
  // get a clean slate rather than yesterday's frog carrying over forever.
  function saveTasks(tasks, frogId) {
    try {
      localStorage.setItem(KEYS.tasks, JSON.stringify({ date: todayKey(), tasks, frogId }));
    } catch (e) {}
  }

  function loadTasks() {
    try {
      const raw = localStorage.getItem(KEYS.tasks);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed.date !== todayKey()) return null;
      return parsed;
    } catch (e) {
      return null;
    }
  }

  return {
    saveSetup,
    loadSetup,
    clearSetup,
    saveSubscriptions,
    loadSubscriptions,
    saveTasks,
    loadTasks,
  };
})();
