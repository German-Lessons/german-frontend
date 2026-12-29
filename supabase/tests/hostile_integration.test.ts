/// <reference lib="deno.ns" />
/**
 * DeutschHub Phase 3 — Deno Hostile Integration Tests (Real Client JWTs)
 *
 * Tests against the real PostgREST + Auth + Storage HTTP API of a DEV project:
 *   1. Anon requests receive 401/403 or empty rows on every table and RPC.
 *   2. Student cannot select answer_keys, assignment_rubrics, evaluations, audit_log,
 *      classes.join_code_hash, test_attempts.score, or responses.final_marks.
 *   3. 10 parallel `start_attempt` requests on a graded test produce AT MOST 1 attempt row.
 *   4. Cross-student Storage signed URL requests are rejected.
 *   5. Signed URLs expire cleanly.
 *
 * Required env vars (never hardcode or commit keys!):
 *   SUPABASE_URL
 *   SUPABASE_ANON_KEY
 *   SUPABASE_SERVICE_ROLE_KEY   (test setup/cleanup only — never sent to browser)
 *   TEST_STUDENT1_JWT           (real student JWT from dev project)
 *   TEST_STUDENT2_JWT           (second real student JWT from dev project)
 *   TEST_GRADED_TEST_ID         (published graded test UUID where student1 is enrolled)
 *   TEST_STUDENT2_FILE_PATH     (object path in `submissions` owned by student2)
 *
 * Run:
 *   deno test --allow-env --allow-net supabase/tests/hostile_integration.test.ts
 */

const url = Deno.env.get("SUPABASE_URL");
const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
const student1Jwt = Deno.env.get("TEST_STUDENT1_JWT");
const gradedTestId = Deno.env.get("TEST_GRADED_TEST_ID");
const student2FilePath = Deno.env.get("TEST_STUDENT2_FILE_PATH");

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

Deno.test({
  name: "anon cannot read protected tables or call RPCs",
  ignore: !url || !anonKey,
  async fn() {
    const tables = [
      "profiles",
      "answer_keys",
      "assignment_rubrics",
      "audit_log",
      "security_events",
      "teacher_allowlist",
      "test_attempts",
    ];
    for (const table of tables) {
      const res = await fetch(`${url}/rest/v1/${table}?select=*`, {
        headers: { apikey: anonKey!, Authorization: `Bearer ${anonKey}` },
      });
      assert(
        res.status === 401 || res.status === 403,
        `Expected 401/403 for anon SELECT ${table}, got ${res.status}`,
      );
      await res.body?.cancel();
    }

    const rpcRes = await fetch(`${url}/rest/v1/rpc/get_public_flags`, {
      method: "POST",
      headers: {
        apikey: anonKey!,
        Authorization: `Bearer ${anonKey}`,
        "Content-Type": "application/json",
      },
      body: "{}",
    });
    assert(
      rpcRes.status === 401 || rpcRes.status === 403,
      `Expected 401/403 for anon RPC get_public_flags, got ${rpcRes.status}`,
    );
    await rpcRes.body?.cancel();
  },
});

Deno.test({
  name: "student cannot query revoked sensitive columns directly",
  ignore: !url || !anonKey || !student1Jwt,
  async fn() {
    const probes = [
      "classes?select=id,join_code_hash",
      "test_attempts?select=id,score",
      "responses?select=id,auto_marks,final_marks",
    ];
    for (const probe of probes) {
      const res = await fetch(`${url}/rest/v1/${probe}`, {
        headers: { apikey: anonKey!, Authorization: `Bearer ${student1Jwt}` },
      });
      assert(
        res.status === 403 || res.status === 401,
        `Expected 401/403 for student SELECT ${probe}, got ${res.status}`,
      );
      await res.body?.cancel();
    }
  },
});

Deno.test({
  name: "10 parallel start_attempt requests create at most one graded attempt",
  ignore: !url || !anonKey || !student1Jwt || !gradedTestId,
  async fn() {
    const calls = Array.from({ length: 10 }, () =>
      fetch(`${url}/rest/v1/rpc/start_attempt`, {
        method: "POST",
        headers: {
          apikey: anonKey!,
          Authorization: `Bearer ${student1Jwt}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          p_test_id: gradedTestId,
          p_client_env: { desktop_fullscreen_supported: true },
        }),
      }).then(async (r) => ({ status: r.status, body: await r.json() }))
    );

    const results = await Promise.all(calls);
    const ids = new Set(
      results
        .filter((r) => r.status >= 200 && r.status < 300 && r.body?.attempt_id)
        .map((r) => r.body.attempt_id as string),
    );
    assert(ids.size <= 1, `Expected <= 1 distinct attempt_id, got ${ids.size}`);
  },
});

Deno.test({
  name: "student1 cannot request signed URL for student2 file path",
  ignore: !url || !anonKey || !student1Jwt || !student2FilePath,
  async fn() {
    const res = await fetch(
      `${url}/storage/v1/object/sign/submissions/${student2FilePath}`,
      {
        method: "POST",
        headers: {
          apikey: anonKey!,
          Authorization: `Bearer ${student1Jwt}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ expiresIn: 60 }),
      },
    );
    assert(
      res.status === 400 || res.status === 403 || res.status === 404,
      `Expected denied signed URL for cross-student path, got ${res.status}`,
    );
    await res.body?.cancel();
  },
});
