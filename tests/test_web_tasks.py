"""The web app's doit tasks, its CSP checks and its checks of planted violations (#7).

``tools/doit/web.py`` wraps npm scripts for the Svelte app under ``src/web/``. The wiring tests
need no Node. The planted-violation tests copy the app into ``tmp_path``, plant one violation,
and run the real npm script; they need ``src/web/node_modules`` (``doit web_install``) and skip
without it. CI installs it in the coverage job, so they run there.
"""

from __future__ import annotations

import datetime
import os
import shutil
import subprocess
import sys
import zipfile
from collections.abc import Callable
from pathlib import Path
from typing import Any, ClassVar, NoReturn

import pytest
from doit.action import CmdAction

from tools.doit import web
from tools.doit.build import _unexpected_app_members
from tools.doit.maintenance import task_code_cleanup
from tools.doit.quality import (
    task_code_check,
    task_code_deadcode,
    task_code_format,
    task_code_format_check,
    task_code_lint,
    task_code_type_check,
)
from tools.doit.security import task_deps_audit, task_deps_licenses, task_deps_sbom
from tools.doit.testing import task_code_test

REPO_ROOT = Path(__file__).resolve().parents[1]
WEB_ROOT = REPO_ROOT / "src" / "web"
PATH_KEY = "PATH"

WEB_TASKS: dict[str, Callable[[], dict[str, Any]]] = {
    "web_node": web.task_web_node,
    "web_install": web.task_web_install,
    "web_lint": web.task_web_lint,
    "web_format": web.task_web_format,
    "web_format_check": web.task_web_format_check,
    "web_typecheck": web.task_web_typecheck,
    "web_test": web.task_web_test,
    "web_deadcode": web.task_web_deadcode,
    "web_audit": web.task_web_audit,
    "web_licenses": web.task_web_licenses,
    "web_sbom": web.task_web_sbom,
    "web_build": web.task_web_build,
    "web_browsers": web.task_web_browsers,
    "web_e2e": web.task_web_e2e,
}


def _commands(task: dict[str, Any]) -> list[str]:
    """Return the shell command of each string or ``CmdAction`` action of ``task``."""
    commands: list[str] = []
    for action in task["actions"]:
        if isinstance(action, str):
            commands.append(action)
        elif isinstance(action, CmdAction) and isinstance(action.action, str):
            commands.append(action.action)
    return commands


class TestWiring:
    """Each Python check takes in its web counterpart."""

    @pytest.mark.parametrize(
        ("task", "counterpart"),
        [
            (task_code_lint, "web_lint"),
            (task_code_format, "web_format"),
            (task_code_format_check, "web_format_check"),
            (task_code_type_check, "web_typecheck"),
            (task_code_deadcode, "web_deadcode"),
            (task_deps_audit, "web_audit"),
            (task_deps_licenses, "web_licenses"),
            (task_deps_sbom, "web_sbom"),
            (task_code_test, "web_test"),
        ],
    )
    def test_python_task_depends_on_its_web_counterpart(
        self, task: Callable[[], dict[str, Any]], counterpart: str
    ) -> None:
        assert counterpart in task()["task_dep"]

    def test_check_installs_and_builds_the_web_app(self) -> None:
        deps = task_code_check()["task_dep"]
        assert "web_install" in deps
        assert deps.index("web_build") > deps.index("web_install")

    def test_check_runs_the_browser_smoke_test_after_the_build(self) -> None:
        deps = task_code_check()["task_dep"]
        assert deps.index("web_e2e") > deps.index("web_build")

    def test_e2e_depends_on_install_and_build(self) -> None:
        assert web.task_web_e2e()["task_dep"] == ["web_install", "web_build"]

    def test_check_never_downloads_a_browser(self) -> None:
        assert "web_browsers" not in task_code_check()["task_dep"]

    def test_browsers_installs_chromium_without_system_dependencies(self) -> None:
        import json

        scripts = json.loads((WEB_ROOT / "package.json").read_text(encoding="utf-8"))["scripts"]
        assert scripts["browsers"] == "playwright install chromium"
        assert scripts["e2e"] == "playwright test"

    def test_code_check_still_starts_with_deps_check(self) -> None:
        assert task_code_check()["task_dep"][0] == "deps_check"

    @pytest.mark.parametrize("name", [n for n in WEB_TASKS if n not in ("web_install", "web_node")])
    def test_every_web_task_depends_on_web_install(self, name: str) -> None:
        assert "web_install" in WEB_TASKS[name]()["task_dep"]

    def test_web_install_is_cached_on_the_manifest_and_lockfile(self) -> None:
        task = web.task_web_install()
        assert task["file_dep"] == [
            ".nvmrc",
            "src/web/package.json",
            "src/web/package-lock.json",
        ]
        assert task["targets"] == ["src/web/node_modules/.package-lock.json"]
        assert any("npm" in a and " ci" in a for a in _commands(task))
        assert "web_node" in task["task_dep"]

    @pytest.mark.parametrize("name", list(WEB_TASKS))
    def test_commands_have_no_single_quote(self, name: str) -> None:
        """cmd.exe does not read single quotes."""
        for command in _commands(WEB_TASKS[name]()):
            assert "'" not in command

    def test_scripts_the_tasks_run_exist_in_package_json(self) -> None:
        import json

        scripts = json.loads((WEB_ROOT / "package.json").read_text(encoding="utf-8"))["scripts"]
        for name in WEB_TASKS:
            for command in _commands(WEB_TASKS[name]()):
                if " run " in command:
                    assert command.split(" run ", 1)[1] in scripts

    def test_build_checks_its_output(self) -> None:
        assert WEB_TASKS["web_build"]()["actions"][-1] is web._check_build_output

    def test_cleanup_removes_the_web_build(self, monkeypatch: pytest.MonkeyPatch) -> None:
        import inspect

        assert "src/web/dist" in inspect.getsource(task_code_cleanup)

    def test_cleanup_removes_the_browser_test_output(self) -> None:
        import inspect

        assert "src/web/test-results" in inspect.getsource(task_code_cleanup)


