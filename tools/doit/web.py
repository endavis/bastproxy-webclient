"""Doit tasks for the Svelte web app under ``src/web/``.

Each task is a thin wrapper over an npm script in ``src/web/package.json``, so the tool commands
live in one place and the same ones run from ``npm`` and from ``doit``. Every task depends on
``web_install``, which runs ``npm ci`` and is cached by doit on the manifest and the lockfile.
``web_install`` depends on ``web_node``, which downloads the Node version in ``.nvmrc`` into
``.cache/node/``; every npm command runs with that Node first on ``PATH``.

Commands use double quotes only, because ``cmd.exe`` does not read single quotes.
"""

import contextlib
import datetime
import os
import platform
import re
import shutil
import subprocess  # nosec B404  # git runs with list args, no shell, a short timeout
import sys
import tarfile
import tempfile
import urllib.error
import urllib.request
import zipfile
from html.parser import HTMLParser
from importlib import metadata
from pathlib import Path
from typing import Any

from doit.action import CmdAction
from doit.tools import title_with_actions
from rich.console import Console

from .base import verbatim
from .install_tools import IntegrityError, verify_download

WEB_DIR = "src/web"
NVMRC = ".nvmrc"
NODE_CACHE = Path(".cache") / "node"
NODE_DIST_URL = "https://nodejs.org/dist"
_NODE_MODULES_MARKER = f"{WEB_DIR}/node_modules/.package-lock.json"
_URL_ATTRIBUTES = frozenset({"src", "href", "action", "poster", "srcset"})
_BLOCKED_URL_PREFIXES = ("http:", "https:", "data:", "javascript:", "//", "/")
_VERSION_PATTERN = re.compile(r"v?(\d+\.\d+\.\d+)")
_TAG_PATTERN = re.compile(r"^[vd]?(\d+(?:\.\d+)*)$")
_SHA_PATTERN = re.compile(r"^[0-9a-f]{7,64}$")
_GIT_TIMEOUT_SECONDS = 5.0
_GIT_ENV_DROP = (
    "GIT_DIR",
    "GIT_WORK_TREE",
    "GIT_INDEX_FILE",
    "GIT_OBJECT_DIRECTORY",
    "GIT_ALTERNATE_OBJECT_DIRECTORIES",
    "GIT_COMMON_DIR",
    "GIT_NAMESPACE",
)
_ARCHITECTURES = {"x86_64": "x64", "amd64": "x64", "arm64": "arm64", "aarch64": "arm64"}
_DOWNLOAD_TIMEOUT_SECONDS = 120
_DOWNLOAD_CHUNK = 1024 * 1024


class NodeError(RuntimeError):
    """The pinned Node could not be provided; the web tasks never fall back to another Node."""


def _node_version() -> str:
    """Return the Node version pinned in ``.nvmrc`` as ``X.Y.Z``.

    Raises:
        NodeError: When ``.nvmrc`` is missing or does not hold an exact ``X.Y.Z`` version.
    """
    try:
        text = Path(NVMRC).read_text(encoding="utf-8").strip()
    except OSError as exc:
        raise NodeError(f"Cannot read {NVMRC}: {exc}") from exc
    match = _VERSION_PATTERN.fullmatch(text)
    if match is None:
        raise NodeError(
            f"{NVMRC} must hold an exact Node version such as 22.23.5 (an optional leading "
            f"'v' is allowed); it holds {text!r}."
        )
    return match.group(1)


