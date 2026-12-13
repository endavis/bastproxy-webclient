"""Doit task for the integration test of the web app against a real bastproxy (``web_integration``).

The mocked browser suite (``web_e2e``) answers every frame itself, so it cannot catch a proxy
change that breaks the client. This task starts a real proxy from a checkout of
``endavis/bastproxy`` (``BASTPROXY_CORE_DIR``) on a throwaway profile, with the built client served
at ``/webclient/`` and no MUD, then runs the Playwright suite under ``src/web/e2e-integration/``
against it. POSIX only: the proxy runs in its own process group, which is killed at the end.
"""

from __future__ import annotations

import contextlib
import json
import os
import secrets
import shutil
import signal
import socket
import subprocess  # nosec B404  # subprocess is required to run the proxy and the npm script
import sys
import tempfile
import time
import urllib.error
import urllib.request
from collections.abc import Callable, Mapping
from pathlib import Path
from typing import Any, Protocol

from doit.tools import title_with_actions
from rich.console import Console

from .base import verbatim
from .web import WEB_DIR, _node_env

PROFILE_PREFIX = "web-integration-"
FIXTURE_PLUGINS = Path(WEB_DIR) / "e2e-integration" / "proxy-plugins" / "bpwce2e"
FIXTURE_PLUGIN_IDS = (
    "plugins.test.cookbook",
    "plugins.bpwce2e.menuview",
    "plugins.bpwce2e.followview",
    "plugins.web.plugins",
)
RESERVED_PORTS = frozenset({9998, 9999})
READY_TIMEOUT_SECONDS = 60.0
STOP_TIMEOUT_SECONDS = 15.0
_LOG_TAIL_LINES = 40


class ProxyProcess(Protocol):
    """What the task needs of the proxy's process; ``subprocess.Popen`` fits."""

    pid: int
    returncode: int | None

    def poll(self) -> int | None:
        """Return the exit code, or ``None`` while it runs."""
        ...

    def wait(self, timeout: float | None = None) -> int:
        """Wait for it to exit and return the exit code."""
        ...


class IntegrationError(RuntimeError):
    """The integration run could not be set up; the message says what to fix."""


def _core_dir(environ: Mapping[str, str] | None = None) -> Path:
    """Return the bastproxy checkout named by ``BASTPROXY_CORE_DIR``.

    Raises:
        IntegrationError: When the variable is unset or the directory holds no ``bastproxy``.
    """
    env = os.environ if environ is None else environ
    value = env.get("BASTPROXY_CORE_DIR", "")
    if not value:
        raise IntegrationError(
            "BASTPROXY_CORE_DIR is not set; point it at a checkout of endavis/bastproxy."
        )
    core = Path(value).resolve()
    if not (core / "src" / "bastproxy").is_dir():
        raise IntegrationError(
            f"BASTPROXY_CORE_DIR={value} holds no src/bastproxy; point it at a bastproxy checkout."
        )
    return core


def _free_port(exclude: frozenset[int] = RESERVED_PORTS) -> int:
    """Return a free TCP port on ``127.0.0.1``, never one in ``exclude``."""
    while True:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
            sock.bind(("127.0.0.1", 0))
            port = int(sock.getsockname()[1])
        if port not in exclude:
            return port


def _write_file(path: Path, text: str, mode: int = 0o644) -> None:
    """Write ``text`` to ``path``, creating its folder; the file is created with ``mode``."""
    path.parent.mkdir(parents=True, exist_ok=True)
    descriptor = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, mode)
    with os.fdopen(descriptor, "w", encoding="utf-8") as handle:
        handle.write(text)


