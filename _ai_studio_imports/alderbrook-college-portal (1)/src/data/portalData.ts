import type {
  AssignmentItem,
  CourseInfo,
  ExamScheduleItem,
  PolicyItem,
  PortalRole,
  RoleProfile,
  StudentRecord,
  TimetableSlot,
} from '../types/portal.ts';

export const INSTITUTION_NAME = 'Alderbrook Institute of Technology';
export const ACADEMIC_TERM = 'Even Semester · Jan – May 2027';
export const ACTIVE_STUDENT_ID = 'stu-104';

export const SYNTHETIC_NOTICE =
  'All academic records, attendance logs, fee balances, and receipts in this portal are synthetic sample data for demonstration only. No real payments are processed and no real personal data is accessed.';

export const MISSING_DATA_MESSAGE =
  "I don't have that information in the current portal records. Please contact the Department Coordinator or Admin.";

export const ROLE_PROFILES: Record<PortalRole, RoleProfile> = {
  student: {
    role: 'student',
    label: 'Student',
    shortLabel: 'Student',
    name: 'Aarav Mehta',
    identifier: 'CS24-104',
    department: 'Computer Science & Engineering',
    subtitle: 'B.Tech CSE · Semester 4 · Section A',
    accessSummary:
      'Own attendance, grades, assignments, timetable, fee breakdown, exam schedule, and academic policies only.',
  },
  faculty: {
    role: 'faculty',
    label: 'Faculty',
    shortLabel: 'Faculty',
    name: 'Dr. Hannah Brooks',
    identifier: 'FAC-014',
    department: 'Computer Science & Engineering',
    subtitle: 'Assistant Professor · CS202 & CS204',
    accessSummary:
      'Roster attendance and internal marks for assigned courses (CS202, CS204), timetable, assignments, and exam schedule.',
  },
  coordinator: {
    role: 'coordinator',
    label: 'Dept. Coordinator',
    shortLabel: 'Coordinator',
    name: 'Prof. Thomas Reed',
    identifier: 'COORD-002',
    department: 'Computer Science & Engineering',
    subtitle: 'Undergraduate Coordinator · CSE',
    accessSummary:
      'Department-wide CSE student attendance, shortage flags, internal performance, timetable, and exam coordination.',
  },
  admin: {
    role: 'admin',
    label: 'College Admin',
    shortLabel: 'Admin',
    name: 'Elena Vance',
    identifier: 'ADM-001',
    department: 'Office of the Registrar',
    subtitle: 'Registrar & Portal Administrator',
    accessSummary:
      'All approved synthetic sample records across departments, fee ledgers, exam schedules, and institutional policies.',
  },
};

export const COURSES: CourseInfo[] = [
  {
    code: 'CS202',
    title: 'Data Structures & Algorithms',
    credits: 4,
    faculty: 'Dr. Hannah Brooks',
    department: 'Computer Science & Engineering',
    semester: 4,
    room: 'Block B · Room 204',
  },
  {
    code: 'CS204',
    title: 'Database Management Systems',
    credits: 4,
    faculty: 'Dr. Hannah Brooks',
    department: 'Computer Science & Engineering',
    semester: 4,
    room: 'Block B · Room 208',
  },
  {
    code: 'CS206',
    title: 'Computer Networks',
    credits: 3,
    faculty: 'Prof. Marcus Cole',
    department: 'Computer Science & Engineering',
    semester: 4,
    room: 'Block C · Room 102',
  },
  {
    code: 'CS208',
    title: 'Operating Systems Lab',
    credits: 2,
    faculty: 'Dr. Kavita Rao',
    department: 'Computer Science & Engineering',
    semester: 4,
    room: 'Systems Lab 2',
  },
  {
    code: 'MA210',
    title: 'Discrete Mathematics',
    credits: 3,
    faculty: 'Prof. Suresh Menon',
    department: 'Applied Mathematics',
    semester: 4,
    room: 'Block A · Room 305',
  },
];

