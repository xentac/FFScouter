# Branch Workflow

How features move from `feat/*` branches through beta releases into `main`. All commands use jj in the colocated repo.

## The model

- `main` is the trunk. Each feature lives on its own `feat/<name>` bookmark: a linear stack of commits whose root is on `main`.
- `beta` is the megamerge. A megamerge is a merge commit whose parents are `main` and the feature branches under test. It carries no changes of its own. The user decides which feature branches are parents. Read the current set with `jj log -r 'beta-'`.
- The working copy (`@`) is an empty commit on top of `beta`. The dev build runs from it, so the user tests every feature together.
- `main`, the `release-*` branches, and stable tags (`v3.4`) are never rewritten. If `main` needs a fix, add a new commit. Do not squash into or amend a commit on `main`. Everything else is rewritten freely: `feat/*` branches, `beta`, and commits under beta tags (`v3.5-beta1`). A beta tag records what shipped, and the old commit stays in git through the tag.
- The per-user jj repo configuration removes beta tags from `immutable_heads()`. If jj refuses to rewrite a commit because a beta tag points at it, that configuration is missing. Stop and tell the user. Do not pass `--ignore-immutable`. The section "Repo configuration" lists every setting.

## Repo configuration

This configuration is per user and is not in the repository. Run these commands once in each clone:

```sh
jj config set --repo 'revset-aliases."trunk()"' 'main@origin'
jj config set --repo 'revset-aliases."immutable_heads()"' 'builtin_immutable_heads() ~ tags(glob:"v*-beta*")'
jj config set --repo revsets.log 'present(@) | ancestors(immutable_heads().. ~ (::tags(glob:"v*-beta*") ~ ::(bookmarks() | remote_bookmarks() | @)), 2) | present(trunk())'
```

The `immutable_heads()` setting lets you rewrite feature commits that a beta tag contains. The `revsets.log` setting hides commits that only a beta tag reaches. It still shows branches that you fetched from another remote.

Leave `git.fetch` unset. A plain `jj git fetch` then reads only from `origin`. The section "Review pull requests" covers pull requests and fork remotes.

## Divergent changes

A divergent change is one change ID with two or more visible commits. Hidden (obsolete) commits do not count. A beta tag on an old `beta` commit is hidden and harmless while nothing touches it. It becomes visible again in two cases:

- jj imports a tag or a remote branch that points at it. A fetch from a fork that kept an old `beta` does this. So does a fresh clone.
- You rewrite one of its ancestors. jj then rebases the tagged commit into a new visible copy. A hidden commit gets the same rebase.

Never abandon, rebase, or squash a commit that is not an ancestor of a bookmark, `@`, or `trunk()`. If `jj log -r 'divergent()'` shows commits, stop and tell the user. Do not abandon commits one by one: each abandon rebases the tagged commit into a new copy.

After the user agrees, remove a stale stack in one operation. In this example, `STALE` is the visible stale head, and `TAG` is a beta tag that points into the stale stack.

1. Record the tag object, so that you can put back the same annotated tag:

   ```sh
   T=$(git rev-parse refs/tags/TAG)
   ```

2. Make the tagged commit visible. The tag delete is local. Do not push in this procedure.

   ```sh
   jj tag delete TAG
   git update-ref refs/tags/TAG "$T"
   jj git import
   ```

3. List the commits that only the stale stack reaches. Make sure that the list holds only stale copies:

   ```sh
   jj log -r '::(STALE | TAG) ~ ::(bookmarks() | remote_bookmarks() | @ | trunk())'
   ```

4. Abandon all of them in one command:

   ```sh
   jj abandon '::(STALE | TAG) ~ ::(bookmarks() | remote_bookmarks() | @ | trunk())'
   ```

5. Make sure that `jj log -r 'divergent()'` is empty, that `git rev-parse refs/tags/TAG` prints `$T`, and that `jj git push --dry-run --tracked` reports "Nothing changed". If a check fails, run `jj op restore` with the operation ID from before step 2.

## Keep `@` on top of the megamerge

`@` must always be a child of `beta`, never the `beta` merge itself. In a colocated repo, git `HEAD` is the first parent of `@`. If `@` is the merge, git `HEAD` is `main`. Then `git status` shows the feature content as uncommitted, and `bun run release` refuses to run or tags the wrong commit. Edits made there also land inside the merge commit.

If `jj log -r @` shows the `beta` bookmark, run `jj new beta`.

## Add a new commit to a feature branch

Start from `@` on top of `beta`, with the edits already in `@`.

1. Insert an empty commit at the feature tip without moving `@`. Note the change ID that jj prints (`NEW`):

   ```sh
   jj new --no-edit --insert-after feat/<name> -m "<description>"
   ```

2. Move the edits into it. Add `-i` to move only some hunks:

   ```sh
   jj squash --into NEW
   ```

3. Move the bookmark to the new tip. jj does not move it for you:

   ```sh
   jj bookmark move feat/<name> --to NEW
   ```

Done means three things: `@` is empty, its parent is `beta`, and `feat/<name>` points at `NEW`.

