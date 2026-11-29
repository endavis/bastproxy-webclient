"""The built web app ships in the wheel and the sdist, and ``assets_dir()`` finds it (#8).

The build tests copy the package files into ``tmp_path``, plant a bundle where ``doit web_build``
writes one, and run the real ``uv build`` (hatchling and ``hatch_build.py``). They need hatchling,
which uv fetches into its build environment, so they run where uv can reach its cache or index.
"""

from __future__ import annotations

import os
import shutil
import subprocess
import sys
import tarfile
import zipfile
from pathlib import Path

import pytest

import bastproxy_webclient
from bastproxy_webclient import assets
from tools.doit.build import _unexpected_app_members

REPO_ROOT = Path(__file__).resolve().parents[1]
PACKAGE = "bastproxy_webclient"


def _project(root: Path, *, bundle: bool) -> Path:
    """Copy the files a build needs into ``root``; plant a bundle when ``bundle`` is true."""
    for name in ("pyproject.toml", "README.md", "LICENSE", "hatch_build.py"):
        shutil.copy2(REPO_ROOT / name, root / name)
    shutil.copytree(
        REPO_ROOT / "src" / PACKAGE,
        root / "src" / PACKAGE,
        ignore=shutil.ignore_patterns("__pycache__", "web"),
    )
    if bundle:
        dist = root / "src" / "web" / "dist"
        (dist / "assets").mkdir(parents=True)
        (dist / "index.html").write_text("<!doctype html><title>x</title>\n", encoding="utf-8")
        (dist / "assets" / "app.js").write_text("console.log(1);\n", encoding="utf-8")
    return root


def _uv_build(root: Path, *args: str) -> subprocess.CompletedProcess[str]:
    env = {k: v for k, v in os.environ.items() if k != "VIRTUAL_ENV"}
    return subprocess.run(
        ["uv", "build", *args],
        cwd=root,
        env=env,
        capture_output=True,
        text=True,
        check=False,
        timeout=300,
    )


@pytest.fixture(scope="module")
def built(tmp_path_factory: pytest.TempPathFactory) -> Path:
    """Build sdist and wheel (the wheel is built from the sdist) of a project with a bundle."""
    root = _project(tmp_path_factory.mktemp("bundle"), bundle=True)
    result = _uv_build(root)
    assert result.returncode == 0, result.stdout + result.stderr
    return root / "dist"


def test_wheel_holds_the_bundle(built: Path) -> None:
    with zipfile.ZipFile(next(built.glob("*.whl"))) as zf:
        names = set(zf.namelist())
    assert f"{PACKAGE}/web/index.html" in names
    assert f"{PACKAGE}/web/assets/app.js" in names


def test_wheel_passes_the_unexpected_members_check(built: Path) -> None:
    assert _unexpected_app_members(next(built.glob("*.whl")), PACKAGE) == []


def test_sdist_holds_the_bundle(built: Path) -> None:
    with tarfile.open(next(built.glob("*.tar.gz"))) as tar:
        names = tar.getnames()
    assert any(name.endswith("src/web/dist/index.html") for name in names)
    assert any(name.endswith("src/web/dist/assets/app.js") for name in names)


def test_assets_dir_of_the_installed_wheel_holds_index_html(built: Path, tmp_path: Path) -> None:
    site = tmp_path / "site"
    with zipfile.ZipFile(next(built.glob("*.whl"))) as zf:
        zf.extractall(site)
    result = subprocess.run(
        [
            sys.executable,
            "-I",
            "-c",
            "import sys; sys.path.insert(0, sys.argv[1]);"
            "from bastproxy_webclient import assets_dir;"
            "print((assets_dir() / 'index.html').is_file(), assets_dir())",
            str(site),
        ],
        capture_output=True,
        text=True,
        check=False,
        timeout=60,
    )
    assert result.returncode == 0, result.stderr
    assert result.stdout.startswith("True "), result.stdout
    assert str(site) in result.stdout


def test_wheel_build_without_a_bundle_fails_and_names_web_build(tmp_path: Path) -> None:
    result = _uv_build(_project(tmp_path, bundle=False), "--wheel")
    assert result.returncode != 0
    assert "Forced include not found" in result.stdout + result.stderr


def test_sdist_build_without_a_bundle_succeeds(tmp_path: Path) -> None:
    result = _uv_build(_project(tmp_path, bundle=False), "--sdist")
    assert result.returncode == 0, result.stdout + result.stderr


def test_assets_dir_is_exported() -> None:
    assert bastproxy_webclient.assets_dir is assets.assets_dir
    assert "assets_dir" in bastproxy_webclient.__all__


def test_assets_dir_returns_the_directory_with_index_html(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    (tmp_path / "web").mkdir()
    (tmp_path / "web" / "index.html").write_text("<html>", encoding="utf-8")
    monkeypatch.setattr(assets, "files", lambda _name: tmp_path)

    assert assets.assets_dir() == tmp_path / "web"


def test_assets_dir_without_a_bundle_names_the_missing_path(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(assets, "files", lambda _name: tmp_path)

    with pytest.raises(FileNotFoundError, match=r"index\.html is missing") as excinfo:
        assets.assets_dir()

    assert str(tmp_path / "web") in str(excinfo.value)


def test_assets_dir_with_a_directory_but_no_index_html_fails(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    (tmp_path / "web").mkdir()
    monkeypatch.setattr(assets, "files", lambda _name: tmp_path)

    with pytest.raises(FileNotFoundError):
        assets.assets_dir()
