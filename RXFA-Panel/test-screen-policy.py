import ast
from pathlib import Path
from copy import deepcopy
# Run the actual logic without requiring a GTK display.
module=ast.parse(Path('rxfa_ks_panel.py').read_text())
body=[n for n in module.body if isinstance(n,(ast.Assign,ast.FunctionDef))]
env={}
exec(compile(ast.Module(body=body,type_ignores=[]),'panel','exec'),env)
policy=env['policy']
macros={'_AUTOLOADER',*env['COMMANDS'].values()}
s={'webhooks':{'state':'ready'},'print_stats':{'state':'standby'},'virtual_sdcard':{'is_active':False},'pause_resume':{'is_paused':False},'extruder':{'temperature':200,'target':200,'can_extrude':True},env['STATE']:{'active':0,'rxfa_controls':1},env['ENTRY']:{'enabled':True,'filament_detected':True},'filament_switch_sensor material_0':{'enabled':True,'filament_detected':False}}
assert policy(s,macros)[0]=={'load':True,'unload':True,'abort':False,'jog':True}
a,n=policy(s,macros-{'RXFA_JOG'});assert a['load'] and not a['jog'] and 'RXFA_JOG' in n
s['print_stats']['state']='printing';assert not any(policy(s,macros)[0].values())
s['pause_resume']['is_paused']=True;s['virtual_sdcard']['is_active']=True
assert policy(s,macros)[0]=={'load':False,'unload':True,'abort':False,'jog':False}
s['webhooks']['state']='shutdown';assert not any(policy(s,macros)[0].values())
assert not any(policy({},macros)[0].values())
print('PASS KlipperScreen policy, macro compatibility, printing, paused and offline')