def _node_platform(system: str | None = None, machine: str | None = None) -> tuple[str, str, str]:
    """Return the ``(os, arch, archive extension)`` of the Node build for this machine.

    Args:
        system: ``sys.platform`` value; the running platform when omitted.
        machine: ``platform.machine()`` value; the running machine when omitted.

    Raises:
        NodeError: For a platform or architecture nodejs.org has no build for here.
    """
    system = sys.platform if system is None else system
    machine = platform.machine() if machine is None else machine
    arch = _ARCHITECTURES.get(machine.lower())
    if system.startswith("linux"):
        node_os, extension = "linux", "tar.gz"
    elif system == "darwin":
        node_os, extension = "darwin", "tar.gz"
    elif system in ("win32", "cygwin"):
        node_os, extension = "win", "zip"
    else:
        raise NodeError(
            f"No Node build is chosen for platform {system!r}; install the version in {NVMRC} "
            "yourself on a supported platform (Linux, macOS or Windows)."
        )
    if arch is None:
        raise NodeError(
            f"No Node build is chosen for architecture {machine!r} on {system!r} "
            "(supported: x64 and arm64)."
        )
    return node_os, arch, extension


def _node_home(version: str) -> Path:
    """Return the directory the Node ``version`` is unpacked into."""
    return NODE_CACHE / version


def _node_bin_dir(version: str) -> Path:
    """Return the directory holding ``node`` and ``npm`` for ``version``.

    Windows archives keep them at the top; the others keep them in ``bin``.
    """
    home = _node_home(version)
    return home if sys.platform == "win32" else home / "bin"


def _node_executable(version: str) -> Path:
    """Return the path ``node`` has once ``version`` is unpacked."""
    return _node_bin_dir(version) / ("node.exe" if sys.platform == "win32" else "node")


def _node_env() -> dict[str, str]:
    """Return the environment for npm: the pinned Node's ``bin`` directory first on ``PATH``.

    Built for the web task's own commands only, so nothing system-wide changes and npm scripts
    and their child processes find the same ``node``.
    """
    env = dict(os.environ)
    bin_dir = str(_node_bin_dir(_node_version()).resolve())
    env["PATH"] = bin_dir + os.pathsep + env.get("PATH", "")
    return env


def _download(url: str, dest: Path) -> None:
    """Download ``url`` to ``dest``.

    Raises:
        NodeError: When the download fails.
    """
    try:
        with (
            urllib.request.urlopen(url, timeout=_DOWNLOAD_TIMEOUT_SECONDS) as response,  # nosec B310  # fixed https nodejs.org URL; integrity via SHASUMS256.txt
            dest.open("wb") as out,
        ):
            shutil.copyfileobj(response, out, _DOWNLOAD_CHUNK)
    except (urllib.error.URLError, OSError) as exc:
        raise NodeError(f"Downloading {url} failed: {exc}") from exc


def _expected_sha256(shasums: str, archive: str) -> str:
    """Return the digest ``shasums`` lists for ``archive``.

    Raises:
        NodeError: When the release's checksum file has no line for ``archive``.
    """
    for line in shasums.splitlines():
        parts = line.split()
        if len(parts) == 2 and parts[1].lstrip("*") == archive:
            return parts[0]
    raise NodeError(f"The release's SHASUMS256.txt has no checksum for {archive}.")


def _unpack(archive: Path, extension: str, dest: Path) -> None:
    """Unpack ``archive`` into ``dest``, refusing members that would land outside it."""
    if extension == "zip":
        root = dest.resolve()
        with zipfile.ZipFile(archive) as zf:
            for member in zf.namelist():
                if not (root / member).resolve().is_relative_to(root):
                    raise NodeError(f"{archive.name} holds an unsafe member: {member}")
            zf.extractall(dest)  # nosec B202  # every member checked against dest above
    else:
        with tarfile.open(archive, "r:gz") as tar:
            try:
                tar.extractall(dest, filter="data")
            except tarfile.FilterError as exc:
                raise NodeError(f"{archive.name} holds an unsafe member: {exc}") from exc


