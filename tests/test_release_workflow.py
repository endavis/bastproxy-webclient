"""Tests for the production Release publish workflow (issues #665, #837).

Structural asserts on `.github/workflows/release.yml`. The central regression
guard is the artifact split: SBOM files (`sbom.json`, `sbom.xml`) must live
in a separate `sbom` artifact from the wheels/sdist `dist` artifact, because
twine (called by the publish jobs) inspects every file in `packages-dir` and
rejects anything that isn't a `.whl` or `.tar.gz` with `InvalidDistribution`.

A second guard (#837) checks the `build` job runs `doit package_wheel_check` against
the built artifacts — after `uv build`, before the `dist` artifact uploads —
so a packaging regression (missing module, broken entry point, missing
`py.typed`) fails the release before it ships.

These tests do not execute the workflow — they only verify its shape. Sibling
file: `tests/test_testpypi_workflow.py`.
"""

from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path
from typing import Any

import pytest
import yaml

WORKFLOW_PATH = Path(__file__).parent.parent / ".github" / "workflows" / "release.yml"


def _load_workflow() -> dict[Any, Any]:
    """Load and parse the Release workflow YAML.

    The explicit ``encoding="utf-8"`` is required for Windows, where the
    default ``locale.getpreferredencoding()`` is ``cp1252``.
    """
    content = WORKFLOW_PATH.read_text(encoding="utf-8")
    data: dict[Any, Any] = yaml.safe_load(content)
    return data


def _steps_for_job(job_name: str) -> list[dict[Any, Any]]:
    """Return the ordered ``steps`` list for the named job."""
    wf = _load_workflow()
    jobs = wf.get("jobs")
    assert isinstance(jobs, dict), "workflow must have a 'jobs' mapping"
    job = jobs.get(job_name)
    assert isinstance(job, dict), f"workflow must define job '{job_name}'"
    steps = job.get("steps")
    assert isinstance(steps, list), f"'{job_name}' must have a 'steps' list"
    return steps


def _upload_steps_for_job(job_name: str) -> list[dict[Any, Any]]:
    """Return all upload-artifact steps for the named job."""
    return [
        s
        for s in _steps_for_job(job_name)
        if isinstance(s, dict) and "upload-artifact" in str(s.get("uses", ""))
    ]


class TestBuildArtifactsSeparation:
    """SBOMs must not be in the dist artifact (issue #665)."""

    def test_dist_and_sbom_are_separate_uploads(self) -> None:
        """build job uploads 'dist', 'sbom' and the 'web-zip' (issue #8) as separate artifacts."""
        uploads = _upload_steps_for_job("build")
        names = sorted(str(s.get("with", {}).get("name", "")) for s in uploads)
        assert names == ["dist", "sbom", "web-zip"], (
            f"build job must upload exactly 'dist', 'sbom' and 'web-zip' artifacts; got {names}"
        )

    def test_dist_artifact_excludes_sbom(self) -> None:
        """The 'dist' artifact's path must not include 'sbom' patterns.

        Twine reads every file in dist/ and rejects sbom.json / sbom.xml
        with InvalidDistribution, breaking publish-testpypi and publish.
        """
        uploads = _upload_steps_for_job("build")
        dist_step = next(s for s in uploads if s.get("with", {}).get("name") == "dist")
        path_value = str(dist_step["with"].get("path", ""))
        assert "sbom" not in path_value.lower(), (
            f"'dist' artifact path must not include sbom files; got {path_value!r}"
        )

    def test_sbom_artifact_includes_sbom_files(self) -> None:
        """The 'sbom' artifact path must include sbom.json and sbom.xml."""
        uploads = _upload_steps_for_job("build")
        sbom_step = next(s for s in uploads if s.get("with", {}).get("name") == "sbom")
        path_value = str(sbom_step["with"].get("path", ""))
        assert "sbom.json" in path_value
        assert "sbom.xml" in path_value


class TestWheelCheckOrdering:
    """`doit package_wheel_check` must run on the real artifact, before it uploads (issue #837)."""

    def _wheel_check_index(self, steps: list[dict[Any, Any]]) -> int:
        for index, step in enumerate(steps):
            if "doit package_wheel_check" in str(step.get("run", "")):
                return index
        raise AssertionError("build job has no step running `doit package_wheel_check`")

    def test_build_job_runs_wheel_check(self) -> None:
        """The step exists at all, and targets the already-built dist/ wheel."""
        steps = _steps_for_job("build")
        index = self._wheel_check_index(steps)
        assert "--dist=dist" in str(steps[index].get("run", "")), (
            "package_wheel_check must check the dist/ wheel that actually gets uploaded, "
            "not rebuild a fresh one"
        )

    def test_wheel_check_runs_after_build_artifacts(self) -> None:
        steps = _steps_for_job("build")
        wheel_check_index = self._wheel_check_index(steps)
        build_index = next(i for i, s in enumerate(steps) if "uv build" in str(s.get("run", "")))
        assert build_index < wheel_check_index, (
            "package_wheel_check must run after the wheel it checks has been built"
        )

    def test_wheel_check_runs_before_dist_upload(self) -> None:
        steps = _steps_for_job("build")
        wheel_check_index = self._wheel_check_index(steps)
        dist_upload_index = next(
            i
            for i, s in enumerate(steps)
            if "upload-artifact" in str(s.get("uses", ""))
            and s.get("with", {}).get("name") == "dist"
        )
        assert wheel_check_index < dist_upload_index, (
            "package_wheel_check must run before the dist artifact — built from the same "
            "dist/ directory — is uploaded"
        )


