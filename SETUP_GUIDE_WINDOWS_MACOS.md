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
- Đối với máy Mac dùng chip Apple Silicon (M1/M2/M3/M4 - arm64):
  ```bash
  mkdir -p ~/yugabyte && cd ~/yugabyte
  curl -O https://software.yugabyte.com/releases/2025.2.7.0/yugabyte-2025.2.7.0-b107-darwin-arm64.tar.gz
  tar -xzf yugabyte-2025.2.7.0-b107-darwin-arm64.tar.gz
  cd yugabyte-2025.2.7.0
  xattr -dr com.apple.quarantine .
  ./bin/post_install.sh
  ```
- Đối với máy Mac dùng chip Intel (x86_64):
  ```bash
  mkdir -p ~/yugabyte && cd ~/yugabyte
  curl -O https://software.yugabyte.com/releases/2025.2.7.0/yugabyte-2025.2.7.0-b107-darwin-x86_64.tar.gz
  tar -xzf yugabyte-2025.2.7.0-b107-darwin-x86_64.tar.gz
  cd yugabyte-2025.2.7.0
  xattr -dr com.apple.quarantine .
  ./bin/post_install.sh
  ```

#### 2. Khởi chạy trên từng Node:

> [!CAUTION]
> **Lưu ý đặc biệt về Cổng 7000 trên macOS:**
> Trên macOS (Monterey/Ventura/Sonoma/Sequoia), tính năng **AirPlay Receiver** của `ControlCenter` mặc định chiếm giữ cổng **7000**.
> - **Cách 1 (Khuyên dùng):** Thêm cờ `--webserver_port=7001` khi khởi chạy `yugabyted`.
> - **Cách 2:** Vào *System Settings > General > AirDrop & AirPlay > Tắt tính năng AirPlay Receiver*.

> [!WARNING]
> **Quy tắc VÀNG khi khởi động Master và Join Secondary Nodes:**
> 1. **Cùng phiên bản 100%:** Tất cả các Node (macOS và WSL) **bắt buộc** phải tải cùng một phiên bản YugabyteDB (khuyến nghị dùng bản `2025.2.7.0`).
> 2. **Master Node (Node 1) BẮT BUỘC dùng `--advertise_address`:** Không bao giờ gõ `yugabyted start` trần trên Node 1. Nếu không có `--advertise_address=<IP_TAILSCALE_NODE1>`, Master sẽ tự gán địa chỉ `127.0.0.1:7100`, và các Node khác sẽ không bao giờ join được!
> 3. **Secondary Node (Node 2, 3, 4) PHẢI xóa sạch data cũ trước khi Join:** Thư mục data phải hoàn toàn trống trước khi join cụm. Nếu trước đó đã chạy test đơn lẻ, node đã có `cluster_uuid` riêng và sẽ từ chối join.

- **Trên Máy 1 (Node 1 - IP ví dụ: `100.101.1.1` - Đóng vai trò Master / Seed Node):**
  ```bash
  # Nếu trên macOS, thêm --webserver_port=7001 để tránh xung đột AirPlay
  ./bin/yugabyted start \
    --advertise_address=100.101.1.1 \
    --webserver_port=7001 \
    --base_dir=~/yugabyte-data \
    --tserver_flags="ysql_enable_auth=false"
  ```

- **Kiểm tra trước khi Join từ các Node phụ:**
  Trước khi chạy lệnh join, từ terminal Node phụ hãy ping và kiểm tra thông cổng RPC Master (7100):
  ```bash
  nc -zv 100.101.1.1 7100
  ```
  *(Nếu báo `succeeded` hoặc `open` mới tiến hành khởi động).*

- **Trên Máy 2 (Node 2 - IP ví dụ: `100.101.1.2`):**
  ```bash
  # Bước 1: Dọn sạch data cũ nếu trước đó có chạy thử
  ./bin/yugabyted stop
  rm -rf ~/yugabyte-data/* ~/var/data/* ~/var/data/yb-data 2>/dev/null

  # Bước 2: Khởi động và Join vào Node 1
  ./bin/yugabyted start \
    --advertise_address=100.101.1.2 \
    --join=100.101.1.1 \
    --base_dir=~/yugabyte-data \
    --tserver_flags="ysql_enable_auth=false"
  ```
