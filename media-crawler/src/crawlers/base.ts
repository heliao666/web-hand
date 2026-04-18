import { CrawlerConfig, Platform } from './types.js';
import { McpBrowserService } from '../mcp/browser-service.js';
import { McpClientConfig } from '../mcp/client.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_MCP_SERVER_PATH = path.resolve(
  __dirname, '..', '..', '..', 'chrome-devtools-mcp', 'build', 'src', 'bin', 'chrome-devtools-mcp.js'
);

export abstract class BaseCrawler {
  abstract platform: Platform;
  protected config: CrawlerConfig;
  protected isLoggedIn: boolean = false;
  protected browserService: McpBrowserService;

  constructor(config: CrawlerConfig) {
    this.config = config;
    this.browserService = new McpBrowserService();
  }

  protected async initBrowser(debugPort?: number): Promise<void> {
    if (this.browserService.isConnected()) return;

    const mcpConfig = this.getMcpConfig();
    console.log(`[BaseCrawler] Connecting to chrome-devtools-mcp...`);
    console.log(`[BaseCrawler] MCP server: ${mcpConfig.serverCommand} ${mcpConfig.serverArgs?.join(' ')}`);
    await this.browserService.connect(mcpConfig);
    console.log(`[BaseCrawler] ✓ Connected to MCP browser service`);
  }

  protected getMcpConfig(): McpClientConfig {
    const serverCommand = process.env.MCP_SERVER_COMMAND || 'node';
    const serverArgsStr = process.env.MCP_SERVER_ARGS;
    let serverArgs: string[];

    if (serverArgsStr) {
      serverArgs = serverArgsStr.split(' ');
    } else {
      serverArgs = [DEFAULT_MCP_SERVER_PATH, '--no-usage-statistics', '--no-performance-crux'];

      const debugPort = this.getDebugPort();
      if (debugPort) {
        serverArgs.push('--browserUrl', `http://127.0.0.1:${debugPort}`);
        console.log(`[BaseCrawler] Connecting to Chrome on port ${debugPort}`);
      }

      console.log(`[BaseCrawler] MCP_SERVER_ARGS not set, using default: ${DEFAULT_MCP_SERVER_PATH}`);
    }

    return {
      serverCommand,
      serverArgs,
    };
  }

  protected getDebugPort(): number | undefined {
    const debugPortStr = process.env.CHROME_DEBUG_PORT;
    if (debugPortStr) {
      const port = parseInt(debugPortStr, 10);
      if (!isNaN(port)) {
        return port;
      }
    }
    return undefined;
  }

  abstract start(): Promise<void>;

  protected abstract checkLoginStatus(): Promise<boolean>;
  protected abstract login(): Promise<void>;

  protected async sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  protected async close(): Promise<void> {
    if (this.browserService.isConnected()) {
      await this.browserService.disconnect();
      console.log(`[BaseCrawler] Browser service disconnected`);
    }
  }
}
