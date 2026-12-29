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
assert policy(s,macros)[0]=={'load':True,'unload':True,'abort':False,'retry':False}
a,n=policy(s,macros);assert a['load'] and 'RXFA_JOG' not in n
s['print_stats']['state']='printing';assert not any(policy(s,macros)[0].values())
s['pause_resume']['is_paused']=True;s['virtual_sdcard']['is_active']=True
assert policy(s,macros)[0]=={'load':False,'unload':True,'abort':False,'retry':False}
s['webhooks']['state']='shutdown';assert not any(policy(s,macros)[0].values())
assert not any(policy({},macros)[0].values())
s['webhooks']['state']='ready'
s['print_stats']['state']='standby';s['pause_resume']['is_paused']=False;s['virtual_sdcard']['is_active']=False
s[env['STATE']].update(panel_api=5,rxfa_controls=0)
legacy=(macros-{'RXFA_LOAD_FILAMENT'})|{'LONG_LOAD_FILAMENT'}
a,n=policy(s,legacy)
assert a['load'] and a['unload'] and 'RXFA_JOG' not in n and 'RXFA_LOAD_FILAMENT' not in n
assert env['load_command'](legacy,s[env['STATE']])=='LONG_LOAD_FILAMENT'
s['extruder']['temperature']=47;s['extruder']['target']=0
a,n=policy(s,legacy);assert a['load'] and not a['unload']
assert not any(policy({},legacy)[0].values())
print('PASS KlipperScreen current and legacy macro policy, print/paused/cold/offline locks')

# Exercise the actual panel query against a fake websocket. Only the selected
# sensor should be requested, and the callback must receive the full snapshot.
from types import SimpleNamespace
panel = next(n for n in module.body if isinstance(n,ast.ClassDef) and n.name=="Panel")
query = next(n for n in panel.body if isinstance(n,ast.FunctionDef) and n.name=="query")
exec(compile(ast.Module(body=[query],type_ignores=[]),'query','exec'),env)
calls=[]
s[env['STATE']]['tool_sensor']='custom_sensor'
s['filament_switch_sensor custom_sensor']={'enabled':True,'filament_detected':False}
def send(method, params, callback):
    calls.append(params['objects'])
    callback({'result':{'status':{k:s[k] for k in params['objects'] if k in s}}},method,params)
    return True
result=[]
env['query'](SimpleNamespace(_screen=SimpleNamespace(_ws=SimpleNamespace(send_method=send))),lambda data,*args:result.append(data))
assert len(calls)==2 and 'filament_switch_sensor custom_sensor' in calls[1] and 'filament_switch_sensor material_0' not in calls[1]
assert result[0]['result']['status']['extruder']['temperature']==47
print('PASS direct websocket query and custom sensor selection')

# Exercise the opacity helper independently of GTK and check it does not
# re-enable an unavailable command.
method=next(n for n in panel.body if isinstance(n,ast.FunctionDef) and n.name=="set_button_enabled")
method.decorator_list=[]
exec(compile(ast.Module(body=[method],type_ignores=[]),'opacity','exec'),env)
class Button:
    def set_sensitive(self,value): self.sensitive=value
    def set_opacity(self,value): self.opacity=value
b=Button()
env['set_button_enabled'](b,False)
assert b.sensitive is False and b.opacity==0.35
env['set_button_enabled'](b,True)
assert b.sensitive is True and b.opacity==1.0
print('PASS disabled buttons retain 35% opacity without unlocking controls')

choices=env["profile_choices"]([{"name":"My PLA","temp":215},{"name":"PLA","temp":220},{"name":"Bad","temp":900}])
assert choices[0]==("PLA",210) and choices[-1]==("Unload",150) and ("My PLA",215) in choices and ("Bad",900) not in choices
s["configfile"]={"settings":{"extruder":{"max_temp":300}}}
assert env["valid_heat_target"](s,150) and env["valid_heat_target"](s,215) and env["valid_heat_target"](s,0)
assert not env["valid_heat_target"](s,300)
s["print_stats"]["state"]="printing"
assert not env["valid_heat_target"](s,0) and not env["valid_heat_target"](s,215)
print("PASS built-in/custom profile order, heater limit, and active-print preheat lock")

