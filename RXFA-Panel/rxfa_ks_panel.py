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


def load_command(macros, state):
    if "RXFA_LOAD_FILAMENT" in macros:
        return "RXFA_LOAD_FILAMENT"
    if state.get("panel_api") == 5 and "LONG_LOAD_FILAMENT" in macros:
        return "LONG_LOAD_FILAMENT"
    return None


def policy(status, macros):
    allowed = dict.fromkeys(COMMANDS, False)
    m = status.get(STATE, {})
    missing = [name for name in ("_AUTOLOADER", "RXFA_UNLOAD_FILAMENT", "AUTOLOADER_ABORT", "RXFA_JOG") if name not in macros]
    if not load_command(macros, m):
        missing.append("RXFA_LOAD_FILAMENT")
    note = "Missing: " + ", ".join(missing) + " · Upgrade RXFA.cfg in web Macros & pins." if missing else ""
    p = status.get("print_stats", {})
    pause = status.get("pause_resume", {}).get("is_paused")
    sd = status.get("virtual_sdcard", {}).get("is_active")
    e = status.get("extruder", {})
    entry = status.get(ENTRY, {})
    tool = status.get("filament_switch_sensor " + str(m.get("tool_sensor", "material_0")), {})
    ready = status.get("webhooks", {}).get("state") == "ready"
    if not ready or type(pause) is not bool or type(sd) is not bool or not m or type(m.get("active")) is not int:
        return allowed, "Waiting for live Klipper / RXFA status"
    paused = pause or p.get("state") == "paused"
    idle = not paused and not sd and p.get("state") in ("standby", "complete", "cancelled")
    safe = idle or paused
    if not safe:
        return allowed, note or "Print active — pause before unloading"
    a = m["active"]
    allowed["abort"] = COMMANDS["abort"] in macros and bool(a or m.get("heat_goal")) and not m.get("service")
    if m.get("ptfe_mm"):
        allowed["load"] = idle and a == 0 and not m.get("service") and entry.get("enabled") is True and entry.get("filament_detected") is True and bool(load_command(macros, m))
        return allowed, note or "Distance-only staging • check clear path"
    sensors = all(x.get("enabled") is True and type(x.get("filament_detected")) is bool for x in (entry, tool))
    hot = e.get("can_extrude") is True and isinstance(e.get("temperature"), (int, float)) and e["temperature"] >= 170
    if sensors and not m.get("service"):
        allowed["load"] = idle and a == 0 and entry["filament_detected"] and not tool["filament_detected"] and bool(load_command(macros, m))
        # Match the web interlocks. Legacy unload always moves the extruder.
        temperature_ok = hot and (e.get("target") == 0 or isinstance(e.get("target"), (int, float)) and abs(e["temperature"] - e["target"]) <= 4)
        cold_feeder = idle and m.get("rxfa_cold_unload") == 1 and entry["filament_detected"] and (not tool["filament_detected"] or a == 6 and not m.get("gripped_tip") and (m.get("prepare_only") or not m.get("hot_load")))
        custom = idle and bool(m.get("unload_hook")) and entry["filament_detected"] and tool["filament_detected"] and a in (0, 6)
        allowed["unload"] = a in (0, 5, 6) and (entry["filament_detected"] or tool["filament_detected"]) and (temperature_ok or cold_feeder or custom) and COMMANDS["unload"] in macros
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
        button.get_style_context().add_provider(provider, Gtk.STYLE_PROVIDER_PRIORITY_USER + 1)
        button.set_sensitive(False)
        button.connect("clicked", self.click, key, script)
        self.buttons.append((button, key))

    def macros(self):
        configured = {x[12:].strip().upper() for x in self._printer.get_config_section_list("gcode_macro ")}
        registered = getattr(self._printer, "available_commands", None)
        if isinstance(registered, dict) and registered:
            return {str(x).upper() for x in registered}
        return configured

    def apply(self, status):
        allowed, note = policy(status, self.macros())
        self.status.set_text(note)
        m = status.get(STATE, {})
        def sensor(key):
            val = status.get(key, {})
            return "—" if not val.get("enabled") else "Detected" if val.get("filament_detected") else "Clear"
        e = status.get("extruder", {})
        nozzle = f"{e['temperature']:.0f}/{e['target']:.0f}°C" if all(isinstance(e.get(k), (int, float)) for k in ("temperature", "target")) else "—"
        self.sensors.set_text("Entry " + sensor(ENTRY) + "  •  Toolhead " +
                              sensor("filament_switch_sensor " + str(m.get("tool_sensor", "material_0"))) +
                              "  •  Nozzle " + nozzle)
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
        # Query only known RXFA objects; unrelated configured sensors may not
        # be registered printer objects. Favour the direct websocket method
        # rather than the version-dependent KlipperScreen API wrapper.
        ws = self._screen._ws
        items = {
            "webhooks": ["state"], "print_stats": ["state"],
            "pause_resume": ["is_paused"], "virtual_sdcard": ["is_active"],
            "extruder": ["temperature", "target", "can_extrude"],
            STATE: None, ENTRY: ["enabled", "filament_detected"],
        }
        def base(data, method, params):
            status = data.get("result", {}).get("status", {})
            m = status.get(STATE, {})
            if not m or m.get("ptfe_mm"):
                callback(data, method, params)
                return
            tool = "filament_switch_sensor " + str(m.get("tool_sensor", "material_0"))
            # One complete snapshot for action checks, including the exact
            # toolhead sensor selected by the installed RXFA configuration.
            full = dict(items, **{tool: ["enabled", "filament_detected"]})
            if ws.send_method("printer.objects.query", {"objects": full}, callback) is False:
                callback({}, method, params)
        if ws.send_method("printer.objects.query", {"objects": items}, base) is False:
            callback({}, "", {})

    def refresh(self):
        if not self.active:
            return False
        if self.sending:
            return True
        if self.waiting and time.monotonic() - self.requested_at < 3:
            return True
        if self.waiting:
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
            if data.get("error"):
                self.status.set_text("Moonraker query failed: " + str(data["error"].get("message", "unknown error")))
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
                    command = load_command(self.macros(), status.get(STATE, {})) if key == "load" else script
                    if self._screen._ws.send_method("printer.gcode.script", {"script": command}, sent) is False:
                        sent()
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
