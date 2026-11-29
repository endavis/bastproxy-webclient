"""bastproxy-webclient - A web client for bastproxy."""

from ._version import __version__
from .assets import assets_dir
from .core import greet
from .logging import get_logger, setup_logging

__all__ = ["__version__", "assets_dir", "get_logger", "greet", "setup_logging"]
