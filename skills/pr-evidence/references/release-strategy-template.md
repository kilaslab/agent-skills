# Release strategy section template

Replace each `<...>` with real values. Keep all five parts. If a part does not apply, write "None" and the reason in a few words.

````markdown
## Release strategy

**What changes for users:** <what is live after the merge, and after the deploy>. <The flag, setting or env key that turns it on, or "Live at once".>

**Before the deploy** (<who>, in this order):

1. <Setting, secret, env key, plan or account that must exist first.>

**Migration:** <number or name, what it adds or changes>. <Whether the previous release still works with the new schema.> <Backfill command, if any.>

**After the deploy:**

1. <The check on production that proves the change, with the expected result.>
2. <The number, log or alert to watch, and for how long.>

**Rollback:** <the exact step: turn off the flag, or deploy the previous release>. <What happens to data that the change already wrote.>
````

A small change needs a short section:

````markdown
## Release strategy

**What changes for users:** the date filter keeps its value after a reload. Live at once.
**Before the deploy:** none. **Migration:** none.
**After the deploy:** set a filter on production, reload, and check that the value stays.
**Rollback:** deploy the previous release. The change writes no data.
````

## Where the facts come from

- **Trigger.** Read the deploy workflow and the release doc of the repo. Find out what starts a deploy: a merge, a tag or a manual run.
- **Env keys.** List each new key in the diff (config file, `.env.example`). Say if the app starts without it, and which keys must be set together.
- **Migration.** Compare the migration number with the base branch and with the other open PRs. Two PRs can take the same number.
- **Order.** Put a step before the deploy when the new code fails without it. Name what breaks if someone skips it.
- **Rollback.** Check that the previous release works with the new schema. If it does not, say so in the first line.

## Rules for the section

- Name keys and settings. Never write a secret value.
- Write steps that a person can do without reading the code.
- Do not write that a step is done if you did not check it.
- A production step is a plan, not a permission. Do not run it, deploy or push a tag unless the user asks for it.
- When the PR changes, check the section again.
