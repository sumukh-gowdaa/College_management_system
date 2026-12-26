export const ATTENDANCE_MINIMUM_PERCENT = 75;

export function calculateAttendancePercentage(attended, total) {
  if (!Number.isFinite(attended) || !Number.isFinite(total) || total <= 0) {
    return 0;
  }
  const safeAttended = Math.max(0, Math.min(attended, total));
  return Math.round((safeAttended / total) * 1000) / 10;
}

export function getAttendanceStatus(percentage) {
  if (percentage >= ATTENDANCE_MINIMUM_PERCENT) return 'eligible';
  if (percentage >= 65) return 'borderline';
  return 'shortage';
}

export function getAttendanceStatusLabel(status) {
  switch (status) {
    case 'eligible':
      return 'Eligible';
    case 'borderline':
      return 'Below 75% (Condonation Band)';
    case 'shortage':
      return 'Critical Shortage';
    default:
      return 'No Data';
  }
}

export function classesNeededForTarget(attended, total, targetPercent = ATTENDANCE_MINIMUM_PERCENT) {
  if (!Number.isFinite(total) || total <= 0) return 0;
  const safeAttended = Math.max(0, Math.min(attended, total));
  const current = (safeAttended / total) * 100;
  if (current >= targetPercent) return 0;
  if (targetPercent >= 100) return Infinity;
  const targetRatio = targetPercent / 100;
  const needed = Math.ceil((targetRatio * total - safeAttended) / (1 - targetRatio));
  return Math.max(0, needed);
}

export function classesCanMiss(attended, total, targetPercent = ATTENDANCE_MINIMUM_PERCENT) {
  if (!Number.isFinite(total) || total <= 0 || targetPercent <= 0) return 0;
  const safeAttended = Math.max(0, Math.min(attended, total));
  const current = (safeAttended / total) * 100;
  if (current < targetPercent) return 0;
  const targetRatio = targetPercent / 100;
  const maxTotal = Math.floor(safeAttended / targetRatio);
  return Math.max(0, maxTotal - total);
}
