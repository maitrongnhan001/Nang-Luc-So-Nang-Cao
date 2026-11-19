---
trigger: always_on
description: Prohibit duplicate, backup, or numbered-copy source files (e.g., * 2.java, * copy.*) in project/
---

# No Duplicate or Numbered-Copy Source Files Rule

Mirror of `project/AGENTS.md` Section 12.

- **Never create duplicate, backup, or numbered-copy files:** Do NOT create files with numeric or copy suffixes (e.g., `AuthController 2.java`, `App copy.tsx`, `*.bak`, `*.orig`, `*_old.*`, or filenames containing ` 2`, ` 3`, ` copy`) anywhere in `project/`.
- **Edit canonical files in-place:** Always modify the existing source/config file directly and rely on Git for version history (the only exception for creating new versioned files is Flyway SQL migrations under Section 10).
- **Clean up OS/iCloud conflict duplicates immediately:** If macOS Finder/iCloud sync produces conflict copies (such as `* 2.java`) in source trees (`project/backend/src/`, `project/frontend/src/`, etc.), verify they are duplicates and delete them before building or committing—duplicate `.java` classes break Maven compilation.
- **Keep `project/AGENTS.md`, `project/.agents/rules/no-duplicate-files.md`, and `project/.cursor/rules/no-duplicate-files.mdc` in sync.**
