# Security policy

This repository is a portfolio prototype and is **not** production-hardened. Do not deploy it with real customer data without completing the checklist in [`docs/security.md`](docs/security.md).

## Reporting a vulnerability

Please do not open a public issue with live credentials, customer data, or exploit details. Open a private report or contact the repository owner directly.

## Secrets

The workflow exports contain placeholders only. If you find a committed secret, assume it is compromised and rotate it — deleting the file is not enough because Git history retains it.

Older copies of this repository may have included local runtime files. See the “If you are reusing an older copy” section in [`docs/security.md`](docs/security.md).