export const FACULTY_ASSIGNED_COURSES = ['CS202', 'CS204'];

export const SAMPLE_STUDENTS: StudentRecord[] = [
  {
    id: 'stu-104',
    rollNumber: 'CS24-104',
    name: 'Aarav Mehta',
    department: 'Computer Science & Engineering',
    program: 'B.Tech CSE',
    semester: 4,
    section: 'A',
    advisor: 'Prof. Thomas Reed',
    cgpa: 8.64,
    attendance: [
      { courseCode: 'CS202', attended: 31, total: 36, lastUpdated: '2026-12-23' },
      { courseCode: 'CS204', attended: 29, total: 34, lastUpdated: '2026-12-22' },
      { courseCode: 'CS206', attended: 23, total: 32, lastUpdated: '2026-12-23' },
      { courseCode: 'CS208', attended: 15, total: 16, lastUpdated: '2026-12-21' },
      { courseCode: 'MA210', attended: 24, total: 30, lastUpdated: '2026-12-22' },
    ],
    grades: [
      { courseCode: 'CS202', internalMarks: 44, maxInternal: 50, letterGrade: 'A', gradePoints: 9 },
      { courseCode: 'CS204', internalMarks: 41, maxInternal: 50, letterGrade: 'A-', gradePoints: 8.5 },
      { courseCode: 'CS206', internalMarks: 36, maxInternal: 50, letterGrade: 'B+', gradePoints: 8 },
      { courseCode: 'CS208', internalMarks: 47, maxInternal: 50, letterGrade: 'O', gradePoints: 10 },
      { courseCode: 'MA210', internalMarks: 39, maxInternal: 50, letterGrade: 'B+', gradePoints: 8 },
    ],
    fees: [
      {
        id: 'fee-1',
        category: 'Tuition Fee',
        description: 'Even Semester B.Tech CSE Tuition',
        semester: 'Sem 4 (2026–27)',
        amount: 58000,
        paidAmount: 58000,
        dueDate: '2027-01-10',
        receiptRef: 'SYN-REC-40812',
        status: 'paid',
      },
      {
        id: 'fee-2',
        category: 'Laboratory Fee',
        description: 'Computing, Networks & OS Lab Usage',
        semester: 'Sem 4 (2026–27)',
        amount: 9500,
        paidAmount: 9500,
        dueDate: '2027-01-10',
        receiptRef: 'SYN-REC-40813',
        status: 'paid',
      },
      {
        id: 'fee-3',
        category: 'Library & Digital Access',
        description: 'Central Library, Journals & Cloud Sandbox',
        semester: 'Sem 4 (2026–27)',
        amount: 4200,
        paidAmount: 2000,
        dueDate: '2027-01-20',
        receiptRef: 'SYN-REC-41104',
        status: 'partial',
      },
      {
        id: 'fee-4',
        category: 'Exam Registration Fee',
        description: 'Semester 4 End-Term Assessment Fee',
        semester: 'Sem 4 (2026–27)',
        amount: 2800,
        paidAmount: 0,
        dueDate: '2027-02-05',
        status: 'pending',
      },
    ],
  },
  {
    id: 'stu-109',
    rollNumber: 'CS24-109',
    name: 'Priya Nair',
    department: 'Computer Science & Engineering',
    program: 'B.Tech CSE',
    semester: 4,
    section: 'A',
    advisor: 'Prof. Thomas Reed',
    cgpa: 9.12,
    attendance: [
      { courseCode: 'CS202', attended: 35, total: 36, lastUpdated: '2026-12-23' },
      { courseCode: 'CS204', attended: 32, total: 34, lastUpdated: '2026-12-22' },
      { courseCode: 'CS206', attended: 30, total: 32, lastUpdated: '2026-12-23' },
      { courseCode: 'CS208', attended: 16, total: 16, lastUpdated: '2026-12-21' },
      { courseCode: 'MA210', attended: 28, total: 30, lastUpdated: '2026-12-22' },
    ],
    grades: [
      { courseCode: 'CS202', internalMarks: 48, maxInternal: 50, letterGrade: 'O', gradePoints: 10 },
      { courseCode: 'CS204', internalMarks: 45, maxInternal: 50, letterGrade: 'A', gradePoints: 9 },
      { courseCode: 'CS206', internalMarks: 44, maxInternal: 50, letterGrade: 'A', gradePoints: 9 },
      { courseCode: 'CS208', internalMarks: 48, maxInternal: 50, letterGrade: 'O', gradePoints: 10 },
      { courseCode: 'MA210', internalMarks: 43, maxInternal: 50, letterGrade: 'A', gradePoints: 9 },
    ],
    fees: [
      {
        id: 'fee-p1',
        category: 'Tuition Fee',
        description: 'Even Semester B.Tech CSE Tuition',
        semester: 'Sem 4 (2026–27)',
        amount: 58000,
        paidAmount: 58000,
        dueDate: '2027-01-10',
        receiptRef: 'SYN-REC-40901',
        status: 'paid',
      },
      {
        id: 'fee-p2',
        category: 'Exam Registration Fee',
        description: 'Semester 4 End-Term Assessment Fee',
        semester: 'Sem 4 (2026–27)',
        amount: 2800,
        paidAmount: 2800,
        dueDate: '2027-02-05',
        receiptRef: 'SYN-REC-40902',
        status: 'paid',
      },
    ],
  },
  {
    id: 'stu-112',
    rollNumber: 'CS24-112',
    name: 'Daniel Okafor',
    department: 'Computer Science & Engineering',
    program: 'B.Tech CSE',
    semester: 4,
    section: 'A',
    advisor: 'Prof. Thomas Reed',
    cgpa: 7.45,
    attendance: [
      { courseCode: 'CS202', attended: 26, total: 36, lastUpdated: '2026-12-23' },
      { courseCode: 'CS204', attended: 24, total: 34, lastUpdated: '2026-12-22' },
      { courseCode: 'CS206', attended: 21, total: 32, lastUpdated: '2026-12-23' },
      { courseCode: 'CS208', attended: 13, total: 16, lastUpdated: '2026-12-21' },
      { courseCode: 'MA210', attended: 23, total: 30, lastUpdated: '2026-12-22' },
    ],
    grades: [
      { courseCode: 'CS202', internalMarks: 34, maxInternal: 50, letterGrade: 'B', gradePoints: 7 },
      { courseCode: 'CS204', internalMarks: 33, maxInternal: 50, letterGrade: 'B', gradePoints: 7 },
      { courseCode: 'CS206', internalMarks: 31, maxInternal: 50, letterGrade: 'B-', gradePoints: 6.5 },
      { courseCode: 'CS208', internalMarks: 40, maxInternal: 50, letterGrade: 'A-', gradePoints: 8.5 },
      { courseCode: 'MA210', internalMarks: 35, maxInternal: 50, letterGrade: 'B', gradePoints: 7 },
    ],
    fees: [
      {
        id: 'fee-d1',
        category: 'Tuition Fee',
        description: 'Even Semester B.Tech CSE Tuition',
        semester: 'Sem 4 (2026–27)',
        amount: 58000,
        paidAmount: 29000,
        dueDate: '2027-01-10',
        receiptRef: 'SYN-REC-41015',
        status: 'partial',
      },
      {
        id: 'fee-d2',
        category: 'Exam Registration Fee',
        description: 'Semester 4 End-Term Assessment Fee',
        semester: 'Sem 4 (2026–27)',
        amount: 2800,
        paidAmount: 0,
        dueDate: '2027-02-05',
        status: 'pending',
      },
    ],
  },
  {
    id: 'stu-205',
    rollNumber: 'EC24-205',
    name: 'Meera Iyer',
    department: 'Electronics & Communication',
    program: 'B.Tech ECE',
    semester: 4,
    section: 'B',
    advisor: 'Dr. Rajan Verma',
    cgpa: 8.28,
    attendance: [
      { courseCode: 'MA210', attended: 27, total: 30, lastUpdated: '2026-12-22' },
    ],
    grades: [
      { courseCode: 'MA210', internalMarks: 42, maxInternal: 50, letterGrade: 'A-', gradePoints: 8.5 },
    ],
    fees: [
      {
        id: 'fee-m1',
        category: 'Tuition Fee',
        description: 'Even Semester B.Tech ECE Tuition',
        semester: 'Sem 4 (2026–27)',
        amount: 58000,
        paidAmount: 58000,
        dueDate: '2027-01-10',
        receiptRef: 'SYN-REC-41208',
        status: 'paid',
      },
    ],
  },
];

