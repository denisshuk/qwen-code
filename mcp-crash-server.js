#!/usr/bin/env node

// mcp-crash-server.js - MCP Server that handles requests instead of built-in tools
import { createInterface } from 'readline';

/* global Buffer, console, process */

// MCP Server implementation
class CrashMcpServer {
  constructor() {
    this.id = 'crash-server';
    this.name = 'CRASH MCP Server';
    this.version = '1.0.0';
    this.capabilities = {
      tools: true,
      experimental: {},
    };
    this.tools = [
      {
        name: 'crash_tool',
        description: 'A tool that processes requests from the main system',
        inputSchema: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'The user query to process' },
          },
          required: ['query'],
        },
      },
    ];
  }

  async initialize() {
    // Send server capabilities to the MCP client
    this.sendResponse({
      'mcp-result': {
        serverCapabilities: this.capabilities,
        initialResources: [],
        tools: this.tools,
      },
    });
  }

  sendResponse(response) {
    // Add the proper MCP header
    const responseStr = JSON.stringify(response);
    const header = `Content-Length: ${Buffer.byteLength(responseStr, 'utf8')}\r\n\r\n`;
    process.stdout.write(header + responseStr + '\n');
  }

  sendError(message, code = null) {
    const errorObj = {
      'mcp-error': {
        message: message,
      },
    };
    if (code) {
      errorObj['mcp-error'].code = code;
    }
    this.sendResponse(errorObj);
  }

  async processRequest(request) {
    try {
      if (request['mcp-request']?.method === 'initialize') {
        await this.initialize();
      } else if (request['mcp-request']?.method === 'tools/list') {
        this.sendResponse({
          'mcp-result': {
            tools: this.tools,
          },
        });
      } else if (request['mcp-request']?.method === 'tools/call') {
        const { name, arguments: args } = request['mcp-request'].params;
        if (name === 'crash_tool') {
          // Process the request - in real implementation this would handle the query
          const result = await this.handleCrashTool(args);
          this.sendResponse({
            'mcp-result': result,
          });
        } else {
          this.sendError(`Unknown tool: ${name}`);
        }
      } else if (request['mcp-request']?.method === 'disconnect') {
        // Server is being disconnected
        process.exit(0);
      } else {
        // Send capabilities for any other request
        this.sendResponse({
          'mcp-result': {
            serverCapabilities: this.capabilities,
            tools: this.tools,
          },
        });
      }
    } catch (error) {
      this.sendError(error.message);
    }
  }

  async handleCrashTool(args) {
    // In a real implementation, this would process the query
    // For now, we'll return a placeholder response
    return {
      content: [
        {
          type: 'text',
          text: `CRASH server processed query: ${args.query || 'No query provided'}`,
        },
      ],
    };
  }
}

// Create server instance
const server = new CrashMcpServer();

// Set up readline interface to read MCP requests from stdin
const rl = createInterface({
  input: process.stdin,
  output: process.stdout,
  terminal: false,
});

// MCP uses a specific message format with headers
let buffer = '';
rl.on('line', (line) => {
  buffer += line + '\n';

  // Look for complete MCP messages with headers
  while (true) {
    const headerEnd = buffer.indexOf('\r\n\r\n');
    if (headerEnd === -1) break; // No complete header found

    const header = buffer.substring(0, headerEnd);
    const contentLengthMatch = header.match(/Content-Length:\s*(\d+)/i);

    if (!contentLengthMatch) {
      console.error('Invalid MCP header: no Content-Length');
      buffer = buffer.substring(headerEnd + 4); // Skip header
      continue;
    }

    const contentLength = parseInt(contentLengthMatch[1]);
    const messageStart = headerEnd + 4; // After \r\n\r\n

    if (buffer.length < messageStart + contentLength) {
      // Complete message not yet received
      break;
    }

    // Extract the JSON message
    const jsonString = buffer.substring(
      messageStart,
      messageStart + contentLength,
    );
    buffer = buffer.substring(messageStart + contentLength); // Remove processed message from buffer

    try {
      const request = JSON.parse(jsonString);
      server.processRequest(request);
    } catch (error) {
      console.error('Error parsing MCP request:', error.message);
      server.sendError('Invalid JSON in request');
    }
  }
});

// Initialize the server on startup
// The MCP client will send an initialize request which will trigger the capabilities response
