const express = require('express');
const { getDb, toPlainList, toPlain } = require('../db/database');
const { asyncHandler } = require('../middleware/errorHandler');
const { authenticate } = require('../middleware/auth');
const { calculateAttendancePercentage, computeGrade } = require('../utils/academic');

const router = express.Router();
router.use(authenticate);

function getTodayName() {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return days[new Date().getDay()];
}

router.get(
  '/summary',
  asyncHandler(async (req, res) => {
    const db = getDb();
    const user = req.user;
    const todayName = getTodayName();

    if (user.role === 'student') {
      const subjectAttendance = toPlainList(
        db
          .prepare(
            `SELECT s.id, s.code, s.name,
                    COUNT(a.id) AS total,
                    COALESCE(SUM(CASE WHEN a.status IN ('Present', 'Late') THEN 1 ELSE 0 END), 0) AS attended
             FROM subjects s
             LEFT JOIN attendance_records a ON a.subject_id = s.id AND a.student_id = ?
             WHERE s.course_id = ? AND s.semester = ?
             GROUP BY s.id
             ORDER BY s.code ASC`
          )
          .all(user.id, user.course_id, user.semester)
      ).map((r) => ({
        subject: r.code,
        subjectName: r.name,
        percentage: calculateAttendancePercentage(r.attended, r.total),
        attended: r.attended,
        total: r.total,
      }));

      const totalAtt = subjectAttendance.reduce((a, b) => a + b.total, 0);
      const attendedAtt = subjectAttendance.reduce((a, b) => a + b.attended, 0);
      const overallAttendance = calculateAttendancePercentage(attendedAtt, totalAtt);

      const feeAgg = toPlain(
        db
          .prepare(
            `SELECT COALESCE(SUM(amount_due), 0) AS total_due,
                    COALESCE(SUM(amount_paid), 0) AS total_paid
             FROM fee_records WHERE student_id = ?`
          )
          .get(user.id)
      );
      const feeBalance = Math.max(0, feeAgg.total_due - feeAgg.total_paid);

      const pendingAssignments = toPlainList(
        db
          .prepare(
            `SELECT a.id, a.title, a.due_date, s.code AS subject_code
             FROM assignments a
             JOIN subjects s ON a.subject_id = s.id
             LEFT JOIN assignment_submissions sub ON sub.assignment_id = a.id AND sub.student_id = ?
             WHERE s.course_id = ? AND s.semester = ? AND sub.id IS NULL
             ORDER BY a.due_date ASC`
          )
          .all(user.id, user.course_id, user.semester)
      );

      const marksRows = toPlainList(
        db
          .prepare(
            `SELECT m.marks_obtained, e.max_marks
             FROM exam_marks m JOIN exams e ON m.exam_id = e.id
             WHERE m.student_id = ?`
          )
          .all(user.id)
      );
      const totalObt = marksRows.reduce((a, b) => a + b.marks_obtained, 0);
      const totalMax = marksRows.reduce((a, b) => a + b.max_marks, 0);
      const avgScore = totalMax > 0 ? computeGrade(totalObt, totalMax).percentage : 0;

      const todayClasses = toPlainList(
        db
          .prepare(
            `SELECT t.start_time, t.end_time, t.room, s.code AS subject_code, s.name AS subject_name, u.full_name AS faculty_name
             FROM timetable_slots t
             JOIN subjects s ON t.subject_id = s.id
             JOIN users u ON t.faculty_id = u.id
             WHERE t.course_id = ? AND t.semester = ? AND t.day_of_week = ?
             ORDER BY t.start_time ASC`
          )
          .all(user.course_id, user.semester, todayName)
      );

      return res.json({
        role: 'student',
        kpis: {
          overallAttendance,
          belowThresholdSubjects: subjectAttendance.filter((s) => s.total > 0 && s.percentage < 75).length,
          pendingAssignments: pendingAssignments.length,
          feeBalance,
          avgExamScore: avgScore,
        },
        charts: {
          attendanceBySubject: subjectAttendance,
          feeBreakdown: [
            { name: 'Paid', value: feeAgg.total_paid },
            { name: 'Pending', value: feeBalance },
          ],
        },
        pendingAssignments: pendingAssignments.slice(0, 5),
        todayClasses,
        todayName,
      });
    }

    if (user.role === 'faculty') {
      const assignedSubjects = toPlainList(
        db
          .prepare(
            `SELECT s.id, s.code, s.name,
                    (SELECT COUNT(*) FROM users st WHERE st.role='student' AND st.course_id = s.course_id AND st.semester = s.semester AND st.is_active=1) AS enrolled,
                    (SELECT COUNT(*) FROM attendance_records a WHERE a.subject_id = s.id) AS total_att,
                    (SELECT COALESCE(SUM(CASE WHEN a.status IN ('Present','Late') THEN 1 ELSE 0 END), 0) FROM attendance_records a WHERE a.subject_id = s.id) AS present_att
             FROM subjects s
             WHERE s.faculty_id = ?
             ORDER BY s.code ASC`
          )
          .all(user.id)
      ).map((s) => ({
        subject: s.code,
        name: s.name,
        enrolled: s.enrolled,
        percentage: calculateAttendancePercentage(s.present_att, s.total_att),
      }));

      const ungradedCount = toPlain(
        db
          .prepare(
            `SELECT COUNT(*) AS cnt
             FROM assignment_submissions sub
             JOIN assignments a ON sub.assignment_id = a.id
             JOIN subjects s ON a.subject_id = s.id
             WHERE s.faculty_id = ? AND sub.status != 'Graded'`
          )
          .get(user.id)
      ).cnt;

      const atRiskRows = toPlainList(
        db
          .prepare(
            `SELECT u.id AS student_id, u.reg_number, u.full_name, s.code AS subject_code,
                    COUNT(a.id) AS total,
                    SUM(CASE WHEN a.status IN ('Present','Late') THEN 1 ELSE 0 END) AS attended
             FROM attendance_records a
             JOIN users u ON a.student_id = u.id
             JOIN subjects s ON a.subject_id = s.id
             WHERE s.faculty_id = ?
             GROUP BY u.id, s.id`
          )
          .all(user.id)
      )
        .map((r) => ({ ...r, percentage: calculateAttendancePercentage(r.attended, r.total) }))
        .filter((r) => r.total > 0 && r.percentage < 75)
        .sort((a, b) => a.percentage - b.percentage);

      const todayClasses = toPlainList(
        db
          .prepare(
            `SELECT t.start_time, t.end_time, t.room, s.code AS subject_code, s.name AS subject_name
             FROM timetable_slots t
             JOIN subjects s ON t.subject_id = s.id
             WHERE t.faculty_id = ? AND t.day_of_week = ?
             ORDER BY t.start_time ASC`
          )
          .all(user.id, todayName)
      );

      const totalAssignments = toPlain(
        db
          .prepare(
            `SELECT COUNT(*) AS cnt FROM assignments a
             JOIN subjects s ON a.subject_id = s.id WHERE s.faculty_id = ?`
          )
          .get(user.id)
      ).cnt;

      return res.json({
        role: 'faculty',
        kpis: {
          assignedSubjects: assignedSubjects.length,
          totalAssignments,
          ungradedSubmissions: ungradedCount,
          atRiskCount: atRiskRows.length,
        },
        charts: {
          attendanceBySubject: assignedSubjects,
        },
        atRiskStudents: atRiskRows.slice(0, 6),
        todayClasses,
        todayName,
      });
    }

    // Admin or Department Coordinator
    const isCoord = user.role === 'coordinator';
    const deptFilterUsers = isCoord ? 'AND u.department_id = ?' : '';
    const deptFilterSubj = isCoord ? 'WHERE s.department_id = ?' : '';
    const deptParam = isCoord ? [user.department_id] : [];

    const counts = toPlain(
      db
        .prepare(
          `SELECT
            (SELECT COUNT(*) FROM users u WHERE u.role = 'student' AND u.is_active = 1 ${deptFilterUsers}) AS students,
            (SELECT COUNT(*) FROM users u WHERE u.role = 'faculty' AND u.is_active = 1 ${deptFilterUsers}) AS faculty,
            (SELECT COUNT(*) FROM subjects s ${deptFilterSubj}) AS subjects,
            (SELECT COUNT(*) FROM assignments a JOIN subjects s ON a.subject_id = s.id ${deptFilterSubj}) AS assignments`
        )
        .get(...deptParam, ...deptParam, ...deptParam, ...deptParam)
    );

    const feeAgg = toPlain(
      db
        .prepare(
          `SELECT COALESCE(SUM(f.amount_due), 0) AS total_due,
                  COALESCE(SUM(f.amount_paid), 0) AS total_paid
           FROM fee_records f
           JOIN users u ON f.student_id = u.id
           WHERE 1=1 ${deptFilterUsers}`
        )
        .get(...deptParam)
    );

    const attByDept = toPlainList(
      db
        .prepare(
          `SELECT d.code AS name,
                  COUNT(a.id) AS total,
                  COALESCE(SUM(CASE WHEN a.status IN ('Present','Late') THEN 1 ELSE 0 END), 0) AS attended
           FROM departments d
           LEFT JOIN subjects s ON s.department_id = d.id
           LEFT JOIN attendance_records a ON a.subject_id = s.id
           ${isCoord ? 'WHERE d.id = ?' : ''}
           GROUP BY d.id
           ORDER BY d.code ASC`
        )
        .all(...deptParam)
    ).map((r) => ({
      name: r.name,
      percentage: calculateAttendancePercentage(r.attended, r.total),
      total: r.total,
    }));

    const attBySubject = toPlainList(
      db
        .prepare(
          `SELECT s.code AS subject, s.name,
                  COUNT(a.id) AS total,
                  COALESCE(SUM(CASE WHEN a.status IN ('Present','Late') THEN 1 ELSE 0 END), 0) AS attended
           FROM subjects s
           LEFT JOIN attendance_records a ON a.subject_id = s.id
           ${deptFilterSubj}
           GROUP BY s.id
           ORDER BY s.code ASC`
        )
        .all(...deptParam)
    ).map((r) => ({
      subject: r.subject,
      name: r.name,
      percentage: calculateAttendancePercentage(r.attended, r.total),
    }));

    const studentAtt = toPlainList(
      db
        .prepare(
          `SELECT u.id AS student_id, u.reg_number, u.full_name, d.code AS department_code,
                  COUNT(a.id) AS total,
                  SUM(CASE WHEN a.status IN ('Present','Late') THEN 1 ELSE 0 END) AS attended
           FROM attendance_records a
           JOIN users u ON a.student_id = u.id
           JOIN subjects s ON a.subject_id = s.id
           JOIN departments d ON s.department_id = d.id
           ${deptFilterSubj}
           GROUP BY u.id`
        )
        .all(...deptParam)
    ).map((r) => ({
      ...r,
      percentage: calculateAttendancePercentage(r.attended, r.total),
    }));

    const atRiskStudents = studentAtt
      .filter((r) => r.total > 0 && r.percentage < 75)
      .sort((a, b) => a.percentage - b.percentage);

    const overallAttTotal = studentAtt.reduce((a, b) => a + b.total, 0);
    const overallAttPresent = studentAtt.reduce((a, b) => a + b.attended, 0);

    const pendingSubmissions = toPlain(
      db
        .prepare(
          `SELECT COUNT(*) AS cnt
           FROM assignment_submissions sub
           JOIN assignments a ON sub.assignment_id = a.id
           JOIN subjects s ON a.subject_id = s.id
           WHERE sub.status != 'Graded' ${isCoord ? 'AND s.department_id = ?' : ''}`
        )
        .get(...deptParam)
    ).cnt;

    const feeBalance = Math.max(0, feeAgg.total_due - feeAgg.total_paid);

    return res.json({
      role: user.role,
      kpis: {
        ...counts,
        overallAttendance: calculateAttendancePercentage(overallAttPresent, overallAttTotal),
        atRiskCount: atRiskStudents.length,
        pendingReviews: pendingSubmissions,
        feeCollected: feeAgg.total_paid,
        feePending: feeBalance,
      },
      charts: {
        attendanceByDepartment: attByDept,
        attendanceBySubject: attBySubject,
        feeBreakdown: [
          { name: 'Collected', value: feeAgg.total_paid },
          { name: 'Pending', value: feeBalance },
        ],
      },
      atRiskStudents: atRiskStudents.slice(0, 6),
    });
  })
);

module.exports = router;
