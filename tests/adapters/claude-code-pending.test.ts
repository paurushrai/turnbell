import { describe, expect, it } from "vitest";

import { shellHoldProbe } from "../../src/adapters/claude-code-pending.ts";
import { claudeCode } from "../../src/adapters/claude-code.ts";

const SESSION = "9fd5431d-22c1-41c7-a758-4003178e6252";

function shell(id: string): Record<string, unknown> {
  return { id, type: "shell", status: "running", command: "npm test" };
}

describe("shellHoldProbe", () => {
  it("should_report_the_ids_of_running_background_shells", () => {
    const probe = shellHoldProbe(
      { session_id: SESSION, background_tasks: [shell("a"), shell("b")] },
      "done",
    );
    expect(probe).toEqual({ session: SESSION, taskIds: ["a", "b"] });
  });

  it("should_ignore_monitors_and_delegated_work", () => {
    // Monitors are long-lived by design; delegated work is held by normalize.
    const probe = shellHoldProbe(
      {
        session_id: SESSION,
        background_tasks: [
          shell("a"),
          { id: "m", type: "monitor" },
          { id: "s", type: "subagent" },
        ],
      },
      "done",
    );
    expect(probe?.taskIds).toEqual(["a"]);
  });

  it("should_report_no_tasks_when_nothing_is_pending_so_stale_holds_are_cleared", () => {
    expect(shellHoldProbe({ session_id: SESSION, background_tasks: [] }, "done")).toEqual({
      session: SESSION,
      taskIds: [],
    });
  });

  it("should_report_no_tasks_when_background_tasks_is_absent_older_claude_code", () => {
    expect(shellHoldProbe({ session_id: SESSION }, "done")?.taskIds).toEqual([]);
  });

  it("should_skip_malformed_task_entries", () => {
    const probe = shellHoldProbe(
      {
        session_id: SESSION,
        background_tasks: [null, "x", { type: "shell" }, { id: 7, type: "shell" }, shell("ok")],
      },
      "done",
    );
    expect(probe?.taskIds).toEqual(["ok"]);
  });

  it("should_decline_the_blocked_path", () => {
    // needs-input must reach the user at once, whatever is running.
    expect(
      shellHoldProbe({ session_id: SESSION, background_tasks: [shell("a")] }, "blocked"),
    ).toBeNull();
  });

  it("should_decline_when_the_payload_has_no_session_id", () => {
    expect(shellHoldProbe({ background_tasks: [shell("a")] }, "done")).toBeNull();
    expect(shellHoldProbe("nope", "done")).toBeNull();
  });

  it("should_be_exposed_as_the_adapter_pending_work_probe", () => {
    expect(claudeCode.pendingWork).toBe(shellHoldProbe);
  });
});
