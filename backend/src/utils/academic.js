function calculateAttendancePercentage(attended, total) {
  if (!total || total <= 0) return 0;
  return Number(((attended / total) * 100).toFixed(1));
}

function computeGrade(marksObtained, maxMarks) {
  if (marksObtained === null || marksObtained === undefined || !maxMarks || maxMarks <= 0) {
    return { percentage: 0, grade: 'N/A', gradePoint: 0 };
  }
  const percentage = Number(((marksObtained / maxMarks) * 100).toFixed(1));
  if (percentage >= 90) return { percentage, grade: 'A+', gradePoint: 10 };
  if (percentage >= 80) return { percentage, grade: 'A', gradePoint: 9 };
  if (percentage >= 70) return { percentage, grade: 'B+', gradePoint: 8 };
  if (percentage >= 60) return { percentage, grade: 'B', gradePoint: 7 };
  if (percentage >= 50) return { percentage, grade: 'C', gradePoint: 6 };
  if (percentage >= 40) return { percentage, grade: 'D', gradePoint: 5 };
  return { percentage, grade: 'F', gradePoint: 0 };
}

function computeFeeStatus(amountDue, amountPaid) {
  if (amountPaid >= amountDue && amountDue > 0) return 'Paid';
  if (amountDue === 0) return 'Paid';
  if (amountPaid > 0) return 'Partial';
  return 'Pending';
}

function generateMockReceiptRef(feeId) {
  const year = new Date().getFullYear();
  const suffix = String(1000 + Number(feeId || 0) + Math.floor(Math.random() * 900)).padStart(4, '0');
  return `DEMO-RCPT-${year}-${suffix}`;
}

function sanitizeUser(user) {
  if (!user) return null;
  const { password_hash, ...safe } = user;
  return safe;
}

function isValidHttpUrl(value) {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

module.exports = {
  calculateAttendancePercentage,
  computeGrade,
  computeFeeStatus,
  generateMockReceiptRef,
  sanitizeUser,
  isValidHttpUrl,
};
