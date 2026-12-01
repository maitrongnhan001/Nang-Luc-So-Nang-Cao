import { RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { ClusterNodesResponse } from '../../api/client';

interface ClusterPageProps {
  clusterData: ClusterNodesResponse;
  masterNodeId: number;
  onRefresh: () => void;
  onSimulateFailure: (nodeId: number, currentStatus: string) => void;
}

export function ClusterPage({
  clusterData,
  masterNodeId,
  onRefresh,
  onSimulateFailure,
}: ClusterPageProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Giám sát Cụm 4 Node Vật lý</h1>
          <p className="text-sm text-[#475569]">
            Đồng bộ trực tiếp qua WebSocket (RF = {clusterData.replicationFactor} • Node phục vụ: Node 0
            {clusterData.servedByNode} • Master: Node 0{masterNodeId}).
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold ${
              clusterData.clusterStable
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-red-50 text-red-700 border border-red-200'
            }`}
          >
            {clusterData.clusterStable ? 'Trạng thái cụm: ỔN ĐỊNH (Đủ Quorum)' : 'Cảnh báo: MẤT QUORUM'}
          </span>
          <button
            onClick={onRefresh}
            className="px-3.5 py-2 bg-white border border-[#E2E8F0] hover:bg-slate-50 rounded-xl text-xs font-semibold flex items-center gap-1.5"
          >
            <RefreshCw className="w-4 h-4 text-[#2563EB]" />
            <span>Kiểm tra lại</span>
          </button>
        </div>
      </div>

      {/* 4 Physical Node Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {clusterData.nodes.map((node) => {
          const isUp = node.status === 'UP';
          return (
            <div
              key={node.nodeId}
              className={`bg-white p-6 rounded-2xl border transition-all shadow-xs space-y-5 ${
                isUp ? 'border-[#E2E8F0]' : 'border-red-300 bg-red-50/20'
              }`}
            >
              {/* Card Header */}
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                      isUp ? 'bg-emerald-50 text-emerald-600' : 'bg-red-100 text-red-600'
                    }`}
                  >
                    {isUp ? <Wifi className="w-5 h-5" /> : <WifiOff className="w-5 h-5" />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-base text-[#0F172A]">Node 0{node.nodeId}</h3>
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                          isUp ? 'bg-emerald-50 text-emerald-700' : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {node.status}
                      </span>
                    </div>
                    <div className="text-xs text-[#64748B] mt-0.5">
                      {node.hostname} • Tailscale IP:{' '}
                      <span className="font-mono font-semibold text-[#2563EB]">{node.tailscaleIp}</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => onSimulateFailure(node.nodeId, node.status)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    isUp
                      ? 'bg-red-50 hover:bg-red-100 text-red-700 border border-red-200'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  }`}
                >
                  {isUp ? 'Ngắt kết nối' : 'Khôi phục'}
                </button>
              </div>

              {/* CPU / RAM / Latency / Uptime */}
              <div className="grid grid-cols-4 gap-3 bg-[#F8FAFC] p-3.5 rounded-xl border border-[#E2E8F0] text-center">
                <div>
                  <div className="text-[11px] text-[#64748B]">CPU</div>
                  <div className="text-sm font-bold text-[#0F172A]">{node.cpuPercent}%</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#64748B]">RAM</div>
                  <div className="text-sm font-bold text-[#0F172A]">{node.ramPercent}%</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#64748B]">Độ trễ</div>
                  <div className="text-sm font-bold text-[#2563EB]">{node.latencyMs}ms</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#64748B]">Thời gian chạy</div>
                  <div className="text-xs font-semibold text-[#334155] mt-0.5">{node.uptime}</div>
                </div>
              </div>

              {/* YugabyteDB + Redis Service Roles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl border border-[#E2E8F0] bg-white">
                  <div className="font-bold text-[#0F172A] mb-1">
                    YugabyteDB YSQL (:{node.ysql.port}) — {node.ysql.role}
                  </div>
                  <div className="text-[#64748B]">
                    Leaders: <strong className="text-[#0F172A]">{node.ysql.tabletLeaders}</strong> • Followers:{' '}
                    <strong className="text-[#0F172A]">{node.ysql.tabletFollowers}</strong>
                  </div>
                </div>

                <div className="p-3 rounded-xl border border-[#E2E8F0] bg-white">
                  <div className="font-bold text-[#0F172A] mb-1">
                    Redis (:{node.redis.port}) — {node.redis.role}
                  </div>
                  <div className="text-[#64748B]">
                    Sentinel (:{node.redis.sentinelPort}):{' '}
                    <strong className={isUp ? 'text-emerald-600' : 'text-red-600'}>
                      {node.redis.sentinel}
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
