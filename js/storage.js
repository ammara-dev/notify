/**
 * localStorage read/write helpers. Nothing here ever leaves the browser.
 */
const Storage = (() => {
  const KEYS = {
    setup: "truecost_setup_v1",
    subscriptions: "truecost_subscriptions_v1",
  };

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

  return { saveSetup, loadSetup, clearSetup, saveSubscriptions, loadSubscriptions };
})();
