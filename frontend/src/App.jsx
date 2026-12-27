
import { useEffect, useMemo, useState } from "react";
import Admin from "./admin";

import {
  LayoutDashboard, Server, Monitor, Users, CreditCard, Activity,
  Settings, Search, Plus, Cpu, MemoryStick, Cloud, CheckCircle2,
  CirclePause, AlertCircle, RefreshCw, Zap
} from "lucide-react";

import "./App.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

const OS_LIST = [
  "Ubuntu 22.04",
  "Ubuntu 24.04",
  "Debian 12",
  "Windows Server 2022"
];

const TENANT_ID_FALLBACK = "";

const nav = [
  ["Overview", LayoutDashboard],
  ["Hosts", Server],
  ["Virtual Machines", Monitor],
  ["Tenants", Users],
  ["Billing", CreditCard],
  ["Activity Logs", Activity],
  ["Settings", Settings],
];

const money = value => `₹${Number(value || 0).toFixed(2)}`;

const duration = seconds => {
  const totalMinutes = Math.floor(Number(seconds || 0) / 60);
  return `${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60}m`;
};

function App() {
  const [page, setPage] = useState("Overview");

  const [hosts, setHosts] = useState([]);
  const [vms, setVms] = useState([]);
  const [tenants, setTenants] = useState([]);
  const [policy, setPolicy] = useState("Best-Fit");
  const [billing, setBilling] = useState(null);
  const [events, setEvents] = useState([]);

  const [tenantId, setTenantId] = useState(TENANT_ID_FALLBACK);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");

  const [vmName, setVmName] = useState("");
  const [tenantName, setTenantName] = useState("");

  const [vcpu, setVcpu] = useState("2");
  const [ram, setRam] = useState("4");
  const [os, setOs] = useState("Ubuntu 24.04");

  const request = async (path, options = {}) => {
    const response = await fetch(`${API}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {})
      }
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || `Request failed (${response.status})`
      );
    }

    return data;
  };

  const loadCore = async () => {
    const [h, v, t, p] = await Promise.all([
      request("/api/hosts"),
      request("/api/vms"),
      request("/api/tenants"),
      request("/api/policy")
    ]);

    setHosts(h.hosts || []);
    setVms(v.vms || []);
    setTenants(t.tenants || []);
    setPolicy(p.allocation_policy || "Best-Fit");


  };

  const loadPageData = async selectedPage => {
    if (selectedPage === "Billing") {
      const id = tenantId || tenants[0]?.id;

      if (id) {
        setBilling(await request(`/api/tenants/${id}/bill`));
      } else {
        setBilling(null);
      }
    }

    if (selectedPage === "Activity Logs") {
      const result = await request("/api/events");
      setEvents(result.events || []);
    }
  };

  const refresh = async () => {
    try {
      await loadCore();
      await loadPageData(page);
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();

    const timer = setInterval(refresh, 10000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!loading) {
      loadPageData(page).catch(e => setError(e.message));
    }
  }, [page, tenantId]);

  useEffect(() => {
  if (!tenantId && tenants.length > 0) {
    setTenantId(String(tenants[0].id));
  }
}, [tenants, tenantId]);

  const runningVMs = vms.filter(
    vm => vm.status === "Running"
  ).length;

  const totalCpu = hosts.reduce(
    (sum, h) => sum + Number(h.used_vcpu || 0), 0
  );

  const totalRam = hosts.reduce(
    (sum, h) => sum + Number(h.used_ram || 0), 0
  );

  const cpuCapacity = hosts.reduce(
    (sum, h) => sum + Number(h.total_vcpu || 0), 0
  );

  const ramCapacity = hosts.reduce(
    (sum, h) => sum + Number(h.total_ram || 0), 0
  );

  const filteredVMs = useMemo(() => {
    return vms.filter(vm =>
      `${vm.name} ${vm.tenant_name || ""} ${vm.id}`
        .toLowerCase()
        .includes(search.toLowerCase())
    );
  }, [vms, search]);

  const showMessage = (message, isError = false) => {
    setNotice(message);
    setError(isError ? message : "");
  };

  const changePolicy = async value => {
    setBusy(true);

    try {
      const result = await request("/api/policy", {
        method: "PATCH",
        body: JSON.stringify({ policy: value })
      });

      setPolicy(result.allocation_policy);

      showMessage(
        `Allocation policy changed to ${result.allocation_policy}.`
      );
    } catch (e) {
      showMessage(e.message, true);
    } finally {
      setBusy(false);
    }
  };

  // CREATE TENANT
  const createTenant = async e => {
    e.preventDefault();

    const name = tenantName.trim();

    if (!name) {
      showMessage("Please enter a valid tenant name.", true);
      return;
    }

    setBusy(true);

    try {
      const result = await request("/api/tenants", {
        method: "POST",
        body: JSON.stringify({ name })
      });

      const newTenant = result.tenant;

      // Refresh tenants and other core information.
      await loadCore();

      // Select the newly created tenant.
      setTenantId(newTenant.id);
      setTenantName("");

      // Retrieve its initial bill.
      const newBill = await request(
        `/api/tenants/${newTenant.id}/bill`
      );

      setBilling(newBill);

      showMessage(
        `Tenant "${newTenant.name}" created successfully.`
      );
    } catch (e) {
      showMessage(e.message, true);
    } finally {
      setBusy(false);
    }
  };

  const createVM = async e => {
    e.preventDefault();

    if (!vmName.trim()) {
      showMessage("Please enter a VM name.", true);
      return;
    }

    if (!tenantId) {
      showMessage("Please select a tenant.", true);
      return;
    }

    setBusy(true);

    try {
      const result = await request("/api/vms", {
        method: "POST",
        body: JSON.stringify({
          name: vmName.trim(),
          tenant_id: tenantId,
          vcpu: Number(vcpu),
          ram_gb: Number(ram),
          os
        })
      });

      setVmName("");

      await loadCore();

      showMessage(
        `VM created on ${result.allocated_host || "a host"}.`
      );
    } catch (e) {
      showMessage(e.message, true);
    } finally {
      setBusy(false);
    }
  };

  const vmAction = async (vm, action) => {
    if (
      action === "terminate" &&
      !window.confirm(`Terminate ${vm.name}? This cannot be undone.`)
    ) {
      return;
    }

    try {
      const result = await request(`/api/vms/${vm.id}`, {
        method: "PATCH",
        body: JSON.stringify({ action })
      });

      await loadCore();

      showMessage(result.message || `VM ${action} completed.`);
    } catch (e) {
      showMessage(e.message, true);
    }
  };

  const migrateVM = async vm => {
    const target = window.prompt(
      `Current host: ${vm.host_name}\nEnter target host ID (host-1, host-2, host-3, host-4):`
    );

    if (!target) return;

    try {
      const result = await request(`/api/vms/${vm.id}/migrate`, {
        method: "POST",
        body: JSON.stringify({
          target_host_id: target.trim()
        })
      });

      await loadCore();

      showMessage(result.message);
    } catch (e) {
      showMessage(e.message, true);
    }
  };

  if (window.location.pathname === "/admin") {
    return <Admin />;
  }

  if (loading) {
    return <div className="loading-screen">Loading NimbusLab...</div>;
  }

  const pageTitle =
    page === "Overview" ? "Infrastructure Overview" : page;

  return (
    <div className="app-shell">

      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <Cloud size={23} />
          </div>

          <div>
            <h2>NimbusLab</h2>
            <span>MINI IAAS CONSOLE</span>
          </div>
        </div>

        <div className="nav-heading">WORKSPACE</div>

        <nav>
          {nav.map(([label, Icon]) => (
            <button
              key={label}
              className={`nav-item ${page === label ? "active" : ""}`}
              onClick={() => {
                setPage(label);
                setNotice("");
              }}
            >
              <Icon size={18} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="cloud-status">
            <div className="status-top">
              <span className="online-dot" />
              Infrastructure status
            </div>

            <p>
              {error
                ? "Check backend connection"
                : "Backend connected"}
            </p>

            <div className="status-line"><span /></div>
          </div>

          <div className="profile">
            <div className="avatar">A</div>

            <div className="profile-info">
              <strong>Administrator</strong>
              <span>admin@nimbuslab.io</span>
            </div>
          </div>
        </div>
      </aside>

      <main className="main-content">

        <header className="topbar">
          <div className="breadcrumb">
            Workspace <span>/</span> {page}
          </div>

          <div className="topbar-right">
            <div className="environment">
              <span /> Demo Environment
            </div>

            <button className="subtle-button" onClick={refresh}>
              <RefreshCw size={15} /> Refresh
            </button>
          </div>
        </header>

        <div className="page-content">

          <section className="welcome-row">
            <div>
              <div className="eyebrow">CLOUD INFRASTRUCTURE</div>
              <h1>{pageTitle}</h1>
              <p>
                Monitor and manage your virtual infrastructure from one place.
              </p>
            </div>

            <button
              className="primary-button"
              onClick={() => setPage("Virtual Machines")}
            >
              <Plus size={17} /> Create Virtual Machine
            </button>
          </section>

          {(notice || error) && (
            <div
              className="policy-info"
              style={{
                marginBottom: 18,
                color: error ? "#c43e3e" : "#21865b"
              }}
            >
              {error
                ? <AlertCircle size={17} />
                : <CheckCircle2 size={17} />}

              <span>{notice || error}</span>
            </div>
          )}

          {page === "Overview" && <>
            <section className="metric-grid">
              <Metric
                title="Total Hosts"
                value={hosts.length}
                detail="Physical infrastructure"
                icon={Server}
              />

              <Metric
                title="Virtual Machines"
                value={vms.length}
                detail={`${runningVMs} currently running`}
                icon={Monitor}
              />

              <Metric
                title="vCPU Allocated"
                value={`${totalCpu} / ${cpuCapacity}`}
                detail="Across all physical hosts"
                icon={Cpu}
              />

              <Metric
                title="RAM Allocated"
                value={`${totalRam} GB`}
                detail={`Out of ${ramCapacity} GB physical`}
                icon={MemoryStick}
              />
            </section>

            <section className="dashboard-grid">
              <div className="panel resource-panel">
                <PanelHeader
                  title="Host Resource Utilization"
                  subtitle="Physical host capacity and allocation"
                />

                {hosts.map(host => (
                  <HostRow
                    key={host.id}
                    host={host}
                    vmCount={vms.filter(
                      v => v.host_id === host.id &&
                      v.status !== "Terminated"
                    ).length}
                  />
                ))}

                <div className="capacity-note">
                  <Zap size={16} />
                  CPU overcommit ratio: <strong>1.5x</strong>
                  · RAM overcommit: <strong>Disabled</strong>
                </div>
              </div>

              <div className="panel policy-panel">
                <PanelHeader
                  title="Placement Policy"
                  subtitle="VM allocation strategy"
                />

                <PolicyControl
                  policy={policy}
                  busy={busy}
                  onChange={changePolicy}
                />
              </div>
            </section>

            <VMTable
              vms={filteredVMs}
              search={search}
              setSearch={setSearch}
              compact
            />
          </>}

          {page === "Hosts" && (
            <section className="panel">
              <PanelHeader
                title="Physical Hosts"
                subtitle={`${hosts.length} registered infrastructure hosts`}
              />

              <div className="host-cards">
                {hosts.map(host => (
                  <div className="host-card" key={host.id}>
                    <div className="host-card-top">
                      <Server size={22} />
                      <span className="host-tag">{host.id}</span>
                    </div>

                    <h3>{host.name}</h3>
                    <p>{host.physical_cores} physical cores</p>

                    <div className="host-stat">
                      <span>vCPU</span>
                      <strong>{host.used_vcpu} / {host.total_vcpu}</strong>
                    </div>

                    <Progress
                      value={
                        host.total_vcpu
                          ? host.used_vcpu / host.total_vcpu * 100
                          : 0
                      }
                    />

                    <div className="host-stat">
                      <span>RAM</span>
                      <strong>{host.used_ram} / {host.total_ram} GB</strong>
                    </div>

                    <Progress
                      value={
                        host.total_ram
                          ? host.used_ram / host.total_ram * 100
                          : 0
                      }
                    />

                    <div className="host-stat">
                      <span>Available vCPU</span>
                      <strong>{host.available_vcpu}</strong>
                    </div>

                    <div className="host-stat">
                      <span>Available RAM</span>
                      <strong>{host.available_ram} GB</strong>
                    </div>

                    <p className="host-health">
                      <CheckCircle2 size={14} /> Healthy
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {page === "Virtual Machines" && <>
            <section className="panel vm-panel">
              <PanelHeader
                title="Create a Virtual Machine"
                subtitle="Configure and provision a new virtual server."
              />

              <form onSubmit={createVM} className="vm-create-form">
                <Field label="VM NAME">
                  <input
                    className="form-input"
                    value={vmName}
                    onChange={e => setVmName(e.target.value)}
                    placeholder="Example: Ubuntu-Server-01"
                    required
                  />
                </Field>

                <Field label="TENANT">
                  <select
                    className="form-input"
                    value={tenantId}
                    onChange={e => setTenantId(e.target.value)}
                    required
                  >
                    <option value="">Select tenant</option>

                    {tenants.map(t => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="vCPU CORES">
                  <select
                    className="form-input"
                    value={vcpu}
                    onChange={e => setVcpu(e.target.value)}
                  >
                    {[1, 2, 4, 8].map(n => (
                      <option key={n} value={n}>
                        {n} vCPU
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="RAM">
                  <select
                    className="form-input"
                    value={ram}
                    onChange={e => setRam(e.target.value)}
                  >
                    {[1, 2, 4, 8, 16].map(n => (
                      <option key={n} value={n}>
                        {n} GB
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="OPERATING SYSTEM">
                  <select
                    className="form-input"
                    value={os}
                    onChange={e => setOs(e.target.value)}
                  >
                    {OS_LIST.map(item => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </Field>

                <Field label="ALLOCATION POLICY">
                  <input
                    className="form-input"
                    value={policy}
                    readOnly
                  />
                </Field>

                <div className="vm-form-actions">
                  <button
                    className="primary-button"
                    disabled={busy || !tenants.length}
                  >
                    <Plus size={16} />
                    {busy ? "Working..." : "Create Virtual Machine"}
                  </button>
                </div>
              </form>
            </section>

            <VMTable
              vms={vms}
              actions
              onAction={vmAction}
              onMigrate={migrateVM}
            />
          </>}

          {/* TENANTS PAGE */}
          {page === "Tenants" && <>
            <section className="panel vm-panel">
              <PanelHeader
                title="Create a New Tenant"
                subtitle="Register a new tenant account in NimbusLab."
              />

              <form
                onSubmit={createTenant}
                className="vm-create-form"
              >
                <Field label="TENANT NAME">
                  <input
                    className="form-input"
                    value={tenantName}
                    onChange={e => setTenantName(e.target.value)}
                    placeholder="Example: Nimbus Demo Tenant"
                    required
                  />
                </Field>

                <div className="vm-form-actions">
                  <button
                    type="submit"
                    className="primary-button"
                    disabled={busy || !tenantName.trim()}
                  >
                    <Plus size={16} />
                    {busy ? "Creating..." : "Create Tenant"}
                  </button>
                </div>
              </form>
            </section>

            <section className="panel">
              <PanelHeader
                title="Registered Tenants"
                subtitle={`${tenants.length} accounts registered in NimbusLab`}
              />

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>TENANT</th>
                      <th>TENANT ID</th>
                      <th>TOTAL VMS</th>
                      <th>RUNNING</th>
                      <th>STOPPED / TERMINATED</th>
                    </tr>
                  </thead>

                  <tbody>
                    {tenants.map(t => {
                      const tenantVMs = vms.filter(
                        v => String(v.tenant_id) === String(t.id)
                      );

                      return (
                        <tr key={t.id}>
                          <td><strong>{t.name}</strong></td>
                          <td className="vm-id">{t.id}</td>
                          <td>{tenantVMs.length}</td>

                          <td>
                            {tenantVMs.filter(
                              v => v.status === "Running"
                            ).length}
                          </td>

                          <td>
                            {tenantVMs.filter(
                              v => v.status !== "Running"
                            ).length}
                          </td>
                        </tr>
                      );
                    })}

                    {!tenants.length && (
                      <Empty
                        colSpan={5}
                        text="No tenants found."
                      />
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>}

          {page === "Billing" && (
            <BillingPage
              tenants={tenants}
              tenantId={tenantId}
              setTenantId={setTenantId}
              billing={billing}
              onRefresh={() => loadPageData("Billing")}
            />
          )}

          {page === "Activity Logs" && (
            <section className="panel">
              <PanelHeader
                title="Activity Logs"
                subtitle="Recent virtual machine events from the database"
              />

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>TIME</th>
                      <th>VM</th>
                      <th>EVENT</th>
                      <th>DETAILS</th>
                    </tr>
                  </thead>

                  <tbody>
                    {events.map((event, index) => (
                      <tr key={event.id || `${event.vm_id}-${index}`}>
                        <td>
                          {event.created_at
                            ? new Date(event.created_at).toLocaleString()
                            : "—"}
                        </td>

                        <td>
                          <strong>
                            {event.vm_name || event.vm_id || "Unknown VM"}
                          </strong>
                        </td>

                        <td>
                          <span className="host-tag">
                            {event.event_type}
                          </span>
                        </td>

                        <td>{event.details || "—"}</td>
                      </tr>
                    ))}

                    {!events.length && (
                      <Empty
                        colSpan={4}
                        text="No activity events recorded yet."
                      />
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {page === "Settings" && (
            <section className="panel settings-panel">
              <PanelHeader
                title="Infrastructure Settings"
                subtitle="Manage the configuration used by NimbusLab."
              />

              <div className="settings-block">
                <h3>VM Allocation Policy</h3>
                <p>
                  Choose how new virtual machines are assigned to physical hosts.
                </p>

                <PolicyControl
                  policy={policy}
                  busy={busy}
                  onChange={changePolicy}
                />
              </div>

              <div className="settings-block">
                <h3>Billing Rates</h3>
                <p>Current demo pricing used by the billing calculator.</p>

                <div className="rate-grid">
                  <div>
                    <strong>₹3</strong>
                    <span>per vCPU-hour</span>
                  </div>

                  <div>
                    <strong>₹0.50</strong>
                    <span>per GB-hour of RAM</span>
                  </div>
                </div>
              </div>

              <div className="settings-block">
                <h3>System Information</h3>
                <p>
                  Frontend: React · Backend: Node.js / Express · Database: PostgreSQL
                </p>
              </div>
            </section>
          )}

          <footer>
            <span>NimbusLab · Mini IaaS Console</span>
            <span>React · Node.js · PostgreSQL</span>
          </footer>

        </div>
      </main>
    </div>
  );
}

// REUSABLE COMPONENTS

function Metric({ title, value, detail, icon: Icon }) {
  return (
    <div className="metric-card">
      <div className="metric-top">
        <span>{title}</span>
        <div className="metric-icon blue">
          <Icon size={19} />
        </div>
      </div>

      <div className="metric-value">{value}</div>
      <div className="metric-detail">{detail}</div>
    </div>
  );
}

function PanelHeader({ title, subtitle }) {
  return (
    <div className="panel-header">
      <div>
        <h3>{title}</h3>
        <p>{subtitle}</p>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div className="form-field">
      <label className="field-label">{label}</label>
      {children}
    </div>
  );
}

function Empty({ colSpan, text }) {
  return (
    <tr>
      <td colSpan={colSpan} className="empty-row">
        {text}
      </td>
    </tr>
  );
}

function Progress({ value }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));

  return (
    <div className="meter-track">
      <div
        className="meter-fill"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

function HostRow({ host, vmCount }) {
  const cpu = host.total_vcpu
    ? Math.round(host.used_vcpu / host.total_vcpu * 100)
    : 0;

  const ram = host.total_ram
    ? Math.round(host.used_ram / host.total_ram * 100)
    : 0;

  return (
    <div className="host-row">
      <div className="host-identity">
        <div className="host-icon"><Server size={18} /></div>

        <div>
          <strong>{host.name}</strong>
          <span>{vmCount} virtual machines</span>
        </div>
      </div>

      <div className="host-meters">
        <div className="resource-meter">
          <div className="meter-label">
            <span>CPU</span>
            <strong>{cpu}%</strong>
          </div>
          <Progress value={cpu} />
        </div>

        <div className="resource-meter">
          <div className="meter-label">
            <span>RAM</span>
            <strong>{ram}%</strong>
          </div>
          <Progress value={ram} />
        </div>
      </div>

      <span className={`host-status ${
        cpu >= 85 || ram >= 85 ? "warning" : "healthy"
      }`}>
        {cpu >= 85 || ram >= 85 ? "High Load" : "Healthy"}
      </span>
    </div>
  );
}

function PolicyControl({ policy, busy, onChange }) {
  return (
    <div className="policy-options">
      {["Best-Fit", "First-Fit"].map(value => (
        <button
          key={value}
          className={`policy-option ${
            policy === value ? "selected" : ""
          }`}
          disabled={busy}
          onClick={() => onChange(value)}
        >
          <span className="radio-dot" />

          <span>
            <strong>{value}</strong>
            <small>
              {value === "Best-Fit"
                ? "Minimize resource wastage"
                : "Select first available host"}
            </small>
          </span>

          {policy === value && <CheckCircle2 size={17} />}
        </button>
      ))}
    </div>
  );
}

function VMTable({
  vms,
  search,
  setSearch,
  compact = false,
  actions = false,
  onAction,
  onMigrate
}) {
  return (
    <section className="panel vm-panel">
      <div className="panel-header">
        <div>
          <h3>
            {compact ? "Virtual Machines" : "Existing Virtual Machines"}
          </h3>
          <p>{vms.length} instances</p>
        </div>

        {compact && (
          <div className="search-box">
            <Search size={16} />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search VMs..."
            />
          </div>
        )}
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
              {actions && <th>ACTIONS</th>}
            </tr>
          </thead>

          <tbody>
            {vms.map(vm => (
              <tr key={vm.id}>
                <td>
                  <div className="vm-name">{vm.name}</div>
                  <div className="vm-id">{vm.id}</div>
                </td>

                <td>{vm.tenant_name || "Unknown"}</td>

                <td>
                  <span className="host-tag">
                    {vm.host_name || "Unassigned"}
                  </span>
                </td>

                <td>{vm.vcpu} vCPU · {vm.ram_gb} GB</td>
                <td>{vm.os}</td>

                <td>
                  <span className={`vm-status ${vm.status.toLowerCase()}`}>
                    {vm.status === "Running"
                      ? <CheckCircle2 size={14} />
                      : <CirclePause size={14} />}
                    {vm.status}
                  </span>
                </td>

                {actions && (
                  <td>
                    <div style={{
                      display: "flex",
                      gap: 6,
                      flexWrap: "wrap"
                    }}>
                      {vm.status === "Running" && <>
                        <button
                          className="subtle-button"
                          onClick={() => onMigrate(vm)}
                        >
                          Migrate
                        </button>

                        <button
                          className="subtle-button"
                          onClick={() => onAction(vm, "stop")}
                        >
                          Stop
                        </button>
                      </>}

                      {vm.status === "Stopped" && (
                        <button
                          className="subtle-button"
                          onClick={() => onAction(vm, "start")}
                        >
                          Start
                        </button>
                      )}

                      {vm.status !== "Terminated" && (
                        <button
                          className="subtle-button"
                          onClick={() => onAction(vm, "terminate")}
                        >
                          Terminate
                        </button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}

            {!vms.length && (
              <Empty
                colSpan={actions ? 7 : 6}
                text="No virtual machines found."
              />
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function BillingPage({
  tenants,
  tenantId,
  setTenantId,
  billing,
  onRefresh
}) {
  return (
    <>
      <section className="panel billing-select">
        <Field label="SELECT TENANT">
          <select
            className="form-input"
            value={tenantId}
            onChange={e => setTenantId(e.target.value)}
          >
            {tenants.map(t => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </Field>

        <button className="subtle-button" onClick={onRefresh}>
          <RefreshCw size={15} /> Refresh bill
        </button>
      </section>

      {!billing ? (
        <section className="panel">
          <p>Select a tenant to view billing.</p>
        </section>
      ) : (
        <>
          <section className="metric-grid">
            <Metric
              title="Total Bill"
              value={money(billing.total_bill)}
              detail="Total tenant charges"
              icon={CreditCard}
            />

            <Metric
              title="CPU Charges"
              value={money(billing.cpu_cost)}
              detail="₹3 per vCPU-hour"
              icon={Cpu}
            />

            <Metric
              title="RAM Charges"
              value={money(billing.ram_cost)}
              detail="₹0.50 per GB-hour"
              icon={MemoryStick}
            />

            <Metric
              title="Total VMs"
              value={billing.total_vms}
              detail="All provisioned instances"
              icon={Monitor}
            />
          </section>

          <section className="panel vm-panel">
            <PanelHeader
              title="VM Billing Details"
              subtitle="Individual virtual machine usage and charges"
            />

            <p className="billing-currency">
              Currency: {billing.currency}
            </p>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>INSTANCE</th>
                    <th>STATUS</th>
                    <th>RUNNING TIME</th>
                    <th>CPU COST</th>
                    <th>RAM COST</th>
                    <th>TOTAL COST</th>
                  </tr>
                </thead>

                <tbody>
                  {(billing.vms || []).map(vm => (
                    <tr key={vm.id}>
                      <td>
                        <strong>{vm.name}</strong>
                        <div className="vm-id">{vm.id}</div>
                      </td>

                      <td>{vm.status}</td>
                      <td>{duration(vm.running_seconds)}</td>
                      <td>{money(vm.cpu_cost)}</td>
                      <td>{money(vm.ram_cost)}</td>
                      <td><strong>{money(vm.total_cost)}</strong></td>
                    </tr>
                  ))}

                  {!billing.vms?.length && (
                    <Empty
                      colSpan={6}
                      text="No VM billing records."
                    />
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel settings-panel">
            <PanelHeader
              title="Billing Rates"
              subtitle="Current resource usage pricing"
            />

            <div className="rate-grid">
              <div>
                <strong>₹3</strong>
                <span>per vCPU-hour</span>
              </div>

              <div>
                <strong>₹0.50</strong>
                <span>per GB-hour</span>
              </div>
            </div>

            <p>
              Charges are calculated from recorded VM running time.
              Terminated VMs retain charges for their previous runtime.
            </p>
          </section>
        </>
      )}
    </>
  );
}

export default App;
