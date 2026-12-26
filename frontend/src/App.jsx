import { useState } from "react";
import Admin from "./Admin";

import {
  LayoutDashboard, Server, Monitor, Users, CreditCard,
  Activity, Settings, Search, Bell, Plus, Cpu, MemoryStick,
  HardDrive, ArrowUpRight, MoreHorizontal, Cloud,
  CheckCircle2, CirclePause, AlertCircle, ChevronDown,
  Zap, Menu
} from "lucide-react";
import "./App.css";

const hosts = [
  { name: "host-01", cpu: 72, ram: 68, vms: 8, status: "Healthy" },
  { name: "host-02", cpu: 54, ram: 81, vms: 6, status: "Healthy" },
  { name: "host-03", cpu: 89, ram: 75, vms: 9, status: "High Load" },
  { name: "host-04", cpu: 31, ram: 42, vms: 4, status: "Healthy" },
];

const initialVMs = [
  { id: "VM-001", name: "web-server-prod", tenant: "Acme Corp", host: "host-01", cpu: 4, ram: 8, os: "Ubuntu 24.04", status: "Running" },
  { id: "VM-002", name: "database-main", tenant: "Acme Corp", host: "host-02", cpu: 8, ram: 16, os: "Ubuntu 22.04", status: "Running" },
  { id: "VM-003", name: "dev-environment", tenant: "TechStart", host: "host-03", cpu: 2, ram: 4, os: "Debian 12", status: "Stopped" },
  { id: "VM-004", name: "windows-test", tenant: "TechStart", host: "host-04", cpu: 4, ram: 8, os: "Windows Server 2022", status: "Running" },
  { id: "VM-005", name: "analytics-engine", tenant: "DataWorks", host: "host-01", cpu: 4, ram: 8, os: "Ubuntu 24.04", status: "Running" },
];

const navigation = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Hosts", icon: Server },
  { label: "Virtual Machines", icon: Monitor },
  { label: "Tenants", icon: Users },
  { label: "Billing", icon: CreditCard },
  { label: "Activity Logs", icon: Activity },
];

