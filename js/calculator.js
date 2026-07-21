/**
 * Pure calculation logic. No DOM access, no copy strings — kept swappable
 * and independently testable from everything else.
 */
const Calculator = (() => {
  const AVG_WEEKS_PER_MONTH = 4.33;
  const AVG_WORKDAYS_PER_MONTH = 21.67;
  const HOURS_PER_WORKDAY = 8;

  function getHourlyRateFromSalary(monthlySalary, hoursPerDay, daysPerWeek) {
    const weeklyHours = hoursPerDay * daysPerWeek;
    const monthlyHours = weeklyHours * AVG_WEEKS_PER_MONTH;
    if (!monthlyHours) return 0;
    return monthlySalary / monthlyHours;
  }

  function priceToHours(price, hourlyRate) {
    if (!hourlyRate || hourlyRate <= 0 || !price || price < 0) return 0;
    return price / hourlyRate;
  }

  function formatDuration(hours) {
    if (!isFinite(hours) || hours <= 0) {
      return { unit: "minutes", value: 0 };
    }
    if (hours < 1) {
      return { unit: "minutes", value: Math.round(hours * 60) };
    }
    if (hours < HOURS_PER_WORKDAY) {
      return { unit: "hours", value: Math.round(hours * 10) / 10 };
    }
    if (hours < HOURS_PER_WORKDAY * AVG_WORKDAYS_PER_MONTH) {
      return { unit: "workdays", value: Math.round((hours / HOURS_PER_WORKDAY) * 10) / 10 };
    }
    const months = hours / (HOURS_PER_WORKDAY * AVG_WORKDAYS_PER_MONTH);
    return { unit: "months", value: Math.round(months * 10) / 10 };
  }

  function unitLabel(unit, value) {
    const plural = value !== 1;
    switch (unit) {
      case "minutes": return plural ? "minutes" : "minute";
      case "hours": return plural ? "hours" : "hour";
      case "workdays": return plural ? "workdays" : "workday";
      case "months": return plural ? "months of work" : "month of work";
      default: return unit;
    }
  }

  function yearlyHours(monthlyAmount, hourlyRate) {
    return priceToHours(monthlyAmount * 12, hourlyRate);
  }

  function yearlyWorkdays(monthlyAmount, hourlyRate) {
    return yearlyHours(monthlyAmount, hourlyRate) / HOURS_PER_WORKDAY;
  }

  return {
    AVG_WEEKS_PER_MONTH,
    AVG_WORKDAYS_PER_MONTH,
    HOURS_PER_WORKDAY,
    getHourlyRateFromSalary,
    priceToHours,
    formatDuration,
    unitLabel,
    yearlyHours,
    yearlyWorkdays,
  };
})();