- **Trên Máy 3 (Node 3 - IP ví dụ: `100.101.1.3`):**
  ```bash
  ./bin/yugabyted stop
  rm -rf ~/yugabyte-data/* ~/var/data/* ~/var/data/yb-data 2>/dev/null

  ./bin/yugabyted start \
    --advertise_address=100.101.1.3 \
    --join=100.101.1.1 \
    --base_dir=~/yugabyte-data \
    --tserver_flags="ysql_enable_auth=false"
  ```
- **Trên Máy 4 (Node 4 - IP ví dụ: `100.101.1.4`):**
  ```bash
  ./bin/yugabyted stop
  rm -rf ~/yugabyte-data/* ~/var/data/* ~/var/data/yb-data 2>/dev/null

  ./bin/yugabyted start \
    --advertise_address=100.101.1.4 \
    --join=100.101.1.1 \
    --base_dir=~/yugabyte-data \
    --tserver_flags="ysql_enable_auth=false"
  ```

---

### 3.2. Dành cho máy chạy **Windows** (Bắt buộc chạy qua WSL 2)

> [!IMPORTANT]
> **Lưu ý kỹ thuật quan trọng về YugabyteDB trên Windows:**  
> - YugabyteDB **KHÔNG phát hành file thực thi `.exe` trực tiếp cho Windows** do kiến trúc lõi (DocDB, giao thức Raft consensus, và tầng YSQL) phụ thuộc trực tiếp vào các giao tiếp hệ thống chuẩn Linux/POSIX (`epoll`, async I/O, POSIX threads).  
> - **WSL 2 (Windows Subsystem for Linux)** là giải pháp **chính thức, tiêu chuẩn và tối ưu nhất** do chính Yugabyte khuyến nghị để chạy trên hệ điều hành Windows.  
> - Việc sử dụng WSL 2 trên máy cá nhân Windows hoàn toàn tuân thủ quy tắc của đồ án: **đây là thực thi cục bộ (Native Local)** trên phần cứng máy tính của thành viên, không dùng Docker container, không dùng máy ảo bên thứ 3 (VMware/VirtualBox), và không dùng Cloud VPS.

#### 1. Mở PowerShell và kích hoạt môi trường **WSL 2 (Ubuntu)**:
```powershell
wsl --install -d Ubuntu
```
*(Nếu Windows yêu cầu khởi động lại, hãy restart máy rồi mở ứng dụng **Ubuntu** từ Start Menu để hoàn tất thiết lập tài khoản).*

#### 2. Cấu hình Mạng (Networking) kết nối với Tailscale VPN:
Để các máy tính khác trong nhóm có thể kết nối thông suốt tới YugabyteDB và Redis đang chạy trong WSL 2, bạn chọn **1 trong 2 cách sau**:

- **Cách A: Dùng Mirrored Networking (Khuyên dùng - Dành cho Windows 11):**  
  WSL 2 sẽ dùng chung 100% card mạng và IP Tailscale (`100.x.y.z`) của máy Windows:
  1. Trong Windows, mở Notepad tạo file `C:\Users\<Tên_User>\.wslconfig` với nội dung:
     ```ini
     [wsl2]
     networkingMode=mirrored
     ```
  2. Mở PowerShell gõ `wsl --shutdown` rồi mở lại Ubuntu. Lúc này WSL 2 và Windows có chung IP Tailscale.

- **Cách B: Cài Tailscale trực tiếp bên trong Ubuntu (Dễ nhất & Độc lập):**  
  Trong cửa sổ Ubuntu của WSL 2, chạy:
  ```bash
  # 1. Cài đặt Tailscale tự động:
  curl -fsSL https://tailscale.com/install.sh | sh

  # 2. Khởi động daemon Tailscaled:
  sudo service tailscaled start

  # 3. Đăng nhập và xác thực vào mạng nhóm:
  sudo tailscale up
  ```
  *(Lấy IP Tailscale riêng của WSL 2 bằng lệnh `tailscale ip -4` để sử dụng).*

#### 3. Cài các thư viện phụ thuộc và tải YugabyteDB trong Ubuntu:
```bash
# Cài đặt các thư viện C++ / Linux bắt buộc (tránh lỗi crash YSQL / postgres)
sudo apt update
sudo apt install -y libatomic1 libtinfo5 libncurses5 python3 python3-pip netcat

# Tải, giải nén và cấu hình rpath
mkdir -p ~/yugabyte && cd ~/yugabyte
wget https://software.yugabyte.com/releases/2025.2.7.0/yugabyte-2025.2.7.0-b107-linux-x86_64.tar.gz
tar -xzf yugabyte-2025.2.7.0-b107-linux-x86_64.tar.gz
cd yugabyte-2025.2.7.0
./bin/post_install.sh
```