VERSION = "22.23.5"


def _tar_archive(path: Path, name: str, extra: tuple[str, bytes] | None = None) -> None:
    """Write a gzip tar shaped like a Node release: ``<name>/bin/node`` and ``npm``."""
    import io
    import tarfile

    with tarfile.open(path, "w:gz") as tar:
        for member, data in [(f"{name}/bin/node", b"node"), (f"{name}/bin/npm", b"npm")]:
            info = tarfile.TarInfo(member)
            info.size = len(data)
            tar.addfile(info, io.BytesIO(data))
        if extra is not None:
            info = tarfile.TarInfo(extra[0])
            info.size = len(extra[1])
            tar.addfile(info, io.BytesIO(extra[1]))


class _FakeNodejsOrg:
    """Stands in for ``web._download``: serves a release's archive and ``SHASUMS256.txt``."""

    def __init__(self, tmp_path: Path, *, extension: str = "tar.gz", good_sum: bool = True) -> None:
        self.tmp_path = tmp_path
        self.extension = extension
        self.good_sum = good_sum
        self.listed = True
        self.fail = False
        self.urls: list[str] = []

    def __call__(self, url: str, dest: Path) -> None:
        import hashlib

        self.urls.append(url)
        if self.fail:
            raise web.NodeError(f"Downloading {url} failed: boom")
        version = url.split("/v")[1].split("/")[0]
        name = f"node-v{version}-linux-x64"
        archive = self.tmp_path / f"served-{version}.{self.extension}"
        if not archive.exists():
            if self.extension == "zip":
                with zipfile.ZipFile(archive, "w") as zf:
                    zf.writestr(f"{name}/node.exe", "node")
            else:
                _tar_archive(archive, name)
        if url.endswith("SHASUMS256.txt"):
            digest = hashlib.sha256(archive.read_bytes()).hexdigest()
            if not self.good_sum:
                digest = "0" * 64
            line = f"{digest}  {name}.{self.extension}\n" if self.listed else "abc  other.tar.gz\n"
            dest.write_text(line, encoding="utf-8")
        else:
            dest.write_bytes(archive.read_bytes())


