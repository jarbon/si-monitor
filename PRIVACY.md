# SI Monitor privacy and operation

SI Monitor runs on your Mac. Starting the monitor registers a per-user launchd job. The job checks the seven public URLs listed in the README roughly every six hours while signed in. The publishers receive standard web requests, including your IP address. SI Monitor has no analytics service, account or publisher-operated backend. No API keys are required.

The app stores public observations, status, changes and the latest checkpoint analysis under ~/Library/Application Support/SI Monitor. It reads only the optional checkpoints.json export in that folder and aggregate packets you explicitly supply. Keep private text, keys, prompts and personal details out of those packets. Do not share your dashboard if it contains confidential data. MCP clients receive tool results, including dashboard metadata. Your AI provider’s own policies apply. For local-only analysis, use the terminal independently of your coding assistant. Links to external publishers open those websites.

To stop, use the stop monitoring command or ./plugin/bin/testsi stop **before uninstalling**. This removes the schedule. You can then remove the SI Monitor application support folder to erase the saved data. Contact the maintainers through https://testerssi.com/#contribute. Do not include secrets or private files.
