const fs = require('fs');
const path = require('path');

// 1. nam_hoc
const namHoc = [
  { id: 1, name: '2023 - 2024', start: 2023, end: 2024 },
  { id: 2, name: '2024 - 2025', start: 2024, end: 2025 }
];

// 2. khoa
const khoa = [
  { id: 1, code: 'CNTT', name: 'Công nghệ Thông tin', head: 'PGS.TS. Nguyễn Văn An', node: 1 },
  { id: 2, code: 'KT',   name: 'Kinh tế',             head: 'PGS.TS. Trần Thị Bình', node: 2 },
  { id: 3, code: 'CK',   name: 'Cơ khí',              head: 'TS. Lê Hoàng Cường',    node: 3 },
  { id: 4, code: 'KTO',  name: 'Kế toán',             head: 'TS. Phạm Thị Thu',      node: 2 },
  { id: 5, code: 'DDT',  name: 'Điện – Điện tử',      head: 'TS. Lê Quang Huy',      node: 3 },
  { id: 6, code: 'QTKD', name: 'Quản trị Kinh doanh', head: 'TS. Vũ Minh Hoàng',     node: 4 },
  { id: 7, code: 'KYT',  name: 'Kỹ thuật',            head: 'PGS.TS. Đặng Quốc Tuấn', node: 4 }
];

// 3. hk
const hk = [
  { id: 1, code: '2024 - 2025 HK1', name: 'Học kỳ 1 Năm học 2024 - 2025', num: 1, yearId: 2, deptId: 1 },
  { id: 2, code: '2024 - 2025 HK2', name: 'Học kỳ 2 Năm học 2024 - 2025', num: 2, yearId: 2, deptId: 1 },
  { id: 3, code: '2023 - 2024 HK1', name: 'Học kỳ 1 Năm học 2023 - 2024', num: 1, yearId: 1, deptId: 1 },
  { id: 4, code: '2023 - 2024 HK2', name: 'Học kỳ 2 Năm học 2023 - 2024', num: 2, yearId: 1, deptId: 1 }
];

// 4. sinh_vien
const sinhVien = [
  { id: 'SV20210001', name: 'Nguyễn Minh Anh',  dob: '2003-03-12', gender: 'FEMALE', deptId: 1, gpa: 3.65, trend: 0.12,  status: 'ACTIVE' },
  { id: 'SV20210002', name: 'Trần Quốc Bảo',    dob: '2002-07-05', gender: 'MALE',   deptId: 2, gpa: 3.20, trend: 0.04,  status: 'ACTIVE' },
  { id: 'SV20210003', name: 'Lê Hoàng Nam',     dob: '2002-11-18', gender: 'MALE',   deptId: 3, gpa: 2.95, trend: -0.03, status: 'ACTIVE' },
  { id: 'SV20210004', name: 'Phạm Thị Thu Hà',  dob: '2003-04-22', gender: 'FEMALE', deptId: 4, gpa: 3.10, trend: 0.00,  status: 'ON_LEAVE' },
  { id: 'SV20190078', name: 'Đặng Văn Mạnh',    dob: '2001-09-30', gender: 'MALE',   deptId: 5, gpa: 2.80, trend: -0.05, status: 'ON_LEAVE' },
  { id: 'SV20180056', name: 'Vũ Thị Phương',    dob: '2000-06-14', gender: 'FEMALE', deptId: 6, gpa: 3.75, trend: 0.06,  status: 'GRADUATED' },
  { id: 'SV20210025', name: 'Nguyễn Minh Anh',  dob: '2003-01-19', gender: 'FEMALE', deptId: 1, gpa: 3.92, trend: 0.15,  status: 'ACTIVE' },
  { id: 'SV20210017', name: 'Trần Hoàng Nam',   dob: '2003-05-10', gender: 'MALE',   deptId: 2, gpa: 3.88, trend: 0.10,  status: 'ACTIVE' },
  { id: 'SV20210038', name: 'Lê Quỳnh Chi',     dob: '2003-08-24', gender: 'FEMALE', deptId: 7, gpa: 3.85, trend: 0.08,  status: 'ACTIVE' },
  { id: 'SV20210042', name: 'Phạm Đức Huy',     dob: '2003-02-14', gender: 'MALE',   deptId: 1, gpa: 3.78, trend: 0.05,  status: 'ACTIVE' },
  { id: 'SV20210011', name: 'Vũ Thanh Tâm',     dob: '2003-11-03', gender: 'FEMALE', deptId: 2, gpa: 3.72, trend: -0.02, status: 'ACTIVE' },
  { id: 'SV20220105', name: 'Hoàng Gia Bách',   dob: '2004-03-28', gender: 'MALE',   deptId: 1, gpa: 3.68, trend: 0.09,  status: 'ACTIVE' },
  { id: 'SV20220118', name: 'Ngô Bảo Châu',     dob: '2004-07-16', gender: 'FEMALE', deptId: 5, gpa: 3.60, trend: 0.07,  status: 'ACTIVE' },
  { id: 'SV20220142', name: 'Bùi Tiến Dũng',    dob: '2004-12-01', gender: 'MALE',   deptId: 3, gpa: 3.45, trend: 0.03,  status: 'ACTIVE' },
  { id: 'SV20220189', name: 'Đỗ Khánh Linh',    dob: '2004-09-09', gender: 'FEMALE', deptId: 6, gpa: 3.54, trend: 0.04,  status: 'ACTIVE' }
];