@pytest.fixture
def repo(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """A scratch repository root holding ``.nvmrc`` and Linux x64 as the platform."""
    root = tmp_path / "repo"
    root.mkdir()
    (root / ".nvmrc").write_text(f"{VERSION}\n", encoding="utf-8")
    monkeypatch.chdir(root)
    monkeypatch.setattr(web, "_node_platform", lambda: ("linux", "x64", "tar.gz"))
    monkeypatch.setattr(sys, "platform", "linux")
    return root


@pytest.fixture
def served(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> _FakeNodejsOrg:
    fake = _FakeNodejsOrg(tmp_path)
    monkeypatch.setattr(web, "_download", fake)
    return fake


@pytest.mark.skipif(sys.platform == "win32", reason="the fakes use the POSIX bin layout")
class TestNode:
    """The pinned Node: download, checksum, cache, version change and use by every task."""

    def test_downloads_unpacks_and_provides_the_pinned_node(
        self, repo: Path, served: _FakeNodejsOrg
    ) -> None:
        home = web._ensure_node()
        assert home == Path(".cache/node") / VERSION
        assert (repo / home / "bin" / "node").read_bytes() == b"node"
        assert served.urls == [
            f"https://nodejs.org/dist/v{VERSION}/SHASUMS256.txt",
            f"https://nodejs.org/dist/v{VERSION}/node-v{VERSION}-linux-x64.tar.gz",
        ]

    def test_second_run_downloads_nothing(self, repo: Path, served: _FakeNodejsOrg) -> None:
        web._ensure_node()
        served.urls.clear()
        web._ensure_node()
        assert served.urls == []

    def test_changed_nvmrc_selects_the_new_version(
        self, repo: Path, served: _FakeNodejsOrg
    ) -> None:
        web._ensure_node()
        (repo / ".nvmrc").write_text("v24.1.0\n", encoding="utf-8")
        home = web._ensure_node()
        assert home == Path(".cache/node/24.1.0")
        assert (repo / home / "bin" / "node").is_file()
        assert (repo / ".cache/node" / VERSION / "bin" / "node").is_file()
        assert web._node_env()["PATH"].startswith(str((repo / home / "bin").resolve()))

    def test_checksum_mismatch_fails_and_unpacks_nothing(
        self, repo: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        monkeypatch.setattr(web, "_download", _FakeNodejsOrg(tmp_path, good_sum=False))
        with pytest.raises(web.NodeError, match="Integrity check failed"):
            web._ensure_node()
        assert not (repo / ".cache/node" / VERSION).exists()
        assert list((repo / ".cache/node").iterdir()) == []

    def test_missing_checksum_line_fails(self, repo: Path, served: _FakeNodejsOrg) -> None:
        served.listed = False
        with pytest.raises(web.NodeError, match="no checksum for"):
            web._ensure_node()

    def test_failed_download_fails_without_falling_back(
        self, repo: Path, served: _FakeNodejsOrg
    ) -> None:
        served.fail = True
        with pytest.raises(web.NodeError, match="failed"):
            web._ensure_node()
        assert not (repo / ".cache/node" / VERSION).exists()

    def test_provide_node_action_fails_with_a_message(
        self, repo: Path, served: _FakeNodejsOrg, capsys: pytest.CaptureFixture[str]
    ) -> None:
        served.fail = True
        assert web._provide_node() is False
        assert "Could not provide the pinned Node" in capsys.readouterr().out

    def test_provide_node_action_succeeds(self, repo: Path, served: _FakeNodejsOrg) -> None:
        assert web._provide_node() is True

    def test_unsafe_tar_member_is_refused(self, repo: Path, tmp_path: Path) -> None:
        archive = tmp_path / "bad.tar.gz"
        _tar_archive(archive, "n", extra=("../escape", b"x"))
        with pytest.raises(web.NodeError, match="unsafe member"):
            web._unpack(archive, "tar.gz", tmp_path / "out")
        assert not (tmp_path / "escape").exists()

    def test_unsafe_zip_member_is_refused(self, tmp_path: Path) -> None:
        archive = tmp_path / "bad.zip"
        with zipfile.ZipFile(archive, "w") as zf:
            zf.writestr("../escape", "x")
        with pytest.raises(web.NodeError, match="unsafe member"):
            web._unpack(archive, "zip", tmp_path / "out")
        assert not (tmp_path / "escape").exists()

    def test_every_web_task_runs_npm_with_the_pinned_node_first_on_path(self, repo: Path) -> None:
        expected = str((repo / ".cache/node" / VERSION / "bin").resolve())
        for name, factory in WEB_TASKS.items():
            for action in factory()["actions"]:
                if isinstance(action, CmdAction):
                    env = action.pkwargs.get("env")
                    assert env is not None, name
                    assert env["PATH"].split(os.pathsep)[0] == expected, name

    def test_system_path_is_kept_after_the_pinned_node(
        self, repo: Path, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        monkeypatch.setenv("PATH", "/usr/local/bin")
        assert web._node_env()["PATH"].endswith(os.pathsep + "/usr/local/bin")

    def test_web_install_depends_on_web_node(self) -> None:
        assert "web_node" in web.task_web_install()["task_dep"]

    def test_windows_zip_end_to_end(
        self, repo: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        monkeypatch.setattr(sys, "platform", "win32")
        monkeypatch.setattr(web, "_node_platform", lambda: ("win", "x64", "zip"))
        archive = tmp_path / f"served-{VERSION}.zip"
        with zipfile.ZipFile(archive, "w") as zf:
            zf.writestr(f"node-v{VERSION}-win-x64/node.exe", "node")

        def serve_win(url: str, dest: Path) -> None:
            import hashlib

            if url.endswith("SHASUMS256.txt"):
                digest = hashlib.sha256(archive.read_bytes()).hexdigest()
                dest.write_text(f"{digest}  node-v{VERSION}-win-x64.zip\n", encoding="utf-8")
            else:
                dest.write_bytes(archive.read_bytes())

        monkeypatch.setattr(web, "_download", serve_win)
        home = web._ensure_node()
        assert (repo / home / "node.exe").is_file()
        assert web._node_bin_dir(VERSION) == home


class TestNodeVersion:
    @pytest.mark.parametrize(
        ("text", "expected"), [("22.23.5\n", "22.23.5"), ("v20.1.0", "20.1.0")]
    )
    def test_reads_the_pin(
        self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch, text: str, expected: str
    ) -> None:
        (tmp_path / ".nvmrc").write_text(text, encoding="utf-8")
        monkeypatch.chdir(tmp_path)
        assert web._node_version() == expected

    @pytest.mark.parametrize("text", ["22", "lts/*", "22.23", "node", ""])
    def test_an_unusable_pin_is_an_error_at_task_load_time(
        self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch, text: str
    ) -> None:
        (tmp_path / ".nvmrc").write_text(text, encoding="utf-8")
        monkeypatch.chdir(tmp_path)
        with pytest.raises(web.NodeError, match="exact Node version"):
            web.task_web_install()

    def test_a_missing_nvmrc_is_an_error(
        self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        monkeypatch.chdir(tmp_path)
        with pytest.raises(web.NodeError, match="Cannot read"):
            web._node_version()


class TestNodePlatform:
    @pytest.mark.parametrize(
        ("system", "machine", "expected"),
        [
            ("linux", "x86_64", ("linux", "x64", "tar.gz")),
            ("linux", "aarch64", ("linux", "arm64", "tar.gz")),
            ("darwin", "x86_64", ("darwin", "x64", "tar.gz")),
            ("darwin", "arm64", ("darwin", "arm64", "tar.gz")),
            ("win32", "AMD64", ("win", "x64", "zip")),
            ("win32", "ARM64", ("win", "arm64", "zip")),
        ],
    )
    def test_the_build_is_chosen_for_the_platform(
        self, system: str, machine: str, expected: tuple[str, str, str]
    ) -> None:
        assert web._node_platform(system, machine) == expected

    def test_an_unsupported_system_is_a_clear_error(self) -> None:
        with pytest.raises(web.NodeError, match="No Node build is chosen for platform"):
            web._node_platform("freebsd14", "x86_64")

    def test_an_unsupported_architecture_is_a_clear_error(self) -> None:
        with pytest.raises(web.NodeError, match="architecture"):
            web._node_platform("linux", "riscv64")


class TestRebuildable:
    def test_the_node_cache_and_node_modules_are_rebuildable(self) -> None:
        from tools.doit.git import _project_rebuildable

        names = _project_rebuildable(REPO_ROOT / "pyproject.toml")
        assert ".cache" in names
        assert "node_modules" in names
        assert "test-results" in names


_CLEAN_INDEX = (
    "<!doctype html><html><head><title>t</title>"
    '<script type="module" crossorigin src="./assets/index-abc.js"></script>'
    '<link rel="stylesheet" href="./assets/index-abc.css"></head>'
    '<body><div id="app"></div></body></html>'
)


class TestBuiltIndexFailures:
    def test_clean_index_has_no_failures(self) -> None:
        assert web._built_index_failures(_CLEAN_INDEX) == []

    @pytest.mark.parametrize(
        ("html", "expected"),
        [
            ("<script>alert(1)</script>", "inline <script>"),
            ("<style>body{}</style>", "<style> element"),
            ('<div style="color:red"></div>', "style attribute"),
            ('<button onclick="x()"></button>', "event handler onclick"),
            ('<script src="/assets/a.js"></script>', "not a relative URL"),
            ('<script src="//cdn.example/a.js"></script>', "not a relative URL"),
            ('<script src="http://example.com/a.js"></script>', "not a relative URL"),
            ('<script src="https://example.com/a.js"></script>', "not a relative URL"),
            ('<link rel="icon" href="data:image/png;base64,AAAA">', "not a relative URL"),
            ('<link rel="icon" href="DATA:image/png;base64,AAAA">', "not a relative URL"),
            ('<a href="javascript:void(0)">x</a>', "not a relative URL"),
        ],
    )
    def test_each_csp_violation_is_reported(self, html: str, expected: str) -> None:
        failures = web._built_index_failures(html)
        assert len(failures) == 1
        assert expected in failures[0]

    def test_every_violation_is_reported_not_just_the_first(self) -> None:
        html = '<script>x()</script><style></style><div style="a:b" onclick="y()"></div>'
        assert len(web._built_index_failures(html)) == 4


class TestBuiltDistFailures:
    def _dist(self, tmp_path: Path, index: str = _CLEAN_INDEX) -> Path:
        dist = tmp_path / "dist"
        (dist / "assets").mkdir(parents=True)
        (dist / "index.html").write_text(index, encoding="utf-8")
        return dist

    def test_missing_index_is_a_failure(self, tmp_path: Path) -> None:
        assert "was not built" in web._built_dist_failures(tmp_path / "dist")[0]

    def test_clean_build_passes(self, tmp_path: Path) -> None:
        dist = self._dist(tmp_path)
        (dist / "assets" / "index-abc.css").write_text("body{color:red}", encoding="utf-8")
        assert web._built_dist_failures(dist) == []

    def test_data_url_in_css_is_a_failure(self, tmp_path: Path) -> None:
        dist = self._dist(tmp_path)
        (dist / "assets" / "index-abc.css").write_text(
            'a{background:url("data:image/png;base64,AAAA")}', encoding="utf-8"
        )
        failures = web._built_dist_failures(dist)
        assert failures == ["index-abc.css holds a data: URL (blocked by the CSP)"]

    def test_index_failure_is_reported(self, tmp_path: Path) -> None:
        dist = self._dist(tmp_path, "<script>x()</script>")
        assert len(web._built_dist_failures(dist)) == 1


class TestCheckBuildOutput:
    def test_failure_exits_non_zero_and_names_the_failure(
        self,
        tmp_path: Path,
        monkeypatch: pytest.MonkeyPatch,
        capsys: pytest.CaptureFixture[str],
    ) -> None:
        (tmp_path / "src" / "web" / "dist").mkdir(parents=True)
        (tmp_path / "src" / "web" / "dist" / "index.html").write_text(
            "<script>x()</script>", encoding="utf-8"
        )
        monkeypatch.chdir(tmp_path)
        with pytest.raises(SystemExit) as raised:
            web._check_build_output()
        assert raised.value.code == 1
        assert "inline <script>" in capsys.readouterr().out

    def test_clean_build_passes(
        self,
        tmp_path: Path,
        monkeypatch: pytest.MonkeyPatch,
        capsys: pytest.CaptureFixture[str],
    ) -> None:
        dist = tmp_path / "src" / "web" / "dist"
        dist.mkdir(parents=True)
        (dist / "index.html").write_text(_CLEAN_INDEX, encoding="utf-8")
        monkeypatch.chdir(tmp_path)
        web._check_build_output()
        assert "fits the CSP" in capsys.readouterr().out


class TestBuildVersion:
    @pytest.fixture(autouse=True)
    def _no_checkout_version(self, monkeypatch: pytest.MonkeyPatch) -> None:
        """Keep these tests on the installed-metadata path; ``TestCheckoutVersion`` covers git."""
        monkeypatch.setattr(web, "_checkout_version", lambda: None)

    def test_build_env_carries_the_project_version(self, monkeypatch: pytest.MonkeyPatch) -> None:
        monkeypatch.setattr(web, "_node_env", lambda: {PATH_KEY: "node"})
        monkeypatch.setattr(web, "_project_version", lambda: "1.2.3")
        env = web._build_env()
        assert env["BASTPROXY_WEBCLIENT_VERSION"] == "1.2.3"
        assert env["PATH"] == "node"

    def test_build_env_omits_the_version_when_not_installed(
        self, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        def missing() -> str:
            raise web.metadata.PackageNotFoundError("bastproxy-webclient")

        monkeypatch.setattr(web, "_node_env", lambda: {PATH_KEY: "node"})
        monkeypatch.setattr(web, "_project_version", missing)
        assert "BASTPROXY_WEBCLIENT_VERSION" not in web._build_env()

    def test_web_build_runs_npm_with_the_version_then_both_checks(
        self, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        monkeypatch.setattr(web, "_node_env", lambda: {PATH_KEY: "node"})
        monkeypatch.setattr(web, "_project_version", lambda: "4.5.6")
        actions = web.task_web_build()["actions"]
        first = actions[0]
        assert isinstance(first, CmdAction)
        assert first.action == f'npm --prefix "{web.WEB_DIR}" run build'
        assert first.pkwargs["env"]["BASTPROXY_WEBCLIENT_VERSION"] == "4.5.6"
        assert actions[1:] == [web._check_build_version, web._check_build_output]

    def test_bundle_with_the_version_passes(self, tmp_path: Path) -> None:
        (tmp_path / "assets").mkdir()
        (tmp_path / "assets" / "index-abc.js").write_text('const v="1.2.3";', encoding="utf-8")
        assert web._bundle_version_failures(tmp_path, "1.2.3") == []

    def test_bundle_without_the_version_fails(self, tmp_path: Path) -> None:
        (tmp_path / "assets").mkdir()
        (tmp_path / "assets" / "index-abc.js").write_text('const v="dev";', encoding="utf-8")
        failures = web._bundle_version_failures(tmp_path, "1.2.3")
        assert len(failures) == 1
        assert "1.2.3" in failures[0]

    def test_check_exits_non_zero_when_the_bundle_lacks_the_version(
        self,
        tmp_path: Path,
        monkeypatch: pytest.MonkeyPatch,
        capsys: pytest.CaptureFixture[str],
    ) -> None:
        assets = tmp_path / "src" / "web" / "dist" / "assets"
        assets.mkdir(parents=True)
        (assets / "index.js").write_text('const v="dev";', encoding="utf-8")
        monkeypatch.chdir(tmp_path)
        monkeypatch.setattr(web, "_build_env", lambda: {"BASTPROXY_WEBCLIENT_VERSION": "1.2.3"})
        with pytest.raises(SystemExit) as raised:
            web._check_build_version()
        assert raised.value.code == 1
        assert "1.2.3" in capsys.readouterr().out

    def test_check_passes_when_the_bundle_has_the_version(
        self,
        tmp_path: Path,
        monkeypatch: pytest.MonkeyPatch,
        capsys: pytest.CaptureFixture[str],
    ) -> None:
        assets = tmp_path / "src" / "web" / "dist" / "assets"
        assets.mkdir(parents=True)
        (assets / "index.js").write_text('const v="1.2.3";', encoding="utf-8")
        monkeypatch.chdir(tmp_path)
        monkeypatch.setattr(web, "_build_env", lambda: {"BASTPROXY_WEBCLIENT_VERSION": "1.2.3"})
        web._check_build_version()
        assert "carries the client version" in capsys.readouterr().out

    def test_check_does_nothing_without_a_version(
        self, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
    ) -> None:
        monkeypatch.setattr(web, "_build_env", lambda: {})
        web._check_build_version()
        assert capsys.readouterr().out == ""


def _wheel(path: Path, members: list[str]) -> Path:
    with zipfile.ZipFile(path, "w") as zf:
        for name in members:
            zf.writestr(name, "x")
    return path


_SHA = "0123456789abcdef0123456789abcdef01234567"
_TODAY = datetime.date(2026, 12, 14)


def _fake_git(outputs: dict[str, str | None]) -> Callable[..., str | None]:
    """Return a ``_run_git`` stand-in answering by git subcommand; a missing key is a failure."""

    def run(_directory: Path, *args: str) -> str | None:
        return outputs.get(args[0])

    return run


class TestCheckoutVersion:
    """The version worked out from git, in the form hatch-vcs writes."""

    _TRACKED: ClassVar[dict[str, str | None]] = {
        "ls-files": "pyproject.toml",
        "rev-parse": _SHA,
        "status": "",
    }

    def _version(self, monkeypatch: pytest.MonkeyPatch, **outputs: str | None) -> str | None:
        monkeypatch.setattr(web, "_run_git", _fake_git({**self._TRACKED, **outputs}))
        return web._checkout_version(Path("."), _TODAY)

    def test_on_a_tag_is_the_tag(self, monkeypatch: pytest.MonkeyPatch) -> None:
        assert self._version(monkeypatch, describe=f"v1.2.3-0-g{_SHA}") == "1.2.3"

    def test_past_a_tag_is_the_next_dev_version(self, monkeypatch: pytest.MonkeyPatch) -> None:
        version = self._version(monkeypatch, describe=f"v1.2.3-7-g{_SHA}")
        assert version == "1.2.4.dev7+g012345678"

    def test_dirty_tree_adds_the_date(self, monkeypatch: pytest.MonkeyPatch) -> None:
        version = self._version(monkeypatch, describe=f"v1.2.3-7-g{_SHA}", status=" M file")
        assert version == "1.2.4.dev7+g012345678.d20261214"

    def test_dirty_on_a_tag_is_still_a_dev_version(self, monkeypatch: pytest.MonkeyPatch) -> None:
        version = self._version(monkeypatch, describe=f"v1.2.3-0-g{_SHA}", status=" M file")
        assert version == "1.2.4.dev0+g012345678.d20261214"

    def test_no_tag_counts_commits_from_zero(self, monkeypatch: pytest.MonkeyPatch) -> None:
        version = self._version(monkeypatch, describe=None, **{"rev-list": "42"})
        assert version == "0.0.1.dev42+g012345678"

    def test_not_a_checkout_is_none(self, monkeypatch: pytest.MonkeyPatch) -> None:
        assert self._version(monkeypatch, **{"ls-files": None}) is None

    def test_a_failing_git_is_none(self, monkeypatch: pytest.MonkeyPatch) -> None:
        assert self._version(monkeypatch, describe=f"v1.2.3-7-g{_SHA}", status=None) is None
        assert self._version(monkeypatch, **{"rev-parse": None}) is None

    def test_an_unusual_tag_is_none(self, monkeypatch: pytest.MonkeyPatch) -> None:
        assert self._version(monkeypatch, describe=f"nightly1-3-g{_SHA}") is None

    def test_missing_git_is_none(self, monkeypatch: pytest.MonkeyPatch) -> None:
        monkeypatch.setattr(web.shutil, "which", lambda _name: None)
        assert web._run_git(Path("."), "status") is None

    def test_a_timeout_is_none(self, monkeypatch: pytest.MonkeyPatch) -> None:
        def slow(*_args: object, **_kwargs: object) -> NoReturn:
            raise subprocess.TimeoutExpired("git", 5)

        monkeypatch.setattr(web.shutil, "which", lambda _name: "git")
        monkeypatch.setattr(web.subprocess, "run", slow)
        assert web._run_git(Path("."), "status") is None

    def test_build_env_prefers_git_over_the_installed_metadata(
        self, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        monkeypatch.setattr(web, "_node_env", lambda: {PATH_KEY: "node"})
        monkeypatch.setattr(web, "_checkout_version", lambda: "9.9.9.dev1+gabc")
        monkeypatch.setattr(web, "_project_version", lambda: "0.0.1.dev71+gstale")
        assert web._build_env()["BASTPROXY_WEBCLIENT_VERSION"] == "9.9.9.dev1+gabc"

    def test_build_env_falls_back_to_the_installed_metadata(
        self, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        monkeypatch.setattr(web, "_node_env", lambda: {PATH_KEY: "node"})
        monkeypatch.setattr(web, "_checkout_version", lambda: None)
        monkeypatch.setattr(web, "_project_version", lambda: "1.2.3")
        assert web._build_env()["BASTPROXY_WEBCLIENT_VERSION"] == "1.2.3"

    def test_check_uses_the_same_git_version(
        self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
    ) -> None:
        assets = tmp_path / "src" / "web" / "dist" / "assets"
        assets.mkdir(parents=True)
        (assets / "app.js").write_text('"9.9.9.dev1+gabc"', encoding="utf-8")
        monkeypatch.chdir(tmp_path)
        monkeypatch.setattr(web, "_node_env", lambda: {PATH_KEY: "node"})
        monkeypatch.setattr(web, "_checkout_version", lambda: "9.9.9.dev1+gabc")
        monkeypatch.setattr(web, "_project_version", lambda: "0.0.1.dev71+gstale")
        web._check_build_version()
        assert "carries the client version" in capsys.readouterr().out


class TestUnexpectedAppMembers:
    _GOOD: ClassVar[list[str]] = [
        "pkg/__init__.py",
        "pkg/py.typed",
        "pkg-1.0.dist-info/METADATA",
        "pkg-1.0.dist-info/RECORD",
    ]

    def test_package_only_wheel_is_clean(self, tmp_path: Path) -> None:
        assert _unexpected_app_members(_wheel(tmp_path / "a.whl", self._GOOD), "pkg") == []

    @pytest.mark.parametrize(
        "member",
        [
            "src/web/src/App.svelte",
            "web/package.json",
            "pkg/web/node_modules/x/index.js",
            "pkg/App.svelte",
            "pkg/main.ts",
            "pkg/package-lock.json",
            "other/__init__.py",
        ],
    )
    def test_app_files_are_reported(self, tmp_path: Path, member: str) -> None:
        wheel = _wheel(tmp_path / "a.whl", [*self._GOOD, member])
        assert _unexpected_app_members(wheel, "pkg") == [member]

    def test_real_wheel_config_leaves_the_app_out(self) -> None:
        import tomllib

        with (REPO_ROOT / "pyproject.toml").open("rb") as fh:
            config = tomllib.load(fh)
        assert config["tool"]["hatch"]["build"]["targets"]["wheel"]["packages"] == [
            "src/bastproxy_webclient"
        ]


class TestWebZip:
    """``web_zip`` packs the built bundle for a release (#8)."""

    @staticmethod
    def _dist(root: Path) -> Path:
        dist = root / "dist"
        (dist / "assets").mkdir(parents=True)
        (dist / "index.html").write_text("<html>", encoding="utf-8")
        (dist / "assets" / "app.js").write_text("1", encoding="utf-8")
        return dist

    def test_depends_on_the_web_build(self) -> None:
        assert web.task_web_zip()["task_dep"] == ["web_build"]

    def test_zip_name_holds_the_version(self) -> None:
        assert web._zip_name("1.2.3") == "bastproxy-webclient-1.2.3.zip"

    def test_everything_is_under_one_top_folder(self, tmp_path: Path) -> None:
        destination = tmp_path / "out" / "x.zip"

        result = web._write_bundle_zip(self._dist(tmp_path), destination)

        assert result == destination
        with zipfile.ZipFile(destination) as zf:
            assert sorted(zf.namelist()) == [
                "bastproxy-webclient/assets/app.js",
                "bastproxy-webclient/index.html",
            ]

    def test_missing_index_html_is_an_error(self, tmp_path: Path) -> None:
        (tmp_path / "dist").mkdir()

        with pytest.raises(FileNotFoundError, match="web_build"):
            web._write_bundle_zip(tmp_path / "dist", tmp_path / "x.zip")

    def test_task_writes_the_zip_named_by_version_option(
        self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        monkeypatch.chdir(tmp_path)
        self._dist(tmp_path / "src" / "web")
        action = web.task_web_zip()["actions"][0]

        assert action("9.9.9") is True

        assert (tmp_path / "dist" / "bastproxy-webclient-9.9.9.zip").is_file()

    def test_task_uses_the_installed_version_without_the_option(
        self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        monkeypatch.chdir(tmp_path)
        self._dist(tmp_path / "src" / "web")
        monkeypatch.setattr(web, "_project_version", lambda: "4.5.6")

        assert web.task_web_zip()["actions"][0]("") is True

        assert (tmp_path / "dist" / "bastproxy-webclient-4.5.6.zip").is_file()

    def test_task_fails_without_a_bundle(
        self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        monkeypatch.chdir(tmp_path)

        assert web.task_web_zip()["actions"][0]("1.0.0") is False

    def test_project_version_is_the_installed_one(self) -> None:
        from importlib import metadata

        assert web._project_version() == metadata.version("bastproxy-webclient")


# --- planted violations: the real npm scripts, on a copy of the app -----------------------------

_NODE_READY = (
    shutil.which("npm") is not None and (WEB_ROOT / "node_modules" / ".package-lock.json").is_file()
)

needs_node = pytest.mark.skipif(
    not _NODE_READY or sys.platform == "win32",
    reason="needs npm and src/web/node_modules (doit web_install); the copy links node_modules, "
    "which Windows does not allow without privileges",
)


@pytest.fixture
def app(tmp_path: Path) -> Path:
    """A copy of the web app that links the real ``node_modules``."""
    target = tmp_path / "web"
    shutil.copytree(
        WEB_ROOT,
        target,
        ignore=shutil.ignore_patterns("node_modules", "dist", "coverage", "test-results"),
    )
    (target / "node_modules").symlink_to(WEB_ROOT / "node_modules", target_is_directory=True)
    return target


def _npm(app: Path, script: str) -> subprocess.CompletedProcess[str]:
    npm = shutil.which("npm")
    assert npm is not None
    return subprocess.run(
        [npm, "--prefix", str(app), "run", script],
        capture_output=True,
        text=True,
        check=False,
        timeout=300,
    )


def _plant(app: Path, name: str, text: str) -> None:
    (app / "src" / name).write_text(text, encoding="utf-8")


@needs_node
class TestCleanControl:
    @pytest.mark.parametrize("script", ["lint", "format:check", "typecheck", "deadcode", "test"])
    def test_unchanged_app_passes(self, app: Path, script: str) -> None:
        result = _npm(app, script)
        assert result.returncode == 0, result.stdout + result.stderr


@needs_node
class TestPlantedViolations:
    def test_lint_error_fails_lint(self, app: Path) -> None:
        _plant(app, "bad.ts", "debugger;\nexport {};\n")
        result = _npm(app, "lint")
        assert result.returncode != 0
        assert "bad.ts" in result.stdout

    def test_unformatted_file_fails_format_check(self, app: Path) -> None:
        _plant(app, "ugly.ts", "export const   a=1\n")
        result = _npm(app, "format:check")
        assert result.returncode != 0
        assert "ugly.ts" in result.stdout + result.stderr

    def test_type_error_fails_typecheck(self, app: Path) -> None:
        _plant(app, "typed.ts", 'export const n: number = "x";\n')
        assert _npm(app, "typecheck").returncode != 0

    def test_inner_html_fails_lint(self, app: Path) -> None:
        _plant(
            app,
            "html.ts",
            "export function put(v: string): void {\n  document.body.innerHTML = v;\n}\n",
        )
        result = _npm(app, "lint")
        assert result.returncode != 0
        assert "no-unsanitized" in result.stdout

    def test_at_html_fails_lint(self, app: Path) -> None:
        (app / "src" / "Raw.svelte").write_text(
            '<script lang="ts">\n  let { value }: { value: string } = $props();\n</script>\n\n'
            "{@html value}\n",
            encoding="utf-8",
        )
        result = _npm(app, "lint")
        assert result.returncode != 0
        assert "no-at-html-tags" in result.stdout

    def test_coverage_below_threshold_fails_test(self, app: Path) -> None:
        # Large enough that the planted file stays below the threshold as the suite's own
        # coverage rises: 40 branches stopped being enough once #109's tests landed.
        body = "\n".join(f"  if (n === {i}) return {i};" for i in range(400))
        _plant(
            app,
            "untested.ts",
            f"export function pick(n: number): number {{\n{body}\n  return -1;\n}}\n",
        )
        result = _npm(app, "test")
        assert result.returncode != 0
        assert "threshold" in result.stdout + result.stderr

    def test_unused_export_fails_deadcode(self, app: Path) -> None:
        _plant(app, "orphan.ts", "export const orphan = 1;\n")
        result = _npm(app, "deadcode")
        assert result.returncode != 0
        assert "orphan" in result.stdout
