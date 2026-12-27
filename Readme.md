# NimbusLab — Mini IaaS Console

NimbusLab is a web console for exploring infrastructure-as-a-service resource management. It models hosts, tenants and virtual machines as PostgreSQL records. Users can allocate simulated VMs, change their lifecycle state, move their assignments between hosts and view usage charges.

The project addresses the need to demonstrate how placement, capacity accounting and usage metering interact in a small cloud environment. It does not launch guest operating systems or migrate real workloads.

## Implemented features

- Overview with host capacity, allocated resources and VM search.
- Host inventory and CPU/RAM utilization.
- VM creation with tenant, vCPU, RAM and OS selection.
- First-Fit and Best-Fit placement policies.
- Start, stop, terminate and migration for eligible VM states.
- Tenant creation and per-tenant VM counts.
- Tenant billing based on recorded running time.
- Recent VM activity and infrastructure settings.
- A separate admin control-center component at `/admin` when the host serves the SPA entry for that path.

See [ARCHITECTURE.md](ARCHITECTURE.md) for workflows, data structures and limitations.

## Technology

| Layer | Implementation |
|---|---|
| UI | React, Vite, JavaScript, CSS, lucide-react |
| API | Node.js, Express, JSON over HTTP |
| Persistence | PostgreSQL through the `pg` pool |
| Configuration | dotenv on the backend, Vite environment variables on the frontend |

## Repository layout

```text
NimbusLab/
├── backend/
│   ├── server.js          # Express routes and business logic
│   ├── setup.js           # Schema creation and seed data
│   └── package.json
├── frontend/
│   ├── index.html
│   ├── vite.config.js
│   ├── admin.jsx          # Separate copy, not imported by the app
│   ├── public/
│   ├── src/
│   │   ├── main.jsx       # React entry
│   │   ├── App.jsx        # Console pages and API calls
│   │   ├── admin.jsx      # Admin component imported by App
│   │   ├── App.css
│   │   ├── admin.css
│   │   ├── index.css
│   │   └── assets/
│   └── package.json
├── README.md
└── ARCHITECTURE.md
```

Lockfiles are present in both packages. The repository also contains a backend ZIP and tracked dependency files. Use the package manifests and lockfiles for installation.

## Local setup on Windows

Install Node.js and npm. The locked Vite version requires Node.js ^20.19.0 or >=22.12.0. You need an accessible PostgreSQL database and permission to create the application tables if initializing a fresh database.

From the repository root in PowerShell

```powershell
Set-Location backend
npm.cmd ci
```

Create `backend/.env` locally with your own connection details. The following values are placeholders

```dotenv
DATABASE_URL=postgresql://USER:PASSWORD@HOST:PORT/DATABASE
PORT=5000
```

Use the connection settings required by your PostgreSQL provider. Do not publish the file. The API reads `DATABASE_URL` and defaults `PORT` to 5000.

For a **new, disposable database**, initialize the tables and seed rows from the backend directory

```powershell
node setup.js
```

This script creates missing tables and inserts a sample tenant, four hosts and the default allocation setting using conflict handling. It writes to the configured database. It does not migrate existing tables to match the definitions. Inspect the target database before running it.

Install and start the frontend in a second terminal from the repository root

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

In the backend terminal, from `backend`

```powershell
npm.cmd start
```

Open the URL printed by Vite, normally http://localhost:5173. The API defaults to http://localhost:5000. The backend does not start Vite automatically.

The frontend defaults to the local API. To use a different API, create `frontend/.env.local` before starting Vite

```dotenv
VITE_API_URL=http://localhost:5000
```

The URL is included in the client build. Restart Vite after changing it.

PowerShell examples use npm.cmd to avoid npm.ps1 execution-policy differences. Other frontend scripts are `npm run build`, `npm run preview` and `npm run lint`. The backend `test` script is a placeholder that exits with an error. No automated test suite is configured in the manifests.

## API overview