// 5. hoc_phan
// Courses across semesters, including same-named courses with different credits & IDs
const hocPhan = [
  // 2024 - 2025 HK1 (id_hk = 1)
  { id: 'CS101',   name: 'Phương pháp lập trình', credits: 2, deptId: 1, semester: '2024 - 2025 HK1', lecturer: 'TS. Trần Văn Ơn' },
  { id: 'CS102',   name: 'Phương pháp lập trình', credits: 3, deptId: 1, semester: '2024 - 2025 HK1', lecturer: 'TS. Nguyễn Văn An' },
  { id: 'CS403',   name: 'CSDL phân tán',          credits: 3, deptId: 1, semester: '2024 - 2025 HK1', lecturer: 'TS. Nguyễn Văn An' },
  { id: 'IT301',   name: 'Lập trình Web',          credits: 3, deptId: 1, semester: '2024 - 2025 HK1', lecturer: 'ThS. Trần Thị Bình' },
  { id: 'CTH574T', name: 'Cơ sở dữ liệu nâng cao', credits: 3, deptId: 1, semester: '2024 - 2025 HK1', lecturer: 'TS. Phạm Thị Ngọc Diễm' },
  { id: 'EE201',   name: 'Kiến trúc máy tính',     credits: 3, deptId: 5, semester: '2024 - 2025 HK1', lecturer: 'TS. Lê Quang Huy' },
  { id: 'EC204',   name: 'Kinh tế lượng ứng dụng', credits: 3, deptId: 2, semester: '2024 - 2025 HK1', lecturer: 'PGS.TS. Trần Thị Bình' },
  { id: 'KT101',   name: 'Nguyên lý kế toán',      credits: 2, deptId: 4, semester: '2024 - 2025 HK1', lecturer: 'TS. Phạm Thị Thu' },
  { id: 'KT102',   name: 'Nguyên lý kế toán',      credits: 3, deptId: 4, semester: '2024 - 2025 HK1', lecturer: 'TS. Phạm Thị Thu' },
  { id: 'ME101',   name: 'Hình họa - Vẽ kỹ thuật', credits: 3, deptId: 3, semester: '2024 - 2025 HK1', lecturer: 'TS. Lê Hoàng Cường' },

  // 2024 - 2025 HK2 (id_hk = 2)
  { id: 'CS201',   name: 'Phương pháp lập trình',   credits: 2, deptId: 1, semester: '2024 - 2025 HK2', lecturer: 'TS. Trần Văn Ơn' },
  { id: 'CS202',   name: 'Phương pháp lập trình',   credits: 3, deptId: 1, semester: '2024 - 2025 HK2', lecturer: 'TS. Nguyễn Văn An' },
  { id: 'CS404',   name: 'An toàn mạng và hệ thống', credits: 3, deptId: 1, semester: '2024 - 2025 HK2', lecturer: 'TS. Nguyễn Văn An' },
  { id: 'IT302',   name: 'Phát triển ứng dụng di động', credits: 3, deptId: 1, semester: '2024 - 2025 HK2', lecturer: 'ThS. Trần Thị Bình' },
  { id: 'EC205',   name: 'Tài chính doanh nghiệp', credits: 3, deptId: 2, semester: '2024 - 2025 HK2', lecturer: 'PGS.TS. Trần Thị Bình' },
  { id: 'KT201',   name: 'Kế toán quản trị',       credits: 3, deptId: 4, semester: '2024 - 2025 HK2', lecturer: 'TS. Phạm Thị Thu' },
  { id: 'QT202',   name: 'Hành vi tổ chức',        credits: 3, deptId: 6, semester: '2024 - 2025 HK2', lecturer: 'TS. Vũ Minh Hoàng' },
  { id: 'ME202',   name: 'Cơ học lý thuyết',       credits: 3, deptId: 3, semester: '2024 - 2025 HK2', lecturer: 'TS. Lê Hoàng Cường' },

  // 2023 - 2024 HK2 (id_hk = 4)
  { id: 'CS301',   name: 'Nhập môn Trí tuệ nhân tạo', credits: 3, deptId: 1, semester: '2023 - 2024 HK2', lecturer: 'TS. Nguyễn Văn An' },
  { id: 'CS302',   name: 'Mạng máy tính',           credits: 3, deptId: 1, semester: '2023 - 2024 HK2', lecturer: 'TS. Lê Quang Huy' }
];

