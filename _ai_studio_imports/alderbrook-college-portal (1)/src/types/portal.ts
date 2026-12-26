export type PortalRole = 'student' | 'faculty' | 'coordinator' | 'admin';

export type NavView =
  | 'overview'
  | 'attendance'
  | 'timetable'
  | 'assignments'
  | 'fees-exams'
  | 'assistant';

export interface RoleProfile {
  role: PortalRole;
  label: string;
  shortLabel: string;
  name: string;
  identifier: string;
  department: string;
  subtitle: string;
  accessSummary: string;
}

export interface CourseInfo {
  code: string;
  title: string;
  credits: number;
  faculty: string;
  department: string;
  semester: number;
  room: string;
}

export interface AttendanceRecord {
  courseCode: string;
  attended: number;
  total: number;
  lastUpdated: string;
}

export interface GradeRecord {
  courseCode: string;
  internalMarks: number;
  maxInternal: number;
  letterGrade: string;
  gradePoints: number;
}

export interface FeeLineItem {
  id: string;
  category: string;
  description: string;
  semester: string;
  amount: number;
  paidAmount: number;
  dueDate: string;
  receiptRef?: string;
  status: 'paid' | 'partial' | 'pending';
}

export interface StudentRecord {
  id: string;
  rollNumber: string;
  name: string;
  department: string;
  program: string;
  semester: number;
  section: string;
  advisor: string;
  cgpa: number;
  attendance: AttendanceRecord[];
  grades: GradeRecord[];
  fees: FeeLineItem[];
}

export interface TimetableSlot {
  id: string;
  day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday';
  startTime: string;
  endTime: string;
  courseCode: string;
  courseTitle: string;
  faculty: string;
  room: string;
  type: 'Lecture' | 'Lab' | 'Tutorial';
}

export interface AssignmentItem {
  id: string;
  courseCode: string;
  courseTitle: string;
  title: string;
  dueDate: string;
  weightPercent: number;
  maxMarks: number;
  status: 'pending' | 'submitted' | 'graded' | 'overdue';
  score?: number;
  instructions: string;
}

export interface ExamScheduleItem {
  id: string;
  courseCode: string;
  courseTitle: string;
  examType: 'Mid-Term' | 'End-Semester' | 'Lab Practical';
  date: string;
  time: string;
  venue: string;
  seatBlock: string;
  durationMinutes: number;
}

export interface PolicyItem {
  id: string;
  topic: string;
  summary: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  roleAtTime: PortalRole;
  source?: 'model' | 'privacy-guard' | 'error';
  groundingNote?: string;
}
