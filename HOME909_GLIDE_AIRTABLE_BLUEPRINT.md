# home909 — Glide + Airtable Build Blueprint

## 1) Airtable Table Schemas

## Design principles
- Keep data normalized with clear linked records.
- Support anonymous ratings by never storing rater identity in the `Ratings` table.
- Keep moderation-ready fields so admins can triage inappropriate comments later.

---

### Table: Schools

| Field | Type | Required | Notes |
|---|---|---:|---|
| id | Single line text | Yes | Unique ID (e.g., `SCH-0001`) or Airtable record ID mirrored in Glide. |
| school_name | Single line text | Yes | Display name shown on Home screen. |
| created_at | Created time | Auto | Optional audit metadata. |

**Relations**
- `Schools` (1) → (Many) `Teachers`
- `Schools` (1) → (Many) `Classes`

---

### Table: Teachers

| Field | Type | Required | Notes |
|---|---|---:|---|
| id | Single line text | Yes | Unique teacher ID. |
| teacher_name | Single line text | Yes | Teacher display name. |
| school | Link to `Schools` | Yes | Each teacher belongs to one school. |
| ratings | Link to `Ratings` (inverse) | Auto | Backlink from ratings linked to this teacher. |
| avg_score | Rollup/Formula | Auto | Average overall score across teacher ratings. |
| rating_count | Count | Auto | Number of ratings for ranking confidence. |
| created_at | Created time | Auto | Optional audit field. |

**`avg_score` recommendation (Airtable)**
- Create an `overall_score` formula in `Ratings` first.
- Roll up `Ratings.overall_score` into `Teachers.avg_score` using `AVERAGE(values)`.

---

### Table: Classes

| Field | Type | Required | Notes |
|---|---|---:|---|
| id | Single line text | Yes | Unique class ID. |
| class_name | Single line text | Yes | Example: `Math 3A`. |
| school | Link to `Schools` | Yes | Class belongs to one school. |
| students | Link to `Students` (inverse) | Auto | Backlink list of classmates. |
| created_at | Created time | Auto | Optional audit field. |

**Relations**
- `Classes` (1) → (Many) `Students`

---

### Table: Students

| Field | Type | Required | Notes |
|---|---|---:|---|
| id | Single line text | Yes | Unique student ID (non-sensitive display ID). |
| student_name | Single line text | Yes | Student display name in class roster. |
| class | Link to `Classes` | Yes | Student belongs to one class. |
| ratings | Link to `Ratings` (inverse) | Auto | Backlink from student ratings. |
| avg_score | Rollup/Formula | Auto | Average overall score from student ratings. |
| rating_count | Count | Auto | Number of ratings received. |
| created_at | Created time | Auto | Optional audit field. |

**`avg_score` recommendation**
- Roll up `Ratings.overall_score` where `target_type = Student` (or ensure only student-linked ratings are connected to student rows).

---

### Table: Ratings

| Field | Type | Required | Notes |
|---|---|---:|---|
| id | Single line text | Yes | Unique rating ID. |
| target_type | Single select (`Teacher`, `Student`) | Yes | Determines target relation. |
| teacher | Link to `Teachers` | Conditional | Fill only when `target_type = Teacher`. |
| student | Link to `Students` | Conditional | Fill only when `target_type = Student`. |
| score_teaching | Number (1–5) | Yes | Use integer validation in Glide form. |
| score_kindness | Number (1–5) | Yes | Integer 1–5. |
| score_fairness | Number (1–5) | Yes | Integer 1–5. |
| score_friendliness | Number (1–5) | Yes | Integer 1–5. |
| overall_score | Formula | Auto | `ROUND(( {score_teaching}+{score_kindness}+{score_fairness}+{score_friendliness} )/4, 2)` |
| comment | Long text | Optional | Constructive comment only; optional field. |
| comment_length | Formula | Auto | `LEN({comment})` for max-length validation checks. |
| anonymous | Checkbox (boolean) | Yes | Default `true` in Glide form and hidden from users. |
| created_at | Created time | Auto | Timestamp of submission. |
| reported | Checkbox (boolean) | Optional | Moderation-ready report flag. |
| report_count | Number | Optional | Count reports if you add report workflow later. |
| hidden | Checkbox (boolean) | Optional | Hide toxic rating from public screens. |

### Privacy rule implementation
- Do **not** include any `rated_by_user`, `email`, or profile link in this table.
- In Glide, avoid any component showing record creator metadata.

---

## 2) Glide Screen Structure (Screens + Components)

## App type
- Glide **Web App** layout (desktop + mobile responsive).

## Navigation map
1. **Home (Schools)**
2. **School Detail** (tabs/sections for Teachers + Classes)
3. **Teacher Detail**
4. **Class Detail**
5. **Student Detail**
6. **Create Screens** (Add School / Add Class / Add Student)
7. **Rating Forms** (Teacher Rating Form / Student Rating Form)

---

### Screen 1: Home — Schools List
**Source:** `Schools`

**Components**
- Header: `home909`
- Search bar (school name)
- Collection/List of schools (`school_name`)
- Action button: `+ Create School`

**Row tap action**
- Opens **School Detail**.

---

### Screen 2: School Detail
**Source:** Selected `Schools` row

**Components**
- Title: `school_name`
- Inline tabs/sections:
  - **Teachers** section (relation list from Teachers where school = current school)
  - **Classes** section (relation list from Classes where school = current school)
- Action button in Classes section: `+ Add Class`

---

### Screen 3: Teachers List / Teacher Detail
You can do this either as a section inside School Detail or a dedicated screen.

#### Teachers list components
- Collection of teachers in selected school
- Fields shown:
  - `teacher_name`
  - `avg_score` (display as number or rating component)
  - `rating_count` (small subtitle)

