# Hướng Dẫn Cài Đặt & Kết Nối Cụm 4 Máy (Windows & macOS) Across Networks

> **Tài liệu dành cho 04 thành viên trong nhóm**  
> Mục tiêu: Giúp cả 4 máy tính cá nhân (chạy **Windows** hoặc **macOS**) ở **4 mạng Internet khác nhau** cài đặt trực tiếp (Native) **PostgreSQL + Redis**, thông mạng qua **Tailscale**, và kết nối thành một cụm CSDL phân tán 4 nút hoàn chỉnh.  
> *(Tuân thủ quy tắc dự án: Không dùng Docker, không dùng máy ảo VM, không dùng Cloud VPS).*

---

## Tổng Quan Quy Trình 5 Bước

```mermaid
flowchart LR
    S1["Bước 1<br/>Cài Tailscale VPN<br/>Lấy 4 IP tĩnh 100.x.y.z"] --> S2["Bước 2<br/>Mở Firewall<br/>Port 5432, 6379, 26379"]
    S2 --> S3["Bước 3<br/>Cài & Cấu hình<br/>PostgreSQL (Win/Mac)"]
    S3 --> S4["Bước 4<br/>Cài & Cấu hình<br/>Redis + Sentinel (Win/Mac)"]
    S4 --> S5["Bước 5<br/>Join Cluster<br/>FDW + Replication + ReplicaOf"]
```

### Bảng phân công IP mẫu (Cả nhóm điền IP Tailscale thực tế vào đây)

