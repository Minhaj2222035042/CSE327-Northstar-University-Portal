# Explainable Course Advisor

The Student Course Advisor on both platforms uses a read-only snapshot of the authenticated student's published academic history and enrollments, active catalog, section capacity, timetable and configured prerequisite data. Draft grades do not affect eligibility. The existing Admin what-if planner remains available in the web workspace.

The advisor excludes passed courses and duplicate enrollments. It checks configured prerequisite codes against published passes and evaluates active sections for seats, academic locking and timetable conflicts using the same overlapping-meeting logic as registration. A voluntary planning credit budget applies to new credits in the suggestion. The codebase currently defines no institutional credit limit, registration calendar or degree audit. A previous failed attempt is flagged for retake-policy confirmation when other checks allow it.

| Status | Meaning |
| --- | --- |
| Eligible | All configured prerequisites met, a selectable semester and an open compatible section, with the course fitting the optional budget |
| Conditional | Available evidence leaves a prerequisite, time, semester, credit or retake question open |
| Ineligible | A hard check failed. Course-level rejection messages and section-level reasons identify the constraint. |

Eligible options rank by the number of active courses for which they satisfy a recorded prerequisite, then by the best compatible section's remaining seats, then by course code. There are no scoring weights. The schedule builder walks eligible courses in rank order and picks the highest-seat section compatible with courses already in the suggestion. It skips a course when the voluntary budget would be exceeded or all its sections conflict with that suggestion. The returned credit total is for this single suggested schedule.

An automatically selected semester requires exactly one populated active offering term. With multiple terms, the user picks one. When prerequisite records are blank, the course stays conditional because the schema has no explicit marker for a reviewed course with zero prerequisites. Start-only or absent meeting times trigger a schedule caveat. Current offerings are based on active rows because a dated academic term calendar is unavailable. Recorded prerequisite edges indicate future courses they help unlock, with each future course's other conditions still applying. No degree requirements or prerequisite relationships were added in Phase 4.

Course results include IDs, codes, titles, credits, prerequisites and their status, available sections, all evaluated sections, eligibility, rank where applicable, reasons and rejection reasons. The registration flow rereads the selected section and submits through the standard backend transaction after the Student confirms on Android. Seats and eligibility are revalidated at submission time.
