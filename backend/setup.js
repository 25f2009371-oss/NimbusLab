
require("dotenv").config();

const { Pool } = require("pg");

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

async function setup() {
    try {
        // 1. Create Tenant table
        await pool.query(`
            CREATE TABLE IF NOT EXISTS "Tenant" (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL
            )
        `);

        // 2. Add our existing test tenant
        await pool.query(`
            INSERT INTO "Tenant" (id, name)
            VALUES ($1, $2)
            ON CONFLICT (id) DO NOTHING
        `, [
            "cmy3yq62o0001cktv1j7ohnf4",
            "Nimbus Test User"
        ]);

        // 3. Create physical hosts
        await pool.query(`
            CREATE TABLE IF NOT EXISTS hosts (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                physical_cores INTEGER NOT NULL DEFAULT 16,
                total_vcpu INTEGER NOT NULL DEFAULT 24,
                total_ram INTEGER NOT NULL DEFAULT 32,
                used_vcpu INTEGER NOT NULL DEFAULT 0,
                used_ram INTEGER NOT NULL DEFAULT 0
            )
        `);

        // 4. Create virtual machines
        await pool.query(`
            CREATE TABLE IF NOT EXISTS vms (
                id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
                name TEXT NOT NULL,
                tenant_id TEXT NOT NULL REFERENCES "Tenant"(id),
                host_id TEXT REFERENCES hosts(id),
                vcpu INTEGER NOT NULL,
                ram_gb INTEGER NOT NULL,
                os TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'Running'
                    CHECK (status IN ('Running', 'Stopped', 'Terminated')),
                created_at TIMESTAMPTZ DEFAULT NOW(),
                started_at TIMESTAMPTZ DEFAULT NOW(),
                stopped_at TIMESTAMPTZ,
                total_running_seconds BIGINT NOT NULL DEFAULT 0
            )
        `);

        // 5. Create VM event history
        await pool.query(`
            CREATE TABLE IF NOT EXISTS vm_events (
                id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
                vm_id TEXT NOT NULL REFERENCES vms(id),
                event_type TEXT NOT NULL,
                details TEXT,
                created_at TIMESTAMPTZ DEFAULT NOW()
            )
        `);
// 6. Create allocation policy settings
await pool.query(`
    CREATE TABLE IF NOT EXISTS system_settings (
        setting_key TEXT PRIMARY KEY,
        setting_value TEXT NOT NULL
    )
`);

await pool.query(`
    INSERT INTO system_settings (setting_key, setting_value)
    VALUES ('allocation_policy', 'Best-Fit')
    ON CONFLICT (setting_key) DO NOTHING
`);
        // 6. Insert four physical hosts
        for (let i = 1; i <= 4; i++) {
            await pool.query(
                `INSERT INTO hosts (id, name)
                 VALUES ($1, $2)
                 ON CONFLICT (id) DO NOTHING`,
                [`host-${i}`, `Physical Host ${i}`]
            );
        }

        console.log("Database setup completed!");
        console.log("Tenant is ready.");
        console.log("Four physical hosts are ready.");
        console.log("VM and event tables created.");

    } catch (error) {
        console.error("Setup failed:", error.message);
    } finally {
        await pool.end();
    }
}

setup();