// Helper to determine grade letter & rank from total score
function calcGrade(qt, thi) {
  const total = Math.round((0.4 * qt + 0.6 * thi) * 100) / 100;
  let letter = 'F';
  let rank = 'Yếu';
  if (total >= 9.0) {
    letter = 'A+';
    rank = 'Xuất sắc';
  } else if (total >= 8.5) {
    letter = 'A';
    rank = 'Giỏi';
  } else if (total >= 8.0) {
    letter = 'B+';
    rank = 'Khá';
  } else if (total >= 7.0) {
    letter = 'B';
    rank = 'Khá';
  } else if (total >= 6.5) {
    letter = 'C+';
    rank = 'Trung bình Khá';
  } else if (total >= 5.5) {
    letter = 'C';
    rank = 'Trung bình';
  } else if (total >= 5.0) {
    letter = 'D+';
    rank = 'Trung bình Yếu';
  } else if (total >= 4.0) {
    letter = 'D';
    rank = 'Yếu';
  }
  return { total, letter, rank };
}

// Student Course Enrollments and Grades
// -------------------------------------------------------------
// HK1 Enrollments
const hk1StudentCourses = {
  'SV20210001': [
    { courseId: 'CS102', qt: 8.5, thi: 8.5 },
    { courseId: 'CS403', qt: 8.0, thi: 8.0 },
    { courseId: 'IT301', qt: 8.5, thi: 9.0 },
    { courseId: 'CTH574T', qt: 9.0, thi: 9.5 },
    { courseId: 'EE201', qt: 7.5, thi: 8.0 }
  ],
  'SV20210002': [
    { courseId: 'CS101', qt: 6.5, thi: 7.0 },
    { courseId: 'EC204', qt: 7.0, thi: 7.5 },
    { courseId: 'KT102', qt: 7.5, thi: 7.0 },
    { courseId: 'IT301', qt: 7.0, thi: 7.5 },
    { courseId: 'CS403', qt: 6.0, thi: 7.0 }
  ],
  'SV20210003': [
    { courseId: 'ME101', qt: 6.5, thi: 6.5 },
    { courseId: 'EE201', qt: 6.0, thi: 6.5 },
    { courseId: 'CS101', qt: 6.0, thi: 6.0 },
    { courseId: 'CS403', qt: 6.0, thi: 6.5 },
    { courseId: 'KT101', qt: 6.5, thi: 6.0 }
  ],
  'SV20210011': [
    { courseId: 'EC204', qt: 8.5, thi: 9.0 },
    { courseId: 'KT102', qt: 8.5, thi: 8.5 },
    { courseId: 'CS102', qt: 8.0, thi: 8.5 },
    { courseId: 'IT301', qt: 8.0, thi: 8.0 },
    { courseId: 'CS403', qt: 8.0, thi: 8.5 }
  ],
  'SV20210017': [
    { courseId: 'EC204', qt: 9.0, thi: 9.5 },
    { courseId: 'KT102', qt: 9.0, thi: 9.0 },
    { courseId: 'CS102', qt: 9.0, thi: 9.0 },
    { courseId: 'CS403', qt: 8.5, thi: 9.0 },
    { courseId: 'IT301', qt: 9.0, thi: 9.0 }
  ],
  'SV20210025': [
    { courseId: 'CS102', qt: 9.5, thi: 10.0 },
    { courseId: 'CS403', qt: 9.5, thi: 9.5 },
    { courseId: 'IT301', qt: 9.5, thi: 9.5 },
    { courseId: 'CTH574T', qt: 9.5, thi: 10.0 },
    { courseId: 'EE201', qt: 9.0, thi: 9.5 }
  ],
  'SV20210038': [
    { courseId: 'CS102', qt: 9.0, thi: 9.0 },
    { courseId: 'ME101', qt: 8.5, thi: 9.0 },
    { courseId: 'EE201', qt: 9.0, thi: 9.0 },
    { courseId: 'CS403', qt: 8.5, thi: 9.0 },
    { courseId: 'EC204', qt: 9.0, thi: 9.5 }
  ],
  'SV20210042': [
    { courseId: 'CS102', qt: 8.5, thi: 9.0 },
    { courseId: 'CS403', qt: 8.5, thi: 9.0 },
    { courseId: 'IT301', qt: 8.5, thi: 8.5 },
    { courseId: 'CTH574T', qt: 9.0, thi: 9.0 },
    { courseId: 'EE201', qt: 8.0, thi: 8.5 }
  ],
  'SV20220105': [
    { courseId: 'CS102', qt: 8.5, thi: 8.5 },
    { courseId: 'CS403', qt: 8.0, thi: 8.5 },
    { courseId: 'IT301', qt: 8.5, thi: 8.5 },
    { courseId: 'CTH574T', qt: 8.5, thi: 9.0 },
    { courseId: 'EE201', qt: 8.0, thi: 8.0 }
  ],
  'SV20220118': [
    { courseId: 'EE201', qt: 8.0, thi: 8.0 },
    { courseId: 'CS101', qt: 8.0, thi: 8.5 },
    { courseId: 'CS403', qt: 7.5, thi: 8.0 },
    { courseId: 'IT301', qt: 8.0, thi: 8.0 },
    { courseId: 'ME101', qt: 8.0, thi: 8.5 }
  ],
  'SV20220142': [
    { courseId: 'ME101', qt: 7.5, thi: 8.0 },
    { courseId: 'EE201', qt: 7.0, thi: 7.5 },
    { courseId: 'CS101', qt: 7.5, thi: 7.5 },
    { courseId: 'KT101', qt: 7.0, thi: 7.5 },
    { courseId: 'EC204', qt: 7.5, thi: 8.0 }
  ],
  'SV20220189': [
    { courseId: 'EC204', qt: 8.0, thi: 8.0 },
    { courseId: 'KT102', qt: 8.0, thi: 8.0 },
    { courseId: 'CS101', qt: 7.5, thi: 7.5 },
    { courseId: 'IT301', qt: 7.5, thi: 8.0 },
    { courseId: 'CS403', qt: 7.5, thi: 8.0 }
  ],
  'SV20190078': [
    { courseId: 'CS101', qt: 5.5, thi: 6.0 },
    { courseId: 'CS403', qt: 5.5, thi: 6.0 },
    { courseId: 'EC204', qt: 6.0, thi: 6.0 },
    { courseId: 'KT101', qt: 5.5, thi: 6.0 }
  ],
  'SV20210004': [
    { courseId: 'KT102', qt: 6.5, thi: 7.0 },
    { courseId: 'CTH574T', qt: 6.0, thi: 6.5 }
  ]
};

