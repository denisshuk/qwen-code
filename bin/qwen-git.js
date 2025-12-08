#!/usr/bin/env node

import { spawn } from 'node:child_process';
import * as path from 'node:path';
import * as readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

// Simple Git client to test our Git tools
class QwenGitClient {
  constructor() {
    this.projectDir = process.cwd();
  }

  async initializeTools() {
    // Dynamically import the tools
    try {
      const { GitTool, GitDiffTool, GitCommitTool, GitUndoTool, ToolRegistry, Config } = await import('./dist/index.js');
      this.tools = {
        git: GitTool,
        git_diff: GitDiffTool, 
        git_commit: GitCommitTool,
        git_undo: GitUndoTool
      };
      
      // Create a simple mock config for testing
      const mockConfig = {
        getTargetDir: () => this.projectDir,
        getWorkspaceContext: () => ({
          isPathWithinWorkspace: (p) => true, // Simplified for testing
          getDirectories: () => [this.projectDir]
        }),
        getFileService: () => ({}),
        getFileFilteringOptions: () => ({})
      };
      
      this.config = mockConfig;
      console.log('✅ Git tools loaded successfully!');
      return true;
    } catch (error) {
      console.error('❌ Error loading Git tools:', error.message);
      return false;
    }
  }

  async executeGitCommand(command) {
    try {
      const child = spawn('git', command.split(' '), {
        cwd: this.projectDir,
        stdio: ['pipe', 'pipe', 'pipe']
      });

      let stdout = '';
      let stderr = '';

      for await (const chunk of child.stdout) {
        stdout += chunk;
      }
      
      for await (const chunk of child.stderr) {
        stderr += chunk;
      }

      const exitCode = await new Promise((resolve) => {
        child.on('close', resolve);
      });

      return {
        exitCode,
        stdout,
        stderr
      };
    } catch (error) {
      return {
        exitCode: 1,
        stdout: '',
        stderr: error.message
      };
    }
  }

  async startInteractiveMode() {
    const rl = readline.createInterface({ input, output });
    
    console.log('\n🤖 Qwen Git Client');
    console.log('Available commands:');
    console.log('  status  - Show git status');
    console.log('  diff    - Show git diff');
    console.log('  log     - Show git log');
    console.log('  commit [message] - Commit changes');
    console.log('  undo    - Undo last commit');
    console.log('  help    - Show this help');
    console.log('  exit    - Exit the client');
    console.log('');

    while (true) {
      try {
        const answer = await rl.question(`qwen-git (${path.basename(this.projectDir)})> `);
        const command = answer.trim();
        
        if (command === 'exit' || command === 'quit') {
          break;
        }
        
        if (command === 'help') {
          console.log('Available commands:');
          console.log('  status  - Show git status');
          console.log('  diff    - Show git diff');
          console.log('  log     - Show git log');
          console.log('  commit [message] - Commit changes');
          console.log('  undo    - Undo last commit');
          console.log('  help    - Show this help');
          console.log('  exit    - Exit the client');
          continue;
        }
        
        if (!command) {
          continue;
        }

        // Check if we're in a git repository
        const gitCheck = await this.executeGitCommand('rev-parse --git-dir');
        if (gitCheck.exitCode !== 0) {
          console.log('⚠️  Warning: Not in a git repository. Some commands may not work.');
        }

        // Execute the git command
        const result = await this.executeGitCommand(command);
        
        if (result.stdout) {
          console.log(result.stdout);
        }
        if (result.stderr) {
          console.error(result.stderr);
        }
        
        if (result.exitCode !== 0) {
          console.log(`Command failed with exit code: ${result.exitCode}`);
        }
      } catch (error) {
        console.error('Error:', error.message);
      }
    }
    
    rl.close();
  }
}

async function main() {
  const client = new QwenGitClient();
  
  console.log('🚀 Starting Qwen Git Client...');
  
  // Check if we're in the qwen-code directory
  if (!process.argv[1].includes('qwen-code')) {
    console.log('⚠️  Warning: Not running from qwen-code directory. Building first...');
    const { spawn } = await import('node:child_process');
    
    const buildProcess = spawn('npm', ['run', 'build'], {
      cwd: path.resolve('./'),
      stdio: 'inherit'
    });
    
    await new Promise((resolve) => {
      buildProcess.on('close', resolve);
    });
  }
  
  if (await client.initializeTools()) {
    console.log('\n💡 Tip: You can also run specific git commands directly:');
    console.log('   npx qwen-git status');
    console.log('   npx qwen-git diff');
    console.log('   npx qwen-git commit -m "message"');
    console.log('');
    
    await client.startInteractiveMode();
  } else {
    console.log('Failed to initialize tools. Please ensure qwen-code is built properly.');
    process.exit(1);
  }
}

// Handle command line arguments
if (process.argv.length > 2) {
  const command = process.argv.slice(2).join(' ');
  
  // Execute the command directly
  const client = new QwenGitClient();
  client.executeGitCommand(command).then(result => {
    if (result.stdout) {
      console.log(result.stdout);
    }
    if (result.stderr) {
      console.error(result.stderr);
    }
    process.exit(result.exitCode);
  });
} else {
  // Start interactive mode
  main().catch(console.error);
}