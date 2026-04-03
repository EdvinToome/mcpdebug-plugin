import { EventEmitter } from 'events';
import fs from 'node:fs';
import path from 'node:path';
import type { DebugProtocol } from '@vscode/debugprotocol';
import {
  AdapterCapabilities,
  AdapterCommand,
  AdapterConfig,
  AdapterDependencies,
  AdapterError,
  AdapterErrorCode,
  AdapterState,
  DebugFeature,
  DependencyInfo,
  FeatureRequirement,
  GenericLaunchConfig,
  IDebugAdapter,
  LanguageSpecificLaunchConfig,
  ValidationResult,
  ValidationWarning,
} from '@debugmcp/shared';
import { DebugLanguage } from '@debugmcp/shared';
import { findPhpExecutable, getPhpVersion, isXdebugLoaded } from './utils/php-utils.js';

interface PhpLaunchConfig extends LanguageSpecificLaunchConfig {
  type: string;
  request: 'launch';
  name: string;
  hostname: string;
  port: number;
  stopOnEntry?: boolean;
  program?: string;
  args?: string[];
  cwd?: string;
  runtimeExecutable: string;
  runtimeArgs: string[];
  console: 'internalConsole' | 'integratedTerminal' | 'externalTerminal';
  env?: Record<string, string>;
  log?: boolean;
  [key: string]: unknown;
}

export class PhpDebugAdapter extends EventEmitter implements IDebugAdapter {
  readonly language = DebugLanguage.PHP;
  readonly name = 'PHP Debug Adapter';

  private state: AdapterState = AdapterState.UNINITIALIZED;
  private readonly dependencies: AdapterDependencies;
  private currentThreadId: number | null = null;
  private connected = false;

  constructor(dependencies: AdapterDependencies) {
    super();
    this.dependencies = dependencies;
  }

  async initialize(): Promise<void> {
    this.transitionTo(AdapterState.INITIALIZING);
    const validation = await this.validateEnvironment();
    if (!validation.valid) {
      this.transitionTo(AdapterState.ERROR);
      throw new AdapterError(validation.errors[0]?.message || 'PHP environment validation failed', AdapterErrorCode.ENVIRONMENT_INVALID);
    }
    this.transitionTo(AdapterState.READY);
    this.emit('initialized');
  }

  async dispose(): Promise<void> {
    this.currentThreadId = null;
    this.connected = false;
    this.transitionTo(AdapterState.UNINITIALIZED);
    this.emit('disposed');
  }

  getState(): AdapterState {
    return this.state;
  }

  isReady(): boolean {
    return this.state === AdapterState.READY || this.state === AdapterState.CONNECTED || this.state === AdapterState.DEBUGGING;
  }

  getCurrentThreadId(): number | null {
    return this.currentThreadId;
  }

  private transitionTo(nextState: AdapterState): void {
    const prev = this.state;
    this.state = nextState;
    this.emit('stateChanged', prev, nextState);
  }