// HK2 Enrollments
const hk2StudentCourses = {
  'SV20210001': [
    { courseId: 'CS202', qt: 8.5, thi: 8.5 },
    { courseId: 'CS404', qt: 8.0, thi: 8.5 },
    { courseId: 'IT302', qt: 8.5, thi: 9.0 },
    { courseId: 'QT202', qt: 8.0, thi: 8.5 },
    { courseId: 'EC205', qt: 8.5, thi: 8.0 }
  ],
  'SV20210002': [
    { courseId: 'CS201', qt: 7.0, thi: 7.0 },
    { courseId: 'EC205', qt: 7.5, thi: 7.0 },
    { courseId: 'KT201', qt: 7.0, thi: 7.5 },
    { courseId: 'QT202', qt: 7.0, thi: 7.0 },
    { courseId: 'CS404', qt: 7.0, thi: 7.0 }
  ],
  'SV20210003': [
    { courseId: 'ME202', qt: 6.5, thi: 7.0 },
    { courseId: 'CS201', qt: 6.5, thi: 6.5 },
    { courseId: 'CS404', qt: 6.0, thi: 6.5 },
    { courseId: 'QT202', qt: 6.5, thi: 6.5 },
    { courseId: 'IT302', qt: 6.5, thi: 6.5 }
  ],
  'SV20210011': [
    { courseId: 'EC205', qt: 8.5, thi: 9.0 },
    { courseId: 'KT201', qt: 8.5, thi: 8.5 },
    { courseId: 'CS202', qt: 8.5, thi: 8.5 },
    { courseId: 'QT202', qt: 8.0, thi: 8.5 },
    { courseId: 'CS404', qt: 8.0, thi: 8.5 }
  ],
  'SV20210017': [
    { courseId: 'EC205', qt: 9.0, thi: 9.5 },
    { courseId: 'KT201', qt: 9.0, thi: 9.0 },
    { courseId: 'CS202', qt: 9.0, thi: 9.0 },
    { courseId: 'CS404', qt: 8.5, thi: 9.0 },
    { courseId: 'IT302', qt: 9.0, thi: 9.0 }
  ],
  'SV20210025': [
    { courseId: 'CS202', qt: 9.5, thi: 10.0 },
    { courseId: 'CS404', qt: 9.5, thi: 9.5 },
    { courseId: 'IT302', qt: 9.5, thi: 9.5 },
    { courseId: 'QT202', qt: 9.0, thi: 9.5 },
    { courseId: 'EC205', qt: 9.0, thi: 9.5 }
  ],
  'SV20210038': [
    { courseId: 'CS201', qt: 9.0, thi: 9.0 },
    { courseId: 'ME202', qt: 9.0, thi: 9.0 },
    { courseId: 'CS404', qt: 8.5, thi: 9.0 },
    { courseId: 'IT302', qt: 8.5, thi: 9.0 },
    { courseId: 'EC205', qt: 9.0, thi: 9.0 }
  ],
  'SV20210042': [
    { courseId: 'CS202', qt: 8.5, thi: 9.0 },
    { courseId: 'CS404', qt: 8.5, thi: 8.5 },
    { courseId: 'IT302', qt: 8.5, thi: 9.0 },
    { courseId: 'QT202', qt: 8.5, thi: 8.5 },
    { courseId: 'KT201', qt: 8.5, thi: 8.5 }
  ],
  'SV20220105': [
    { courseId: 'CS202', qt: 8.5, thi: 8.5 },
    { courseId: 'CS404', qt: 8.5, thi: 8.5 },
    { courseId: 'IT302', qt: 8.5, thi: 8.5 },
    { courseId: 'QT202', qt: 8.0, thi: 8.5 },
    { courseId: 'EC205', qt: 8.0, thi: 8.0 }
  ],
  'SV20220118': [
    { courseId: 'CS201', qt: 8.0, thi: 8.0 },
    { courseId: 'CS404', qt: 8.0, thi: 8.5 },
    { courseId: 'IT302', qt: 8.0, thi: 8.0 },
    { courseId: 'ME202', qt: 8.0, thi: 8.0 },
    { courseId: 'EC205', qt: 7.5, thi: 8.0 }
  ],
  'SV20220142': [
    { courseId: 'ME202', qt: 7.5, thi: 8.0 },
    { courseId: 'CS201', qt: 7.5, thi: 7.5 },
    { courseId: 'KT201', qt: 7.0, thi: 7.5 },
    { courseId: 'CS404', qt: 7.0, thi: 7.5 },
    { courseId: 'QT202', qt: 7.0, thi: 7.5 }
  ],
  'SV20220189': [
    { courseId: 'EC205', qt: 8.0, thi: 8.0 },
    { courseId: 'KT201', qt: 8.0, thi: 8.0 },
    { courseId: 'CS202', qt: 8.0, thi: 8.0 },
    { courseId: 'IT302', qt: 7.5, thi: 8.0 },
    { courseId: 'QT202', qt: 8.0, thi: 8.0 }
  ]
};

