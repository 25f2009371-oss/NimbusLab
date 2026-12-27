
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { Pool } = require("pg");

const app = express();
const PORT = process.env.PORT || 5000;

// Connect to Neon PostgreSQL
const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

app.use(cors());
app.use(express.json());

// Home route
app.get("/", (req, res) => {
    res.send("NimbusLab Backend is running!");
});

// Health check
app.get("/health", (req, res) => {
    res.status(200).json({
        roll_no: "2500321540051",
        problem: "Nimbus Lab",
        commit: process.env.COMMIT_SHA || "Deployed"
    });
});

// Test database connection
app.get("/api/db-test", async (req, res) => {
    try {
        const result = await pool.query("SELECT NOW()");

        res.json({
            status: "OK",
            message: "Neon database connected successfully",
            databaseTime: result.rows[0].now
        });
    } catch (error) {
        console.error("Database error:", error.message);

        res.status(500).json({
            status: "ERROR",
            message: "Database connection failed"
        });
    }
});

app.get("/api/db-tables", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT table_name
            FROM information_schema.tables
            WHERE table_schema = 'public'
            ORDER BY table_name
        `);

        res.json({
            status: "OK",
            tables: result.rows.map(row => row.table_name)
        });
    } catch (error) {
        console.error("Table query error:", error.message);
        res.status(500).json({
            status: "ERROR",
            message: error.message
        });
    }
});


app.get("/api/db-schema", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                table_name,
                column_name,
                data_type
            FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name IN ('Tenant', 'User')
            ORDER BY table_name, ordinal_position
        `);

        res.json({
            status: "OK",
            columns: result.rows
        });
    } catch (error) {
        console.error("Schema error:", error.message);
        res.status(500).json({ status: "ERROR" });
    }
});

app.get("/api/hosts", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                id,
                name,
                physical_cores,
                total_vcpu,
                total_ram,
                used_vcpu,
                used_ram,
                total_vcpu - used_vcpu AS available_vcpu,
                total_ram - used_ram AS available_ram
            FROM hosts
            ORDER BY id
        `);

        res.json({
            status: "OK",
            hosts: result.rows
        });

    } catch (error) {
        console.error("Hosts error:", error.message);
        res.status(500).json({
            status: "ERROR",
            message: "Could not fetch hosts"
        });
    }
});

const { randomUUID } = require("crypto");

// Available operating systems
const OS_CATALOGUE = [
    "Ubuntu 22.04",
    "Ubuntu 24.04",
    "Debian 12",
    "Windows Server 2022"
];

// Get existing tenants
app.get("/api/tenants", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT id, name FROM "Tenant" ORDER BY name
        `);

        res.json({
            status: "OK",
            tenants: result.rows
        });
    } catch (error) {
        console.error(error.message);
        res.status(500).json({ status: "ERROR" });
    }
});

// Create a new tenant
app.post("/api/tenants", async (req, res) => {
    try {
        const name = typeof req.body.name === "string"
            ? req.body.name.trim()
            : "";

        if (!name) {
            return res.status(400).json({
                status: "ERROR",
                message: "Tenant name is required"
            });
        }

        const id = randomUUID();

        const result = await pool.query(`
            INSERT INTO "Tenant" (id, name)
            VALUES ($1, $2)
            RETURNING id, name
        `, [id, name]);

        res.status(201).json({
            status: "OK",
            message: "Tenant created successfully",
            tenant: result.rows[0]
        });

    } catch (error) {
        console.error("Tenant creation error:", error.message);

        res.status(500).json({
            status: "ERROR",
            message: "Could not create tenant"
        });
    }
});



