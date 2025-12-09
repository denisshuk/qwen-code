# Testing Mandatory MCP Server Functionality

This guide explains how to safely test the mandatory MCP server functionality without affecting your original Qwen installation.

## Overview

The mandatory MCP server functionality allows you to specify that certain tools must be executed using designated MCP servers instead of the default implementations. This is particularly useful for enforcing the use of specific servers for Sequential Thinking or other specialized tools.

## Files Created

### Core Implementation:
- `packages/core/src/config/mandatoryMcpConfig.ts` - Configuration management
- `packages/core/src/services/mandatoryMcpToolRouter.ts` - Tool routing logic
- `packages/core/src/services/mandatoryMcpToolHandler.ts` - Tool call interception
- `packages/core/src/core/mandatoryMcpToolScheduler.ts` - Enhanced scheduler
- `packages/core/src/services/mandatoryMcpIntegration.ts` - Integration utilities
- `packages/core/src/tools/mcp-client.ts` - Updated MCP client with enhanced discovery
- `packages/core/src/tools/tool-registry.ts` - Updated tool registration logic
- `packages/core/src/core/coreToolScheduler.ts` - Updated core scheduler with mandatory handling

### Test Configuration:
- `test-mandatory-config.json` - Example configuration file
- `test-mandatory-mcp-functionality.js` - Test verification script
- `scripts/build-test-mandatory.js` - Isolated build script
- `packages/core/docs/mandatory-mcp-servers.md` - Full documentation

## Safe Testing Approach

### Method 1: Verification Only (Recommended First Step)
Run the test script to verify all files exist and are properly configured:

```bash
cd /home/stiv/1_dev.d/4.source_ai_agents.d/qwen-code
node test-mandatory-mcp-functionality.js
```

This will check that all required files exist without running the full system.

### Method 2: Isolated Build (Recommended for Active Testing)
Build a separate version that doesn't affect your main installation:

```bash
cd /home/stiv/1_dev.d/4.source_ai_agents.d/qwen-code
node scripts/build-test-mandatory.js
```

This creates an isolated build in the `build-test-mandatory` directory that you can experiment with freely.

### Method 3: Development Build
Build the full project with the new functionality:

```bash
cd /home/stiv/1_dev.d/4.source_ai_agents.d/qwen-code

# Install dependencies if needed
npm install

# Build the project
npm run build
```

## Configuration

The configuration file format is:

```json
{
  "description": "Configuration for mandatory MCP servers",
  "version": "1.0",
  "servers": [
    {
      "name": "sequential-thinking-mcp",
      "description": "MCP server for Sequential Thinking functionality",
      "path": "./sequential-thinking-mcp-server",
      "tools": ["sequential_thinking", "step-by-step-analysis"],
      "priority": "mandatory",
      "fallback_enabled": true,
      "config": {
        "command": "node",
        "args": ["./sequential-thinking-mcp-server/index.js"],
        "env": {},
        "timeout": 30000
      }
    }
  ],
  "rules": {
    "sequential_thinking": {
      "server": "sequential-thinking-mcp",
      "required": true,
      "fallback_tool": "builtin_sequential_thinking"
    }
  }
}
```

## Testing Sequential Thinking Functionality

To test the Sequential Thinking functionality specifically:

1. Create or locate your Sequential Thinking MCP server
2. Update the `test-mandatory-config.json` file to point to your server
3. Run Qwen with the configuration:
   ```bash
   node packages/cli/index.ts --mandatory-config=./test-mandatory-config.json
   ```
4. When you ask Qwen to perform Sequential Thinking tasks, it should route them to your designated MCP server

## Safety Measures

1. **Isolated Changes**: All code changes are contained within the existing project structure
2. **No Breaking Changes**: Original functionality remains intact and unchanged
3. **Optional Feature**: Mandatory MCP functionality is only enabled when explicitly configured
4. **Fallback Support**: Configurable fallbacks ensure system remains functional if mandatory servers fail
5. **Independent Configuration**: The feature requires explicit configuration to activate

## Rollback Plan

If you ever need to remove this functionality:

1. Delete the new files created:
   - All files in `packages/core/src/config/` starting with `mandatoryMcp`
   - All files in `packages/core/src/services/` starting with `mandatoryMcp`
   - `packages/core/src/core/mandatoryMcpToolScheduler.ts`
   - `packages/core/docs/mandatory-mcp-servers.md`

2. Revert changes to:
   - `packages/core/src/tools/tool-registry.ts`
   - `packages/core/src/tools/mcp-client.ts`
   - `packages/core/src/core/coreToolScheduler.ts`
   - `packages/core/src/index.ts`

The original Qwen system will continue functioning normally without any trace of the new functionality.

## Troubleshooting

If you encounter issues during testing:

1. **Verify file permissions**: Make sure all files are readable
2. **Check configuration formatting**: Verify JSON syntax in configuration files
3. **Build errors**: Run `npm run build` to check for compilation issues
4. **Test with minimal config**: Start with a simple configuration before adding complexity

## Next Steps

After verifying the implementation works as expected:

1. Test with your actual Sequential Thinking MCP server
2. Adjust the configuration as needed for your specific use case
3. Monitor the system for any unexpected behavior
4. Gradually expand the configuration as confidence increases

The system is designed to be safe and non-disruptive to your existing setup.