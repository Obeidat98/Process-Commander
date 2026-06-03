# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to semantic versioning mapping onto the system configuration digits format `V.XX.XX.XX.XX`.

## [V.01.00.01.00] - 2026-06-03

### Added
- **Project Documentation**: Created a detailed, professional, and visually structured `README.md` to guide developers through setup, core capabilities, architecture, scripts, and workflows.
- **Repository Setup**: Initialized and configured `.gitignore` to prevent committing build outputs (`dist/`) and node packages.
- **GitHub Launch**: Pushed the local repository to GitHub (`https://github.com/Obeidat98/Process-Commander.git`).

## [V.01.00.00.00] - 2026-06-02

### Added
- **Initial Release**: Full implementation of the Process & Port Commander.
- **Backend Service**:
  - Express API server running on port `3001`.
  - PowerShell scripting parser for high-performance process and listening TCP/UDP port mapping.
  - Fail-safe engine with automatic fallback to cmd `netstat -ano` and `tasklist` commands.
  - Native Windows `taskkill` integration supporting graceful and forced (`/F`) process termination.
- **Frontend Dashboard**:
  - React + TypeScript client bundled using Vite.
  - Tailwind CSS integration with a dark-mode first design system.
  - Active Ports directory with highlighted developer dev ports.
  - Full system Process directory with CPU, Memory, and PID search/sort.
  - Quick Port Inspector widget for testing port availability and running direct process termination.
  - Auto-refresh scheduler with manual refresh overrides.
  - Dynamic Toast alert feedback and safety confirmation modals.
- **Launcher Scripts**:
  - Double-clickable `run.bat` script for easy startup.
