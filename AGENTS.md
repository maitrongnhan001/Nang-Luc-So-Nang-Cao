# Project Rules & Constraints (CTH574T - Distributed Database Final Project)

## 1. Directory & Configuration Scope
- **All** project source code, database configuration files, setup scripts, benchmark scripts, and documentation **MUST** be implemented exclusively inside the `project/` directory (`/Users/nhanmai/Documents/Master program/Advantage Database/project`).
- Do not place project configurations or implementation files outside of the `project/` directory.

## 2. Strict Native Local Execution (NO Containers, VMs, or Cloud)
- **NO Containers:** Do **NOT** use Docker, `docker-compose`, Podman, Kubernetes, or any containerization technology.
- **NO Virtual Machines:** Do **NOT** use VirtualBox, VMware, UTM, Parallels, Vagrant, Multipass, or any virtual machine environment.
- **NO Cloud / VPS:** Do **NOT** use cloud virtual private servers (AWS, GCP, Azure, DigitalOcean, etc.) or managed cloud databases (e.g., MongoDB Atlas, Supabase, CockroachDB Cloud).
- **Native Installation Only:** All database management systems (RDBMS/NewSQL and NoSQL) and application services must be installed and configured **natively** on the local operating systems of the team members' machines.

## 3. 4-Node Physical Cluster Topology
- The project is built by a **4-member team**, where each member's physical personal computer acts as **1 independent node** in a **4-node distributed cluster** (`Node 1`, `Node 2`, `Node 3`, `Node 4`).
- All configurations and scripts must be designed for **4 physical machines connecting directly to each other** over a local network (LAN) or mesh VPN (e.g., Tailscale / ZeroTier / Radmin VPN):
  - Parameterize node IP addresses (`NODE1_IP`, `NODE2_IP`, `NODE3_IP`, `NODE4_IP`) and ports clearly so each member can run their node configuration on their own machine.
  - Configure network binding (`bind_ip`, `listen_addresses`, `rpc_address`, etc.) for cross-machine communication rather than `127.0.0.1` / `localhost`-only setups.
  - Include clear per-node setup instructions and scripts so each of the 4 members can initialize, join, synchronize, and test fault tolerance (e.g., when 1 physical machine disconnects from the network).
