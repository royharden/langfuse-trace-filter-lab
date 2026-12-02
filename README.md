# Langfuse trace filter lab

Run Langfuse's in-memory trace filtering on five synthetic traces. The 30 cases cover names, tags, time, metadata, combined filters, invalid input and a database-lookup classification. The lab reports that classification without querying a database.

## Run locally

Use Git, Node.js 22 and npm. From this lab's root, put Langfuse's source in the ignored `upstream/` directory and verify its commit:

```sh
git clone --no-checkout https://github.com/langfuse/langfuse.git upstream
git -C upstream checkout --detach 982f0dbbabf45e4404eab134a3e62018dc7d220f
git -C upstream rev-parse HEAD
```

The last command should print `982f0dbbabf45e4404eab134a3e62018dc7d220f`. That is the Langfuse source commit used by the lab. The npm lockfile pins the separate build and runtime dependencies.

Install dependencies with `npm ci`. In a network-denied environment, run:

```sh
node bundle.mjs
node --test test/trace_filter.test.mjs
```

The suite checks the expected trace IDs and statuses and includes a negative control for an incorrect expectation. No Langfuse server, database or credentials are needed.

The bundle resolves imports directly to the pinned source. It reads a single helper from the ClickHouse repository module so the broader repository barrel stays unloaded. See [third-party notices](THIRD_PARTY_NOTICES.md) for attribution.
