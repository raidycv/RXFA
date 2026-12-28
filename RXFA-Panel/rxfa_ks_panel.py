"""RXFA touch controls for KlipperScreen (installed as panels/rxfa.py)."""
import time
import gi
gi.require_version("Gtk", "3.0")
from gi.repository import Gtk, GLib
from ks_includes.screen_panel import ScreenPanel

STATE = "gcode_macro _AUTOLOADER"
ENTRY = "filament_switch_sensor loader_entry"
COMMANDS = {"load": "RXFA_LOAD_FILAMENT", "unload": "RXFA_UNLOAD_FILAMENT",
            "abort": "AUTOLOADER_ABORT", "retry": "A_RELOAD"}


MATERIALS = (("PLA", 210), ("PETG", 240), ("ABS", 250), ("ASA", 255), ("PA", 260), ("TPU", 220))
UNLOAD_PRESET = ("Unload", 150)


def profile_choices(custom):
    """Show printer-saved profile temperatures, never implicitly apply tuning."""
    result = list(MATERIALS)
    seen = {name.casefold() for name, _ in (*MATERIALS, UNLOAD_PRESET)}
    if isinstance(custom, list) and len(custom) <= 50:
        for p in custom:
            if not isinstance(p, dict):
                continue
            name, temp = p.get("name"), p.get("temp")
            if isinstance(name, str) and 0 < len(name.strip()) <= 48 and name.strip().casefold() not in seen and type(temp) is int and 170 <= temp <= 350:
                name = name.strip()
                result.append((name, temp))
                seen.add(name.casefold())
    return result + [UNLOAD_PRESET]


def heat_allowed(status):
    m = status.get(STATE, {})
    return (
        status.get("webhooks", {}).get("state") == "ready"
        and status.get("print_stats", {}).get("state") in ("standby", "complete", "cancelled")
        and status.get("pause_resume", {}).get("is_paused") is False
        and status.get("virtual_sdcard", {}).get("is_active") is False
        and type(m.get("active")) is int and m["active"] in (0, 5, 6)
        and not m.get("service") and not m.get("heat_goal")
    )


def valid_heat_target(status, target):
    max_temp = status.get("configfile", {}).get("settings", {}).get("extruder", {}).get("max_temp")
    return heat_allowed(status) and type(target) is int and (
        target == 0 or isinstance(max_temp, (int, float)) and not isinstance(max_temp, bool)
        and 150 <= target < max_temp
    )


def load_command(macros, state):
    if "RXFA_LOAD_FILAMENT" in macros:
        return "RXFA_LOAD_FILAMENT"
    if state.get("panel_api") == 5 and "LONG_LOAD_FILAMENT" in macros:
        return "LONG_LOAD_FILAMENT"
    return None


def cold_actions(status, macros, cut=False):
    m = status.get(STATE, {})
    entry = status.get(ENTRY, {})
    tool = status.get("filament_switch_sensor " + str(m.get("tool_sensor", "material_0")), {})
    actions = {}
    if (not heat_allowed(status) or m.get("rxfa_inlet_off") or m.get("ptfe_mm")
            or entry.get("enabled") is not True or entry.get("filament_detected") is not True
            or tool.get("enabled") is not True or type(tool.get("filament_detected")) is not bool):
        return actions, "Feeder only · check idle state and both sensors"
    present = tool["filament_detected"]
    a = m["active"]
    if not present and a == 0 and m.get("destinations") == 1 and COMMANDS["load"] in macros:
        actions["load"] = "RXFA_LOAD_FILAMENT PREPARE=1"
    if m.get("rxfa_cold_unload") == 1 and ("_RXFA_START_RETRACT" in macros or m.get("rxfa_screen_stage") == 1):
        if not present or (a == 6 and not m.get("gripped_tip") and (m.get("prepare_only") or m.get("hot_load") == 0)):
            actions["unload"] = "_RXFA_START_RETRACT"
        elif a == 0 and not m.get("gripped_tip") and m.get("rxfa_precut") == 1 and COMMANDS["unload"] in macros:
            if m.get("hot_load") != 0 and m.get("rxfa_screen_stage") != 1:
                return actions, "Pre-cut unload requires Hot load off in RXFA settings"
            if not cut:
                return actions, "Use Unload cut only when filament is cut and free of gears"
            actions["unload"] = "RXFA_UNLOAD_FILAMENT PRECUT=1" + (" FEEDER_ONLY=1" if m.get("rxfa_screen_stage") == 1 else "")
    return actions, "Feeder only · stops at inlet · no nozzle movement" if actions else "Check RXFA.cfg and filament position"


