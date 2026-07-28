/** Small, stateless helpers shared by more than one section module. */
(function () {
  "use strict";

  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function debounce(fn, wait) {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), wait);
    };
  }

  function formatDate(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    return `${d} ${MONTHS[m - 1]}`;
  }

  function parseTimeMinutes(t) {
    const [time, ampm] = t.split(" ");
    let [h, m] = time.split(":").map(Number);
    if (ampm === "PM" && h !== 12) h += 12;
    if (ampm === "AM" && h === 12) h = 0;
    return h * 60 + m;
  }

  function sortKey(n) {
    return `${n.date}T${String(parseTimeMinutes(n.time)).padStart(4, "0")}`;
  }

  function dayLabel(daysLeft) {
    if (daysLeft < 0) return `${Math.abs(daysLeft)} day${Math.abs(daysLeft) === 1 ? "" : "s"} ago`;
    if (daysLeft === 0) return "Today";
    if (daysLeft === 1) return "Tomorrow";
    return `In ${daysLeft} days`;
  }

  Object.assign(Utils, { debounce, formatDate, parseTimeMinutes, sortKey, dayLabel });
})();