#### 4. Khởi động YugabyteDB trên từng Node:
- **Nếu máy Windows này là Node 1 (Master / Seed Node):**
  ```bash
  ./bin/yugabyted start \
    --advertise_address=<IP_TAILSCALE_WSL> \
    --base_dir=~/yugabyte-data \
    --tserver_flags="ysql_enable_auth=false"
  ```
- **Nếu máy Windows này là Node 2, Node 3, hoặc Node 4 (Secondary Node muốn Join):**
  ```bash
  # Bước 1: Dọn sạch data cũ nếu trước đó có chạy test đơn lẻ
  ./bin/yugabyted stop
  rm -rf ~/yugabyte-data/* ~/var/data/* ~/var/data/yb-data 2>/dev/null

  # Bước 2: Kiểm tra kết nối tới Master RPC (7100) qua Tailscale
  nc -zv <IP_TAILSCALE_MASTER> 7100

  # Bước 3: Khởi động và Join vào Master
  ./bin/yugabyted start \
    --advertise_address=<IP_TAILSCALE_WSL> \
    --join=<IP_TAILSCALE_MASTER> \
    --base_dir=~/yugabyte-data \
    --tserver_flags="ysql_enable_auth=false"
  ```

#### 5. Kiểm tra trạng thái Cluster từ WSL:
```bash
# Xem status cụm
./bin/yugabyted status

# Truy vấn danh sách tất cả các node trong cụm qua YSQL
./bin/ysqlsh -h 127.0.0.1 -p 5433 -c "SELECT * FROM yb_servers();"
```

---

## BƯỚC 4: Cài Đặt & Cấu Hình Redis + Sentinel

