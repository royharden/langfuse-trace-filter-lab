import { singleFilterList } from "../upstream/packages/shared/src/interfaces/filters.ts";
import { InMemoryFilterService } from "../upstream/packages/shared/src/server/services/InMemoryFilterService.ts";
import {
  mapTraceFilterColumn,
  requiresDatabaseLookup,
} from "../upstream/worker/src/features/evaluation/traceFilterUtils.ts";

type Trace = {
  id: string;
  name: string | null;
  timestamp: Date;
  environment: string;
  tags: string[];
  bookmarked: boolean;
  public: boolean;
  release: string | null;
  version: string | null;
  input: null;
  output: null;
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
  sessionId: string | null;
  userId: string | null;
  projectId: string;
};

type FilterInput = Parameters<typeof singleFilterList.parse>[0];

export type ApplyResult = {
  status: "in-memory" | "database-lookup" | "invalid-filter" | "unknown-column";
  matched: string[];
};

const at = (iso: string) => new Date(iso);

function trace(fields: Pick<Trace, "id" | "name" | "timestamp" | "environment" | "tags" | "userId" | "metadata"> & Partial<Trace>): Trace {
  return {
    bookmarked: false,
    public: false,
    release: null,
    version: null,
    input: null,
    output: null,
    sessionId: null,
    projectId: "proj-synthetic",
    createdAt: fields.timestamp,
    updatedAt: fields.timestamp,
    ...fields,
  };
}

export const TRACES: Trace[] = [
  trace({
    id: "checkout",
    name: "checkout",
    timestamp: at("2026-03-02T12:00:00.000Z"),
    environment: "production",
    tags: ["payments", "web"],
    userId: "user-a",
    release: "2026.3.1",
    version: "1",
    bookmarked: true,
    sessionId: "sess-1",
    metadata: { customer: "north", channel: "web" },
  }),
  trace({
    id: "search",
    name: "search",
    timestamp: at("2026-02-01T12:00:00.000Z"),
    environment: "staging",
    tags: ["web"],
    userId: "user-b",
    version: "2",
    metadata: { customer: "south" },
  }),
  trace({
    id: "refund",
    name: "refund-checkout",
    timestamp: at("2026-03-10T12:00:00.000Z"),
    environment: "production",
    tags: ["payments"],
    userId: null,
    release: "2026.3.2",
    metadata: {},
  }),
  trace({
    id: "blank-name",
    name: "",
    timestamp: at("2026-03-03T00:00:00.000Z"),
    environment: "production",
    tags: [],
    userId: "",
    metadata: { note: "" },
  }),
  trace({
    id: "null-meta",
    name: "null-meta",
    timestamp: at("2026-03-04T08:00:00.000Z"),
    environment: "production",
    tags: [],
    userId: "user-c",
    metadata: { customer: null },
  }),
];

export const CASES: { id: string; filter: FilterInput }[] = [
  { id: "empty", filter: [] },
  { id: "name-equals", filter: [{ column: "name", type: "string", operator: "=", value: "checkout" }] },
  { id: "name-contains", filter: [{ column: "name", type: "string", operator: "contains", value: "checkout" }] },
  { id: "name-excludes", filter: [{ column: "name", type: "string", operator: "does not contain", value: "checkout" }] },
  { id: "name-prefix", filter: [{ column: "name", type: "string", operator: "starts with", value: "refund" }] },
  { id: "name-suffix", filter: [{ column: "name", type: "string", operator: "ends with", value: "checkout" }] },
  { id: "name-present", filter: [{ column: "name", type: "string", operator: "is not empty", value: "" }] },
  { id: "trace-name-alias", filter: [{ column: "traceName", type: "string", operator: "=", value: "search" }] },
  { id: "environment-label", filter: [{ column: "Environment", type: "string", operator: "=", value: "production" }] },
  { id: "environment-any", filter: [{ column: "environment", type: "stringOptions", operator: "any of", value: ["production"] }] },
  { id: "tags-any", filter: [{ column: "tags", type: "arrayOptions", operator: "any of", value: ["payments"] }] },
  { id: "tags-all", filter: [{ column: "tags", type: "arrayOptions", operator: "all of", value: ["payments", "web"] }] },
  { id: "tags-none", filter: [{ column: "tags", type: "arrayOptions", operator: "none of", value: ["web"] }] },
  { id: "trace-tags-alias", filter: [{ column: "traceTags", type: "arrayOptions", operator: "any of", value: ["payments"] }] },
  { id: "timestamp-from", filter: [{ column: "timestamp", type: "datetime", operator: ">=", value: "2026-03-01T00:00:00.000Z" }] },
  { id: "timestamp-before", filter: [{ column: "timestamp", type: "datetime", operator: "<", value: "2026-03-01T00:00:00.000Z" }] },
  { id: "user-any", filter: [{ column: "userId", type: "stringOptions", operator: "any of", value: ["user-a"] }] },
  { id: "user-null", filter: [{ column: "userId", type: "null", operator: "is null", value: "" }] },
  { id: "user-present", filter: [{ column: "userId", type: "null", operator: "is not null", value: "" }] },
  { id: "bookmarked", filter: [{ column: "bookmarked", type: "boolean", operator: "=", value: true }] },
  { id: "release-prefix", filter: [{ column: "release", type: "string", operator: "starts with", value: "2026.3" }] },
  { id: "customer-equals-null-text", filter: [{ column: "metadata", type: "stringObject", key: "customer", operator: "=", value: "null" }] },
  { id: "channel-set", filter: [{ column: "metadata", type: "stringObject", key: "channel", operator: "is set", value: "" }] },
  { id: "customer-set", filter: [{ column: "metadata", type: "stringObject", key: "customer", operator: "is set", value: "" }] },
  { id: "legacy-empty-contains", filter: [{ column: "metadata", type: "stringObject", key: "customer", operator: "contains", value: "" }] },
  { id: "prototype-key", filter: [{ column: "metadata", type: "stringObject", key: "toString", operator: "is set", value: "" }] },
  { id: "production-and-web", filter: [
    { column: "environment", type: "string", operator: "=", value: "production" },
    { column: "tags", type: "arrayOptions", operator: "all of", value: ["web"] },
  ] },
  { id: "latency-needs-database", filter: [{ column: "latency", type: "number", operator: ">", value: 1 }] },
  { id: "bogus-operator", filter: [{ column: "name", type: "string", operator: "bogus", value: "checkout" }] },
  { id: "unknown-column", filter: [{ column: "not-a-column", type: "string", operator: "=", value: "checkout" }] },
];

export function applyTraceFilter(rawFilter: FilterInput): ApplyResult {
  let filter: ReturnType<typeof singleFilterList.parse>;
  try {
    filter = singleFilterList.parse(rawFilter);
  } catch {
    return { status: "invalid-filter", matched: [] };
  }
  try {
    if (requiresDatabaseLookup(filter)) {
      return { status: "database-lookup", matched: [] };
    }
  } catch {
    return { status: "unknown-column", matched: [] };
  }
  const matched = TRACES.filter((row) =>
    InMemoryFilterService.evaluateFilter(row, filter, mapTraceFilterColumn),
  ).map((row) => row.id);
  return { status: "in-memory", matched };
}

export function applyAll() {
  return CASES.map((item) => ({ id: item.id, ...applyTraceFilter(item.filter) }));
}

if (import.meta.url === `file://${process.argv[1]?.replaceAll("\\", "/")}` || process.argv[1]?.endsWith("trace_filter_lab.mjs")) {
  process.stdout.write(`${JSON.stringify(applyAll())}\n`);
}
