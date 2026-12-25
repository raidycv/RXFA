"""RXFA touch controls for KlipperScreen (installed as panels/rxfa.py)."""
import time
import gi
gi.require_version("Gtk", "3.0")
from gi.repository import Gtk, GLib
from ks_includes.screen_panel import ScreenPanel

STATE = "gcode_macro _AUTOLOADER"
ENTRY = "filament_switch_sensor loader_entry"
COMMANDS = {"load": "RXFA_LOAD_FILAMENT", "unload": "RXFA_UNLOAD_FILAMENT",
            "abort": "AUTOLOADER_ABORT", "jog": "RXFA_JOG"}
DISTANCES = (5, 10, 20, 50, 100)


def policy(status, macros):
    allowed = dict.fromkeys(COMMANDS, False)
    missing = [name for name in ("_AUTOLOADER", *COMMANDS.values()) if name not in macros]
    note = "Missing: " + ", ".join(missing) + ". Upgrade RXFA.cfg in web Macros & pins." if missing else ""
    m = status.get(STATE, {})
    p = status.get("print_stats", {})
    pause = status.get("pause_resume", {}).get("is_paused")
    sd = status.get("virtual_sdcard", {}).get("is_active")
    e = status.get("extruder", {})
    entry = status.get(ENTRY, {})
    tool = status.get("filament_switch_sensor " + str(m.get("tool_sensor", "material_0")), {})
    ready = status.get("webhooks", {}).get("state") == "ready"
    if not ready or type(pause) is not bool or type(sd) is not bool or not m or type(m.get("active")) is not int:
        return allowed, note or "Waiting for Klipper / RXFA status"
    paused = pause or p.get("state") == "paused"
    idle = not paused and not sd and p.get("state") in ("standby", "complete", "cancelled")
    safe = idle or paused
    if not safe:
        return allowed, note or "Print active — pause before unloading"
    a = m["active"]
    allowed["abort"] = COMMANDS["abort"] in macros and bool(a or m.get("heat_goal")) and not m.get("service")
    if m.get("ptfe_mm"):
        allowed["load"] = idle and a == 0 and not m.get("service") and entry.get("enabled") is True and entry.get("filament_detected") is True and COMMANDS["load"] in macros
        return allowed, note or "Distance-only staging • check clear path"
    sensors = all(x.get("enabled") is True and type(x.get("filament_detected")) is bool for x in (entry, tool))
    hot = e.get("can_extrude") is True and isinstance(e.get("temperature"), (int, float)) and e["temperature"] >= 170
    if sensors and not m.get("service"):
        allowed["load"] = idle and a == 0 and entry["filament_detected"] and not tool["filament_detected"] and COMMANDS["load"] in macros
        allowed["unload"] = a in (0, 5, 6) and (entry["filament_detected"] or tool["filament_detected"]) and COMMANDS["unload"] in macros
        allowed["jog"] = idle and a == 0 and hot and entry["filament_detected"] and not tool["filament_detected"] and m.get("rxfa_controls") == 1 and COMMANDS["jog"] in macros
    return allowed, note or ("Paused — unload only" if paused else "Feeder busy" if a or m.get("service") else "Check sensors" if not sensors else "Manual travel requires a warm nozzle" if not hot else "Ready")


