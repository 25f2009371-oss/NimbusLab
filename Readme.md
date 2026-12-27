from pathlib import Path

out = Path("/mnt/data/NimbusLab_Documentation")
out.mkdir(parents=True, exist_ok=True)

readme = """# NimbusLab — Mini IaaS Cloud Console

NimbusLab is a **Mini Infrastructure-as-a-Service (IaaS) management console** built to demonstrate how a small cloud infrastructure can manage physical hosts and virtual-machine (VM) workloads.

The application provides a web dashboard for monitoring host capacity, creating and managing VMs, selecting placement policies, migrating workloads between hosts, viewing activity history, and estimating usage-based charges.

> **Scope note:** NimbusLab is currently a cloud-management prototype. VM provisioning, lifecycle operations, and migration are represented through application logic, database records, and resource accounting. It does not currently launch guest operating systems or perform hypervisor-level VM migration.

## Features

- Infrastructure dashboard for host and VM overview.
- Physical host CPU and RAM capacity/allocation monitoring.
- VM creation and host placement.
- First-Fit and Best-Fit placement policies.
- VM start, stop, and terminate operations.
- VM migration between hosts, subject to target capacity.
- Tenant information and workload overview.
- Usage-based billing based on recorded VM running time.
- Activity logs for VM events.
- Infrastructure settings for allocation policy.
- Single-command local startup: the backend starts the Vite frontend.

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, JavaScript, CSS |
| Icons | lucide-react |
| Backend | Node.js, Express |
| Database | Supabase PostgreSQL |
| Database access | `pg` |
| API | REST |

## Architecture

```mermaid
flowchart TB
    USER[Administrator / User]
    subgraph FRONTEND["Frontend — React + Vite"]
        UI[Dashboard and application pages]
        HTTP[HTTP requests]
        UI --> HTTP
    end
    subgraph BACKEND["Backend — Node.js + Express"]
        API[REST API routes]
        LOGIC[Placement, lifecycle, migration and billing logic]
        PG[PostgreSQL connection pool using pg]
        API --> LOGIC --> PG
        START[Starts Vite in local development]
    end
    subgraph DATABASE["Supabase PostgreSQL"]
        HOSTS[(hosts)]
        VMS[(vms)]
        EVENTS[(vm_events)]
        TENANTS[(Tenant)]
        SETTINGS[(system_settings)]
    end
    USER --> UI
    HTTP <-->|HTTP / JSON| API
    PG --> HOSTS
    PG --> VMS
    PG --> EVENTS
    PG --> TENANTS
    PG --> SETTINGS
    START -. starts .-> UI
```

See [ARCHITECTURE.md](./ARCHITECTURE.md) for detailed component responsibilities and workflows.

## Local setup

### Prerequisites

- Node.js and npm
- Access to the project's Supabase PostgreSQL database

### 1. Install backend dependencies

```powershell
cd backend
npm install
```

### 2. Configure environment variables

Create `backend/.env` with the environment variables expected by the backend:

```env
DATABASE_URL=your_supabase_postgresql_connection_string
PORT=5000
```

Keep real credentials private. Do not commit `.env` to GitHub. Ensure it is included in `.gitignore`.

### 3. Install frontend dependencies

```powershell
cd ../frontend
npm install
```

### 4. Start NimbusLab

Open a terminal in the backend directory and run:

```powershell
node server.js
```

The backend starts the frontend development server automatically.

- Frontend: http://localhost:5173/
- Backend: http://localhost:5000/

If Vite is already running in another terminal, stop that process before starting the backend to avoid a Vite command-lock conflict.

## Demo configuration

The current demo billing rates are:

- **CPU:** ₹3 per vCPU-hour
- **RAM:** ₹0.50 per GB-hour

Charges are calculated from recorded VM running time. Terminated VMs retain charges for their previously recorded runtime.

The demo environment has four configured physical hosts. Consult the current database configuration for the exact host capacities and allocations.

## Main API endpoints

The backend exposes the following endpoints. Refer to `backend/server.js` for exact request and response schemas.

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/health` | Backend health check |
| `GET` | `/api/db-test` | Database connectivity check |
| `GET` | `/api/hosts` | List physical hosts and resource usage |
| `GET` | `/api/vms` | List virtual machines |
| `GET` | `/api/tenants` | List tenants |
| `GET` | `/api/policy` | Read current allocation policy |
| `PATCH` | `/api/policy` | Update allocation policy |
| `POST` | `/api/vms` | Create a VM |
| `PATCH` | `/api/vms/:id` | Perform a VM lifecycle action |
| `POST` | `/api/vms/:id/migrate` | Migrate a VM to another host |
| `GET` | `/api/tenants/:id/bill` | Retrieve tenant billing details |

Activity-log and database-inspection endpoints may also be present; check `backend/server.js` for their exact paths.

## VM placement policies

- **First-Fit:** chooses the first eligible host in the backend's configured ordering that has enough available CPU and RAM.
- **Best-Fit:** chooses an eligible host using the backend's resource-waste scoring logic.

Both policies check available host capacity before placing a VM.

## Repository structure

```text
NimbusLab/
├── backend/
│   ├── server.js
│   ├── package.json
│   └── .env                 # local only; never commit
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   └── ...
│   ├── package.json
│   └── ...
├── README.md
└── ARCHITECTURE.md
```

The exact repository may contain additional components and configuration files.

## Suggested demo flow

1. Show the infrastructure dashboard and physical host capacity.
2. Create a VM using First-Fit or Best-Fit.
3. Show the VM in the VM list and the host resource allocation.
4. Start, stop, and terminate a VM.
5. Migrate a running VM to a host with sufficient capacity.
6. Show the corresponding activity log entries.
7. Open tenant billing and explain the CPU and RAM rates.
8. Change the allocation policy in Infrastructure Settings.

## Security

- Never commit `.env`, database passwords, API keys, or access tokens.
- Use environment variables for database credentials.
- Keep Supabase credentials private.
- The Vite development server is for local development, not production hosting.

## Project status and future scope

NimbusLab demonstrates key IaaS management workflows: resource-aware VM placement, lifecycle state management, migration accounting, event history, and usage-based billing.

Potential future improvements include real hypervisor integration, authentication and authorization, production deployment, stronger monitoring, and production-grade security.

## License

Add the license selected for this repository. If no license has been selected, all rights remain with the copyright holder by default.
"""

