/**
 * Static mock data for Notify. Nothing here is fetched — the whole
 * app runs off these arrays/objects client-side, per the "no backend, no
 * database" constraint. Swap this file for a real API layer later without
 * touching any rendering code in the section modules under js/sections/.
 */
const Data = (() => {
  // One accent color per activity type — used for icons, badges, borders,
  // and the deadlines timeline. Keeps the whole app's color-coding legible
  // at a glance instead of every card picking its own color.
  const NOTIFICATION_TYPES = {
    assignment: { label: "Assignment Reminder", icon: "file-text", color: "gold" },
    quiz: { label: "Quiz Alert", icon: "zap", color: "teal" },
    notice: { label: "New Notice", icon: "megaphone", color: "sage" },
    fee: { label: "Fee Reminder", icon: "wallet", color: "rust" },
    result: { label: "Result Published", icon: "award", color: "violet" },
  };

  const DEADLINE_TYPES = {
    assignment: { label: "Assignment", color: "gold" },
    quiz: { label: "Quiz", color: "teal" },
    fee: { label: "Fee Due", color: "rust" },
    midterm: { label: "Midterm Exam", color: "violet" },
    final: { label: "Final Exam", color: "violet" },
  };

  const COURSES = [
    { code: "CS101", title: "Introduction to Computing" },
    { code: "CS301", title: "Data Structures" },
    { code: "CS403", title: "Database Management Systems" },
    { code: "CS604", title: "Operating Systems" },
    { code: "MGT211", title: "Introduction to Business" },
    { code: "MGT503", title: "Principles of Management" },
    { code: "ENG201", title: "Business and Technical English Writing" },
    { code: "MTH301", title: "Calculus II" },
    { code: "STA301", title: "Statistics and Probability" },
    { code: "PHY101", title: "Physics" },
  ];

  // Featured one-per-type cards for the "what this looks like" preview
  // section — deliberately just 5, one per NOTIFICATION_TYPES key.
  const PREVIEW_NOTIFICATIONS = [
    {
      type: "assignment",
      course: "CS301",
      title: "Assignment 2 has been uploaded",
      description: "Data Structures — Assignment 2 is now available on LMS. Submit before the deadline; late uploads are not accepted.",
      timestamp: "2 hours ago",
      status: "Due in 3 days",
    },
    {
      type: "quiz",
      course: "MGT211",
      title: "Quiz 3 opens tomorrow at 8:00 AM",
      description: "Introduction to Business — Quiz 3 covers Lessons 15–20. You'll have a single attempt, 15 minutes on the clock.",
      timestamp: "5 hours ago",
      status: "Opens soon",
    },
    {
      type: "notice",
      course: "General",
      title: "Mid-term datesheet announced",
      description: "The Fall 2026 mid-term examination schedule has been published. Check your course-wise slot on the LMS notice board.",
      timestamp: "Yesterday",
      status: "New",
    },
    {
      type: "fee",
      course: "General",
      title: "Semester fee due in 5 days",
      description: "Your Fall 2026 semester fee voucher is generated. Pay before the due date to avoid a late-payment surcharge.",
      timestamp: "1 day ago",
      status: "Urgent",
    },
    {
      type: "result",
      course: "STA301",
      title: "Assignment 1 result published",
      description: "Statistics and Probability — Assignment 1 has been graded. Marks and instructor remarks are now visible on LMS.",
      timestamp: "2 days ago",
      status: "Published",
    },
  ];

  // The full chronological feed — deliberately longer and messier than the
  // curated preview cards above, since this is what search/filter runs on.
  const NOTIFICATIONS = [
    { id: "n1", type: "assignment", course: "CS301", title: "Assignment 2 uploaded", description: "Submit your GDB-linked assignment solution before the deadline.", date: "2026-07-25", time: "11:40 PM", priority: "high" },
    { id: "n2", type: "quiz", course: "MGT211", title: "Quiz 3 scheduled", description: "Covers Lessons 15–20. One attempt only, auto-submits after 15 minutes.", date: "2026-07-25", time: "8:00 AM", priority: "medium" },
    { id: "n3", type: "notice", course: "General", title: "Mid-term datesheet announced", description: "Fall 2026 mid-term schedule is now available on the notice board.", date: "2026-07-24", time: "6:15 PM", priority: "medium" },
    { id: "n4", type: "fee", course: "General", title: "Semester fee voucher generated", description: "Due in 5 days. A surcharge applies after the due date.", date: "2026-07-24", time: "9:00 AM", priority: "high" },
    { id: "n5", type: "result", course: "STA301", title: "Assignment 1 result published", description: "Marks and instructor remarks are visible on your gradebook.", date: "2026-07-23", time: "4:22 PM", priority: "low" },
    { id: "n6", type: "assignment", course: "CS403", title: "Assignment 1 deadline extended", description: "New deadline: July 30, 11:59 PM. No further extension will be given.", date: "2026-07-23", time: "2:05 PM", priority: "medium" },
    { id: "n7", type: "quiz", course: "CS101", title: "Quiz 2 result available", description: "Your Quiz 2 attempt has been auto-graded. Review your score.", date: "2026-07-22", time: "10:30 AM", priority: "low" },
    { id: "n8", type: "notice", course: "General", title: "LMS maintenance window", description: "LMS will be briefly unavailable on July 27 between 2:00–3:00 AM.", date: "2026-07-21", time: "7:45 PM", priority: "low" },
    { id: "n9", type: "assignment", course: "MTH301", title: "Assignment 3 uploaded", description: "Covers Lessons 20–28. Handwritten solutions must be scanned clearly.", date: "2026-07-21", time: "11:00 AM", priority: "medium" },
    { id: "n10", type: "fee", course: "General", title: "Last date reminder", description: "Only 5 days left to pay your semester fee without a surcharge.", date: "2026-07-20", time: "9:00 AM", priority: "high" },
    { id: "n11", type: "result", course: "ENG201", title: "Quiz 1 result published", description: "Your Quiz 1 result and class average are now visible.", date: "2026-07-19", time: "5:10 PM", priority: "low" },
    { id: "n12", type: "quiz", course: "PHY101", title: "Quiz 3 opens in 2 days", description: "Covers Lessons 10–15. Mark your calendar — no makeup attempt.", date: "2026-07-19", time: "8:00 AM", priority: "medium" },
    { id: "n13", type: "notice", course: "General", title: "Result awaiting cases notice", description: "Students with RA status must clear pending quizzes by July 29.", date: "2026-07-18", time: "3:30 PM", priority: "high" },
    { id: "n14", type: "assignment", course: "CS604", title: "Assignment 2 result published", description: "Marks are visible; late-submission deduction has been applied where relevant.", date: "2026-07-17", time: "6:00 PM", priority: "low" },
  ];

  // Timeline entries — daysLeft is computed relative to APP_TODAY below so
  // the timeline always reads as "upcoming" no matter when this is opened.
  const APP_TODAY = new Date("2026-07-26T09:00:00");

  const DEADLINES_RAW = [
    { type: "quiz", course: "MGT211", title: "Quiz 3", date: "2026-07-26" },
    { type: "assignment", course: "CS301", title: "Assignment 2", date: "2026-07-28" },
    { type: "fee", course: "General", title: "Semester fee due date", date: "2026-07-29" },
    { type: "assignment", course: "CS403", title: "Assignment 1 (extended)", date: "2026-07-30" },
    { type: "quiz", course: "PHY101", title: "Quiz 3", date: "2026-08-01" },
    { type: "midterm", course: "General", title: "Mid-term exams begin", date: "2026-08-09" },
    { type: "final", course: "General", title: "Final-term exams begin", date: "2026-09-27" },
  ];

  function daysBetween(dateStr) {
    const target = new Date(dateStr + "T09:00:00");
    return Math.round((target - APP_TODAY) / 86400000);
  }

  const DEADLINES = DEADLINES_RAW.map((d) => ({ ...d, daysLeft: daysBetween(d.date) }));

  // description is the one line each stat card in the "at a glance" deck
  // shows under its number/label — short, on-brand copy explaining what
  // the stat actually means, not more data (there's nothing beyond value/
  // label/icon/color to draw from for these six).
  const DASHBOARD_STATS = [
    { id: "totalAssignments", label: "Total Assignments", value: 8, icon: "file-text", color: "gold", description: "Every assignment posted this semester, across all your enrolled courses." },
    { id: "upcomingQuizzes", label: "Upcoming Quizzes", value: 3, icon: "zap", color: "teal", description: "Scheduled quizzes still ahead — plan your prep time before they open." },
    { id: "newNotices", label: "New Notices", value: 5, icon: "megaphone", color: "sage", description: "Fresh announcements from your instructors and the university, still unread." },
    { id: "pendingTasks", label: "Pending Tasks", value: 4, icon: "clock", color: "rust", description: "Assignments and quizzes you haven't submitted yet — don't let these slip." },
    { id: "completedTasks", label: "Completed Tasks", value: 21, icon: "check-circle", color: "gold", description: "Everything you've already submitted and cleared this semester." },
    { id: "recentResults", label: "Recent Results", value: 6, icon: "award", color: "violet", description: "Graded work with marks now visible on your gradebook." },
  ];

  const PROGRESS_STATS = [
    { id: "assignmentsCompleted", label: "Assignments Completed", value: 82, icon: "file-check", color: "gold", description: "Submitted and graded out of everything assigned this semester." },
    { id: "pendingSubmissions", label: "Pending Submissions", value: 18, icon: "clock", color: "rust", description: "Still open — assignments and quizzes waiting on you." },
    { id: "quizParticipation", label: "Quiz Participation", value: 91, icon: "zap", color: "teal", description: "Quizzes attempted out of everything scheduled so far." },
    { id: "attendance", label: "Attendance", value: 87, icon: "calendar-check", color: "sage", description: "Sessions marked present across all your enrolled courses." },
  ];

  const FAQS = [
    {
      q: "What is Notify?",
      a: "A single dashboard that pulls your Virtual University LMS activity — assignments, quizzes, notices, fee deadlines, exam schedules, and results — into one place, so you're not checking five different LMS pages every day.",
    },
    {
      q: "Does this store or ask for my VU login details?",
      a: "No. This build runs entirely on mock data to demonstrate the interface — it never asks for your VU ID, password, or any personal information.",
    },
    {
      q: "Is this an official Virtual University product?",
      a: "No. Notify is an independent student-built companion tool, not affiliated with or endorsed by Virtual University of Pakistan.",
    },
    {
      q: "Will I get notified about fee deadlines too?",
      a: "Yes — fee reminders sit alongside assignments, quizzes, and notices in the same feed, color-coded so due dates don't quietly slip by.",
    },
    {
      q: "Which courses show up on the dashboard?",
      a: "Any course on your LMS enrollment — the widgets, timeline, and feed are all built to reflect whatever's on your current semester's course list.",
    },
    {
      q: "Does Notify work on my phone?",
      a: "Yes — every section, from the deadline timeline to the notification feed, is built mobile-first and fully responsive. There's no separate app to install.",
    },
  ];

  return {
    NOTIFICATION_TYPES,
    DEADLINE_TYPES,
    COURSES,
    PREVIEW_NOTIFICATIONS,
    NOTIFICATIONS,
    DEADLINES,
    DASHBOARD_STATS,
    PROGRESS_STATS,
    FAQS,
  };
})();
