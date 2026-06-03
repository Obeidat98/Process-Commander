const { exec } = require('child_process');

/**
 * Execute a command and return stdout as a string
 */
function runCommand(command, options = {}) {
  return new Promise((resolve, reject) => {
    exec(command, { maxBuffer: 20 * 1024 * 1024, ...options }, (error, stdout, stderr) => {
      if (error) {
        reject(error);
      } else {
        resolve(stdout);
      }
    });
  });
}

/**
 * Parse netstat output into port/pid pairs.
 * Uses cmd.exe directly — no PowerShell, so results reflect the real system state.
 */
async function getNetstatPorts() {
  const stdout = await runCommand('netstat -ano', { shell: 'cmd.exe' });
  const lines = stdout.split('\n');
  const ports = [];

  for (let line of lines) {
    line = line.trim();
    if (!line.startsWith('TCP') && !line.startsWith('UDP')) continue;

    const parts = line.split(/\s+/);
    const protocol = parts[0];
    const localAddress = parts[1];
    const state = protocol === 'TCP' ? parts[3] : null;
    const pid = parseInt(protocol === 'TCP' ? parts[4] : parts[3], 10);

    // Only show listening/established ports (skip TIME_WAIT, etc.)
    if (protocol === 'TCP' && state !== 'LISTENING') continue;

    const lastColon = localAddress.lastIndexOf(':');
    const port = parseInt(localAddress.substring(lastColon + 1), 10);
    const ip = localAddress.substring(0, lastColon);

    if (!isNaN(port) && !isNaN(pid) && port > 0) {
      ports.push({ port, protocol, pid, localAddress: ip, state: state || 'ACTIVE' });
    }
  }

  return ports;
}

/**
 * Fetch process details for a set of PIDs using PowerShell.
 * This is a targeted query — much smaller scope and less likely to interfere.
 */
async function getProcessDetails(pidSet) {
  if (pidSet.size === 0) return new Map();

  const pidList = [...pidSet].join(',');
  const psScript = `
    $pids = @(${pidList});
    $cmdLines = @{};
    try {
      Get-CimInstance Win32_Process -Filter "ProcessId IN (${pidList})" |
        ForEach-Object { $cmdLines[[int]$_.ProcessId] = $_.CommandLine };
    } catch {}
    $results = @();
    foreach ($pid in $pids) {
      $proc = Get-Process -Id $pid -ErrorAction SilentlyContinue;
      $cmdLine = $cmdLines[[int]$pid];
      if ($cmdLine -eq $null) { $cmdLine = '' };
      $name = 'Unknown'; $path = ''; $cpu = 0; $mem = 0; $desc = '';
      if ($proc) {
        $name = $proc.ProcessName;
        try { $path = $proc.Path } catch {};
        try { if ($proc.CPU -ne $null) { $cpu = [Math]::Round($proc.CPU, 2) } } catch {};
        try { $mem = [Math]::Round($proc.WorkingSet64 / 1MB, 2) } catch {};
        try { $desc = $proc.Description } catch {};
      };
      $results += [PSCustomObject]@{
        pid = $pid; processName = $name; path = $path;
        cpu = $cpu; memory = $mem; description = $desc; commandLine = $cmdLine
      }
    };
    $results | ConvertTo-Json -Compress
  `.replace(/\n/g, ' ').replace(/\s+/g, ' ').trim();

  try {
    const raw = await runCommand(
      `powershell -NoProfile -ExecutionPolicy Bypass -Command "${psScript.replace(/"/g, '\\"')}"`,
      { shell: 'cmd.exe' }
    );
    if (!raw || !raw.trim()) return new Map();

    let data = JSON.parse(raw);
    if (!Array.isArray(data)) data = [data];

    const map = new Map();
    for (const item of data) {
      if (item && item.pid) {
        map.set(item.pid, {
          processName: item.processName || 'Unknown',
          path: item.path || '',
          cpu: item.cpu || 0,
          memory: item.memory || 0,
          description: item.description || '',
          commandLine: item.commandLine || ''
        });
      }
    }
    return map;
  } catch (err) {
    console.warn('[ProcessManager] Process detail query failed:', err.message);
    return new Map();
  }
}

/**
 * Fallback: get process name/memory from tasklist when PowerShell details fail.
 */
