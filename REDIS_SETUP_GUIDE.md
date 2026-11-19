# Hướng Dẫn Thiết Lập Cụm Redis Master-Replica + Sentinel Qua Tailscale (macOS & Windows WSL 2)

> **Mô hình triển khai:**
> - **Master Node (Node 1):** MacBook (macOS Native chạy qua Homebrew). IP Tailscale: `100.70.94.89`
> - **Worker Nodes (Node 2, 3, 4):** Windows PC chạy qua **WSL 2 (Ubuntu)**.
> - **Mạng kết nối:** **Tailscale Mesh VPN** (dải IP tĩnh `100.x.y.z`).
> - **Chịu lỗi tự động:** **Redis Sentinel** (Quorum = 2, tự động phát hiện node chết và bầu Master mới trong 3 giây).

---

## 📌 Bảng Quy Ước Cấu Hình Cụm

| Thiết bị | Vai trò | Hệ điều hành | IP Tailscale thực tế | Cổng Redis | Cổng Sentinel |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Node 1 (Nhóm trưởng)** | **Redis Master** | **macOS (Native)** | **`100.70.94.89`** | `6379` | `26379` |
| **Node 2** | **Redis Worker 1** | **Windows WSL 2** | **`100.105.243.65`** | `6379` | `26379` |
| **Node 3** | **Redis Worker 2** | **Windows WSL 2** | `<IP_TAILSCALE_NODE3>` | `6379` | `26379` |
| **Node 4** | **Redis Worker 3** | **Windows WSL 2** | `<IP_TAILSCALE_NODE4>` | `6379` | `26379` |

---

## PHẦN 1: Thiết Lập Redis Master Trên MacBook (macOS Native)

> [!CAUTION]
> **Lưu ý lỗi kinh điển trên macOS:**
> Trong file `/opt/homebrew/etc/redis.conf`, mặc định có 2 dòng ở dòng 91 và 115 là `bind 127.0.0.1 ::1` và `protected-mode yes`. Dù bạn có thêm `bind 0.0.0.0` ở đầu file thì 2 dòng này vẫn ghi đè và chặn kết nối từ Tailscale! Dưới đây là bộ lệnh tự động xử lý triệt để vấn đề này.

### Bước 1.1: Cài đặt Redis (nếu chưa cài)
```bash
brew install redis
```

### Bước 1.2: Cấu hình mở cổng cho toàn mạng Tailscale (Chạy lệnh tự động)
Copy và chạy toàn bộ cụm lệnh sau trong Terminal Mac:
```bash
# 1. Vô hiệu hóa dòng bind 127.0.0.1 mặc định
sed -i '' 's/^bind 127.0.0.1 ::1/# bind 127.0.0.1 ::1/' /opt/homebrew/etc/redis.conf

# 2. Đổi protected-mode thành no
sed -i '' 's/^protected-mode yes/protected-mode no/' /opt/homebrew/etc/redis.conf

# 3. Đảm bảo có chỉ thị bind 0.0.0.0
grep -q "^bind 0.0.0.0" /opt/homebrew/etc/redis.conf || echo "bind 0.0.0.0" >> /opt/homebrew/etc/redis.conf
```

### Bước 1.3: Khởi động dịch vụ Redis Master
```bash
brew services restart redis
```

**Kiểm tra xem Redis đã lắng nghe trên toàn mạng (`*:6379`) chưa:**
```bash
lsof -nP -iTCP:6379 -sTCP:LISTEN
```
*(Nếu kết quả hiển thị `*:6379` hoặc `0.0.0.0:6379` là đã thành công!)*

### Bước 1.4: Cấu hình và chạy Redis Sentinel trên Mac (Cổng 26379)
Chạy lệnh tạo file cấu hình Sentinel giám sát Master:
```bash
cat << 'EOF' > /opt/homebrew/etc/redis-sentinel.conf
port 26379
bind 0.0.0.0
protected-mode no
daemonize yes
logfile "/opt/homebrew/var/log/redis-sentinel.log"

# Giám sát Master 100.70.94.89, Quorum = 2 (tối thiểu 2 node Sentinel đồng ý thì thăng cấp)
sentinel monitor mymaster 100.70.94.89 6379 2
sentinel down-after-milliseconds mymaster 3000
sentinel failover-timeout mymaster 10000
sentinel parallel-syncs mymaster 1
EOF
```

Khởi động Sentinel:
```bash
redis-sentinel /opt/homebrew/etc/redis-sentinel.conf
```

---

## PHẦN 2: Cài Đặt & Thiết Lập Redis Trên Windows (WSL 2 Ubuntu)

