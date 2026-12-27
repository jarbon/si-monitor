# SI Monitor 0.1.2
Testing Superintelligence · Codex and Claude Code · macOS

Say **monitor** in a new session. With other monitoring tools in the same conversation, say **monitor superintelligence**. The Claude Code skill is `/testsi:monitor`. Agent selection is contextual. If the host asks, allow this plugin’s local tools. A terminal fallback is `./plugin/bin/testsi monitor`. This build uses Node 20+ on PATH and /usr/bin/python3 (3.9+ with the Mac developer tools), curl and launchd. No API key or npm install is needed to run the built plugin.

![SI Monitor](frontier.png)

[Dashboard preview](frontier.png) · [Simulation preview](preview.png) · [Example packet](plugin/bin/example.json) · [Privacy](PRIVACY.md)

## What runs

Both clients use one per-user Mac LaunchAgent, com.testerssi.monitor. The public monitor starts on request, checks at login and runs at six-hour intervals during the logged-in session. Its process exits between polls. It does not require an open chat, model subscription calls or a listening network port. Sleep, logout and network failures can delay checks. The next check time is approximate. Polls within 90 seconds can reuse a recent result. A report older than 6½ hours is marked overdue when loaded.

| Say | MCP tool | Terminal |
| --- | --- | --- |
| Monitor | si_monitor | testsi monitor |
| Show SI Monitor | si_status | testsi status |
| Check the labs now | si_refresh | testsi refresh |
| Stop monitoring | si_stop | testsi stop |
| Analyze these aggregate checkpoints | si_analyze | testsi analyze FILE |

The terminal examples use testsi as shorthand for ./plugin/bin/testsi in the extracted folder. Run `testsi open` to open the standalone report. MCP Apps hosts can render the view resource inline. Text-only hosts receive a summary and dashboard path. Click Refresh to re-read the latest saved report. Ask for a new poll to fetch fresh data. The Changes panel is the notification surface. No push, email or Discord messages are sent.

**Frontier watch** reads the currently listed entries on [OpenAI’s Deployment Safety Hub](https://deploymentsafety.openai.com/), [Anthropic’s system cards](https://www.anthropic.com/system-cards) and [DeepMind’s model cards](https://deepmind.google/models/model-cards/), plus [OpenAI News](https://openai.com/news/rss.xml), [Anthropic News](https://www.anthropic.com/news) and [DeepMind’s blog](https://deepmind.google/blog/rss.xml). RSS is limited to the latest 80 entries per feed. A revision is a change in parsed metadata. A listing leaving an index is not a retraction. No recursive crawling, full PDF content diff, article fact checking or private lab access. Undated listings appear below dated ones in Latest. Filter by Changes for newly observed items. Up to 150 recent changes appear in the dashboard. The initial poll is a baseline. Previous snapshots, retrieval dates, source hashes and revisions remain in local SQLite. Review extraction failures and check the original before citing a result.

**Lab loss** reads chart labels from [Anthropic’s published comparison](https://www.anthropic.com/research/measuring-capabilities-pacing-frontier). Each lab stays on its own scale. A new model card will not automatically add a loss point. A loss observation must appear in the tracked comparison. No matched productivity data is inferred. Parser changes may require maintenance.

## Dante’s Reversal

Open the third tab and try Best loss only and Endpoints only. The synthetic series is labeled and never mixed with lab data. Inspect the raw loss, perplexity and verified productivity for each checkpoint. Filter controls change the display only. Shaded intervals are neighboring observations around possible turns, not statistical confidence intervals.

To use your data, copy the example JSON as a schema and replace every illustrative row and identifier. Set synthetic to false only for actual observations. One row per saved checkpoint in strictly increasing numeric time. Use the same time units, lineage, stage, frozen human corpus, tokenizer, scoring procedure, context, matched task suite, quality bar, independent verifier and budget throughout. Use stable opaque identifiers only. Each receipt should reference a separate verification record. The plugin checks fields and declarations, not the underlying truth of a receipt.

- tokens is the exact scored target count. total_nll_nats sums negative natural log probabilities of the actual held-out human continuation under teacher forcing. Every target must be scored. Generated answers alone don't qualify. Perplexity is exp(total_nll_nats / tokens).
- verified is the count of independently verified outcomes and budget is the fixed positive resource denominator. Count failures and retries against the budget. Q = verified / budget.
- window is the number of observations on each side, including the shared center. Declare the window and the two minimum slope margins before looking. The example thresholds are illustrative. Least squares on actual times estimates each slope. A local loss minimum with declining then rising slopes beyond the margins and positive Q slopes beyond the Q margin in both windows is a candidate. A subsequent local loss maximum can flag recovery. Check for specialization, forgetting, ordinary recovery and changes to training. No automatic causal claim, statistical confirmation, SIMS rating or SI verdict.

For private data use the terminal locally. A one-time import replaces the displayed private series. For continued analysis, explicitly arrange an atomic export of the **entire** aggregate history to ~/Library/Application Support/SI Monitor/checkpoints.json. No such export is configured by default. It is read on each poll. Run testsi refresh to check an export immediately. Remove that file to stop intake. An invalid export leaves the last valid result in place. No other project files are watched. Keep originals and receipts elsewhere. The watched file and most recent result are local, not a complete private history archive. No raw token scoring backend is included.

Local state is under ~/Library/Application Support/SI Monitor. The dashboard includes aggregate checkpoint data when supplied. MCP clients receive the dashboard payload, including those aggregates, in tool metadata. Do not include secrets. For sensitive work use the CLI independently of a connected host. The static local file contains a snapshot, so avoid distributing it. Source links open external websites. No data is published by this plugin.

## Install a copy

Install from the public GitHub marketplace, or follow the local steps below.

**Codex**

    codex plugin marketplace add https://github.com/jarbon/si-monitor.git
    codex plugin add testsi@testsi

**Claude Code**

    claude plugin marketplace add jarbon/si-monitor
    claude plugin install testsi@testsi --scope user

**Downloaded ZIP**

Extract the ZIP and open Terminal in the SI-Monitor folder. Keep this folder in a stable location. Run the applicable pair of commands from this directory, then restart that client.

    codex plugin marketplace add "$PWD"
    codex plugin add testsi@testsi
    claude plugin marketplace add "$PWD"
    claude plugin install testsi@testsi --scope user

Verify with `codex mcp get testsi` and `claude mcp get plugin:testsi:testsi`. To uninstall, **stop monitoring first** with ./plugin/bin/testsi stop. This unloads the service and removes ~/Library/LaunchAgents/com.testerssi.monitor.plist. Removing a plugin alone does not stop the independent schedule. Remove testsi@testsi in each host. History and the local runtime remain available until explicitly removed.

## Development

Sources are in dev/ and plugin/bin/. The owl is a rendering of the book's existing back panel. Run npm ci and npm run build to bundle the Apps resource. The MCP server runs directly from plugin/bin/server.cjs. npm test checks measurement rejection, two turns, source failures, monitoring input and the MCP protocol. tests/ui.py checks the local dashboard at 375 and 1060 pixels with Python Playwright and Chrome after a real baseline. For the sandbox harness use an isolated test account without private data. Run node tests/mcp.mjs plugin si_status "$TMPDIR/si-bridge" then python3 tests/bridge.py. This README describes the delivered version.