async function getTasklistMap() {
  try {
    const stdout = await runCommand('tasklist /fo csv /nh', { shell: 'cmd.exe' });
    const map = new Map();
    for (let line of stdout.split('\n')) {
      line = line.trim();
      if (!line) continue;
      const parts = line.split('","').map(p => p.replace(/"/g, ''));
      if (parts.length < 5) continue;
      const name = parts[0];
      const pid = parseInt(parts[1], 10);
      const memRaw = parts[4].replace(/[,.\s]/g, '').match(/(\d+)/);
      const mem = memRaw ? parseFloat((parseInt(memRaw[1], 10) / 1024).toFixed(2)) : 0;
      if (!isNaN(pid)) map.set(pid, { processName: name, memory: mem, path: '', cpu: 0, description: '', commandLine: '' });
    }
    return map;
  } catch {
    return new Map();
  }
}

/**
 * Main: get all listening ports merged with real process information.
 */
async function getPortsAndProcesses() {
  // Step 1: Get port→PID pairs using cmd netstat (no PS distortion)
  const netstatPorts = await getNetstatPorts();

  // Step 2: Collect unique PIDs
  const uniquePids = new Set(netstatPorts.map(p => p.pid));

  // Step 3: Get process details for those PIDs
  let processMap = await getProcessDetails(uniquePids);

  // Step 4: Fall back to tasklist if details are empty
  if (processMap.size === 0) {
    processMap = await getTasklistMap();
  }

  // Step 5: Merge
  return netstatPorts.map(entry => {
    const proc = processMap.get(entry.pid) || { processName: 'System', path: '', cpu: 0, memory: 0, description: '', commandLine: '' };
    return {
      port: entry.port,
      protocol: entry.protocol,
      pid: entry.pid,
      processName: proc.processName,
      path: proc.path,
      cpu: proc.cpu,
      memory: proc.memory,
      description: proc.description,
      localAddress: entry.localAddress,
      commandLine: proc.commandLine
    };
  });
}

/**
 * Get all running processes with details.
 */
async function getAllProcesses() {
  const psScript = `
    $cmdLines = @{};
    try {
      Get-CimInstance Win32_Process -ErrorAction SilentlyContinue |
        ForEach-Object { $cmdLines[[int]$_.ProcessId] = $_.CommandLine };
    } catch {}
    $results = @();
    Get-Process -ErrorAction SilentlyContinue | ForEach-Object {
      $pid = $_.Id;
      $cmdLine = $cmdLines[[int]$pid];
      if ($cmdLine -eq $null) { $cmdLine = '' };
      $path = ''; $cpu = 0; $mem = 0; $desc = '';
      try { $path = $_.Path } catch {};
      try { if ($_.CPU -ne $null) { $cpu = [Math]::Round($_.CPU, 2) } } catch {};
      try { $mem = [Math]::Round($_.WorkingSet64 / 1MB, 2) } catch {};
      try { $desc = $_.Description } catch {};
      $results += [PSCustomObject]@{
        Id = $pid; ProcessName = $_.ProcessName; Description = $desc;
        Path = $path; CPU = $cpu; Memory = $mem; CommandLine = $cmdLine
      }
    };
    $results | ConvertTo-Json -Compress
  `.replace(/\n/g, ' ').replace(/\s+/g, ' ').trim();

  try {
    const raw = await runCommand(
      `powershell -NoProfile -ExecutionPolicy Bypass -Command "${psScript.replace(/"/g, '\\"')}"`,
      { shell: 'cmd.exe' }
    );
    if (!raw || !raw.trim()) return getAllProcessesFallback();

    let data = JSON.parse(raw);
    if (!Array.isArray(data)) data = [data];

    return data
      .filter(item => item && item.Id)
      .map(item => ({
        pid: item.Id,
        processName: item.ProcessName,
        description: item.Description || '',
        path: item.Path || '',
        cpu: item.CPU ? parseFloat(item.CPU.toFixed(2)) : 0,
        memory: item.Memory || 0,
        commandLine: item.CommandLine || ''
      }));
  } catch (err) {
    console.warn('[ProcessManager] getAllProcesses PS failed, falling back:', err.message);
    return getAllProcessesFallback();
  }
}

/**
 * Fallback: list all processes via tasklist.
 */
async function getAllProcessesFallback() {
  try {
    const stdout = await runCommand('tasklist /fo csv /nh', { shell: 'cmd.exe' });
    const list = [];
    for (let line of stdout.split('\n')) {
      line = line.trim();
      if (!line) continue;
      const parts = line.split('","').map(p => p.replace(/"/g, ''));
      if (parts.length < 5) continue;
      const pid = parseInt(parts[1], 10);
      const memRaw = parts[4].replace(/[,.\s]/g, '').match(/(\d+)/);
      const mem = memRaw ? parseFloat((parseInt(memRaw[1], 10) / 1024).toFixed(2)) : 0;
      if (!isNaN(pid)) {
        list.push({ pid, processName: parts[0], description: '', path: '', cpu: 0, memory: mem, commandLine: '' });
      }
    }
    return list;
  } catch (err) {
    throw new Error('Failed to retrieve process list.');
  }
}

/**
 * Kill a process by PID.
 */
async function killProcess(pid, force = true) {
  if (isNaN(pid) || pid <= 0) throw new Error('Invalid PID');
  const cmd = force ? `taskkill /F /PID ${pid}` : `taskkill /PID ${pid}`;
  try {
    const output = await runCommand(cmd, { shell: 'cmd.exe' });
    return { success: true, message: output.trim() };
  } catch (err) {
    throw new Error(`Failed to terminate process ${pid}. It may require elevated permissions, or it has already exited.`);
  }
}

module.exports = { getPortsAndProcesses, getAllProcesses, killProcess };
