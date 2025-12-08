# Qwen Git

Standalone Git tools inspired by Aider, works independently from Qwen Code

## Overview

Qwen Git is a standalone Git assistant that provides Git functionality similar to Aider's commands, but works as a separate tool without requiring Qwen Code. It includes:

- `git` - Run any git command (status, diff, log, add, commit, etc.)
- `git_diff` - Show git diff of changes
- `git_commit` - Commit changes with message
- `git_undo` - Undo commits

## Installation

The package can be installed globally using npm:

```bash
npm install -g /path/to/qwen-git-package
```

Or you can run it directly without installation:

```bash
node path/to/qwen-git.js [command]
```

## Usage

### Command Line Interface

```bash
# Show help
qwen-git help

# Run git status
qwen-git git:status

# Run git log
qwen-git git:log --oneline -5

# Show diff
qwen-git diff

# Commit with message
qwen-git commit:"Update main feature"

# Undo last commit
qwen-git undo:1

# Interactive mode
qwen-git
```

### Available Commands

- `git:<command>` - Execute any git command (e.g., `git:status`, `git:log --oneline`)
- `diff` - Show git diff of current changes
- `commit:<message>` - Commit changes with message
- `undo[:count]` - Undo commits (e.g., `undo:1` to undo 1 commit)
- `help` - Show help information
- `exit` - Exit the tool

## Features

- **Aider-like Git experience**: Similar commands to Aider's `/git`, `/diff`, `/commit`, `/undo`
- **Safe operations**: All commands perform safety checks
- **Interactive mode**: Run without arguments to enter interactive mode
- **Lightweight**: Standalone tool with minimal dependencies
- **Cross-platform**: Works on Linux, macOS, and Windows

## Examples

```bash
# Check git status
qwen-git git:status

# View recent commits
qwen-git git:log --oneline -5

# Show current changes
qwen-git diff

# Commit changes
qwen-git commit:"Add new feature with comprehensive functionality"

# Undo last commit
qwen-git undo:1

# Run in interactive mode
qwen-git
```

## License

Apache-2.0