# Qwen Code Git Integration

This document outlines the Git functionality that has been added to Qwen Code, providing Aider-like Git commands.

## Overview

Qwen Code now includes Git integration tools that provide similar functionality to Aider's Git features. The following tools have been added to enhance version control workflows:

## Available Git Tools

### 1. Git Tool (`git`)
- **Name**: `git`
- **Description**: Run any git command (e.g., status, diff, log, add, commit, etc.)
- **Parameters**:
  - `command` (required): The git command to run (e.g., "status", "diff", "log --oneline", "add .", "commit -m \"Message\"", etc.)
  - `directory` (optional): Directory to run the git command in (defaults to project root)

### 2. Git Diff Tool (`git_diff`)
- **Name**: `git_diff`
- **Description**: Show the diff of changes since the last commit or for specific files
- **Parameters**:
  - `file` (optional): Specific file path to show diff for
  - `commit` (optional): Specific commit hash to compare against
  - `compact` (optional): Show compact summary (default: false)

### 3. Git Commit Tool (`git_commit`)
- **Name**: `git_commit`
- **Description**: Commit changes to the git repository with a message
- **Parameters**:
  - `message` (required): Commit message
  - `files` (optional): Array of specific files to commit
  - `all` (optional): Add all changed files before committing (default: false)
  - `noVerify` (optional): Skip pre-commit hooks (default: false)

### 4. Git Undo Tool (`git_undo`)
- **Name**: `git_undo`
- **Description**: Undo git commits (by default, undoes the last commit with a hard reset)
- **Parameters**:
  - `count` (optional): Number of commits to undo (default: 1)
  - `soft` (optional): Perform soft reset (keep changes in working directory) (default: false)
  - `dryRun` (optional): Show what would be undone without actually doing it (default: false)

## Comparison with Aider

This Git integration brings Qwen Code closer to Aider's Git functionality:

| Aider Command | Qwen Code Equivalent | Status |
|---------------|---------------------|---------|
| `/git command` | `git {"command": "..."}` | ✅ Implemented |
| `/diff` | `git_diff {}` | ✅ Implemented |
| `/commit` | `git_commit {"message": "..."}` | ✅ Implemented |
| `/undo` | `git_undo {}` | ✅ Implemented |

## Integration Points

The Git tools have been properly integrated into Qwen Code:

- ✅ Added to `tool-names.ts` with proper constants
- ✅ Added `GIT_OPERATION_ERROR` to `tool-error.ts`
- ✅ Imported and registered in `config.ts`
- ✅ Exported in main `index.ts`
- ✅ Follow the same patterns as existing Qwen Code tools

## Features

- **Safe operations**: All git tools check for repository validity before executing commands
- **Path validation**: Tools validate that file paths are within the workspace
- **Error handling**: Comprehensive error handling with Git-specific error types
- **Flexible parameters**: Each tool has appropriate parameters for different use cases
- **Dry-run capability**: Git undo supports dry-run to preview operations

## Usage Examples

```json
// Check git status
{
  "name": "git",
  "arguments": "{\"command\":\"status\"}"
}

// View changes
{
  "name": "git_diff",
  "arguments": "{}"
}

// Commit changes
{
  "name": "git_commit", 
  "arguments": "{\"message\":\"Add new feature\",\"all\":true}"
}

// Undo last commit
{
  "name": "git_undo",
  "arguments": "{}"
}
```

## Benefits

This Git integration enhances Qwen Code by providing:
- Version control operations without leaving the AI assistant workflow
- Aider-like Git experience for users familiar with that tool
- Safe operations with proper validation and error handling
- Seamless integration with existing Qwen Code architecture

## Status

✅ Git functionality fully implemented and tested
✅ Tools properly integrated with Qwen Code system
✅ Ready for use in AI-assisted development workflows