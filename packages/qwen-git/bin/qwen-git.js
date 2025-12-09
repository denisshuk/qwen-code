#!/usr/bin/env node

/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Standalone Qwen Git Binary
 * Provides Git functionality inspired by Aider
 */

// Node.js built-in modules
import { spawnSync } from 'child_process';

// Simple Git library
import { simpleGit } from 'simple-git';

// Define globals for Node.js environment
global.process = process;
global.console = console;

// Define __dirname in ES module scope
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Get the command-line arguments (skip 'node' and script path)
const args = process.argv.slice(2);

/**
 * Class representing the standalone Qwen Git functionality
 */
class QwenGit {
  constructor(workingDir = process.cwd()) {
    this.workingDir = workingDir;
    this.git = simpleGit(workingDir);
  }

  /**
   * Execute a git command
   * @param {Object} params - Parameters for the command
   * @param {string} params.command - The git command to run
   * @returns {Object} - Execution result
   */
  async executeGitCommand(params) {
    const command = params.command || '';
    if (!command) {
      return {
        llmContent: 'Error: Command cannot be empty',
        returnDisplay: 'Missing command',
        error: { message: 'Command cannot be empty', type: 'INVALID_INPUT' }
      };
    }
    
    // Check if git repo exists (except for init)
    if (command.split(' ')[0] !== 'init') {
      const isRepo = await this.git.checkIsRepo();
      if (!isRepo) {
        return {
          llmContent: 'Error: Not a git repository. Initialize with \'git init\' first.',
          returnDisplay: 'Not a git repository.',
          error: { message: 'Not a git repository', type: 'GIT_OPERATION_ERROR' }
        };
      }
    }
    
    try {
      const commandParts = command.trim().split(/\s+/);
      const cmd = commandParts[0];
      const cmdArgs = commandParts.slice(1);
      
      let result;
      
      switch (cmd) {
        case 'status':
          const status = await this.git.status();
          if (status.files.length === 0) {
            result = `On branch ${status.current}\\nnothing to commit, working tree clean`;
          } else {
            const statusLines = [`On branch ${status.current}`, 'Changes not staged for commit:'];
            for (const file of status.files) {
              statusLines.push(`  ${file.working_dir} ${file.path}`);
            }
            result = statusLines.join('\\n');
          }
          break;
          
        case 'diff':
          result = await this.git.diff(cmdArgs);
          break;
          
        case 'log':
          const logArgs = [...cmdArgs, '--oneline'];
          const logResult = await this.git.log(logArgs);
          result = logResult.all.map(entry => 
            `${entry.hash.substring(0, 8)} ${entry.message}`
          ).join('\\n');
          break;
          
        case 'add':
          await this.git.add(cmdArgs.length > 0 ? cmdArgs : ['.']);
          result = 'Files added to staging area';
          break;
          
        case 'commit':
          if (cmdArgs.includes('-m')) {
            const messageIdx = cmdArgs.indexOf('-m');
            if (messageIdx !== -1 && messageIdx + 1 < cmdArgs.length) {
              const message = cmdArgs[messageIdx + 1];
              const commitResult = await this.git.commit(message);
              result = `Committed: ${commitResult.commit} - ${message}`;
            } else {
              result = 'No commit message provided after -m flag';
            }
          } else {
            result = 'Provide a commit message with -m "message"';
          }
          break;
          
        case 'reset':
          await this.git.reset(cmdArgs);
          result = `Reset performed with: ${cmdArgs.join(' ')}`;
          break;
          
        case 'checkout':
          await this.git.checkout(cmdArgs);
          result = `Checkout performed: ${cmdArgs.join(' ')}`;
          break;
          
        case 'branch':
          const branches = await this.git.branch(cmdArgs);
          result = branches.all.join('\\n');
          break;
          
        case 'init':
          await this.git.init(cmdArgs);
          result = 'Initialized empty Git repository';
          break;
          
        case 'pull':
          const pullResult = await this.git.pull(cmdArgs);
          result = pullResult ? `Pull result: ${pullResult.summary}` : 'Pull completed';
          break;
          
        case 'push':
          const pushResult = await this.git.push(cmdArgs);
          result = pushResult ? `Push result: ${pushResult}` : 'Push completed';
          break;
          
        default:
          // Try raw command for other git operations
          result = await this.git.raw([cmd, ...cmdArgs]);
      }
      
      return {
        llmContent: result || 'Command executed successfully',
        returnDisplay: 'Git command executed successfully'
      };
    } catch (error) {
      return {
        llmContent: `Git error: ${error.message}`,
        returnDisplay: 'Git operation failed',
        error: { message: error.message, type: 'GIT_OPERATION_ERROR' }
      };
    }
  }

  /**
   * Execute git diff
   * @param {Object} params - Parameters for the diff command
   * @returns {Object} - Execution result
   */
  async executeDiff(params) {
    try {
      const result = await this.git.diff();
      if (!result) {
        return {
          llmContent: 'No changes to display.',
          returnDisplay: 'No changes in working directory.'
        };
      }
      return {
        llmContent: result,
        returnDisplay: `Git diff generated (${result.split('\\n').length} lines)`
      };
    } catch (error) {
      return {
        llmContent: `Git diff error: ${error.message}`,
        returnDisplay: 'Git diff failed',
        error: { message: error.message, type: 'GIT_OPERATION_ERROR' }
      };
    }
  }

