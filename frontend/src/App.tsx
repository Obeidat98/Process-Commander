import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Activity,
  Cpu,
  Search,
  RefreshCw,
  Trash2,
  Copy,
  Check,
  AlertTriangle,
  ShieldAlert,
  X,
  SearchCheck,
  Layers,
  ChevronDown,
  ChevronRight,
  Terminal,
  Globe,
  Database,
  Zap,
  Code2,
  Brain,
  Server,
  Monitor,
} from 'lucide-react';

// ─── Type Definitions ──────────────────────────────────────────────────────────

interface ProcessPortInfo {
  port: number;
  protocol: string;
  pid: number;
  processName: string;
  path: string;
  cpu: number;
  memory: number;
  description: string;
  localAddress: string;
  commandLine?: string;
}

interface ProcessInfo {
  pid: number;
  processName: string;
  description: string;
  path: string;
  cpu: number;
  memory: number;
  commandLine?: string;
}

interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

type SortFieldPorts = 'port' | 'processName' | 'pid' | 'cpu' | 'memory' | 'protocol';
type SortFieldProcs = 'pid' | 'processName' | 'cpu' | 'memory';

// ─── Process Intelligence Engine ──────────────────────────────────────────────

type ProcessCategory =
  | 'node'
  | 'python'
  | 'java'
  | 'dotnet'
  | 'go'
  | 'ruby'
  | 'php'
  | 'ide'
  | 'browser'
  | 'ai'
  | 'database'
  | 'docker'
  | 'system'
  | 'shell'
  | 'unknown';

interface ProcessIdentity {
  category: ProcessCategory;
  label: string;        // Short type label, e.g. "Node.js", "Python"
  project: string;      // Inferred project/folder name
  script: string;       // Key script/command info
  icon: React.ReactNode;
  color: {
    bg: string;
    text: string;
    border: string;
    dot: string;
  };
}

const CATEGORY_COLORS: Record<ProcessCategory, ProcessIdentity['color']> = {
  node:     { bg: 'bg-emerald-500/15', text: 'text-emerald-300', border: 'border-emerald-500/30', dot: 'bg-emerald-400' },
  python:   { bg: 'bg-blue-500/15',   text: 'text-blue-300',    border: 'border-blue-500/30',    dot: 'bg-blue-400' },
  java:     { bg: 'bg-orange-500/15', text: 'text-orange-300',  border: 'border-orange-500/30',  dot: 'bg-orange-400' },
  dotnet:   { bg: 'bg-violet-500/15', text: 'text-violet-300',  border: 'border-violet-500/30',  dot: 'bg-violet-400' },
  go:       { bg: 'bg-cyan-500/15',   text: 'text-cyan-300',    border: 'border-cyan-500/30',    dot: 'bg-cyan-400' },
  ruby:     { bg: 'bg-red-500/15',    text: 'text-red-300',     border: 'border-red-500/30',     dot: 'bg-red-400' },
  php:      { bg: 'bg-purple-500/15', text: 'text-purple-300',  border: 'border-purple-500/30',  dot: 'bg-purple-400' },
  ide:      { bg: 'bg-sky-500/15',    text: 'text-sky-300',     border: 'border-sky-500/30',     dot: 'bg-sky-400' },
  browser:  { bg: 'bg-yellow-500/15', text: 'text-yellow-300',  border: 'border-yellow-500/30',  dot: 'bg-yellow-400' },
  ai:       { bg: 'bg-pink-500/15',   text: 'text-pink-300',    border: 'border-pink-500/30',    dot: 'bg-pink-400' },
  database: { bg: 'bg-teal-500/15',   text: 'text-teal-300',    border: 'border-teal-500/30',    dot: 'bg-teal-400' },
  docker:   { bg: 'bg-blue-600/15',   text: 'text-blue-200',    border: 'border-blue-600/30',    dot: 'bg-blue-300' },
  system:   { bg: 'bg-gray-500/10',   text: 'text-gray-400',    border: 'border-gray-500/20',    dot: 'bg-gray-500' },
  shell:    { bg: 'bg-slate-500/15',  text: 'text-slate-300',   border: 'border-slate-500/30',   dot: 'bg-slate-400' },
  unknown:  { bg: 'bg-gray-600/10',   text: 'text-gray-500',    border: 'border-gray-600/20',    dot: 'bg-gray-600' },
};

function getCategoryIcon(cat: ProcessCategory, size = 'w-3 h-3'): React.ReactNode {
  const cls = size;
  switch (cat) {
    case 'node':     return <Zap className={cls} />;
    case 'python':   return <Brain className={cls} />;
    case 'java':     return <Code2 className={cls} />;
    case 'dotnet':   return <Code2 className={cls} />;
    case 'go':       return <Zap className={cls} />;
    case 'ide':      return <Monitor className={cls} />;
    case 'browser':  return <Globe className={cls} />;
    case 'ai':       return <Brain className={cls} />;
    case 'database': return <Database className={cls} />;
    case 'docker':   return <Server className={cls} />;
    case 'shell':    return <Terminal className={cls} />;
    case 'system':   return <Cpu className={cls} />;
    default:         return <Activity className={cls} />;
  }
}

