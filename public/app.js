const defaultTasks = [
  "Plan top 3 priorities",
  "Review project roadmap",
  "Ship one small improvement",
  "Reconnect with a teammate",
];

const storageKey = "flowtrack.tasks";
const streakKey = "flowtrack.streak";

const taskList = document.getElementById("task-list");
const taskCount = document.getElementById("task-count");
const streakCount = document.getElementById("streak-count");
const completionRate = document.getElementById("completion-rate");
const nextReview = document.getElementById("next-review");

const addButton = document.getElementById("add-task");
const resetButton = document.getElementById("reset-tasks");

const toDateString = (date) => date.toISOString().slice(0, 10);

const loadTasks = () => {
  const stored = localStorage.getItem(storageKey);
  if (!stored) {
    return defaultTasks.map((text) => ({ text, done: false }));
  }
  try {
    const parsed = JSON.parse(stored);
    if (Array.isArray(parsed)) {
      return parsed;
    }
  } catch (error) {
    console.warn("Unable to parse stored tasks", error);
  }
  return defaultTasks.map((text) => ({ text, done: false }));
};

const saveTasks = (tasks) => {
  localStorage.setItem(storageKey, JSON.stringify(tasks));
};

const loadStreak = () => {
  const stored = localStorage.getItem(streakKey);
  if (!stored) {
    return { count: 0, lastCompleted: null };
  }
  try {
    const parsed = JSON.parse(stored);
    return parsed ?? { count: 0, lastCompleted: null };
  } catch (error) {
    console.warn("Unable to parse streak", error);
    return { count: 0, lastCompleted: null };
  }
};

const saveStreak = (streak) => {
  localStorage.setItem(streakKey, JSON.stringify(streak));
};

let tasks = loadTasks();
let streak = loadStreak();

const renderTasks = () => {
  taskList.innerHTML = "";
  tasks.forEach((task, index) => {
    const item = document.createElement("li");
    item.className = `task${task.done ? " completed" : ""}`;
    item.innerHTML = `<span>${task.text}</span><span>${task.done ? "✓" : "→"}</span>`;
    item.addEventListener("click", () => toggleTask(index));
    taskList.appendChild(item);
  });

  const completed = tasks.filter((task) => task.done).length;
  taskCount.textContent = tasks.length.toString();
  completionRate.textContent = `${Math.round((completed / tasks.length) * 100) || 0}% complete`;

  const reviewDate = new Date();
  reviewDate.setDate(reviewDate.getDate() + 1);
  nextReview.textContent = `Next review: ${reviewDate.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  })}`;
};

const updateStreak = () => {
  streakCount.textContent = streak.count.toString();
};

const toggleTask = (index) => {
  tasks[index].done = !tasks[index].done;
  saveTasks(tasks);

  const allComplete = tasks.every((task) => task.done);
  if (allComplete) {
    const today = toDateString(new Date());
    if (streak.lastCompleted !== today) {
      streak.count += 1;
      streak.lastCompleted = today;
      saveStreak(streak);
    }
  }

  renderTasks();
  updateStreak();
};

const addTask = () => {
  const label = window.prompt("New focus task:");
  if (!label) {
    return;
  }
  tasks.unshift({ text: label.trim(), done: false });
  saveTasks(tasks);
  renderTasks();
};

const resetTasks = () => {
  tasks = defaultTasks.map((text) => ({ text, done: false }));
  saveTasks(tasks);
  renderTasks();
};

addButton.addEventListener("click", addTask);
resetButton.addEventListener("click", resetTasks);

renderTasks();
updateStreak();
