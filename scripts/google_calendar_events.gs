/**
 * Google Apps Script: Tự động thêm toàn bộ Lịch Học, Báo Cáo Đồ Án & Lịch Thi Thạc Sĩ (ĐH Cần Thơ - 2026)
 * Nguồn trích xuất:
 *  1. CSDL Nâng Cao (CTH612 / CTH574T) - Notes/lesson-1..4.md & BÀI TẬP NHÓM CUỐI HỌC PHẦN.pdf
 *  2. Trí Tuệ Nhân Tạo Nâng Cao (CTK601) - Note/Note-lession-1..3.md
 *  3. Kỹ Năng Công Nghệ / Nghiên Cứu (Tech Ability) - lession notes/note lession 1.md
 *
 * HƯỚNG DẪN SỬ DỤNG:
 *  1. Truy cập https://script.google.com/ -> Nhấn "Dự án mới" (New Project).
 *  2. Xóa code mặc định, dán toàn bộ nội dung file này vào và nhấn Ctrl+S (hoặc Cmd+S).
 *  3. Chọn hàm `addMasterProgramEventsToCalendar` trên thanh công cụ -> Nhấn "Chạy" (Run).
 *  4. Cấp quyền (Review Permissions -> Allow) để script tạo sự kiện và nhắc hẹn tự động vào Google Calendar.
 */

