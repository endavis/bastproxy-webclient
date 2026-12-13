"""The ``web_integration`` task: it runs the web app against a real bastproxy checkout (#101).

The tests never start a proxy or npm: the starter, runner, waiter and stopper are injected, and
the real pieces (profile, port, readiness, stop) are tested alone. The live run is
``doit web_integration``.
"""

from __future__ import annotations

import json
import os
import signal
import socket
import subprocess
import sys
from collections.abc import Callable
from pathlib import Path
from typing import cast

import pytest

from tools.doit import web_integration as wi
from tools.doit.quality import task_code_check
from tools.doit.web_integration import ProxyProcess

REPO_ROOT = Path(__file__).resolve().parents[1]
WEB_ROOT = REPO_ROOT / "src" / "web"
posix_only = pytest.mark.skipif(
    sys.platform == "win32", reason="the task kills a POSIX process group; modes are POSIX"
)


class TestWiring:
    """The task builds first, stays out of ``check`` and runs an npm script that exists."""

    def test_depends_on_install_and_build(self) -> None:
        assert wi.task_web_integration()["task_dep"] == ["web_install", "web_build"]

    def test_is_not_part_of_check(self) -> None:
        assert "web_integration" not in task_code_check()["task_dep"]

    def test_the_npm_script_exists(self) -> None:
        scripts = json.loads((WEB_ROOT / "package.json").read_text(encoding="utf-8"))["scripts"]
        assert scripts["e2e:integration"] == "playwright test -c playwright.integration.config.ts"

    def test_the_fixture_plugin_ships_in_the_repository(self) -> None:
        assert (
            REPO_ROOT / wi.FIXTURE_PLUGINS / "menuview" / "plugin" / "_menuview.py.tmpl"
        ).is_file()


class TestCoreDir:
    def test_unset_names_the_variable(self) -> None:
        with pytest.raises(wi.IntegrationError, match="BASTPROXY_CORE_DIR is not set"):
            wi._core_dir({})

    def test_a_directory_without_the_package_is_refused(self, tmp_path: Path) -> None:
        with pytest.raises(wi.IntegrationError, match="holds no src/bastproxy"):
            wi._core_dir({"BASTPROXY_CORE_DIR": str(tmp_path)})

    def test_a_checkout_is_returned_resolved(self, tmp_path: Path) -> None:
        (tmp_path / "src" / "bastproxy").mkdir(parents=True)
        assert wi._core_dir({"BASTPROXY_CORE_DIR": str(tmp_path)}) == tmp_path.resolve()


class TestFreePort:
    def test_the_port_is_free(self) -> None:
        port = wi._free_port()
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", port))

    def test_excluded_ports_are_skipped(self, monkeypatch: pytest.MonkeyPatch) -> None:
        ports = iter([9999, 9998, 40001])

        class FakeSocket:
            def __enter__(self) -> FakeSocket:
                return self

            def __exit__(self, *args: object) -> None:
                return None

            def bind(self, address: tuple[str, int]) -> None:
                return None

            def getsockname(self) -> tuple[str, int]:
                return ("127.0.0.1", next(ports))

        monkeypatch.setattr(wi.socket, "socket", lambda *args, **kwargs: FakeSocket())
        assert wi._free_port() == 40001

    def test_the_reserved_ports_are_the_user_proxies(self) -> None:
        assert {9998, 9999} <= wi.RESERVED_PORTS


def _fixtures(tmp_path: Path) -> Path:
    fixtures = tmp_path / "fixtures" / "bpwce2e"
    (fixtures / "menuview").mkdir(parents=True)
    (fixtures / "__init__.py").write_text("", encoding="utf-8")
    (fixtures / "menuview" / "__init__.py").write_text("PLUGIN_NAME = 'x'\n", encoding="utf-8")
    return fixtures