> [!IMPORTANT]
> **Yêu cầu môi trường & Kết nối mạng trên Windows (WSL 2):**  
> 1. Redis bắt buộc phải được cài đặt và thực thi bên trong **WSL 2 (Ubuntu)** của máy Windows để đảm bảo tính ổn định và tương thích POSIX.
> 2. Đảm bảo dịch vụ Tailscale đang chạy trong WSL để có IP `100.x.y.z`:
>    ```bash
>    sudo service tailscaled status || (sudo service tailscaled start && sudo tailscale up)
>    tailscale ip -4
>    ```

### Bước 2.1: Cài đặt Redis 8 và công cụ mạng trên Ubuntu WSL 2

> [!NOTE]
> Kho APT mặc định của Ubuntu 22.04 LTS chỉ chứa Redis bản cũ (6.0.x). Để cài đặt **Redis 8** (phiên bản mới nhất từ Redis Ltd) đi kèm Redis Sentinel, ta cần thêm kho chính thức từ `packages.redis.io`.

Mở terminal Ubuntu trên Windows WSL 2 và thực hiện các bước sau:

```bash
# 1. Cài đặt các gói phụ trợ
sudo apt update
sudo apt install -y lsb-release curl gpg netcat

# 2. Thêm khóa GPG chính thức của Redis
curl -fsSL https://packages.redis.io/gpg | sudo gpg --dearmor -o /usr/share/keyrings/redis-archive-keyring.gpg
sudo chmod 644 /usr/share/keyrings/redis-archive-keyring.gpg

# 3. Thêm kho lưu trữ Redis APT chính thức (Ubuntu 22.04 - jammy)
echo "deb [signed-by=/usr/share/keyrings/redis-archive-keyring.gpg] https://packages.redis.io/deb $(lsb_release -cs) main" | sudo tee /etc/apt/sources.list.d/redis.list

# 4. Ưu tiên APT kéo gói từ packages.redis.io (Tránh xung đột repo)
echo -e 'Package: redis*\nPin: origin "packages.redis.io"\nPin-Priority: 520' | sudo tee /etc/apt/preferences.d/redis-ppa

# 5. Cập nhật danh sách gói và cài đặt Redis 8 cùng Sentinel
sudo apt update
sudo apt install -y redis-server redis-sentinel redis-tools

# 6. Kiểm tra phiên bản Redis 8 đã cài đặt thành công
redis-server --version
```
*(Kết quả hiển thị `Redis server v=8.x.x` là thành công).*

---

### Bước 2.2: Lựa chọn cấu hình theo vai trò của máy Windows

#### TRƯỜNG HỢP A: Nếu máy Windows đóng vai trò Redis Master (hoặc chạy Master độc lập)
Nếu máy Windows này là **Node 1 (Master)**:
```bash
# 1. Cho phép lắng nghe từ toàn mạng Tailscale (bind 0.0.0.0)
sudo sed -i 's/^bind .*/bind 0.0.0.0/' /etc/redis/redis.conf

# 2. Tắt protected-mode
sudo sed -i 's/^protected-mode yes/protected-mode no/' /etc/redis/redis.conf

# 3. Đảm bảo không có cấu hình replicaof
sudo sed -i '/^replicaof /d' /etc/redis/redis.conf

# 4. Khởi động lại dịch vụ
sudo service redis-server restart
```

#### TRƯỜNG HỢP B: Nếu máy Windows đóng vai trò Redis Worker (Replica - Node 2, 3, 4)
Nếu máy Windows là **Node 2, 3, hoặc 4** kết nối đồng bộ từ Master (IP Master ví dụ: `100.70.94.89`):

1. **Kiểm tra thông cổng tới Master:**
   ```bash
   nc -zv 100.70.94.89 6379
   ```
   *(Kết quả báo `succeeded` hoặc `open` mới tiếp tục)*

2. **Cấu hình Worker kết nối Master:**
   ```bash
   # 1. Cho phép truy cập mạng (bind 0.0.0.0)
   sudo sed -i 's/^bind .*/bind 0.0.0.0/' /etc/redis/redis.conf

   # 2. Tắt protected-mode
   sudo sed -i 's/^protected-mode yes/protected-mode no/' /etc/redis/redis.conf

   # 3. Cấu hình làm Replica của Master (Thay 100.70.94.89 bằng IP Tailscale của máy Master)
   sudo sed -i '/^replicaof /d' /etc/redis/redis.conf
   echo "replicaof 100.70.94.89 6379" | sudo tee -a /etc/redis/redis.conf

   # 4. Khởi động lại dịch vụ Redis Worker
   sudo service redis-server restart
   ```

---

### Bước 2.3: Cấu hình và chạy Redis Sentinel trên WSL 2 (Cổng 26379)
Dù là Master hay Worker, mỗi máy đều chạy 1 tiến trình Sentinel để tham gia bỏ phiếu bầu cử (Quorum = 2):

