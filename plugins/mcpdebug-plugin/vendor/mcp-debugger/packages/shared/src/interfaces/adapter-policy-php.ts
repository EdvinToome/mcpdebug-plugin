import type { DebugProtocol } from '@vscode/debugprotocol';
import type { AdapterPolicy, AdapterSpecificState, CommandHandling } from './adapter-policy.js';
import { SessionState } from '@debugmcp/shared';
import type { StackFrame, Variable } from '../models/index.js';
import type { DapClientBehavior, DapClientContext, ReverseRequestResult } from './dap-client-behavior.js';

export const PhpAdapterPolicy: AdapterPolicy = {
  name: 'php',
  supportsReverseStartDebugging: false,
  childSessionStrategy: 'none',
  shouldDeferParentConfigDone: () => false,
  buildChildStartArgs: () => {
    throw new Error('PhpAdapterPolicy does not support child sessions');
  },
  isChildReadyEvent: (evt: DebugProtocol.Event): boolean => evt?.event === 'initialized',
  extractLocalVariables: (
    stackFrames: StackFrame[],
    scopes: Record<number, DebugProtocol.Scope[]>,
    variables: Record<number, Variable[]>,
    includeSpecial: boolean = false
  ): Variable[] => {
    if (!stackFrames.length) {
      return [];
    }

    const topFrame = stackFrames[0];
    const frameScopes = scopes[topFrame.id] || [];
    const localScope = frameScopes.find((scope) => scope.name === 'Locals' || scope.name === 'Local');

    if (!localScope) {
      return [];
    }

    let localVars = variables[localScope.variablesReference] || [];
    if (!includeSpecial) {
      localVars = localVars.filter((value) => !value.name.startsWith('$_'));
    }
    return localVars;
  },
  getLocalScopeName: () => ['Locals', 'Local'],
  getDapAdapterConfiguration: () => ({ type: 'php' }),
  resolveExecutablePath: (providedPath?: string) => providedPath || process.env.PHP_PATH || 'php',
  getDebuggerConfiguration: () => ({
    requiresStrictHandshake: false,
    skipConfigurationDone: false,
    supportsVariableType: true,
  }),
  isSessionReady: (state: SessionState) => state === SessionState.PAUSED,
  validateExecutable: async (phpCmd: string): Promise<boolean> => {
    const { spawn } = await import('child_process');
    return new Promise((resolve) => {
      const child = spawn(phpCmd, ['-v'], {
        stdio: ['ignore', 'ignore', 'ignore'],
      });
      child.on('error', () => resolve(false));
      child.on('exit', (code) => resolve(code === 0));
    });
  },
  requiresCommandQueueing: () => false,
  shouldQueueCommand: (): CommandHandling => ({
    shouldQueue: false,
    shouldDefer: false,
    reason: 'PHP adapter does not queue commands',
  }),
  createInitialState: (): AdapterSpecificState => ({
    initialized: false,
    configurationDone: false,
  }),
  updateStateOnCommand: (command: string, _args: unknown, state: AdapterSpecificState): void => {
    if (command === 'configurationDone') {
      state.configurationDone = true;
    }
  },
  updateStateOnEvent: (event: string, _body: unknown, state: AdapterSpecificState): void => {
    if (event === 'initialized') {
      state.initialized = true;
    }
  },
  isInitialized: (state: AdapterSpecificState): boolean => !!state.initialized,
  isConnected: (state: AdapterSpecificState): boolean => !!state.initialized,
  matchesAdapter: (adapterCommand: { command: string; args: string[] }): boolean => {
    const commandStr = adapterCommand.command.toLowerCase();
    const argsStr = adapterCommand.args.join(' ').toLowerCase();
    return (
      commandStr.includes('node') &&
      (argsStr.includes('phpdebug.js') || argsStr.includes('vscode-php-debug') || argsStr.includes('--server='))
    );
  },
  getInitializationBehavior: () => ({}),
  getDapClientBehavior: (): DapClientBehavior => ({
    handleReverseRequest: async (
      request: DebugProtocol.Request,
      context: DapClientContext
    ): Promise<ReverseRequestResult> => {
      if (request.command === 'runInTerminal') {
        context.sendResponse(request, {});
        return { handled: true };
      }
      return { handled: false };
    },
  }),
};