def _ensure_node() -> Path:
    """Provide the pinned Node under ``.cache/node/<version>/`` and return its home.

    Does nothing when that version is already there. Otherwise downloads the official build
    for this platform, checks it against the release's ``SHASUMS256.txt`` before opening it,
    and unpacks it beside the final directory, so an interrupted run leaves no half-made one.

    Raises:
        NodeError: On a failed download, a missing checksum line, a checksum mismatch or an
            unusable ``.nvmrc``. There is no fallback to a system Node.
    """
    version = _node_version()
    home = _node_home(version)
    if _node_executable(version).is_file():
        return home
    node_os, arch, extension = _node_platform()
    base = f"{NODE_DIST_URL}/v{version}"
    name = f"node-v{version}-{node_os}-{arch}"
    archive_name = f"{name}.{extension}"
    NODE_CACHE.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=NODE_CACHE, prefix=".tmp-") as tmp:
        work = Path(tmp)
        shasums_path = work / "SHASUMS256.txt"
        _download(f"{base}/SHASUMS256.txt", shasums_path)
        expected = _expected_sha256(shasums_path.read_text(encoding="utf-8"), archive_name)
        archive = work / archive_name
        url = f"{base}/{archive_name}"
        _download(url, archive)
        try:
            verify_download(archive, url, expected)
        except IntegrityError as exc:
            raise NodeError(str(exc)) from exc
        unpacked = work / "unpacked"
        _unpack(archive, extension, unpacked)
        shutil.rmtree(home, ignore_errors=True)
        (unpacked / name).replace(home)
    if not _node_executable(version).is_file():
        raise NodeError(f"{archive_name} did not unpack a node executable into {home}.")
    return home


def _provide_node() -> bool:
    """Run :func:`_ensure_node` as a doit action: print a clear message and fail on an error."""
    try:
        home = _ensure_node()
    except NodeError as exc:
        console = Console()
        console.print("[bold red]Could not provide the pinned Node:[/bold red]", verbatim(str(exc)))
        return False
    Console().print("Node", verbatim(str(_node_version())), "is ready in", verbatim(str(home)))
    return True


def _npm_run(script: str, env: dict[str, str] | None = None) -> CmdAction:
    """Return the action running the npm script ``script`` in ``src/web/`` with the pinned Node.

    Args:
        script: The npm script name.
        env: The environment to run it in; the pinned-Node environment when omitted.
    """
    return CmdAction(
        f'npm --prefix "{WEB_DIR}" run {script}', env=_node_env() if env is None else env
    )


def _web_task(script: str) -> dict[str, Any]:
    """Return the task body that runs ``script`` after ``web_install``."""
    return {
        "actions": [_npm_run(script)],
        "task_dep": ["web_install"],
        "title": title_with_actions,
        "verbosity": 2,
    }


class _IndexAuditor(HTMLParser):
    """Collect what in ``index.html`` the proxy's Content-Security-Policy would block."""

    def __init__(self) -> None:
        super().__init__()
        self.failures: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        """Flag inline scripts and styles, event handlers and non-relative URLs."""
        names = {name for name, _ in attrs}
        if tag == "script" and "src" not in names:
            self.failures.append("inline <script> (an inline script is blocked by the CSP)")
        if tag == "style":
            self.failures.append("<style> element (an inline style is blocked by the CSP)")
        for name, value in attrs:
            if name == "style":
                self.failures.append(f"style attribute on <{tag}> (blocked by the CSP)")
            elif name.startswith("on"):
                self.failures.append(f"event handler {name}= on <{tag}> (blocked by the CSP)")
            elif name in _URL_ATTRIBUTES and value is not None:
                self._check_url(tag, name, value.strip())

    def _check_url(self, tag: str, name: str, value: str) -> None:
        """Flag a URL that is absolute, protocol-relative, root-relative or a ``data:`` URL."""
        if value.lower().startswith(_BLOCKED_URL_PREFIXES):
            self.failures.append(
                f"{name}={value!r} on <{tag}> is not a relative URL (the build is served from "
                "a path chosen at run time)"
            )


def _built_index_failures(index_html: str) -> list[str]:
    """Return what in the built ``index.html`` breaks the proxy's CSP, empty when it fits.

    The page must hold no inline script or style, no event-handler or ``style`` attribute, and
    only relative asset URLs (``./assets/...``): no ``data:``, ``http(s):``, ``//`` or ``/``.
    """
    auditor = _IndexAuditor()
    auditor.feed(index_html)
    auditor.close()
    return auditor.failures