| Nút (Node) | Thành viên | Hệ điều hành | IP Tailscale (`100.x.y.z`) | Vai trò PostgreSQL (`:5432`) | Vai trò Redis (`:6379`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Node 1** | Thành viên 1 | macOS / Windows | `100.101.1.1` *(ví dụ)* | Primary Shard 1 + Backup của Node 2 | **Redis Master** + Sentinel |
| **Node 2** | Thành viên 2 | macOS / Windows | `100.101.1.2` *(ví dụ)* | Primary Shard 2 + Backup của Node 1 | **Redis Replica** + Sentinel |
| **Node 3** | Thành viên 3 | macOS / Windows | `100.101.1.3` *(ví dụ)* | Primary Shard 3 + Backup của Node 4 | **Redis Replica** + Sentinel |
| **Node 4** | Thành viên 4 | macOS / Windows | `100.101.1.4` *(ví dụ)* | Primary Shard 4 + Backup của Node 3 | **Redis Replica** + Sentinel |

---

## BƯỚC 1: Kết Nối 4 Máy Khác Mạng Bằng Tailscale (Mesh VPN)

Để 4 máy ở 4 nhà khác nhau nhìn thấy nhau như cùng 1 mạng LAN và giữ nguyên IP cố định khi mang máy lên trường thuyết trình:

### 1.1. Trên macOS
1. Mở Terminal và cài đặt qua Homebrew (hoặc tải từ [tailscale.com/download](https://tailscale.com/download/mac)):
   ```bash
   brew install --cask tailscale
   ```
2. Mở ứng dụng **Tailscale** trong `Applications` $\rightarrow$ bấm **Log in**.

### 1.2. Trên Windows
1. Tải bộ cài `.exe` tại [tailscale.com/download/windows](https://tailscale.com/download/windows) (hoặc chạy lệnh trong PowerShell):
   ```powershell
   winget install tailscale.tailscale
   ```
2. Mở ứng dụng **Tailscale** ở khay hệ thống (System Tray góc dưới bên phải) $\rightarrow$ bấm **Log in**.

### 1.3. Cách nối 4 máy vào chung 1 mạng Tailscale
* **Cách nhanh nhất (Khuyên dùng):** Nhóm tạo **1 tài khoản Google hoặc GitHub chung cho cả nhóm**, cả 4 máy cùng đăng nhập vào đúng tài khoản đó trên Tailscale.
* Ngay sau khi đăng nhập, cả 4 máy sẽ xuất hiện trong danh sách thiết bị với địa chỉ IP dạng `100.x.y.z`.
* **Kiểm tra:** Mở Terminal (macOS) hoặc PowerShell (Windows), lấy IP Tailscale của máy mình:
  ```bash
  tailscale ip -4
  ```
* Thử ping sang máy của các thành viên khác:
  ```bash
  ping 100.101.1.2
  ```

---

## BƯỚC 2: Mở Tường Lửa (Firewall) Cho Port `5432`, `6379`, `26379`

### 2.1. Trên Windows (BẮT BUỘC vì Windows mặc định chặn kết nối từ máy khác)
Mở **PowerShell** với quyền **Run as Administrator** và chạy lệnh sau để mở cả 3 cổng cho PostgreSQL (`5432`), Redis (`6379`) và Redis Sentinel (`26379`):

```powershell
New-NetFirewallRule -DisplayName "CTH574T Distributed DB Cluster (PG & Redis)" `
    -Direction Inbound `
    -LocalPort 5432,6379,26379 `
    -Protocol TCP `
    -Action Allow `
    -Profile Any
```

### 2.2. Trên macOS
* Mặc định macOS Firewall hoặc đang tắt, hoặc sẽ hiện hộp thoại hỏi:  
  *"Do you want the application `postgres` / `redis-server` to accept incoming network connections?"* $\rightarrow$ Hãy bấm **Allow (Cho phép)**.
* Nếu muốn kiểm tra trạng thái Firewall trên macOS:
  * Vào **System Settings (Cài đặt hệ thống)** $\rightarrow$ **Network (Mạng)** $\rightarrow$ **Firewall (Tường lửa)**. Nếu đang bật, bấm **Options...** và đảm bảo `postgres` và `redis-server` được đặt là **Allow incoming connections**.

---

## BƯỚC 3: Cài Đặt & Cấu Hình PostgreSQL (Windows & macOS)

> **Lưu ý thống nhất trong nhóm:** Cả 4 máy nên thống nhất tạo chung:
> - **User:** `postgres`
> - **Password:** `cluster123` (hoặc mật khẩu nhóm tự quy ước)
> - **Database:** `student_db`
> - **Port:** `5432`

---

### PHẦN A — Dành cho máy chạy **macOS**

#### 1. Cài đặt PostgreSQL (Khuyên dùng PostgreSQL 16 qua Homebrew)
```bash
brew install postgresql@16
brew services start postgresql@16
```
*(Nếu lệnh `psql` chưa có trong PATH, chạy thêm: `echo 'export PATH="/opt/homebrew/opt/postgresql@16/bin:$PATH"' >> ~/.zshrc && source ~/.zshrc` trên chip M1/M2/M3/M4, hoặc `/usr/local/opt/postgresql@16/bin` trên Mac Intel).*

#### 2. Tạo user `postgres` và database `student_db`
```bash
psql postgres -c "CREATE ROLE postgres WITH SUPERUSER LOGIN PASSWORD 'cluster123';"
psql -U postgres -d postgres -c "ALTER USER postgres WITH PASSWORD 'cluster123';"
psql -U postgres -d postgres -c "CREATE DATABASE student_db;"
```

#### 3. Tìm đường dẫn file cấu hình trên macOS
Chạy lệnh sau để lấy chính xác đường dẫn thư mục cấu hình PostgreSQL trên máy Mac của bạn:
```bash
psql -U postgres -t -P format=unaligned -c "SHOW data_directory;"
```
*(Thường là `/opt/homebrew/var/postgresql@16` trên Mac Apple Silicon hoặc `/usr/local/var/postgresql@16` trên Mac Intel).*

#### 4. Sửa file `postgresql.conf` trên macOS
Mở file `postgresql.conf` trong thư mục vừa tìm được (ví dụ):
```bash
nano /opt/homebrew/var/postgresql@16/postgresql.conf
```
Tìm và chỉnh (bỏ dấu `#` ở đầu dòng) các thông số sau:
```ini
listen_addresses = '*'
port = 5432
wal_level = logical
max_wal_senders = 10
max_replication_slots = 10
```

#### 5. Sửa file `pg_hba.conf` trên macOS
Mở file `pg_hba.conf` cùng thư mục:
```bash
nano /opt/homebrew/var/postgresql@16/pg_hba.conf
```
Thêm 2 dòng sau vào **cuối cùng** của file để cho phép các máy trong mạng Tailscale (`100.64.0.0/10`) và LAN (`192.168.0.0/16`) kết nối:
```conf
# Cho phep 4 may trong cluster ket noi qua Tailscale & LAN
host    all             all             100.64.0.0/10           scram-sha-256
host    replication     all             100.64.0.0/10           scram-sha-256
host    all             all             192.168.0.0/16          scram-sha-256
host    replication     all             192.168.0.0/16          scram-sha-256
```

#### 6. Khởi động lại PostgreSQL trên macOS
```bash
brew services restart postgresql@16
```

---

### PHẦN B — Dành cho máy chạy **Windows**

#### 1. Cài đặt PostgreSQL trên Windows
1. Tải bộ cài chính thức từ [enterprisedb.com/downloads/postgres-postgresql-downloads](https://www.enterprisedb.com/downloads/postgres-postgresql-downloads) (chọn bản **PostgreSQL 16.x Windows x86-64**) hoặc dùng PowerShell:
   ```powershell
   winget install PostgreSQL.PostgreSQL.16
   ```
2. Trong lúc cài đặt:
   - Đặt mật khẩu cho superuser `postgres` là: `cluster123`
   - Giữ nguyên Port: `5432`
3. Mở **SQL Shell (psql)** hoặc **pgAdmin 4** tạo database:
   ```sql
   CREATE DATABASE student_db;
   ```

#### 2. Tìm và sửa file `postgresql.conf` trên Windows
Thư mục cấu hình mặc định trên Windows nằm tại:
`C:\Program Files\PostgreSQL\16\data\`

1. Mở **Notepad** với quyền **Run as Administrator**, chọn **File -> Open** (chọn hiển thị *All Files `*.*`*) và mở file:
   `C:\Program Files\PostgreSQL\16\data\postgresql.conf`
2. Tìm và chỉnh các dòng sau (nhớ xóa dấu `#` ở đầu dòng nếu có):
   ```ini
   listen_addresses = '*'
   port = 5432
   wal_level = logical
   max_wal_senders = 10
   max_replication_slots = 10
   ```
3. Bấm `Ctrl + S` để lưu lại.

#### 3. Sửa file `pg_hba.conf` trên Windows
1. Cũng trong Notepad (Administrator), mở file:
   `C:\Program Files\PostgreSQL\16\data\pg_hba.conf`
2. Kéo xuống cuối file và thêm các dòng sau:
   ```conf
   # Cho phep 4 may trong cluster ket noi qua Tailscale & LAN
   host    all             all             100.64.0.0/10           scram-sha-256
   host    replication     all             100.64.0.0/10           scram-sha-256
   host    all             all             192.168.0.0/16          scram-sha-256
   host    replication     all             192.168.0.0/16          scram-sha-256
   ```
3. Bấm `Ctrl + S` để lưu lại.

#### 4. Khởi động lại dịch vụ PostgreSQL trên Windows
Mở **PowerShell (Run as Administrator)** và chạy:
```powershell
Restart-Service -Name "postgresql-x64-16"
```
*(Hoặc mở ứng dụng `services.msc`, tìm dòng `postgresql-x64-16`, chuột phải chọn **Restart**).*

---

## BƯỚC 4: Cài Đặt & Cấu Hình Redis + Sentinel (Windows & macOS)

---

### PHẦN A — Dành cho máy chạy **macOS**

#### 1. Cài đặt Redis qua Homebrew
```bash
brew install redis
```

#### 2. Sửa cấu hình `redis.conf` trên macOS
Mở file cấu hình Redis (`/opt/homebrew/etc/redis.conf` trên Mac Apple Silicon hoặc `/usr/local/etc/redis.conf` trên Mac Intel):
```bash
nano /opt/homebrew/etc/redis.conf
```
Tìm và sửa các dòng sau:
```ini
bind 0.0.0.0
protected-mode no
port 6379
```
- **Nếu máy bạn là Node 2, Node 3, hoặc Node 4 (đóng vai trò Redis Replica):** thêm dòng sau vào cuối file `redis.conf` (thay `100.101.1.1` bằng IP Tailscale thực tế của **Node 1**):
  ```ini
  replicaof 100.101.1.1 6379
  ```

#### 3. Khởi chạy Redis trên macOS
```bash
brew services restart redis
```

#### 4. Khởi chạy Redis Sentinel trên macOS (Tùy chọn cho Auto-Failover port `26379`)
Tạo hoặc sửa file `/opt/homebrew/etc/redis-sentinel.conf`:
```ini
port 26379
bind 0.0.0.0
protected-mode no
sentinel monitor mymaster 100.101.1.1 6379 3
sentinel down-after-milliseconds mymaster 3000
sentinel failover-timeout mymaster 10000
sentinel parallel-syncs mymaster 1
```
Chạy Sentinel trong 1 cửa sổ Terminal:
```bash
redis-sentinel /opt/homebrew/etc/redis-sentinel.conf
```

---

### PHẦN B — Dành cho máy chạy **Windows**

> Trên Windows, cách chạy Redis Native (không dùng Docker/WSL VM) chuẩn và nhẹ nhất là dùng bản build Windows native (**Redis for Windows** từ `tporadowski/redis` hoặc qua `winget`/`scoop`).

#### 1. Cài đặt Redis Native trên Windows
Mở **PowerShell (Run as Administrator)** và chạy:
```powershell
winget install Redis.Redis
```
*(Hoặc tải file `.msi` trực tiếp tại: `https://github.com/tporadowski/redis/releases` và bấm Next để cài đặt vào `C:\Program Files\Redis\`).*

#### 2. Sửa cấu hình `redis.windows-service.conf` (hoặc `redis.windows.conf`)
1. Mở **Notepad (Run as Administrator)**, mở file cấu hình tại:
   `C:\Program Files\Redis\redis.windows-service.conf` (và `redis.windows.conf`).
2. Tìm dòng `bind 127.0.0.1` và sửa thành:
   ```ini
   bind 0.0.0.0
   protected-mode no
   port 6379
   ```
3. **Nếu máy bạn là Node 2, Node 3, hoặc Node 4 (Redis Replica):** thêm dòng sau vào cuối file (thay `100.101.1.1` bằng IP Tailscale của **Node 1**):
   ```ini
   replicaof 100.101.1.1 6379
   ```
4. Lưu file và khởi động lại dịch vụ Redis trong **PowerShell (Admin)**:
   ```powershell
   Restart-Service -Name "Redis"
   ```

#### 3. Chạy Redis Sentinel trên Windows
Tạo file `C:\Program Files\Redis\sentinel.conf` với nội dung:
```ini
port 26379
bind 0.0.0.0
protected-mode no
sentinel monitor mymaster 100.101.1.1 6379 3
sentinel down-after-milliseconds mymaster 3000
sentinel failover-timeout mymaster 10000
sentinel parallel-syncs mymaster 1
```
Mở PowerShell tại thư mục `C:\Program Files\Redis` và chạy:
```powershell
.\redis-server.exe .\sentinel.conf --sentinel
```

---

## BƯỚC 5: Kiểm Tra Kết Nối & Join 4 Máy Vào Cluster

Sau khi cả 4 thành viên đã hoàn thành Bước 1 $\rightarrow$ Bước 4 trên máy của mình, hãy thực hiện bài kiểm tra chéo sau:

### 5.1. Kiểm tra kết nối TCP giữa các máy
Từ **Máy 1**, mở Terminal / PowerShell kiểm tra kết nối tới **Máy 2, 3, 4**:

```bash
# 1. Kiểm tra Redis của cả 4 máy đều trả về PONG
redis-cli -h 100.101.1.1 -p 6379 ping
redis-cli -h 100.101.1.2 -p 6379 ping
redis-cli -h 100.101.1.3 -p 6379 ping
redis-cli -h 100.101.1.4 -p 6379 ping

# 2. Kiểm tra trạng thái đồng bộ Master - Replica của Redis trên Máy 1
redis-cli -h 100.101.1.1 -p 6379 info replication
# -> Sẽ thấy: role:master và connected_slaves:3 (gồm IP của Máy 2, 3, 4!)
```

### 5.2. Kiểm tra kết nối PostgreSQL từ xa
Từ **Máy 1**, kết nối thử vào PostgreSQL của **Máy 2**:
```bash
psql -h 100.101.1.2 -p 5432 -U postgres -d student_db -c "SELECT inet_server_addr(), version();"
```
Nếu trả về địa chỉ IP của Máy 2 và phiên bản PostgreSQL tức là hai máy đã thông PostgreSQL hoàn toàn!

---

## BƯỚC 6: Bảng Khắc Phục Lỗi Thường Gặp (Troubleshooting)

| Triệu chứng lỗi | Nguyên nhân | Cách khắc phục nhanh |
| :--- | :--- | :--- |
| `connection to server at "100.x.y.z", port 5432 failed: Connection refused` | PostgreSQL trên máy đích chưa bật `listen_addresses = '*'` hoặc chưa restart service. | Mở `postgresql.conf` trên máy đích, đặt `listen_addresses = '*'`, lưu lại và restart dịch vụ PostgreSQL. |
| `connection to server at "100.x.y.z", port 5432 failed: Operation timed out` | Tường lửa (Firewall) trên máy đích (đặc biệt là Windows) đang chặn cổng `5432`. | Chạy lệnh `New-NetFirewallRule` ở **Bước 2.1** bằng PowerShell (Run as Administrator) trên máy Windows đó. |
| `FATAL: no pg_hba.conf entry for host "100.x.y.z", user "postgres"` | Chưa thêm dải IP Tailscale `100.64.0.0/10` vào `pg_hba.conf`. | Thêm dòng `host all all 100.64.0.0/10 scram-sha-256` vào cuối file `pg_hba.conf` rồi restart PostgreSQL. |
| `DENIED Redis is running in protected mode` | Redis trên máy đích chưa tắt `protected-mode`. | Trong `redis.conf`, sửa thành `bind 0.0.0.0` và `protected-mode no`, hoặc chạy lệnh: `redis-cli CONFIG SET protected-mode no`. |
| Lệnh `CREATE SUBSCRIPTION` báo lỗi `wal_level must be logical` | Máy phát (Publisher) chưa bật `wal_level = logical`. | Sửa `wal_level = logical` trong `postgresql.conf` của máy phát và **bắt buộc phải Restart** dịch vụ PostgreSQL. |