  /**
   * Execute git commit
   * @param {Object} params - Parameters for the commit command
   * @param {string} params.message - Commit message
   * @returns {Object} - Execution result
   */
  async executeCommit(params) {
    const message = params.message;
    if (!message) {
      return {
        llmContent: 'Error: Commit message cannot be empty',
        returnDisplay: 'Commit message required',
        error: { message: 'Commit message cannot be empty', type: 'INVALID_INPUT' }
      };
    }
    
    try {
      // Check if there are changes to commit
      const status = await this.git.status();
      if (status.files.length === 0) {
        return {
          llmContent: 'No changes to commit.',
          returnDisplay: 'No changes to commit.'
        };
      }
      
      // Add all changes if requested
      if (params.all) {
        await this.git.add('.');
      }
      
      const result = await this.git.commit(message);
      return {
        llmContent: `Successfully committed: ${result.commit}\\nMessage: ${message}`,
        returnDisplay: `Committed: ${result.commit.substring(0, 8)}`
      };
    } catch (error) {
      return {
        llmContent: `Git commit error: ${error.message}`,
        returnDisplay: 'Git commit failed',
        error: { message: error.message, type: 'GIT_OPERATION_ERROR' }
      };
    }
  }

  /**
   * Execute git undo
   * @param {Object} params - Parameters for the undo command
   * @param {number} params.count - Number of commits to undo (default: 1)
   * @returns {Object} - Execution result
   */
  async executeUndo(params) {
    const count = params.count || 1;
    
    try {
      // Check if there are commits available
      const log = await this.git.log(['--oneline', `-n${count + 5}`]); // Get more commits than needed
      
      if (log.total === 0) {
        return {
          llmContent: 'No commits available to undo.',
          returnDisplay: 'No commits to undo.'
        };
      }
      
      if (count > log.total) {
        return {
          llmContent: `Cannot undo ${count} commit(s). Only ${log.total} commit(s) available.`,
          returnDisplay: `Insufficient commits to undo.`
        };
      }
      
      // Get the commits that will be undone for information
      const commitsToUndo = log.all.slice(0, count);
      
      // Perform the undo operation (hard reset by default)
      await this.git.reset(['--hard', `HEAD~${count}`]);
      
      const commitInfo = commitsToUndo.map(c => 
        `${c.hash.substring(0, 8)} ${c.message}`
      ).join('\\n  ');
      
      return {
        llmContent: `Successfully undid ${count} commit(s).\\nUndone commits:\\n  ${commitInfo}`,
        returnDisplay: `Undid ${count} commit(s)`
      };
    } catch (error) {
      return {
        llmContent: `Git undo error: ${error.message}`,
        returnDisplay: 'Git undo failed',
        error: { message: error.message, type: 'GIT_OPERATION_ERROR' }
      };
    }
  }
}

/**
 * Show help information
 */
function showHelp() {
  console.log(`
Qwen Git - Standalone Git assistant

Usage:
  qwen-git [command]

Commands:
  git:<command>     Run git command (e.g., git:status, git:log --oneline)
  diff              Show git diff
  commit:<message>  Commit with message
  undo[:count]      Undo commits (e.g., undo:1, undo:2)
  help              Show this help

Examples:
  qwen-git git:status
  qwen-git diff
  qwen-git commit:Update main feature
  qwen-git undo:1

Run without arguments for interactive mode.
  `.trim());
}

/**
 * Run interactive mode
 */
async function runInteractiveMode(qwenGit) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  console.log('Welcome to Qwen Git interactive mode!');
  console.log('Type "help" for commands, "exit" to quit.\\n');

  for await (const line of rl) {
    const input = line.trim();
    
    if (input === 'exit' || input === 'quit') {
      console.log('Goodbye!');
      rl.close();
      return;
    }
    
    if (input === 'help') {
      showHelp();
      continue;
    }
    
    if (!input) continue;

    // Parse commands similar to the non-interactive mode
    let result;
    if (input.startsWith('git:')) {
      result = await qwenGit.executeGitCommand({ command: input.substring(4) });
    } else if (input === 'diff') {
      result = await qwenGit.executeDiff({});
    } else if (input.startsWith('commit:')) {
      const message = input.substring(7);
      result = await qwenGit.executeCommit({ message, all: true });
    } else if (input.startsWith('undo')) {
      let count = 1;
      if (input.includes(':')) {
        const countStr = input.split(':')[1];
        count = parseInt(countStr) || 1;
      }
      result = await qwenGit.executeUndo({ count });
    } else {
      console.log('Unknown command. Type "help" for available commands.\\n');
      continue;
    }
    
    console.log(result.llmContent + '\\n');
  }
}

// Main execution
async function main() {
  if (args.length === 0) {
    // Interactive mode
    console.log('Qwen Git - Interactive Mode');
    console.log('Type "help" for available commands or "exit" to quit\\n');
    
    const qwenGit = new QwenGit();
    await runInteractiveMode(qwenGit);
    return;
  }

  const command = args[0];
  const qwenGit = new QwenGit();

  try {
    if (command === 'help' || command === '--help') {
      showHelp();
      return;
    }
    
    let result;
    
    if (command.startsWith('git:')) {
      const gitCommand = command.substring(4);
      result = await qwenGit.executeGitCommand({ command: gitCommand });
    } else if (command === 'diff') {
      result = await qwenGit.executeDiff({});
    } else if (command.startsWith('commit:')) {
      const message = command.substring(7);
      result = await qwenGit.executeCommit({ message, all: true });
    } else if (command.startsWith('undo')) {
      let count = 1;
      if (command.includes(':')) {
        const countStr = command.split(':')[1];
        count = parseInt(countStr) || 1;
      }
      result = await qwenGit.executeUndo({ count });
    } else {
      console.log(`Unknown command: ${command}. Use 'qwen-git help' for available commands.`);
      return;
    }
    
    if (result.llmContent) {
      console.log(result.llmContent);
    } else {
      console.log('Command executed successfully');
    }
    
    if (result.error) {
      process.exit(1);
    }
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

// Run the application 
main().catch(err => {
  console.error('Fatal error:', err.message);
  process.exit(1);
});