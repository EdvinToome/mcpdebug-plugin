import { IDebugAdapter } from '@debugmcp/shared';
import { IAdapterFactory, AdapterDependencies, AdapterMetadata, FactoryValidationResult } from '@debugmcp/shared';
import { DebugLanguage } from '@debugmcp/shared';
import fs from 'node:fs';
import { PhpDebugAdapter } from './php-debug-adapter.js';
import { findPhpExecutable, getPhpVersion, isXdebugLoaded } from './utils/php-utils.js';

function resolvePhpDebugAdapterPath(): string | undefined {
  const envPath = process.env.DEBUGMCP_PHP_DEBUG_ADAPTER;
  if (envPath && fs.existsSync(envPath)) {
    return envPath;
  }
  return undefined;
}

export class PhpAdapterFactory implements IAdapterFactory {
  createAdapter(dependencies: AdapterDependencies): IDebugAdapter {
    return new PhpDebugAdapter(dependencies);
  }

  getMetadata(): AdapterMetadata {
    return {
      language: DebugLanguage.PHP,
      displayName: 'PHP',
      version: '0.20.0',
      author: 'mcp-debugger team',
      description: 'Debug PHP CLI applications using Xdebug and vscode-php-debug',
      documentationUrl: 'https://github.com/xdebug/vscode-php-debug',
      minimumDebuggerVersion: '1.0.0',
      fileExtensions: ['.php', '.phtml', '.inc'],
      icon: 'data:image/svg+xml;base64,PHN2Zy8+',
    };
  }

  async validate(): Promise<FactoryValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];
    let phpPath: string | undefined;
    let phpVersion: string | undefined;
    let phpDebugAdapter: string | undefined;

    try {
      phpPath = await findPhpExecutable();
      phpVersion = await getPhpVersion(phpPath);
    } catch (error) {
      errors.push(error instanceof Error ? error.message : 'PHP executable not found');
    }

    phpDebugAdapter = resolvePhpDebugAdapterPath();
    if (!phpDebugAdapter) {
      errors.push('vscode-php-debug build not found. Set DEBUGMCP_PHP_DEBUG_ADAPTER or run the plugin bootstrap.');
    }

    if (phpPath) {
      const xdebugLoaded = await isXdebugLoaded(phpPath);
      if (!xdebugLoaded) {
        warnings.push('Xdebug is not currently loaded for this PHP binary. Session launch will fail until Xdebug is installed.');
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      details: {
        phpPath,
        phpVersion,
        phpDebugAdapter,
        platform: process.platform,
        timestamp: new Date().toISOString(),
      },
    };
  }
}