architecture = """# NimbusLab — System Architecture

## 1. Overview

NimbusLab is organized into three main layers:

1. **Presentation layer:** React frontend served by Vite.
2. **Application layer:** Node.js and Express REST API.
3. **Data layer:** Supabase PostgreSQL, accessed by the backend through the `pg` package.

The frontend sends HTTP requests to the backend. The backend processes VM placement, lifecycle, migration, activity, and billing operations, then reads or updates persistent records in PostgreSQL.

## 2. High-level architecture diagram

```mermaid
flowchart TB
    USER[Administrator]
    subgraph FRONTEND["Frontend — React + Vite"]
        DASH[Dashboard]
        HOSTS[Hosts page]
        VMS[Virtual Machines page]
        TENANTS[Tenants page]
        BILL[Billing page]
        ACTIVITY[Activity Logs page]
        SETTINGS[Infrastructure Settings page]
        CLIENT[HTTP API calls]
        DASH --> CLIENT
        HOSTS --> CLIENT
        VMS --> CLIENT
        TENANTS --> CLIENT
        BILL --> CLIENT
        ACTIVITY --> CLIENT
        SETTINGS --> CLIENT
    end

    subgraph BACKEND["Backend — Node.js + Express"]
        API[REST API routes]
        PLACEMENT[First-Fit / Best-Fit placement]
        LIFECYCLE[Start / Stop / Terminate]
        MIGRATION[VM migration]
        BILLING[Running-time metering and billing]
        EVENTLOG[Activity event handling]
        POOL[PostgreSQL connection pool — pg]
        API --> PLACEMENT
        API --> LIFECYCLE
        API --> MIGRATION
        API --> BILLING
        API --> EVENTLOG
        PLACEMENT --> POOL
        LIFECYCLE --> POOL
        MIGRATION --> POOL
        BILLING --> POOL
        EVENTLOG --> POOL
    end

    subgraph DATABASE["Supabase PostgreSQL"]
        HOST[(hosts)]
        VM[(vms)]
        TENANT[(Tenant)]
        EVENT[(vm_events)]
        SETTING[(system_settings)]
    end

    USER --> FRONTEND
    CLIENT <-->|HTTP / JSON| API
    POOL --> HOST
    POOL --> VM
    POOL --> TENANT
    POOL --> EVENT
    POOL --> SETTING
```

## 3. Component responsibilities

| Component | Responsibility |
|---|---|
| React frontend | Displays dashboard, hosts, VMs, tenants, billing, activity logs, and settings |
| Express API | Receives frontend requests and returns JSON responses |
| Placement logic | Selects a suitable physical host using First-Fit or Best-Fit |
| Lifecycle logic | Changes VM state and updates host resource accounting |
| Migration logic | Checks target capacity and transfers the VM's resource allocation |
| Billing logic | Calculates CPU and RAM charges using recorded running time |
| Event handling | Records and exposes VM activity history |
| `pg` connection pool | Executes SQL queries against Supabase PostgreSQL |
| PostgreSQL tables | Persist hosts, VMs, tenants, events, and system settings |

## 4. Database entities

The application uses these existing database tables:

- **`hosts`** — physical host capacity and allocated CPU/RAM.
- **`vms`** — VM configuration, tenant, assigned host, status, and runtime information.
- **`"Tenant"`** — tenant records.
- **`vm_events`** — VM event type and event details.
- **`system_settings`** — infrastructure configuration, including the allocation policy.

The exact columns, types, constraints, and relationships are defined by the current Supabase database schema.

## 5. VM creation and placement workflow

```mermaid
flowchart TD
    A[User submits Create VM form]
    B[Frontend sends POST /api/vms]
    C[Backend validates request]
    D[Read allocation policy and host capacity]
    E{Eligible host available?}
    F[Return capacity error]
    G{Configured policy}
    H[First-Fit: choose first eligible host]
    I[Best-Fit: choose eligible host with best-fit score]
    J[Update host resource allocation]
    K[Insert VM record]
    L[Record CREATED event]
    M[Return VM details and allocated host]
    A --> B --> C --> D --> E
    E -- No --> F
    E -- Yes --> G
    G --> H
    G --> I
    H --> J
    I --> J
    J --> K --> L --> M
```

### First-Fit

The backend checks eligible hosts in its configured ordering and selects the first host with sufficient available CPU and RAM.

### Best-Fit

The backend evaluates eligible hosts using its resource-waste scoring logic and selects the host with the best score.

Both strategies enforce the available CPU and RAM capacity checks before placement.

## 6. VM lifecycle workflow

- **Start:** checks available capacity on the VM's assigned host, allocates resources, and changes the VM state to Running.
- **Stop:** releases allocated resources, records the running period, and changes the VM state.
- **Terminate:** releases resources if the VM is running, records runtime, and marks the VM Terminated.

These operations update application state and database resource accounting.

## 7. VM migration workflow

```mermaid
flowchart TD
    A[Request VM migration]
    B[Identify source and target hosts]
    C[Check target host CPU and RAM capacity]
    D{Enough capacity?}
    E[Reject migration]
    F[Release allocation from source host]
    G[Allocate resources on target host]
    H[Update VM assigned host]
    I[Record MIGRATED event]
    J[Return migration result]
    A --> B --> C --> D
    D -- No --> E
    D -- Yes --> F --> G --> H --> I --> J
```

**Prototype limitation:** migration currently transfers database assignment and resource accounting. It does not move a running guest operating system through a hypervisor.

## 8. Billing model

The current demo rates are:

| Resource | Rate |
|---|---:|
| vCPU | ₹3 per vCPU-hour |
| RAM | ₹0.50 per GB-hour |

The calculation is:

```text
CPU charge = vCPU × running hours × ₹3
RAM charge = RAM in GB × running hours × ₹0.50
Total charge = CPU charge + RAM charge
```

Billing uses recorded VM running time. Terminated VMs retain charges for their previous runtime.

## 9. Activity logging

VM operations generate events such as:

- `CREATED`
- `START`
- `STOP`
- `TERMINATE`
- `MIGRATED`

The event history is stored in `vm_events` and displayed in the Activity Logs page.

## 10. Local development startup

From the backend directory, run:

```powershell
node server.js
```

The Express backend listens on port `5000` and starts the Vite frontend on port `5173`.

- Frontend: http://localhost:5173/
- Backend: http://localhost:5000/

If Vite is already running in another terminal, stop that process before starting the backend to avoid a Vite command-lock conflict.
"""

(out / "README.md").write_text(readme, encoding="utf-8")
(out / "ARCHITECTURE.md").write_text(architecture, encoding="utf-8")

print(f"Created {out / 'README.md'}")
print(f"Created {out / 'ARCHITECTURE.md'}")