> [!TIP]
> **Tài liệu chuyên sâu:** Xem toàn bộ hướng dẫn lệnh tự động và kịch bản kiểm thử chi tiết tại file riêng:  
> 👉 [`REDIS_SETUP_GUIDE.md`](file:///Users/nhanmai/Documents/Master%20program/Advantage%20Database/project/REDIS_SETUP_GUIDE.md)

### 4.1. Trên macOS (Master Node - IP Tailscale: `100.70.94.89`)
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

### 4.2. Trên Windows (WSL 2 Ubuntu)

> [!IMPORTANT]
> Do tính chất phân tán và đồng bộ qua Tailscale, các thành viên sử dụng Windows bắt buộc cài đặt và chạy Redis bên trong **WSL 2 (Ubuntu)**.
> Xem hướng dẫn chi tiết toàn diện tại: [`project/REDIS_SETUP_GUIDE.md`](./REDIS_SETUP_GUIDE.md).

1. **Cài đặt Redis 8 và Sentinel trong terminal Ubuntu của WSL 2:**
   > *Lưu ý: Kho APT mặc định của Ubuntu 22.04 chỉ có Redis 6.0. Cần thêm kho chính thức từ `packages.redis.io` để cài đúng phiên bản **Redis 8**.*
   ```bash
   sudo apt update && sudo apt install -y lsb-release curl gpg netcat
   curl -fsSL https://packages.redis.io/gpg | sudo gpg --dearmor -o /usr/share/keyrings/redis-archive-keyring.gpg
   sudo chmod 644 /usr/share/keyrings/redis-archive-keyring.gpg
   echo "deb [signed-by=/usr/share/keyrings/redis-archive-keyring.gpg] https://packages.redis.io/deb $(lsb_release -cs) main" | sudo tee /etc/apt/sources.list.d/redis.list
   echo -e 'Package: redis*\nPin: origin "packages.redis.io"\nPin-Priority: 520' | sudo tee /etc/apt/preferences.d/redis-ppa
   sudo apt update && sudo apt install -y redis-server redis-sentinel redis-tools
   redis-server --version
   ```

2. **Cấu hình file `/etc/redis/redis.conf`:**
   - **Mở kết nối mạng và tắt protected-mode:**
     ```bash
     sudo sed -i 's/^bind .*/bind 0.0.0.0/' /etc/redis/redis.conf
     sudo sed -i 's/^protected-mode yes/protected-mode no/' /etc/redis/redis.conf
     ```
   - **Nếu máy bạn là Node 2, 3, hoặc 4 (Redis Replica / Worker):** Trỏ sao chép từ Master (thay `100.70.94.89` bằng IP Tailscale của máy Master):
     ```bash
     sudo sed -i '/^replicaof /d' /etc/redis/redis.conf
     echo "replicaof 100.70.94.89 6379" | sudo tee -a /etc/redis/redis.conf
     ```

3. **Cấu hình file `/etc/redis/sentinel.conf` (Cổng 26379):**
   ```bash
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

   sudo chown redis:redis /etc/redis/sentinel.conf
   ```

4. **Khởi động dịch vụ Redis Server và Sentinel trên WSL 2:**
   ```bash
   sudo service redis-server restart
   sudo service redis-sentinel restart
   ```

5. **Kiểm tra trạng thái:**
   ```bash
   redis-cli -p 6379 INFO replication
   ```
   *(Node Replica sẽ hiển thị `role:slave` và `master_link_status:up`)*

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

## BƯỚC 6: Bảng Tra Cứu & Xử Lý Sự Cố Thường Gặp (Troubleshooting)

| Tình huống / Thông báo lỗi | Nguyên nhân gốc rễ | Cách khắc phục triệt để |
| :--- | :--- | :--- |
| **`127.0.0.1:5433 - no response`** | Tiến trình PostgreSQL (YSQL) chưa khởi động xong (lần đầu tạo catalog mất 30-60s), hoặc thiếu thư viện C++ Linux trong WSL. | 1. Kiểm tra: `ps aux \| grep postgres`<br>2. Cài thư viện: `sudo apt install -y libatomic1 libncurses5`<br>3. Chạy: `./bin/post_install.sh` |
| **`port 7000 already in use`** (macOS) | Tính năng AirPlay Receiver của macOS (`ControlCenter`) chiếm dụng cổng 7000. | Thêm cờ `--webserver_port=7001` khi chạy `yugabyted start` hoặc tắt AirPlay Receiver trong *System Settings > General > AirDrop & AirPlay*. |
| **Node phụ báo lỗi không Join được vào Master** | 1. Master khởi động không có `--advertise_address` (bị gán `127.0.0.1:7100`).<br>2. Node phụ còn data cũ từ lần chạy test standalone.<br>3. Lệch phiên bản giữa các máy. | 1. Khởi động lại Master với `--advertise_address=<IP_TAILSCALE_MASTER>`.<br>2. Trên node phụ, chạy `yugabyted stop` và `rm -rf ~/yugabyte-data/* ~/var/data/*`.<br>3. Đảm bảo tất cả máy cài cùng bản `2025.2.7.0`. |
| **`Connection refused` hoặc `timed out` tới cổng 7100** | Cổng RPC Master (7100) hoặc TServer (9100) bị chặn bởi tường lửa hoặc daemon Tailscaled trong WSL chưa bật. | 1. Trong WSL: `sudo service tailscaled start`<br>2. Test thông cổng: `nc -zv <IP_TAILSCALE_MASTER> 7100`<br>3. Kiểm tra Firewall macOS/Windows. |

---

## Kịch Bản Kiểm Thử Chịu Lỗi Demo Thuyết Trình (Fault-Tolerance Test)

1. Mở ứng dụng Web Dashboard hoặc chạy kịch bản truy vấn liên tục 50 requests/giây.
2. **Thực hiện rút dây mạng hoặc tắt kết nối Wi-Fi trên Máy 1 (Node 1)**.
3. Quan sát:
   - Trên giao diện YB-Master (`http://100.101.1.2:7000`), sau 3 giây, các Tablet trên Node 2, 3, 4 tự động bầu chọn Leader mới. Các lệnh SELECT / INSERT học phần và điểm số vẫn thành công 100%.
   - Trên Redis Sentinel, Node 2 được thăng cấp lên làm Redis Master mới.
4. Cắm lại mạng cho Máy 1 $\rightarrow$ Cụm tự động đồng bộ bù và đưa Máy 1 trở lại hoạt động bình thường!

---

## BƯỚC 7: Khởi Chạy Backend (Java Spring Boot) & Frontend (ReactJS) Trên Cụm 4 Node

### 7.1. Cấu hình Kết nối Cụm Theo Từng Node (`APP_NODE_ID=1..4`)
Backend Java 21 + Spring Boot (`project/backend/`) được thiết kế để mỗi máy vật lý (`Node 1..4`) kết nối trực tiếp vào **YugabyteDB (`:5433`)** và **Redis (`:6379`)** trên chính địa chỉ IP Tailscale của máy đó, đồng thời tự động dự phòng (failover) sang 3 node còn lại trong cụm:
- **Node 1 (macOS Master):** `NODE1_IP=100.70.94.89`
- **Node 2 (Windows WSL 2 Worker 1):** `NODE2_IP=100.105.243.65`
- **Node 3 (Windows WSL 2 Worker 2):** `NODE3_IP=100.101.21.27`
- **Node 4 (Windows WSL 2 Worker 3):** `NODE4_IP=100.64.0.4`

### 7.2. Cơ chế Flag Điều Khiển Migration & Seed Data Ban Đầu
Hệ thống tích hợp **Flyway** và **RedisDataSeeder** với 2 cờ điều khiển rõ ràng:
- `APP_MIGRATION_ENABLED` (`true` / `false`): Cho phép chạy migration tạo cấu trúc bảng (`V1__init_schema.sql`).
- `APP_SEED_INITIAL_DATA` (`true` / `false`): Khi bật cùng `APP_MIGRATION_ENABLED=true`, hệ thống sẽ nạp toàn bộ dữ liệu mẫu chuẩn theo thiết kế Canva (`V2__seed_initial_data.sql`) vào YugabyteDB và khởi tạo bộ nhớ đệm Redis (`leaderboard:gpa:HK1-2025-2026`, bộ đếm lượt truy cập `INCR`/`PFADD`, và danh sách trực tuyến `SET`).

#### Khởi chạy Backend trên Node 1 (Chạy Migration + Seed Data lần đầu):
```bash
cd "/Users/nhanmai/Documents/Master program/Advantage Database/project/backend"
JAVA_HOME=$(/usr/libexec/java_home -v 21) \
APP_NODE_ID=1 \
APP_MIGRATION_ENABLED=true \
APP_SEED_INITIAL_DATA=true \
mvn spring-boot:run
```

#### Khởi chạy Backend trên các Node 2, 3, 4 (Kết nối vào Node cục bộ, tắt chạy lặp Seed):
```bash
cd project/backend
APP_NODE_ID=2 \
APP_MIGRATION_ENABLED=false \
APP_SEED_INITIAL_DATA=false \
mvn spring-boot:run
```
*(Thay `APP_NODE_ID=2` bằng `3` hoặc `4` tương ứng trên từng máy thành viên).*

### 7.3. Khởi chạy Giao diện Frontend (ReactJS + Vite + Tailwind CSS)
Mở một cửa sổ terminal mới và chạy:
```bash
cd "/Users/nhanmai/Documents/Master program/Advantage Database/project/frontend"
npm install
npm run dev
```
- Truy cập giao diện Web Dashboard tại: `http://localhost:5173`
- Giao diện hỗ trợ đầy đủ 5 phân hệ theo đúng thiết kế Canva (`DAHYcLwTldk`):
  1. **Quản lý Sinh viên (`/students`)**: Tìm kiếm, lọc theo khoa, phân trang, thêm mới và cập nhật hồ sơ sinh viên.
  2. **Học phần & Điểm số (`/grades`)**: Tra cứu bảng điểm học kỳ qua **Redis Read-Through Cache (`< 1ms`)**, chấm điểm tự động tính GPA và **Write-Invalidate** xoá cache + cập nhật ZSET Leaderboard.
  3. **Hợp đồng Học phí (`/contracts`)**: Giao dịch tài chính ACID trực tiếp trên **YugabyteDB** (không sử dụng cache badge theo đúng quy tắc).
  4. **Thống kê & Xếp hạng (`/analytics`)**: Thống kê lượt truy cập thời gian thực (`INCR` + `HyperLogLog`), danh sách người dùng trực tuyến (`SET`), và Bảng xếp hạng Top 10 GPA (`ZSET`).
  5. **Giám sát Cụm 4 Node (`/cluster`)**: Theo dõi trạng thái trực tiếp của 4 máy vật lý qua Tailscale và giả lập ngắt kết nối (Simulate Failover) để kiểm chứng khả năng chịu lỗi Raft & Redis Sentinel.
