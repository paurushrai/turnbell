/**
 * Global test setup. The suite is often run from inside an agent session, whose
 * environment marks the process as headless or interactive. Adapters read that
 * marker, so it is cleared here and each test opts in with `vi.stubEnv`.
 */

import { afterEach, vi } from "vitest";

delete process.env.CLAUDE_CODE_ENTRYPOINT;

afterEach(() => {
  vi.unstubAllEnvs();
});