/** Extract project folder name from a Windows path or command line */
function extractProjectFolder(text: string): string {
  if (!text) return '';

  // Extract all Windows-style paths
  const pathMatches = text.match(/[a-zA-Z]:\\[^\s"']+/g) || [];

  // Score each path: prefer non-system, non-tool paths
  const skipSegments = new Set([
    'windows', 'system32', 'syswow64', 'program files', 'program files (x86)',
    'appdata', 'local', 'roaming', 'microsoft', 'windowsapps', '.bin',
    'node_modules', 'dist', 'build', 'out', '.venv', '__pycache__', 'bin', 'lib',
  ]);

  for (const p of pathMatches) {
    const segments = p.replace(/\\/g, '/').split('/').filter(Boolean);
    // Walk from end to find a meaningful folder
    for (let i = segments.length - 1; i >= 1; i--) {
      const seg = segments[i].toLowerCase();
      if (skipSegments.has(seg)) continue;
      // If it looks like a filename, use parent folder
      if (seg.includes('.') && !seg.endsWith('.js') && !seg.endsWith('.py') && !seg.endsWith('.ts')) {
        // It's likely an executable — use parent
        const parent = segments[i - 1];
        if (parent && !skipSegments.has(parent.toLowerCase())) return parent;
        continue;
      }
      return segments[i];
    }
  }

  return '';
}

/** Classify a process and extract identity context */
function identifyProcess(processName: string, commandLine?: string, path?: string, description?: string): ProcessIdentity {
  const name = (processName || '').toLowerCase();
  const cmd = (commandLine || '').toLowerCase();
  const pathLower = (path || '').toLowerCase();
  const desc = (description || '').toLowerCase();
  const allText = `${name} ${cmd} ${pathLower} ${desc}`;

  let category: ProcessCategory = 'unknown';
  let label = processName;
  let project = extractProjectFolder(commandLine || path || '');
  let script = '';

  // ── Shells ───────────────────────────────────────────────────────────
  if (name === 'powershell' || name === 'powershell_ise' || name === 'pwsh') {
    category = 'shell';
    label = 'PowerShell';
    // Try to extract what PS is running
    const runMatch = (commandLine || '').match(/-(?:File|Command)\s+"?([^"\s]+)"?/i);
    if (runMatch) script = runMatch[1].split('\\').pop() || '';
    else {
      const fileMatch = (commandLine || '').match(/([^\\/"'\s]+\.(?:ps1|bat|cmd))/i);
      if (fileMatch) script = fileMatch[1];
    }
  } else if (name === 'cmd' || name === 'cmd.exe') {
    category = 'shell';
    label = 'CMD';
    const cmdMatch = (commandLine || '').match(/\/[kc]\s+(.+)/i);
    if (cmdMatch) script = cmdMatch[1].trim().substring(0, 60);
  } else if (name === 'wt' || name === 'windowsterminal') {
    category = 'shell';
    label = 'Windows Terminal';
  }

  // ── Node.js ──────────────────────────────────────────────────────────
  else if (name.startsWith('node') || cmd.includes('\\node\\') || cmd.includes('/node/')) {
    category = 'node';
    label = 'Node.js';
    const scriptMatch = (commandLine || '').match(/[^\s"\\]+\.(?:js|mjs|cjs)\b/i);
    if (scriptMatch) script = scriptMatch[0].split('\\').pop()?.split('/').pop() || '';
    // Check for specific frameworks
    if (cmd.includes('vite') || cmd.includes('vite.config')) { label = 'Vite'; script = 'dev server'; }
    else if (cmd.includes('next')) { label = 'Next.js'; script = 'dev server'; }
    else if (cmd.includes('nuxt')) { label = 'Nuxt.js'; script = 'dev server'; }
    else if (cmd.includes('react-scripts')) { label = 'React'; script = 'dev server'; }
    else if (cmd.includes('webpack')) { label = 'Webpack'; }
    else if (cmd.includes('express') || cmd.includes('server.js')) { label = 'Node/Express'; }
    else if (cmd.includes('nest')) { label = 'NestJS'; }
    else if (cmd.includes('ts-node') || cmd.includes('tsx')) { label = 'ts-node'; }
  }

  // ── npm/npx/yarn ─────────────────────────────────────────────────────
  else if (name.startsWith('npm') || name.startsWith('npx') || name.startsWith('yarn') || name.startsWith('pnpm') || name.startsWith('bun')) {
    category = 'node';
    label = name.charAt(0).toUpperCase() + name.slice(1);
    const runMatch = (commandLine || '').match(/(?:run|exec|x)\s+(\S+)/i);
    if (runMatch) script = runMatch[1];
  }

  // ── Python ───────────────────────────────────────────────────────────
  else if (name.startsWith('python') || name === 'uvicorn' || name === 'gunicorn' || name === 'flask' || name === 'django' || cmd.includes('\\python\\')) {
    category = 'python';
    label = 'Python';
    const scriptMatch = (commandLine || '').match(/[^\s"\\]+\.py\b/i);
    if (scriptMatch) script = scriptMatch[0].split('\\').pop()?.split('/').pop() || '';
    if (cmd.includes('uvicorn')) { label = 'Uvicorn'; script = 'ASGI server'; }
    else if (cmd.includes('gunicorn')) { label = 'Gunicorn'; script = 'WSGI server'; }
    else if (cmd.includes('manage.py')) { label = 'Django'; script = 'runserver'; }
    else if (cmd.includes('flask')) { label = 'Flask'; }
    else if (cmd.includes('fastapi')) { label = 'FastAPI'; }
    else if (cmd.includes('streamlit')) { label = 'Streamlit'; }
    else if (cmd.includes('jupyter') || cmd.includes('notebook')) { label = 'Jupyter'; script = 'notebook'; }
    else if (allText.includes('tts') || allText.includes('voice') || allText.includes('whisper') || allText.includes('coqui') || allText.includes('elevenlabs') || allText.includes('speech')) {
      label = 'Python AI/TTS';
      category = 'ai';
    }
  }

  // ── Java / JVM ────────────────────────────────────────────────────────
  else if (name.startsWith('java') || name === 'javaw') {
    category = 'java';
    label = 'Java';
    const jarMatch = (commandLine || '').match(/[^\s"\\]+\.jar\b/i);
    if (jarMatch) script = jarMatch[0].split('\\').pop()?.split('/').pop() || '';
    if (cmd.includes('spring')) { label = 'Spring Boot'; }
    else if (cmd.includes('tomcat')) { label = 'Tomcat'; }
    else if (cmd.includes('elasticsearch')) { label = 'Elasticsearch'; category = 'database'; }
    else if (cmd.includes('kafka')) { label = 'Kafka'; }
    else if (cmd.includes('gradle') || cmd.includes('maven')) { label = 'Java Build'; }
  }

  // ── .NET ──────────────────────────────────────────────────────────────
  else if (name === 'dotnet' || name.endsWith('.exe') && (cmd.includes('.net') || pathLower.includes('dotnet'))) {
    category = 'dotnet';
    label = '.NET';
    if (cmd.includes('aspnet') || cmd.includes('aspnetcore')) { label = 'ASP.NET Core'; }
  }

  // ── Go ────────────────────────────────────────────────────────────────
  else if (name === 'go' || pathLower.includes('\\go\\bin\\')) {
    category = 'go';
    label = 'Go';
    if (cmd.includes('run')) script = 'go run';
    else if (cmd.includes('build')) script = 'go build';
  }

  // ── IDEs / Editors ────────────────────────────────────────────────────
  else if (name === 'code' || name === 'code - insiders' || pathLower.includes('visual studio code')) {
    category = 'ide'; label = 'VS Code';
  } else if (name === 'cursor' || pathLower.includes('cursor')) {
    category = 'ide'; label = 'Cursor';
  } else if (name.includes('idea') || name.includes('intellij') || name.includes('pycharm') || name.includes('webstorm') || name.includes('goland')) {
    category = 'ide'; label = 'JetBrains IDE';
  } else if (name.includes('devenv') || pathLower.includes('visual studio')) {
    category = 'ide'; label = 'Visual Studio';
  } else if (name === 'androidstudio' || pathLower.includes('android studio')) {
    category = 'ide'; label = 'Android Studio';
  } else if (name === 'eclipse') {
    category = 'ide'; label = 'Eclipse';
  }

  // ── Browsers ──────────────────────────────────────────────────────────
  else if (name === 'chrome' || name === 'msedge' || name === 'firefox' || name === 'brave' || name === 'opera') {
    category = 'browser';
    label = name === 'msedge' ? 'Edge' : name.charAt(0).toUpperCase() + name.slice(1);
  }

  // ── Databases ─────────────────────────────────────────────────────────
  else if (name.includes('postgres') || name === 'pg_ctl' || cmd.includes('postgres')) {
    category = 'database'; label = 'PostgreSQL';
  } else if (name.includes('mysql') || name.includes('mysqld')) {
    category = 'database'; label = 'MySQL';
  } else if (name.includes('mongo')) {
    category = 'database'; label = 'MongoDB';
  } else if (name.includes('redis')) {
    category = 'database'; label = 'Redis';
  } else if (name.includes('sqlite')) {
    category = 'database'; label = 'SQLite';
  } else if (name.includes('supabase')) {
    category = 'database'; label = 'Supabase';
  }

  // ── Docker ────────────────────────────────────────────────────────────
  else if (name.includes('docker') || name === 'com.docker.backend' || name.includes('containerd')) {
    category = 'docker'; label = 'Docker';
  }

  // ── AI / ML ───────────────────────────────────────────────────────────
  else if (
    allText.includes('ollama') || allText.includes('llama') || allText.includes('stable diffusion') ||
    allText.includes('comfyui') || allText.includes('automatic1111') || allText.includes('openai') ||
    allText.includes('whisper') || allText.includes('coqui') || allText.includes('tts') ||
    allText.includes('elevenlabs') || allText.includes('voice') || allText.includes('chatbot') ||
    allText.includes('huggingface') || allText.includes('transformers')
  ) {
    category = 'ai'; label = 'AI / ML Service';
    if (allText.includes('ollama')) label = 'Ollama';
    else if (allText.includes('stable diffusion')) label = 'Stable Diffusion';
    else if (allText.includes('whisper')) label = 'Whisper STT';
    else if (allText.includes('tts') || allText.includes('voice') || allText.includes('coqui')) label = 'TTS Engine';
    else if (allText.includes('comfyui')) label = 'ComfyUI';
  }

  // ── System ────────────────────────────────────────────────────────────
  else if (
    name === 'svchost' || name === 'lsass' || name === 'winlogon' || name === 'csrss' ||
    name === 'wininit' || name === 'services' || name === 'system' || name === 'smss' ||
    name === 'taskhostw' || name === 'runtimebroker' || name === 'searchhost' ||
    name === 'sihost' || name === 'ctfmon' || name === 'spoolsv' || name === 'dllhost' ||
    pathLower.includes('\\windows\\') || pathLower.includes('\\system32\\')
  ) {
    category = 'system'; label = 'Windows System';
    if (name === 'svchost') { label = 'Windows Service Host'; script = desc || ''; }
  }

  const color = CATEGORY_COLORS[category];
  return {
    category,
    label,
    project,
    script,
    icon: getCategoryIcon(category),
    color,
  };
}

// ─── Process Identity Badge Component ─────────────────────────────────────────

function ProcessBadge({ identity }: { identity: ProcessIdentity }) {
  const { color, label, icon } = identity;
  return (
    <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold tracking-wide uppercase border ${color.bg} ${color.text} ${color.border}`}>
      {icon}
      {label}
    </span>
  );
}

// ─── Process Name Cell ────────────────────────────────────────────────────────

function ProcessNameCell({
  processName,
  commandLine,
  path,
  description,
}: {
  processName: string;
  commandLine?: string;
  path?: string;
  description?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const identity = identifyProcess(processName, commandLine, path, description);
  const hasContext = !!(commandLine || path || description);

  return (
    <div className="flex flex-col gap-1 min-w-0">
      {/* Row 1: Process name + badge */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="font-semibold text-white group-hover:text-sky-300 transition-colors truncate max-w-[160px]" title={processName}>
          {processName}
        </span>
        <ProcessBadge identity={identity} />
      </div>

      {/* Row 2: Project folder + script hint */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {identity.project && (
          <span className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-[10px] font-semibold">
            <span className="text-indigo-400">📁</span>
            {identity.project}
          </span>
        )}
        {identity.script && (
          <span className="text-[10px] font-mono text-gray-400 bg-white/5 px-1.5 py-0.5 rounded border border-white/5 truncate max-w-[180px]" title={identity.script}>
            {identity.script}
          </span>
        )}
        {!identity.project && !identity.script && path && (
          <span className="text-[10px] text-gray-500 font-mono truncate max-w-[220px]" title={path}>
            {path.split('\\').pop()}
          </span>
        )}
        {!identity.project && !identity.script && !path && description && (
          <span className="text-[10px] text-gray-500 truncate max-w-[220px]" title={description}>
            {description}
          </span>
        )}
      </div>

      {/* Row 3: Expandable command line */}
      {hasContext && commandLine && (
        <div>
          <button
            onClick={(e) => { e.stopPropagation(); setExpanded(v => !v); }}
            className="flex items-center gap-1 text-[9px] text-gray-600 hover:text-gray-300 transition-colors"
          >
            {expanded ? <ChevronDown className="w-2.5 h-2.5" /> : <ChevronRight className="w-2.5 h-2.5" />}
            {expanded ? 'hide cmd' : 'show cmd'}
          </button>
          {expanded && (
            <div
              className="mt-1 text-[10px] font-mono text-gray-300 bg-black/40 border border-white/10 rounded p-1.5 max-w-sm break-all leading-relaxed select-all max-h-20 overflow-y-auto"
              title={commandLine}
            >
              {commandLine}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────

export default function App() {
  const [activeTab, setActiveTab] = useState<'ports' | 'processes'>('ports');
  const [ports, setPorts] = useState<ProcessPortInfo[]>([]);
  const [processes, setProcesses] = useState<ProcessInfo[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortPortsField, setSortPortsField] = useState<SortFieldPorts>('port');
  const [sortPortsAsc, setSortPortsAsc] = useState<boolean>(true);
  const [sortProcsField, setSortProcsField] = useState<SortFieldProcs>('memory');
  const [sortProcsAsc, setSortProcsAsc] = useState<boolean>(false);
  const [refreshInterval, setRefreshInterval] = useState<number>(5);
  const [countdown, setCountdown] = useState<number>(5);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [copiedPid, setCopiedPid] = useState<number | null>(null);
  const [killModalData, setKillModalData] = useState<{ pid: number; name: string; port?: number; commandLine?: string } | null>(null);
  const [isKilling, setIsKilling] = useState<boolean>(false);
  const [forceKill, setForceKill] = useState<boolean>(true);
  const [checkPortQuery, setCheckPortQuery] = useState<string>('');
  const [checkPortResult, setCheckPortResult] = useState<{ inUse: boolean; info?: ProcessPortInfo } | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const showToast = useCallback((text: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Math.random().toString(36).substr(2, 9);
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4000);
  }, []);

  const fetchData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      if (activeTab === 'ports') {
        const res = await fetch('/api/ports');
        const data = await res.json();
        if (data.success) setPorts(data.data);
        else throw new Error(data.error || 'Failed to fetch ports');
      } else {
        const res = await fetch('/api/processes');
        const data = await res.json();
        if (data.success) setProcesses(data.data);
        else throw new Error(data.error || 'Failed to fetch processes');
      }
    } catch (err: any) {
      setError(err.message || 'Server error.');
      showToast(err.message || 'Error updating data.', 'error');
    } finally {
      setLoading(false);
      setCountdown(refreshInterval);
    }
  }, [activeTab, refreshInterval, showToast]);

  useEffect(() => { fetchData(); }, [activeTab]);

  useEffect(() => {
    if (refreshInterval === 0) { if (timerRef.current) clearInterval(timerRef.current); return; }
    setCountdown(refreshInterval);
    timerRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) { fetchData(true); return refreshInterval; }
        return prev - 1;
      });
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [refreshInterval, fetchData]);

  const handleCopyPid = (pid: number) => {
    navigator.clipboard.writeText(pid.toString());
    setCopiedPid(pid);
    showToast(`Copied PID ${pid}`, 'success');
    setTimeout(() => setCopiedPid(null), 2000);
  };

  const handleKillProcess = async () => {
    if (!killModalData) return;
    setIsKilling(true);
    try {
      const res = await fetch(`/api/processes/${killModalData.pid}/kill`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force: forceKill }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`Terminated "${killModalData.name}" (PID ${killModalData.pid})`, 'success');
        fetchData(true);
        if (checkPortResult?.info?.pid === killModalData.pid) setCheckPortResult({ inUse: false });
      } else {
        throw new Error(data.error || 'Failed to kill process');
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to terminate.', 'error');
    } finally {
      setIsKilling(false);
      setKillModalData(null);
    }
  };

  const handleCheckPort = (e: React.FormEvent) => {
    e.preventDefault();
    const portNum = parseInt(checkPortQuery.trim(), 10);
    if (isNaN(portNum)) { showToast('Enter a valid port number', 'error'); return; }
    const found = ports.find(p => p.port === portNum);
    if (found) { setCheckPortResult({ inUse: true, info: found }); showToast(`Port ${portNum} is occupied!`, 'info'); }
    else { setCheckPortResult({ inUse: false }); showToast(`Port ${portNum} is free!`, 'success'); }
  };

  const filteredPorts = useMemo(() => {
    let result = [...ports];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(item =>
        item.port.toString().includes(q) ||
        item.processName.toLowerCase().includes(q) ||
        item.pid.toString().includes(q) ||
        (item.path && item.path.toLowerCase().includes(q)) ||
        (item.commandLine && item.commandLine.toLowerCase().includes(q)) ||
        (item.description && item.description.toLowerCase().includes(q))
      );
    }
    result.sort((a, b) => {
      const valA = a[sortPortsField] ?? '';
      const valB = b[sortPortsField] ?? '';
      if (typeof valA === 'string') return sortPortsAsc ? valA.localeCompare(valB as string) : (valB as string).localeCompare(valA);
      return sortPortsAsc ? (valA as number) - (valB as number) : (valB as number) - (valA as number);
    });
    return result;
  }, [ports, searchQuery, sortPortsField, sortPortsAsc]);

  const filteredProcesses = useMemo(() => {
    let result = [...processes];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(item =>
        item.processName.toLowerCase().includes(q) ||
        item.pid.toString().includes(q) ||
        (item.path && item.path.toLowerCase().includes(q)) ||
        (item.description && item.description.toLowerCase().includes(q)) ||
        (item.commandLine && item.commandLine.toLowerCase().includes(q))
      );
    }
    result.sort((a, b) => {
      const valA = a[sortProcsField] ?? '';
      const valB = b[sortProcsField] ?? '';
      if (typeof valA === 'string') return sortProcsAsc ? valA.localeCompare(valB as string) : (valB as string).localeCompare(valA);
      return sortProcsAsc ? (valA as number) - (valB as number) : (valB as number) - (valA as number);
    });
    return result;
  }, [processes, searchQuery, sortProcsField, sortProcsAsc]);

  const stats = useMemo(() => {
    const totalPorts = ports.length;
    const devPorts = ports.filter(p => [3000, 3001, 5173, 8000, 8080, 8081, 5000, 4200, 4000].includes(p.port)).length;
    const totalRAM = processes.reduce((acc, p) => acc + p.memory, 0);
    return { totalPorts, devPorts, totalRAM: Math.round(totalRAM) };
  }, [ports, processes]);

  const handleSortPorts = (field: SortFieldPorts) => {
    if (sortPortsField === field) setSortPortsAsc(!sortPortsAsc);
    else { setSortPortsField(field); setSortPortsAsc(true); }
  };
  const handleSortProcs = (field: SortFieldProcs) => {
    if (sortProcsField === field) setSortProcsAsc(!sortProcsAsc);
    else { setSortProcsField(field); setSortProcsAsc(true); }
  };

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const SortIcon = ({ field: _f, active, asc }: { field: string; active: boolean; asc: boolean }) =>
    active ? <span className="text-sky-400 ml-0.5">{asc ? '▲' : '▼'}</span> : null;

  return (
    <div className="min-h-screen bg-dark-950 text-gray-100 flex flex-col p-4 md:p-6 lg:p-8 relative">
      {/* Ambient blobs */}
      <div className="absolute top-[-10%] left-[-10%] w-[45vw] h-[45vw] bg-indigo-900/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40vw] h-[40vw] bg-sky-900/10 rounded-full blur-[120px] pointer-events-none" />

      {/* Toast Notifications */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 max-w-sm">
        {toasts.map((toast) => (
          <div key={toast.id} className={`flex items-center justify-between p-4 rounded-xl shadow-xl border backdrop-blur-md transition-all duration-300 ${
            toast.type === 'success' ? 'bg-emerald-950/80 border-emerald-500/40 text-emerald-200'
            : toast.type === 'error' ? 'bg-rose-950/80 border-rose-500/40 text-rose-200'
            : 'bg-slate-900/80 border-sky-500/40 text-sky-200'
          }`}>
            <div className="flex items-center gap-3">
              {toast.type === 'error' ? <ShieldAlert className="w-4 h-4 flex-shrink-0" /> : <Activity className="w-4 h-4 flex-shrink-0 animate-pulse" />}
              <span className="text-sm font-medium">{toast.text}</span>
            </div>
            <button onClick={() => setToasts(t => t.filter(x => x.id !== toast.id))} className="text-gray-400 hover:text-white p-1 ml-3 rounded">
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      {/* Main Container */}
      <div className="max-w-7xl mx-auto w-full flex-grow flex flex-col gap-6 z-10">

        {/* Header */}
        <header className="glass-card rounded-2xl p-5 md:p-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3 self-start md:self-center">
            <div className="p-3 bg-gradient-to-tr from-sky-500 to-indigo-500 rounded-xl shadow-lg shadow-indigo-500/20">
              <Cpu className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-white via-gray-100 to-gray-400 bg-clip-text text-transparent">
                Antigravity Port &amp; Process Commander
              </h1>
              <p className="text-xs text-gray-400">Windows Developer Local System Dashboard</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            <div className="flex items-center gap-2 bg-dark-900/50 border border-white/5 rounded-lg px-3 py-1.5 text-xs text-gray-400">
              <span>Auto-refresh:</span>
              <select value={refreshInterval} onChange={(e) => setRefreshInterval(Number(e.target.value))}
                className="bg-transparent border-none text-sky-400 font-medium cursor-pointer focus:ring-0">
                <option value={0}>Off</option>
                <option value={2}>2s</option>
                <option value={5}>5s</option>
                <option value={10}>10s</option>
              </select>
              {refreshInterval > 0 && (
                <span className="ml-1 px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-400 font-mono font-bold text-[10px]">{countdown}s</span>
              )}
            </div>
            <button onClick={() => fetchData()} disabled={loading}
              className="flex items-center gap-2 px-4 py-2 bg-sky-500/10 border border-sky-500/20 text-sky-400 rounded-lg hover:bg-sky-500/20 disabled:opacity-50 transition-all text-xs font-semibold relative">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Sync System
              {error && (
                <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500" title={`Error: ${error}`} />
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Stats Grid */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="glass-card rounded-2xl p-5 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block">Listening Ports</span>
              <span className="text-3xl font-extrabold text-white tracking-tight mt-1 inline-flex items-center gap-2">
                {stats.totalPorts}
                <span className="relative flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-sky-500" />
                </span>
              </span>
            </div>
            <div className="p-3 bg-sky-500/10 rounded-xl text-sky-400"><Activity className="w-6 h-6" /></div>
          </div>
          <div className="glass-card rounded-2xl p-5 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block">Dev Ports Active</span>
              <span className="text-3xl font-extrabold text-white tracking-tight mt-1">{stats.devPorts}</span>
            </div>
            <div className="p-3 bg-indigo-500/10 rounded-xl text-indigo-400"><Layers className="w-6 h-6" /></div>
          </div>
          <div className="glass-card rounded-2xl p-5 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block">Monitored RAM</span>
              <span className="text-3xl font-extrabold text-white tracking-tight mt-1">
                {stats.totalRAM} <span className="text-sm font-normal text-gray-400">MB</span>
              </span>
            </div>
            <div className="p-3 bg-emerald-500/10 rounded-xl text-emerald-400"><Cpu className="w-6 h-6" /></div>
          </div>

          {/* Quick Port Check */}
          <div className="glass-card rounded-2xl p-4 flex flex-col justify-center">
            <form onSubmit={handleCheckPort} className="flex gap-2">
              <div className="relative flex-grow">
                <input type="text" placeholder="Check port..." value={checkPortQuery}
                  onChange={(e) => setCheckPortQuery(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg glass-input focus:ring-1 focus:ring-sky-500 font-mono" />
                <SearchCheck className="absolute left-2.5 top-2 w-3.5 h-3.5 text-gray-400" />
              </div>
              <button type="submit" className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-medium transition-colors">Inspect</button>
            </form>
            {checkPortResult !== null && (
              <div className="mt-2 text-[11px] flex items-center justify-between border-t border-white/5 pt-2">
                {checkPortResult.inUse && checkPortResult.info ? (
                  <>
                    <span className="text-rose-400 font-medium inline-flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" />
                      {checkPortResult.info.processName}
                    </span>
                    <button
                      onClick={() => setKillModalData({ pid: checkPortResult.info!.pid, name: checkPortResult.info!.processName, port: checkPortResult.info!.port, commandLine: checkPortResult.info!.commandLine })}
                      className="text-rose-400 hover:text-rose-300 font-bold hover:underline">
                      Kill PID {checkPortResult.info.pid}
                    </button>
                  </>
                ) : (
                  <span className="text-emerald-400 font-medium inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> Port is free &amp; available
                  </span>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Tab + Search */}
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex bg-dark-900/50 p-1 border border-white/5 rounded-xl self-start">
            {(['ports', 'processes'] as const).map((tab) => (
              <button key={tab}
                onClick={() => { setActiveTab(tab); setSearchQuery(''); }}
                className={`px-5 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 flex items-center gap-2 ${
                  activeTab === tab
                    ? 'bg-sky-500/15 border border-sky-500/30 text-sky-300 shadow-md'
                    : 'text-gray-400 hover:text-white border border-transparent'
                }`}>
                {tab === 'ports' ? <Activity className="w-4 h-4" /> : <Layers className="w-4 h-4" />}
                {tab === 'ports' ? `Active Ports (${ports.length})` : `All Processes (${processes.length})`}
              </button>
            ))}
          </div>
          <div className="relative w-full md:max-w-md">
            <input type="text"
              placeholder={activeTab === 'ports' ? 'Search port, process, project, command...' : 'Search process, path, command...'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl glass-input text-sm" />
            <Search className="absolute left-3.5 top-3 w-4 h-4 text-gray-400" />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="absolute right-3.5 top-3 text-gray-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </section>

        {/* Data Table */}
        <section className="glass-card rounded-2xl overflow-hidden flex-grow flex flex-col min-h-[400px]">
          {loading ? (
            <div className="flex-grow flex flex-col items-center justify-center py-20">
              <RefreshCw className="w-10 h-10 text-sky-500 animate-spin mb-4" />
              <p className="text-gray-400 text-sm">Querying system metrics...</p>
            </div>
          ) : (error && (activeTab === 'ports' ? ports.length === 0 : processes.length === 0)) ? (
            <div className="flex-grow flex flex-col items-center justify-center p-8 text-center">
              <div className="p-4 bg-rose-500/10 text-rose-500 rounded-full mb-4"><AlertTriangle className="w-8 h-8" /></div>
              <h3 className="text-lg font-semibold text-white">System Error</h3>
              <p className="text-sm text-gray-400 max-w-md mt-2">{error}</p>
              <button onClick={() => fetchData()} className="mt-6 px-4 py-2 bg-rose-500/25 border border-rose-500/40 text-rose-200 rounded-lg hover:bg-rose-500/30 text-xs font-semibold transition-all">
                Retry
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto w-full flex-grow">
              {activeTab === 'ports' ? (
                filteredPorts.length === 0 ? (
                  <div className="p-20 text-center text-gray-400">No active ports matching your filter.</div>
                ) : (
                  <table className="w-full text-left border-collapse text-xs md:text-sm">
                    <thead>
                      <tr className="border-b border-white/5 bg-white/[0.02] sticky top-0">
                        <th className="p-4 font-semibold text-gray-400 cursor-pointer hover:text-white whitespace-nowrap" onClick={() => handleSortPorts('port')}>
                          Port <SortIcon field="port" active={sortPortsField === 'port'} asc={sortPortsAsc} />
                        </th>
                        <th className="p-4 font-semibold text-gray-400 cursor-pointer hover:text-white" onClick={() => handleSortPorts('protocol')}>
                          Proto <SortIcon field="protocol" active={sortPortsField === 'protocol'} asc={sortPortsAsc} />
                        </th>
                        <th className="p-4 font-semibold text-gray-400 cursor-pointer hover:text-white" onClick={() => handleSortPorts('processName')}>
                          Process / Identity <SortIcon field="processName" active={sortPortsField === 'processName'} asc={sortPortsAsc} />
                        </th>
                        <th className="p-4 font-semibold text-gray-400 cursor-pointer hover:text-white whitespace-nowrap" onClick={() => handleSortPorts('pid')}>
                          PID <SortIcon field="pid" active={sortPortsField === 'pid'} asc={sortPortsAsc} />
                        </th>
                        <th className="p-4 font-semibold text-gray-400 cursor-pointer hover:text-white whitespace-nowrap" onClick={() => handleSortPorts('cpu')}>
                          CPU <SortIcon field="cpu" active={sortPortsField === 'cpu'} asc={sortPortsAsc} />
                        </th>
                        <th className="p-4 font-semibold text-gray-400 cursor-pointer hover:text-white whitespace-nowrap" onClick={() => handleSortPorts('memory')}>
                          RAM <SortIcon field="memory" active={sortPortsField === 'memory'} asc={sortPortsAsc} />
                        </th>
                        <th className="p-4 font-semibold text-gray-400 hidden lg:table-cell">Executable</th>
                        <th className="p-4 font-semibold text-gray-400 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {filteredPorts.map((item, index) => {
                        const isDevPort = [3000, 3001, 5173, 8000, 8080, 8081, 5000, 4200, 4000].includes(item.port);
                        const identity = identifyProcess(item.processName, item.commandLine, item.path, item.description);
                        return (
                          <tr key={`${item.port}-${item.protocol}-${item.pid}-${index}`}
                            className={`hover:bg-white/[0.04] transition-colors group ${isDevPort ? 'bg-indigo-950/10' : ''}`}>
                            <td className="p-4 font-mono font-bold whitespace-nowrap">
                              <span className={`px-2 py-0.5 rounded text-xs ${isDevPort ? 'bg-sky-500/20 text-sky-300 ring-1 ring-sky-500/30' : 'bg-gray-800 text-gray-300'}`}>
                                :{item.port}
                              </span>
                            </td>
                            <td className="p-4">
                              <span className={`font-semibold text-xs px-2 py-0.5 rounded ${item.protocol === 'TCP' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-amber-500/10 text-amber-400'}`}>
                                {item.protocol}
                              </span>
                            </td>
                            <td className="p-4">
                              <ProcessNameCell
                                processName={item.processName}
                                commandLine={item.commandLine}
                                path={item.path}
                                description={item.description}
                              />
                            </td>
                            <td className="p-4 font-mono text-gray-300 whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                <span>{item.pid}</span>
                                <button onClick={() => handleCopyPid(item.pid)}
                                  className="text-gray-500 hover:text-white p-0.5 rounded opacity-0 group-hover:opacity-100 transition-all" title="Copy PID">
                                  {copiedPid === item.pid ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                                </button>
                              </div>
                            </td>
                            <td className="p-4 font-mono text-gray-300 whitespace-nowrap">
                              <span className={item.cpu > 10 ? 'text-amber-400 font-semibold' : ''}>
                                {item.cpu > 0 ? `${item.cpu}%` : '—'}
                              </span>
                            </td>
                            <td className="p-4 font-mono whitespace-nowrap">
                              <span className={item.memory > 300 ? 'text-amber-400 font-semibold' : 'text-gray-300'}>
                                {item.memory > 0 ? `${item.memory} MB` : '—'}
                              </span>
                            </td>
                            <td className="p-4 font-mono text-gray-500 text-xs hidden lg:table-cell max-w-[200px]">
                              <span className="truncate block hover:text-gray-300 transition-colors cursor-default" title={item.path}>
                                {item.path ? item.path.split('\\').pop() : <span className="italic text-gray-700">system</span>}
                              </span>
                            </td>
                            <td className="p-4 text-right">
                              <button
                                onClick={() => setKillModalData({ pid: item.pid, name: item.processName, port: item.port, commandLine: item.commandLine })}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 border rounded-lg text-xs font-semibold transition-all ${
                                  identity.category === 'system'
                                    ? 'bg-gray-700/40 border-gray-600/30 text-gray-500 hover:bg-rose-500/20 hover:border-rose-500/30 hover:text-rose-400'
                                    : 'bg-rose-500/10 hover:bg-rose-500/25 border-rose-500/20 hover:border-rose-500/40 text-rose-400 hover:text-rose-300'
                                }`}>
                                <Trash2 className="w-3.5 h-3.5" />
                                Kill
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )
              ) : (
                filteredProcesses.length === 0 ? (
                  <div className="p-20 text-center text-gray-400">No processes matching your query.</div>
                ) : (
                  <table className="w-full text-left border-collapse text-xs md:text-sm">
                    <thead>
                      <tr className="border-b border-white/5 bg-white/[0.02] sticky top-0">
                        <th className="p-4 font-semibold text-gray-400 cursor-pointer hover:text-white whitespace-nowrap" onClick={() => handleSortProcs('pid')}>
                          PID <SortIcon field="pid" active={sortProcsField === 'pid'} asc={sortProcsAsc} />
                        </th>
                        <th className="p-4 font-semibold text-gray-400 cursor-pointer hover:text-white" onClick={() => handleSortProcs('processName')}>
                          Process / Identity <SortIcon field="processName" active={sortProcsField === 'processName'} asc={sortProcsAsc} />
                        </th>
                        <th className="p-4 font-semibold text-gray-400 cursor-pointer hover:text-white whitespace-nowrap" onClick={() => handleSortProcs('cpu')}>
                          CPU <SortIcon field="cpu" active={sortProcsField === 'cpu'} asc={sortProcsAsc} />
                        </th>
                        <th className="p-4 font-semibold text-gray-400 cursor-pointer hover:text-white whitespace-nowrap" onClick={() => handleSortProcs('memory')}>
                          RAM <SortIcon field="memory" active={sortProcsField === 'memory'} asc={sortProcsAsc} />
                        </th>
                        <th className="p-4 font-semibold text-gray-400 hidden md:table-cell">Executable</th>
                        <th className="p-4 font-semibold text-gray-400 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {filteredProcesses.map((item, index) => {
                        const identity = identifyProcess(item.processName, item.commandLine, item.path, item.description);
                        return (
                          <tr key={`${item.pid}-${index}`} className="hover:bg-white/[0.04] transition-colors group">
                            <td className="p-4 font-mono text-gray-300 whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                <span>{item.pid}</span>
                                <button onClick={() => handleCopyPid(item.pid)}
                                  className="text-gray-500 hover:text-white p-0.5 rounded opacity-0 group-hover:opacity-100 transition-all" title="Copy PID">
                                  {copiedPid === item.pid ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                                </button>
                              </div>
                            </td>
                            <td className="p-4">
                              <ProcessNameCell
                                processName={item.processName}
                                commandLine={item.commandLine}
                                path={item.path}
                                description={item.description}
                              />
                            </td>
                            <td className="p-4 font-mono whitespace-nowrap">
                              <span className={item.cpu > 10 ? 'text-amber-400 font-semibold' : 'text-gray-300'}>
                                {item.cpu > 0 ? `${item.cpu}%` : '—'}
                              </span>
                            </td>
                            <td className="p-4 font-mono whitespace-nowrap">
                              <span className={item.memory > 300 ? 'text-amber-400 font-semibold' : 'text-gray-300'}>
                                {item.memory} MB
                              </span>
                            </td>
                            <td className="p-4 font-mono text-gray-500 text-xs hidden md:table-cell max-w-[200px]">
                              <span className="truncate block hover:text-gray-300 transition-colors" title={item.path}>
                                {item.path ? item.path.split('\\').pop() : <span className="italic text-gray-700">system</span>}
                              </span>
                            </td>
                            <td className="p-4 text-right">
                              <button
                                onClick={() => setKillModalData({ pid: item.pid, name: item.processName, commandLine: item.commandLine })}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 border rounded-lg text-xs font-semibold transition-all ${
                                  identity.category === 'system'
                                    ? 'bg-gray-700/40 border-gray-600/30 text-gray-500 hover:bg-rose-500/20 hover:border-rose-500/30 hover:text-rose-400'
                                    : 'bg-rose-500/10 hover:bg-rose-500/25 border-rose-500/20 hover:border-rose-500/40 text-rose-400 hover:text-rose-300'
                                }`}>
                                <Trash2 className="w-3.5 h-3.5" />
                                Kill
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )
              )}
            </div>
          )}
        </section>
      </div>

      {/* Kill Confirmation Modal */}
      {killModalData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-dark-950/80 backdrop-blur-md" onClick={() => setKillModalData(null)} />
          <div className="glass-card rounded-2xl max-w-md w-full p-6 relative border border-rose-500/30 shadow-2xl shadow-rose-950/20 z-10">
            <button onClick={() => setKillModalData(null)} className="absolute top-4 right-4 text-gray-400 hover:text-white">
              <X className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-3 text-rose-400 mb-5">
              <div className="p-2.5 bg-rose-500/15 rounded-xl border border-rose-500/30">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Terminate Process?</h3>
                <p className="text-xs text-rose-400/80">This action cannot be undone</p>
              </div>
            </div>
            <div className="space-y-4">
              <div className="p-4 bg-dark-950/60 border border-white/5 rounded-xl font-mono text-xs text-gray-300 space-y-2">
                <div><span className="text-gray-500">Name: </span><span className="text-white font-semibold">{killModalData.name}</span></div>
                <div><span className="text-gray-500">PID: </span><span className="text-white">{killModalData.pid}</span></div>
                {killModalData.port && <div><span className="text-gray-500">Port: </span><span className="text-sky-400 font-bold">:{killModalData.port}</span></div>}
                {killModalData.commandLine && (
                  <div className="border-t border-white/5 pt-2 mt-2">
                    <span className="text-gray-500 block mb-1 text-[10px] uppercase font-bold tracking-wider">Command:</span>
                    <div className="bg-black/40 p-2 rounded text-[10px] text-rose-300/80 break-all select-all max-h-24 overflow-y-auto border border-white/5 leading-relaxed">
                      {killModalData.commandLine}
                    </div>
                  </div>
                )}
              </div>
              <p className="text-xs text-gray-400 leading-relaxed">
                Terminating this process will immediately stop its execution. Any unsaved data will be lost.
              </p>
              <label className="flex items-center gap-2 cursor-pointer bg-dark-950/30 p-2.5 border border-white/5 rounded-lg">
                <input type="checkbox" checked={forceKill} onChange={(e) => setForceKill(e.target.checked)}
                  className="rounded border-white/10 bg-dark-900 text-rose-500 focus:ring-rose-500" />
                <div className="text-xs">
                  <span className="text-white font-semibold block">Force Termination (/F)</span>
                  <span className="text-[10px] text-gray-400">Instantly stop regardless of process state</span>
                </div>
              </label>
              <div className="flex gap-3 mt-2">
                <button onClick={() => setKillModalData(null)}
                  className="flex-grow py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 rounded-xl text-xs font-semibold transition-colors">
                  Cancel
                </button>
                <button onClick={handleKillProcess} disabled={isKilling}
                  className="flex-grow py-2.5 bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-2">
                  {isKilling ? <><RefreshCw className="w-3.5 h-3.5 animate-spin" /> Killing...</> : <><Trash2 className="w-3.5 h-3.5" /> Kill Process</>}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
