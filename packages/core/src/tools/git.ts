/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { simpleGit, type SimpleGit } from 'simple-git';
import type { ToolInvocation, ToolResult } from './tools.js';
import { BaseDeclarativeTool, BaseToolInvocation, Kind } from './tools.js';
import type { Config } from '../config/config.js';
import { ToolErrorType } from './tool-error.js';
import { ToolNames, ToolDisplayNames } from './tool-names.js';

/**
 * Parameters for the Git tool
 */
export interface GitToolParams {
  /**
   * The git command to run (e.g., "status", "diff", "log --oneline", "add .", "commit -m \"Message\"", etc.)
   */
  command: string;

  /**
   * Optional directory to run the git command in (defaults to project root)
   */
  directory?: string;
}

class GitToolInvocation extends BaseToolInvocation<GitToolParams, ToolResult> {
  private readonly git: SimpleGit;

  constructor(
    config: Config,
    params: GitToolParams,
  ) {
    super(params);
    const workingDir = params.directory || config.getTargetDir();
    this.git = simpleGit(workingDir);
  }

  /**
   * Gets a description of the Git operation
   * @returns A string describing the Git command being run
   */
  getDescription(): string {
    return `Running Git command: ${this.params.command}`;
  }

  /**
   * Executes the Git operation with the given parameters
   * @returns Result of the Git operation
   */
  async execute(_signal: AbortSignal): Promise<ToolResult> {
    if (!this.params.command || this.params.command.trim().length === 0) {
      return {
        llmContent: 'Error: Git command cannot be empty',
        returnDisplay: 'Git command cannot be empty',
        error: {
          message: 'Git command cannot be empty',
          type: ToolErrorType.INVALID_TOOL_PARAMS,
        },
      };
    }

    try {
      // Check if in git repo (except for init)
      const isGitRepo = await this.git.checkIsRepo();
      if (!isGitRepo && this.params.command.trim().split(' ')[0] !== 'init') {
        return {
          llmContent: 'Error: Not a git repository. Initialize with \'git init\' first.',
          returnDisplay: 'Error: Not a git repository.',
          error: {
            message: 'Not a git repository',
            type: ToolErrorType.GIT_OPERATION_ERROR,
          },
        };
      }

      // Split the command into parts for proper execution
      const commandParts = this.params.command.trim().split(/\s+/);
      const cmd = commandParts[0];
      const args = commandParts.slice(1);

      let result: string;

      // Handle different git commands differently for better error handling
      switch (cmd) {
        case 'status': {
          const status = await this.git.status();
          const statusOutput = [];
          if (status.files.length === 0) {
            statusOutput.push(`On branch ${status.current}`);
            statusOutput.push('nothing to commit, working tree clean');
          } else {
            statusOutput.push(`On branch ${status.current}`);
            statusOutput.push('Changes not staged for commit:');
            for (const file of status.files) {
              statusOutput.push(`  ${file.working_dir} ${file.path}`);
            }
          }
          result = statusOutput.join('\n');
          break;
        }

        case 'diff': {
          result = await this.git.diff(args);
          break;
        }

        case 'log': {
          result = await this.git.log(args).then(log => {
            if (log.total === 0) {
              return 'No commits yet';
            }
            return log.all.map(entry =>
              `${entry.hash.substring(0, 8)} ${entry.message}`
            ).join('\n');
          });
          break;
        }

        case 'add': {
          await this.git.add(args.length > 0 ? args : ['.']);
          result = 'Files added to staging';
          break;
        }

        case 'commit': {
          if (args.includes('-m')) {
            const messageIndex = args.indexOf('-m');
            if (messageIndex !== -1 && messageIndex + 1 < args.length) {
              const commitMessage = args[messageIndex + 1];
              const commitResult = await this.git.commit(commitMessage);
              result = `Committed: ${commitResult.commit} - ${commitMessage}`;
            } else {
              result = 'No commit message provided';
            }
          } else {
            result = 'No commit message provided (use -m "message")';
          }
          break;
        }

        case 'reset': {
          await this.git.reset(args);
          result = `Reset performed with args: ${args.join(' ')}`;
          break;
        }

        case 'checkout': {
          await this.git.checkout(args);
          result = `Checked out: ${args.join(' ')}`;
          break;
        }

        case 'branch': {
          const branches = await this.git.branch(args);
          result = branches.all.join('\n');
          break;
        }

        case 'init': {
          await this.git.init(args);
          result = 'Initialized empty Git repository';
          break;
        }

        case 'pull': {
          const pullResult = await this.git.pull(args);
          result = pullResult ? `Pull result: ${pullResult.summary}` : 'Pull completed';
          break;
        }

        case 'push': {
          const pushResult = await this.git.push(args);
          result = pushResult ? `Push result: ${pushResult}` : 'Push completed';
          break;
        }

        default:
          // For other commands, try to execute them directly using raw git command
          result = await this.git.raw([cmd, ...args]);
      }

      return {
        llmContent: result || 'Command executed successfully',
        returnDisplay: `Git command executed successfully`,
      };
    } catch (error) {
      const errorMsg = `Git error: ${error instanceof Error ? error.message : String(error)}`;
      return {
        llmContent: errorMsg,
        returnDisplay: `Git operation failed`,
        error: {
          message: errorMsg,
          type: ToolErrorType.GIT_OPERATION_ERROR,
        },
      };
    }
  }
}

/**
 * Implementation of the Git tool logic
 */
export class GitTool extends BaseDeclarativeTool<GitToolParams, ToolResult> {
  static readonly Name = ToolNames.GIT;

  constructor(private config: Config) {
    super(
      GitTool.Name,
      ToolDisplayNames.GIT || 'Git',
      'Run a git command (e.g., status, diff, log, add, commit, etc.)',
      Kind.Execute,
      {
        properties: {
          command: {
            description: 'The git command to run (e.g., "status", "diff", "log --oneline", "add .", "commit -m \\"Message\\"", etc.)',
            type: 'string',
          },
          directory: {
            description: 'Optional directory to run the git command in (defaults to project root)',
            type: 'string',
          },
        },
        required: ['command'],
        type: 'object',
      },
    );
  }

  /**
   * Creates an invocation of this tool with the given parameters
   * @param params Parameters for the tool
   * @returns An invocation of this tool
   */
  createInvocation(params: GitToolParams): ToolInvocation<GitToolParams, ToolResult> {
    return new GitToolInvocation(this.config, params);
  }
}