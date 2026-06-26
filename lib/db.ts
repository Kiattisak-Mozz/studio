import fs from "fs";
import path from "path";
import { Job, CostEntry } from "./types";

const DATA_DIR = path.join(process.cwd(), "data", "jobs");
const COSTS_FILE = path.join(process.cwd(), "data", "costs.json");

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

// ---- Jobs ----

export function listJobs(): Job[] {
  ensureDir(DATA_DIR);
  return fs
    .readdirSync(DATA_DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), "utf-8")) as Job)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function getJob(id: string): Job | null {
  const file = path.join(DATA_DIR, `${id}.json`);
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, "utf-8")) as Job;
}

export function saveJob(job: Job): void {
  ensureDir(DATA_DIR);
  job.updated_at = new Date().toISOString();
  fs.writeFileSync(path.join(DATA_DIR, `${job.id}.json`), JSON.stringify(job, null, 2));
}

export function updateJob(id: string, patch: Partial<Job>): Job | null {
  const job = getJob(id);
  if (!job) return null;
  const updated = { ...job, ...patch };
  saveJob(updated);
  return updated;
}

/** Delete a job: its record, its generated public assets, and its cost entries. */
export function deleteJob(id: string): boolean {
  const file = path.join(DATA_DIR, `${id}.json`);
  if (!fs.existsSync(file)) return false;
  fs.rmSync(file, { force: true });

  // Remove generated assets (images / audio / rendered video) for this job.
  const assets = path.join(process.cwd(), "public", "jobs", id);
  if (fs.existsSync(assets)) fs.rmSync(assets, { recursive: true, force: true });

  // Drop this job's cost entries so dashboard totals stay accurate.
  if (fs.existsSync(COSTS_FILE)) {
    const remaining = getCosts().filter((c) => c.job_id !== id);
    fs.writeFileSync(COSTS_FILE, JSON.stringify(remaining, null, 2));
  }
  return true;
}

// ---- Costs ----

export function getCosts(): CostEntry[] {
  if (!fs.existsSync(COSTS_FILE)) return [];
  return JSON.parse(fs.readFileSync(COSTS_FILE, "utf-8")) as CostEntry[];
}

export function addCost(entry: CostEntry): void {
  const costs = getCosts();
  costs.push(entry);
  ensureDir(path.dirname(COSTS_FILE));
  fs.writeFileSync(COSTS_FILE, JSON.stringify(costs, null, 2));
}

export function getCostsByJob(jobId: string): CostEntry[] {
  return getCosts().filter((c) => c.job_id === jobId);
}

export function getTotalCost(): number {
  return getCosts().reduce((sum, c) => sum + c.cost_usd, 0);
}