// Map course ID to course object
const courseMap = {};
hocPhan.forEach(c => { courseMap[c.id] = c; });

// Calculate enrolled counts for courses
const courseEnrolledCount = {};
hocPhan.forEach(c => { courseEnrolledCount[c.id] = 0; });

Object.values(hk1StudentCourses).forEach(list => {
  list.forEach(item => {
    courseEnrolledCount[item.courseId] = (courseEnrolledCount[item.courseId] || 0) + 1;
  });
});
Object.values(hk2StudentCourses).forEach(list => {
  list.forEach(item => {
    courseEnrolledCount[item.courseId] = (courseEnrolledCount[item.courseId] || 0) + 1;
  });
});

// Update hocPhan enrolled count
hocPhan.forEach(c => {
  c.enrolledCount = courseEnrolledCount[c.id] || 0;
});

// Calculate student credit totals and contracts
const PRICE_PER_CREDIT = 2000000; // 2,000,000 VND / credit

function buildContractsForSemester(hkId, semName, studentCoursesMap, codePrefix) {
  const result = [];
  let seq = 1;

  for (const [studentId, courses] of Object.entries(studentCoursesMap)) {
    const s = sinhVien.find(x => x.id === studentId);
    let totalCredits = 0;
    courses.forEach(c => {
      const hp = courseMap[c.courseId];
      if (!hp) throw new Error('Course not found: ' + c.courseId);
      totalCredits += hp.credits;
    });

    const tuitionAmount = totalCredits * PRICE_PER_CREDIT;
    let scholarship = 0;

    // Scholarship rules: GPA >= 3.8 -> 20%, GPA >= 3.6 -> 10%
    if (s.gpa >= 3.80) {
      scholarship = Math.round(tuitionAmount * 0.20);
    } else if (s.gpa >= 3.60) {
      scholarship = Math.round(tuitionAmount * 0.10);
    } else if (studentId === 'SV20210003') {
      scholarship = 2000000; // Policy discount for disadvantaged student
    }

    const netPayable = tuitionAmount - scholarship;
    let paidAmount = 0;
    let paymentStatus = 'PENDING';

    if (s.status === 'ON_LEAVE') {
      paidAmount = 0;
      paymentStatus = 'OVERDUE';
    } else if (hkId === 1) {
      // Semester 1 payment statuses
      if (['SV20210001', 'SV20210011', 'SV20210017', 'SV20210025', 'SV20210038', 'SV20210042', 'SV20220105', 'SV20220118'].includes(studentId)) {
        paidAmount = netPayable;
        paymentStatus = 'PAID';
      } else if (studentId === 'SV20210002') {
        paidAmount = 15000000;
        paymentStatus = 'PARTIAL';
      } else if (studentId === 'SV20220142') {
        paidAmount = 13000000;
        paymentStatus = 'PARTIAL';
      } else if (studentId === 'SV20220189') {
        paidAmount = 10000000;
        paymentStatus = 'PARTIAL';
      } else {
        paidAmount = 0;
        paymentStatus = 'PENDING';
      }
    } else if (hkId === 2) {
      // Semester 2 payment statuses
      if (['SV20210011', 'SV20210017', 'SV20210025', 'SV20210038', 'SV20220105'].includes(studentId)) {
        paidAmount = netPayable;
        paymentStatus = 'PAID';
      } else if (['SV20210001', 'SV20220118', 'SV20220189'].includes(studentId)) {
        paidAmount = Math.round(netPayable / 2);
        paymentStatus = 'PARTIAL';
      } else {
        paidAmount = 0;
        paymentStatus = 'PENDING';
      }
    }

    const amountDue = netPayable - paidAmount;
    const contractCode = `HDHP-${hkId === 1 ? '241' : '242'}-${studentId.replace('SV', '')}`;

    result.push({
      contractCode,
      studentId,
      hkId,
      semester: semName,
      totalCredits,
      tuitionAmount,
      scholarship,
      paidAmount,
      amountDue,
      paymentStatus,
      studentGpa: s.gpa
    });
  }

  return result;
}

