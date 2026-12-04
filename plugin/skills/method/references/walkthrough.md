# Walk: a guided script for steps only a person can do

Some steps cannot be done for the user: signing in, approving a prompt on their phone, creating a key in a console, changing DNS at the company that sold them the domain. The job is to make those steps hard to get wrong and easy to pick up again after an interruption.

The form is a do-nothing script: a script that does not perform the steps but walks the person through them one at a time and waits. It removes the two usual failures of written instructions, losing your place and skipping a step. This version adds a check after each step, so "done" means the check passed.

## Before writing any step

1. Do everything you can do yourself first. A step belongs in the walkthrough only if it needs the user's identity, password, device or money.
2. Find the check for each step. Ask what would be observably different once the step is done: a DNS answer, an HTTP status, a file in the folder, a CLI that now reports signed in. A step with a check cannot be marked done by mistake. A step with no possible check is confirmed by the user pressing Enter; keep those few.
3. Order by dependency, and put steps with a waiting period (DNS, account review, a verification email) early so the wait runs while the user does the rest.

## The steps file

Write a JSON file in its own folder, then build the script from it.

```json
{
  "title": "Connect the shop to its payment provider",
  "steps": [
    {
      "id": "payment-key",
      "title": "Create a restricted API key",
      "instructions": ["Sign in to the provider's dashboard.", "Open Developers, then API keys.", "Create a restricted key that can only create charges, and copy it."],
      "url": "https://dashboard.provider.example/keys",
      "secret": { "name": "PAYMENT_API_KEY", "prompt": "Paste the restricted key", "save_to": ".env.local" },
      "verify": "[ \"${#PAYMENT_API_KEY}\" -ge 20 ]",
      "hint": "The key looked too short. Copy it again from the dashboard."
    }
  ]
}
```

| Field | Required | Meaning |
|---|---|---|
| `id` | yes | Lowercase letters, digits and hyphens. Progress is stored under it, so do not rename an id after the user has started |
| `title` | yes | The outcome, in the user's words |
| `instructions` | yes | One action per line, naming the exact menu or button as it appears on screen |
| `url` | no | The page to open. `https://` only |
| `verify` | no | One shell command that exits 0 when the step is done. Its output is discarded |
| `hint` | no | What to say when the check fails |
| `secret` | no | `name` (like `API_KEY`), `prompt`, and `save_to`, a file inside the walkthrough folder |

## Building and running

```bash
node scripts/make-walkthrough.mjs <folder>/<name>.steps.json --lint   # check only, writes nothing
node scripts/make-walkthrough.mjs <folder>/<name>.steps.json          # writes <folder>/<name>.sh
```

Then give the user one line to paste into their own terminal: `bash <folder>/<name>.sh`. You do not run it for them, because the prompts are theirs to answer, and you cannot type their passwords for them.

| The user or you run | What happens |
|---|---|
| `bash <name>.sh` | Walks the remaining steps. Each check is tried first, so a step that is already in place is marked done without asking |
| `bash <name>.sh --status` | Lists done and to-do steps from the saved progress. Runs nothing |
| `bash <name>.sh --check` | Re-runs every check without prompting. Exits 0 when all pass, 3 when some remain. This is how you find out where the user got to |
| `bash <name>.sh --redo <id>` | Forgets one step, then carries on |
| `bash <name>.sh --reset` | Forgets all progress. Saved secrets stay |

At any prompt, `s` skips the step for now and `q` stops. Running it again carries on from the first unfinished step. A step that was done but whose check has stopped passing is asked again.

## Secrets

- A key, token or password never goes in the steps file, the chat, a commit or a log. The generator refuses a steps file that appears to contain one.
- A `secret` step reads the value with the terminal's echo off, tests it with `verify`, then writes `NAME=value` to `save_to` with owner-only permissions. Other lines in that file are kept. The value is never printed and never written to the progress file.
- `verify` may use the secret through its variable, for example `curl -sf -H "Authorization: Bearer $API_KEY" https://api.provider.example/me`. It may not print it; the generator refuses `echo $API_KEY` and `set -x`.
- The generator prints which files to keep out of git: the `.state` file and each `save_to` file. Confirm they are ignored before the user starts.

## Writing the steps

- One action per line. "Open Settings, then Domains" is one action; "set up the domain" is not.
- Use the words on the screen. If you have not seen the screen, open the provider's current documentation and use its wording. Consoles change; do not write menu paths from memory.
- Say how long a wait takes, and that the script can be stopped and resumed meanwhile.
- Keep it to the steps this task needs. Five to nine steps is a walkthrough; twenty is a project that should be split.

## Check by eye before handing over

- Read the steps file as someone who has never seen the console. Is any step two actions? Does any step assume the previous page is still open?
- Run each `verify` yourself. It should fail now, for the right reason.
- Run `--lint`, then generate, then `bash -n` on the result.

## When the user comes back

Run `--check`. Continue the work that was waiting on the finished steps, and report what is done, what is still to do, and what each remaining step is blocked on.

## Sources

- Dan Slimmon, "Do-nothing scripting: the key to gradual automation", 15 July 2019. https://blog.danslimmon.com/2019/07/15/do-nothing-scripting-the-key-to-gradual-automation/
- Atul Gawande, *The Checklist Manifesto: How to Get Things Right*, Metropolitan Books, 2009. ISBN 978-0-8050-9174-8.