#### Teacher detail components
- Teacher name
- Average score card
- Recent comments list (optional, filtered to `hidden = false`)
- Primary CTA button: **Give Rating**
  - Opens **Teacher Rating Form**

---

### Screen 4: Classes List / Class Detail
#### Classes list components
- Collection of classes for selected school
- Button: **Add Class**

#### Class detail components
- Class title
- Students collection (students where class = current class)
- Button: **Add Student**

---

### Screen 5: Student Detail
**Components**
- Student name
- Average score + rating count
- Optional recent comments (hidden moderation items excluded)
- Primary CTA button: **Give Rating**
  - Opens **Student Rating Form**

---

### Screen 6: Rating Forms

#### A) Teacher Rating Form
- Target table: `Ratings`
- Pre-filled/hidden:
  - `target_type = Teacher`
  - `teacher = current teacher`
  - `anonymous = true`
- User inputs:
  - `score_teaching` (1–5)
  - `score_kindness` (1–5)
  - `score_fairness` (1–5)
  - `score_friendliness` (1–5)
  - `comment` (optional)

#### B) Student Rating Form
- Target table: `Ratings`
- Pre-filled/hidden:
  - `target_type = Student`
  - `student = current student`
  - `anonymous = true`
- Same score/comment fields as teacher form.

---

## 3) Computed Column Logic (Glide + Airtable)

## In Airtable
1. `Ratings.overall_score`
```text
ROUND(( {score_teaching}+{score_kindness}+{score_fairness}+{score_friendliness} )/4, 2)
```
2. `Ratings.comment_length`
```text
LEN({comment})
```
3. `Teachers.avg_score`
- Rollup of linked `Ratings.overall_score` with `AVERAGE(values)`.
4. `Students.avg_score`
- Rollup of linked `Ratings.overall_score` with `AVERAGE(values)`.
5. `Teachers.rating_count`, `Students.rating_count`
- Count linked ratings.

## In Glide (recommended computed columns)
1. **Relation columns**
- `School -> Teachers`
- `School -> Classes`
- `Class -> Students`
- `Teacher -> Ratings`
- `Student -> Ratings`

2. **Rollups/Math**
- `Teacher Average` = average of related ratings’ `overall_score`
- `Student Average` = average of related ratings’ `overall_score`

3. **Visibility booleans**
- `is_teacher_rating` = `target_type is Teacher`
- `is_student_rating` = `target_type is Student`
- `is_visible_comment` = `hidden is not true`

4. **Validation helper**
- `is_comment_too_long` = `comment_length > MAX_COMMENT_LENGTH`
  - (Set `MAX_COMMENT_LENGTH` via a Glide constant/single-value table, e.g., 280)

---

## 4) Step-by-step Build Instructions for Glide

## Phase A — Airtable setup
1. Create base `home909`.
2. Create tables: `Schools`, `Teachers`, `Classes`, `Students`, `Ratings`.
3. Add fields exactly as listed in schema section.
4. Set linked records:
   - Teachers.school → Schools
   - Classes.school → Schools
   - Students.class → Classes
   - Ratings.teacher → Teachers
   - Ratings.student → Students
5. Add formulas/rollups (`overall_score`, `avg_score`, `rating_count`, `comment_length`).
6. Seed test data:
   - 2–3 schools
   - 2 teachers per school
   - 2 classes per school
   - 5 students per class
   - sample ratings for both teacher and student targets

## Phase B — Glide connection
1. Create new Glide app → choose **Web App**.
2. Connect Glide to Airtable base `home909`.
3. Verify all tables imported and relationship columns appear.
4. In Glide Data Editor, add missing relation columns if Airtable backlinks are not enough.

## Phase C — Build screens
1. **Home tab**
   - Source: `Schools`
   - Add search + list + `Create School` action.
2. **School detail**
   - Add teachers collection and classes collection.
   - Add `Add Class` button.
3. **Teacher detail**
   - Show avg + count.
   - Add `Give Rating` button linking to Teacher Rating Form.
4. **Class detail**
   - Show students list.
   - Add `Add Student` button.
5. **Student detail**
   - Show avg + count.
   - Add `Give Rating` button linking to Student Rating Form.

## Phase D — Configure rating forms
1. Create **Teacher Rating Form** action:
   - Target table: `Ratings`.
   - Hidden preset values:
     - `target_type = Teacher`
     - `teacher = current row`
     - `anonymous = true`
   - Inputs: 4 score fields + optional comment.
2. Create **Student Rating Form** action similarly with `target_type = Student` and `student = current row`.
3. Add numeric validation hints (`1–5`) for each score field.
4. Keep anonymous field hidden from UI (default true).

## Phase E — Privacy & safety rules
1. Do not add profile/user columns to `Ratings`.
2. In all collections, hide record creator and timestamps unless needed.
3. Filter comment display to exclude `hidden = true`.
4. Keep comments optional (not required in forms).
5. (Optional moderation-ready)
   - Add `reported`, `report_count`, `hidden` controls to internal moderation views later.

## Phase F — UX polish (student-friendly)
1. Use clean card/list layout.
2. Add positive microcopy near comment fields:
   - “Share respectful, constructive feedback.”
3. Use emojis sparingly in student-facing UI (e.g., ⭐ for rating context).
4. Keep language simple and encouraging.

## Recommended launch checklist
- [ ] Schools can be created and opened.
- [ ] Classes can be added within a school.
- [ ] Students can be added within a class.
- [ ] Teacher ratings save correctly and update averages.
- [ ] Student ratings save correctly and update averages.
- [ ] No rater identity appears anywhere in app views.
- [ ] Optional comments work and long/abusive comments can be moderated later.

