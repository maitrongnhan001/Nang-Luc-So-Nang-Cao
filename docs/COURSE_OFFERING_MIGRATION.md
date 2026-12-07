# Chuyển lịch học và trạng thái sang bảng học kỳ–học phần

Năm cột `ngay_bat_dau_dang_ky`, `ngay_bat_dau`, `ngay_ket_thuc`, `ngay_huy`, `trang_thai` được chuyển từ `hoc_phan` sang `hoc_ky_hoc_phan`. Khóa dữ liệu mới là `(id_hoc_ky, ma_hoc_phan)`. Các thuộc tính khác của danh mục học phần giữ nguyên.

## Database đã có dữ liệu

Áp dụng migration mới `V202612070001__move_course_schedule_to_offerings.sql` qua Flyway sau V4. Không sửa hoặc chạy lại V3 trên database đang dùng.

Migration thực hiện:

1. Kiểm tra mọi `hoc_phan.hoc_ky` có mã học kỳ tương ứng trong `hoc_ky.ma_hoc_ky`. Nếu không khớp, dừng trước khi chuyển dữ liệu để người quản trị sửa mapping học kỳ.
2. Thêm năm cột vào bảng đích; tạo dòng học kỳ–học phần hiện tại nếu đang thiếu.
3. Chuyển dữ liệu vào đúng học kỳ hiện tại của mỗi môn. Các giá trị riêng đã có ở bảng đích được giữ lại. Không sao chép lịch của một kỳ sang các kỳ khác; những kỳ không có lịch trước đây vẫn để ngày NULL.
4. Đặt mặc định trạng thái `REGISTRATION`, sau đó bỏ năm cột khỏi `hoc_phan`. Không dùng DROP CASCADE.

Đây là thay đổi cần triển khai cùng backend mới. Tạm dừng backend và scheduler cũ trước khi migrate, áp dụng migration, rồi chạy backend mới. Sao lưu database trước khi triển khai. Không để backend cũ tiếp tục ghi vào các cột vừa chuyển.

File `.sql.conf` đặt `executeInTransaction=false` theo cách chạy DDL hiện có của project. [YugabyteDB không bật transactional DDL theo mặc định](https://docs.yugabyte.com/stable/architecture/transactions/transactional-ddl/); migration không yêu cầu bật tính năng thử nghiệm đó. Do các bước không được rollback toàn bộ như một transaction PostgreSQL, nếu migration lỗi giữa chừng cần kiểm tra trạng thái schema và lịch sử Flyway trước khi chạy lại. Các cột nguồn chỉ bị bỏ ở câu ALTER cuối, sau khi copy hoàn tất.

## Backend

- `CourseOffering` ánh xạ bảng `hoc_ky_hoc_phan` bằng khóa ghép; `AcademicSemester` ánh xạ mã học kỳ.
- `Course` đọc/ghi lịch và trạng thái của offering tương ứng với `Course.semester`. Việc cập nhật trạng thái tự động và hủy môn lưu vào offering, không còn ghi vào các cột lịch trên `hoc_phan`.
- Tạo môn lưu cả danh mục và offering trong một transaction. Sửa lịch lọc theo cả mã môn và ID học kỳ. Đổi mã môn giữ nguyên các offering của mọi kỳ.
- Hủy môn/hủy đăng ký chỉ xóa đăng ký của kỳ hiện tại. Lọc hợp đồng/bảng điểm và snapshot Agent tra trạng thái theo học kỳ của bản ghi điểm.
- Payload API giữ nguyên; không cần đổi frontend. API hiện vẫn chọn kỳ qua `hoc_phan.hoc_ky`, chưa bổ sung quản lý nhiều offering cùng lúc trên UI.

`project/sql/01_schema_yugabyte.sql` cũng được cập nhật cho trường hợp tạo database mới. Script này có DROP TABLE ở phần đầu: chỉ dùng cho database thử nghiệm mới, không dùng để nâng cấp dữ liệu đang hoạt động.

## Kiểm tra

Chạy test Java 21/Maven bằng `mvn clean test` trong `project/backend`.

Để chạy thêm `CourseScheduleMigrationTest` và `CourseOfferingPersistenceTest`, đặt `TEST_DATABASE_URL`, `TEST_DATABASE_USER`, `TEST_DATABASE_PASSWORD` trỏ đến PostgreSQL/YugabyteDB thử nghiệm riêng. Test tạo các schema có tiền tố `course_schedule_qa_` hoặc `course_offering_qa_`, chạy migration rồi dọn đúng schema của test. Không dùng database production.

Các ca kiểm tra gồm: backfill đúng kỳ và tạo offering còn thiếu, không làm đổi kỳ khác, dừng khi học kỳ không tồn tại, bỏ cột nguồn, JPA đọc lại lịch sau khi tạo, sửa/đổi mã môn và hủy đúng offering.

Kết quả ngày 07/12/2026: 28 test backend đạt, không có test thất bại hoặc bị skip; trong đó có 7 test migration/JPA trên PostgreSQL 14 native cục bộ. Chưa áp dụng migration lên database triển khai và chưa chạy xác minh trên cụm YugabyteDB thật.

## Sửa lỗi trạng thái khi đã kết thúc

Học phần chưa bị hủy chuyển sang `COMPLETED` ngay khi `now >= endDate`, trước các điều kiện tự hủy do thiếu giảng viên hoặc ít hơn 5 sinh viên. Đóng đăng ký kể cả khi ngày bắt đầu bị thiếu. Bản ghi đã lưu `CANCELLED` vẫn được giữ nguyên: hiện chưa có trường phân biệt hủy thủ công với hủy nhầm do lỗi cũ, nên cần đối chiếu trước khi sửa dữ liệu lịch sử.

Sau bản sửa này: 37 test backend đạt, gồm 8 ca biên vòng đời học phần và một ca JPA bổ sung xác minh trạng thái `COMPLETED`, ngày hủy rỗng, điểm/đăng ký được giữ nguyên. Không áp dụng thay đổi dữ liệu lên database triển khai.