  async validateEnvironment(): Promise<ValidationResult> {
    const errors: ValidationResult['errors'] = [];
    const warnings: ValidationWarning[] = [];

    let phpPath: string | undefined;
    try {
      phpPath = await this.resolveExecutablePath();
    } catch (error) {
      errors.push({
        code: 'PHP_NOT_FOUND',
        message: error instanceof Error ? error.message : 'PHP executable not found',
        recoverable: false,
      });
    }

    const adapterPath = this.resolvePhpDebugAdapterPath();
    if (!adapterPath) {
      errors.push({
        code: 'PHP_DAP_NOT_FOUND',
        message: 'vscode-php-debug was not built. Run the plugin bootstrap to build the PHP DAP bridge.',
        recoverable: true,
      });
    }

    if (phpPath) {
      const version = await getPhpVersion(phpPath);
      if (!version) {
        warnings.push({
          code: 'PHP_VERSION_UNKNOWN',
          message: 'Could not determine PHP version.',
        });
      }
      const xdebugLoaded = await isXdebugLoaded(phpPath);
      if (!xdebugLoaded) {
        errors.push({
          code: 'XDEBUG_NOT_LOADED',
          message: 'Xdebug is not loaded for this PHP binary. Install or enable Xdebug before starting a PHP debug session.',
          recoverable: true,
        });
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  getRequiredDependencies(): DependencyInfo[] {
    return [
      {
        name: 'PHP',
        required: true,
        installCommand: 'Install PHP and ensure `php` is on PATH.',
      },
      {
        name: 'Xdebug',
        required: true,
        installCommand: 'Install Xdebug for your PHP runtime and enable xdebug.mode=debug.',
      },
      {
        name: 'vscode-php-debug',
        required: true,
        installCommand: 'Run the plugin bootstrap to build the vendored vscode-php-debug bridge.',
      },
    ];
  }

  async resolveExecutablePath(preferredPath?: string): Promise<string> {
    return await findPhpExecutable(preferredPath);
  }

  getDefaultExecutableName(): string {
    return 'php';
  }

  getExecutableSearchPaths(): string[] {
    const envPath = process.env.PATH ?? '';
    return envPath.split(path.delimiter).filter(Boolean);
  }

  buildAdapterCommand(config: AdapterConfig): AdapterCommand {
    const adapterPath = this.resolvePhpDebugAdapterPath();
    if (!adapterPath) {
      throw new AdapterError(
        'vscode-php-debug bridge not found. Run the plugin bootstrap before starting PHP debug sessions.',
        AdapterErrorCode.ENVIRONMENT_INVALID
      );
    }

    return {
      command: process.execPath,
      args: [adapterPath, `--server=${config.adapterPort}`],
      env: { ...(process.env as Record<string, string>) },
    };
  }

  getAdapterModuleName(): string {
    return 'vscode-php-debug';
  }

  getAdapterInstallCommand(): string {
    return 'Run the plugin bootstrap to build the vendored vscode-php-debug bridge.';
  }

  async transformLaunchConfig(config: GenericLaunchConfig): Promise<LanguageSpecificLaunchConfig> {
    const launchConfig = config as Record<string, unknown>;
    const runtimeExecutable =
      typeof launchConfig.runtimeExecutable === 'string' && launchConfig.runtimeExecutable.length > 0
        ? launchConfig.runtimeExecutable
        : 'php';

    const userRuntimeArgs = Array.isArray(launchConfig.runtimeArgs)
      ? launchConfig.runtimeArgs.filter((value): value is string => typeof value === 'string')
      : [];

    const runtimeArgs = [
      '-dxdebug.mode=debug',
      '-dxdebug.start_with_request=yes',
      '-dxdebug.client_host=127.0.0.1',
      '-dxdebug.client_port=${port}',
      ...userRuntimeArgs,
    ];

    const phpConfig: PhpLaunchConfig = {
      type: 'php',
      request: 'launch',
      name: 'PHP: Current File',
      hostname: '127.0.0.1',
      port: 0,
      stopOnEntry: config.stopOnEntry ?? false,
      cwd: typeof config.cwd === 'string' && config.cwd ? config.cwd : process.cwd(),
      env: config.env || {},
      program: typeof launchConfig.program === 'string' ? launchConfig.program : undefined,
      args: Array.isArray(config.args) ? config.args : [],
      runtimeExecutable,
      runtimeArgs,
      console: 'internalConsole',
      log: false,
    };

    return phpConfig;
  }

  getDefaultLaunchConfig(): Partial<GenericLaunchConfig> {
    return {
      stopOnEntry: false,
      justMyCode: true,
      env: {},
      cwd: process.cwd(),
    };
  }

  async sendDapRequest<T extends DebugProtocol.Response>(_command: string, _args?: unknown): Promise<T> {
    return {} as T;
  }

  handleDapEvent(event: DebugProtocol.Event): void {
    const body: Record<string, unknown> = (event.body as Record<string, unknown>) ?? {};
    if (event.event === 'stopped') {
      const threadId = body.threadId;
      if (typeof threadId === 'number') {
        this.currentThreadId = threadId;
      }
      this.transitionTo(AdapterState.DEBUGGING);
    }
    this.emit(event.event, body);
  }

  handleDapResponse(_response: DebugProtocol.Response): void {
    // The proxy layer owns DAP request/response transport.
  }

  async connect(host: string, port: number): Promise<void> {
    this.dependencies.logger?.debug?.(`[PhpDebugAdapter] connect requested to ${host}:${port}`);
    this.connected = true;
    this.transitionTo(AdapterState.CONNECTED);
    this.emit('connected');
  }

  async disconnect(): Promise<void> {
    this.connected = false;
    this.currentThreadId = null;
    this.transitionTo(AdapterState.DISCONNECTED);
    this.emit('disconnected');
  }

  isConnected(): boolean {
    return this.connected;
  }

  getInstallationInstructions(): string {
    return [
      'PHP Debugging Setup:',
      '1) Install PHP and Xdebug.',
      '2) Run the plugin bootstrap to build the vendored vscode-php-debug bridge.',
      '3) Start a PHP debug session; the adapter launches PHP with Xdebug client_host/client_port flags automatically.',
    ].join('\n');
  }

  getMissingExecutableError(): string {
    return 'PHP runtime not found. Install PHP and ensure `php` is on PATH, or set PHP_PATH.';
  }

  translateErrorMessage(error: Error): string {
    const message = String(error.message || '');
    const lower = message.toLowerCase();
    if (lower.includes('xdebug')) {
      return 'Xdebug is required for PHP debugging. Install or enable Xdebug for the target PHP binary.';
    }
    if (lower.includes('not found') || lower.includes('enoent')) {
      return this.getMissingExecutableError();
    }
    return message;
  }

  supportsFeature(feature: DebugFeature): boolean {
    switch (feature) {
      case DebugFeature.CONDITIONAL_BREAKPOINTS:
      case DebugFeature.FUNCTION_BREAKPOINTS:
      case DebugFeature.EXCEPTION_BREAKPOINTS:
      case DebugFeature.EVALUATE_FOR_HOVERS:
      case DebugFeature.SET_VARIABLE:
      case DebugFeature.LOG_POINTS:
      case DebugFeature.LOADED_SOURCES_REQUEST:
        return true;
      default:
        return false;
    }
  }

  getFeatureRequirements(_feature: DebugFeature): FeatureRequirement[] {
    return [];
  }

  getCapabilities(): AdapterCapabilities {
    return {
      supportsConfigurationDoneRequest: true,
      supportsFunctionBreakpoints: true,
      supportsConditionalBreakpoints: true,
      supportsEvaluateForHovers: true,
      supportsLoadedSourcesRequest: true,
      supportsLogPoints: true,
      supportsSetVariable: true,
      supportsTerminateRequest: true,
    };
  }

  private resolvePhpDebugAdapterPath(): string | undefined {
    const envPath = process.env.DEBUGMCP_PHP_DEBUG_ADAPTER;
    if (envPath && fs.existsSync(envPath)) {
      return envPath;
    }
    return undefined;
  }
}