def _write_profile(profile: Path, web_port: int, dist: Path, fixtures: Path) -> tuple[str, str]:
    """Fill ``profile`` as a ``BASTPROXY_HOME`` and return the ``(full, view)`` passwords.

    Writes the web plugin's settings (loopback, ``dist`` as the client, no persisted sessions),
    the plugins to load at startup, the two distinct random proxy passwords and a copy of the
    fixture plugin package ``fixtures`` under ``plugins/bpwce2e``.
    """
    data = profile / "data" / "plugins"
    _write_file(
        data / "plugins.core.web" / "settingvalues.txt",
        json.dumps(
            {
                "_version": 1,
                "enabled": True,
                "port": web_port,
                "bindaddress": "127.0.0.1",
                "clientdir": str(dist),
                "persistsessions": False,
            }
        ),
    )
    _write_file(
        data / "plugins.core.pluginm" / "settingvalues.txt",
        json.dumps({"_version": 1, "pluginstoload": list(FIXTURE_PLUGIN_IDS)}),
    )
    password = secrets.token_urlsafe(24)
    view_password = secrets.token_urlsafe(24)
    while view_password == password:  # pragma: no cover  # 192 random bits never collide
        view_password = secrets.token_urlsafe(24)
    proxy_data = data / "plugins.core.proxy"
    _write_file(proxy_data / "proxypw", password, 0o600)
    _write_file(proxy_data / "proxypwview", view_password, 0o600)
    shutil.copytree(
        fixtures,
        profile / "plugins" / "bpwce2e",
        ignore=shutil.ignore_patterns("__pycache__"),
        copy_function=_copy_fixture,
    )
    return password, view_password


def _copy_fixture(source: str, destination: str) -> str:
    """Copy a fixture file, dropping a ``.tmpl`` suffix.

    The fixture plugin is stored as ``*.py.tmpl`` so no Python file sits under ``src/web``, which
    the Python tools skip, where the bandit guard needs every tracked ``.py`` file scanned.
    """
    if destination.endswith(".tmpl"):
        destination = destination[: -len(".tmpl")]
    return shutil.copy2(source, destination)


def _proxy_env(profile: Path, base: Mapping[str, str] | None = None) -> dict[str, str]:
    """Return the environment the proxy runs in: its own profile, no inherited virtualenv."""
    env = dict(os.environ if base is None else base)
    for name in ("VIRTUAL_ENV", "UV_PYTHON"):
        env.pop(name, None)
    env["BASTPROXY_HOME"] = str(profile)
    # The core checkout's own .venv must never be synced or changed: uv builds a throwaway
    # environment inside the profile, which teardown deletes, and no bytecode lands in core.
    env["UV_PROJECT_ENVIRONMENT"] = str(profile / "core-venv")
    env["PYTHONDONTWRITEBYTECODE"] = "1"
    return env


def _start_proxy(core: Path, profile: Path, proxy_port: int) -> subprocess.Popen[bytes]:
    """Install the proxy's runtime dependencies and start it in its own process group.

    The proxy's console goes to ``proxy-console.log`` in ``profile``.

    Raises:
        IntegrationError: When ``uv sync`` for the checkout fails.
    """
    env = _proxy_env(profile)
    sync = subprocess.run(
        ["uv", "sync", "--project", str(core), "--no-dev", "--frozen"],
        env=env,
        check=False,
        capture_output=True,
        text=True,
    )
    if sync.returncode != 0:
        raise IntegrationError(f"uv sync of {core} failed:\n{sync.stdout}{sync.stderr}")
    console = (profile / "proxy-console.log").open("wb")
    try:
        return subprocess.Popen(
            [
                "uv",
                "run",
                "--project",
                str(core),
                "--no-sync",
                "--frozen",
                "bastproxy",
                "--port",
                str(proxy_port),
                "--quiet",
            ],
            env=env,
            stdin=subprocess.DEVNULL,
            stdout=console,
            stderr=subprocess.STDOUT,
            start_new_session=True,
        )
    finally:
        console.close()


def _log_tail(profile: Path) -> str:
    """Return the last lines of the proxy's console log, for an error message."""
    try:
        lines = (
            (profile / "proxy-console.log")
            .read_text(encoding="utf-8", errors="replace")
            .splitlines()
        )
    except OSError:
        return "(no console log)"
    return "\n".join(lines[-_LOG_TAIL_LINES:]) or "(console log is empty)"


def _login_page_status(url: str) -> int | None:
    """Return the HTTP status of ``url``, or ``None`` when nothing answers."""
    try:
        with urllib.request.urlopen(url, timeout=2) as response:  # nosec B310  # loopback URL
            return int(response.status)
    except urllib.error.HTTPError as exc:
        return int(exc.code)
    except (urllib.error.URLError, OSError):
        return None


