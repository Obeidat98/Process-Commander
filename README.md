# 🛡️ Port & Process Commander

> **A high-efficiency, premium local dashboard for Windows developers to monitor, search, and terminate running processes and network port occupations in real-time.**

Never lose track of runaway development servers, background databases, or zombie processes. **Port & Process Commander** correlates system ports and process PIDs instantly, provides intelligent auto-categorization of dev servers, and allows you to terminate them with a single click.

---

## 🚀 The Developer's Pain Point

Every developer knows the frustration:
- You close a terminal pane in VS Code or WebStorm, but the server (e.g., Node, Python, Vite) keeps running in the background.
- You try to restart your dev server, only to get: `Error: listen EADDRINUSE: address already in use :::3000`.
- You forget the command to find which PID is using the port, or how to run `taskkill` with the right flags.
- When you look at system process lists, they all look like generic `node.exe` or `powershell.exe` with no context on what project they belong to.

**Port & Process Commander solves this by providing a local, beautiful single-screen glassmorphic cockpit for all your active ports and processes.**

---

## ✨ Features

### 📡 1. Active Ports Directory (Real-Time)
*   **Automatic Correlation**: Instantly links listening ports (TCP/UDP) with their actual PID, process name, memory footprint, CPU usage, and file path.
*   **Dev Port Highlights**: Web development ports (e.g., `3000`, `3001`, `5000`, `5173`, `8000`, `8080`, `8081`) are visually highlighted so you can spot them immediately.

### 🧠 2. Process Intelligence Engine
Instead of seeing a sea of identical `node.exe` or `powershell.exe` names, the Commander analyzes execution commands and command-line arguments to automatically tag and color-code process types:
*   🟢 **Node.js / React / Next.js / Vite** dev tools.
*   🐍 **Python / Django / FastAPI / Flask** utilities.
*   🤖 **AI / ML / Speech / TTS / LLM** processes.
*   🗄️ **Databases** (PostgreSQL, Redis, MySQL, MongoDB).
*   🌐 **Browsers & DevTools**.
*   💻 **Shells & Scripts** (PowerShell, CMD, Bash).
*   🎨 **IDEs & Code Editors** (VS Code, Cursor, JetBrains).

### 🔍 3. Quick Port Inspector
*   Need to inspect a specific port? Type any port number (e.g. `8080`) into the search bar.
*   The Commander will immediately identify if it is in use, display the process details, and offer a one-click **Force Kill** button.

### ⚡ 4. 1-Click Smart Termination
*   **Graceful or Forced**: Choose between normal termination or **Force Kill** (uses Windows native `taskkill /F`).
*   **Secure Overlays**: Safe confirmation dialogs prevent accidental system-critical process terminations.
*   **Clipboard Copy**: Single-click PID copy shortcut for manual terminal commands.

### 🎨 5. Premium Glassmorphic User Interface
*   Designed with a stunning, modern dark theme.
*   Features frosted translucent cards, dynamic background glow blobs, micro-animations, and smooth transitions.
*   **Polling Controller**: Custom auto-refresh intervals (Off, 2s, 5s, 10s) with an active visual countdown ring.

---

## 🛠️ Architecture & Tech Stack

This project is structured as a single-port full-stack web application designed to run locally with zero cloud dependencies:

*   **Frontend**: React (Vite) + TypeScript + Tailwind CSS (styled with a premium glassmorphic custom theme) + Lucide Icons.
*   **Backend**: Node.js + Express (runs on port `3001`), utilizing a specialized Windows command execution engine:
    *   Uses native cmd/netstat execution for instant port binding extraction.
    *   Enriches process diagnostics using optimized Windows PowerShell queries (`Get-Process`).
    *   Safely serves the pre-built frontend statically.

---

## 📦 Getting Started

### Prerequisites

*   **Windows OS** (optimized for Windows 10/11 command execution).
*   **Node.js** (v18.0.0 or higher).

### Installation

1.  **Clone the repository**:
    ```bash
    git clone https://github.com/Obeidat98/Process-Commander.git
    cd Process-Commander
    ```

2.  **Install dependencies**:
    ```bash
    npm run install:all
    ```
    *(This installs both backend dependencies and frontend client packages).*

---

## ⚡ Running the Application

### Option A: The 1-Click Windows Launcher (Recommended)
Simply double-click the `run.bat` script in the root directory. It will:
1. Verify Node.js is installed.
2. Install dependencies automatically if missing.
3. Build the frontend production bundle if not already built.
4. Launch the backend Express server.
5. Automatically open the browser dashboard at `http://localhost:3001`.

### Option B: Manual Command Line Execution
1. **Build the client**:
   ```bash
   npm run build
   ```
2. **Start the backend production server**:
   ```bash
   npm start
   ```
3. Open your browser and navigate to `http://localhost:3001`.

---

## 🔧 Development Workflow

If you want to modify or contribute to the dashboard:

1. **Start the Development Servers concurrently**:
   ```bash
   npm run dev
   ```
   This will run:
   *   Express API Server on `http://localhost:3001` with hot-reload (`nodemon`).
   *   Vite Client Server on `http://localhost:5173` with Fast Refresh.

---

## 📁 Repository Directory Structure

```
Process-Commander/
├── backend/
│   ├── processManager.js   # PowerShell script executors & command parser
│   └── server.js           # Express API endpoints & static serving
├── docs/
│   ├── FEATURES.md         # Documented app features
│   └── CHANGELOG.md        # Change and version history
├── frontend/
│   ├── src/
│   │   ├── App.tsx         # Main UI, categorization logic & widgets
│   │   └── main.tsx
│   ├── index.html
│   ├── vite.config.ts
│   └── package.json
├── package.json            # Root configuration scripts (npm run dev/start)
├── run.bat                 # One-click Windows startup script
└── .gitignore              # Dependency & build filters
```

---

## 📄 License

This project is licensed under the MIT License - see the LICENSE file details.

---

*Crafted with 💻 by a developer, for developers. Stop running command-line gymnastics and command your ports!*
