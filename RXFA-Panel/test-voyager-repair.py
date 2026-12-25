"""Simulate release replacement on a disposable Voyager root."""
import json
import os
from pathlib import Path
import runpy
import subprocess
import sys
import tempfile
import time
from unittest.mock import patch

m=runpy.run_path("voyager-repair.py")
with tempfile.TemporaryDirectory() as tmp:
    home=Path(tmp)
    root=home/"voyager-ui"
    root.mkdir()
    config=home/"printer_data/config"
    config.mkdir(parents=True)
    idx=root/"index.html"
    fresh="<html><body>Voyager update</body></html>"
    idx.write_text(fresh)
    with patch.dict(os.environ, HOME=str(home)):
        m["run_setup"](root,config)
        assert not m["needs_repair"](root)
        # Voyager update replaces the directory's managed files and entry HTML.
        for name in ("rxfa.html","rxfa-launcher.js"):
            (root/name).unlink()
        idx.write_text(fresh)
        assert m["needs_repair"](root)
        assert not m["check"](root,config)
        assert idx.read_text()==fresh
        later=time.time()+65
        assert m["check"](root,config,later)
        assert idx.read_text().count("rxfa-launcher.js")==1
        assert not m["check"](root,config,later)
        # Uninstall prevents automatic reinstall.
        marker, units=m["locations"](home)
        marker.parent.mkdir(parents=True)
        marker.write_text(json.dumps({"root":str(root),"config":str(config)}))
        subprocess.run([sys.executable,"setup.py","remove","--ui","voyager-ui","--root",str(root),"--config",str(config)],check=True)
        assert not marker.exists()
        assert idx.read_text()==fresh
    service,timer=m["unit_text"](Path("/home/test with spaces/RXFA/voyager-repair.py"))
    assert 'Type=oneshot' in service and '"/home/test with spaces/RXFA/voyager-repair.py"' in service
    assert 'OnUnitInactiveSec=2min' in timer
print("PASS Voyager update replacement, settle guard, idempotent repair and uninstall")