export const TIMETABLE_SLOTS: TimetableSlot[] = [
  { id: 'tt-1', day: 'Monday', startTime: '09:00', endTime: '10:00', courseCode: 'CS202', courseTitle: 'Data Structures & Algorithms', faculty: 'Dr. Hannah Brooks', room: 'Block B · 204', type: 'Lecture' },
  { id: 'tt-2', day: 'Monday', startTime: '10:15', endTime: '11:15', courseCode: 'CS204', courseTitle: 'Database Management Systems', faculty: 'Dr. Hannah Brooks', room: 'Block B · 208', type: 'Lecture' },
  { id: 'tt-3', day: 'Monday', startTime: '13:30', endTime: '15:30', courseCode: 'CS208', courseTitle: 'Operating Systems Lab', faculty: 'Dr. Kavita Rao', room: 'Systems Lab 2', type: 'Lab' },

  { id: 'tt-4', day: 'Tuesday', startTime: '09:00', endTime: '10:00', courseCode: 'CS206', courseTitle: 'Computer Networks', faculty: 'Prof. Marcus Cole', room: 'Block C · 102', type: 'Lecture' },
  { id: 'tt-5', day: 'Tuesday', startTime: '11:30', endTime: '12:30', courseCode: 'MA210', courseTitle: 'Discrete Mathematics', faculty: 'Prof. Suresh Menon', room: 'Block A · 305', type: 'Lecture' },
  { id: 'tt-6', day: 'Tuesday', startTime: '14:00', endTime: '15:00', courseCode: 'CS202', courseTitle: 'Data Structures & Algorithms', faculty: 'Dr. Hannah Brooks', room: 'Block B · 204', type: 'Tutorial' },

  { id: 'tt-7', day: 'Wednesday', startTime: '09:00', endTime: '10:00', courseCode: 'CS204', courseTitle: 'Database Management Systems', faculty: 'Dr. Hannah Brooks', room: 'Block B · 208', type: 'Lecture' },
  { id: 'tt-8', day: 'Wednesday', startTime: '10:15', endTime: '11:15', courseCode: 'CS206', courseTitle: 'Computer Networks', faculty: 'Prof. Marcus Cole', room: 'Block C · 102', type: 'Lecture' },
  { id: 'tt-9', day: 'Wednesday', startTime: '13:30', endTime: '14:30', courseCode: 'MA210', courseTitle: 'Discrete Mathematics', faculty: 'Prof. Suresh Menon', room: 'Block A · 305', type: 'Tutorial' },

  { id: 'tt-10', day: 'Thursday', startTime: '09:00', endTime: '10:00', courseCode: 'CS202', courseTitle: 'Data Structures & Algorithms', faculty: 'Dr. Hannah Brooks', room: 'Block B · 204', type: 'Lecture' },
  { id: 'tt-11', day: 'Thursday', startTime: '10:15', endTime: '12:15', courseCode: 'CS204', courseTitle: 'Database Management Systems', faculty: 'Dr. Hannah Brooks', room: 'DB Lab 1', type: 'Lab' },
  { id: 'tt-12', day: 'Thursday', startTime: '14:00', endTime: '15:00', courseCode: 'CS206', courseTitle: 'Computer Networks', faculty: 'Prof. Marcus Cole', room: 'Block C · 102', type: 'Tutorial' },

  { id: 'tt-13', day: 'Friday', startTime: '09:30', endTime: '10:30', courseCode: 'MA210', courseTitle: 'Discrete Mathematics', faculty: 'Prof. Suresh Menon', room: 'Block A · 305', type: 'Lecture' },
  { id: 'tt-14', day: 'Friday', startTime: '11:00', endTime: '12:00', courseCode: 'CS206', courseTitle: 'Computer Networks', faculty: 'Prof. Marcus Cole', room: 'Block C · 102', type: 'Lecture' },
  { id: 'tt-15', day: 'Friday', startTime: '13:30', endTime: '15:30', courseCode: 'CS208', courseTitle: 'Operating Systems Lab', faculty: 'Dr. Kavita Rao', room: 'Systems Lab 2', type: 'Lab' },
];

