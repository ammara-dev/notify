/**
 * All user-facing behavioral copy lives here, separate from calculation logic.
 * Rule: always describe, never instruct. No "you shouldn't buy this" —
 * only "here's what this costs you."
 */
const Copy = (() => {
  const RESULT_LINES = {
    trivial: [
      "Barely a blip — gone before you notice.",
      "Less time than it took to read this sentence.",
      "A rounding error in your day.",
    ],
    light: [
      "A small trade — barely a dent in your day.",
      "Less than an episode of your favourite show.",
      "Quick to earn back, quick to forget.",
      "A short stretch of your morning, and nothing more.",
    ],
    moderate: [
      "That's half a workday — gone before lunch.",
      "A meaningful chunk of a working day, spent before it's spent.",
      "Enough time to finish something you've been putting off.",
      "That's most of an afternoon, traded for this.",
    ],
    heavy: [
      "Worth sleeping on before deciding.",
      "That's real days of your life, traded for this.",
      "A week's mornings, folded into one purchase.",
      "Enough time to notice it's gone.",
    ],
  };

  const RECURRING_LINES = [
    "This alone costs you {X} a year — without you noticing.",
    "Spread quietly across 12 months, it adds up to {X}.",
    "Small and repeating — {X} a year, on autopilot.",
    "Easy to miss monthly. Add it up: {X} a year.",
  ];

  const FACTS = [
    "Prices that stay as abstract numbers tend to get spent more freely than costs that feel real and tangible.",
    "The same amount of money can feel completely different depending on how it's framed — as cash, as a subscription, or as hours of your time.",
    "Seeing a price as hours of work tends to make people pause a little longer before spending — without anyone telling them to.",
    "Small recurring costs are consistently underestimated next to one-time purchases of the same total value. They're just easier to forget.",
    "Avoiding the hardest task first tends to make the rest of the day feel heavier than it needs to.",
  ];

  const PRESETS = [
    { id: "coffee", label: "Coffee", icon: "coffee", price: 250 },
    { id: "movie", label: "Movie ticket", icon: "clapperboard", price: 350 },
    { id: "dinner", label: "Dinner out", icon: "utensils", price: 1500 },
    { id: "sneakers", label: "Branded sneakers", icon: "footprints", price: 8000 },
    { id: "phone", label: "New phone", icon: "smartphone", price: 60000 },
    { id: "laptop", label: "Laptop", icon: "laptop", price: 90000 },
    { id: "vacation", label: "Weekend trip", icon: "plane", price: 40000 },
    { id: "rent", label: "Monthly rent", icon: "home", price: 25000 },
  ];

  const DEFAULT_SUBSCRIPTIONS = [
    { id: "streaming-" + Date.now(), label: "Streaming service", price: 500 },
    { id: "gym-" + Date.now(), label: "Gym membership", price: 1500 },
  ];

  const FROG_REWARD_LINES = [
    "The hardest part of today is already behind you.",
    "Everything left today is easier than what you just finished.",
    "That was the one that mattered. The rest is just motion.",
  ];

  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function tierForHours(hours) {
    if (hours < 0.25) return "trivial";
    if (hours < 1) return "light";
    if (hours < 8) return "moderate";
    return "heavy";
  }

  function resultLine(hours) {
    const tier = tierForHours(hours);
    return pick(RESULT_LINES[tier]);
  }

  function recurringLine(days) {
    const value = days < 1
      ? `${Math.round(days * 24)} hour${Math.round(days * 24) === 1 ? "" : "s"}`
      : `${Math.round(days * 10) / 10} day${Math.round(days * 10) / 10 === 1 ? "" : "s"}`;
    return pick(RECURRING_LINES).replace("{X}", value);
  }

  function fact() {
    return pick(FACTS);
  }

  function frogRewardLine() {
    return pick(FROG_REWARD_LINES);
  }

  return {
    PRESETS,
    DEFAULT_SUBSCRIPTIONS,
    FACTS,
    resultLine,
    recurringLine,
    fact,
    frogRewardLine,
    tierForHours,
  };
})();
