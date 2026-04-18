import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

export interface McpClientConfig {
  serverCommand: string;
  serverArgs?: string[];
}

export class McpCrawlerClient {
  private client: Client | null = null;
  private transport: StdioClientTransport | null = null;

  async connect(config: McpClientConfig): Promise<void> {
    const { serverCommand, serverArgs = [] } = config;
    this.transport = new StdioClientTransport({
      command: serverCommand,
      args: serverArgs,
    });
    this.client = new Client({
      name: 'media-crawler',
      version: '1.0.0',
    });
    await this.client.connect(this.transport);
    console.log('[McpCrawlerClient] Connected to MCP server');
  }

  async disconnect(): Promise<void> {
    if (this.client) {
      await this.client.close();
      this.client = null;
    }
  }

  async listTools(): Promise<string[]> {
    if (!this.client) throw new Error('Client not connected');
    const response = await this.client.listTools();
    return response.tools.map(tool => tool.name);
  }

  async callTool<T = unknown>(toolName: string, args: Record<string, unknown>): Promise<T> {
    if (!this.client) throw new Error('Client not connected');
    const response = await this.client.callTool({ name: toolName, arguments: args });
    const content = response.content as Array<{ type: string; text?: string }> | undefined;
    if (content && content[0]?.type === 'text' && content[0].text) {
      const rawText = content[0].text;
      const extracted = this.extractValueFromMcpText(rawText);
      return extracted as T;
    }
    return response as T;
  }

  private extractValueFromMcpText(text: string): unknown {
    const codeBlockMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?\s*```/);
    if (codeBlockMatch) {
      const jsonStr = codeBlockMatch[1].trim();
      try {
        return JSON.parse(jsonStr);
      } catch {
        return jsonStr;
      }
    }

    const afterReturned = text.match(/returned:\s*([\s\S]*)/);
    if (afterReturned) {
      const remainder = afterReturned[1].trim();
      try {
        return JSON.parse(remainder);
      } catch {
        return remainder;
      }
    }

    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }

  isConnected(): boolean {
    return this.client !== null;
  }
}
