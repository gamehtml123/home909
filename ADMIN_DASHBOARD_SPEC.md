# home909 Admin Dashboard Extension (Glide + Airtable)

## 1) Updated Airtable Schema

## Core design notes
- Keep existing tables (Schools, Teachers, Classes, Students, Ratings) and add admin moderation/safety fields.
- Use Airtable linked records so Glide relation columns can expose drill-down screens.
- Use single source-of-truth booleans and numeric counters to support Glide visibility and moderation workflows.

### Table: Users (new, optional but recommended)
Use this if your Glide app has sign-in/auth and per-user permissions.

| Field | Type | Required | Notes |
|---|---|---:|---|
| id | Single line text | Yes | Unique user ID from Glide/Auth provider. |
| display_name | Single line text | Yes | Friendly name shown in admin logs/moderation actions. |
| email | Email | Recommended | Helps identify admin users securely. |
| is_admin | Checkbox (boolean) | Yes | `true` only for admin users; drives admin screen visibility. |
| is_active | Checkbox (boolean) | Recommended | Optional soft-ban switch for safety enforcement. |
| created_at | Created time | Auto | Audit field. |
| updated_at | Last modified time | Auto | Audit field. |

### Table: Ratings (extend existing)
Add moderation and safety controls to the current Ratings table.

| Field | Type | Required | Notes |
|---|---|---:|---|
| id | Single line text | Yes | Existing rating ID. |
| target_type | Single select (`Teacher`, `Student`, `Class`) | Yes | Needed for moderation context and analytics grouping. |
| target_teacher | Link to Teachers | Conditional | Fill when `target_type = Teacher`. |
| target_student | Link to Students | Conditional | Fill when `target_type = Student`. |
| target_class | Link to Classes | Conditional | Fill when `target_type = Class`. |
| school | Link to Schools | Recommended | For per-school analytics rollups. |
| score | Number (1-5) | Yes | Primary rating value. |
| comment | Long text | Optional | Can be hidden or globally disabled. |
| comment_length | Formula | Auto | `LEN({comment})` for length policy checks. |
| reported | Checkbox (boolean) | Yes | `true` if at least one report exists. |
| report_count | Number | Yes | Integer count of reports submitted. Default `0`. |
| hidden | Checkbox (boolean) | Yes | If `true`, exclude from user-facing lists. |
| moderated_by_admin | Checkbox (boolean) | Yes | Set `true` after admin review is complete. |
| moderation_status | Single select (`Pending`, `Reviewed`, `Hidden`, `Deleted`) | Recommended | Human-readable state for dashboard filters. |
| moderation_note | Long text | Optional | Internal note for why action was taken. |
| moderated_by | Link to Users | Optional | Admin who took action. |
| moderated_at | Date/Time | Optional | Timestamp for moderation actions. |
| created_at | Created time | Auto | Existing/standard audit field. |

### Table: Logs (new, optional but strongly recommended)
Audit trail for safety and governance.

| Field | Type | Required | Notes |
|---|---|---:|---|
| id | Single line text | Yes | Unique log/action ID. |
| action_type | Single select (`delete_rating`, `hide_comment`, `clear_report`, `mark_moderated`, `ban_user`, `archive_school`, `unarchive_school`, `update_safety_setting`) | Yes | Covers all admin operations. |
| target_id | Single line text | Yes | ID of affected record (rating/user/school/setting). |
| target_table | Single select (`Ratings`, `Users`, `Schools`, `Settings`) | Yes | Helps filtering logs. |
| performed_by | Link to Users | Recommended | Admin actor. |
| action_details | Long text | Optional | JSON/text payload with context. |
| timestamp | Date/Time | Yes | Action timestamp (default now). |

### Table: Settings (new)
Global safety controls for comments/reporting.

| Field | Type | Required | Notes |
|---|---|---:|---|
| id | Single line text | Yes | Use one row like `global_settings`. |
| comments_enabled | Checkbox (boolean) | Yes | Master toggle to allow/disable new comments. |
| max_comment_length | Number | Yes | Example default: `280`. |
| report_auto_hide_threshold | Number | Yes | Auto-hide when `report_count >= threshold`. |
| updated_by | Link to Users | Optional | Last admin who changed settings. |
| updated_at | Last modified time | Auto | Audit field. |

### Table: Schools (extend existing)

| Field | Type | Required | Notes |
|---|---|---:|---|
| id | Single line text | Yes | Existing school ID. |
| name | Single line text | Yes | Existing name. |
| is_archived | Checkbox (boolean) | Yes | Soft removal for School Management actions. |
| archived_at | Date/Time | Optional | Timestamp for archive action. |
| archived_by | Link to Users | Optional | Admin who archived school. |

---

## 2) Admin-only Glide Screen Layout

## Navigation structure (admin-only tab group)
Create a dedicated tab collection visible only to admins:
1. **Admin Home**
2. **Moderation Panel**
3. **School Management**
4. **Analytics & Rankings**
5. **Safety Controls**

Use a clean neutral theme: white background, gray text, blue accents, simple cards/tables, no emoji/icon clutter.

### Screen A: Admin Home
**Purpose:** high-level operational snapshot.

**Components:**
- Header: `Admin Dashboard`
- Summary card row (5 metrics):
  - Total schools
  - Total teachers
  - Total classes
  - Total ratings
  - Reported ratings count
- Optional quick links:
  - `Open Moderation Queue`
  - `Open Safety Controls`

**Data sources / computed metrics:**
- Counts from each table via Glide Rollup/Math columns.
- Reported count from Ratings filtered where `reported = true` and `hidden = false`.

### Screen B: Moderation Panel
**Purpose:** triage and resolve reported content.