const contractsHk1 = buildContractsForSemester(1, '2024 - 2025 HK1', hk1StudentCourses, '2025');
const contractsHk2 = buildContractsForSemester(2, '2024 - 2025 HK2', hk2StudentCourses, '2025-2');

// Generate SQL Script
let sql = `-- =============================================================================
-- 02_seed_v2.sql / V2__seed_initial_data.sql
-- Fully Synchronized Seed Data (Courses, Grades, and Tuition Contracts)
-- Tuition Rule: 2,000,000 VND / credit. Complete grades and contracts for all students.
-- Supports duplicate course names with distinct IDs and credit counts (e.g., CS101 2 credits vs CS102 3 credits).
-- =============================================================================

-- 1. Academic Years (nam_hoc)
INSERT INTO nam_hoc (id_nam_hoc, ten_nam_hoc, nam_bat_dau, nam_ket_thuc)
VALUES
${namHoc.map(n => `    (${n.id}, '${n.name}', ${n.start}, ${n.end})`).join(',\n')}
ON CONFLICT (id_nam_hoc) DO UPDATE SET
    ten_nam_hoc = EXCLUDED.ten_nam_hoc,
    nam_bat_dau = EXCLUDED.nam_bat_dau,
    nam_ket_thuc = EXCLUDED.nam_ket_thuc;

-- 2. Departments / Faculties (khoa)
INSERT INTO khoa (id_khoa, ma_khoa, ten_khoa, truong_khoa, base_node_affinity)
VALUES
${khoa.map(k => `    (${k.id}, '${k.code}', '${k.name}', '${k.head}', ${k.node})`).join(',\n')}
ON CONFLICT (id_khoa) DO UPDATE SET
    ten_khoa = EXCLUDED.ten_khoa,
    truong_khoa = EXCLUDED.truong_khoa,
    base_node_affinity = EXCLUDED.base_node_affinity;

-- 3. Semesters (hk)
INSERT INTO hk (id_hk, ma_hk, ten_hk, hoc_ky_so, id_nam_hoc, id_khoa)
VALUES
${hk.map(h => `    (${h.id}, '${h.code}', '${h.name}', ${h.num}, ${h.yearId}, ${h.deptId})`).join(',\n')}
ON CONFLICT (id_hk) DO UPDATE SET
    ma_hk = EXCLUDED.ma_hk,
    ten_hk = EXCLUDED.ten_hk,
    hoc_ky_so = EXCLUDED.hoc_ky_so,
    id_nam_hoc = EXCLUDED.id_nam_hoc,
    id_khoa = EXCLUDED.id_khoa;

-- 4. Students (sinh_vien)
INSERT INTO sinh_vien (id_sinhvien, ho_ten, ngay_sinh, gioi_tinh, id_khoa, gpa, gpa_trend, trang_thai, updated_at)
VALUES
${sinhVien.map(s => `    ('${s.id}', '${s.name}', '${s.dob}', '${s.gender}', ${s.deptId}, ${s.gpa.toFixed(2)}, ${s.trend.toFixed(2)}, '${s.status}', CURRENT_TIMESTAMP)`).join(',\n')}
ON CONFLICT (id_sinhvien) DO UPDATE SET
    ho_ten = EXCLUDED.ho_ten,
    ngay_sinh = EXCLUDED.ngay_sinh,
    gioi_tinh = EXCLUDED.gioi_tinh,
    id_khoa = EXCLUDED.id_khoa,
    gpa = EXCLUDED.gpa,
    gpa_trend = EXCLUDED.gpa_trend,
    trang_thai = EXCLUDED.trang_thai;

-- 5. Courses (hoc_phan)
-- Supports duplicate course names with distinct IDs and credit counts (e.g., CS101: 2 credits, CS102: 3 credits)
INSERT INTO hoc_phan (ma_hp, ten_hp, so_tinh_chi, so_tin_chi, id_khoa, semester, lecturer_name, enrolled_count)
VALUES
${hocPhan.map(hp => `    ('${hp.id}', '${hp.name}', ${hp.credits}, ${hp.credits}, ${hp.deptId}, '${hp.semester}', '${hp.lecturer}', ${hp.enrolledCount})`).join(',\n')}
ON CONFLICT (ma_hp) DO UPDATE SET
    ten_hp = EXCLUDED.ten_hp,
    so_tinh_chi = EXCLUDED.so_tinh_chi,
    so_tin_chi = EXCLUDED.so_tin_chi,
    id_khoa = EXCLUDED.id_khoa,
    semester = EXCLUDED.semester,
    lecturer_name = EXCLUDED.lecturer_name,
    enrolled_count = EXCLUDED.enrolled_count;

-- 6. Semester Course Offerings (hk_hoc_phan) - 2,000,000 VND / credit
INSERT INTO hk_hoc_phan (id_hk, ma_hp, giang_vien, so_luong_dang_ky, don_gia_tin_chi)
VALUES
${hocPhan.map(hp => {
  const hkItem = hk.find(h => h.code === hp.semester) || hk[0];
  return `    (${hkItem.id}, '${hp.id}', '${hp.lecturer}', ${hp.enrolledCount}, ${PRICE_PER_CREDIT})`;
}).join(',\n')}
ON CONFLICT (id_hk, ma_hp) DO UPDATE SET
    giang_vien = EXCLUDED.giang_vien,
    so_luong_dang_ky = EXCLUDED.so_luong_dang_ky,
    don_gia_tin_chi = EXCLUDED.don_gia_tin_chi;

-- 7. Student Semester Registrations (hk_sinh_vien)
-- Registered credits match the exact sum of enrolled course credits
INSERT INTO hk_sinh_vien (id_hk, id_sinh_vien, so_tin_chi_dang_ky, gpa_hoc_ky, trang_thai)
VALUES
${[...contractsHk1, ...contractsHk2].map(c => {
  const s = sinhVien.find(x => x.id === c.studentId);
  return `    (${c.hkId}, '${c.studentId}', ${c.totalCredits}, ${s.gpa.toFixed(2)}, '${s.status}')`;
}).join(',\n')}
ON CONFLICT (id_hk, id_sinh_vien) DO UPDATE SET
    so_tin_chi_dang_ky = EXCLUDED.so_tin_chi_dang_ky,
    gpa_hoc_ky = EXCLUDED.gpa_hoc_ky,
    trang_thai = EXCLUDED.trang_thai;

-- 8. Detailed Student Grades (diem_so)
-- Grading Formula: total_score = 0.4 * midterm + 0.6 * final
DELETE FROM diem_so;
INSERT INTO diem_so (id_sinhvien, ma_hp, id_hk, semester, diem_qt, diem_thi, diem_tong_ket, diem_chu, xep_loai, trang_thai, updated_at)
VALUES
`;