class Panel(ScreenPanel):
    def __init__(self, screen, title, **kwargs):
        super().__init__(screen, title, **kwargs)
        self.buttons = []
        self.active = False
        self.timer = None
        self.generation = 0
        self.waiting = False
        self.sending = False
        self.requested_at = 0
        self.status = Gtk.Label(label="Connecting to Klipper…", wrap=True)
        self.sensors = Gtk.Label(label="Entry —  •  Toolhead —  •  Nozzle —")
        self.content.pack_start(self.status, False, False, 2)
        self.content.pack_start(self.sensors, False, False, 2)
        grid = Gtk.Grid(column_homogeneous=True, row_homogeneous=False, column_spacing=5, row_spacing=5)
        self.content.pack_start(grid, True, True, 3)
        for key, icon, label, color, left, width in (
            ("load", "rx-autoloader", "↑ Load", "#227c45", 0, 8),
            ("unload", "rx-autoloader", "↓ Unload", "#a75914", 8, 8),
            ("abort", "cancel", "Abort cycle", "#a92d35", 16, 4)):
            b = self._gtk.Button(icon, label)
            b.set_vexpand(True)
            self.add_button(b, key, COMMANDS[key], color)
            grid.attach(b, left, 0, width, 3)
        for row, direction, color in ((3, 1, "#227c45"), (4, -1, "#a75914")):
            for column, mm in enumerate(DISTANCES):
                b = Gtk.Button(label=f"{'↑' if direction > 0 else '↓'} {mm} mm")
                b.set_vexpand(False)
                self.add_button(b, "jog", f"RXFA_JOG MM={direction * mm}", color)
                grid.attach(b, column * 4, row, 4, 1)

    def add_button(self, button, key, script, color):
        provider = Gtk.CssProvider()
        provider.load_from_data((
            f"button {{background-image:none;background-color:{color};color:white;border-radius:10px;"
            "padding:6px;border:1px solid rgba(255,255,255,0.25);}"
            "button:disabled {background-image:none;background-color:#32363c;color:#90949b;}"
        ).encode())
        button.get_style_context().add_provider(provider, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION + 1)
        button.set_sensitive(False)
        button.connect("clicked", self.click, key, script)
        self.buttons.append((button, key))

    def macros(self):
        return {x[12:].strip().upper() for x in self._printer.get_config_section_list("gcode_macro ")}

    def apply(self, status):
        allowed, note = policy(status, self.macros())
        self.status.set_text(note)
        m = status.get(STATE, {})
        def sensor(key):
            val = status.get(key, {})
            return "—" if not val.get("enabled") else "Detected" if val.get("filament_detected") else "Clear"
        e = status.get("extruder", {})
        self.sensors.set_text("Entry " + sensor(ENTRY) + "  •  Toolhead " +
                              sensor("filament_switch_sensor " + str(m.get("tool_sensor", "material_0"))) +
                              f"  •  Nozzle {e.get('temperature', 0):.0f}/{e.get('target', 0):.0f}°C")
        for b, key in self.buttons:
            b.set_sensitive(allowed[key] and not self.sending)
        return allowed

    def lock(self):
        for b, _ in self.buttons:
            b.set_sensitive(False)

    def activate(self):
        self.generation += 1
        self.active = True
        self.waiting = False
        self.sending = False
        self.refresh()
        if self.timer is None:
            self.timer = GLib.timeout_add(1000, self.refresh)

    def deactivate(self):
        self.active = False
        self.generation += 1
        if self.timer is not None:
            GLib.source_remove(self.timer)
            self.timer = None
        self.lock()

    def query(self, callback):
        names = self.macros()
        items = {k: None for k in ("webhooks", "print_stats", "pause_resume", "virtual_sdcard", "extruder")}
        if "_AUTOLOADER" in names:
            items[STATE] = None
        for key in self._printer.get_config_section_list("filament_switch_sensor "):
            items[key] = None
        self._screen._ws.api.query_objects(items, callback)

    def refresh(self):
        if not self.active:
            return False
        if self.sending:
            return True
        if self.waiting and time.monotonic() - self.requested_at < 3:
            return True
        self.lock()
        self.generation += 1
        generation = self.generation
        self.waiting = True
        self.requested_at = time.monotonic()
        def done(data, method, params):
            if not self.active or generation != self.generation:
                return
            self.waiting = False
            self.apply(data.get("result", {}).get("status", {}))
        try:
            self.query(done)
        except Exception:
            self.waiting = False
            self.apply({})
        return True

    def click(self, widget, key, script):
        if not self.active or self.sending:
            return
        self.sending = True
        self.lock()
        self.generation += 1
        generation = self.generation
        dispatched = False
        def checked(data, method, params):
            nonlocal dispatched
            if not self.active or generation != self.generation:
                return
            status = data.get("result", {}).get("status", {})
            allowed, note = policy(status, self.macros())
            if allowed[key]:
                dispatched = True
                # Keep every control locked until Moonraker acknowledges the command.
                def sent(*args):
                    if self.active and generation == self.generation:
                        self.sending = False
                        self.waiting = False
                        self.refresh()
                try:
                    self._screen._ws.send_method("printer.gcode.script", {"script": script}, sent)
                except Exception:
                    sent()
                return
            self.sending = False
            self.waiting = False
            self.apply(status)
        def timeout():
            if self.active and generation == self.generation and self.sending and not dispatched:
                self.sending = False
                self.waiting = False
                self.refresh()
            return False
        GLib.timeout_add(4000, timeout)
        try:
            self.query(checked)
        except Exception:
            timeout()
