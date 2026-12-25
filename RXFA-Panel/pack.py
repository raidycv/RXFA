from pathlib import Path as P
import re,json
cfg=P('examples/RXFA.cfg').read_text()
js=P('settings.js').read_text()
spec=re.findall(r"^ \['(\w+)',",js,re.M)
vals={k:float(re.search('^variable_'+k+r': ([0-9.]+)',cfg,re.M)[1]) for k in spec}
assert len(vals)==21
vals['hot_load']=1
legacy=P('legacy.cfg').read_text()
def section(t,k):
 return t.split('[gcode_macro '+k+']\n')[1].split('\n[')[0].rstrip()
patches=[[section(t,k) for t in (legacy,P('v04.cfg').read_text())] for k in ('Long_LOAD_FILAMENT','_AUTOLOADER_HANDOFF','FINISH_FILAMENT_LOAD')]
js=js.replace('__PATCHES__',json.dumps(patches))
s=P('v1.base').read_text().replace('</style>',P('settings.css').read_text()+'</style>').replace('<button id="mode">','<button id="openSet">Settings</button><button id="mode">').replace('<dialog id="promptBox">',P('settings.html').read_text()+'<dialog id="promptBox">').replace('<div id="msg"','<p id="saved" role="status" style="color:#79dfc0;margin-bottom:10px"></p><div id="msg"').replace('tip:180};render();','tip:180};useDemo();render();').replace('print:p.state,running:', 'paused,sd,print:p.state,running:').replace("function render(){","function render(){\n if($('settings').open&&live&&!busy&&!lock)updateSet();").replace('\ndemo();\n</script>', '\n'+js.replace('DEFAULTS',json.dumps(vals))+'\ndemo();\n</script>')
boards=P('boards.js').read_text().replace('__BOARDS__',P('boards.json').read_text())
pins=P('pins.js').read_text().replace('__DISTANCE__',json.dumps(P('distance.cfg').read_text())).replace('__V067__',json.dumps(P('v067.cfg').read_text())).replace('__V080__',json.dumps(P('v080.cfg').read_text())).replace('__V073__',json.dumps(P('v073.cfg').read_text())).replace('__V072__',json.dumps(P('v072.cfg').read_text())).replace('__V071__',json.dumps(P('v071.cfg').read_text())).replace('__V070__',json.dumps(P('v070.cfg').read_text())).replace('__TEMPLATE__',json.dumps(cfg).replace('</','<\\/'))
s=s.replace('<button id="openSet">','<button id="pinOpen">Pin setup</button><button id="openSet">').replace('<dialog id="settings"',P('pins.html').read_text()+'<dialog id="settings"').replace('\ndemo();\n</script>','\n'+pins+'\n'+P('motor.js').read_text()+'\n'+boards+'\ndemo();\n</script>')
s=s.replace('<button id="mode">Connect printer</button>', '<button id="mode" hidden>Retry connection</button>')
s=s.replace('</style>',P('workspace.css').read_text()+'</style>').replace('<article>',P('workspace.html').read_text()+'<div id="homeView"><article>',1).replace('<div class="row" id="foot">','</div><div class="row" id="foot">')
s=s.replace('\ndemo();\n</script>','\n'+P('workspace.js').read_text()+'\n'+P('controls.js').read_text()+'\n'+P('route.js').read_text()+'\nstartPanel();\n</script>')
s=s.replace('<article class="lower">',P('route.html').read_text()+'<article class="lower">')
P('web/index.html').write_text(s)