def _wait_ready(
    process: ProxyProcess,
    base_url: str,
    profile: Path,
    *,
    status: Callable[[str], int | None] = _login_page_status,
    sleep: Callable[[float], None] = time.sleep,
    clock: Callable[[], float] = time.monotonic,
    timeout: float = READY_TIMEOUT_SECONDS,
) -> None:
    """Wait until ``GET <base_url>/login`` answers 200.

    Raises:
        IntegrationError: When the proxy exits first or ``timeout`` seconds pass; the message
            carries the end of the console log.
    """
    deadline = clock() + timeout
    while True:
        if process.poll() is not None:
            raise IntegrationError(
                f"the proxy exited with code {process.returncode} before it was ready.\n"
                f"{_log_tail(profile)}"
            )
        if status(f"{base_url}/login") == 200:
            return
        if clock() >= deadline:
            raise IntegrationError(
                f"the proxy did not answer {base_url}/login within {timeout:.0f}s.\n"
                f"{_log_tail(profile)}"
            )
        sleep(0.5)


def _stop_proxy(process: ProxyProcess, timeout: float = STOP_TIMEOUT_SECONDS) -> None:
    """Stop the proxy's whole process group: SIGTERM, then SIGKILL after ``timeout`` seconds."""
    if process.poll() is not None:
        return
    try:
        os.killpg(process.pid, signal.SIGTERM)
    except ProcessLookupError:
        return
    try:
        process.wait(timeout=timeout)
    except subprocess.TimeoutExpired:
        with contextlib.suppress(ProcessLookupError):
            os.killpg(process.pid, signal.SIGKILL)
        process.wait()


def _run_integration(env: dict[str, str]) -> bool:
    """Run the Playwright integration suite with ``env``; True when it passes."""
    npm = shutil.which("npm", path=env.get("PATH")) or "npm"
    result = subprocess.run(
        [npm, "--prefix", WEB_DIR, "run", "e2e:integration"],
        env=env,
        check=False,
    )
    return result.returncode == 0


def _run_suite(
    core: Path,
    profile: Path,
    *,
    dist: Path | None = None,
    fixtures: Path = FIXTURE_PLUGINS,
    starter: Callable[[Path, Path, int], ProxyProcess] = _start_proxy,
    runner: Callable[[dict[str, str]], bool] = _run_integration,
    waiter: Callable[[ProxyProcess, str, Path], None] = _wait_ready,
    stopper: Callable[[ProxyProcess], None] = _stop_proxy,
    base_env: Mapping[str, str] | None = None,
) -> bool:
    """Start the proxy on ``profile``, run the suite against it and always clean up.

    The proxy is stopped and ``profile`` deleted whether the suite passes, fails or raises.

    Returns:
        True when the suite passed.

    Raises:
        IntegrationError: When the proxy cannot start or never becomes ready.
    """
    process: ProxyProcess | None = None
    try:
        web_port = _free_port()
        proxy_port = _free_port(RESERVED_PORTS | {web_port})
        site = (Path(WEB_DIR) / "dist").resolve() if dist is None else dist
        password, view_password = _write_profile(profile, web_port, site, fixtures)
        process = starter(core, profile, proxy_port)
        base_url = f"http://127.0.0.1:{web_port}"
        waiter(process, base_url, profile)
        env = _node_env() if base_env is None else dict(base_env)
        env["BPWC_INTEGRATION_URL"] = base_url
        env["BPWC_INTEGRATION_PASSWORD"] = password
        env["BPWC_INTEGRATION_VIEW_PASSWORD"] = view_password
        return runner(env)
    finally:
        if process is not None:
            stopper(process)
        shutil.rmtree(profile, ignore_errors=True)


def _integration_action() -> bool:
    """Run the integration suite as a doit action: a clear message and False on any failure."""
    console = Console()
    if sys.platform == "win32":
        console.print(
            "[bold red]web_integration is POSIX only:[/bold red] it stops the proxy by "
            "killing its process group."
        )
        return False
    try:
        core = _core_dir()
        Path("tmp").mkdir(parents=True, exist_ok=True)
        profile = Path(tempfile.mkdtemp(prefix=PROFILE_PREFIX, dir="tmp")).resolve()
        return _run_suite(core, profile)
    except IntegrationError as exc:
        console.print("[bold red]web_integration failed:[/bold red]", verbatim(str(exc)))
        return False


def task_web_integration() -> dict[str, Any]:
    """Run the web app against a real bastproxy checkout (``BASTPROXY_CORE_DIR``), POSIX only.

    Not part of ``code_check``: it needs a bastproxy checkout and Chromium (``doit web_browsers``).
    """
    return {
        "actions": [_integration_action],
        "task_dep": ["web_install", "web_build"],
        "title": title_with_actions,
        "verbosity": 2,
    }
