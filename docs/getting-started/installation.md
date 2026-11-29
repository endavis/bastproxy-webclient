---
title: Installation Guide
description: How to install and set up your project
audience:
  - users
  - contributors
tags:
  - getting-started
  - setup
---

# Installation Guide

> **Setting up from the template?** See the [New Project Setup](../template/new-project.md) guide instead.

## Requirements

- Python 3.12 or higher
- pip or uv

## Install from PyPI

### Using pip

```bash
pip install bastproxy-webclient
```

### Using uv (recommended)

```bash
uv pip install bastproxy-webclient
```

## Install the Web Client

The package ships the built web client, and every release attaches the same files as a zip. The
proxy serves the client from its `clientdir` setting, so point `clientdir` at the built files.

### From the release zip

Download `bastproxy-webclient-<version>.zip` from the
[GitHub release](https://github.com/endavis/bastproxy-webclient/releases) and unzip it into the
proxy's profile (`BASTPROXY_HOME`):

```bash
unzip bastproxy-webclient-<version>.zip -d "$BASTPROXY_HOME"
```

The zip holds one folder, `bastproxy-webclient/`, with `index.html` and `assets/`. Set `clientdir`
to `bastproxy-webclient` (relative to `BASTPROXY_HOME`) or to its absolute path.

### From the Python package

```bash
pip install bastproxy-webclient
python -c "from bastproxy_webclient import assets_dir; print(assets_dir())"
```

Set `clientdir` to the absolute path that prints. `assets_dir()` raises `FileNotFoundError` when the
package carries no bundle, which happens in an editable install of a source checkout; there use
`src/web/dist` after `doit web_build`.

## Install from Source

### Clone the Repository

```bash
git clone https://github.com/endavis/bastproxy-webclient.git
cd bastproxy_webclient
```

### Install in Development Mode

```bash
# Creates .venv and installs the project, editable, with every extra from uv.lock
uv sync --all-extras --dev
```

The development tools, `doit` included, live in the `dev` and `security` extras, and a plain
`uv sync` uninstalls them. Every sync after this first one is `doit install_dev`, which runs the
same command.

## Optional Dependencies

The development setup above installs both extras:

- `dev` - the test, lint, type-check, docs and release tools, `doit` among them
- `security` - `pip-audit`, `bandit` and the other security tools

## Verify Installation

Check that the package is installed correctly:

```python
import bastproxy_webclient
print(bastproxy_webclient.__version__)
```

Or from the command line (if CLI is available):

```bash
package-cli --version
```

## Upgrading

### From PyPI

```bash
pip install --upgrade bastproxy-webclient
```

### From Source

```bash
cd bastproxy_webclient
git pull
doit install_dev
```

## Uninstallation

```bash
pip uninstall bastproxy-webclient
```

## Troubleshooting

### Python Version Issues

Ensure you're using Python 3.12 or higher:

```bash
python --version
```

If you have multiple Python versions:

```bash
python3.12 -m pip install bastproxy-webclient
```

### Virtual Environment Issues

If you encounter issues, try creating a fresh virtual environment:

```bash
rm -rf .venv
uv venv
source .venv/bin/activate
uv pip install bastproxy-webclient
```

### Permission Errors

If you get permission errors, use a virtual environment instead of installing globally:

```bash
uv venv
source .venv/bin/activate
uv pip install bastproxy-webclient
```

## Next Steps

- Read the [Usage Guide](../usage/basics.md) to learn how to use the package
- Check the [API Reference](../reference/api.md) for detailed documentation
- See [Examples](../examples/README.md) for usage examples
