"""Cross-platform dev runner for WInTheChat services."""

from __future__ import annotations

import argparse
import os
import signal
import subprocess
import sys
import threading
import time
from pathlib import Path


def stream_output(name: str, proc: subprocess.Popen[str]) -> None:
    assert proc.stdout is not None
    for line in proc.stdout:
        print(f"[{name}] {line}", end="")


def start_process(name: str, cmd: list[str], cwd: Path) -> tuple[subprocess.Popen[str], threading.Thread]:
    proc = subprocess.Popen(
        cmd,
        cwd=str(cwd),
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1,
    )
    thread = threading.Thread(target=stream_output, args=(name, proc), daemon=True)
    thread.start()
    return proc, thread


def terminate_all(processes: list[subprocess.Popen[str]]) -> None:
    for proc in processes:
        if proc.poll() is None:
            proc.terminate()
    for proc in processes:
        if proc.poll() is None:
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--mcp-port", type=int, default=9000)
    parser.add_argument("--api-port", type=int, default=8000)
    args = parser.parse_args()

    root = Path(__file__).resolve().parents[1]
    venv_python = root / ".venv311" / "Scripts" / "python.exe"
    python = str(venv_python) if venv_python.exists() else sys.executable
    npm_cmd = "npm.cmd" if os.name == "nt" else "npm"
    processes: list[subprocess.Popen[str]] = []

    def handle_signal(signum: int, _frame: object) -> None:
        print(f"\nStopping services (signal {signum})...")
        terminate_all(processes)
        raise SystemExit(130)

    signal.signal(signal.SIGINT, handle_signal)
    signal.signal(signal.SIGTERM, handle_signal)

    mcp_cmd = [python, "-m", "fastmcp_server.server"]
    api_cmd = [python, "-m", "uvicorn", "backend.app.main:app", "--reload", "--port", str(args.api_port)]
    frontend_cmd = [npm_cmd, "run", "dev"]

    mcp_proc, _ = start_process("mcp", mcp_cmd, root)
    processes.append(mcp_proc)
    time.sleep(2)

    api_proc, _ = start_process("api", api_cmd, root)
    processes.append(api_proc)
    time.sleep(1)

    frontend_proc, _ = start_process("frontend", frontend_cmd, root / "frontend")
    processes.append(frontend_proc)

    print(
        "All services launched. Press Ctrl+C to stop.\n"
        f"  FastMCP:  http://localhost:{args.mcp_port}\n"
        f"  FastAPI:  http://localhost:{args.api_port}\n"
        "  Frontend: http://localhost:3000"
    )

    try:
        while True:
            for proc in processes:
                code = proc.poll()
                if code is not None:
                    print(f"Process exited early with code {code}. Shutting down remaining services...")
                    terminate_all(processes)
                    return code
            time.sleep(0.5)
    except KeyboardInterrupt:
        print("\nStopping services...")
        terminate_all(processes)
        return 130


if __name__ == "__main__":
    raise SystemExit(main())