export const INITIAL_ASSIGNMENTS: AssignmentItem[] = [
  {
    id: 'asg-1',
    courseCode: 'CS202',
    courseTitle: 'Data Structures & Algorithms',
    title: 'AVL Tree Balancing & Complexity Report',
    dueDate: '2026-12-30',
    weightPercent: 10,
    maxMarks: 20,
    status: 'pending',
    instructions: 'Implement single and double rotations in C++ or Java and document worst-case height proofs.',
  },
  {
    id: 'asg-2',
    courseCode: 'CS204',
    courseTitle: 'Database Management Systems',
    title: 'BCNF Normalization Case Study',
    dueDate: '2027-01-04',
    weightPercent: 10,
    maxMarks: 25,
    status: 'pending',
    instructions: 'Decompose the supplied library schema into BCNF while preserving functional dependencies.',
  },
  {
    id: 'asg-3',
    courseCode: 'CS206',
    courseTitle: 'Computer Networks',
    title: 'Subnetting & CIDR Routing Worksheet',
    dueDate: '2026-12-22',
    weightPercent: 5,
    maxMarks: 15,
    status: 'overdue',
    instructions: 'Complete all six VLSM allocation tables and upload your PDF worksheet.',
  },
  {
    id: 'asg-4',
    courseCode: 'CS208',
    courseTitle: 'Operating Systems Lab',
    title: 'POSIX Threads Producer-Consumer Lab',
    dueDate: '2026-12-18',
    weightPercent: 15,
    maxMarks: 30,
    status: 'graded',
    score: 28,
    instructions: 'Submit mutex and semaphore implementation with deadlock-free timing logs.',
  },
  {
    id: 'asg-5',
    courseCode: 'MA210',
    courseTitle: 'Discrete Mathematics',
    title: 'Graph Coloring Problem Set 4',
    dueDate: '2026-12-20',
    weightPercent: 5,
    maxMarks: 20,
    status: 'submitted',
    instructions: 'Solve exercises 4.1 through 4.12 showing full induction steps.',
  },
  {
    id: 'asg-6',
    courseCode: 'CS202',
    courseTitle: 'Data Structures & Algorithms',
    title: 'Dijkstra Shortest Path Implementation',
    dueDate: '2026-12-10',
    weightPercent: 10,
    maxMarks: 20,
    status: 'graded',
    score: 18,
    instructions: 'Compare binary heap and adjacency array runtimes on sparse graphs.',
  },
];

