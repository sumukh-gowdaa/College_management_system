const { getDb, toPlain } = require('../db/database');
const { AppError } = require('../middleware/errorHandler');

function getSubjectOrThrow(subjectId) {
  const db = getDb();
  const subject = toPlain(
    db
      .prepare(
        `SELECT s.*, d.name AS department_name, d.code AS department_code,
                c.name AS course_name, c.code AS course_code,
                u.full_name AS faculty_name, u.reg_number AS faculty_reg_number
         FROM subjects s
         JOIN departments d ON s.department_id = d.id
         JOIN courses c ON s.course_id = c.id
         LEFT JOIN users u ON s.faculty_id = u.id
         WHERE s.id = ?`
      )
      .get(subjectId)
  );
  if (!subject) throw new AppError(404, 'Subject not found.');
  return subject;
}

function assertCanManageSubject(user, subject) {
  if (user.role === 'admin') return true;
  if (user.role === 'coordinator' && user.department_id === subject.department_id) return true;
  throw new AppError(403, 'You do not have permission to manage this subject.');
}

function assertFacultyAssigned(user, subject) {
  if (user.role === 'admin') return true;
  if (user.role === 'faculty' && Number(subject.faculty_id) === Number(user.id)) return true;
  throw new AppError(
    403,
    'Access denied. You can only modify records for subjects assigned to you.'
  );
}

function assertCanViewSubject(user, subject) {
  if (user.role === 'admin') return true;
  if (user.role === 'coordinator' && user.department_id === subject.department_id) return true;
  if (user.role === 'faculty' && Number(subject.faculty_id) === Number(user.id)) return true;
  if (
    user.role === 'student' &&
    user.course_id === subject.course_id &&
    user.semester === subject.semester
  ) {
    return true;
  }
  throw new AppError(403, 'Access denied to this subject.');
}

function getEnrolledStudentsForSubject(subject) {
  const db = getDb();
  return db
    .prepare(
      `SELECT id, reg_number, full_name, email, department_id, course_id, semester
       FROM users
       WHERE role = 'student' AND is_active = 1 AND course_id = ? AND semester = ?
       ORDER BY reg_number ASC`
    )
    .all(subject.course_id, subject.semester)
    .map((r) => ({ ...r }));
}

module.exports = {
  getSubjectOrThrow,
  assertCanManageSubject,
  assertFacultyAssigned,
  assertCanViewSubject,
  getEnrolledStudentsForSubject,
};