```bash
# 1. Tạo file cấu hình Sentinel (Giám sát Master 100.70.94.89:6379)
sudo tee /etc/redis/sentinel.conf > /dev/null << 'EOF'
port 26379
bind 0.0.0.0
protected-mode no
daemonize yes
logfile "/var/log/redis/redis-sentinel.log"

sentinel monitor mymaster 100.70.94.89 6379 2
sentinel down-after-milliseconds mymaster 3000
sentinel failover-timeout mymaster 10000
sentinel parallel-syncs mymaster 1
EOF

# 2. Cấp quyền truy cập cho user redis
sudo chown redis:redis /etc/redis/sentinel.conf

# 3. Khởi động dịch vụ Sentinel
sudo service redis-sentinel restart
```

---

### Bước 2.4: Kiểm tra trạng thái cổng trên WSL 2
Kiểm tra xem Redis (`6379`) và Sentinel (`26379`) đã lắng nghe đầy đủ chưa:
```bash
sudo ss -tulpn | grep -E "6379|26379"
```
*(Cả 2 dịch vụ đều phải hiển thị `0.0.0.0:6379` và `0.0.0.0:26379` ở trạng thái LISTEN).*

---

## PHẦN 3: Kiểm Tra Tính Đồng Bộ & Trạng Thái Cụm (Verification)

### 1. Kiểm tra trạng thái trên Master (MacBook):
```bash
redis-cli -p 6379 INFO replication
```
**Kết quả chuẩn:**
```text
# Replication
role:master
connected_slaves:1          <--- Tăng lên 2, 3 khi các máy WSL khác join vào
slave0:ip=100.101.21.27,port=6379,state=online,offset=...,lag=0
```

### 2. Kiểm tra trạng thái trên Worker (WSL 2):
```bash
redis-cli -p 6379 INFO replication
```
**Kết quả chuẩn:**
```text
# Replication
role:slave
master_host:100.70.94.89
master_port:6379
master_link_status:up       <--- BẮT BUỘC PHẢI LÀ 'up' (đang đồng bộ)
```

### 3. Kiểm thử sao chép dữ liệu thực tế (End-to-End Test):
1. **Trên MacBook (Master):** Ghi một dữ liệu test:
   ```bash
   redis-cli -p 6379 SET msg "Chao mung ban da join vao cum Redis Master thanh cong!"
   ```
2. **Trên Windows WSL (Worker):** Đọc dữ liệu vừa ghi:
   ```bash
   redis-cli -p 6379 GET msg
   ```
   👉 Màn hình WSL trả về ngay lập tức: `"Chao mung ban da join vao cum Redis Master thanh cong!"`.

### 4. Kiểm tra trạng thái cụm giám sát Sentinel:
Trên bất kỳ máy nào:
```bash
redis-cli -p 26379 SENTINEL masters
redis-cli -p 26379 SENTINEL replicas mymaster
```
*(Hiển thị Master `100.70.94.89` và danh sách đầy đủ các Replicas `num-slaves`).*

---

## PHẦN 4: Bảng Xử Lý Sự Cố Thường Gặp (Troubleshooting)

| Hiện tượng | Nguyên nhân gốc rễ | Cách khắc phục |
| :--- | :--- | :--- |
| `master_link_status:down` trên WSL | Máy Mac đang bị dòng `bind 127.0.0.1` hoặc `protected-mode yes` chặn kết nối. | Chạy lại cụm lệnh `sed` ở **Bước 1.2** trên máy Mac, sau đó gõ `brew services restart redis`. |
| `Connection refused` khi test `nc -zv 100.70.94.89 6379` | Dịch vụ Redis trên Mac chưa chạy hoặc cổng 6379 chưa bind vào `0.0.0.0`. | Kiểm tra bằng `lsof -nP -iTCP:6379 -sTCP:LISTEN` trên Mac để đảm bảo đang nghe ở `*:6379`. |
| Gặp lỗi `READONLY You can't write against a read only replica` trên WSL | Đây là hành vi **đúng thiết kế** của Redis Replica: chỉ Master được ghi, Worker chỉ phục vụ đọc nhanh (`<1ms`). | Các thao tác ghi dữ liệu (`SET`, `INCR`, `ZADD`) phải thực hiện trên Master; các thao tác đọc (`GET`, `HGETALL`) có thể đọc trên Worker. |
| Sentinel trên WSL báo `Permission denied` file log | File `/etc/redis/sentinel.conf` chưa cấp quyền cho user `redis`. | Chạy: `sudo chown redis:redis /etc/redis/sentinel.conf` và restart dịch vụ. |