def _index(steps: list[dict[Any, Any]], needle: str, key: str = "run") -> int:
    for index, step in enumerate(steps):
        if needle in str(step.get(key, "")):
            return index
    raise AssertionError(f"no step with {needle!r} in {key!r}")


class TestWebBundle:
    """The release builds the web app, zips it and attaches the files (issue #8)."""

    def test_node_is_set_up_from_nvmrc_before_the_web_build(self) -> None:
        steps = _steps_for_job("build")
        node = _index(steps, "actions/setup-node", key="uses")
        assert steps[node]["with"]["node-version-file"] == ".nvmrc"
        assert node < _index(steps, "doit web_build")

    def test_web_app_is_built_before_packaging(self) -> None:
        steps = _steps_for_job("build")
        assert _index(steps, "doit web_build") < _index(steps, "uv build")

    def test_zip_is_made_after_the_build_and_uploaded(self) -> None:
        steps = _steps_for_job("build")
        assert _index(steps, "doit web_build") < _index(steps, "doit web_zip")
        upload = next(s for s in _upload_steps_for_job("build") if s["with"]["name"] == "web-zip")
        assert "bastproxy-webclient-" in str(upload["with"]["path"])
        assert ".zip" in str(upload["with"]["path"])

    def test_zip_stays_out_of_the_dist_artifact(self) -> None:
        dist = next(s for s in _upload_steps_for_job("build") if s["with"]["name"] == "dist")
        assert ".zip" not in str(dist["with"]["path"])

    def test_release_attaches_zip_wheel_sdist_and_sboms(self) -> None:
        steps = _steps_for_job("github-release")
        downloaded = {
            s["with"]["name"] for s in steps if "download-artifact" in str(s.get("uses", ""))
        }
        assert {"sbom", "web-zip", "dist"} <= downloaded
        command = str(steps[_index(steps, "gh release upload")]["run"])
        for asset in ("*.zip", "dist/*.whl", "dist/*.tar.gz", "sbom.json", "sbom.xml"):
            assert asset in command


def _needs(job: dict[Any, Any]) -> list[str]:
    needs = job.get("needs", [])
    return [needs] if isinstance(needs, str) else list(needs)


class TestReleaseTagGuard:
    """Only a run for a tag named vX.Y.Z may reach a publishing job (#1442)."""

    def test_every_other_job_depends_on_the_guard(self) -> None:
        jobs = _load_workflow()["jobs"]
        assert "guard" in jobs
        assert not _needs(jobs["guard"])

        def reaches_guard(name: str, seen: frozenset[str] = frozenset()) -> bool:
            if name == "guard":
                return True
            return name not in seen and any(
                reaches_guard(dep, seen | {name}) for dep in _needs(jobs[name])
            )

        for name in jobs:
            if name != "guard":
                assert reaches_guard(name), f"job '{name}' does not depend on the guard"

    def test_no_job_runs_after_a_failed_guard(self) -> None:
        for name, job in _load_workflow()["jobs"].items():
            assert "always()" not in str(job.get("if", "")), f"'{name}' can run after a failure"

    def test_guard_has_no_checkout_and_no_token_permissions(self) -> None:
        guard = _load_workflow()["jobs"]["guard"]
        assert not guard.get("permissions")
        assert all("uses" not in step for step in guard["steps"])

    def test_guard_script_reads_the_ref_from_env_only(self) -> None:
        guard = _load_workflow()["jobs"]["guard"]
        (step,) = guard["steps"]
        assert "${{" not in step["run"]
        assert set(step["env"]) == {"REF_TYPE", "REF_NAME"}

    @staticmethod
    def _run_guard(ref_type: str, ref_name: str) -> int:
        (step,) = _load_workflow()["jobs"]["guard"]["steps"]
        env = {**os.environ, "REF_TYPE": ref_type, "REF_NAME": ref_name}
        return subprocess.run(
            ["bash", "-c", step["run"]], env=env, capture_output=True, text=True, check=False
        ).returncode

    @pytest.mark.skipif(sys.platform == "win32", reason="runs the step's bash script")
    @pytest.mark.parametrize(
        ("ref_type", "ref_name", "passes"),
        [
            ("tag", "v1.2.3", True),
            ("tag", "v10.20.30", True),
            ("tag", "v1.2.3-rc.1", False),
            ("tag", "v1.2", False),
            ("tag", "v1.2.3x", False),
            ("tag", "1.2.3", False),
            ("branch", "main", False),
            ("branch", "v1.2.3", False),
        ],
    )
    def test_guard_script(self, ref_type: str, ref_name: str, passes: bool) -> None:
        assert (self._run_guard(ref_type, ref_name) == 0) is passes
