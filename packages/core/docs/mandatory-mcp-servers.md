# Mandatory MCP Server Configuration

This document describes the functionality that allows you to configure specific MCP (Model Context Protocol) servers as mandatory for certain tools. This ensures that when those tools are invoked, they will always use the designated MCP servers instead of any default functionality.

## Configuration File Format

The mandatory MCP server configuration uses a JSON file format. By default, the system looks for `mandatory-mcp-servers.json`.

Example configuration:
```json
{
  "description": "Configuration for mandatory MCP servers that must be used for specific tools/functions",
  "version": "1.0",
  "servers": [
    {
      "name": "sequential-thinking-mcp",
      "description": "MCP server that provides Sequential Thinking functionality",
      "path": "./sequential-thinking-mcp-server",
      "tools": ["sequential_thinking", "sequential-reasoning", "step-by-step-analysis"],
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
      "fallback_tool": "builtin_replacement_tool"
    }
  }
}
```

## Properties Explained

- `description`: A description of the configuration
- `version`: Version of the configuration format
- `servers`: Array of MCP servers that can be designated as mandatory
  - `name`: The unique identifier for the server
  - `description`: Description of the server
  - `path`: Path to the server implementation (if applicable)
  - `tools`: Array of tool names that this server provides
  - `priority`: Must be "mandatory" for servers that should override defaults
  - `fallback_enabled`: Whether to fall back to built-in tools if the mandatory server fails
  - `config`: Standard MCP server configuration object
- `rules`: Mapping of tools to mandatory servers
  - Key: Tool name that requires mandatory routing
  - `server`: Name of the server that should handle this tool
  - `required`: Whether this tool is required to use the specified server
  - `fallback_tool`: Built-in tool to use if the mandatory server fails (optional)

## Initialization

To enable mandatory MCP server functionality, call the initialization function:

```javascript
import { initializeMandatoryMcpSupport } from '@qwen/core';

await initializeMandatoryMcpSupport(config);
```

This should be done during the configuration initialization process, before tool scheduling begins.

## Sequential Thinking Support

The system specifically recognizes Sequential Thinking tools:
- `sequential_thinking`
- `sequential-reasoning`
- `step-by-step-analysis`
- `mcp-sequential-thinking`

When these tools are invoked and the configuration specifies a mandatory server for them, they will automatically route to the designated MCP server.

## Fallback Behavior

When `fallback_enabled` is set to true for a mandatory server:
1. If the mandatory server call succeeds, the result is returned normally
2. If the mandatory server call fails, the system will attempt to use the fallback tool specified in the `fallback_tool` property
3. If no fallback tool is specified or the fallback also fails, an error is raised

## Integration Points

The mandatory MCP server functionality integrates with:
- Tool scheduling and execution (CoreToolScheduler)
- Tool registry (ensures proper tool prioritization)
- MCP client management (McpClient)
- Configuration system (Config)

The system automatically detects when a tool should be routed to a mandatory server and enforces the routing accordingly.