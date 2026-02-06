const MAX_COMMENT_LENGTH = 280;

const db = {
  schools: [
    { id: "sch_1", school_name: "Northview High" },
    { id: "sch_2", school_name: "Riverside Academy" }
  ],
  teachers: [
    { id: "t_1", teacher_name: "Ms. Parker", school: "sch_1" },
    { id: "t_2", teacher_name: "Mr. Gomez", school: "sch_1" },
    { id: "t_3", teacher_name: "Ms. Chen", school: "sch_2" }
  ],
  classes: [
    { id: "c_1", class_name: "Math 1A", school: "sch_1" },
    { id: "c_2", class_name: "Science 2B", school: "sch_1" },
    { id: "c_3", class_name: "English 1A", school: "sch_2" }
  ],
  students: [
    { id: "s_1", student_name: "Ari", class: "c_1" },
    { id: "s_2", student_name: "Mina", class: "c_1" },
    { id: "s_3", student_name: "Noah", class: "c_2" },
    { id: "s_4", student_name: "Liam", class: "c_3" }
  ],
  ratings: [
    {
      id: "r_1",
      target_type: "Teacher",
      teacher: "t_1",
      student: null,
      score_teaching: 5,
      score_kindness: 4,
      score_fairness: 5,
      score_friendliness: 4,
      comment: "Explains clearly and gives helpful examples.",
      anonymous: true,
      created_at: new Date().toISOString(),
      reported: false,
      hidden: false
    },
    {
      id: "r_2",
      target_type: "Student",
      teacher: null,
      student: "s_1",
      score_teaching: 4,
      score_kindness: 5,
      score_fairness: 4,
      score_friendliness: 5,
      comment: "Supportive teammate during group work.",
      anonymous: true,
      created_at: new Date().toISOString(),
      reported: false,
      hidden: false
    }
  ]
};

const state = {
  schoolId: null,
  activeTab: "teachers",
  ratingTarget: null
};

const $ = (s) => document.querySelector(s);
const uid = (prefix) => `${prefix}_${Math.random().toString(36).slice(2, 9)}`;

function init() {
  bindEvents();
  renderSchools();
}

function bindEvents() {
  $("#addSchoolBtn").onclick = () => {
    const input = $("#newSchoolName");
    const name = input.value.trim();
    if (!name) return;
    db.schools.push({ id: uid("sch"), school_name: name });
    input.value = "";
    renderSchools();
  };

  $$("#tabs button").forEach((btn) => {
    btn.onclick = () => {
      state.activeTab = btn.dataset.tab;
      renderTabs();
    };
  });

  const form = $("#ratingForm");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    submitRating(new FormData(form));
  });

  $("#submitRatingBtn").onclick = () => {
    const formData = new FormData($("#ratingForm"));
    submitRating(formData);
    $("#ratingDialog").close();
  };
}

function $$(s) {
  return Array.from(document.querySelectorAll(s));
}

function renderSchools() {
  const list = $("#schoolList");
  list.innerHTML = "";
  db.schools.forEach((school) => {
    const btn = document.createElement("button");
    btn.className = `school-item ${school.id === state.schoolId ? "active" : ""}`;
    btn.textContent = school.school_name;
    btn.onclick = () => {
      state.schoolId = school.id;
      $("#welcomeCard").classList.add("hidden");
      $("#schoolPanel").classList.remove("hidden");
      renderSchools();
      renderSchoolDetail();
    };
    list.appendChild(btn);
  });
}

function renderSchoolDetail() {
  const school = db.schools.find((s) => s.id === state.schoolId);
  if (!school) return;
  $("#schoolTitle").textContent = school.school_name;
  renderTabs();
}

function renderTabs() {
  $$("#tabs button").forEach((b) => b.classList.toggle("active", b.dataset.tab === state.activeTab));
  $("#tab-teachers").classList.toggle("hidden", state.activeTab !== "teachers");
  $("#tab-classes").classList.toggle("hidden", state.activeTab !== "classes");
  renderTeachersTab();
  renderClassesTab();
}

function renderTeachersTab() {
  const schoolTeachers = db.teachers.filter((t) => t.school === state.schoolId);
  const cards = schoolTeachers.map((teacher) => {
    const related = db.ratings.filter((r) => r.target_type === "Teacher" && r.teacher === teacher.id && !r.hidden);
    const avg = avgScore(related);
    return `
      <article class="entity-card">
        <h4>${escape(teacher.teacher_name)}</h4>
        <p class="score">Avg score: ${avg.toFixed(2)}</p>
        <p class="sub">Ratings: ${related.length}</p>
        <button onclick="openRatingDialog('Teacher','${teacher.id}')">Give Rating</button>
        ${renderComments(related)}
      </article>
    `;
  }).join("");

  $("#tab-teachers").innerHTML = `
    <div class="entity-header">
      <h3>Teachers</h3>
      <span class="sub">Anonymous feedback only</span>
    </div>
    <div class="entity-grid">${cards || "<p class='muted'>No teachers yet.</p>"}</div>
  `;
}