def _built_css_failures(css_path: Path) -> list[str]:
    """Return a failure for each ``data:`` URL in the built stylesheet ``css_path``."""
    text = css_path.read_text(encoding="utf-8")
    if "url(data:" in text.replace(" ", "").replace('"', "").replace("'", ""):
        return [f"{css_path.name} holds a data: URL (blocked by the CSP)"]
    return []


def _built_dist_failures(dist: Path) -> list[str]:
    """Return every CSP failure in the build output ``dist``, empty when it fits."""
    index = dist / "index.html"
    if not index.is_file():
        return [f"{index} was not built"]
    failures = _built_index_failures(index.read_text(encoding="utf-8"))
    for css_path in sorted(dist.rglob("*.css")):
        failures.extend(_built_css_failures(css_path))
    return failures


def _check_build_output() -> None:
    """Exit non-zero, naming each failure, when the built app does not fit the CSP."""
    failures = _built_dist_failures(Path(WEB_DIR) / "dist")
    console = Console()
    if failures:
        console.print()
        console.print("[bold red]web_build output does not fit the CSP:[/bold red]")
        for failure in failures:
            console.print("[red]-[/red]", verbatim(failure))
        sys.exit(1)
    console.print("[bold green]✓ web build fits the CSP.[/bold green]")


def _run_git(directory: Path, *args: str) -> str | None:
    """Run ``git`` in ``directory`` and return its stripped output, or None on any failure.

    Runs with list arguments and no shell, a timeout, and the repository-selecting variables
    dropped so the answer is about ``directory`` itself.
    """
    git = shutil.which("git")
    if git is None:
        return None
    env = {key: value for key, value in os.environ.items() if key not in _GIT_ENV_DROP}
    env["GIT_OPTIONAL_LOCKS"] = "0"
    try:
        result = subprocess.run(
            [git, *args],
            cwd=directory,
            env=env,
            capture_output=True,
            text=True,
            timeout=_GIT_TIMEOUT_SECONDS,
            check=False,
            stdin=subprocess.DEVNULL,
        )
    except (OSError, subprocess.SubprocessError):
        return None
    if result.returncode != 0:
        return None
    return result.stdout.strip()


def _format_git_version(
    tag: str | None, distance: int, sha: str, dirty: bool, today: datetime.date
) -> str | None:
    """Build the hatch-vcs style version from git's facts, or None for an unusual tag.

    ``X.Y.Z`` on a tag, ``X.Y.(Z+1).devN+g<hash>`` past one, and ``.dYYYYMMDD`` when dirty.
    With no tag the base is ``0.0.0`` and ``distance`` is the commit count.
    """
    if tag is None:
        release = "0.0.0"
    else:
        match = _TAG_PATTERN.match(tag)
        if match is None:
            return None
        release = match.group(1)
        if distance == 0 and not dirty:
            return release
    parts = release.split(".")
    parts[-1] = str(int(parts[-1]) + 1)
    version = f"{'.'.join(parts)}.dev{distance}+g{sha[:9]}"
    if dirty:
        version += f".d{today:%Y%m%d}"
    return version


def _checkout_version(
    directory: Path | None = None, today: datetime.date | None = None
) -> str | None:
    """Return the project's version worked out from git, or None.

    hatch-vcs writes the installed metadata only on install or sync, so in a git checkout it
    goes stale. None means the project is not a tracked git checkout, git is missing or fails,
    or the nearest tag is not a plain release tag; the caller then uses the installed metadata.

    Args:
        directory: The project root; the repository holding this file when omitted.
        today: The date for the dirty suffix; the current UTC date when omitted.
    """
    root = Path(__file__).resolve().parents[2] if directory is None else directory
    if _run_git(root, "ls-files", "--error-unmatch", "--", "pyproject.toml") is None:
        return None
    sha = _run_git(root, "rev-parse", "HEAD")
    if sha is None or _SHA_PATTERN.match(sha) is None:
        return None
    tag: str | None
    described = _run_git(root, "describe", "--tags", "--long", "--abbrev=40", "--match", "*[0-9]*")
    if described is not None:
        parts = described.rsplit("-", 2)
        if len(parts) != 3 or not parts[1].isdigit() or not parts[2].startswith("g"):
            return None
        tag, distance = parts[0], int(parts[1])
    else:
        count = _run_git(root, "rev-list", "--count", "HEAD")
        if count is None or not count.isdigit():
            return None
        tag, distance = None, int(count)
    status = _run_git(root, "status", "--porcelain", "--untracked-files=no")
    if status is None:
        return None
    day = today if today is not None else datetime.datetime.now(datetime.UTC).date()
    return _format_git_version(tag, distance, sha, bool(status), day)


