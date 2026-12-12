export interface Args {
  positional: string[];
  json: boolean;
  badge?: string;
  maxProducts?: number;
  minScore?: number;
  timeout?: number;
  all: boolean;
  verbose: boolean;
  color: boolean;
  help: boolean;
  version: boolean;
  http?: number;
}

export function parseArgs(argv: string[]): Args {
  const a: Args = { positional: [], json: false, all: false, verbose: false, color: true, help: false, version: false };
  const num = (flag: string, v: string | undefined): number => {
    const n = Number(v);
    if (v === undefined || v.startsWith("--") || !Number.isFinite(n)) throw new UsageError(`${flag} needs a number`);
    return n;
  };
  for (let i = 0; i < argv.length; i++) {
    let arg = argv[i];
    let inline: string | undefined;
    if (arg.startsWith("--") && arg.includes("=")) {
      inline = arg.slice(arg.indexOf("=") + 1);
      arg = arg.slice(0, arg.indexOf("="));
    }
    const value = () => inline ?? argv[++i];
    switch (arg) {
      case "--json": a.json = true; break;
      case "--badge": { const v = value(); if (!v) throw new UsageError("--badge needs a file path"); a.badge = v; break; }
      case "--max-products": a.maxProducts = num(arg, value()); break;
      case "--min-score": a.minScore = num(arg, value()); break;
      case "--timeout": a.timeout = num(arg, value()); break;
      case "--http": a.http = num(arg, value()); break;
      case "--all": a.all = true; break;
      case "--verbose": a.verbose = true; break;
      case "--no-color": a.color = false; break;
      case "-h": case "--help": a.help = true; break;
      case "-v": case "--version": a.version = true; break;
      default:
        if (arg.startsWith("-")) throw new UsageError(`Unknown option ${arg}`);
        a.positional.push(arg);
    }
  }
  return a;
}

export class UsageError extends Error {}

