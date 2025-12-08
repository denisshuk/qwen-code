# Git Integration in Qwen Code

This document describes the Git functionality implemented in Qwen Code, inspired by Aider's Git features.

## Overview

Qwen Code now includes Git integration tools that provide similar functionality to Aider's Git commands. The following tools are available:

## Available Git Tools

### 1. Git Tool (`git`)
- **Name**: `git`
- **Description**: Run any git command (e.g., status, diff, log, add, commit, etc.)
- **Parameters**:
  - `command` (required): The git command to run (e.g., "status", "diff", "log --oneline", "add .", "commit -m \"Message\"", etc.)
  - `directory` (optional): Directory to run the git command in (defaults to project root)

**Examples**:
- `git status`
- `git diff`
- `git log --oneline -5`
- `git add .`
- `git commit -m "Update feature"`

### 2. Git Diff Tool (`git_diff`)
- **Name**: `git_diff`
- **Description**: Show the diff of changes since the last commit or for specific files
- **Parameters**:
  - `file` (optional): Specific file path to show diff for
  - `commit` (optional): Specific commit hash to compare against
  - `compact` (optional): Show compact summary (default: false)

**Examples**:
- Shows all current changes: `git_diff`
- Shows changes for a specific file: `git_diff { "file": "src/main.ts" }`
- Shows changes compared to a specific commit: `git_diff { "commit": "abc123" }`

### 3. Git Commit Tool (`git_commit`)
- **Name**: `git_commit`
- **Description**: Commit changes to the git repository with a message
- **Parameters**:
  - `message` (required): Commit message
  - `files` (optional): Array of specific files to commit
  - `all` (optional): Add all changed files before committing (default: false)
  - `noVerify` (optional): Skip pre-commit hooks (default: false)

**Examples**:
- `git_commit { "message": "Add new feature" }`
- `git_commit { "message": "Fix bug", "all": true }`
- `git_commit { "message": "Update docs", "files": ["README.md", "docs/guide.md"] }`

### 4. Git Undo Tool (`git_undo`)
- **Name**: `git_undo`
- **Description**: Undo git commits (by default, undoes the last commit with a hard reset)
- **Parameters**:
  - `count` (optional): Number of commits to undo (default: 1)
  - `soft` (optional): Perform soft reset (keep changes in working directory) (default: false)
  - `dryRun` (optional): Show what would be undone without actually doing it (default: false)

**Examples**:
- Undo last commit: `git_undo`
- Undo last 3 commits: `git_undo { "count": 3 }`
- Soft reset to keep changes: `git_undo { "soft": true }`
- Preview what would be undone: `git_undo { "dryRun": true }`

## Comparison with Aider Features

| Aider Command | Qwen Code Equivalent | Status |
|---------------|---------------------|---------|
| `/diff` | `git_diff` | ✅ Implemented |
| `/undo` | `git_undo` | ✅ Implemented |
| `/commit` | `git_commit` | ✅ Implemented |
| `/git` | `git` | ✅ Implemented |
| Auto-commit changes | Not implemented yet | ⏳ Planned |
| Git-aware file operations | Available via git tools | ✅ Available |

## Usage Examples

### Checking Git Status
```json
{
  "name": "git",
  "arguments": "{\"command\":\"status\"}"
}
```

### Viewing Changes
```json
{
  "name": "git_diff",
  "arguments": "{}"
}
```

### Committing Changes
```json
{
  "name": "git_commit",
  "arguments": "{\"message\":\"Add new functionality\",\"all\":true}"
}
```

### Undoing Commits
```json
{
  "name": "git_undo",
  "arguments": "{\"count\":1,\"soft\":false}"
}
```

## Features

- **Safe operations**: All git tools check for repository validity before executing commands
- **Path validation**: Tools validate that file paths are within the workspace
- **Error handling**: Comprehensive error handling with informative messages
- **Dry-run capability**: Preview operations before executing them (for undo)
- **Flexible commit options**: Option to commit all files, specific files, or staged files only

## Limitations

- Auto-commit functionality (like Aider's automatic commits after changes) is not yet implemented
- Some Aider-specific features like commit message generation using LLMs are not yet implemented
- Integration with Git hooks and more advanced Git workflows are still being developed

## Future Enhancements

- Git hooks integration
- Automatic commit message generation using LLMs
- Branch management tools
- Git stash functionality
- Integration with gitignore/qwenignore for safer operations