def _build_version() -> str:
    """Return the client version to stamp: from git in a checkout, else the installed one.

    Raises:
        importlib.metadata.PackageNotFoundError: Outside a git checkout when the package is not
            installed.
    """
    return _checkout_version() or _project_version()


def _build_env() -> dict[str, str]:
    """Return the npm environment for the build, with the client version in it.

    ``BASTPROXY_WEBCLIENT_VERSION`` carries the version ``vite.config.ts`` bakes into the
    bundle: worked out from git in a checkout, else the installed package version. It is left
    out when neither is available, so the bundle says ``dev``.
    """
    env = _node_env()
    with contextlib.suppress(metadata.PackageNotFoundError):
        env["BASTPROXY_WEBCLIENT_VERSION"] = _build_version()
    return env


def _bundle_version_failures(dist: Path, version: str) -> list[str]:
    """Return a failure when no script under ``dist/assets`` holds the string ``version``."""
    scripts = sorted((dist / "assets").glob("*.js"))
    if any(version in path.read_text(encoding="utf-8") for path in scripts):
        return []
    return [f"no script in {dist / 'assets'} holds the client version {version!r}"]


def _check_build_version() -> None:
    """Exit non-zero when the built bundle does not carry the version the build was given."""
    version = _build_env().get("BASTPROXY_WEBCLIENT_VERSION")
    if version is None:
        return
    failures = _bundle_version_failures(Path(WEB_DIR) / "dist", version)
    console = Console()
    if failures:
        console.print("[bold red]web_build output lacks the client version:[/bold red]")
        for failure in failures:
            console.print("[red]-[/red]", verbatim(failure))
        sys.exit(1)
    console.print("[bold green]✓ web build carries the client version.[/bold green]")


def task_web_node() -> dict[str, Any]:
    """Download the Node version in ``.nvmrc`` into ``.cache/node/`` (cached by version)."""
    return {
        "actions": [_provide_node],
        "title": title_with_actions,
        "verbosity": 2,
    }


def task_web_install() -> dict[str, Any]:
    """Install the web app's npm dependencies from the lockfile (``npm ci``)."""
    return {
        "actions": [CmdAction(f'npm --prefix "{WEB_DIR}" ci', env=_node_env())],
        "file_dep": [NVMRC, f"{WEB_DIR}/package.json", f"{WEB_DIR}/package-lock.json"],
        "task_dep": ["web_node"],
        "targets": [_NODE_MODULES_MARKER],
        "title": title_with_actions,
        "verbosity": 2,
    }


def task_web_lint() -> dict[str, Any]:
    """Lint the web app with ESLint (also bans innerHTML and {@html})."""
    return _web_task("lint")


def task_web_format() -> dict[str, Any]:
    """Format the web app with Prettier."""
    return _web_task("format")


def task_web_format_check() -> dict[str, Any]:
    """Check the web app's formatting without changing files."""
    return _web_task("format:check")


def task_web_typecheck() -> dict[str, Any]:
    """Type-check the web app with tsc (strict) and svelte-check."""
    return _web_task("typecheck")


def task_web_test() -> dict[str, Any]:
    """Run the web app's tests with Vitest, with a coverage threshold."""
    return _web_task("test")


def task_web_deadcode() -> dict[str, Any]:
    """Find unused files, exports and dependencies in the web app with knip."""
    return _web_task("deadcode")