**List source:** Ratings filtered where `reported = true` OR `report_count > 0`.

**List item fields shown:**
- Target entity (Teacher/Student/Class name)
- Score
- Comment preview
- report_count
- moderation_status
- created_at

**Detail screen actions (buttons):**
1. **Hide comment**
   - Set `hidden = true`
   - Set `moderation_status = Hidden`
   - Set `moderated_by_admin = true`
   - Set `moderated_by`, `moderated_at`
   - Insert Logs row: `hide_comment`
2. **Delete rating**
   - Delete row *or* set soft-delete flag if preferred
   - Insert Logs row: `delete_rating`
3. **Clear report**
   - Set `reported = false`
   - Set `report_count = 0`
   - If retained, set `moderation_status = Reviewed`
   - Insert Logs row: `clear_report`
4. **Mark as moderated**
   - Set `moderated_by_admin = true`
   - Set `moderation_status = Reviewed`
   - Set `moderated_by`, `moderated_at`
   - Insert Logs row: `mark_moderated`

### Screen C: School Management
**Purpose:** manage school inventory and drill into entities.

**List source:** Schools where `is_archived = false` (default view).

**List columns:**
- School name
- Teacher count
- Class count
- Student count
- Average score

**Detail/drill-down sections:**
- Teachers in school
- Classes in school
- Recent ratings for school

**Actions:**
- **Archive school**: set `is_archived = true`, set `archived_at/by`, log `archive_school`
- **Unarchive school** (admin-only secondary view): reverse and log `unarchive_school`

### Screen D: Analytics & Rankings
**Purpose:** identify quality leaders and risk areas.

**Panels:**
1. **Top-rated teachers** (descending avg score, min ratings filter)
2. **Top-rated students** (descending avg score, min ratings filter)
3. **Lowest-rated entities** (ascending avg score; internal use only)
4. **Average score per school**

**Recommended controls:**
- Date range selector (last 30/90 days/all time)
- Minimum ratings threshold (e.g., at least 5 ratings)

### Screen E: Safety Controls
**Purpose:** centralized safety policy management.

**Controls bound to Settings table:**
- Toggle: `comments_enabled`
- Numeric input: `max_comment_length`
- Numeric input: `report_auto_hide_threshold`

**Supplementary widgets:**
- Preview text showing active policy values.
- Counter of ratings currently auto-hidden by threshold rule.
- `Save` action that writes log entry `update_safety_setting`.

---

## 3) Visibility Logic Rules (Glide)

## App-level access model
- Create user profile row match (by email or user ID) in `Users`.
- Admin privilege is `Users.is_admin = true`.

## Rules to implement
1. **Admin tab visibility**
   - Condition: `Signed-in user -> is_admin is true`
   - If false: hide all admin tabs/screens.

2. **Admin actions (buttons) visibility**
   - For `Hide`, `Delete`, `Clear report`, `Mark moderated`, `Archive school`, `Safety update` buttons:
   - Condition: `is_admin = true`.

3. **Non-admin content filtering**
   - User-facing rating lists must filter out:
     - `hidden = true`
     - optionally `moderation_status = Deleted` / deleted rows

4. **Comment creation visibility**
   - Show comment input only when `Settings.comments_enabled = true`.

5. **Comment length enforcement**
   - Before submit, check `LEN(comment_input) <= Settings.max_comment_length`.
   - Show validation error if exceeded.

6. **Auto-hide rule**
   - Computed boolean on Ratings: `should_auto_hide = report_count >= Settings.report_auto_hide_threshold`
   - Automation/action updates `hidden = true` when `should_auto_hide = true`.

7. **Internal analytics visibility**
   - Lowest-rated sections visible only when `is_admin = true`.

---

## 4) Moderation Workflow (Step-by-step)

1. **User submits report**
   - On report action for a rating:
     - increment `report_count`
     - set `reported = true`

2. **System evaluates auto-hide threshold**
   - If `report_count >= report_auto_hide_threshold`:
     - set `hidden = true`
     - set `moderation_status = Hidden` (or `Pending` + hidden flag)
     - write Logs entry with action type `hide_comment` and reason `auto-threshold`

3. **Admin opens Moderation Panel**
   - Queue shows ratings where `reported = true` or `report_count > 0`.
   - Admin reviews target, score trend, and comment text.

4. **Admin decides outcome**
   - **Hide comment** for toxicity/spam.
   - **Delete rating** for severe abuse/fraud.
   - **Clear report** when report is invalid.
   - **Mark as moderated** when reviewed and no additional action needed.

5. **System records moderation metadata**
   - Set `moderated_by_admin = true`
   - Set `moderated_by`, `moderated_at`
   - Update `moderation_status`
   - Insert Logs row with `action_type`, `target_id`, `performed_by`, `timestamp`

6. **Post-moderation visibility update**
   - Hidden/deleted ratings excluded from public lists.
   - Reviewed/cleared ratings can reappear if `hidden = false`.

7. **Safety governance loop**
   - Admin checks Analytics & Rankings for abnormal patterns.
   - Adjusts Safety Controls (`comments_enabled`, thresholds, max length).
   - All policy changes logged in Logs table.

---

## Glide Computed Columns Checklist

To support dashboard behavior, add these computed columns in Glide/Airtable sync:
- `avg_score_teacher`, `avg_score_student`, `avg_score_school` (rollups)
- `rating_count_teacher`, `rating_count_student` (counts)
- `ranking_teacher`, `ranking_student` (row index after sorted query)
- `is_reported_queue_item` = `reported OR report_count > 0`
- `should_auto_hide` = `report_count >= report_auto_hide_threshold`
- `is_visible_public` = `NOT hidden`

This gives you deterministic filters for admin moderation and public-safe display.
