# Port & Process Commander Features

A high-efficiency local development utility for Windows that aggregates, monitors, and controls running processes and system listening ports.

## Core Features

### 📡 Active Ports Dashboard
- **Real-Time Port Registry**: Lists all active listening TCP connections and UDP endpoints on the local machine.
- **Auto-Mapping**: Automatically correlates PIDs with process names, memory footprints, CPU percentages, and executable paths.
- **Port Highlighting**: Visual highlights for common web development ports (e.g., `3000`, `3001`, `5000`, `5173`, `8000`, `8080`, `8081`) for immediate identification of runaway developer dev servers.

### ⚙️ System Process Inspector
- **Full Process Directory**: Lists all running system processes.
- **Interactive Sorting**: Instantly sort processes by CPU usage, Memory footprint, PID, or name to find resource hogs.
- **Executable Paths**: Hover/inspect details to see exactly where a process is running from on the disk.

### 🔍 Quick Port Inspector
- **Instant Occupancy Check**: Search for any specific port number (e.g. `8080`) to see if it is in use.
- **Direct Action**: If a port is occupied, the inspector displays the process name and provides a one-click button to kill the occupying PID.

### ⚡ Smart Termination Engine
- **Taskkill Integration**: Terminates processes using the Windows native `taskkill` utility.
- **Force Kill Control**: Support for Force Termination (`/F` flag) to immediately halt processes that are stuck or unresponsive.
- **Copy PID Shortcuts**: Fast-copy PID values to the clipboard for external terminal operations.

### 🎨 Premium Glassmorphic User Interface
- **Dark Mode First**: Curated harmonious colors matching modern professional dashboards.
- **Glassmorphism Theme**: Frosted translucent cards, background light-blur blobs, and subtle hover glow animations.
- **Auto-Refresh Engine**: Configurable polling intervals (Off, 2s, 5s, 10s) with a visual countdown timer.
- **Inline Notification System**: Smooth toast overlays for success or failure operations.
- **Clean Responsive Grid**: Fully responsive layout adapting from standard terminals to high-resolution developer monitors.
