"""Locate the built web client that ships inside the installed package."""

from importlib.resources import files
from pathlib import Path


def assets_dir() -> Path:
    """Return the directory holding the built web client (its ``index.html`` and assets).

    Point the proxy's ``clientdir`` setting at this directory.

    Raises:
        FileNotFoundError: When the package carries no bundle, for example in an editable
            checkout that never built one. The bundle is ``src/web/dist`` there.
    """
    directory = Path(str(files("bastproxy_webclient") / "web"))
    if not (directory / "index.html").is_file():
        raise FileNotFoundError(
            f"No built web client at {directory} (index.html is missing). "
            "A wheel built after `doit web_build` carries it; in a source checkout use "
            "src/web/dist."
        )
    return directory