function App() {
  const [activePage, setActivePage] = useState("Overview");
  const [policy, setPolicy] = useState("Best-Fit");
  const [search, setSearch] = useState("");
  const [vms] = useState(initialVMs);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const runningVMs = vms.filter(vm => vm.status === "Running").length;

  const filteredVMs = vms.filter(vm =>
    `${vm.name} ${vm.tenant} ${vm.id}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  if (window.location.pathname === "/admin") {
  return <Admin />;
}

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-icon"><Cloud size={23} /></div>
          <div>
            <h2>NimbusLab</h2>
            <span>MINI IaaS CONSOLE</span>
          </div>
        </div>

        <div className="nav-heading">WORKSPACE</div>
        <nav>
          {navigation.map(({ label, icon: Icon }) => (
            <button
              key={label}
              className={`nav-item ${activePage === label ? "active" : ""}`}
              onClick={() => {
                setActivePage(label);
                setSidebarOpen(false);
              }}
            >
              <Icon size={18} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="nav-heading settings-heading">PREFERENCES</div>
        <button
          className={`nav-item ${activePage === "Settings" ? "active" : ""}`}
          onClick={() => setActivePage("Settings")}
        >
          <Settings size={18} />
          <span>Settings</span>
        </button>

        <div className="sidebar-bottom">
          <div className="cloud-status">
            <div className="status-top">
              <span className="online-dot" />
              Infrastructure status
            </div>
            <p>All systems operational</p>
            <div className="status-line"><span /></div>
          </div>
          <div className="profile">
            <div className="avatar">A</div>
            <div className="profile-info">
              <strong>Administrator</strong>
              <span>admin@nimbuslab.io</span>
            </div>
            <MoreHorizontal size={19} />
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu" onClick={() => setSidebarOpen(!sidebarOpen)}>
              <Menu size={21} />
            </button>
            <div className="breadcrumb">Workspace <span>/</span> {activePage}</div>
          </div>
          <div className="topbar-right">
            <div className="environment"><span /> Demo Environment</div>
            <button className="icon-button"><Search size={18} /></button>
            <button className="icon-button notification">
              <Bell size={18} /><i />
            </button>
            <div className="top-avatar">A</div>
          </div>
        </header>

        <div className="page-content">
          <section className="welcome-row">
            <div>
              <div className="eyebrow">CLOUD INFRASTRUCTURE</div>
              <h1>{activePage === "Overview" ? "Infrastructure Overview" : activePage}</h1>
              <p>Monitor and manage your virtual infrastructure from one place.</p>
            </div>
            <button className="primary-button" onClick={() => setActivePage("Virtual Machines")}>
              <Plus size={17} /> Create Virtual Machine
            </button>
          </section>

          {activePage === "Overview" ? (
            <>
              <section className="metric-grid">
                <MetricCard
                  title="Total Hosts"
                  value="04"
                  detail="Physical infrastructure"
                  icon={Server}
                  color="blue"
                />
                <MetricCard
                  title="Virtual Machines"
                  value={String(vms.length).padStart(2, "0")}
                  detail={`${runningVMs} currently running`}
                  icon={Monitor}
                  color="purple"
                />
                <MetricCard
                  title="vCPU Allocated"
                  value="22 / 96"
                  detail="Across all physical hosts"
                  icon={Cpu}
                  color="green"
                />
                <MetricCard
                  title="RAM Allocated"
                  value="44 GB"
                  detail="Out of 128 GB physical"
                  icon={MemoryStick}
                  color="orange"
                />
              </section>

              <section className="dashboard-grid">
                <div className="panel resource-panel">
                  <div className="panel-header">
                    <div>
                      <h3>Host Resource Utilization</h3>
                      <p>Physical host capacity and allocation</p>
                    </div>
                    <button className="subtle-button">All hosts <ChevronDown size={15} /></button>
                  </div>

                  <div className="host-list">
                    {hosts.map(host => (
                      <div className="host-row" key={host.name}>
                        <div className="host-identity">
                          <div className="host-icon"><Server size={18} /></div>
                          <div>
                            <strong>{host.name}</strong>
                            <span>{host.vms} virtual machines</span>
                          </div>
                        </div>
                        <div className="host-meters">
                          <ResourceBar label="CPU" value={host.cpu} />
                          <ResourceBar label="RAM" value={host.ram} />
                        </div>
                        <span className={`host-status ${host.status === "Healthy" ? "healthy" : "warning"}`}>
                          {host.status}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="capacity-note">
                    <Zap size={16} />
                    <span>CPU overcommit ratio: <strong>1.5x</strong> · RAM overcommit: <strong>Disabled</strong></span>
                  </div>
                </div>

                <div className="panel policy-panel">
                  <div className="panel-header">
                    <div>
                      <h3>Placement Policy</h3>
                      <p>VM allocation strategy</p>
                    </div>
                    <div className="policy-icon"><Settings size={19} /></div>
                  </div>

                  <label className="field-label">ACTIVE ALLOCATION STRATEGY</label>
                  <div className="policy-options">
                    {["Best-Fit", "First-Fit"].map(option => (
                      <button
                        key={option}
                        onClick={() => setPolicy(option)}
                        className={`policy-option ${policy === option ? "selected" : ""}`}
                      >
                        <span className="radio-dot" />
                        <span>
                          <strong>{option}</strong>
                          <small>{option === "Best-Fit" ? "Minimize resource wastage" : "Select first available host"}</small>
                        </span>
                        {policy === option && <CheckCircle2 size={17} />}
                      </button>
                    ))}
                  </div>

                  <div className="policy-info">
                    <AlertCircle size={16} />
                    <span>This policy will be used when placing new virtual machines.</span>
                  </div>
                </div>
              </section>

              <section className="panel vm-panel">
                <div className="panel-header">
                  <div>
                    <h3>Virtual Machines</h3>
                    <p>Overview of provisioned instances</p>
                  </div>
                  <div className="table-actions">
                    <div className="search-box">
                      <Search size={16} />
                      <input
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        placeholder="Search VMs..."
                      />
                    </div>
                    <button className="subtle-button" onClick={() => setActivePage("Virtual Machines")}>
                      View all <ArrowUpRight size={15} />
                    </button>
                  </div>
                </div>

                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>INSTANCE</th>
                        <th>TENANT</th>
                        <th>HOST</th>
                        <th>RESOURCES</th>
                        <th>OPERATING SYSTEM</th>
                        <th>STATUS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredVMs.map(vm => (
                        <tr key={vm.id}>
                          <td>
                            <div className="vm-name">{vm.name}</div>
                            <div className="vm-id">{vm.id}</div>
                          </td>
                          <td>{vm.tenant}</td>
                          <td><span className="host-tag">{vm.host}</span></td>
                          <td>{vm.cpu} vCPU · {vm.ram} GB</td>
                          <td>{vm.os}</td>
                          <td>
                            <span className={`vm-status ${vm.status.toLowerCase()}`}>
                              {vm.status === "Running" ? <CheckCircle2 size={14} /> : <CirclePause size={14} />}
                              {vm.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                      {filteredVMs.length === 0 && (
                        <tr><td colSpan="6" className="empty-row">No matching virtual machines.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              <footer>
                <span>NimbusLab · Mini IaaS Console</span>
                <span>Frontend demo · Backend integration pending</span>
              </footer>
            </>
          ) : (
            <section className="panel placeholder-panel">
              <div className="placeholder-icon"><Cloud size={28} /></div>
              <h2>{activePage}</h2>
              <p>This section is part of the NimbusLab dashboard. We will implement its functionality in the next frontend steps.</p>
              <button className="primary-button" onClick={() => setActivePage("Overview")}>
                <LayoutDashboard size={17} /> Back to Overview
              </button>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

function MetricCard({ title, value, detail, icon: Icon, color }) {
  return (
    <div className="metric-card">
      <div className="metric-top">
        <span>{title}</span>
        <div className={`metric-icon ${color}`}><Icon size={19} /></div>
      </div>
      <div className="metric-value">{value}</div>
      <div className="metric-detail">{detail}</div>
    </div>
  );
}

function ResourceBar({ label, value }) {
  return (
    <div className="resource-meter">
      <div className="meter-label"><span>{label}</span><strong>{value}%</strong></div>
      <div className="meter-track">
        <div className={`meter-fill ${value >= 85 ? "high" : ""}`} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

export default App;