const diemRows = [];
// HK1 grades
for (const [studentId, courses] of Object.entries(hk1StudentCourses)) {
  for (const c of courses) {
    const { total, letter, rank } = calcGrade(c.qt, c.thi);
    diemRows.push(`    ('${studentId}', '${c.courseId}', 1, '2024 - 2025 HK1', ${c.qt.toFixed(2)}, ${c.thi.toFixed(2)}, ${total.toFixed(2)}, '${letter}', '${rank}', 'SAVED', CURRENT_TIMESTAMP)`);
  }
}
// HK2 grades
for (const [studentId, courses] of Object.entries(hk2StudentCourses)) {
  for (const c of courses) {
    const { total, letter, rank } = calcGrade(c.qt, c.thi);
    diemRows.push(`    ('${studentId}', '${c.courseId}', 2, '2024 - 2025 HK2', ${c.qt.toFixed(2)}, ${c.thi.toFixed(2)}, ${total.toFixed(2)}, '${letter}', '${rank}', 'SAVED', CURRENT_TIMESTAMP)`);
  }
}

sql += diemRows.join(',\n');
sql += `
ON CONFLICT (id_sinhvien, ma_hp, id_hk) DO UPDATE SET
    diem_qt = EXCLUDED.diem_qt,
    diem_thi = EXCLUDED.diem_thi,
    diem_tong_ket = EXCLUDED.diem_tong_ket,
    diem_chu = EXCLUDED.diem_chu,
    xep_loai = EXCLUDED.xep_loai,
    trang_thai = EXCLUDED.trang_thai,
    updated_at = EXCLUDED.updated_at;

-- 9. Tuition Contracts (hd_hoc_phi)
-- Synchronized Financial Logic:
--   - tuition_amount = registered_credits * 2,000,000 VND / credit
--   - scholarship_deduction: GPA >= 3.8 (20%), GPA 3.6-3.79 (10%)
--   - amount_due = tuition_amount - scholarship_deduction - paid_amount
DELETE FROM hd_hoc_phi;
INSERT INTO hd_hoc_phi (ma_hd, id_sinh_vien, id_hk, semester, so_tien_hoc_phi, mien_giam_hoc_bong, so_tien_da_dong, so_tien_con_no, trang_thai_thanh_toan, ngay_lap, updated_at)
VALUES
`;

