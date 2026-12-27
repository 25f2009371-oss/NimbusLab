# NimbusLab — System Architecture

## 1. System overview

NimbusLab models infrastructure management through a React console, an Express API and PostgreSQL. Hosts and VMs are database records. Allocation and migration change resource counters and assignments. No hypervisor or guest operating system is started.

```mermaid
flowchart LR
    U[Console user] --> UI[React console]
    UI <-->|HTTP and JSON| API[Express routes]
    API --> L[Placement and lifecycle logic]
    API --> B[Billing and event queries]
    L --> P[pg connection pool]
    B --> P
    P --> DB[(PostgreSQL)]
```

## 2. Frontend

`frontend/src/main.jsx` mounts the application. `App.jsx` owns the page selection, host and VM lists, tenant selection, policy, billing, events and form state. Navigation changes local state for Overview, Hosts, Virtual Machines, Tenants, Billing, Activity Logs and Settings. Overview includes VM search. The VM page contains the creation form and lifecycle actions. The Tenants page creates tenant records and displays counts.

The app loads hosts, VMs, tenants and policy together. It fetches billing and events when the corresponding page is selected. The refresh button reloads core data and the current page's data. A ten-second interval is installed on mount, but its closure captures the initial page and state, so page-specific polling is limited. The admin component in `src/admin.jsx` is selected by the exact pathname `/admin` and polls separately every five seconds. It displays capacity, VMs, tenants and policy controls. The main navigation has no admin link.

The client uses `VITE_API_URL` with a localhost fallback. Vite serves the development UI and produces the static build. CSS files define console and admin layouts.

## 3. Backend

`backend/server.js` contains the Express routes and SQL directly. The process parses JSON, uses a PostgreSQL connection pool and listens on `PORT` or 5000. There is no separate controller or service layer. Creation, lifecycle and migration use explicit transactions and release checked-out clients in finally blocks.

```mermaid
sequenceDiagram
    participant UI as React
    participant API as Express
    participant DB as PostgreSQL
    UI->>API: HTTP request with JSON
    API->>API: Validate input and select operation
    API->>DB: Query or transaction
    DB-->>API: Rows or error
    API-->>UI: JSON status and result
    UI->>UI: Update state or show error
```

## 4. Database model

The definitions below come from `backend/setup.js`. They describe the schema the script creates, which may differ from an existing deployed database. The script uses `CREATE TABLE IF NOT EXISTS` and does not alter existing tables.

| Table | Columns and relationships |
|---|---|
| `"Tenant"` | `id` text primary key, `name` text not null |
| `hosts` | `id` text primary key, `name` text not null, integer `physical_cores`, `total_vcpu`, `total_ram`, `used_vcpu`, `used_ram` |
| `vms` | `id` text primary key, `name`, `tenant_id` references Tenant, `host_id` references hosts, `vcpu`, `ram_gb`, `os`, `status`, `created_at`, `started_at`, `stopped_at`, `total_running_seconds` bigint |
| `vm_events` | `id` text primary key, `vm_id` references vms, `event_type`, `details`, `created_at` |
| `system_settings` | `setting_key` text primary key, `setting_value` text not null |

The setup defaults are 16 physical cores, 24 vCPUs, 32 GB RAM and zero used resources per host. VM status is constrained to Running, Stopped or Terminated. VM IDs and event IDs are text with UUID defaults. VM resource values are integers, OS and status are text, and VM timestamps use TIMESTAMPTZ. created_at and started_at default to NOW(), while stopped_at is nullable. Event type and details are text, with details nullable and created_at defaulting to NOW(). The setup script seeds four hosts, a sample tenant and the allocation policy. The API reads and updates the stored counters. Live schema verification requires access to the target database.

```mermaid
erDiagram
    Tenant ||--o{ vms : owns
    hosts |o--o{ vms : assigned
    vms ||--o{ vm_events : records
```

## 5. API surface

| Method | Route | Behavior |
|---|---|---|
| GET | `/` | Text response |
| GET | `/health` | Process status |
| GET | `/api/db-test` | Database time |
| GET | `/api/db-tables` | Public table names |
| GET | `/api/db-schema` | Column names and types for Tenant and User |
| GET | `/api/hosts` | Host counters and calculated availability |
| GET | `/api/tenants` | Tenant IDs and names |
| POST | `/api/tenants` | Create with `name` |
| GET | `/api/policy` | Read allocation policy |
| PATCH | `/api/policy` | Update `policy` |
| GET | `/api/vms` | VM records joined to tenant and host names |
| POST | `/api/vms` | Create with `name`, `tenant_id`, `vcpu`, `ram_gb`, `os` |
| PATCH | `/api/vms/:id` | Apply `action` |
| POST | `/api/vms/:id/migrate` | Move assignment to `target_host_id` |
| GET | `/api/tenants/:id/bill` | Compute tenant charges |
| GET | `/api/events` | Latest 200 VM events |

The schema endpoint filters to Tenant and User, and does not describe the complete application schema. The policy update uses an UPDATE of the existing allocation setting, so initialization matters.

## 6. VM creation and allocation

The API requires the creation fields, positive integer CPU and RAM values, and an OS label from its catalogue. It locks host rows in ID order inside a transaction, filters hosts by available resources, chooses a host and writes the VM and CREATED event. The VM is initially Running. No eligible host produces a 400 response and a rollback.