function addMasterProgramEventsToCalendar() {
  const calendar = CalendarApp.getDefaultCalendar();
  const timeZone = "Asia/Ho_Chi_Minh";

  const events = [
    // =========================================================================
    // 1. MÔN: KỸ NĂNG CÔNG NGHỆ / NGHIÊN CỨU (TECH ABILITY)
    // =========================================================================
    {
      title: "📚 [Tech Ability] Học & Thảo luận Chapter 2, 3, 4",
      date: "2026-10-25",
      startTime: "08:00",
      endTime: "11:30",
      color: CalendarApp.EventColor.CYAN,
      description: [
        "Môn học: Tech Ability (Kỹ năng công nghệ & Nghiên cứu)",
        "Nội dung: Chapter 2, 3, 4 (Theo ghi chú note lession 1.md)",
        "Chuẩn bị: Kiểm tra tiến độ bài báo Overleaf & dữ liệu Kaggle."
      ].join("\n")
    },
    {
      title: "📚 [Tech Ability] Học & Thảo luận Chapter 5, 6",
      date: "2026-11-01",
      startTime: "08:00",
      endTime: "11:30",
      color: CalendarApp.EventColor.CYAN,
      description: [
        "Môn học: Tech Ability (Kỹ năng công nghệ & Nghiên cứu)",
        "Nội dung: Chapter 5, 6 (Theo ghi chú note lession 1.md)"
      ].join("\n")
    },
    {
      title: "📝 [Tech Ability] Ôn tập Chapter 1, 2 & Kiểm tra giữa kỳ",
      date: "2026-11-10",
      startTime: "08:00",
      endTime: "11:30",
      color: CalendarApp.EventColor.YELLOW,
      description: [
        "Môn học: Tech Ability",
        "Nội dung: Chapter 1, 2 - Đánh giá quá trình & Bài tập cá nhân."
      ].join("\n")
    },
    {
      title: "🎤 [Tech Ability] Báo cáo Đồ án Cuối kỳ (Final Project - 70%)",
      date: "2026-11-22",
      startTime: "08:00",
      endTime: "11:30",
      color: CalendarApp.EventColor.RED,
      description: [
        "Môn học: Tech Ability",
        "Trọng số: 70% tổng điểm học phần (Nhóm 2 thành viên).",
        "Yêu cầu nộp:",
        "- File PDF xuất từ Overleaf kèm link project Overleaf.",
        "- Tổng hợp 5 bài báo khoa học (.bibtex), so sánh tóm tắt AI vs Nhóm.",
        "- Mô tả & trực quan hóa tập dữ liệu Kaggle."
      ].join("\n")
    },

    // =========================================================================
    // 2. MÔN: TRÍ TUỆ NHÂN TẠO NÂNG CAO (CTK601)
    // =========================================================================
    {
      title: "🎤 [CTK601 - AI Nâng Cao] Báo cáo Đồ án / Tiểu luận Môn học (40%)",
      date: "2026-11-07",
      startTime: "08:00",
      endTime: "11:30",
      color: CalendarApp.EventColor.ORANGE,
      description: [
        "Môn học: Trí Tuệ Nhân Tạo Nâng Cao (CTK601)",
        "Trọng số: 40% (Tiểu luận / Đồ án nhóm)",
        "Nội dung yêu cầu (Note-lession-3.md):",
        "- Hướng 1 (ML): Đối sánh 3-4 mô hình (KNN, Decision Tree, Logistic Regression, Random Forest/SVM), tách Train/Test độc lập, lập Confusion Matrix, tính Accuracy, Precision, Recall, F1-score, phân tích Overfitting/Underfitting.",
        "- Hướng 2 (Search): Không gian trạng thái (S0, Goal, Actions, Cost), cài đặt BFS/DFS/UCS và A* với hàm Heuristic Admissible & Consistent."
      ].join("\n")
    },
    {
      title: "🔥 [CTK601 - AI Nâng Cao] THI KẾT THÚC HỌC PHẦN (60%)",
      date: "2026-11-15",
      startTime: "08:00",
      endTime: "10:00",
      color: CalendarApp.EventColor.RED,
      description: [
        "Môn học: Trí Tuệ Nhân Tạo Nâng Cao (CTK601)",
        "Hình thức: Tự luận 4 câu (Trọng số 60% - lịch chính thức chuyển từ 31/10 sang 15/11).",
        "Trọng tâm ôn tập (Note-lession-1..3.md):",
        "1. Tìm kiếm không gian trạng thái: BFS, DFS, UCS (f=g), Greedy (f=h), A* (f=g+h) & tính chất Admissible/Consistent.",
        "2. Bài toán thỏa mãn ràng buộc (CSP): Đồ thị ràng buộc, Backtracking, Forward Checking.",
        "3. Tiền xử lý dữ liệu: Chuẩn hóa Z-score, Min-Max, độ đo khoảng cách định danh d(i,j) = (p-m)/p.",
        "4. Học máy: KNN (phân loại/hồi quy), Cây quyết định (công thức Gini Impurity vs Entropy), Confusion Matrix (TP, TN, FP, FN, Accuracy, Precision, Recall, F1) & Accuracy Paradox."
      ].join("\n")
    },

    // =========================================================================
    // 3. MÔN: CƠ SỞ DỮ LIỆU NÂNG CAO (CTH612 / CTH574T) - ĐỒ ÁN & THI CUỐI KỲ
    // =========================================================================
    {
      title: "🛠️ [CTH574T - CSDL Nâng Cao] Milestone 1: Hoàn tất Cụm 4 Node YugabyteDB + Redis qua Tailscale",
      date: "2026-11-02",
      startTime: "19:30",
      endTime: "21:30",
      color: CalendarApp.EventColor.BLUE,
      description: [
        "Môn học: Cơ sở dữ liệu nâng cao (CTH612 / CTH574T)",
        "Mục tiêu kỹ thuật (Chiếm 30% điểm Cài đặt & Triển khai):",
        "- Kết nối đủ 4 máy vật lý (macOS + Windows WSL 2) qua mạng Tailscale VPN.",
        "- Đồng bộ phiên bản YugabyteDB 2026.1.2.0 (RF=3) và Redis + Sentinel (Quorum 3/4).",
        "- Nạp schema (01_schema_yugabyte.sql) và dữ liệu mẫu phân tán (02_seed_data.sql)."
      ].join("\n")
    },
    {
      title: "💻 [CTH574T - CSDL Nâng Cao] Milestone 2: Hoàn thiện Web Dashboard & Kịch bản Benchmark/Failover",
      date: "2026-11-29",
      startTime: "19:30",
      endTime: "21:30",
      color: CalendarApp.EventColor.BLUE,
      description: [
        "Môn học: Cơ sở dữ liệu nâng cao (CTH612 / CTH574T)",
        "Mục tiêu kỹ thuật (Chiếm 30% điểm Tích hợp đa mô hình & Truy vấn phân tán):",
        "- Tích hợp 5 màn hình Web UI (theo thiết kế Canva DAHYcLwTldk).",
        "- Kiểm thử luồng Read-Through Cache (<1ms), Write-Invalidate, ZSET Leaderboard.",
        "- Chạy script benchmark.py đo độ trễ Truy vấn cục bộ vs Truy vấn phân tán và test rút mạng Auto-Failover."
      ].join("\n")
    },
    {
      title: "📑 [CTH574T - CSDL Nâng Cao] Milestone 3: Chốt Báo cáo (10-15 trang) & Tổng duyệt Slide Demo",
      date: "2026-12-12",
      startTime: "19:30",
      endTime: "21:30",
      color: CalendarApp.EventColor.ORANGE,
      description: [
        "Môn học: Cơ sở dữ liệu nâng cao (CTH612 / CTH574T) - Trọng số Đồ án: 50%",
        "Kiểm tra 3 sản phẩm nộp bắt buộc (Theo BÀI TẬP NHÓM CUỐI HỌC PHẦN.pdf):",
        "1. Báo cáo kỹ thuật (10-15 trang Word/PDF): Kiến trúc, mô hình dữ liệu, cơ chế phân tán, phân tích CAP, kết quả đo.",
        "2. Mã nguồn & script cấu hình (file nén): Script cài đặt, kết nối và truy vấn phân tán.",
        "3. Slide thuyết trình (10-12 phút - Canva DAHYcDdH3qs): Tổng duyệt demo 4 thành viên."
      ].join("\n")
    },
    {
      title: "🔥 [CTH612/CTH574T - CSDL Nâng Cao] THI CUỐI KỲ & BÁO CÁO ĐỒ ÁN (50% + 50%)",
      date: "2026-12-19",
      startTime: "08:00",
      endTime: "11:30",
      color: CalendarApp.EventColor.RED,
      description: [
        "Môn học: Cơ sở dữ liệu nâng cao (CTH612 / CTH574T) - GV: TS. Phạm Thị Ngọc Diễm",
        "Trọng số: 50% Thi cuối kỳ + 50% Báo cáo nhóm.",
        "Trọng tâm ôn thi lý thuyết & bài tập (Notes/lesson-1..4.md):",
        "1. Phân đoạn ngang nguyên thủy & dẫn xuất (Horizontal & Derived Horizontal Fragmentation).",
        "2. Phân đoạn dọc (Vertical Fragmentation): Ma trận sử dụng (AU), Ma trận thân thuộc (AA), giải thuật năng lượng liên kết (BEA), tìm điểm cắt tối ưu Z = CTQ*CBQ - COQ^2.",
        "3. Phân đoạn hỗn hợp (Hybrid Fragmentation) & Bài toán cấp phát dữ liệu tối ưu (Data Allocation).",
        "4. Kiểm tra 3 quy tắc đúng đắn: Tính đầy đủ (Completeness), Tính tái thiết (Reconstructibility), Tính tách biệt (Disjointness).",
        "5. SQL mở rộng (SQL:1999 Recursive, SQL:2003 Window Functions, SQL:2011 Temporal Tables, SQL:2016 MATCH_RECOGNIZE), NewSQL & NoSQL."
      ].join("\n")
    }
  ];

  let createdCount = 0;

  events.forEach(item => {
    const startDateTime = new Date(`${item.date}T${item.startTime}:00+07:00`);
    const endDateTime = new Date(`${item.date}T${item.endTime}:00+07:00`);

    // Kiểm tra tránh tạo trùng nếu chạy script nhiều lần
    const existing = calendar.getEvents(startDateTime, endDateTime, { search: item.title });
    if (existing.length > 0) {
      Logger.log(`⏩ Đã tồn tại, bỏ qua: ${item.title} (${item.date})`);
      return;
    }

    const event = calendar.createEvent(item.title, startDateTime, endDateTime, {
      description: item.description,
      location: "Trường CNTT & TT - Đại học Cần Thơ"
    });

    if (item.color) {
      event.setColor(item.color);
    }

    // Đặt lịch nhắc tự động:
    // - Nhắc trước 3 ngày (4320 phút) qua Email
    // - Nhắc trước 1 ngày (1440 phút) qua Popup điện thoại/máy tính
    // - Nhắc trước 60 phút qua Popup
    event.removeAllReminders();
    event.addEmailReminder(4320);
    event.addPopupReminder(1440);
    event.addPopupReminder(60);

    createdCount++;
    Logger.log(`✅ Đã tạo sự kiện: ${item.title} (${item.date})`);
  });

  Logger.log(`🎉 Hoàn tất! Đã thêm mới ${createdCount} sự kiện vào Google Calendar.`);
}