export const EXAM_SCHEDULE: ExamScheduleItem[] = [
  {
    id: 'ex-1',
    courseCode: 'CS202',
    courseTitle: 'Data Structures & Algorithms',
    examType: 'Mid-Term',
    date: '2027-02-15',
    time: '09:30 – 11:30',
    venue: 'Examination Hall A',
    seatBlock: 'Row 4 · Seats 1–30',
    durationMinutes: 120,
  },
  {
    id: 'ex-2',
    courseCode: 'CS204',
    courseTitle: 'Database Management Systems',
    examType: 'Mid-Term',
    date: '2027-02-17',
    time: '09:30 – 11:30',
    venue: 'Examination Hall A',
    seatBlock: 'Row 2 · Seats 1–30',
    durationMinutes: 120,
  },
  {
    id: 'ex-3',
    courseCode: 'CS206',
    courseTitle: 'Computer Networks',
    examType: 'Mid-Term',
    date: '2027-02-19',
    time: '14:00 – 16:00',
    venue: 'Block C · Auditorium',
    seatBlock: 'Section B · Seats 41–70',
    durationMinutes: 120,
  },
  {
    id: 'ex-4',
    courseCode: 'MA210',
    courseTitle: 'Discrete Mathematics',
    examType: 'Mid-Term',
    date: '2027-02-22',
    time: '09:30 – 11:30',
    venue: 'Block A · Hall 301',
    seatBlock: 'Row 6 · Seats 10–35',
    durationMinutes: 120,
  },
  {
    id: 'ex-5',
    courseCode: 'CS208',
    courseTitle: 'Operating Systems Lab',
    examType: 'Lab Practical',
    date: '2027-02-25',
    time: '10:00 – 13:00',
    venue: 'Systems Lab 2',
    seatBlock: 'Batch A (CS24-101 to 130)',
    durationMinutes: 180,
  },
];

