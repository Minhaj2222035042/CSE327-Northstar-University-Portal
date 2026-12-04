
const express = require("express");
const router = express.Router();
const db = require("../config/db");

// Get available course sections from MySQL
router.get("/sections", async (req, res) => {
  try {
    const [sections] = await db.query(`
      SELECT
        cs.section_id AS id,
        c.course_code AS code,
        c.course_title AS title,
        cs.section_code AS section,
        cs.capacity,
        c.credit_hours AS credits,

        GREATEST(
          cs.capacity - COUNT(DISTINCT e.enrollment_id),
          0
        ) AS seats,

        COALESCE(
          GROUP_CONCAT(
            CONCAT(
              sm.day_of_week,
              ', ',
              TIME_FORMAT(sm.start_time, '%h:%i %p'),
              ' - ',
              TIME_FORMAT(sm.end_time, '%h:%i %p'),
              ' (',
              sm.room,
              ')'
            )
            ORDER BY sm.meeting_id
            SEPARATOR ' | '
          ),
          'Schedule TBA'
        ) AS schedule,

        'Faculty TBA' AS faculty

      FROM course_sections cs

      INNER JOIN courses c
        ON c.course_id = cs.course_id

      LEFT JOIN enrollments e
        ON e.section_id = cs.section_id
        AND e.status = 'ENROLLED'

      LEFT JOIN section_meetings sm
        ON sm.section_id = cs.section_id

      WHERE
        cs.status = 'OPEN'
        AND c.is_active = 1

      GROUP BY
        cs.section_id,
        c.course_code,
        c.course_title,
        cs.section_code,
        cs.capacity,
        c.credit_hours

      ORDER BY c.course_code, cs.section_code
    `);

    res.json({
      success: true,
      sections
    });

  } catch (error) {
    console.error("Course sections error:", error);

    res.status(500).json({
      success: false,
      message: "Could not load course sections."
    });
  }
});

module.exports = router;