def extra_action(status, macros, key):
    m = status.get(STATE, {})
    if key == "homecut":
        entry = status.get(ENTRY, {})
        if (m.get("rxfa_cut_unload") == 2 and "RXFA_HOME_CUT_UNLOAD" in macros
                and status.get("extruder", {}).get("can_extrude") is True and not m.get("ptfe_mm")
                and entry.get("enabled") is True and entry.get("filament_detected") is True
                and extra_action(status, macros, "cut")):
            return "RXFA_HOME_CUT_UNLOAD"
        return None
    if key == "precut":
        cmd = cold_actions(status, macros, True)[0].get("unload", "")
        return cmd if "PRECUT=1" in cmd else None
    tool = status.get("filament_switch_sensor " + str(m.get("tool_sensor", "material_0")), {})
    if (key == "cut" and heat_allowed(status) and m.get("active") == 0 and not m.get("rxfa_inlet_off")
            and m.get("cut_hook") and "RXFA_CUT" in macros and str(m["cut_hook"]).upper() in macros
            and tool.get("enabled") is True and tool.get("filament_detected") is True):
        return "RXFA_CUT"


def policy(status, macros, cold=False, cut=False):
    allowed = dict.fromkeys(COMMANDS, False)
    m = status.get(STATE, {})
    missing = [name for name in ("_AUTOLOADER", "RXFA_UNLOAD_FILAMENT", "AUTOLOADER_ABORT") if name not in macros]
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
    if cold:
        actions, info = cold_actions(status, macros, cut)
        for key in actions:
            allowed[key] = True
        return allowed, info
    if m.get("ptfe_mm"):
        allowed["load"] = idle and a == 0 and not m.get("service") and entry.get("enabled") is True and entry.get("filament_detected") is True and bool(load_command(macros, m))
        return allowed, note or "Distance-only staging • check clear path"
    sensors = not m.get("rxfa_inlet_off") and all(x.get("enabled") is True and type(x.get("filament_detected")) is bool for x in (entry, tool))
    hot = e.get("can_extrude") is True and isinstance(e.get("temperature"), (int, float)) and e["temperature"] >= 170
    if sensors and not m.get("service"):
        allowed["retry"] = idle and a == 5 and not m.get("manual_reload") and entry["filament_detected"] and COMMANDS["retry"] in macros
        allowed["load"] = idle and a == 0 and entry["filament_detected"] and not tool["filament_detected"] and bool(load_command(macros, m))
        # Match the web interlocks. Legacy unload always moves the extruder.
        temperature_ok = hot and (e.get("target") == 0 or isinstance(e.get("target"), (int, float)) and abs(e["temperature"] - e["target"]) <= 4)
        if "unload_min" in m:
            minimum, target = m["unload_min"], e.get("target")
            temperature_ok = (e.get("can_extrude") is True and
                              all(type(n) in (int, float) for n in (minimum, target, e.get("temperature"))) and
                              minimum >= 150 and (e["temperature"] >= minimum if target == 0 else
                                                  target >= minimum and abs(e["temperature"] - target) <= 4))
        cold_feeder = idle and m.get("rxfa_cold_unload") == 1 and entry["filament_detected"] and (not tool["filament_detected"] or a == 6 and not m.get("gripped_tip") and (m.get("prepare_only") or not m.get("hot_load")))
        custom = idle and bool(m.get("unload_hook")) and entry["filament_detected"] and tool["filament_detected"] and a in (0, 6)
        allowed["unload"] = a in (0, 5, 6) and (entry["filament_detected"] or tool["filament_detected"]) and (temperature_ok or cold_feeder or custom) and COMMANDS["unload"] in macros
    return allowed, note or ("Paused — unload only" if paused else "Feeder busy" if a or m.get("service") else "Check sensors" if not sensors else "Ready — unload requires heat or configured cold unload" if not hot and not allowed["unload"] else "Ready")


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
        self.pages = Gtk.Stack()
        self.content.pack_start(self.pages, True, True, 3)
        self.pages.add_named(grid, "controls")
        profile_page = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=5)
        back = self._gtk.Button("back", "Back to controls")
        back.connect("clicked", lambda *_: self.pages.set_visible_child_name("controls"))
        profile_page.pack_start(back, False, False, 0)
        scroll = Gtk.ScrolledWindow()
        scroll.set_policy(Gtk.PolicyType.NEVER, Gtk.PolicyType.AUTOMATIC)
        self.profile_grid = Gtk.Grid(column_homogeneous=True, column_spacing=5, row_spacing=5)
        scroll.add(self.profile_grid)
        profile_page.pack_start(scroll, True, True, 0)
        self.pages.add_named(profile_page, "profiles")
        for key, icon, label, color, left, width in (
            ("load", "rx-autoloader", "↑ Load", "#227c45", 0, 6),
            ("unload", "rx-autoloader", "↓ Unload", "#a75914", 6, 6),
            ("retry", "refresh", "Retry", "#275b92", 12, 4),
            ("abort", "cancel", "Abort cycle", "#a92d35", 16, 4)):
            b = self._gtk.Button(icon, label)
            b.set_vexpand(True)
            self.add_button(b, key, COMMANDS[key], color)
            grid.attach(b, left, 0, width, 3)
        extrude = self._gtk.Button("extrude", "Extrude / Retract")
        extrude.connect("clicked", lambda *_: self._screen.show_panel("extrude", "Extrude"))
        grid.attach(extrude, 0, 5, 10, 1)
        self.profile = Gtk.Button(label="PLA 210°C")
        self.profile.connect("clicked", lambda *_: self.pages.set_visible_child_name("profiles"))
        self.profile_temps = []
        self.selected_profile = ("PLA", 210)
        self.preheat = self._gtk.Button("heat-up", "Preheat")
        self.cooldown = self._gtk.Button("cool-down", "Cooldown")
        self.preheat.connect("clicked", lambda *_: self.select_heat())
        self.cooldown.connect("clicked", lambda *_: self.select_heat(0))
        self.cold = Gtk.CheckButton(label="Feeder only · no heat")
        self.cold.set_active(True)
        grid.attach(self.cold, 0, 3, 8, 1)
        for key, label, left, width in (("cut", "Cut", 8, 4), ("precut", "Unload cut & free", 12, 8)):
            button = Gtk.Button(label=label)
            self.add_button(button, key, "", "#70462a")
            grid.attach(button, left, 3, width, 1)
        self.homecut = Gtk.Button(label="G28 XY ✂️⏬")
        self.homecut.set_no_show_all(True)
        self.homecut.set_tooltip_text("Home XY, cut, reverse both drives and unload. Preheat if required.")
        self.add_button(self.homecut, "homecut", "", "#16476b")
        grid.attach(self.homecut, 10, 5, 10, 1)
        self.cold.connect("toggled", self.change_mode)
        grid.attach(self.profile, 0, 4, 12, 1)
        grid.attach(self.preheat, 12, 4, 4, 1)
        grid.attach(self.cooldown, 16, 4, 4, 1)
        self.populate_profiles([])
        self.lock()

    def change_mode(self, widget):
        if self.active and not self.sending:
            self.lock()
            self.waiting = False
            self.refresh()

    def populate_profiles(self, custom):
        choices = profile_choices(custom)
        if choices == self.profile_temps:
            return
        self.profile_temps = choices
        if self.selected_profile not in choices:
            self.selected_profile = choices[0]
        self.profile.set_label(f"{self.selected_profile[0]} {self.selected_profile[1]}°C")
        for child in self.profile_grid.get_children():
            self.profile_grid.remove(child)
        for i, (name, temp) in enumerate(choices):
            button = Gtk.Button(label=f"{name}\n{temp}°C")
            button.set_size_request(-1, 56)
            button.connect("clicked", self.choose_profile, (name, temp))
            self.profile_grid.attach(button, i % 3, i // 3, 1, 1)
        self.profile_grid.show_all()

    def choose_profile(self, widget, choice):
        self.selected_profile = choice
        self.profile.set_label(f"{choice[0]} {choice[1]}°C")
        self.pages.set_visible_child_name("controls")

    def load_profiles(self):
        token = object()
        self.profile_token = token
        def loaded(data, *_):
            if self.active and self.profile_token is token:
                self.populate_profiles(data.get("result", {}).get("value", []))
        try:
            self._screen._ws.send_method("server.database.get_item", {"namespace": "rxfa", "key": "profiles"}, loaded)
        except Exception:
            pass  # Built-in presets remain available.

    def select_heat(self, target=None):
        if not self.active or self.sending:
            return
        if target is None:
            target = self.selected_profile[1]
        self.sending = True
        self.lock()
        self.generation += 1
        generation = self.generation
        dispatched = False
        def finish(*_):
            if self.active and generation == self.generation:
                self.sending = False
                self.waiting = False
                self.refresh()
        def checked(data, *_):
            nonlocal dispatched
            if not self.active or generation != self.generation or not self.sending:
                return
            status = data.get("result", {}).get("status", {})
            if not valid_heat_target(status, target):
                self.sending = False
                self.waiting = False
                self.apply(status)
                self.status.set_text("Preheat cancelled — check printer state and heater limit")
                return
            keep = "RXFA_KEEP_HOT\n" if "RXFA_KEEP_HOT" in self.macros() else ""
            dispatched = True
            try:
                if self._screen._ws.send_method("printer.gcode.script", {"script": f"{keep}SET_HEATER_TEMPERATURE HEATER=extruder TARGET={target}"}, finish) is False:
                    finish()
            except Exception:
                finish()
        def timeout():
            if not dispatched:
                finish()
            return False
        GLib.timeout_add(4000, timeout)
        try:
            self.query(checked, with_config=True)
        except Exception:
            finish()

    def add_button(self, button, key, script, color):
        provider = Gtk.CssProvider()
        provider.load_from_data((
            f"button {{background-image:none;background-color:{color};color:white;border-radius:10px;"
            "padding:6px;border:1px solid rgba(255,255,255,0.25);}"
            f"button:disabled {{background-image:none;background-color:{color};color:white;opacity:1;}}"
            "button:disabled label, button:disabled image {color:white;opacity:1;}"
        ).encode())
        button.get_style_context().add_provider(provider, Gtk.STYLE_PROVIDER_PRIORITY_USER + 1)
        self.set_button_enabled(button, False)
        button.connect("clicked", self.click, key, script)
        self.buttons.append((button, key))

    @staticmethod
    def set_button_enabled(button, enabled):
        button.set_sensitive(enabled)
        button.set_opacity(1.0 if enabled else 0.35)

    def macros(self):
        configured = {x[12:].strip().upper() for x in self._printer.get_config_section_list("gcode_macro ")}
        registered = getattr(self._printer, "available_commands", None)
        if isinstance(registered, dict) and registered:
            return {str(x).upper() for x in registered}
        return configured

    def apply(self, status):
        cold = self.cold.get_active()
        self.cold.set_sensitive(not self.sending)
        allowed, note = policy(status, self.macros(), cold)
        self.homecut.set_visible(bool(status.get(STATE, {}).get("cut_hook")))
        for key in ("cut", "precut", "homecut"):
            allowed[key] = bool(extra_action(status, self.macros(), key))
        if cold and not status.get(STATE, {}).get("destinations"):
            note = "Update RXFA.cfg for feeder-only controls"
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
            self.set_button_enabled(b, allowed[key] and not self.sending)
        for b in (self.preheat, self.cooldown):
            self.set_button_enabled(b, heat_allowed(status) and not self.sending)
        self.profile.set_sensitive(not self.sending)
        return allowed

    def lock(self):
        self.cold.set_sensitive(False)
        for b, _ in self.buttons:
            self.set_button_enabled(b, False)
        for b in (self.preheat, self.cooldown):
            self.set_button_enabled(b, False)
        self.profile.set_sensitive(False)

    def activate(self):
        self.generation += 1
        self.active = True
        self.pages.set_visible_child_name("controls")
        self.waiting = False
        self.sending = False
        self.refresh()
        self.load_profiles()
        if self.timer is None:
            self.timer = GLib.timeout_add(1000, self.refresh)

    def deactivate(self):
        self.active = False
        self.cold.set_active(True)
        self.generation += 1
        if self.timer is not None:
            GLib.source_remove(self.timer)
            self.timer = None
        self.lock()

    def query(self, callback, with_config=False):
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
        if with_config:
            items["configfile"] = ["settings"]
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
        cold = self.cold.get_active()
        self.lock()
        self.generation += 1
        generation = self.generation
        dispatched = False
        def checked(data, method, params):
            nonlocal dispatched
            if not self.active or generation != self.generation or dispatched or not self.sending:
                return
            status = data.get("result", {}).get("status", {})
            allowed, note = policy(status, self.macros(), cold)
            extra = extra_action(status, self.macros(), key)
            if extra or allowed.get(key):
                dispatched = True
                # Keep every control locked until Moonraker acknowledges the command.
                def sent(*args):
                    if self.active and generation == self.generation:
                        self.sending = False
                        self.waiting = False
                        self.refresh()
                try:
                    command = load_command(self.macros(), status.get(STATE, {})) if key == "load" else script
                    if extra:
                        command = extra
                    elif cold and key != "abort":
                        command = cold_actions(status, self.macros())[0][key]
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