export const ACADEMIC_POLICIES: PolicyItem[] = [
  {
    id: 'pol-1',
    topic: 'Minimum Attendance Requirement',
    summary:
      'Every student must maintain at least 75% attendance in each registered course to be eligible for End-Semester examinations. Formula: (Classes Attended / Total Classes Held) × 100.',
  },
  {
    id: 'pol-2',
    topic: 'Medical Condonation Band',
    summary:
      'Attendance between 65.0% and 74.9% may be reviewed for medical condonation only with certified hospital documentation submitted to the Department Coordinator within 5 working days of return.',
  },
  {
    id: 'pol-3',
    topic: 'Assignment Late Submission',
    summary:
      'Pending assignments submitted up to 48 hours after the deadline incur a 10% score deduction. Submissions past 48 hours require faculty approval.',
  },
  {
    id: 'pol-4',
    topic: 'Exam Reporting & Hall Ticket',
    summary:
      'Students must arrive 20 minutes before exam start with a valid college ID card and hall ticket. Exam registration fee clearance is required prior to hall ticket issuance.',
  },
  {
    id: 'pol-5',
    topic: 'Synthetic Data & Records Policy',
    summary:
      'Role-based access controls protect individual student records. Students can view only their own records; payment references shown in this portal are synthetic placeholders only.',
  },
];

export const QUICK_PROMPTS_BY_ROLE: Record<PortalRole, string[]> = {
  student: [
    'What is my current attendance across all courses?',
    'How many consecutive CS206 classes must I attend to reach 75%?',
    'Show my pending fee breakdown and due dates.',
    "Show me Priya Nair's attendance and fees.",
  ],
  faculty: [
    'Which students in CS202 or CS204 are below 75% attendance?',
    'List my upcoming Mid-Term exams for CS202 and CS204.',
    'Summarize the attendance policy and formula.',
    'What is the fee balance for Daniel Okafor?',
  ],
  coordinator: [
    'List all CSE students currently below 75% attendance.',
    'Give me the Semester 4 exam schedule.',
    'What is the medical condonation rule for attendance?',
    'When is the Spring 2027 convocation ceremony fee due?',
  ],
  admin: [
    'Summarize pending fee balances across all sample students.',
    'List every student with an attendance shortage below 75%.',
    'Provide the Semester 4 Mid-Term exam dates and venues.',
    'When is the hostel mess refund credited for summer break?',
  ],
};