```mermaid
flowchart TD
    A[Submit VM request] --> B[Validate fields]
    B --> C[Begin transaction and lock hosts]
    C --> D[Filter by available CPU and RAM]
    D --> E{Eligible host?}
    E -->|No| F[Rollback and return capacity error]
    E -->|Yes| G[Choose host by policy]
    G --> H[Reserve resources and insert VM]
    H --> I[Insert CREATED event]
    I --> J[Commit and return VM]
```

### First-Fit

```text
for host in hosts ordered by id:
    if total_vcpu - used_vcpu >= requested_vcpu
       and total_ram - used_ram >= requested_ram:
        return host
return no capacity
```

### Best-Fit

```text
eligible = hosts satisfying both capacity checks
score(host) = (available_vcpu - requested_vcpu) / total_vcpu
            + (available_ram - requested_ram) / total_ram
return eligible host with lowest score, or no capacity
```

The score uses normalized remaining capacity. Equal scores retain the ordering produced by the stable JavaScript sort. CPU capacity is the stored `total_vcpu`; the allocator does not independently derive it from physical cores.

## 7. Lifecycle and resource accounting

```mermaid
stateDiagram-v2
    [*] --> Running: Create and reserve
    Running --> Stopped: Stop and release
    Stopped --> Running: Start if assigned host has capacity
    Running --> Terminated: Terminate and release
    Stopped --> Terminated: Terminate
    Terminated --> [*]
```

Available resources equal total minus used. Creation increments host counters. Stop and termination of a running VM subtract its resources and add elapsed whole seconds to `total_running_seconds`. Start locks the assigned host, checks capacity, reserves resources and resets `started_at`. Terminating a stopped VM does not release resources again. A terminated VM rejects further lifecycle actions. Repeated stop or start in the same state is rejected.

Lifecycle changes and their event records commit together. Counters are maintained by writes rather than recomputed from the VM list on each read.

## 8. Migration

```mermaid
flowchart TD
    A[Request target host] --> B[Lock VM]
    B --> C{Running and hosts exist?}
    C -->|No| D[Reject and roll back]
    C -->|Yes| E[Lock hosts in ID order]
    E --> F{Different target with capacity?}
    F -->|No| D
    F -->|Yes| G[Release source and reserve target]
    G --> H[Update host assignment]
    H --> I[Record MIGRATED and commit]
```

The endpoint transfers database accounting for a running VM. The destination must exist, differ from the source and have enough CPU and RAM. The UI prompts for a host ID. No guest memory or disk transfer occurs.

## 9. Tenants and billing

Tenant records own VMs through `tenant_id`. The bill query selects VMs for the requested tenant ID. This is a data grouping mechanism. The application does not establish a verified tenant identity or isolation guarantee.

CPU costs ₹3 per vCPU-hour and RAM costs ₹0.50 per GB-hour. The bill uses stored seconds plus elapsed whole seconds since `started_at` for a running VM.

```mermaid
flowchart TD
    A[Select tenant ID] --> B[Query its VMs]
    B --> C[Read stored running seconds]
    C --> D{Running now?}
    D -->|Yes| E[Add elapsed whole seconds]
    D -->|No| F[Use stored seconds]
    E --> G[Convert seconds to hours]
    F --> G
    G --> H[Calculate CPU and RAM charges]
    H --> I[Sum and round response amounts]
```

```text
hours = running_seconds / 3600
cpu_cost = vcpu * hours * 3
ram_cost = ram_gb * hours * 0.50
total_cost = cpu_cost + ram_cost
```

Stopped and terminated VMs retain accrued charges. The API rounds individual costs and aggregate amounts independently to two decimal places. Displayed rounded components can therefore differ from the rounded total. Billing relies on stored counters and does not replay events.

## 10. Activity and errors

Creation records CREATED, lifecycle actions record START, STOP or TERMINATE, and migration records MIGRATED. Events are joined with VM names and returned newest first, limited to 200. Tenant creation and policy changes do not write VM events.

Handlers generally return JSON with `status` and a message on errors. Invalid inputs and capacity failures commonly return 400, missing VMs or migration hosts return 404, and database failures generally return 500. The client checks HTTP status and displays messages. The billing query does not separately check that the tenant exists, so an unknown ID can return an empty bill.

## 11. Deployment

The frontend is a Vite build suitable for static hosting. Set `VITE_API_URL` at build time to the backend base URL. A host serving `/admin` must return the SPA entry for that path. The backend runs as a Node process using `npm start`, with `DATABASE_URL` and optional `PORT` in its environment. Azure App Service and Vercel are deployment targets described for this project. No platform deployment manifests or automated workflows are present in the source tree. Database setup is a separate step.

## 12. Security considerations and limits

The console presents an administrator view and tenant-specific data groupings. No authenticated identity model is documented here. Tenant isolation and production security have not been verified. Treat this deployment as a prototype and avoid assuming that selecting a tenant establishes access rights.

## 13. Current limitations

- All infrastructure operations are simulated through database records.
- Setup creates missing tables but does not migrate existing schemas.
- Host health in the UI is derived from utilization, not host telemetry.
- Admin availability depends on the hosting route configuration.
- Billing accuracy depends on stored runtime counters and clock consistency.
- The source does not provide an automated test suite or deployment workflow.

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