const hdRows = [...contractsHk1, ...contractsHk2].map(c => {
  const dateStr = c.hkId === 1 ? '2024-09-05 08:30:00+07' : '2025-01-15 08:30:00+07';
  return `    ('${c.contractCode}', '${c.studentId}', ${c.hkId}, '${c.semester}', ${c.tuitionAmount}, ${c.scholarship}, ${c.paidAmount}, ${c.amountDue}, '${c.paymentStatus}', '${dateStr}', CURRENT_TIMESTAMP)`;
});

sql += hdRows.join(',\n');
sql += `
ON CONFLICT (id_sinh_vien, id_hk) DO UPDATE SET
    so_tien_hoc_phi = EXCLUDED.so_tien_hoc_phi,
    mien_giam_hoc_bong = EXCLUDED.mien_giam_hoc_bong,
    so_tien_da_dong = EXCLUDED.so_tien_da_dong,
    so_tien_con_no = EXCLUDED.so_tien_con_no,
    trang_thai_thanh_toan = EXCLUDED.trang_thai_thanh_toan,
    updated_at = EXCLUDED.updated_at;

-- 10. Authentication and Admin Accounts (admin)
INSERT INTO admin (username, password, ho_ten, vai_tro)
VALUES
    ('admin', 'admin123', 'Quản trị viên Hệ thống', 'ADMIN'),
    ('gv01',  '123456',   'TS. Nguyễn Văn An',      'LECTURER')
ON CONFLICT (username) DO UPDATE SET
    password = EXCLUDED.password,
    ho_ten = EXCLUDED.ho_ten,
    vai_tro = EXCLUDED.vai_tro;
`;

const rootDir = path.resolve(__dirname, '..');
const file1 = path.join(rootDir, 'project', 'sql', '02_seed_data.sql');
const file2 = path.join(rootDir, 'project', 'backend', 'src', 'main', 'resources', 'db', 'seed', 'V2__seed_initial_data.sql');

fs.writeFileSync(file1, sql, 'utf8');
fs.writeFileSync(file2, sql, 'utf8');

console.log('Seed SQL generated successfully!');
console.log(`- Courses count: ${hocPhan.length}`);
console.log(`- Grade rows: ${diemRows.length}`);
console.log(`- Contracts count: ${hdRows.length}`);
console.log(`- Written to ${file1}`);
console.log(`- Written to ${file2}`);