// Get current allocation policy
app.get("/api/policy", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT setting_value
            FROM system_settings
            WHERE setting_key = 'allocation_policy'
        `);

        res.json({
            status: "OK",
            allocation_policy: result.rows[0]?.setting_value || "Best-Fit"
        });

    } catch (error) {
        console.error("Policy fetch error:", error.message);
        res.status(500).json({
            status: "ERROR",
            message: "Could not fetch allocation policy"
        });
    }
});

// Change allocation policy
app.patch("/api/policy", async (req, res) => {
    const { policy } = req.body;

    if (!["Best-Fit", "First-Fit"].includes(policy)) {
        return res.status(400).json({
            status: "ERROR",
            message: "Policy must be Best-Fit or First-Fit"
        });
    }

    try {
        await pool.query(`
            UPDATE system_settings
            SET setting_value = $1
            WHERE setting_key = 'allocation_policy'
        `, [policy]);

        res.json({
            status: "OK",
            message: "Allocation policy updated successfully",
            allocation_policy: policy
        });

    } catch (error) {
        console.error("Policy update error:", error.message);
        res.status(500).json({
            status: "ERROR",
            message: "Could not update allocation policy"
        });
    }
});
// Create a virtual machine using Best-Fit

// Create a virtual machine using the selected allocation policy
app.post("/api/vms", async (req, res) => {
    const { name, tenant_id, vcpu, ram_gb, os } = req.body;

    if (!name || !tenant_id || !vcpu || !ram_gb || !os) {
        return res.status(400).json({
            status: "ERROR",
            message: "Please provide name, tenant_id, vcpu, ram_gb and os"
        });
    }

    if (
        !Number.isInteger(vcpu) ||
        !Number.isInteger(ram_gb) ||
        vcpu <= 0 ||
        ram_gb <= 0
    ) {
        return res.status(400).json({
            status: "ERROR",
            message: "CPU and RAM must be positive whole numbers"
        });
    }

    if (!OS_CATALOGUE.includes(os)) {
        return res.status(400).json({
            status: "ERROR",
            message: "Invalid operating system",
            available_os: OS_CATALOGUE
        });
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Read the currently selected policy
        const policyResult = await client.query(`
            SELECT setting_value
            FROM system_settings
            WHERE setting_key = 'allocation_policy'
        `);

        const policy = policyResult.rows[0]?.setting_value || "Best-Fit";

        // Lock hosts and read their available resources
        const result = await client.query(`
            SELECT *,
                total_vcpu - used_vcpu AS available_vcpu,
                total_ram - used_ram AS available_ram
            FROM hosts
            ORDER BY id
            FOR UPDATE
        `);

        // Find hosts with enough resources
        const suitableHosts = result.rows.filter(host =>
            Number(host.available_vcpu) >= vcpu &&
            Number(host.available_ram) >= ram_gb
        );

        if (suitableHosts.length === 0) {
            await client.query("ROLLBACK");

            return res.status(400).json({
                status: "ERROR",
                message: "Insufficient resources: no host has enough free CPU and RAM"
            });
        }

        let selectedHost;

        if (policy === "First-Fit") {
            // Select the first suitable host in host ID order
            selectedHost = suitableHosts[0];

        } else {
            // Best-Fit: select the host with the least
            // normalized remaining CPU and RAM capacity
            suitableHosts.sort((a, b) => {
                const scoreA =
                    (Number(a.available_vcpu) - vcpu) / Number(a.total_vcpu) +
                    (Number(a.available_ram) - ram_gb) / Number(a.total_ram);

                const scoreB =
                    (Number(b.available_vcpu) - vcpu) / Number(b.total_vcpu) +
                    (Number(b.available_ram) - ram_gb) / Number(b.total_ram);

                return scoreA - scoreB;
            });

            selectedHost = suitableHosts[0];
        }

        const vmId = randomUUID();

        // Reserve host resources
        await client.query(`
            UPDATE hosts
            SET used_vcpu = used_vcpu + $1,
                used_ram = used_ram + $2
            WHERE id = $3
        `, [vcpu, ram_gb, selectedHost.id]);

        // Save the new VM
        const vmResult = await client.query(`
            INSERT INTO vms
                (id, name, tenant_id, host_id, vcpu, ram_gb, os, status)
            VALUES ($1, $2, $3, $4, $5, $6, $7, 'Running')
            RETURNING *
        `, [
            vmId,
            name,
            tenant_id,
            selectedHost.id,
            vcpu,
            ram_gb,
            os
        ]);

        // Record the allocation policy in event history
        await client.query(`
            INSERT INTO vm_events (vm_id, event_type, details)
            VALUES ($1, 'CREATED', $2)
        `, [
            vmId,
            `VM created on ${selectedHost.name} using ${policy}`
        ]);

        await client.query("COMMIT");

        res.status(201).json({
            status: "OK",
            message: "Virtual machine created successfully",
            vm: vmResult.rows[0],
            allocated_host: selectedHost.name,
            allocation_policy: policy
        });

    } catch (error) {
        await client.query("ROLLBACK");

        console.error("VM creation error:", error.message);

        res.status(500).json({
            status: "ERROR",
            message: "Could not create virtual machine. Check tenant ID and database."
        });

    } finally {
        client.release();
    }
});


app.patch("/api/vms/:id", async (req, res) => {
    const { action } = req.body;
    const vmId = req.params.id;

    if (!["start", "stop", "terminate"].includes(action)) {
        return res.status(400).json({
            status: "ERROR",
            message: "Action must be start, stop or terminate"
        });
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const vmResult = await client.query(
            "SELECT * FROM vms WHERE id = $1 FOR UPDATE",
            [vmId]
        );

        if (vmResult.rows.length === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({
                status: "ERROR",
                message: "VM not found"
            });
        }

        const vm = vmResult.rows[0];

        if (vm.status === "Terminated") {
            await client.query("ROLLBACK");
            return res.status(400).json({
                status: "ERROR",
                message: "VM is already terminated"
            });
        }

        if (action === "stop" && vm.status === "Stopped") {
            await client.query("ROLLBACK");
            return res.status(400).json({
                status: "ERROR",
                message: "VM is already stopped"
            });
        }

        if (action === "start" && vm.status === "Running") {
            await client.query("ROLLBACK");
            return res.status(400).json({
                status: "ERROR",
                message: "VM is already running"
            });
        }

        if (action === "stop" || action === "terminate") {
            if (vm.status === "Running") {
                const seconds = Math.max(
                    0,
                    Math.floor((Date.now() - new Date(vm.started_at).getTime()) / 1000)
                );

                await client.query(`
                    UPDATE hosts
                    SET used_vcpu = used_vcpu - $1,
                        used_ram = used_ram - $2
                    WHERE id = $3
                `, [vm.vcpu, vm.ram_gb, vm.host_id]);

                await client.query(`
                    UPDATE vms
                    SET total_running_seconds = total_running_seconds + $1
                    WHERE id = $2
                `, [seconds, vmId]);
            }

            if (action === "stop") {
                await client.query(`
                    UPDATE vms
                    SET status = 'Stopped',
                        stopped_at = NOW()
                    WHERE id = $1
                `, [vmId]);
            } else {
                await client.query(`
                    UPDATE vms
                    SET status = 'Terminated',
                        stopped_at = NOW()
                    WHERE id = $1
                `, [vmId]);
            }
        }

        if (action === "start") {
            const hostResult = await client.query(`
                SELECT * FROM hosts
                WHERE id = $1
                FOR UPDATE
            `, [vm.host_id]);

            const host = hostResult.rows[0];

            if (
                host.total_vcpu - host.used_vcpu < vm.vcpu ||
                host.total_ram - host.used_ram < vm.ram_gb
            ) {
                await client.query("ROLLBACK");
                return res.status(400).json({
                    status: "ERROR",
                    message: "Assigned host has insufficient capacity. VM restart rejected."
                });
            }

            await client.query(`
                UPDATE hosts
                SET used_vcpu = used_vcpu + $1,
                    used_ram = used_ram + $2
                WHERE id = $3
            `, [vm.vcpu, vm.ram_gb, vm.host_id]);

            await client.query(`
                UPDATE vms
                SET status = 'Running',
                    started_at = NOW(),
                    stopped_at = NULL
                WHERE id = $1
            `, [vmId]);
        }

        await client.query(`
            INSERT INTO vm_events (vm_id, event_type, details)
            VALUES ($1, $2, $3)
        `, [vmId, action.toUpperCase(), `VM ${action} completed`]);

        await client.query("COMMIT");

        res.json({
            status: "OK",
            message: `VM ${action} completed successfully`
        });

    } catch (error) {
        await client.query("ROLLBACK");
        console.error("VM lifecycle error:", error.message);

        res.status(500).json({
            status: "ERROR",
            message: "VM operation failed"
        });

    } finally {
        client.release();
    }
});

// Get tenant bill based on actual VM running time
app.get("/api/tenants/:id/bill", async (req, res) => {
    try {
        const tenantId = req.params.id;

        const result = await pool.query(`
            SELECT
                id,
                name,
                vcpu,
                ram_gb,
                status,
                total_running_seconds,
                started_at
            FROM vms
            WHERE tenant_id = $1
            ORDER BY created_at
        `, [tenantId]);

        const now = Date.now();

        let totalCpuCost = 0;
        let totalRamCost = 0;
        let totalCost = 0;

        const vmBills = result.rows.map(vm => {
            let runningSeconds = Number(vm.total_running_seconds);

            // Include current running time for active VMs
            if (vm.status === "Running" && vm.started_at) {
                runningSeconds += Math.max(
                    0,
                    Math.floor(
                        (now - new Date(vm.started_at).getTime()) / 1000
                    )
                );
            }

            const hours = runningSeconds / 3600;

            const cpuCost = vm.vcpu * 3 * hours;
            const ramCost = vm.ram_gb * 0.50 * hours;
            const vmCost = cpuCost + ramCost;

            totalCpuCost += cpuCost;
            totalRamCost += ramCost;
            totalCost += vmCost;

            return {
                id: vm.id,
                name: vm.name,
                status: vm.status,
                running_seconds: runningSeconds,
                cpu_cost: Number(cpuCost.toFixed(2)),
                ram_cost: Number(ramCost.toFixed(2)),
                total_cost: Number(vmCost.toFixed(2))
            };
        });

        res.json({
            status: "OK",
            tenant_id: tenantId,
            currency: "INR",
            rates: {
                cpu: "₹3 per vCPU-hour",
                ram: "₹0.50 per GB-hour"
            },
            total_vms: vmBills.length,
            cpu_cost: Number(totalCpuCost.toFixed(2)),
            ram_cost: Number(totalRamCost.toFixed(2)),
            total_bill: Number(totalCost.toFixed(2)),
            vms: vmBills
        });

    } catch (error) {
        console.error("Billing error:", error.message);

        res.status(500).json({
            status: "ERROR",
            message: "Could not calculate tenant bill"
        });
    }
});

app.get("/api/vms", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        v.*,
        t.name AS tenant_name,
        h.name AS host_name
      FROM vms v

      LEFT JOIN "Tenant" t ON v.tenant_id = t.id
      LEFT JOIN hosts h ON v.host_id = h.id
      ORDER BY v.created_at DESC
    `);

    res.json({
      status: "OK",
      total: result.rows.length,
      vms: result.rows
    });
  } catch (error) {
    console.error("VM listing error:", error);
    res.status(500).json({
      status: "ERROR",
      message: "Could not retrieve virtual machines."
    });
  }
});

