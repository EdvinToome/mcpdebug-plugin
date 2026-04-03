import { spawn } from 'child_process';
import which from 'which';

export async function findPhpExecutable(preferredPath?: string): Promise<string> {
  if (preferredPath) {
    return preferredPath;
  }
  if (process.env.PHP_PATH) {
    return process.env.PHP_PATH;
  }
  return await which('php');
}

export async function getPhpVersion(phpPath: string): Promise<string | undefined> {
  return await new Promise((resolve) => {
    const child = spawn(phpPath, ['-r', 'echo PHP_VERSION;'], {
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    let output = '';
    child.stdout.on('data', (chunk: Buffer) => {
      output += chunk.toString();
    });
    child.on('error', () => resolve(undefined));
    child.on('exit', (code) => resolve(code === 0 ? output.trim() : undefined));
  });
}

export async function isXdebugLoaded(phpPath: string): Promise<boolean> {
  return await new Promise((resolve) => {
    const child = spawn(phpPath, ['-m'], {
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    let output = '';
    child.stdout.on('data', (chunk: Buffer) => {
      output += chunk.toString();
    });
    child.on('error', () => resolve(false));
    child.on('exit', (code) => {
      resolve(code === 0 && output.split(/\r?\n/).some((line) => line.trim().toLowerCase() === 'xdebug'));
    });
  });
}
