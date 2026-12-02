// A beta release tags git HEAD. If HEAD is not the current `beta` megamerge or
// `main`, the tag can land on an obsolete commit. jj then imports the tag and
// makes that commit visible again, which shows up as a divergent change.
// See docs/agents/branch-workflow.md.

export type BranchHeads = {
  beta: string | null;
  main: string | null;
};

// Returns null when a beta release may tag `head`, or the reason it may not.
export function beta_head_problem(
  head: string,
  heads: BranchHeads,
): string | null {
  if (heads.beta === head || heads.main === head) {
    return null;
  }
  const beta = heads.beta ?? "(missing)";
  const main = heads.main ?? "(missing)";
  return [
    `HEAD ${head} is neither the beta branch nor main.`,
    `  beta: ${beta}`,
    `  main: ${main}`,
    "Run `jj new beta` (or `jj new main`) and try again.",
  ].join("\n");
}
