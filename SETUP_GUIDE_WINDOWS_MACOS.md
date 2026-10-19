# Hướng Dẫn Cài Đặt & Kết Nối Cụm 4 Máy (Windows & macOS): YugabyteDB + Redis

> **Tài liệu hướng dẫn kỹ thuật dành cho 04 thành viên trong nhóm**  
> **Mục tiêu:** Giúp cả 4 máy tính cá nhân (chạy **Windows** hoặc **macOS**) ở **4 mạng Internet khác nhau** cài đặt trực tiếp (Native) **YugabyteDB (YSQL) + Redis**, thông mạng qua **Tailscale VPN**, và kết nối thành một cụm CSDL NewSQL + NoSQL phân tán 4 nút hoàn chỉnh.  
> *(Tuân thủ nghiêm ngặt quy tắc dự án: Cài đặt Native trên hệ điều hành của máy, không dùng Docker container, không dùng máy ảo VM, không dùng Cloud VPS).*

---

## Tổng Quan Quy Trình 5 Bước

```mermaid
flowchart LR
    S1["Bước 1<br/>Kết nối Tailscale VPN<br/>Lấy 4 IP tĩnh 100.x.y.z"] --> S2["Bước 2<br/>Mở Firewall cổng<br/>5433, 7000, 9000, 6379, 26379"]
    S2 --> S3["Bước 3<br/>Cài & Khởi động<br/>YugabyteDB (YSQL)"]
    S3 --> S4["Bước 4<br/>Cài & Cấu hình<br/>Redis + Sentinel"]
    S4 --> S5["Bước 5<br/>Kiểm tra Cụm 4 Node<br/>& Nạp Schema Dữ Liệu"]
```

### Bảng phân công thông số kỹ thuật 4 máy

| Nút (Node) | Thành viên quản lý | Hệ điều hành | IP Tailscale (`100.x.y.z`) | Vai trò YugabyteDB | Vai trò Redis & Sentinel |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Node 1** | Thành viên 1 | macOS / Windows | `100.101.1.1` *(ví dụ)* | **Master 1 + TServer 1** (`YSQL :5433`) | **Redis Master** (`:6379`) + Sentinel |
| **Node 2** | Thành viên 2 | macOS / Windows | `100.101.1.2` *(ví dụ)* | **Master 2 + TServer 2** (`YSQL :5433`) | **Redis Replica 1** (`:6379`) + Sentinel |
| **Node 3** | Thành viên 3 | macOS / Windows | `100.101.1.3` *(ví dụ)* | **Master 3 + TServer 3** (`YSQL :5433`) | **Redis Replica 2** (`:6379`) + Sentinel |
| **Node 4** | Thành viên 4 | macOS / Windows | `100.101.1.4` *(ví dụ)* | **TServer 4** (`YSQL :5433`) | **Redis Replica 3** (`:6379`) + Sentinel |

---

## BƯỚC 1: Kết Nối 4 Máy Khác Mạng Bằng Tailscale VPN

Để 4 máy ở 4 vị trí khác nhau nhìn thấy nhau như trong cùng một mạng LAN nội bộ và giữ nguyên địa chỉ IP cố định:

