
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const db = require("./config/db");

const app = express();

app.use(cors());
app.use(express.json());

// 1. Test backend and MySQL connection
app.get("/api/health", async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT DATABASE() AS database_name"
    );

    res.json({
      success: true,
      message: "MySQL connected successfully!",
      database: rows[0].database_name,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// 2. Get all available course sections
app.get("/api/sections", async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT
        v.*,
        c.credits
      FROM v_section_enrollment v
      JOIN courses c
        ON c.course_code = v.course_code
      WHERE v.is_active = 1
    `);

    res.json({
      success: true,
      sections: rows,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// 3. Register a student in selected sections
app.post("/api/registrations", async (req, res) => {
  const { studentId, sectionIds } = req.body;

  if (
    !studentId ||
    !Array.isArray(sectionIds) ||
    sectionIds.length === 0
  ) {
    return res.status(400).json({
      success: false,
      message: "Student ID and at least one section are required.",
    });
  }

  const uniqueSectionIds = [...new Set(sectionIds)].sort();

  let connection;

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    // Check whether the student exists
    const [students] = await connection.query(
      "SELECT student_id FROM students WHERE student_id = ?",
      [studentId]
    );

    if (students.length === 0) {
      throw new Error("Student not found.");
    }

    // Validate and insert each selected section
    for (const sectionId of uniqueSectionIds) {
      const [sections] = await connection.query(
        `SELECT section_id, capacity, is_active
         FROM sections
         WHERE section_id = ?
         FOR UPDATE`,
        [sectionId]
      );

      if (sections.length === 0 || !sections[0].is_active) {
        throw new Error(`Section ${sectionId} is unavailable.`);
      }

      const [existing] = await connection.query(
        `SELECT enrollment_id
         FROM enrollments
         WHERE student_id = ? AND section_id = ?`,
        [studentId, sectionId]
      );

      if (existing.length > 0) {
        throw new Error(`You are already enrolled in ${sectionId}.`);
      }

      const [counts] = await connection.query(
        `SELECT COUNT(*) AS total
         FROM enrollments
         WHERE section_id = ?`,
        [sectionId]
      );

      if (
        Number(counts[0].total) >=
        Number(sections[0].capacity)
      ) {
        throw new Error(`Section ${sectionId} is full.`);
      }

      await connection.query(
        `INSERT INTO enrollments (student_id, section_id)
         VALUES (?, ?)`,
        [studentId, sectionId]
      );
    }

    await connection.commit();

    res.json({
      success: true,
      message: "Registration saved successfully!",
      registeredSections: uniqueSectionIds,
    });

  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

    res.status(400).json({
      success: false,
      message: error.message,
    });

  } finally {
    if (connection) {
      connection.release();
    }
  }
});

// 4. Start the backend server
const PORT = process.env.PORT || 4000;

app.listen(PORT, () => {
  console.log(`Backend running at http://localhost:${PORT}`);
});