// Migrate a running VM to another physical host
app.post("/api/vms/:id/migrate", async (req, res) => {
    const vmId = req.params.id;
    const { target_host_id } = req.body;

    if (!target_host_id) {
        return res.status(400).json({
            status: "ERROR",
            message: "Please provide target_host_id"
        });
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Lock the VM
        const vmResult = await client.query(
            "SELECT * FROM vms WHERE id = $1 FOR UPDATE",
            [vmId]
        );

        if (vmResult.rows.length === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({
                status: "ERROR",
                message: "VM not found"
            });
        }

        const vm = vmResult.rows[0];

        // Only running VMs can be migrated
        if (vm.status !== "Running") {
            await client.query("ROLLBACK");
            return res.status(400).json({
                status: "ERROR",
                message: "Only running VMs can be migrated"
            });
        }

        // Lock all hosts in a consistent order
        const hostResult = await client.query(`
            SELECT *
            FROM hosts
            ORDER BY id
            FOR UPDATE
        `);

        const sourceHost = hostResult.rows.find(
            host => host.id === vm.host_id
        );

        const targetHost = hostResult.rows.find(
            host => host.id === target_host_id
        );

        if (!sourceHost || !targetHost) {
            await client.query("ROLLBACK");
            return res.status(404).json({
                status: "ERROR",
                message: "Source or target host not found"
            });
        }

        if (sourceHost.id === targetHost.id) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                status: "ERROR",
                message: "VM is already assigned to this host"
            });
        }

        // Check target host capacity
        const availableVcpu =
            Number(targetHost.total_vcpu) -
            Number(targetHost.used_vcpu);

        const availableRam =
            Number(targetHost.total_ram) -
            Number(targetHost.used_ram);

        if (
            availableVcpu < Number(vm.vcpu) ||
            availableRam < Number(vm.ram_gb)
        ) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                status: "ERROR",
                message: "Target host has insufficient CPU or RAM"
            });
        }

        // Release resources from source host
        await client.query(`
            UPDATE hosts
            SET used_vcpu = used_vcpu - $1,
                used_ram = used_ram - $2
            WHERE id = $3
        `, [vm.vcpu, vm.ram_gb, sourceHost.id]);

        // Reserve resources on target host
        await client.query(`
            UPDATE hosts
            SET used_vcpu = used_vcpu + $1,
                used_ram = used_ram + $2
            WHERE id = $3
        `, [vm.vcpu, vm.ram_gb, targetHost.id]);

        // Update VM host assignment
        await client.query(`
            UPDATE vms
            SET host_id = $1
            WHERE id = $2
        `, [targetHost.id, vmId]);

        // Record migration history
        await client.query(`
            INSERT INTO vm_events (vm_id, event_type, details)
            VALUES ($1, 'MIGRATED', $2)
        `, [
            vmId,
            `VM migrated from ${sourceHost.name} to ${targetHost.name}`
        ]);

        await client.query("COMMIT");

        res.json({
            status: "OK",
            message: "VM migrated successfully",
            vm_id: vmId,
            source_host: sourceHost.name,
            target_host: targetHost.name
        });

    } catch (error) {
        await client.query("ROLLBACK");

        console.error("VM migration error:", error.message);

        res.status(500).json({
            status: "ERROR",
            message: "VM migration failed"
        });

    } finally {
        client.release();
    }
});
// Add this route BEFORE app.listen(...) in server.js.
// It reads the event history already written by VM create/start/stop/terminate/migrate actions.
app.get("/api/events", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                e.id,
                e.vm_id,
                v.name AS vm_name,
                e.event_type,
                e.details,
                e.created_at
            FROM vm_events e
            LEFT JOIN vms v ON v.id = e.vm_id
            ORDER BY e.created_at DESC
            LIMIT 200
        `);

        res.json({
            status: "OK",
            total: result.rows.length,
            events: result.rows
        });
    } catch (error) {
        console.error("Activity logs error:", error.message);
        res.status(500).json({
            status: "ERROR",
            message: "Could not retrieve activity logs. Check the vm_events table columns."
        });
    }
});
app.listen(PORT, "0.0.0.0", () => {
    console.log(`NimbusLab backend running on port ${PORT}`);
});