### 1.1. Cách kết nối bằng Tailscale Auth Key (Khuyên dùng - Không cần đưa mật khẩu cá nhân)
1. **Trưởng nhóm (Node 1):**
   - Đăng nhập vào [Tailscale Admin Console](https://login.tailscale.com/admin/settings/keys).
   - Vào **Settings** $\rightarrow$ **Keys** $\rightarrow$ Bấm **Generate auth key**.
   - Tích chọn **Reusable** (để dùng được cho cả 4 máy) và **Pre-authorized** (tự động duyệt thiết bị).
   - Sao chép chuỗi key có dạng: `tskey-auth-kxxxxxxxxxx`.
2. **Cả 4 thành viên cài đặt và join mạng:**
   - **Trên macOS:**
     ```bash
     brew install --cask tailscale
     # Mở ứng dụng Tailscale trong Applications hoặc chạy lệnh:
     sudo tailscale up --authkey=tskey-auth-kxxxxxxxxxx
     ```
   - **Trên Windows:**
     Tải bộ cài tại [tailscale.com/download/windows](https://tailscale.com/download/windows) hoặc chạy trong PowerShell:
     ```powershell
     winget install tailscale.tailscale
     tailscale up --authkey=tskey-auth-kxxxxxxxxxx
     ```
3. **Kiểm tra IP và ping thử nghiệm:**
   - Chạy lệnh lấy IP Tailscale của máy mình:
     ```bash
     tailscale ip -4
     ```
   - Thử ping sang máy của thành viên khác:
     ```bash
     ping 100.101.1.2
     ```

---

## BƯỚC 2: Mở Tường Lửa (Firewall) Cho Các Cổng Cần Thiết

Hệ thống phân tán cần mở các cổng giao tiếp mạng sau:
- **Cổng YugabyteDB:**
  - `5433`: Cổng YSQL (PostgreSQL-compatible client query endpoint)
  - `7000`: YB-Master Web Admin UI
  - `7100`: YB-Master RPC
  - `9000`: YB-TServer Web Admin UI
  - `9100`: YB-TServer RPC
- **Cổng Redis:**
  - `6379`: Redis Server
  - `26379`: Redis Sentinel

### 2.1. Trên Windows (Bắt buộc chạy với quyền Administrator)
Mở **PowerShell (Run as Administrator)** và thực thi lệnh mở firewall:

```powershell
New-NetFirewallRule -DisplayName "CTH574T YugabyteDB & Redis Ports" `
    -Direction Inbound `
    -LocalPort 5433,7000,7100,9000,9100,6379,26379 `
    -Protocol TCP `
    -Action Allow `
    -Profile Any
```

### 2.2. Trên macOS
Khi khởi chạy lần đầu, macOS sẽ hiển thị popup hỏi: *"Do you want yugabyted / redis-server to accept incoming network connections?"* $\rightarrow$ Chọn **Allow (Cho phép)**.

---

## BƯỚC 3: Cài Đặt & Khởi Động YugabyteDB (Native)

### 3.1. Dành cho máy chạy **macOS**

#### 1. Tải và giải nén bản phát hành chính thức của YugabyteDB:
- Đối với máy Mac dùng chip Apple Silicon (M1/M2/M3/M4):
  ```bash
  mkdir -p ~/yugabyte && cd ~/yugabyte
  curl -O https://downloads.yugabyte.com/releases/2.20.1.0/yugabyte-2.20.1.0-b97-darwin-arm64.tar.gz
  tar -xzf yugabyte-2.20.1.0-b97-darwin-arm64.tar.gz
  cd yugabyte-2.20.1.0
  ./bin/post_install.sh
  ```
- Đối với máy Mac dùng chip Intel (x86_64):
  ```bash
  mkdir -p ~/yugabyte && cd ~/yugabyte
  curl -O https://downloads.yugabyte.com/releases/2.20.1.0/yugabyte-2.20.1.0-b97-darwin-x86_64.tar.gz
  tar -xzf yugabyte-2.20.1.0-b97-darwin-x86_64.tar.gz
  cd yugabyte-2.20.1.0
  ./bin/post_install.sh
  ```

#### 2. Khởi chạy trên từng Node:
- **Trên Máy 1 (Node 1 - IP ví dụ: `100.101.1.1` - Đóng vai trò Seed Node):**
  ```bash
  ./bin/yugabyted start \
    --advertise_address=100.101.1.1 \
    --base_dir=~/yugabyte-data \
    --tserver_flags="ysql_enable_auth=false"
  ```
- **Trên Máy 2 (Node 2 - IP ví dụ: `100.101.1.2`):**
  ```bash
  ./bin/yugabyted start \
    --advertise_address=100.101.1.2 \
    --join=100.101.1.1 \
    --base_dir=~/yugabyte-data \
    --tserver_flags="ysql_enable_auth=false"
  ```
- **Trên Máy 3 (Node 3 - IP ví dụ: `100.101.1.3`):**
  ```bash
  ./bin/yugabyted start \
    --advertise_address=100.101.1.3 \
    --join=100.101.1.1 \
    --base_dir=~/yugabyte-data \
    --tserver_flags="ysql_enable_auth=false"
  ```
- **Trên Máy 4 (Node 4 - IP ví dụ: `100.101.1.4`):**
  ```bash
  ./bin/yugabyted start \
    --advertise_address=100.101.1.4 \
    --join=100.101.1.1 \
    --base_dir=~/yugabyte-data \
    --tserver_flags="ysql_enable_auth=false"
  ```

---

### 3.2. Dành cho máy chạy **Windows**

YugabyteDB chạy trên nhân kiến trúc POSIX. Để đảm bảo tính ổn định tối đa trên Windows mà vẫn giữ nguyên bản chất thực thi cục bộ (Local execution):
1. Mở PowerShell và bật môi trường **WSL2 (Ubuntu)** tích hợp sẵn của Windows:
   ```powershell
   wsl --install -d Ubuntu
   ```
2. Mở cửa sổ **Ubuntu** và thực hiện tải, giải nén tương tự Linux:
   ```bash
   mkdir -p ~/yugabyte && cd ~/yugabyte
   wget https://downloads.yugabyte.com/releases/2.20.1.0/yugabyte-2.20.1.0-b97-linux-x86_64.tar.gz
   tar -xzf yugabyte-2.20.1.0-b97-linux-x86_64.tar.gz
   cd yugabyte-2.20.1.0
   ./bin/post_install.sh
   ```
3. Lấy IP Tailscale của máy Windows (dạng `100.x.y.z`) và khởi động dịch vụ:
   - Nếu là **Node 1**:
     ```bash
     ./bin/yugabyted start --advertise_address=<IP_TAILSCALE_CỦA_MÁY> --base_dir=~/yugabyte-data
     ```
   - Nếu là **Node 2, 3, hoặc 4**:
     ```bash
     ./bin/yugabyted start --advertise_address=<IP_TAILSCALE_CỦA_MÁY> --join=100.101.1.1 --base_dir=~/yugabyte-data
     ```

---

## BƯỚC 4: Cài Đặt & Cấu Hình Redis + Sentinel

### 4.1. Trên macOS
1. Cài đặt qua Homebrew:
   ```bash
   brew install redis
   ```
2. Cấu hình file `redis.conf` (`/opt/homebrew/etc/redis.conf` trên chip Apple Silicon hoặc `/usr/local/etc/redis.conf` trên Intel):
   ```ini
   bind 0.0.0.0
   protected-mode no
   port 6379
   ```
   - **Nếu máy bạn là Node 2, 3, hoặc 4 (Redis Replica):** Thêm dòng sau vào cuối file `redis.conf`:
     ```ini
     replicaof 100.101.1.1 6379
     ```
3. Khởi động dịch vụ Redis:
   ```bash
   brew services restart redis
   ```
4. Cấu hình file `redis-sentinel.conf`:
   ```ini
   port 26379
   bind 0.0.0.0
   protected-mode no
   sentinel monitor mymaster 100.101.1.1 6379 3
   sentinel down-after-milliseconds mymaster 3000
   sentinel failover-timeout mymaster 10000
   ```
   Chạy Sentinel trong 1 terminal:
   ```bash
   redis-sentinel /opt/homebrew/etc/redis-sentinel.conf
   ```

### 4.2. Trên Windows
1. Cài đặt Redis native cho Windows qua Winget hoặc trong môi trường Ubuntu:
   ```bash
   sudo apt update && sudo apt install -y redis-server redis-sentinel
   ```
2. Sửa file `/etc/redis/redis.conf` tương tự như trên (bật `bind 0.0.0.0` và cấu hình `replicaof 100.101.1.1 6379` cho Node 2, 3, 4).
3. Khởi động Redis:
   ```bash
   sudo service redis-server restart
   ```

---

## BƯỚC 5: Kiểm Tra Kết Nối Cụm & Nạp Dữ Liệu Ban Đầu

### 5.1. Kiểm tra trạng thái cụm YugabyteDB
1. Mở trình duyệt web truy cập trang Dashboard của **YB-Master**:
   `http://100.101.1.1:7000`
   $\rightarrow$ Bạn sẽ thấy danh sách **cả 4 máy TServers** đã online và nhận diện lẫn nhau.
2. Kiểm tra danh sách Tablet Servers qua dòng lệnh trên bất kỳ máy nào:
   ```bash
   ./bin/yb-admin -master_addresses 100.101.1.1:7100,100.101.1.2:7100,100.101.1.3:7100 list_all_tablet_servers
   ```

### 5.2. Kết nối vào cổng YSQL (:5433) và nạp Database
Bạn có thể dùng công cụ dòng lệnh `ysqlsh` (đi kèm YugabyteDB) hoặc `psql` quen thuộc của PostgreSQL:

```bash
# Kết nối vào bất kỳ nút nào trong cụm qua cổng 5433
./bin/ysqlsh -h 100.101.1.1 -p 5433 -U yugabyte
```

Trong dấu nhắc lệnh SQL, tạo database và nạp dữ liệu:
```sql
CREATE DATABASE student_db;
\c student_db;

-- Chạy file script schema đã chuẩn bị trong thư mục sql/
\i sql/01_schema_yugabyte.sql
\i sql/02_seed_data.sql
```

### 5.3. Kiểm tra kết nối Redis
Trên máy bất kỳ, mở terminal và kiểm tra đọc dữ liệu từ Redis Master:
```bash
redis-cli -h 100.101.1.1 -p 6379 PING
# Kết quả trả về: PONG
```
Kiểm tra sao chép dữ liệu từ Replica:
```bash
redis-cli -h 100.101.1.2 -p 6379 INFO replication
# role:slave, master_link_status:up
```

---

## Kịch Bản Kiểm Thử Chịu Lỗi Demo Thuyết Trình (Fault-Tolerance Test)

1. Mở ứng dụng Web Dashboard hoặc chạy kịch bản truy vấn liên tục 50 requests/giây.
2. **Thực hiện rút dây mạng hoặc tắt kết nối Wi-Fi trên Máy 1 (Node 1)**.
3. Quan sát:
   - Trên giao diện YB-Master (`http://100.101.1.2:7000`), sau 3 giây, các Tablet trên Node 2, 3, 4 tự động bầu chọn Leader mới. Các lệnh SELECT / INSERT học phần và điểm số vẫn thành công 100%.
   - Trên Redis Sentinel, Node 2 được thăng cấp lên làm Redis Master mới.
4. Cắm lại mạng cho Máy 1 $\rightarrow$ Cụm tự động đồng bộ bù và đưa Máy 1 trở lại hoạt động bình thường!