| Method | Path | Purpose |
|---|---|---|
| GET | `/` | Backend text response |
| GET | `/health` | Process health response |
| GET | `/api/db-test` | Query database time |
| GET | `/api/db-tables` | List public table names |
| GET | `/api/db-schema` | List column names and types for Tenant and User, if present |
| GET | `/api/hosts` | Host capacity and available resources |
| GET | `/api/tenants` | List tenants |
| POST | `/api/tenants` | Create a tenant with `name` |
| GET | `/api/policy` | Read allocation policy |
| PATCH | `/api/policy` | Set `policy` to `First-Fit` or `Best-Fit` |
| GET | `/api/vms` | List VMs with host and tenant names |
| POST | `/api/vms` | Create a VM |
| PATCH | `/api/vms/:id` | Apply `action` of `start`, `stop` or `terminate` |
| POST | `/api/vms/:id/migrate` | Move assignment to `target_host_id` |
| GET | `/api/tenants/:id/bill` | Calculate charges for a tenant ID |
| GET | `/api/events` | List up to 200 recent VM events |

Create a VM with a JSON body containing `name`, `tenant_id`, integer `vcpu`, integer `ram_gb` and `os`. Supported OS labels are Ubuntu 22.04, Ubuntu 24.04, Debian 12 and Windows Server 2022. These are labels in the simulation.

## Using the console

1. Open Tenants and create a tenant if needed.
2. Select a placement policy in Settings or Overview.
3. Open Virtual Machines, enter a name and select the tenant, resources and OS.
4. Create the VM. The API selects a host with enough available CPU and RAM and records the VM as Running.
5. Use the row actions to stop or terminate a VM. A stopped VM can start again if its assigned host has capacity. A terminated VM cannot restart.
6. For a running VM, Migrate prompts for a destination host ID. The destination must differ from the current host and have enough capacity.
7. Review Hosts, Activity Logs and Billing for the resulting records.

### Placement and resource accounting

First-Fit selects the first eligible host in ID order. Best-Fit minimizes the sum of remaining CPU and RAM fractions after placement. Both compare requests against stored total minus used resources. Creation and migration update host counters in database transactions. Stopping or terminating a running VM releases its allocation.

### Billing

CPU costs ₹3 per vCPU-hour and RAM costs ₹0.50 per GB-hour. The bill combines stored running seconds with elapsed time for currently running VMs. Stopped and terminated VMs retain previously accumulated charges. Amounts are rounded to two decimal places in responses, so independently rounded components can differ from a rounded total.

### Tenant management

Tenants can be created and selected for VM creation and billing. The console lists workloads by tenant. Tenant selection and per-tenant billing are application data organization features. They do not establish authenticated tenant isolation.

## Deployment

The frontend can be built with `npm run build` in `frontend` and served from `frontend/dist`. On Vercel, set the project root to `frontend`, use the Vite preset and set `VITE_API_URL` to the deployed backend base URL before building. The repository has no Vercel rewrite configuration. A direct request to `/admin` requires the host to serve the SPA entry for that path.

For Azure App Service, deploy the backend package, install its dependencies and use `npm start` as the startup command. Configure `DATABASE_URL` in the service environment and use the platform-provided port when applicable. Provision the PostgreSQL schema separately. The repository does not contain an Azure deployment workflow.

## Screenshots

| View | Screenshot |
|---|---|
| Overview | Add dashboard screenshot here |
| Virtual Machines | Add VM management screenshot here |
| Billing | Add tenant billing screenshot here |

## Limitations and future work

- VM operations are simulated database updates. Hypervisor integration is future work.
- The source does not establish an authenticated tenant identity model. Tenant isolation and production security have not been verified.
- Host health labels are derived from utilization thresholds.
- Billing uses stored runtime counters rather than replaying events. Historical counter accuracy depends on the data.
- The admin path depends on deployment routing. Automated end-to-end tests and deployment automation are future work.

## DOCUMENTATION MAINTENANCE RULES

- Every new feature must be documented in README.md and ARCHITECTURE.md wherever relevant.
- Every modification to an existing feature must update its corresponding documentation.
- Every new or modified API endpoint must be documented.
- Every database schema or query-related structural change must be reflected in ARCHITECTURE.md.
- Every change to VM allocation, lifecycle, migration or billing logic must update the relevant architecture sections.
- Every dependency or environment variable change must update setup instructions.
- Every deployment configuration change must update deployment documentation.
- Never document a feature as completed unless it is implemented.
- Never invent API endpoints, database tables, algorithms, configurations or test results.
- Clearly distinguish implemented features from planned features.
- Do not delete existing useful documentation without a reason.
- Keep documentation consistent with the actual source code.
- Before completing any coding task, check whether README.md or ARCHITECTURE.md needs updating.

Deployed on-> https://nimbus-lab-75d6-git-main-krishnavani1838-1024.vercel.app/
