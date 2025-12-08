/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { simpleGit, type SimpleGit, type DefaultLogFields } from 'simple-git';
import type { ToolInvocation, ToolResult } from './tools.js';
import { BaseDeclarativeTool, BaseToolInvocation, Kind } from './tools.js';
import type { Config } from '../config/config.js';
import { ToolErrorType } from './tool-error.js';
import { ToolNames } from './tool-names.js';

/**
 * Parameters for the Git tool
 */
export interface GitToolParams {
  /**
   * The git command to run (e.g., "status", "diff", "log --oneline", etc.)
   */
  command: string;

  /**
   * Whether to run the command in the project root (default) or in a specific directory
   */
  directory?: string;
}

class GitToolInvocation extends BaseToolInvocation<GitToolParams, ToolResult> {
  private readonly git: SimpleGit;

  constructor(
    private readonly config: Config,
    params: GitToolParams,
  ) {
    super(params);
    const workingDir = params.directory || config.getTargetDir();
    this.git = simpleGit(workingDir);
    // Use the config property to prevent TypeScript unused property warning
    void this.config;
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
    try {
      // Split the command into parts for proper execution
      const commandParts = this.params.command.trim().split(/\s+/);
      const command = commandParts[0];
      const args = commandParts.slice(1);

      // Ensure Git is initialized in the target directory
      const isGitRepo = await this.git.checkIsRepo();
      
      if (!isGitRepo && command !== 'init') {
        return {
          llmContent: `Error: Not a git repository. Initialize with 'git init' first.`,
          returnDisplay: `Error: Not a git repository. Initialize with 'git init' first.`,
          error: {
            message: 'Not a git repository',
            type: ToolErrorType.GIT_OPERATION_ERROR,
          },
        };
      }

      let result: string;
      
      // Handle different git commands differently for better error handling
      switch (command) {
        case 'status':
          result = await this.git.status().then(status => {
            const output = [];
            if (status.files.length === 0) {
              output.push('On branch ' + status.current);
              output.push('nothing to commit, working tree clean');
            } else {
              output.push('On branch ' + status.current);
              output.push('Changes not staged for commit:');
              for (const file of status.files) {
                output.push(`  ${file.working_dir} ${file.path}`);
              }
            }
            return output.join('\n');
          });
          break;
          
        case 'diff':
          result = await this.git.diff(args);
          break;
          
        case 'log':
          // For log command, we need to pass the arguments correctly
          if (args.length > 0) {
            // If there are arguments, pass them as options to git log
            // For complex log commands, we'll use raw command
            result = await this.git.raw(['log', ...args]);
          } else {
            // Default: show last 10 commits with oneline format
            result = await this.git.log(['--oneline', '-10']).then(log => {
              if (log.total === 0) {
                return 'No commits yet';
              }
              return log.all.map((entry: DefaultLogFields) =>
                `${entry.hash.substring(0, 8)} ${entry.message}`
              ).join('\n');
            });
          }
          break;
          
        case 'init':
          await this.git.init(args);
          result = 'Initialized empty Git repository';
          break;
          
        case 'add':
          await this.git.add(args.length > 0 ? args : '.');
          result = 'Files added to staging area';
          break;
          
        case 'commit':
          if (args.includes('-m')) {
            // Extract the commit message
            const messageIndex = args.indexOf('-m');
            if (messageIndex !== -1 && messageIndex + 1 < args.length) {
              const commitMessage = args[messageIndex + 1];
              await this.git.commit(commitMessage);
              result = `Committed changes: ${commitMessage}`;
            } else {
              result = 'No commit message provided';
            }
          } else {
            // For commits without message, we might want to provide a default
            await this.git.commit('Auto-commit from Qwen Code');
            result = 'Committed changes with default message';
          }
          break;
          
        case 'checkout':
          await this.git.checkout(args);
          result = `Checked out: ${args.join(' ')}`;
          break;
          
        case 'branch':
          const branches = await this.git.branch(args);
          result = branches.all.join('\n');
          break;
          
        case 'pull':
          result = await this.git.pull(args).then(res => 
            res ? `Pulled changes\nSummary: ${res.summary}` : 'Pulled changes'
          );
          break;
          
        case 'push':
          result = await this.git.push(args).then(res => 
            res ? `Pushed changes\nSummary: ${res}` : 'Pushed changes'
          );
          break;
          
        default:
          // For any other git commands, use raw command execution
          result = await this.git.raw([command, ...args]);
          break;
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
      'Git',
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
   * Validates the parameters for the tool
   * @param params Parameters to validate
   * @returns An error message string if invalid, null otherwise
   */
  protected override validateToolParamValues(
    params: GitToolParams,
  ): string | null {
    if (!params.command || params.command.trim().length === 0) {
      return 'Git command cannot be empty';
    }

    // Validate that the directory is within workspace if provided
    if (params.directory) {
      const workspaceContext = this.config.getWorkspaceContext();
      if (!workspaceContext.isPathWithinWorkspace(params.directory)) {
        const directories = workspaceContext.getDirectories();
        return `Directory must be within one of the workspace directories: ${directories.join(', ')}`;
      }
    }

    return null;
  }

  protected createInvocation(
    params: GitToolParams,
  ): ToolInvocation<GitToolParams, ToolResult> {
    return new GitToolInvocation(this.config, params);
  }
}

// Add the Git display name constant to match the tool name
export const GitDisplayNames = {
  GIT: 'Git',
} as const;