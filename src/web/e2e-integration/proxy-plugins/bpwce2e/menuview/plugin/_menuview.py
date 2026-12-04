"""Publish a view whose window menu holds two items; the integration test clicks them."""

from typing import Any

from bastproxy.libs.webview import ViewBuilder
from bastproxy.plugins._baseplugin import BasePlugin, RegisterPluginHook


class MenuViewPlugin(BasePlugin):
    """A plugin with one view and a window menu."""

    @RegisterPluginHook("after_load", priority=60)
    def _phook_menuview_add_view(self) -> None:
        """Publish the view as a data provider."""
        self.api("plugins.core.web:web.provider.add")(
            self.plugin_id,
            "menu",
            self._menu_view_snapshot,
            kind="view",
            title="Integration menu",
        )

    def _menu_view_snapshot(self) -> dict[str, Any]:
        """Build the view each time it is asked for, with the cookbook's greet command."""
        builder = ViewBuilder(self.api("plugins.core.colors:colorcode.to.spans"))
        greeting = self.api("plugins.core.settings:setting.get")("plugins.test.cookbook", "greeting")
        menu = [
            builder.menu_item("Greet", "test.cookbook.greet", ["Ann"]),
            builder.menu_item("Plain greeting", "test.cookbook.greet", checked=greeting == "Hello"),
        ]
        return builder.view(builder.text("Use the window menu"), title="Integration menu", menu=menu)
