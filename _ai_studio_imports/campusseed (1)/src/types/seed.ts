export type AttendanceStatus = 'Present' | 'Absent' | 'Late';
export type FeeHead = 'Tuition' | 'Lab' | 'Exam';
export type FeeStatus = 'Paid' | 'Partial' | 'Pending';
export type SubmissionStatus = 'Submitted' | 'Pending';
export type DayOfWeek = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday';

export interface SeedMeta {
  datasetName: string;
  institutionName: string;
  academicYear: string;
  term: string;
  currency: string;
  schemaVersion: string;
  generatedAt: string;
  securityNotice: string;
  attendancePolicy: string;
}

export interface Role {
  id: string;
  name: string;
  slug: string;
  description: string;
  permissions: string[];
}

export interface Department {
  id: string;
  code: string;
  name: string;
  building: string;
  coordinatorId: string;
  establishedYear: number;
}

export interface Course {
  id: string;
  code: string;
  name: string;
  departmentId: string;
  degreeLevel: string;
  durationYears: number;
  totalSemesters: number;
}

export interface Semester {
  id: string;
  courseId: string;
  departmentId: string;
  number: number;
  label: string;
  term: string;
  academicYear: string;
  startDate: string;
  endDate: string;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  departmentId: string;
  courseId: string;
  semesterId: string;
  facultyId: string;
  credits: number;
  type: string;
}

export interface User {
  id: string;
  fullName: string;
  email: string;
  password: string;
  roleId: string;
  isActive: boolean;
  createdAt: string;
}

export interface Profile {
  id: string;
  userId: string;
  profileType: string;
  employeeCode?: string;
  registrationNumber?: string;
  departmentId?: string;
  courseId?: string;
  semesterId?: string;
  designation?: string;
  specialization?: string;
  assignedSubjectIds?: string[];
  batch?: string;
  section?: string;
  phone: string;
  officeLocation?: string;
  guardianContact?: string;
}

export interface TimetableSlot {
  id: string;
  departmentId: string;
  semesterId: string;
  subjectId: string;
  facultyId: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  room: string;
  sessionType: 'Lecture' | 'Lab' | 'Tutorial';
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  subjectId: string;
  markedById: string;
  date: string;
  status: AttendanceStatus;
}

export interface AssignmentSubmission {
  id: string;
  studentId: string;
  status: SubmissionStatus;
  submittedAt: string | null;
  submissionUrl: string | null;
  marksAwarded: number | null;
  remarks: string;
}

export interface Assignment {
  id: string;
  subjectId: string;
  facultyId: string;
  semesterId: string;
  title: string;
  description: string;
  publishedAt: string;
  dueDate: string;
  maxMarks: number;
  status: string;
  attachmentUrl: string;
  submissions: AssignmentSubmission[];
}

export interface FeeRecord {
  id: string;
  studentId: string;
  semesterId: string;
  feeHead: FeeHead;
  amountDue: number;
  amountPaid: number;
  dueDate: string;
  paidDate: string | null;
  status: FeeStatus;
  receiptRef: string | null;
  isMock: boolean;
}

export interface ExamSchedule {
  id: string;
  subjectId: string;
  departmentId: string;
  semesterId: string;
  examType: string;
  examDate: string;
  startTime: string;
  endTime: string;
  room: string;
  maxMarks: number;
  status: string;
}

export interface ExamResult {
  id: string;
  studentId: string;
  subjectId: string;
  semesterId: string;
  assessmentName: string;
  marksObtained: number;
  maxMarks: number;
  grade: string;
  gradePoint: number;
  status: string;
  publishedAt: string;
}

export interface FaqEntry {
  id: string;
  category: string;
  question: string;
  answer: string;
  approvedBy: string;
  lastUpdated: string;
}

export interface SeedDataset {
  meta: SeedMeta;
  roles: Role[];
  departments: Department[];
  courses: Course[];
  semesters: Semester[];
  subjects: Subject[];
  users: User[];
  profiles: Profile[];
  timetable: TimetableSlot[];
  attendance: AttendanceRecord[];
  assignments: Assignment[];
  feeRecords: FeeRecord[];
  exams: ExamSchedule[];
  examResults: ExamResult[];
  faqKnowledgeBase: FaqEntry[];
}

export type DatasetSectionKey =
  | 'roles'
  | 'departments'
  | 'courses'
  | 'semesters'
  | 'subjects'
  | 'users'
  | 'profiles'
  | 'timetable'
  | 'attendance'
  | 'assignments'
  | 'feeRecords'
  | 'exams'
  | 'examResults'
  | 'faqKnowledgeBase';