function renderClassesTab() {
  const schoolClasses = db.classes.filter((c) => c.school === state.schoolId);
  const classCards = schoolClasses.map((klass) => {
    const students = db.students.filter((s) => s.class === klass.id);
    const studentItems = students.map((s) => {
      const ratings = db.ratings.filter((r) => r.target_type === "Student" && r.student === s.id && !r.hidden);
      return `
        <li>
          <strong>${escape(s.student_name)}</strong>
          <span class="sub"> • Avg ${avgScore(ratings).toFixed(2)} (${ratings.length})</span>
          <button onclick="openRatingDialog('Student','${s.id}')">Give Rating</button>
        </li>
      `;
    }).join("");

    return `
      <article class="entity-card">
        <h4>${escape(klass.class_name)}</h4>
        <div class="row">
          <input id="addStudent_${klass.id}" placeholder="Add classmate" maxlength="80" />
          <button onclick="addStudent('${klass.id}')">Add</button>
        </div>
        <ul class="small-list">${studentItems || "<li class='muted'>No students yet.</li>"}</ul>
      </article>
    `;
  }).join("");

  $("#tab-classes").innerHTML = `
    <div class="entity-header">
      <h3>Classes</h3>
      <div class="row">
        <input id="newClassName" placeholder="Add class" maxlength="80" />
        <button onclick="addClass()">Add Class</button>
      </div>
    </div>
    <div class="entity-grid">${classCards || "<p class='muted'>No classes yet.</p>"}</div>
  `;
}

window.addClass = function addClass() {
  const input = $("#newClassName");
  const name = input?.value?.trim();
  if (!name || !state.schoolId) return;
  db.classes.push({ id: uid("c"), class_name: name, school: state.schoolId });
  renderClassesTab();
};

window.addStudent = function addStudent(classId) {
  const input = $(`#addStudent_${classId}`);
  const name = input?.value?.trim();
  if (!name) return;
  db.students.push({ id: uid("s"), student_name: name, class: classId });
  renderClassesTab();
};

window.openRatingDialog = function openRatingDialog(type, targetId) {
  state.ratingTarget = { type, targetId };
  const title = type === "Teacher"
    ? `Give Rating • ${lookupTeacher(targetId)?.teacher_name || "Teacher"}`
    : `Give Rating • ${lookupStudent(targetId)?.student_name || "Student"}`;
  $("#ratingTitle").textContent = title;
  $("#ratingForm").reset();
  $("#ratingDialog").showModal();
};

function submitRating(formData) {
  if (!state.ratingTarget) return;
  const comment = String(formData.get("comment") || "").trim();
  if (comment.length > MAX_COMMENT_LENGTH) return;

  const payload = {
    id: uid("r"),
    target_type: state.ratingTarget.type,
    teacher: state.ratingTarget.type === "Teacher" ? state.ratingTarget.targetId : null,
    student: state.ratingTarget.type === "Student" ? state.ratingTarget.targetId : null,
    score_teaching: toScore(formData.get("score_teaching")),
    score_kindness: toScore(formData.get("score_kindness")),
    score_fairness: toScore(formData.get("score_fairness")),
    score_friendliness: toScore(formData.get("score_friendliness")),
    comment,
    anonymous: true,
    created_at: new Date().toISOString(),
    reported: false,
    hidden: false
  };

  db.ratings.push(payload);
  renderTeachersTab();
  renderClassesTab();
}

function toScore(v) {
  const num = Number(v);
  if (!Number.isFinite(num)) return 1;
  return Math.max(1, Math.min(5, Math.round(num)));
}

function avgScore(rows) {
  if (!rows.length) return 0;
  const total = rows.reduce((sum, r) => sum + ((r.score_teaching + r.score_kindness + r.score_fairness + r.score_friendliness) / 4), 0);
  return total / rows.length;
}

function renderComments(rows) {
  const comments = rows.map((r) => r.comment).filter(Boolean).slice(-3);
  if (!comments.length) return "<p class='sub'>No comments yet.</p>";
  return `<ul class='small-list'>${comments.map((c) => `<li>${escape(c)}</li>`).join("")}</ul>`;
}

function lookupTeacher(id) {
  return db.teachers.find((t) => t.id === id);
}

function lookupStudent(id) {
  return db.students.find((s) => s.id === id);
}

function escape(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

init();