def task_web_audit() -> dict[str, Any]:
    """Audit the web app's npm dependencies for known vulnerabilities (moderate and above)."""
    return {
        "actions": [
            CmdAction(f'npm --prefix "{WEB_DIR}" audit --audit-level=moderate', env=_node_env())
        ],
        "task_dep": ["web_install"],
        "title": title_with_actions,
        "verbosity": 2,
    }


def task_web_licenses() -> dict[str, Any]:
    """Check the web app's npm licenses against the allowlist."""
    return _web_task("licenses")


def task_web_sbom() -> dict[str, Any]:
    """Generate the web app's SBOM in CycloneDX format at ``tmp/sbom-web.json``."""

    def make_tmp_dir() -> None:
        Path("tmp").mkdir(parents=True, exist_ok=True)

    task = _web_task("sbom")
    task["actions"] = [make_tmp_dir, *task["actions"]]
    return task


def task_web_build() -> dict[str, Any]:
    """Build the web app into ``src/web/dist`` and check the output fits the proxy's CSP."""
    task = _web_task("build")
    task["actions"] = [
        _npm_run("build", env=_build_env()),
        _check_build_version,
        _check_build_output,
    ]
    return task


def task_web_browsers() -> dict[str, Any]:
    """Install the Chromium the browser smoke test (``web_e2e``) runs in.

    Manual and not part of ``code_check``, so nothing downloads silently. It installs into
    Playwright's user cache, without ``--with-deps``: system libraries are the user's to install
    (CI does it).
    """
    return _web_task("browsers")


def task_web_e2e() -> dict[str, Any]:
    """Run the browser smoke test against the built app (Playwright, Chromium).

    Fails, naming ``web_browsers``, when Chromium is not installed; it never skips.
    """
    task = _web_task("e2e")
    task["task_dep"] = ["web_install", "web_build"]
    return task


ZIP_TOP_FOLDER = "bastproxy-webclient"
ZIP_DIR = "dist"


def _project_version() -> str:
    """Return the installed ``bastproxy-webclient`` version (the VCS version hatch-vcs wrote)."""
    return metadata.version("bastproxy-webclient")


def _zip_name(version: str) -> str:
    """Return the release zip's file name for ``version``."""
    return f"{ZIP_TOP_FOLDER}-{version}.zip"


def _write_bundle_zip(dist: Path, destination: Path) -> Path:
    """Zip the built bundle ``dist`` to ``destination``, everything under ``bastproxy-webclient/``.

    Raises:
        FileNotFoundError: When ``dist`` holds no ``index.html``, so no bundle was built.
    """
    if not (dist / "index.html").is_file():
        raise FileNotFoundError(f"{dist} holds no index.html; run `doit web_build` first.")
    destination.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(destination, "w", zipfile.ZIP_DEFLATED) as zf:
        for path in sorted(dist.rglob("*")):
            if path.is_file():
                arcname = f"{ZIP_TOP_FOLDER}/{path.relative_to(dist).as_posix()}"
                zf.write(path, arcname)
    return destination


def task_web_zip() -> dict[str, Any]:
    """Zip the built web app to ``dist/bastproxy-webclient-<version>.zip`` for a release.

    Options:
        --version: The version in the file name; the installed package version when omitted.
    """

    def make_zip(version: str) -> bool:
        console = Console()
        try:
            destination = _write_bundle_zip(
                Path(WEB_DIR) / "dist", Path(ZIP_DIR) / _zip_name(version or _project_version())
            )
        except (FileNotFoundError, metadata.PackageNotFoundError) as exc:
            console.print("[bold red]web_zip failed:[/bold red]", verbatim(str(exc)))
            return False
        console.print("Wrote", verbatim(str(destination)))
        return True

    return {
        "actions": [make_zip],
        "params": [
            {
                "name": "version",
                "long": "version",
                "default": "",
                "help": "Version for the zip name (default: the installed package version).",
            },
        ],
        "task_dep": ["web_build"],
        "title": title_with_actions,
    }
