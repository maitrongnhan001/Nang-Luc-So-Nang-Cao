# Kiểm thử bản deploy

Mục tiêu: https://ctk629.maitrongnhan.site/ — kiểm tra ngày 22/11/2026.

## Chạy lại

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File project/tests/deployed/smoke.ps1
```

Script gửi 26 GET tuần tự, timeout 15 giây/request, lưu kết quả tóm tắt vào `results.json`, không lưu hồ sơ sinh viên. Exit 1 nghĩa là có ca thất bại. GET có thể làm tăng bộ đếm hoặc làm nóng cache. Đây không phải load test hoặc kiểm thử giao diện. Có thể truyền `-BaseUrl` cho môi trường thử nghiệm.

## Lỗi xác nhận trên deploy

| ID | Cách tái hiện | Kỳ vọng | Thực tế | Mức độ |
|---|---|---|---|---|
| API-01 | GET `/api/students?page=abc&size=2` | 400, lỗi tham số | 500 INTERNAL_ERROR | Trung bình |
| API-02 | GET `/api/qa-no-such-endpoint` | 404 | 500 INTERNAL_ERROR | Trung bình |

Trang HTML trả 200 chỉ chứng minh máy chủ trả shell SPA; chưa chứng minh React render hoặc điều hướng đúng. Không dùng thời gian HTTPS toàn request để kết luận Redis có đạt dưới 1ms.

`page=-1` và `size=0` trả 200 do mã local chủ động clamp về page=0, size=1; chưa coi là lỗi. Nên ghi rõ quy ước này trong hợp đồng API.

## Nghi vấn từ mã local, chưa xác nhận trên deploy

Mã local ở commit `0d06d82`; không xác nhận trùng phiên bản đang deploy.

- `frontend/src/App.tsx`, `handleDeleteStudent`: không kiểm tra `res.ok`; HTTP 4xx/5xx vẫn có thể hiển thị thông báo xóa thành công. Thử trên staging bằng cách giả lập phản hồi DELETE 409/500 trong công cụ trình duyệt; kỳ vọng hiện lỗi và giữ bản ghi.
- `backend/.../ClusterMonitorService.java`: CPU/RAM/uptime/tablet counts được gán cố định; `clusterStable = upCount >= 3 || upCount >= 1` tương đương chỉ cần 1 node UP. Trạng thái này không đủ chứng minh Raft quorum, khả năng ghi hoặc failover Redis thực tế. Cần đối chiếu với trạng thái database/Sentinel thật.

## Ma trận kiểm thử tiếp theo cho nhóm

Chạy các ca ghi dữ liệu trên staging hoặc dữ liệu thử có mã tiền tố QA; ghi lại trước/sau và phương án dọn dữ liệu. Chưa chạy các ca sau trên deploy:

| Nhóm | Ca thử | Điều kiện đạt |
|---|---|---|
| Sinh viên | Thêm hợp lệ, trùng MSSV, thiếu tên, khoa không tồn tại, sửa, xóa có ràng buộc | Lưu đúng; lỗi 4xx rõ ràng; không mất dữ liệu liên quan |
| Tìm kiếm | MSSV, tên có dấu, ký tự %, _, khoảng trắng, kết quả rỗng | Kết quả/total/phân trang nhất quán; không hiển thị kết quả truy vấn cũ |
| Điểm | 0/10, -1/11, rỗng, số thập phân, hai người cập nhật đồng thời | Validation đúng; GPA và điểm tổng đúng; không ghi đè âm thầm |
| Cache | Đọc hai lần, cập nhật điểm rồi đọc từ backend khác | Phân biệt hit/miss; dữ liệu mới nhất sau invalidation |
| Học phí | Âm, đóng một phần, đóng đủ, đóng vượt, gửi lặp | Tổng phải thu/đã thu/nợ nhất quán; không thu trùng |
| Phân quyền | Truy cập chưa đăng nhập; tài khoản không đủ quyền gọi API ghi | Chặn theo yêu cầu phân quyền đã thống nhất |
| Giao diện | VI/EN, reload URL sâu, Back/Forward, 1920x1080 và màn hình nhỏ, mất mạng | Không trắng trang; báo lỗi hữu ích; thao tác bàn phím dùng được |
| Phân tán | Ngắt 1 node trong cửa sổ thử nghiệm, khôi phục, đổi Redis master | Đọc/ghi thử vẫn đúng; đo thời gian gián đoạn; kiểm tra vai trò thực tế và dữ liệu sau phục hồi |
| Tải | Tăng dần 1/5/10 người dùng trên staging | Ghi p50/p95, tỷ lệ lỗi, CPU/RAM; ngưỡng dừng do nhóm thống nhất |

Không dùng nút mô phỏng lỗi để kết luận cụm chịu được mất một máy vật lý. Mỗi lỗi cần URL, bước tái hiện, kỳ vọng/thực tế, thời điểm, traceId và ảnh hoặc phản hồi đã ẩn dữ liệu cá nhân.
