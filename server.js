const express = require("express");
const mysql = require("mysql2");
const crypto = require("crypto");

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(__dirname));

// MySQL Connection
const db = mysql.createConnection({
    host: "localhost",
    user: "exam_user",
    password: "Exam@12345",
    database: "online_exam"
});

db.connect((err) => {
    if (err) {
        console.log("Database connection failed:", err);
    } else {
        console.log("MySQL Connected Successfully!");
    }
});

// Database helper
function queryDatabase(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.query(sql, params, (err, result) => {
            if (err) reject(err);
            else resolve(result);
        });
    });
}

// Home Page
app.get("/", (req, res) => {
    res.sendFile(__dirname + "/index.html");
});

// Student Login
app.post("/login", (req, res) => {
    const { name, password } = req.body;

    const sql = "SELECT id, name, email FROM students WHERE name = ? AND password = ?";

    db.query(sql, [name, password], (err, result) => {
        if (err) {
            console.log(err);
            return res.status(500).json({ message: "Database error" });
        }

        if (result.length === 0) {
            return res.status(401).json({ message: "Invalid name or password" });
        }

        res.json({
            success: true,
            message: "Login successful",
            student: result[0]
        });
    });
});

// Student: Get Questions From Database
app.get("/api/exams/:id/questions", async (req, res) => {
    try {
        const examId = Number(req.params.id);

        if (!Number.isInteger(examId) || examId < 1) {
            return res.status(400).json({ message: "Invalid exam ID" });
        }

        const questions = await queryDatabase(
           `SELECT id, question_text, option_a, option_b,
       option_c, option_d, correct_answer
             FROM questions
             WHERE exam_id = ?
             ORDER BY id`,
            [examId]
        );

        res.json(questions);
    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Questions could not be loaded" });
    }
});

// Save Exam Result
app.post("/save-result", async (req, res) => {
    try {
        const {
            student_id,
            exam_id,
            total_questions,
            correct_answers
        } = req.body;

        const studentId = Number(student_id);
        const examId = Number(exam_id);
        const total = Number(total_questions);
        const correct = Number(correct_answers);

        if (
            !Number.isInteger(studentId) || studentId < 1 ||
            !Number.isInteger(examId) || examId < 1 ||
            !Number.isInteger(total) || total < 1 ||
            !Number.isInteger(correct) || correct < 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid result information"
            });
        }

        const questions = await queryDatabase(
            "SELECT COUNT(*) AS total FROM questions WHERE exam_id = ?",
            [examId]
        );

        const actualTotal = Number(questions[0].total);

        if (actualTotal !== total || correct > actualTotal) {
            return res.status(400).json({
                success: false,
                message: "Invalid question count or score"
            });
        }

        const students = await queryDatabase(
            "SELECT id FROM students WHERE id = ?",
            [studentId]
        );

        if (students.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Student not found"
            });
        }

        const score = correct;
        const percentage = (correct / actualTotal) * 100;

        const result = await queryDatabase(
            `INSERT INTO results
            (student_id, exam_id, total_questions,
             correct_answers, score, percentage)
            VALUES (?, ?, ?, ?, ?, ?)`,
            [studentId, examId, actualTotal, correct, score, percentage]
        );

        res.json({
            success: true,
            message: "Result saved successfully",
            result_id: result.insertId,
            score,
            percentage
        });

    } catch (err) {
        console.log(err);
        res.status(500).json({
            success: false,
            message: "Result could not be saved"
        });
    }
});

// ================= ADMIN PANEL =================

const adminTokens = new Set();

// Admin Login
app.post("/admin/login", (req, res) => {
    const { username, password } = req.body;

    if (username !== "admin" || password !== "Admin@123") {
        return res.status(401).json({
            success: false,
            message: "Invalid admin username or password"
        });
    }

    const token = crypto.randomBytes(24).toString("hex");
    adminTokens.add(token);

    res.json({
        success: true,
        message: "Admin login successful",
        token
    });
});

// Admin Authentication
function verifyAdmin(req, res, next) {
    const token = (req.headers.authorization || "")
        .replace(/^Bearer\s+/i, "");

    if (!token || !adminTokens.has(token)) {
        return res.status(401).json({
            success: false,
            message: "Admin authentication required"
        });
    }

    req.adminToken = token;
    next();
}

// Admin Overview
app.get("/api/admin/overview", verifyAdmin, async (req, res) => {
    try {
        const students = await queryDatabase(
            "SELECT COUNT(*) AS total FROM students"
        );
        const exams = await queryDatabase(
            "SELECT COUNT(*) AS total FROM exams"
        );
        const questions = await queryDatabase(
            "SELECT COUNT(*) AS total FROM questions"
        );
        const results = await queryDatabase(
            "SELECT COUNT(*) AS total FROM results"
        );

        res.json({
            students: students[0].total,
            exams: exams[0].total,
            questions: questions[0].total,
            results: results[0].total
        });
    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Dashboard data error" });
    }
});

// View Students
app.get("/api/admin/students", verifyAdmin, async (req, res) => {
    try {
        const data = await queryDatabase(
            "SELECT id, name, email, created_at FROM students"
        );
        res.json(data);
    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Students data error" });
    }
});

// View Exams
app.get("/api/admin/exams", verifyAdmin, async (req, res) => {
    try {
        const data = await queryDatabase(
            "SELECT id, exam_name, duration, total_questions, created_at FROM exams"
        );
        res.json(data);
    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Exams data error" });
    }
});

// View Questions
app.get("/api/admin/questions", verifyAdmin, async (req, res) => {
    try {
        const data = await queryDatabase(
            "SELECT * FROM questions ORDER BY id"
        );
        res.json(data);
    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Questions data error" });
    }
});

