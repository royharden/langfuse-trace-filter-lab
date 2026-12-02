import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

process.env.DOCKER_BUILD ??= "1";
process.env.NODE_ENV ??= "test";
process.env.DD_TRACE_ENABLED ??= "false";
process.env.DD_INSTRUMENTATION_TELEMETRY_ENABLED ??= "0";
process.env.DD_TRACE_STARTUP_LOGS ??= "0";
process.env.OTEL_SDK_DISABLED ??= "true";
process.env.AWS_EC2_METADATA_DISABLED ??= "true";
process.env.LANGFUSE_LOG_FORMAT ??= "text";
process.env.LANGFUSE_LOG_LEVEL ??= "error";

const lab = await import("../dist/trace_filter_lab.mjs");
const expected = {
  empty: ["in-memory", ["checkout", "search", "refund", "blank-name", "null-meta"]],
  "name-equals": ["in-memory", ["checkout"]],
  "name-contains": ["in-memory", ["checkout", "refund"]],
  "name-excludes": ["in-memory", ["search", "blank-name", "null-meta"]],
  "name-prefix": ["in-memory", ["refund"]],
  "name-suffix": ["in-memory", ["checkout", "refund"]],
  "name-present": ["in-memory", ["checkout", "search", "refund", "null-meta"]],
  "trace-name-alias": ["in-memory", ["search"]],
  "environment-label": ["in-memory", ["checkout", "refund", "blank-name", "null-meta"]],
  "environment-any": ["in-memory", ["checkout", "refund", "blank-name", "null-meta"]],
  "tags-any": ["in-memory", ["checkout", "refund"]],
  "tags-all": ["in-memory", ["checkout"]],
  "tags-none": ["in-memory", ["refund", "blank-name", "null-meta"]],
  "trace-tags-alias": ["in-memory", ["checkout", "refund"]],
  "timestamp-from": ["in-memory", ["checkout", "refund", "blank-name", "null-meta"]],
  "timestamp-before": ["in-memory", ["search"]],
  "user-any": ["in-memory", ["checkout"]],
  "user-null": ["in-memory", ["refund"]],
  "user-present": ["in-memory", ["checkout", "search", "blank-name", "null-meta"]],
  bookmarked: ["in-memory", ["checkout"]],
  "release-prefix": ["in-memory", ["checkout", "refund"]],
  "customer-equals-null-text": ["in-memory", ["null-meta"]],
  "channel-set": ["in-memory", ["checkout"]],
  "customer-set": ["in-memory", ["checkout", "search", "null-meta"]],
  "legacy-empty-contains": ["in-memory", ["checkout", "search", "null-meta"]],
  "prototype-key": ["in-memory", []],
  "production-and-web": ["in-memory", ["checkout"]],
  "latency-needs-database": ["database-lookup", []],
  "bogus-operator": ["invalid-filter", []],
  "unknown-column": ["unknown-column", []],
};

test("pinned trace filter matches the synthetic cases", () => {
  const actual = lab.applyAll();
  assert.equal(actual.length, Object.keys(expected).length);
  for (const row of actual) {
    const want = expected[row.id];
    assert.ok(want, row.id);
    assert.equal(row.status, want[0], row.id);
    assert.deepEqual(row.matched, want[1], row.id);
  }
});

test("negative control fails when a broken expectation is required", () => {
  if (process.env.OSI_BROKEN_EXPECTATION === "1") {
    const row = lab.applyAll().find((item) => item.id === "name-equals");
    if (!row.matched.includes("search")) {
      process.stderr.write("broken-expectation-rejected search\n");
      process.exit(1);
    }
    return;
  }
  const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], {
    env: { ...process.env, OSI_BROKEN_EXPECTATION: "1" },
    encoding: "utf8",
  });
  assert.notEqual(child.status, 0);
  assert.match(`${child.stdout}\n${child.stderr}`, /broken-expectation-rejected search/);
});