class TestWriteProfile:
    def _write(self, tmp_path: Path) -> tuple[Path, str, str]:
        profile = tmp_path / "profile"
        profile.mkdir()
        dist = tmp_path / "dist"
        password, view = wi._write_profile(profile, 4321, dist, _fixtures(tmp_path))
        return profile, password, view

    def test_web_settings(self, tmp_path: Path) -> None:
        profile, _, _ = self._write(tmp_path)
        text = (profile / "data/plugins/plugins.core.web/settingvalues.txt").read_text("utf-8")
        values = json.loads(text)
        assert values["enabled"] is True
        assert values["port"] == 4321
        assert values["bindaddress"] == "127.0.0.1"
        assert values["clientdir"] == str(tmp_path / "dist")
        assert values["persistsessions"] is False

    def test_template_suffix_is_dropped_when_the_plugin_is_copied(self, tmp_path: Path) -> None:
        fixtures = _fixtures(tmp_path)
        (fixtures / "menuview" / "_view.py.tmpl").write_text("X = 1\n", encoding="utf-8")
        profile = tmp_path / "profile"
        profile.mkdir()
        wi._write_profile(profile, 4321, tmp_path / "dist", fixtures)
        copied = profile / "plugins" / "bpwce2e" / "menuview"
        assert (copied / "_view.py").read_text("utf-8") == "X = 1\n"
        assert not (copied / "_view.py.tmpl").exists()

    def test_plugins_to_load(self, tmp_path: Path) -> None:
        profile, _, _ = self._write(tmp_path)
        text = (profile / "data/plugins/plugins.core.pluginm/settingvalues.txt").read_text("utf-8")
        assert json.loads(text)["pluginstoload"] == [
            "plugins.test.cookbook",
            "plugins.bpwce2e.menuview",
            "plugins.bpwce2e.followview",
            "plugins.web.plugins",
        ]

    def test_passwords_are_distinct_and_stored(self, tmp_path: Path) -> None:
        profile, password, view = self._write(tmp_path)
        proxy = profile / "data/plugins/plugins.core.proxy"
        assert password != view
        assert len(password) >= 24
        assert (proxy / "proxypw").read_text("utf-8") == password
        assert (proxy / "proxypwview").read_text("utf-8") == view

    @posix_only
    def test_password_files_are_owner_only(self, tmp_path: Path) -> None:
        profile, _, _ = self._write(tmp_path)
        proxy = profile / "data/plugins/plugins.core.proxy"
        for name in ("proxypw", "proxypwview"):
            assert (proxy / name).stat().st_mode & 0o777 == 0o600

    def test_fixture_plugins_are_copied(self, tmp_path: Path) -> None:
        profile, _, _ = self._write(tmp_path)
        assert (profile / "plugins/bpwce2e/menuview/__init__.py").is_file()


_PATH_KEY = "PATH"


class TestProxyEnv:
    def test_profile_set_and_virtualenv_removed(self, tmp_path: Path) -> None:
        base = {
            "VIRTUAL_ENV": "/x",
            "UV_PYTHON": "3.12",
            _PATH_KEY: "/usr/bin",
            "BASTPROXY_HOME": "/y",
        }
        env = wi._proxy_env(tmp_path, base)
        assert env == {
            _PATH_KEY: "/usr/bin",
            "BASTPROXY_HOME": str(tmp_path),
            "UV_PROJECT_ENVIRONMENT": str(tmp_path / "core-venv"),
            "PYTHONDONTWRITEBYTECODE": "1",
        }

    def test_an_inherited_project_environment_is_replaced(self, tmp_path: Path) -> None:
        env = wi._proxy_env(tmp_path, {"UV_PROJECT_ENVIRONMENT": "/elsewhere/.venv"})
        assert env["UV_PROJECT_ENVIRONMENT"] == str(tmp_path / "core-venv")