// Add New Question
app.post("/api/admin/questions", verifyAdmin, async (req, res) => {
    try {
        const {
            exam_id,
            question_text,
            option_a,
            option_b,
            option_c,
            option_d,
            correct_answer
        } = req.body;

        const examId = Number(exam_id);
        const answer = String(correct_answer || "").toLowerCase();

        if (
            !Number.isInteger(examId) || examId < 1 ||
            !question_text?.trim() ||
            !option_a?.trim() ||
            !option_b?.trim() ||
            !option_c?.trim() ||
            !option_d?.trim() ||
            !["a", "b", "c", "d"].includes(answer)
        ) {
            return res.status(400).json({
                success: false,
                message: "Please fill all question details correctly"
            });
        }

        const exams = await queryDatabase(
            "SELECT id FROM exams WHERE id = ?",
            [examId]
        );

        if (exams.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Exam not found"
            });
        }

        const result = await queryDatabase(
            `INSERT INTO questions
            (exam_id, question_text, option_a, option_b,
             option_c, option_d, correct_answer)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                examId,
                question_text.trim(),
                option_a.trim(),
                option_b.trim(),
                option_c.trim(),
                option_d.trim(),
                answer
            ]
        );

        await queryDatabase(
            `UPDATE exams
             SET total_questions = (
                 SELECT COUNT(*) FROM questions WHERE exam_id = ?
             )
             WHERE id = ?`,
            [examId, examId]
        );

        res.json({
            success: true,
            message: "Question added successfully",
            question_id: result.insertId
        });

    } catch (err) {
        console.log(err);
        res.status(500).json({
            success: false,
            message: "Question could not be saved"
        });
    }
});

// Edit Question
app.put("/api/admin/questions/:id", verifyAdmin, async (req, res) => {
    try {
        const questionId = Number(req.params.id);

        const {
            exam_id,
            question_text,
            option_a,
            option_b,
            option_c,
            option_d,
            correct_answer
        } = req.body;

        const examId = Number(exam_id);
        const answer = String(correct_answer || "").toLowerCase();

        if (
            !Number.isInteger(questionId) || questionId < 1 ||
            !Number.isInteger(examId) || examId < 1 ||
            !question_text?.trim() ||
            !option_a?.trim() ||
            !option_b?.trim() ||
            !option_c?.trim() ||
            !option_d?.trim() ||
            !["a", "b", "c", "d"].includes(answer)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid question details"
            });
        }

        const oldQuestion = await queryDatabase(
            "SELECT exam_id FROM questions WHERE id = ?",
            [questionId]
        );

        if (oldQuestion.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Question not found"
            });
        }

        await queryDatabase(
            `UPDATE questions
             SET exam_id = ?, question_text = ?,
                 option_a = ?, option_b = ?,
                 option_c = ?, option_d = ?,
                 correct_answer = ?
             WHERE id = ?`,
            [
                examId,
                question_text.trim(),
                option_a.trim(),
                option_b.trim(),
                option_c.trim(),
                option_d.trim(),
                answer,
                questionId
            ]
        );

        const oldExamId = oldQuestion[0].exam_id;

        await queryDatabase(
            `UPDATE exams
             SET total_questions = (
                 SELECT COUNT(*) FROM questions WHERE exam_id = ?
             )
             WHERE id = ?`,
            [oldExamId, oldExamId]
        );

        await queryDatabase(
            `UPDATE exams
             SET total_questions = (
                 SELECT COUNT(*) FROM questions WHERE exam_id = ?
             )
             WHERE id = ?`,
            [examId, examId]
        );

        res.json({
            success: true,
            message: "Question updated successfully"
        });

    } catch (err) {
        console.log(err);
        res.status(500).json({
            success: false,
            message: "Question could not be updated"
        });
    }
});

// Delete Question
app.delete("/api/admin/questions/:id", verifyAdmin, async (req, res) => {
    try {
        const questionId = Number(req.params.id);

        if (!Number.isInteger(questionId) || questionId < 1) {
            return res.status(400).json({ message: "Invalid question ID" });
        }

        const oldQuestion = await queryDatabase(
            "SELECT exam_id FROM questions WHERE id = ?",
            [questionId]
        );

        if (oldQuestion.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Question not found"
            });
        }

        const examId = oldQuestion[0].exam_id;

        await queryDatabase(
            "DELETE FROM questions WHERE id = ?",
            [questionId]
        );

        await queryDatabase(
            `UPDATE exams
             SET total_questions = (
                 SELECT COUNT(*) FROM questions WHERE exam_id = ?
             )
             WHERE id = ?`,
            [examId, examId]
        );

        res.json({
            success: true,
            message: "Question deleted successfully"
        });

    } catch (err) {
        console.log(err);
        res.status(500).json({
            success: false,
            message: "Question could not be deleted. It may have saved answers."
        });
    }
});

// View Results
app.get("/api/admin/results", verifyAdmin, async (req, res) => {
    try {
        const data = await queryDatabase(`
            SELECT
                results.id,
                students.name AS student_name,
                exams.exam_name,
                results.total_questions,
                results.correct_answers,
                results.score,
                results.percentage,
                results.exam_date
            FROM results
            JOIN students ON results.student_id = students.id
            JOIN exams ON results.exam_id = exams.id
            ORDER BY results.id DESC
        `);

        res.json(data);
    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Results data error" });
    }
});

// Admin Logout
app.post("/admin/logout", verifyAdmin, (req, res) => {
    adminTokens.delete(req.adminToken);
    res.json({ success: true, message: "Admin logged out" });
});

// ================= END ADMIN PANEL =================

// Start Server
app.listen(3000, () => {
    console.log("Server running on http://localhost:3000");
});