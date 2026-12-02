import { describe, expect, test } from "vitest";
import { beta_head_problem } from "./release-guard";

describe("beta_head_problem", () => {
  test("accepts HEAD on the beta megamerge", () => {
    expect(beta_head_problem("aaa", { beta: "aaa", main: "bbb" })).toBeNull();
  });

  test("accepts HEAD on main, for a beta released from main", () => {
    expect(beta_head_problem("bbb", { beta: "aaa", main: "bbb" })).toBeNull();
  });

  test("accepts HEAD when beta and main are the same commit", () => {
    expect(beta_head_problem("ccc", { beta: "ccc", main: "ccc" })).toBeNull();
  });

  test("refuses any other HEAD and names both branches", () => {
    const problem = beta_head_problem("ddd", { beta: "aaa", main: "bbb" });
    expect(problem).toContain("HEAD ddd");
    expect(problem).toContain("beta: aaa");
    expect(problem).toContain("main: bbb");
  });

  test("refuses when neither branch exists", () => {
    expect(beta_head_problem("ddd", { beta: null, main: null })).toContain(
      "beta: (missing)",
    );
  });
});