## Amend existing commits on a feature branch

When the edits in `@` fix lines that existing feature commits added, run `jj absorb`. It moves each hunk into the commit that last changed those lines. Hunks that jj cannot place stay in `@`. Use the procedure above for those.

## Rebase features onto a new `main`

```sh
jj rebase -b 'bookmarks(glob:"feat/*")' -o main
```

The `beta` merge and `@` follow automatically. Never merge `main` into a feature branch.

## Change which features are in the megamerge

Rebase the merge onto its new parent set. `@` follows.

```sh
jj rebase -s beta -o main -o feat/<a> -o feat/<b>
```

## Stacked branches

A stacked branch is a `feat/*` branch whose root is the tip of another `feat/*` branch, not `main`. If a feature needs code that a lower branch did not land on `main` yet, use a stack. A stack has no depth limit.

1. Start the upper branch on the tip of the lower one:

   ```sh
   jj new feat/<lower>
   ```

2. List every branch of the stack as a parent of the megamerge, so that `jj log -r 'beta-'` shows the whole set:

   ```sh
   jj rebase -s beta -o main -o feat/<lower> -o feat/<upper>
   ```

   The lower branches are ancestors of the upper one, so these parents are redundant. They cause no conflicts. `main` is redundant in the same way today. Do not run `jj simplify-parents` on `beta`, because it also removes `main`.

3. When the lower branch lands on `main`, rebase the next branch up onto `main`. `ROOT` is the first commit of that branch:

   ```sh
   jj rebase -s ROOT -o main
   ```

   Then remove the landed branch from the megamerge parents.

The command in "Rebase features onto a new `main`" keeps a stack together. Its `-b` flag moves every commit that is not on `main`.

## Conflicts

If two feature branches conflict, jj puts the conflict in the `beta` merge, not in the feature commits. Resolve it in `@` and squash the resolution into `beta` (`jj squash --into beta`). This is the only case where the merge commit carries changes of its own. Each feature branch stays clean against `main`.

## Release a beta

The user runs `bun run release`. Before that, make sure that `@` is an empty child of `beta` and that `git --no-pager status` shows no changes. The script tags git `HEAD`, which is then the `beta` merge.

To release a beta from `main`, for example after every feature merged into `main`, run `jj new main` first. Then git `HEAD` is `main`. The script accepts a beta release only from `beta` or `main`. Any other git `HEAD` stops it. A tag on any other commit can mark an obsolete commit, which jj then shows as divergent.

## Review pull requests

GitHub keeps the head of every pull request at `refs/pull/<N>/head` on `origin`, whoever opened it. `jj git fetch` fetches only branches and tags, so it cannot fetch these refs ([jj-vcs/jj#4388](https://github.com/jj-vcs/jj/issues/4388)). Let git do that one fetch into `refs/remotes/pr/<N>`. jj then imports it as the remote bookmark `<N>@pr`. This needs no `pr` remote, and a later `jj git fetch` leaves `<N>@pr` alone. For pull request 37:

```sh
git --no-pager fetch --no-tags origin +refs/pull/37/head:refs/remotes/pr/37
```

If the user has the `jj pr-fetch` alias, `jj pr-fetch 37` runs the same fetch, takes more than one number, and prints each `<N>@pr`.

Older clones have a `pr` remote with a `refs/pull/*` fetch refspec. jj ignores that refspec, so `jj git fetch --remote pr` fetches nothing. Leave the remote in place: removing it also removes the `<N>@pr` bookmarks.

To test a pull request with the features, add it as a parent of the megamerge. Conflicts go into `beta`, as with feature branches.

```sh
jj rebase -s beta -o main -o feat/<a> -o 37@pr
```

When the contributor pushes again, fetch again. The fetch moves `37@pr` to the new head, but `beta` keeps the old head as its parent. Run the rebase again to pick up the new head.

To follow the unfinished `feat/*` branches of a contributor, add a remote for their fork. Fetch only their `feat/*` branches and no tags. A fork often keeps old copies of `beta` and `main`, and those come back as divergent changes. This example uses the `mavri` fork:

```sh
jj config set --repo remotes.mavri.fetch-bookmarks 'feat/*'
jj config set --repo remotes.mavri.fetch-tags '~*'
jj git fetch --remote mavri
```

Do not track remote branches from `pr` or from a fork. Name them directly, for example `feat/batched-flights@mavri`. Untracked remote bookmarks are immutable, so nobody rewrites a contributor's commits by accident. If you take over a branch, create a local bookmark with a new name.

## Push

If the user asks for a push, push to `origin` and name the bookmarks. Push at no other time.

```sh
jj git push -b feat/<name> -b beta
```

A rewrite of a feature branch also rewrites `beta`, so push both. jj force-pushes rewritten bookmarks. jj refuses to push a commit without a description or with a conflict, so describe every commit and resolve conflicts first.

## Finish a feature

When the user says a feature is done, rebase `feat/<name>` onto `main` and ask the user before you move `main`. Then remove the branch from the megamerge, because `main` contains it.
