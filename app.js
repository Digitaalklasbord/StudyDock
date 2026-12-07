(() => {
  const STORAGE_KEY = "studydock_data_v1";

  const getTodayISO = () => {
    const d = new Date();
    const offset = d.getTimezoneOffset();
    const local = new Date(d.getTime() - offset * 60000);
    return local.toISOString().split("T")[0];
  };

  const getFutureISO = (days) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    const offset = d.getTimezoneOffset();
    const local = new Date(d.getTime() - offset * 60000);
    return local.toISOString().split("T")[0];
  };

  const defaultData = () => ({
    settings: {
      studentName: "",
      theme: "midnight-purple"
    },
    subjects: [
      { id: "sub-1", name: "Wiskunde", goal: 7.5 },
      { id: "sub-2", name: "Nederlands", goal: 7.0 },
      { id: "sub-3", name: "Biologie", goal: 7.5 }
    ],
    tasks: [
      {
        id: "task-1",
        title: "Oefenopgaven kwadratische vergelijkingen",
        subject: "Wiskunde",
        deadline: getTodayISO(),
        duration: 1.5,
        priority: "Hoog",
        status: "Bezig"
      },
      {
        id: "task-2",
        title: "Samenvatting DNA & erfelijkheid lezen",
        subject: "Biologie",
        deadline: getFutureISO(2),
        duration: 1,
        priority: "Normaal",
        status: "Te doen"
      }
    ],
    grades: [
      {
        id: "gr-1",
        subjectId: "sub-1",
        title: "Hoofdstuktoets Algebra",
        score: 16,
        maxScore: 20,
        weight: 2
      },
      {
        id: "gr-2",
        subjectId: "sub-3",
        title: "Practicumverslag Cellen",
        score: 8.2,
        maxScore: 10,
        weight: 1
      }
    ],
    focusSessions: [
      {
        id: "foc-1",
        subject: "Wiskunde",
        minutes: 25,
        date: getTodayISO()
      }
    ],
    resources: [
      {
        id: "res-1",
        title: "ABC-formule geheugensteun",
        subject: "Wiskunde",
        link: "",
        notes: "Discriminant D = b² - 4ac. Als D > 0 zijn er 2 oplossingen, D = 0 geeft 1 oplossing, D < 0 geen reële oplossingen."
      }
    ]
  });

  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultData();
      const parsed = JSON.parse(raw);
      return {
        settings: { ...defaultData().settings, ...(parsed.settings || {}) },
        subjects: Array.isArray(parsed.subjects) ? parsed.subjects : [],
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
        grades: Array.isArray(parsed.grades) ? parsed.grades : [],
        focusSessions: Array.isArray(parsed.focusSessions) ? parsed.focusSessions : [],
        resources: Array.isArray(parsed.resources) ? parsed.resources : []
      };
    } catch (e) {
      return defaultData();
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function uid(prefix) {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  }

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function showToast(message, isError = false) {
    const container = document.getElementById("toastContainer");
    const toast = document.createElement("div");
    toast.className = `toast ${isError ? "error" : ""}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3400);
  }

  function openConfirm(title, message, onConfirm) {
    const modal = document.getElementById("confirmModal");
    document.getElementById("confirmModalTitle").textContent = title;
    document.getElementById("confirmModalMessage").textContent = message;
    modal.classList.remove("hidden");

    const yesBtn = document.getElementById("confirmModalYes");
    const noBtn = document.getElementById("confirmModalNo");

    const cleanup = () => {
      modal.classList.add("hidden");
      yesBtn.onclick = null;
      noBtn.onclick = null;
    };

    yesBtn.onclick = () => {
      cleanup();
      onConfirm();
    };
    noBtn.onclick = cleanup;
  }

  // Navigatie
  function switchView(viewName) {
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    document.querySelectorAll(".nav-item").forEach((n) => n.classList.remove("active"));

    const targetView = document.getElementById(`view-${viewName}`);
    const targetNav = document.querySelector(`.nav-item[data-view="${viewName}"]`);

    if (targetView) targetView.classList.add("active");
    if (targetNav) targetNav.classList.add("active");

    // Sluit mobiele zijbalk
    document.getElementById("sidebar").classList.remove("open");
    renderAll();
  }

  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });

  document.querySelectorAll("[data-nav-target]").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.navTarget));
  });

  document.getElementById("mobileMenuBtn").addEventListener("click", () => {
    document.getElementById("sidebar").classList.add("open");
  });

  document.getElementById("closeSidebarBtn").addEventListener("click", () => {
    document.getElementById("sidebar").classList.remove("open");
  });

  // Snelle acties op Dashboard
  document.querySelectorAll("[data-quick]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const action = btn.dataset.quick;
      if (action === "new-task") {
        switchView("planner");
        openTaskForm();
      } else if (action === "start-focus") {
        switchView("focus");
      } else if (action === "new-grade") {
        switchView("grades");
        document.getElementById("gradeTitle").focus();
      }
    });
  });

  // Hulpfuncties voor vakken & cijfers
  function getAllSubjectNames() {
    const set = new Set();
    state.subjects.forEach((s) => set.add(s.name));
    state.tasks.forEach((t) => t.subject && set.add(t.subject));
    state.resources.forEach((r) => r.subject && set.add(r.subject));
    state.focusSessions.forEach((f) => f.subject && set.add(f.subject));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }

  function calculateSubjectWeightedAverage(subjectId) {
    const items = state.grades.filter((g) => g.subjectId === subjectId);
    if (items.length === 0) return null;
    let weightedSum = 0;
    let totalWeight = 0;
    items.forEach((g) => {
      const normalized = (Number(g.score) / Number(g.maxScore)) * 10;
      const w = Number(g.weight) || 1;
      weightedSum += normalized * w;
      totalWeight += w;
    });
    return totalWeight > 0 ? weightedSum / totalWeight : null;
  }

  function updateSubjectDatalist() {
    const datalist = document.getElementById("subjectSuggestions");
    const names = getAllSubjectNames();
    datalist.innerHTML = names.map((n) => `<option value="${escapeHTML(n)}">`).join("");
  }

  // 1. DASHBOARD RENDER
  function renderDashboard() {
    const name = state.settings.studentName.trim();
    const hour = new Date().getHours();
    let greeting = "Goedenavond";
    if (hour < 12) greeting = "Goedemorgen";
    else if (hour < 18) greeting = "Goedemiddag";

    document.getElementById("welcomeHeading").textContent = name
      ? `${greeting}, ${name}!`
      : `${greeting}! Klaar om te studeren?`;

    const dateFormatted = new Date().toLocaleDateString("nl-NL", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric"
    });
    document.getElementById("currentDateText").textContent =
      dateFormatted.charAt(0).toUpperCase() + dateFormatted.slice(1);

    const today = getTodayISO();
    const totalTasks = state.tasks.length;
    const completedTasks = state.tasks.filter((t) => t.status === "Voltooid").length;
    const openTasks = totalTasks - completedTasks;

    const plannedHoursToday = state.tasks
      .filter((t) => t.deadline === today && t.status !== "Voltooid")
      .reduce((acc, t) => acc + (Number(t.duration) || 0), 0);

    const focusedMinutesToday = state.focusSessions
      .filter((s) => s.date === today)
      .reduce((acc, s) => acc + (Number(s.minutes) || 0), 0);

    const progressPct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    const avgs = state.subjects
      .map((s) => calculateSubjectWeightedAverage(s.id))
      .filter((v) => v !== null);
    const overallAvg = avgs.length > 0 ? (avgs.reduce((a, b) => a + b, 0) / avgs.length).toFixed(1) : "-";

    document.getElementById("kpiOpenTasks").textContent = openTasks;
    document.getElementById("kpiCompletedSub").textContent = `${completedTasks} van ${totalTasks} voltooid`;
    document.getElementById("kpiTodayHours").textContent = `${plannedHoursToday.toFixed(1)} u`;
    document.getElementById("kpiFocusTodaySub").textContent = `${focusedMinutesToday} min gefocust vandaag`;
    document.getElementById("kpiProgressPercent").textContent = `${progressPct}%`;
    document.getElementById("kpiProgressBar").style.width = `${progressPct}%`;
    document.getElementById("kpiOverallAvg").textContent = overallAvg;
    document.getElementById("kpiSubjectCountSub").textContent = `${state.subjects.length} vakken in puntenboek`;

    // Aankomende deadlines
    const upcoming = state.tasks
      .filter((t) => t.status !== "Voltooid")
      .sort((a, b) => a.deadline.localeCompare(b.deadline))
      .slice(0, 4);

    const deadlinesEl = document.getElementById("dashboardDeadlinesList");
    if (upcoming.length === 0) {
      deadlinesEl.innerHTML = `<div class="empty-state">Geen openstaande deadlines. Goed bezig!</div>`;
    } else {
      deadlinesEl.innerHTML = upcoming
        .map((t) => {
          const isLate = t.deadline < today;
          return `
            <div class="list-item">
              <div>
                <strong>${escapeHTML(t.title)}</strong>
                <div class="task-meta">
                  <span class="badge">${escapeHTML(t.subject)}</span>
                  <span style="color:${isLate ? "#fca5a5" : "inherit"}">
                    ${isLate ? "Verlopen: " : "Deadline: "}${t.deadline}
                  </span>
                </div>
              </div>
              <span class="badge prio-${t.priority}">${t.priority}</span>
            </div>
          `;
        })
        .join("");
    }

    // Taken voor vandaag / hoge prioriteit
    const todayTasks = state.tasks
      .filter((t) => t.status !== "Voltooid" && (t.deadline === today || t.priority === "Hoog"))
      .slice(0, 4);

    const dashTasksEl = document.getElementById("dashboardTasksList");
    if (todayTasks.length === 0) {
      dashTasksEl.innerHTML = `<div class="empty-state">Geen urgente taken voor vandaag.</div>`;
    } else {
      dashTasksEl.innerHTML = todayTasks
        .map(
          (t) => `
          <div class="list-item">
            <div class="task-left">
              <input type="checkbox" class="task-checkbox" data-toggle-task="${t.id}">
              <div>
                <strong>${escapeHTML(t.title)}</strong>
                <div class="task-meta">
                  <span>${escapeHTML(t.subject)}</span>
                  <span>• ${t.duration || 0} u</span>
                </div>
              </div>
            </div>
            <span class="badge">${t.status}</span>
          </div>
        `
        )
        .join("");
    }
  }

  // 2. PLANNER LOGICA & RENDER
  const taskFormCard = document.getElementById("taskFormCard");
  const taskForm = document.getElementById("taskForm");

  function openTaskForm(task = null) {
    taskFormCard.classList.remove("hidden");
    if (task) {
      document.getElementById("taskFormTitle").textContent = "Taak bewerken";
      document.getElementById("taskId").value = task.id;
      document.getElementById("taskTitle").value = task.title;
      document.getElementById("taskSubject").value = task.subject;
      document.getElementById("taskDeadline").value = task.deadline;
      document.getElementById("taskDuration").value = task.duration;
      document.getElementById("taskPriority").value = task.priority;
      document.getElementById("taskStatus").value = task.status;
    } else {
      document.getElementById("taskFormTitle").textContent = "Nieuwe taak";
      taskForm.reset();
      document.getElementById("taskId").value = "";
      document.getElementById("taskDeadline").value = getTodayISO();
      document.getElementById("taskDuration").value = "1";
    }
    document.getElementById("taskTitle").focus();
  }

  function closeTaskForm() {
    taskFormCard.classList.add("hidden");
    taskForm.reset();
    document.getElementById("taskId").value = "";
  }

  document.getElementById("toggleTaskFormBtn").addEventListener("click", () => {
    if (taskFormCard.classList.contains("hidden")) openTaskForm();
    else closeTaskForm();
  });

  document.getElementById("cancelTaskFormBtn").addEventListener("click", closeTaskForm);

  taskForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const id = document.getElementById("taskId").value;
    const title = document.getElementById("taskTitle").value.trim();
    const subject = document.getElementById("taskSubject").value.trim();
    const deadline = document.getElementById("taskDeadline").value;
    const duration = parseFloat(document.getElementById("taskDuration").value) || 0;
    const priority = document.getElementById("taskPriority").value;
    const status = document.getElementById("taskStatus").value;

    if (!title || !subject || !deadline) {
      showToast("Vul titel, vak en deadline in.", true);
      return;
    }

    if (id) {
      const idx = state.tasks.findIndex((t) => t.id === id);
      if (idx !== -1) {
        state.tasks[idx] = { id, title, subject, deadline, duration, priority, status };
        showToast("Taak bijgewerkt.");
      }
    } else {
      state.tasks.unshift({
        id: uid("task"),
        title,
        subject,
        deadline,
        duration,
        priority,
        status
      });
      showToast("Taak toegevoegd aan planner.");
    }

    saveState();
    closeTaskForm();
    renderAll();
  });

  document.getElementById("filterTaskSubject").addEventListener("change", renderPlanner);
  document.getElementById("filterTaskStatus").addEventListener("change", renderPlanner);

  function renderPlanner() {
    const subjectFilter = document.getElementById("filterTaskSubject");
    const statusFilter = document.getElementById("filterTaskStatus");
    const currentSubVal = subjectFilter.value;

    const subjects = getAllSubjectNames();
    subjectFilter.innerHTML =
      `<option value="ALL">Alle vakken</option>` +
      subjects.map((s) => `<option value="${escapeHTML(s)}">${escapeHTML(s)}</option>`).join("");
    if (subjects.includes(currentSubVal)) subjectFilter.value = currentSubVal;

    const filtered = state.tasks
      .filter((t) => (subjectFilter.value === "ALL" ? true : t.subject === subjectFilter.value))
      .filter((t) => (statusFilter.value === "ALL" ? true : t.status === statusFilter.value))
      .sort((a, b) => a.deadline.localeCompare(b.deadline));

    const container = document.getElementById("plannerTasksContainer");
    if (filtered.length === 0) {
      container.innerHTML = `<div class="empty-state">Geen taken gevonden voor deze filterinstellingen.</div>`;
      return;
    }

    container.innerHTML = filtered
      .map(
        (t) => `
        <div class="task-card ${t.status === "Voltooid" ? "completed" : ""}">
          <div class="task-left">
            <input type="checkbox" class="task-checkbox" data-toggle-task="${t.id}" ${
          t.status === "Voltooid" ? "checked" : ""
        }>
            <div>
              <span class="task-title">${escapeHTML(t.title)}</span>
              <div class="task-meta">
                <span class="badge">${escapeHTML(t.subject)}</span>
                <span>Deadline: ${t.deadline}</span>
                <span>• ${t.duration} u</span>
                <span class="badge prio-${t.priority}">${t.priority}</span>
                <span class="badge status-${t.status}">${t.status}</span>
              </div>
            </div>
          </div>
          <div class="task-actions">
            <button class="btn btn-ghost btn-sm" data-edit-task="${t.id}">Bewerken</button>
            <button class="btn btn-danger btn-sm" data-delete-task="${t.id}">Verwijderen</button>
          </div>
        </div>
      `
      )
      .join("");
  }

  // Delegated events voor taken
  document.addEventListener("change", (e) => {
    const toggleId = e.target.dataset.toggleTask;
    if (toggleId) {
      const task = state.tasks.find((t) => t.id === toggleId);
      if (task) {
        task.status = e.target.checked ? "Voltooid" : "Te doen";
        saveState();
        showToast(task.status === "Voltooid" ? "Taak afgevinkt!" : "Taak heropend.");
        renderAll();
      }
    }
  });

  document.addEventListener("click", (e) => {
    const editId = e.target.dataset.editTask;
    if (editId) {
      const task = state.tasks.find((t) => t.id === editId);
      if (task) openTaskForm(task);
    }

    const delTaskId = e.target.dataset.deleteTask;
    if (delTaskId) {
      openConfirm("Taak verwijderen", "Weet je zeker dat je deze taak wilt verwijderen?", () => {
        state.tasks = state.tasks.filter((t) => t.id !== delTaskId);
        saveState();
        showToast("Taak verwijderd.");
        renderAll();
      });
    }

    const delGradeId = e.target.dataset.deleteGrade;
    if (delGradeId) {
      openConfirm("Cijfer verwijderen", "Weet je zeker dat je dit resultaat wilt verwijderen?", () => {
        state.grades = state.grades.filter((g) => g.id !== delGradeId);
        saveState();
        showToast("Resultaat verwijderd.");
        renderAll();
      });
    }

    const delSubId = e.target.dataset.deleteSubject;
    if (delSubId) {
      openConfirm(
        "Vak verwijderen",
        "Hiermee verwijder je dit vak en alle bijbehorende cijfers. Doorgaan?",
        () => {
          state.subjects = state.subjects.filter((s) => s.id !== delSubId);
          state.grades = state.grades.filter((g) => g.subjectId !== delSubId);
          saveState();
          showToast("Vak verwijderd.");
          renderAll();
        }
      );
    }

    const delResId = e.target.dataset.deleteResource;
    if (delResId) {
      openConfirm("Materiaal verwijderen", "Weet je zeker dat je dit item uit de bibliotheek wilt verwijderen?", () => {
        state.resources = state.resources.filter((r) => r.id !== delResId);
        saveState();
        showToast("Studiemateriaal verwijderd.");
        renderAll();
      });
    }
  });

  // 3. PUNTENBOEK LOGICA & RENDER
  document.getElementById("subjectForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const nameInput = document.getElementById("newSubjectName");
    const goalInput = document.getElementById("newSubjectGoal");
    const name = nameInput.value.trim();
    const goal = parseFloat(goalInput.value) || null;

    if (!name) {
      showToast("Voer een vaknaam in.", true);
      return;
    }

    const exists = state.subjects.some((s) => s.name.toLowerCase() === name.toLowerCase());
    if (exists) {
      showToast("Dit vak bestaat al in je puntenboek.", true);
      return;
    }

    state.subjects.push({ id: uid("sub"), name, goal });
    saveState();
    e.target.reset();
    showToast(`Vak '${name}' toegevoegd.`);
    renderAll();
  });

  document.getElementById("gradeForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const subjectId = document.getElementById("gradeSubjectSelect").value;
    const title = document.getElementById("gradeTitle").value.trim();
    const score = parseFloat(document.getElementById("gradeScore").value);
    const maxScore = parseFloat(document.getElementById("gradeMax").value);
    const weight = parseFloat(document.getElementById("gradeWeight").value);

    if (!subjectId) {
      showToast("Voeg eerst een vak toe voordat je cijfers invoert.", true);
      return;
    }
    if (!title || isNaN(score) || isNaN(maxScore) || maxScore <= 0 || isNaN(weight) || weight <= 0) {
      showToast("Controleer of alle velden geldig zijn ingevuld.", true);
      return;
    }
    if (score < 0 || score > maxScore) {
      showToast("Behaalde punten moeten tussen 0 en de maximumscore liggen.", true);
      return;
    }

    state.grades.push({
      id: uid("gr"),
      subjectId,
      title,
      score,
      maxScore,
      weight
    });

    saveState();
    e.target.reset();
    document.getElementById("gradeMax").value = "20";
    document.getElementById("gradeWeight").value = "1";
    showToast("Resultaat opgeslagen en gemiddelde herberekend.");
    renderAll();
  });

  function renderGrades() {
    const select = document.getElementById("gradeSubjectSelect");
    if (state.subjects.length === 0) {
      select.innerHTML = `<option value="">-- Voeg eerst een vak toe --</option>`;
    } else {
      select.innerHTML = state.subjects
        .map((s) => `<option value="${s.id}">${escapeHTML(s.name)}</option>`)
        .join("");
    }

    const container = document.getElementById("subjectsOverviewContainer");
    if (state.subjects.length === 0) {
      container.innerHTML = `<div class="empty-state">Nog geen vakken toegevoegd. Voeg linksboven je eerste vak toe.</div>`;
      return;
    }

    container.innerHTML = state.subjects
      .map((sub) => {
        const subGrades = state.grades.filter((g) => g.subjectId === sub.id);
        const avg = calculateSubjectWeightedAverage(sub.id);
        const avgDisplay = avg !== null ? `${avg.toFixed(2)} / 10` : "Geen cijfers";

        const rowsHtml =
          subGrades.length === 0
            ? `<p class="muted-text">Nog geen toetsen ingevoerd voor dit vak.</p>`
            : subGrades
                .map((g) => {
                  const pct = Math.round((g.score / g.maxScore) * 100);
                  return `
                    <div class="grade-row">
                      <div>
                        <strong>${escapeHTML(g.title)}</strong>
                        <div class="muted-text">${g.score} / ${g.maxScore} (${pct}%) • Weging: ${g.weight}x</div>
                      </div>
                      <button class="btn btn-ghost btn-sm" data-delete-grade="${g.id}" title="Verwijderen">✕</button>
                    </div>
                  `;
                })
                .join("");

        return `
          <div class="card">
            <div class="subject-card-header">
              <div>
                <h2>${escapeHTML(sub.name)}</h2>
                ${sub.goal ? `<span class="muted-text">Streefcijfer: ${sub.goal}</span>` : ""}
              </div>
              <div style="display:flex; align-items:center; gap:0.5rem;">
                <span class="avg-pill">${avgDisplay}</span>
                <button class="btn btn-danger btn-sm" data-delete-subject="${sub.id}" title="Vak verwijderen">🗑</button>
              </div>
            </div>
            <div>${rowsHtml}</div>
          </div>
        `;
      })
      .join("");
  }

  // 4. FOCUS TIMER LOGICA & RENDER
  let timerInterval = null;
  let remainingSeconds = 25 * 60;
  let configuredMinutes = 25;
  let isRunning = false;

  const timerDisplay = document.getElementById("timerDisplay");
  const timerStatusLabel = document.getElementById("timerStatusLabel");
  const startTimerBtn = document.getElementById("startTimerBtn");
  const pauseTimerBtn = document.getElementById("pauseTimerBtn");
  const resetTimerBtn = document.getElementById("resetTimerBtn");
  const focusDurationInput = document.getElementById("focusDurationInput");

  function formatSeconds(totalSec) {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function updateTimerUI() {
    timerDisplay.textContent = formatSeconds(remainingSeconds);
    startTimerBtn.disabled = isRunning;
    pauseTimerBtn.disabled = !isRunning;
  }

  function setTimerMinutes(mins) {
    if (isRunning) return;
    const valid = Math.max(1, Math.min(180, parseInt(mins, 10) || 25));
    configuredMinutes = valid;
    remainingSeconds = valid * 60;
    focusDurationInput.value = valid;
    timerStatusLabel.textContent = "Klaar om te starten";
    document.querySelectorAll(".pill-btn").forEach((b) => {
      b.classList.toggle("active", parseInt(b.dataset.minutes, 10) === valid);
    });
    updateTimerUI();
  }

  document.querySelectorAll(".pill-btn").forEach((btn) => {
    btn.addEventListener("click", () => setTimerMinutes(btn.dataset.minutes));
  });

  focusDurationInput.addEventListener("change", () => {
    setTimerMinutes(focusDurationInput.value);
  });

  startTimerBtn.addEventListener("click", () => {
    if (isRunning) return;
    isRunning = true;
    timerStatusLabel.textContent = "Focusmodus actief...";
    updateTimerUI();

    timerInterval = setInterval(() => {
      remainingSeconds -= 1;
      updateTimerUI();

      if (remainingSeconds <= 0) {
        clearInterval(timerInterval);
        timerInterval = null;
        isRunning = false;

        const subject = document.getElementById("focusSubjectSelect").value.trim() || "Algemeen";
        state.focusSessions.unshift({
          id: uid("foc"),
          subject,
          minutes: configuredMinutes,
          date: getTodayISO()
        });
        saveState();
        showToast(`Focussessie van ${configuredMinutes} minuten voltooid!`);
        remainingSeconds = configuredMinutes * 60;
        timerStatusLabel.textContent = "Sessie voltooid! Klaar voor de volgende.";
        updateTimerUI();
        renderAll();
      }
    }, 1000);
  });

  pauseTimerBtn.addEventListener("click", () => {
    if (!isRunning) return;
    clearInterval(timerInterval);
    timerInterval = null;
    isRunning = false;
    timerStatusLabel.textContent = "Gepauzeerd";
    updateTimerUI();
  });

  resetTimerBtn.addEventListener("click", () => {
    clearInterval(timerInterval);
    timerInterval = null;
    isRunning = false;
    remainingSeconds = configuredMinutes * 60;
    timerStatusLabel.textContent = "Timer gereset";
    updateTimerUI();
  });

  function renderFocusSessions() {
    const totalMins = state.focusSessions.reduce((acc, s) => acc + (Number(s.minutes) || 0), 0);
    document.getElementById("totalFocusBadge").textContent = `${totalMins} min totaal`;

    const listEl = document.getElementById("focusSessionsList");
    if (state.focusSessions.length === 0) {
      listEl.innerHTML = `<div class="empty-state">Nog geen focussessies afgerond. Start de timer om te beginnen!</div>`;
      return;
    }

    listEl.innerHTML = state.focusSessions
      .slice(0, 10)
      .map(
        (s) => `
        <div class="list-item">
          <div>
            <strong>${escapeHTML(s.subject)}</strong>
            <div class="muted-text">${s.date}</div>
          </div>
          <span class="badge">${s.minutes} min</span>
        </div>
      `
      )
      .join("");
  }

  // 5. BIBLIOTHEEK LOGICA & RENDER
  const resourceFormCard = document.getElementById("resourceFormCard");
  const resourceForm = document.getElementById("resourceForm");

  document.getElementById("toggleResourceFormBtn").addEventListener("click", () => {
    resourceFormCard.classList.toggle("hidden");
  });

  document.getElementById("cancelResourceFormBtn").addEventListener("click", () => {
    resourceFormCard.classList.add("hidden");
    resourceForm.reset();
  });

  resourceForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const title = document.getElementById("resourceTitle").value.trim();
    const subject = document.getElementById("resourceSubject").value.trim();
    const link = document.getElementById("resourceLink").value.trim();
    const notes = document.getElementById("resourceNotes").value.trim();

    if (!title || !subject || !notes) {
      showToast("Vul titel, vak en notities in.", true);
      return;
    }

    state.resources.unshift({
      id: uid("res"),
      title,
      subject,
      link,
      notes
    });

    saveState();
    resourceForm.reset();
    resourceFormCard.classList.add("hidden");
    showToast("Studiemateriaal opgeslagen in bibliotheek.");
    renderAll();
  });

  document.getElementById("librarySearchInput").addEventListener("input", renderLibrary);
  document.getElementById("libraryCategoryFilter").addEventListener("change", renderLibrary);

  function renderLibrary() {
    const catSelect = document.getElementById("libraryCategoryFilter");
    const prevVal = catSelect.value;
    const categories = Array.from(new Set(state.resources.map((r) => r.subject))).sort();

    catSelect.innerHTML =
      `<option value="ALL">Alle vakken</option>` +
      categories.map((c) => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join("");
    if (categories.includes(prevVal)) catSelect.value = prevVal;

    const query = document.getElementById("librarySearchInput").value.trim().toLowerCase();

    const filtered = state.resources.filter((r) => {
      const matchesCat = catSelect.value === "ALL" || r.subject === catSelect.value;
      const matchesQuery =
        !query ||
        r.title.toLowerCase().includes(query) ||
        r.notes.toLowerCase().includes(query) ||
        r.subject.toLowerCase().includes(query);
      return matchesCat && matchesQuery;
    });

    const grid = document.getElementById("libraryGrid");
    if (filtered.length === 0) {
      grid.innerHTML = `<div class="empty-state">Geen studiemateriaal gevonden.</div>`;
      return;
    }

    grid.innerHTML = filtered
      .map(
        (r) => `
        <div class="card resource-card">
          <div>
            <div class="card-header">
              <span class="badge">${escapeHTML(r.subject)}</span>
              <button class="btn btn-ghost btn-sm" data-delete-resource="${r.id}" title="Verwijderen">✕</button>
            </div>
            <h3>${escapeHTML(r.title)}</h3>
            <p class="resource-notes">${escapeHTML(r.notes)}</p>
          </div>
          <div class="resource-footer">
            ${
              r.link
                ? `<a href="${escapeHTML(r.link)}" target="_blank" rel="noopener noreferrer" class="link-btn">Open link ↗</a>`
                : `<span class="muted-text">Lokale notitie</span>`
            }
          </div>
        </div>
      `
      )
      .join("");
  }

  // 6. STATISTIEKEN RENDER
  function renderStats() {
    const totalTasks = state.tasks.length;
    const completedTasks = state.tasks.filter((t) => t.status === "Voltooid").length;
    const totalFocusMinutes = state.focusSessions.reduce((acc, s) => acc + (Number(s.minutes) || 0), 0);
    const totalFocusHours = (totalFocusMinutes / 60).toFixed(1);

    document.getElementById("statCompletedTasks").textContent = completedTasks;
    document.getElementById("statTotalTasksSub").textContent = `van de ${totalTasks} taken`;
    document.getElementById("statTotalHours").textContent = `${totalFocusHours} u`;
    document.getElementById("statSessionCountSub").textContent = `${state.focusSessions.length} sessies afgerond`;
    document.getElementById("statResourceCount").textContent = state.resources.length;

    let bestName = "-";
    let bestScore = -1;
    state.subjects.forEach((s) => {
      const avg = calculateSubjectWeightedAverage(s.id);
      if (avg !== null && avg > bestScore) {
        bestScore = avg;
        bestName = s.name;
      }
    });
    document.getElementById("statBestSubject").textContent = bestName;
    document.getElementById("statBestSubjectScore").textContent =
      bestScore >= 0 ? `Gemiddelde: ${bestScore.toFixed(2)} / 10` : "Nog geen cijfers";

    const hoursMap = {};
    state.focusSessions.forEach((s) => {
      const key = s.subject || "Algemeen";
      hoursMap[key] = (hoursMap[key] || 0) + (Number(s.minutes) || 0) / 60;
    });

    const hoursChartEl = document.getElementById("chartHoursPerSubject");
    const hourEntries = Object.entries(hoursMap).sort((a, b) => b[1] - a[1]);

    if (hourEntries.length === 0) {
      hoursChartEl.innerHTML = `<div class="empty-state">Rond een focussessie af om studie-uren per vak te zien.</div>`;
    } else {
      const maxHrs = Math.max(...hourEntries.map((e) => e[1]), 0.1);
      hoursChartEl.innerHTML = hourEntries
        .map(([sub, hrs]) => {
          const pct = Math.round((hrs / maxHrs) * 100);
          return `
            <div class="chart-row">
              <div class="chart-row-header">
                <strong>${escapeHTML(sub)}</strong>
                <span>${hrs.toFixed(2)} uur</span>
              </div>
              <div class="chart-track">
                <div class="chart-fill" style="width: ${pct}%;"></div>
              </div>
            </div>
          `;
        })
        .join("");
    }

    const allSubjects = getAllSubjectNames();
    const progChartEl = document.getElementById("chartProgressPerSubject");

    if (allSubjects.length === 0) {
      progChartEl.innerHTML = `<div class="empty-state">Voeg taken of vakken toe om voortgang te bekijken.</div>`;
    } else {
      progChartEl.innerHTML = allSubjects
        .map((subName) => {
          const subTasks = state.tasks.filter((t) => t.subject === subName);
          const done = subTasks.filter((t) => t.status === "Voltooid").length;
          const pct = subTasks.length > 0 ? Math.round((done / subTasks.length) * 100) : 0;

          const gradeSub = state.subjects.find((s) => s.name === subName);
          const avg = gradeSub ? calculateSubjectWeightedAverage(gradeSub.id) : null;
          const avgText = avg !== null ? ` • Cijfer: ${avg.toFixed(1)}` : "";

          return `
            <div class="chart-row">
              <div class="chart-row-header">
                <strong>${escapeHTML(subName)}</strong>
                <span>${done}/${subTasks.length} taken (${pct}%)${avgText}</span>
              </div>
              <div class="chart-track">
                <div class="chart-fill" style="width: ${pct}%;"></div>
              </div>
            </div>
          `;
        })
        .join("");
    }
  }

  // 7. INSTELLINGEN, EXPORT & IMPORT
  function applyTheme() {
    document.body.setAttribute("data-theme", state.settings.theme || "midnight-purple");
    document.getElementById("studentNameInput").value = state.settings.studentName || "";
    document.getElementById("themeSelect").value = state.settings.theme || "midnight-purple";
  }

  document.getElementById("settingsForm").addEventListener("submit", (e) => {
    e.preventDefault();
    state.settings.studentName = document.getElementById("studentNameInput").value.trim();
    state.settings.theme = document.getElementById("themeSelect").value;
    saveState();
    applyTheme();
    renderDashboard();
    showToast("Instellingen opgeslagen.");
  });

  document.getElementById("exportJsonBtn").addEventListener("click", () => {
    const dataStr = JSON.stringify(state, null, 2);
    const blob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `studydock-backup-${getTodayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("JSON-back-up gedownload.");
  });

  document.getElementById("importJsonInput").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const imported = JSON.parse(event.target.result);
        if (!imported || typeof imported !== "object" || !Array.isArray(imported.tasks)) {
          throw new Error("Ongeldig bestandsformaat");
        }
        state = {
          settings: { ...defaultData().settings, ...(imported.settings || {}) },
          subjects: Array.isArray(imported.subjects) ? imported.subjects : [],
          tasks: Array.isArray(imported.tasks) ? imported.tasks : [],
          grades: Array.isArray(imported.grades) ? imported.grades : [],
          focusSessions: Array.isArray(imported.focusSessions) ? imported.focusSessions : [],
          resources: Array.isArray(imported.resources) ? imported.resources : []
        };
        saveState();
        applyTheme();
        renderAll();
        showToast("Gegevens succesvol geïmporteerd!");
      } catch (err) {
        showToast("Fout bij importeren: geen geldig StudyDock JSON-bestand.", true);
      } finally {
        e.target.value = "";
      }
    };
    reader.readAsText(file);
  });

  document.getElementById("resetAllDataBtn").addEventListener("click", () => {
    openConfirm(
      "Alle gegevens wissen",
      "Weet je heel zeker dat je alle taken, cijfers, sessies en notities permanent wilt verwijderen?",
      () => {
        localStorage.removeItem(STORAGE_KEY);
        state = {
          settings: { studentName: "", theme: "midnight-purple" },
          subjects: [],
          tasks: [],
          grades: [],
          focusSessions: [],
          resources: []
        };
        saveState();
        applyTheme();
        renderAll();
        showToast("Alle lokale gegevens zijn gewist.");
      }
    );
  });

  // Centrale render-functie
  function renderAll() {
    updateSubjectDatalist();
    renderDashboard();
    renderPlanner();
    renderGrades();
    renderFocusSessions();
    renderLibrary();
    renderStats();
  }

  // Initialisatie bij opstarten
  applyTheme();
  updateTimerUI();
  renderAll();
})();