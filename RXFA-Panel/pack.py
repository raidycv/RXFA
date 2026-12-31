from pathlib import Path as P
import re,json,difflib,tempfile,os,base64
# Represent older config templates as edits against the current one.
def delta(path):
 old=P(path).read_text()
 lines=cfg.splitlines(True)
 chunks=[]
 for op,a,b,c,d in difflib.SequenceMatcher(None,lines,old.splitlines(True),autojunk=False).get_opcodes():
  if op=='equal':chunks.append('templateRX.slice(%d,%d)'%(len(''.join(lines[:a])),len(''.join(lines[:b]))))
  else:chunks.append(json.dumps(''.join(old.splitlines(True)[c:d])))
 return '('+'+'.join(chunks)+')'

cfg=P('examples/RXFA.cfg').read_text()
js=P('settings.js').read_text()
spec=re.findall(r"^ \['(\w+)',",js,re.M)
vals={k:float(re.search('^variable_'+k+r': ([0-9.]+)',cfg,re.M)[1]) for k in spec}
assert len(vals)==30
vals['hot_load']=1
legacy=P('legacy.cfg').read_text()
def section(t,k):
 return t.split('[gcode_macro '+k+']\n')[1].split('\n[')[0].rstrip()
patches=[[section(t,k) for t in (legacy,P('v04.cfg').read_text())] for k in ('Long_LOAD_FILAMENT','_AUTOLOADER_HANDOFF','FINISH_FILAMENT_LOAD')]
js=js.replace('__PATCHES__',json.dumps(patches))
s=P('v1.base').read_text().replace('</style>',P('settings.css').read_text()+'</style>').replace('<button id="mode">','<button id="openSet">Settings</button><button id="mode">').replace('<dialog id="promptBox">',P('settings.html').read_text()+'<dialog id="promptBox">').replace('<div id="msg"','<p id="saved" role="status" style="color:#79dfc0;margin-bottom:10px"></p><div id="msg"').replace('tip:180};render();','tip:180};useDemo();render();').replace('print:p.state,running:', 'paused,sd,print:p.state,running:').replace("function render(){","function render(){\n if($('settings').open&&live&&!busy&&!lock)updateSet();").replace('\ndemo();\n</script>', '\n'+js.replace('DEFAULTS',json.dumps(vals))+'\ndemo();\n</script>')
boards=P('boards.js').read_text().replace('__BOARDS__',P('boards.json').read_text())
pins=P('pins.js').read_text().replace('__BEFORERUNOUTCOMMANDS__',delta('vbeforerunoutcommands.cfg')).replace('__BEFOREREINSERT__',delta('vbeforereinsert.cfg')).replace('__BEFOREENTRYRELOAD__',delta('vbeforeentryreload.cfg')).replace('__BEFOREHANDOFFDIAGNOSTICS__',delta('vbeforehandoffdiagnostics.cfg')).replace('__BEFORERUNOUTGUARD__',delta('vbeforerunoutguard.cfg')).replace('__BEFORECONTINUOUSPARK__',delta('vbeforecontinuouspark.cfg')).replace('__BEFOREOPTIONALCUT__',delta('vbeforeoptionalcut.cfg')).replace('__BEFOREIMMEDIATE__',delta('vbeforeimmediate.cfg')).replace('__BEFOREENDJOB__',delta('vbeforeendjob.cfg')).replace('__BEFOREUNLOADRESTORE__',delta('vbeforeunloadrestore.cfg')).replace('__BEFOREDIRECTUNLOAD__',delta('vbeforedirectunload.cfg')).replace('__BEFOREDIRECT__',delta('vbeforedirect.cfg')).replace('__BEFOREFASTHEAT__',delta('vbeforefastheat.cfg')).replace('__BEFORESMOOTH__',delta('vbeforesmooth.cfg')).replace('__BEFORESTEPWAIT__',delta('vbeforestepwait.cfg')).replace('__BEFOREFINALWAIT__',delta('vbeforefinalwait.cfg')).replace('__BEFOREPRINTHEATWAIT__',delta('vbeforeprintheatwait.cfg')).replace('__BEFOREAUTOHANDOFF__',delta('vbeforeautohandoff.cfg')).replace('__BEFORECOLDHANDOFF__',delta('vbeforecoldhandoff.cfg')).replace('__BEFORELOAD__',delta('vbeforeload.cfg')).replace('__BEFORETOLERANCE__',delta('vbeforetolerance.cfg')).replace('__BEFORESEEK__',delta('vbeforeseek.cfg')).replace('__REQUIRED_SECOND__',delta('vbeforeoptional.cfg')).replace('__BEFOREMANUAL__',delta('vbeforemanual.cfg')).replace('__PREPARK__',delta('vprepark.cfg')).replace('__V092__',delta('v092.cfg')).replace('__V091__',delta('v091.cfg')).replace('__SLOW09__',delta('v09slow.cfg')).replace('__BEFORELIMIT__',delta('v09beforelimit.cfg')).replace('__PRELOAD09__',delta('v09preload.cfg')).replace('__REV09__',delta('v09reverse.cfg')).replace('__CUT09__',delta('v09cut.cfg')).replace('__HOME09__',delta('v09home.cfg')).replace('__HOME82__',delta('v082homeold.cfg')).replace('__TRACE82__',delta('v082trace.cfg')).replace('__MIN82__',delta('v082min.cfg')).replace('__STAGE82__',delta('v082stage.cfg')).replace('__SENSOR82__',delta('v082sensor.cfg')).replace('__DISTANCE__',json.dumps(P('distance.cfg').read_text())).replace('__V067__',delta('v067.cfg')).replace('__V080__',delta('v080.cfg')).replace('__V081__',delta('v081.cfg')).replace('__V082__',delta('v082.cfg')).replace('__V073__',delta('v073.cfg')).replace('__V072__',delta('v072.cfg')).replace('__V071__',delta('v071.cfg')).replace('__V070__',delta('v070.cfg')).replace('__TEMPLATE__',json.dumps(cfg).replace('</','<\\/'))
s=s.replace('<button id="openSet">','<button id="pinOpen">Pin setup</button><button id="openSet">').replace('<dialog id="settings"',P('pins.html').read_text()+'<dialog id="settings"').replace('\ndemo();\n</script>','\n'+pins+'\n'+P('motor.js').read_text()+'\n'+boards+'\ndemo();\n</script>')
s=s.replace('<button id="mode">Connect printer</button>', '<button id="mode" hidden>Retry connection</button>')
s=s.replace('</style>',P('workspace.css').read_text()+'</style>').replace('<article>',P('workspace.html').read_text()+'<div id="homeView"><article>',1).replace('<div class="row" id="foot">','</div><div class="row" id="foot">')
s=s.replace('\ndemo();\n</script>','\n'+P('workspace.js').read_text()+'\n'+P('controls.js').read_text()+'\n'+P('route.js').read_text()+'\n'+P('profiles.js').read_text()+'\n'+P('overview.js').read_text()+'\n'+P('sidebar.js').read_text()+'\n'+P('language.js').read_text()+'\nstartPanel();\n</script>')
s=s.replace('<article class="lower">',P('route.html').read_text()+'<article class="lower">')
theme = '<label class="themePicker"><span>Theme</span><select id="panelTheme"><option value="dark">Original</option><option value="rainbow">Rainbow</option><option value="gold">Gold</option><option value="light">White</option></select></label>'
theme += '<div class="themeLevel"><label for="themeBrightness">Brightness</label><input type="range" id="themeBrightness" min="0" max="100" value="55"><output id="themePercent" for="themeBrightness">55%</output></div>'
s=s.replace('<button id="pinOpen">',theme+'<button id="pinOpen">',1)
s=s.replace('</style>',P('theme.css').read_text()+'</style>',1)
s=s.replace("'use strict';", "'use strict';\n"+P('theme.js').read_text(),1)
# Report details are sent only when the user confirms.
s=s.replace('</style>',P('report.css').read_text()+'</style>',1)
s=s.replace('<div class="row" id="foot">',P('report.html').read_text()+'<div class="row" id="foot">',1)
s=s.replace('GitHub ↗</a></nav>','GitHub ↗</a><a id="reportProblem" href="#problemDialog">Report a problem</a></nav>',1)
s=s.replace('\nstartPanel();\n</script>',P('report.js').read_text()+'\nstartPanel();\n</script>',1)
assert 'id="reportProblem"' in s and 'id="problemDialog"' in s
# Bundle the Latin faces with their licenses so the single-file install works offline.
faces=[]
for family in ('Sora','Outfit','Rajdhani','Space Grotesk','Inter','JetBrains Mono'):
 slug=family.lower().replace(' ','-')
 license_text=P(f'fonts/{slug}-LICENSE.txt').read_text()
 faces.append('/* '+license_text.replace('*/','* /')+' */')
 for weight in (400,700):
  data=P(f'fonts/{slug}-{weight}.woff2').read_bytes()
  assert data.startswith(b'wOF2')
  encoded=base64.b64encode(data).decode('ascii')
  faces.append(f'@font-face{{font-family:"{family}";font-weight:{weight};font-display:swap;src:url(data:font/woff2;base64,{encoded}) format("woff2")}}')
s=s.replace('</style>','\n'.join(faces)+'</style>',1)
# Keep the favicon self-contained for all frontends and offline copies.
icon=base64.b64encode(P('favicon.png').read_bytes()).decode('ascii')
s=s.replace('</title>', '</title><link rel="icon" type="image/png" sizes="64x64" href="data:image/png;base64,'+icon+'">', 1)
assert '<title>RXFA' in s and 'startPanel();' in s and s.count('<script>')==1
with tempfile.NamedTemporaryFile(dir='web',mode='w',encoding='utf8',delete=False) as tmp:
 tmp.write(s)
 tmp.flush()
 os.fsync(tmp.fileno())
os.chmod(tmp.name,0o644)
os.replace(tmp.name,'web/index.html')