s["print_stats"]["state"]="standby"
s[env["STATE"]]["active"]=5
assert policy(s,macros)[0]["retry"]
assert not policy(s,macros-{"A_RELOAD"})[0]["retry"]
s["print_stats"]["state"]="printing"
assert not policy(s,macros)[0]["retry"]
print("PASS Retry only during failed idle cycle with registered macro")

cold=env['cold_actions']
cm=macros|{'_RXFA_START_RETRACT'}
state=deepcopy(s)
state.update(print_stats={'state':'standby'},extruder={'temperature':22,'target':0,'can_extrude':False})
state[env['STATE']]={'active':0,'destinations':1,'rxfa_cold_unload':1,'rxfa_precut':1,'hot_load':1}
state[env['ENTRY']]={'enabled':True,'filament_detected':True}
tool=state['filament_switch_sensor material_0']={'enabled':True,'filament_detected':False}
assert not cold(state,cm)[0].get('unload')
assert not policy(state,cm)[0]['unload']
state[env['STATE']]['retract_direction_fix']=1
assert cold(state,cm)[0]=={'load':'RXFA_LOAD_FILAMENT PREPARE=1','unload':'_RXFA_START_RETRACT'}
tool['filament_detected']=True
m=state[env['STATE']]
assert not cold(state,cm)[0]
m.update(active=6,prepare_only=1)
assert cold(state,cm)[0]=={'unload':'_RXFA_START_RETRACT'}
m.update(active=0,hot_load=0)
assert not cold(state,cm)[0]
assert 'PRECUT=1' not in open('rxfa_ks_panel.py').read()
for key in ['service','heat_goal','rxfa_inlet_off','gripped_tip']:
    m[key]=1
    assert not cold(state,cm)[0]
    del m[key]
for job in ['printing','paused']:
    state['print_stats']['state']=job
    assert not policy(state,cm,True)[0]['unload']
print('PASS cold staging, feeder-only retract, pre-cut, sensor and job gates')
state['print_stats']['state']='complete'
m.update(rxfa_screen_stage=1,hot_load=1,cut_hook='MY_CUT',prepare_only=0)
cm.update({'RXFA_CUT','MY_CUT'})
extra=env['extra_action']
assert extra(state,cm,'cut')=='RXFA_CUT'
assert not extra(state,cm,'precut')
assert not extra(state,cm-{'MY_CUT'},'cut')
assert not cold(state,cm)[0]
tool['filament_detected']=False
assert cold(state,cm)[0]['load']=='RXFA_LOAD_FILAMENT PREPARE=1'
assert not extra(state,cm,'precut')
tool['filament_detected']=True
for job in ('printing','paused'):
    state['print_stats']['state']=job
    assert not extra(state,cm,'cut') and not extra(state,cm,'precut')
print('PASS touchscreen cut and disabled pre-cut shortcut with Hot load on')
state['print_stats']['state']='standby'
state[env['STATE']]['rxfa_cut_unload']=2
state['extruder']['can_extrude']=True
cm.add('RXFA_HOME_CUT_UNLOAD')
assert extra(state,cm,'homecut')=='RXFA_HOME_CUT_UNLOAD'
assert not extra(state,cm-{'MY_CUT'},'homecut')
for k,v in [('rxfa_cut_unload',1),('service',1),('cut_hook',''),('active',2)]:
    check=deepcopy(state)
    check[env['STATE']][k]=v
    assert not extra(check,cm,'homecut')
for job in ('printing','paused'):
    state['print_stats']['state']=job
    assert not extra(state,cm,'homecut')