class TestStartProxyLeavesCoreAlone:
    """The core checkout, and its own .venv, must never be touched."""

    def test_both_uv_commands_use_a_throwaway_environment(
        self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        core = tmp_path / "core"
        core.mkdir()
        profile = tmp_path / "profile"
        profile.mkdir()
        calls: list[tuple[list[str], dict[str, str]]] = []

        class Done:
            returncode = 0
            stdout = ""
            stderr = ""

        def fake_run(command: list[str], **kwargs: object) -> Done:
            calls.append((command, cast("dict[str, str]", kwargs["env"])))
            return Done()

        def fake_popen(command: list[str], **kwargs: object) -> object:
            calls.append((command, cast("dict[str, str]", kwargs["env"])))
            return object()

        monkeypatch.setattr(wi.subprocess, "run", fake_run)
        monkeypatch.setattr(wi.subprocess, "Popen", fake_popen)
        wi._start_proxy(core, profile, 4000)

        assert len(calls) == 2
        for command, env in calls:
            assert Path(env["UV_PROJECT_ENVIRONMENT"]) == profile / "core-venv"
            assert Path(env["UV_PROJECT_ENVIRONMENT"]) != core / ".venv"
            assert "--frozen" in command
        assert "--no-sync" in calls[1][0]


class FakeProcess:
    """A stand-in for ``Popen``: ``poll`` answers from a list, then keeps the last answer."""

    def __init__(self, polls: list[int | None], pid: int = 4242) -> None:
        self.polls = polls
        self.pid = pid
        self.returncode: int | None = None
        self.waits: list[float | None] = []
        self.wait_raises = False

    def poll(self) -> int | None:
        value = self.polls.pop(0) if len(self.polls) > 1 else self.polls[0]
        self.returncode = value
        return value

    def wait(self, timeout: float | None = None) -> int:
        self.waits.append(timeout)
        if self.wait_raises and timeout is not None:
            raise subprocess.TimeoutExpired("proxy", timeout)
        return 0


class TestWaitReady:
    def test_returns_when_the_login_page_answers_200(self, tmp_path: Path) -> None:
        answers = iter([None, 503, 200])
        urls: list[str] = []

        def status(url: str) -> int | None:
            urls.append(url)
            return next(answers)

        wi._wait_ready(
            FakeProcess([None]), "http://h:1", tmp_path, status=status, sleep=lambda _s: None
        )
        assert urls == ["http://h:1/login"] * 3

    def test_a_process_that_exited_fails_with_the_log_tail(self, tmp_path: Path) -> None:
        (tmp_path / "proxy-console.log").write_text("boom: bad setting\n", encoding="utf-8")
        with pytest.raises(wi.IntegrationError, match="exited with code 3") as info:
            wi._wait_ready(
                FakeProcess([3]),
                "http://h:1",
                tmp_path,
                status=lambda _u: None,
                sleep=lambda _s: None,
            )
        assert "boom: bad setting" in str(info.value)

    def test_a_timeout_fails_with_the_log_tail(self, tmp_path: Path) -> None:
        now = [0.0]

        def clock() -> float:
            return now[0]

        def sleep(seconds: float) -> None:
            now[0] += seconds * 100

        (tmp_path / "proxy-console.log").write_text("still starting\n", encoding="utf-8")
        with pytest.raises(wi.IntegrationError, match="did not answer") as info:
            wi._wait_ready(
                FakeProcess([None]),
                "http://h:1",
                tmp_path,
                status=lambda _u: 500,
                sleep=sleep,
                clock=clock,
                timeout=10,
            )
        assert "still starting" in str(info.value)

    def test_a_missing_log_is_said(self, tmp_path: Path) -> None:
        assert wi._log_tail(tmp_path) == "(no console log)"


class TestRunSuite:
    """The profile is deleted and the proxy stopped on every path."""

    def _run(
        self,
        tmp_path: Path,
        runner: Callable[[dict[str, str]], bool],
        waiter: Callable[[ProxyProcess, str, Path], None] | None = None,
        starter: Callable[[Path, Path, int], ProxyProcess] | None = None,
    ) -> tuple[Path, list[ProxyProcess], dict[str, object]]:
        profile = tmp_path / "web-integration-x"
        profile.mkdir()
        stopped: list[ProxyProcess] = []
        process = FakeProcess([None])
        started: dict[str, object] = {}

        def default_starter(core: Path, home: Path, port: int) -> ProxyProcess:
            started.update(core=core, home=home, port=port)
            return process

        self.result = None
        try:
            self.result = wi._run_suite(
                tmp_path / "core",
                profile,
                dist=tmp_path / "dist",
                fixtures=_fixtures(tmp_path),
                starter=starter or default_starter,
                runner=runner,
                waiter=waiter or (lambda _p, _u, _l: None),
                stopper=stopped.append,
                base_env={_PATH_KEY: "/usr/bin"},
            )
        finally:
            self.profile = profile
        return profile, stopped, started

    def test_a_passing_run_gets_the_url_and_passwords(self, tmp_path: Path) -> None:
        seen: dict[str, str] = {}

        def runner(env: dict[str, str]) -> bool:
            seen.update(env)
            return True

        profile, stopped, started = self._run(tmp_path, runner)
        assert self.result is True
        assert seen["BPWC_INTEGRATION_URL"].startswith("http://127.0.0.1:")
        assert seen["BPWC_INTEGRATION_PASSWORD"] != seen["BPWC_INTEGRATION_VIEW_PASSWORD"]
        assert seen[_PATH_KEY] == "/usr/bin"
        assert started["core"] == tmp_path / "core"
        assert len(stopped) == 1
        assert not profile.exists()

    def test_the_proxy_port_differs_from_the_web_port(self, tmp_path: Path) -> None:
        seen: dict[str, str] = {}

        def runner(env: dict[str, str]) -> bool:
            seen.update(env)
            return True

        _, _, started = self._run(tmp_path, runner)
        assert str(started["port"]) not in seen["BPWC_INTEGRATION_URL"]

    def test_a_failing_suite_returns_false_and_cleans_up(self, tmp_path: Path) -> None:
        profile, stopped, _ = self._run(tmp_path, lambda _env: False)
        assert self.result is False
        assert len(stopped) == 1
        assert not profile.exists()

    def test_a_raising_runner_still_cleans_up(self, tmp_path: Path) -> None:
        def runner(_env: dict[str, str]) -> bool:
            raise RuntimeError("npm vanished")

        with pytest.raises(RuntimeError, match="npm vanished"):
            self._run(tmp_path, runner)
        assert not self.profile.exists()

    def test_a_proxy_that_never_gets_ready_is_stopped_and_cleaned_up(self, tmp_path: Path) -> None:
        def waiter(_process: ProxyProcess, _url: str, _log: Path) -> None:
            raise wi.IntegrationError("not ready")

        ran: list[bool] = []

        def runner(_env: dict[str, str]) -> bool:
            ran.append(True)
            return True

        with pytest.raises(wi.IntegrationError, match="not ready"):
            self._run(tmp_path, runner, waiter=waiter)
        assert ran == []
        assert not self.profile.exists()

    def test_a_failed_start_leaves_nothing_to_stop(self, tmp_path: Path) -> None:
        def starter(_core: Path, _home: Path, _port: int) -> ProxyProcess:
            raise wi.IntegrationError("uv sync failed")

        with pytest.raises(wi.IntegrationError, match="uv sync failed"):
            self._run(tmp_path, lambda _env: True, starter=starter)
        assert not self.profile.exists()


class TestAction:
    def test_windows_is_refused(self, monkeypatch: pytest.MonkeyPatch) -> None:
        monkeypatch.setattr(wi.sys, "platform", "win32")
        assert wi._integration_action() is False

    @posix_only
    def test_an_unset_core_dir_fails_without_raising(self, monkeypatch: pytest.MonkeyPatch) -> None:
        monkeypatch.delenv("BASTPROXY_CORE_DIR", raising=False)
        assert wi._integration_action() is False


@posix_only
class TestStopProxy:
    def test_an_exited_process_is_left_alone(self, monkeypatch: pytest.MonkeyPatch) -> None:
        calls: list[tuple[int, int]] = []
        monkeypatch.setattr(wi.os, "killpg", lambda pid, sig: calls.append((pid, sig)))
        wi._stop_proxy(FakeProcess([0]))
        assert calls == []

    def test_sigterm_is_enough_when_it_exits(self, monkeypatch: pytest.MonkeyPatch) -> None:
        calls: list[tuple[int, int]] = []
        monkeypatch.setattr(wi.os, "killpg", lambda pid, sig: calls.append((pid, sig)))
        process = FakeProcess([None])
        wi._stop_proxy(process, timeout=3)
        assert calls == [(4242, signal.SIGTERM)]
        assert process.waits == [3]

    def test_sigkill_follows_when_sigterm_is_ignored(self, monkeypatch: pytest.MonkeyPatch) -> None:
        calls: list[tuple[int, int]] = []
        monkeypatch.setattr(wi.os, "killpg", lambda pid, sig: calls.append((pid, sig)))
        process = FakeProcess([None])
        process.wait_raises = True
        wi._stop_proxy(process, timeout=3)
        assert calls == [(4242, signal.SIGTERM), (4242, signal.SIGKILL)]

    def test_a_vanished_group_is_not_an_error(self, monkeypatch: pytest.MonkeyPatch) -> None:
        def gone(pid: int, sig: int) -> None:
            raise ProcessLookupError

        monkeypatch.setattr(wi.os, "killpg", gone)
        wi._stop_proxy(FakeProcess([None]))

    def test_a_real_group_is_stopped(self, tmp_path: Path) -> None:
        process = subprocess.Popen(
            [sys.executable, "-c", "import time; time.sleep(60)"], start_new_session=True
        )
        wi._stop_proxy(process, timeout=10)
        assert process.poll() is not None
        with pytest.raises(ProcessLookupError):
            os.killpg(process.pid, 0)
