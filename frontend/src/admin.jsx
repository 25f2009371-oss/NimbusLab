
import { useEffect, useState } from "react";
import {
  Server, Users, Monitor, Cpu, MemoryStick, Activity,
  ShieldCheck, ArrowLeft, CheckCircle2, AlertTriangle,
  Settings, Save
} from "lucide-react";
import "./admin.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
function CapacityBar({ label, used, total, unit }) {
  const percentage = total ? Math.round((used / total) * 100) : 0;

  return (
    <div className="admin-capacity">
      <div className="admin-capacity-label">
        <span>{label}</span>
        <strong>{used} / {total} {unit}</strong>
      </div>
      <div className="admin-track">
        <div
          className={`admin-fill ${percentage >= 85 ? "danger" : ""}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
      <small>{percentage}% utilized</small>
    </div>
  );
}

export default function Admin() {
  const [hosts, setHosts] = useState([]);
  const [tenants, setTenants] = useState([]);
  const [vms, setVms] = useState([]);
  const [policy, setPolicy] = useState("Best-Fit");
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [policyMessage, setPolicyMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadData() {
    try {
      const [
        hostResponse,
        tenantResponse,
        vmResponse,
        policyResponse
      ] = await Promise.all([
        fetch(`${API}/api/hosts`),
        fetch(`${API}/api/tenants`),
        fetch(`${API}/api/vms`),
        fetch(`${API}/api/policy`)
      ]);

      if (
        !hostResponse.ok ||
        !tenantResponse.ok ||
        !vmResponse.ok ||
        !policyResponse.ok
      ) {
        throw new Error("Could not load dashboard data.");
      }

      const hostData = await hostResponse.json();
      const tenantData = await tenantResponse.json();
      const vmData = await vmResponse.json();
      const policyData = await policyResponse.json();

      setHosts(hostData.hosts || []);
      setTenants(tenantData.tenants || []);
      setVms(vmData.vms || []);
      setPolicy(policyData.allocation_policy || "Best-Fit");
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function savePolicy() {
    setSavingPolicy(true);
    setPolicyMessage("");

    try {
      const response = await fetch(`${API}/api/policy`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ policy })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not update policy.");
      }

      setPolicyMessage(`Successfully switched to ${data.allocation_policy}.`);
    } catch (err) {
      setPolicyMessage(err.message);
    } finally {
      setSavingPolicy(false);
    }
  }

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 5000);
    return () => clearInterval(interval);
  }, []);

  const totalCpu = hosts.reduce((sum, h) => sum + Number(h.total_vcpu), 0);
  const usedCpu = hosts.reduce((sum, h) => sum + Number(h.used_vcpu), 0);
  const totalRam = hosts.reduce((sum, h) => sum + Number(h.total_ram), 0);
  const usedRam = hosts.reduce((sum, h) => sum + Number(h.used_ram), 0);

  return (
    <div className="admin-page">
      <header className="admin-topbar">
        <div className="admin-brand">
          <div className="admin-logo"><ShieldCheck size={23} /></div>
          <div>
            <h2>NimbusLab</h2>
            <span>ADMIN CONTROL PANEL</span>
          </div>
        </div>
        <div className="admin-user">
          <span className="admin-online" />
          Administrator
          <div className="admin-avatar">A</div>
        </div>
      </header>

      <main className="admin-content">
        <div className="admin-heading">
          <div>
            <div className="admin-eyebrow">SYSTEM ADMINISTRATION</div>
            <h1>Infrastructure Control Center</h1>
            <p>Monitor all tenants, virtual machines and physical resources.</p>
          </div>
          <a href="/" className="admin-back">
            <ArrowLeft size={16} /> User Dashboard
          </a>
        </div>

        {loading && <p>Loading infrastructure data...</p>}
        {error && <p style={{ color: "red" }}>{error}</p>}

        {!loading && !error && (
          <>
            <section className="admin-panel" style={{ marginBottom: 24 }}>
              <div className="admin-panel-heading">
                <div>
                  <h3><Settings size={18} style={{ verticalAlign: "middle" }} /> VM Allocation Policy</h3>
                  <p>Choose how new virtual machines are assigned to physical hosts.</p>
                </div>
                <span className="admin-live"><i /> ACTIVE</span>
              </div>

              <div style={{
                display: "flex",
                alignItems: "center",
                gap: 16,
                flexWrap: "wrap"
              }}>
                <select
                  value={policy}
                  onChange={(e) => {
                    setPolicy(e.target.value);
                    setPolicyMessage("");
                  }}
                  style={{
                    padding: "12px 16px",
                    minWidth: 190,
                    borderRadius: 8,
                    border: "1px solid #d1d5db",
                    fontSize: 14
                  }}
                >
                  <option value="Best-Fit">Best-Fit</option>
                  <option value="First-Fit">First-Fit</option>
                </select>

                <button
                  onClick={savePolicy}
                  disabled={savingPolicy}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "12px 20px",
                    border: "none",
                    borderRadius: 8,
                    background: "#2563eb",
                    color: "white",
                    cursor: savingPolicy ? "wait" : "pointer"
                  }}
                >
                  <Save size={16} />
                  {savingPolicy ? "Saving..." : "Save Policy"}
                </button>
              </div>

              <p style={{ marginTop: 12, fontSize: 13, color: "#64748b" }}>
                {policy === "Best-Fit"
                  ? "Best-Fit selects the suitable host with the least normalized remaining resources."
                  : "First-Fit selects the first suitable host in host ID order."}
              </p>

              {policyMessage && (
                <p style={{ fontSize: 13, color: policyMessage.startsWith("Successfully") ? "#16a34a" : "#dc2626" }}>
                  {policyMessage}
                </p>
              )}
            </section>

            <section className="admin-metrics">
              <div className="admin-card">
                <div className="admin-card-icon blue"><Server /></div>
                <span>Physical Hosts</span>
                <h2>{hosts.length}</h2>
                <small>Connected to backend</small>
              </div>

              <div className="admin-card">
                <div className="admin-card-icon purple"><Users /></div>
                <span>Total Tenants</span>
                <h2>{tenants.length}</h2>
                <small>Registered tenants</small>
              </div>

              <div className="admin-card">
                <div className="admin-card-icon green"><Monitor /></div>
                <span>Total Virtual Machines</span>
                <h2>{vms.length}</h2>
                <small>Across all tenants</small>
              </div>

              <div className="admin-card">
                <div className="admin-card-icon orange"><Cpu /></div>
                <span>Allocated vCPU</span>
                <h2>{usedCpu} / {totalCpu}</h2>
                <small>{usedRam} GB RAM allocated</small>
              </div>
            </section>

            <section className="admin-section-grid">
              <div className="admin-panel">
                <div className="admin-panel-heading">
                  <div>
                    <h3>Infrastructure Capacity</h3>
                    <p>Live resource allocation</p>
                  </div>
                  <Activity size={20} />
                </div>
                <CapacityBar label="Virtual CPU" used={usedCpu} total={totalCpu} unit="vCPU" />
                <CapacityBar label="Physical RAM" used={usedRam} total={totalRam} unit="GB" />
                <div className="admin-capacity-note">
                  <MemoryStick size={17} />
                  RAM overcommit disabled. CPU overcommit ratio is 1.5x.
                </div>
              </div>

              <div className="admin-panel">
                <div className="admin-panel-heading">
                  <div>
                    <h3>System Health</h3>
                    <p>Infrastructure status overview</p>
                  </div>
                  <CheckCircle2 size={20} color="#16a34a" />
                </div>
                <div className="health-item">
                  <span><Server size={17} /> Physical Hosts</span>
                  <strong className="health-good">{hosts.length} Connected</strong>
                </div>
                <div className="health-item">
                  <span><Users size={17} /> Tenant Accounts</span>
                  <strong className="health-good">{tenants.length} Registered</strong>
                </div>
                <div className="health-item">
                  <span><Cpu size={17} /> CPU Capacity</span>
                  <strong className="health-good">{totalCpu - usedCpu} Available</strong>
                </div>
                <div className="health-item">
                  <span><MemoryStick size={17} /> RAM Capacity</span>
                  <strong className="health-good">{totalRam - usedRam} GB Available</strong>
                </div>
              </div>
            </section>

            <section className="admin-panel admin-host-panel">
              <div className="admin-panel-heading">
                <div>
                  <h3>Physical Host Monitoring</h3>
                  <p>Live resource utilization of each physical server</p>
                </div>
                <span className="admin-live"><i /> LIVE DATA</span>
              </div>

              <div className="admin-host-grid">
                {hosts.map(host => (
                  <div className="admin-host" key={host.id}>
                    <div className="admin-host-title">
                      <div className="admin-host-icon"><Server size={19} /></div>
                      <div>
                        <strong>{host.name}</strong>
                        <small>{host.used_vcpu} / {host.total_vcpu} vCPU used</small>
                      </div>
                      {host.used_vcpu / host.total_vcpu >= 0.85
                        ? <AlertTriangle color="#d97706" size={17} />
                        : <CheckCircle2 color="#16a34a" size={17} />
                      }
                    </div>
                    <CapacityBar label="CPU" used={host.used_vcpu} total={host.total_vcpu} unit="vCPU" />
                    <CapacityBar label="RAM" used={host.used_ram} total={host.total_ram} unit="GB" />
                  </div>
                ))}
              </div>
            </section>

            <section className="admin-panel admin-tenant-panel">
              <div className="admin-panel-heading">
                <div>
                  <h3>Virtual Machine Management</h3>
                  <p>All virtual machines across registered tenants</p>
                </div>
                <span className="tenant-count">{vms.length} VMs</span>
              </div>

              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>VM NAME</th>
                      <th>TENANT</th>
                      <th>PHYSICAL HOST</th>
                      <th>CPU</th>
                      <th>RAM</th>
                      <th>OPERATING SYSTEM</th>
                      <th>STATUS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {vms.length === 0 ? (
                      <tr><td colSpan="7">No virtual machines found.</td></tr>
                    ) : (
                      vms.map(vm => (
                        <tr key={vm.id}>
                          <td>
                            <strong>{vm.name}</strong>
                            <small>{vm.id}</small>
                          </td>
                          <td>{vm.tenant_name || vm.tenant_id}</td>
                          <td>{vm.host_name || vm.host_id || "Unassigned"}</td>
                          <td>{vm.vcpu} vCPU</td>
                          <td>{vm.ram_gb} GB</td>
                          <td>{vm.os}</td>
                          <td><span className="tenant-active">{vm.status}</span></td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="admin-panel admin-tenant-panel">
              <div className="admin-panel-heading">
                <div>
                  <h3>Tenant Management</h3>
                  <p>Registered tenant accounts</p>
                </div>
                <span className="tenant-count">{tenants.length} tenants</span>
              </div>

              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>TENANT</th>
                      <th>TENANT ID</th>
                      <th>STATUS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tenants.map(tenant => (
                      <tr key={tenant.id}>
                        <td><strong>{tenant.name}</strong></td>
                        <td>{tenant.id}</td>
                        <td><span className="tenant-active">Registered</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        <footer className="admin-footer">
          <span>NimbusLab Admin Console</span>
          <span>Backend connected · Refreshes every 5 seconds</span>
        </footer>
      </main>
    </div>
  );
}
