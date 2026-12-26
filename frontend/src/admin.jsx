import {
  LayoutDashboard, Server, Users, Monitor, Cpu,
  MemoryStick, Activity, ShieldCheck, ArrowLeft,
  CheckCircle2, AlertTriangle
} from "lucide-react";
import "./Admin.css";

const hosts = [
  { name: "host-01", cpu: 72, ram: 68, vms: 8 },
  { name: "host-02", cpu: 54, ram: 81, vms: 6 },
  { name: "host-03", cpu: 89, ram: 75, vms: 9 },
  { name: "host-04", cpu: 31, ram: 42, vms: 4 },
];

const tenants = [
  { name: "Acme Corp", email: "admin@acme.com", vms: 8, cpu: 12, ram: 24, status: "Active" },
  { name: "TechStart", email: "team@techstart.io", vms: 6, cpu: 8, ram: 16, status: "Active" },
  { name: "DataWorks", email: "cloud@dataworks.com", vms: 5, cpu: 10, ram: 20, status: "Active" },
  { name: "CloudNova", email: "ops@cloudnova.com", vms: 2, cpu: 4, ram: 8, status: "Active" },
];

function CapacityBar({ label, used, total, unit }) {
  const percentage = Math.round((used / total) * 100);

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
  const totalVms = tenants.reduce((sum, tenant) => sum + tenant.vms, 0);
  const allocatedCpu = tenants.reduce((sum, tenant) => sum + tenant.cpu, 0);
  const allocatedRam = tenants.reduce((sum, tenant) => sum + tenant.ram, 0);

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

        <section className="admin-metrics">
          <div className="admin-card">
            <div className="admin-card-icon blue"><Server /></div>
            <span>Physical Hosts</span>
            <h2>04</h2>
            <small>All hosts operational</small>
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
            <h2>{totalVms}</h2>
            <small>Across all tenants</small>
          </div>

          <div className="admin-card">
            <div className="admin-card-icon orange"><Activity /></div>
            <span>CPU Allocation</span>
            <h2>{allocatedCpu} / 96</h2>
            <small>Virtual CPU capacity</small>
          </div>
        </section>

        <section className="admin-section-grid">
          <div className="admin-panel">
            <div className="admin-panel-heading">
              <div>
                <h3>Infrastructure Capacity</h3>
                <p>Current aggregate resource allocation</p>
              </div>
              <Activity size={20} />
            </div>

            <CapacityBar label="Virtual CPU" used={allocatedCpu} total={96} unit="vCPU" />
            <CapacityBar label="Physical RAM" used={allocatedRam} total={128} unit="GB" />

            <div className="admin-capacity-note">
              <MemoryStick size={17} />
              RAM overcommit is disabled. CPU overcommit ratio is 1.5x.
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
              <strong className="health-good">4 / 4 Healthy</strong>
            </div>
            <div className="health-item">
              <span><Users size={17} /> Tenant Accounts</span>
              <strong className="health-good">4 Active</strong>
            </div>
            <div className="health-item">
              <span><Cpu size={17} /> CPU Capacity</span>
              <strong className="health-good">Available</strong>
            </div>
            <div className="health-item">
              <span><MemoryStick size={17} /> RAM Capacity</span>
              <strong className="health-good">Available</strong>
            </div>
          </div>
        </section>

        <section className="admin-panel admin-host-panel">
          <div className="admin-panel-heading">
            <div>
              <h3>Physical Host Monitoring</h3>
              <p>Resource utilization of each physical server</p>
            </div>
            <span className="admin-live"><i /> DEMO DATA</span>
          </div>

          <div className="admin-host-grid">
            {hosts.map(host => (
              <div className="admin-host" key={host.name}>
                <div className="admin-host-title">
                  <div className="admin-host-icon"><Server size={19} /></div>
                  <div>
                    <strong>{host.name}</strong>
                    <small>{host.vms} virtual machines</small>
                  </div>
                  {host.cpu >= 85
                    ? <AlertTriangle color="#d97706" size={17} />
                    : <CheckCircle2 color="#16a34a" size={17} />
                  }
                </div>

                <CapacityBar label="CPU" used={host.cpu} total={100} unit="%" />
                <CapacityBar label="RAM" used={host.ram} total={100} unit="%" />
              </div>
            ))}
          </div>
        </section>

        <section className="admin-panel admin-tenant-panel">
          <div className="admin-panel-heading">
            <div>
              <h3>Tenant Management</h3>
              <p>Resource consumption by tenant</p>
            </div>
            <span className="tenant-count">{tenants.length} tenants</span>
          </div>

          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>TENANT</th>
                  <th>VIRTUAL MACHINES</th>
                  <th>ALLOCATED vCPU</th>
                  <th>ALLOCATED RAM</th>
                  <th>STATUS</th>
                </tr>
              </thead>
              <tbody>
                {tenants.map(tenant => (
                  <tr key={tenant.name}>
                    <td>
                      <strong>{tenant.name}</strong>
                      <small>{tenant.email}</small>
                    </td>
                    <td>{tenant.vms}</td>
                    <td>{tenant.cpu} vCPU</td>
                    <td>{tenant.ram} GB</td>
                    <td><span className="tenant-active">{tenant.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <footer className="admin-footer">
          <span>NimbusLab Admin Console</span>
          <span>Monitoring preview · Backend integration pending</span>
        </footer>
      </main>
    </div>
  );
}