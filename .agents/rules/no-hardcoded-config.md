---
trigger: always_on
description: Externalize IPs, ports, credentials, and environment settings to property files instead of hardcoding in source code
---

# No Hardcoded Configuration Rule

Mirror of `project/AGENTS.md` Section 10.

- Never hardcode IP addresses (Tailscale `100.x.y.z`, LAN, or VPS IPs), hostnames, ports, database names, credentials/passwords, or environment-specific URLs in Java, TypeScript, or application source files.
- Always store environment and cluster values in property/config files (`project/backend/src/main/resources/application.yml`, `project/config/cluster_nodes.env`, or frontend `.env` files) with environment variable placeholders (`${ENV_VAR:default}`).
- `@ConfigurationProperties` classes must declare bare fields without hardcoded IP, host, port, or credential initializers, and validate required properties via `@Validated` + Jakarta Bean Validation (`@NotBlank`, `@Positive`).
- Keep `project/AGENTS.md`, `project/.agents/rules/no-hardcoded-config.md`, and `project/.cursor/rules/no-hardcoded-config.mdc` in sync.
