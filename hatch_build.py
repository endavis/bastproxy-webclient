"""Hatch build hook that puts the built web app into the wheel (issue #8).

``[tool.hatch.build.hooks.custom.force-include]`` in ``pyproject.toml`` maps a source directory
to its place in the wheel. Editable installs skip it, and a wheel build fails when the source is
missing: a wheel without the web app is broken, so it must not build quietly.
"""

from pathlib import Path
from typing import Any

from hatchling.builders.hooks.plugin.interface import BuildHookInterface


class WebBundleBuildHook(BuildHookInterface):
    """Force-include the built web app in the wheel."""

    PLUGIN_NAME = "custom"

    def initialize(self, version: str, build_data: dict[str, Any]) -> None:
        """Add each configured source to ``build_data["force_include"]`` for a real wheel."""
        if self.target_name != "wheel" or version == "editable":
            return
        table: dict[str, str] = self.config.get("force-include", {})
        for source, destination in table.items():
            if not (Path(self.root) / source / "index.html").is_file():
                raise FileNotFoundError(
                    f"Forced include not found: {Path(self.root) / source} has no index.html. "
                    "Run `doit web_build` before building the wheel."
                )
            build_data["force_include"][source] = destination
