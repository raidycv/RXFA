"""Offline Klipper template tests. Requires Jinja2. Simulates command delivery, not hardware."""
import jinja2, re, pathlib
E = jinja2.Environment('{%', '%}', '{', '}', undefined=jinja2.StrictUndefined)
cfg = (pathlib.Path(__file__).parent / 'examples/RXFA.cfg').read_text()
mac = {}
for name, src in re.findall('^\\[(?:gcode_macro|delayed_gcode) (.+?)\\]\\n([^\\[]*?^gcode:\\n(?:[ \\t].*\\n|\\n)*)', cfg, re.M):
    try:
        mac[name] = E.from_string(src.split('gcode:\n')[1])
    except Exception as ex:
        raise AssertionError(name) from ex
print(len(mac))
import ast

def simulate(limit, first, second, fail=False, inlet_only=False, fault=None, temp=210, tolerance=0, reject=False, heat_trace=None, expected_wait=None, stable=0, timeout=8, entry_tip=False):
    s = {k: ast.literal_eval(v) for k, v in re.findall('^variable_(\\w+): (.*)$', cfg, re.M) if not v.startswith('{%')}
    key = 'filament_switch_sensor second'
    s.update(handoff_tolerance=tolerance, stable_seconds=stable, heat_wait_seconds=timeout, start_mode=3, arrival_check="" if inlet_only else key, max_travel=limit, approach_distance=5, arrival_advance=8, parked=int(first > 0))
    p = {'gcode_macro _AUTOLOADER': s, 'filament_switch_sensor loader_entry': dict(enabled=True, filament_detected=True), 'filament_switch_sensor material_0': dict(enabled=True, filament_detected=first == 0), key: dict(enabled=True, filament_detected=second == 0), 'extruder': dict(target=210, temperature=temp, can_extrude=True), 'print_stats': dict(state='printing'), 'pause_resume': dict(is_paused=False), 'configfile': dict(settings=dict(extruder=dict(max_extrude_only_distance=50)))}

    def error(msg):
        raise ValueError(msg)
    if fault in ('mid','smooth'): s.update(handoff=20); p['extruder'].update(target=245,temperature=245)
    if entry_tip: s.update(remove_tip=1,parked=0,handoff=20)
    shared_moves=[]
    mm = 0
    waits = 0

    def call(name, params):
        nonlocal mm, waits
        if name=='_RXFA_PRINT_START_READY' and fault=='drift' and waits==0:
            p['extruder']['temperature']=205
        if name=='_RXFA_PRINT_STEP' and fault:
            if fault=='mid' and mm==8 and waits==0: p['extruder']['temperature']=250
            if fault=='heat': p['extruder']['can_extrude']=False
            if fault=='inlet': p['filament_switch_sensor material_0']['filament_detected']=False
        for cmd in mac[name].render(printer=p, params=params, action_raise_error=error).splitlines():
            cmd = cmd.strip()
            if not cmd or cmd.startswith('#'):
                continue
            op = cmd.split()[0]
            if op == 'SET_GCODE_VARIABLE':
                k, v = re.search('VARIABLE=(\\w+) VALUE=(.+)', cmd).groups()
                s[k] = ast.literal_eval(v)
            elif op == 'FEEDER_SERVO_GRIP':
                s['clamped'] = 1
            elif op == 'FEEDER_SERVO_RELEASE':
                s['clamped'] = 0
            elif op == 'AUTOLOADER_ABORT':
                s.update(active=0, clamped=0)
            elif op == '_RXFA_RECORD':
                pass
            elif op in mac:
                call(op, dict((x.split('=') for x in cmd.split()[1:])))
            elif op == 'G4' and name in ('_RXFA_PRINT_HEAT_TICK','_RXFA_PRINT_START_READY','_RXFA_SEEK_HEAT_TICK'):
                waits += 1
                assert waits <= timeout
                if heat_trace and waits <= len(heat_trace):
                    sample = heat_trace[waits-1]
                    if isinstance(sample,dict):
                        p['extruder'].update(sample)
                    else:
                        p['extruder']['temperature'] = sample
            elif op == 'G1' or ' MOVE=' in cmd:
                assert inlet_only or not p[key]['filament_detected']
                mm += float(re.search('(?:MOVE=| E)([.0-9]+)', cmd)[1])
                if ' MOVE=' in cmd and 'STOP_ON_ENDSTOP' in cmd: mm=min(mm,first)
                if op=='G1' and ' R' in cmd: shared_moves.append(cmd)
                assert mm <= limit + 1e-06
                p['filament_switch_sensor material_0']['filament_detected'] = mm >= first
                p[key]['filament_detected'] = mm >= second
    try:
        call('RXFA_PRINT_START', {})
        if entry_tip: assert not s['remove_tip']
        if inlet_only and not fail and expected_wait is None:
            before = mm
            call('RXFA_PRINT_START', {})
            assert before == mm
    except ValueError as ex:
        if fault=='mid' and fail:
            assert 'outside tolerance' in str(ex) and mm==8 and waits==timeout and not s['clamped'], ex
            return
        if reject:
            assert 'print temperature' in str(ex) and mm == 0 and not s['clamped'], ex
            if expected_wait is not None: assert waits == expected_wait
            return
        if fault:
            assert ('Lost extrusion' if fault=='heat' else 'Sensor 1 clear') in str(ex), ex
        assert 'commanded=' in str(ex), ex
        assert fail and s['active'] == 5 and (not s['clamped']), ex
    else:
        assert not reject and not fail and mm == second and (not s['active']) and (not s['clamped'])
    if expected_wait is not None: assert waits == expected_wait, waits
    if fault=='smooth': assert len(shared_moves)==1 and 'E20 R20' in shared_moves[0],shared_moves
    print('travel', mm, 'limit', limit, 'failed', fail)
simulate(620, 0, 10, True, inlet_only=True, fault='heat')
simulate(620, 0, 10, True, inlet_only=True, fault='inlet')
simulate(35, 25, 35, inlet_only=True)
simulate(620, 0, 10, inlet_only=True)
simulate(620, 25, 35, inlet_only=True)
simulate(30, 25, 35, True, inlet_only=True)
simulate(620, 0, 0)
simulate(620, 0, 4)
simulate(620, 25, 36)
simulate(31.5, 25, 40, True)
simulate(620, 0, 100, True)
simulate(620, 999, 1000, True)

simulate(580,160,180,inlet_only=True,entry_tip=True,fault='smooth')
simulate(580,999,1019,True,inlet_only=True,entry_tip=True)
simulate(580,160,168,entry_tip=True)

def park(distance, entry=True, limit=540):
    s = dict(active=2, cold_retract=2, clamped=1, park_only=1, park_origin=-1, travel=0, unload_speed=80, unload_accel=20, unload_distance=limit, park_distance=distance, max_travel=620, feed_mm=0)
    p = {'gcode_macro _AUTOLOADER': s, 'filament_switch_sensor loader_entry': dict(enabled=True, filament_detected=entry), 'filament_switch_sensor material_0': dict(enabled=True, filament_detected=True), 'print_stats': dict(state='complete'), 'pause_resume': dict(is_paused=False), 'virtual_sdcard': dict(is_active=False)}
    for i in range(100):
        p['filament_switch_sensor material_0']['filament_detected'] = s['travel'] < 3
        lines = mac['_RXFA_RETRACT_TICK'].render(printer=p)
        if s['park_origin'] >= 0 and 'MOVE=' in lines:
            assert float(re.search(r'MOVE=(-?[0-9.]+)', lines)[1]) == -distance
        for k, v in re.findall('VARIABLE=(\\w+) VALUE=(.+)', lines):
            s[k] = ast.literal_eval(v)
        if 'AUTOLOADER_ABORT' in lines:
            return (s.get('parked', 0), s['travel'])
    raise AssertionError('unbounded park')
assert park(0) == (1, 3)
assert park(46.5) == (1, 49.5)
assert park(40, False) == (0, 0)
assert park(39, True, 40) == (0, 3)
print('PASS park')

def blocked(key, enabled):
    s = dict(load_min=170,verify_second=1, service=0, start_mode=3, arrival_check=key, manual_reload=0)
    p = {'extruder':dict(temperature=210,target=210,can_extrude=True),'gcode_macro _AUTOLOADER': s, 'filament_switch_sensor loader_entry': dict(enabled=True, filament_detected=False), 'filament_switch_sensor material_0': dict(enabled=True), key: dict(enabled=enabled)}

    def error(msg):
        raise ValueError(msg)
    try:
        output = mac['RXFA_PRINT_START'].render(printer=p, params={}, action_raise_error=error)
    except ValueError as ex:
        assert 'Load manually' in str(ex) or 'verification switch unavailable' in str(ex)
    else:
        raise AssertionError('unconfirmed handoff allowed')
blocked('', False)
blocked('filament_switch_sensor second', False)
blocked('gcode_macro verify', True)
print('PASS no physical Sensor 2')
blocked('filament_switch_sensor second', True)  # no filament at entry
state = dict(parked=0, active=0, service=0, manual_reload=1, auto_insert=1, remove_tip=0, auto_prepare=0)
printer = {'gcode_macro _AUTOLOADER': state, 'print_stats': dict(state='standby'), 'pause_resume': dict(is_paused=False), 'virtual_sdcard': dict(is_active=False), 'filament_switch_sensor loader_entry': dict(filament_detected=True)}
assert 'RXFA_LOAD_FILAMENT' not in mac['_RXFA_INSERT'].render(printer=printer)
state['manual_reload'] = 0
assert 'RXFA_LOAD_FILAMENT' in mac['_RXFA_INSERT'].render(printer=printer)
print('PASS manual recovery prevents automatic reinsertion')

def precut(clear_at):
    s = {k: ast.literal_eval(v) for k, v in re.findall(r'^variable_(\w+): (.*)$', cfg, re.M) if not v.startswith('{%')}
    s.update(unload_distance=530, unload_speed=160, hot_load=1, clamped=1)
    tool = dict(enabled=True, filament_detected=True)
    p = {'gcode_macro _AUTOLOADER':s,'filament_switch_sensor loader_entry':dict(enabled=True,filament_detected=True),'filament_switch_sensor material_0':tool,'print_stats':dict(state='standby'),'pause_resume':dict(is_paused=False),'virtual_sdcard':dict(is_active=False)}
    def render(name):
        lines = mac[name].render(printer=p,params=dict(PRECUT='1',FEEDER_ONLY='1'))
        assert 'G1 E' not in lines and 'RXFA_CUT' not in lines.replace('_RXFA_CUT_PULL','')
        for k,v in re.findall(r'VARIABLE=(\w+) VALUE=(.+)', lines):
            s[k] = ast.literal_eval(v)
        return lines
    if clear_at == 0:
        tool['filament_detected'] = False
    else:
        assert '_RXFA_START_RETRACT PRECUT=1' in render('RXFA_UNLOAD_FILAMENT')
    render('_RXFA_START_RETRACT')
    assert s['cold_retract']==(2 if clear_at else 1)
    moves=[]
    for i in range(20):
        tool['filament_detected']=s['travel']<clear_at
        lines=render('_RXFA_RETRACT_TICK')
        assert not re.search(r'MOVE=[0-9]',lines)
        moves.extend(map(float,re.findall(r'MOVE=-([.0-9]+)',lines)))
        if 'AUTOLOADER_ABORT' in lines:
            stop=render('AUTOLOADER_ABORT')
            assert not s['active'] and 'FEEDER_SERVO_RELEASE' in stop and 'ENABLE=0' in stop
            return moves
    raise AssertionError('precut did not stop')
assert precut(0)==[40]*13+[10]
assert precut(10)==[5,5]+[40]*13
assert precut(100)==[5]*10
print('PASS full pre-cut pull, release, motor off and blocked inlet stop')

s=dict(active=0, service=0, heat_goal=0, cut_hook='CUT', unload_shared=20, handoff_speed=10, handoff_accel=50, unload_distance=530, unload_speed=160, unload_accel=20, feed_mm=0, cold_retract=0, clamped=1)
p={'gcode_macro _AUTOLOADER':s, 'extruder':dict(can_extrude=True, temperature=29), 'print_stats':dict(state='standby'), 'pause_resume':dict(is_paused=False), 'virtual_sdcard':dict(is_active=False), 'configfile':dict(settings={'gcode_macro cut':{},'extruder':dict(max_extrude_only_distance=50)}), 'filament_switch_sensor loader_entry':dict(enabled=True,filament_detected=True),'filament_switch_sensor material_0':dict(enabled=True,filament_detected=True)}
lines=mac['_RXFA_REVERSE_HANDOFF'].render(printer=p,params={'PRECUT':'1'})
assert '_RXFA_CUT_CHECK HOMED=0' in lines and 'RXFA_HOME ' not in lines and 'RXFA_CUT\n' not in lines
assert re.findall(r'G1 E[^\n]+',lines)==['G1 E-20 R-20 F600.0']
assert lines.index('G1 E-20')<lines.index('M400')<lines.index('ID=_RXFA_CUT_PULL')
def denied(msg):
    raise ValueError(msg)
mac['_RXFA_CUT_CHECK'].render(printer=p,params={'HOMED':'0'},action_raise_error=denied)
p['extruder']['can_extrude']=False
try:
    mac['_RXFA_CUT_CHECK'].render(printer=p,params={'HOMED':'0'},action_raise_error=denied)
except ValueError as error:
    assert 'permission' in str(error)
else:
    raise AssertionError('disallowed extruder motion')
s['active']=2
assert 'MOVE=' not in mac['_RXFA_CUT_PULL'].render(printer=p)
p['filament_switch_sensor material_0']['filament_detected']=False
assert 'MOVE=-530.0 SPEED=160' in mac['_RXFA_CUT_PULL'].render(printer=p)
print('PASS shared pre-cut, no heat target, permission, sensor clearance and final pull')

# Status must not return executable motion, even with no downstream sensor.
s.update(arrival_check='',handoff=10,max_travel=620,manual_reload=0,active=0)
p['extruder'].update(target=210,temperature=210)
p['filament_switch_sensor material_0']['filament_detected']=True
reports=[]
assert mac['RXFA_HANDOFF_STATUS'].render(printer=p).strip()=='_RXFA_SEEK_ERROR REASON=STATUS'
p['gcode_macro _AUTOLOADER'].update(remove_tip=0,parked=0,gripped_tip=0,print_seated=0,final_heat_wait=1,step_heat_wait=1,smooth_handoff=1,fast_heat=1,direct_start=1,immediate_end=1,after_job=1,park_distance=150)
output=mac['_RXFA_SEEK_ERROR'].render(printer=p,params={'REASON':'STATUS'},action_respond_info=lambda msg: reports.append(msg) or '')
assert not output.strip() and 'Sensor1=1 Sensor2=off' in reports[0]
print('PASS read-only status', reports[0])

for tolerance, window in [(0,4),(1,1),(2.5,2.5)]:
    for sign in (-1,1):
        simulate(620,0,10,inlet_only=True,temp=210+sign*window,tolerance=tolerance)
        simulate(620,0,10,inlet_only=True,temp=210+sign*(window+0.1),tolerance=tolerance,expected_wait=0)

def load_tests():
    s = {k: ast.literal_eval(v) for k,v in re.findall(r'^variable_(\w+): (.*)$',cfg,re.M)}
    key='filament_switch_sensor second'
    s.update(active=6,arrival_check=key,arrival_speed=2,arrival_advance=6,stable_seconds=3,heat_goal=210,heat_left=20,handoff_tolerance=1,load_min=200,purge_feedrate=270)
    p={'gcode_macro _AUTOLOADER':s,'extruder':dict(target=210,temperature=210,can_extrude=True),'print_stats':dict(state='standby'),'virtual_sdcard':dict(is_active=False),'pause_resume':dict(is_paused=False),'configfile':dict(settings=dict(extruder=dict(max_extrude_only_distance=50)))}
    for sensor in [key,'filament_switch_sensor material_0','filament_switch_sensor loader_entry']:
        p[sensor]=dict(enabled=True,filament_detected=sensor!=key)
    def error(msg):
        raise ValueError(msg)
    def render(name):
        return mac[name].render(printer=p,params=dict(TARGET=210,AFTER_HEAT=1,MM=1),action_raise_error=error)
    assert 'stable_ticks VALUE=1' in render('_RXFA_WAIT_HEAT')
    s['stable_ticks']=3
    assert 'FINISH_FILAMENT_LOAD' in render('_RXFA_WAIT_HEAT')
    p['extruder']['temperature']=208
    assert 'stable_ticks VALUE=0' in render('_RXFA_WAIT_HEAT')
    try: render('_RXFA_CHECK_LOAD_TEMP')
    except ValueError as exc: assert 'unstable' in str(exc)
    else: raise AssertionError('unstable temperature accepted')
    p['extruder']['temperature']=210
    s.update(heat_goal=0,prepare_only=0)
    assert render('_RXFA_VERIFY_SECOND').count('_RXFA_SECOND_STEP')==6
    assert 'G1 E1.0 F120.0' in render('_RXFA_SECOND_STEP')
    p[key]['filament_detected']=True
    assert not render('_RXFA_SECOND_STEP').strip()
    p[key]['filament_detected']=False
    assert '_RXFA_PRINT_WAIT_TEMP' not in render('RXFA_PRINT_START')
    assert 'G4 P1000' not in render('RXFA_PRINT_START')
    s['verify_second']=0
    assert render('_RXFA_VERIFY_SECOND').strip()=='_AUTOLOADER_PURGE'
    assert 'F270' in render('_AUTOLOADER_PURGE')
    p[key]['enabled']=False
    assert '_RXFA_PRINT_STEP' in render('RXFA_PRINT_START')
    s['load_min']=220
    try: render('RXFA_PRINT_START')
    except ValueError as exc: assert 'print temperature' in str(exc)
    else: raise AssertionError('load minimum ignored')
load_tests()
simulate(620,0,10,inlet_only=True,temp=215,tolerance=1,stable=5,expected_wait=0)
simulate(620,0,10,inlet_only=True,temp=160,reject=True,expected_wait=0)

def cold_handoff_tests():
    s = {k: ast.literal_eval(v) for k,v in re.findall(r'^variable_(\w+): (.*)$',cfg,re.M)}
    s.update(active=1,prepare_only=2,clamped=1,gripped_tip=0,hot_load=1,handoff=20)
    p={'gcode_macro _AUTOLOADER':s,'extruder':dict(target=0,temperature=25,can_extrude=True),'print_stats':dict(state='standby'),'virtual_sdcard':dict(is_active=False),'pause_resume':dict(is_paused=False),'configfile':dict(settings=dict(extruder=dict(max_extrude_only_distance=50)))}
    for sensor in ['filament_switch_sensor material_0','filament_switch_sensor loader_entry']:
        p[sensor]=dict(enabled=True,filament_detected=True)
    def error(msg): raise ValueError(msg)
    def render(name): return mac[name].render(printer=p,params={},action_raise_error=error)
    for hot_load in (0,1):
        s.update(active=1,prepare_only=2,clamped=1,gripped_tip=0,hot_load=hot_load)
        out=render('_AUTOLOADER_HANDOFF')
        assert '_RXFA_SEAT_TIP' in out and '_RXFA_VERIFY_SECOND' not in out and '_AUTOLOADER_PURGE' not in out
        s.update(active=6,prepare_only=1)
        out=render('_RXFA_SEAT_TIP')
        assert 'G1 E20 R20' in out and 'gripped_tip VALUE=1' in out and 'FEEDER_SERVO_RELEASE' in out
        assert 'SET_HEATER_TEMPERATURE' not in out and '_AUTOLOADER_PURGE' not in out
        p['extruder']['can_extrude']=False
        assert 'G1 E' not in render('_RXFA_SEAT_TIP')
        s.update(active=1,prepare_only=2)
        assert '_RXFA_SEAT_TIP' not in render('_AUTOLOADER_HANDOFF')
        assert 'FEEDER_SERVO_RELEASE' in render('_AUTOLOADER_HANDOFF')
        p['extruder']['can_extrude']=True
    # Ordinary arrival behaves independently of Hot load; manual Prepare never moves E.
    for mode in (0,1):
        for prepare in (0,1,2):
            s.update(active=1,prepare_only=prepare,clamped=1,gripped_tip=0,hot_load=mode)
            out=render('_AUTOLOADER_HANDOFF')
            assert ('_RXFA_SEAT_TIP' in out) == (prepare != 1)
            assert ('_RXFA_FINISH_SEATED' in out) == (prepare == 0 and mode == 1)
            p['extruder']['can_extrude']=False
            out=render('_AUTOLOADER_HANDOFF')
            assert '_RXFA_SEAT_TIP' not in out and 'FEEDER_SERVO_RELEASE' in out
            p['extruder']['can_extrude']=True
    s.update(active=1,prepare_only=0,hot_load=1)
    p['filament_switch_sensor material_0']['enabled']=False
    assert '_RXFA_SEAT_TIP' not in render('_AUTOLOADER_HANDOFF')
    p['filament_switch_sensor material_0']['enabled']=True
    s.update(active=6,clamped=0,gripped_tip=1)
    assert '_RXFA_VERIFY_SECOND' not in render('_RXFA_FINISH_SEATED')
    p['extruder'].update(target=210,temperature=210)
    assert '_RXFA_VERIFY_SECOND' in render('_RXFA_FINISH_SEATED')
    s['gripped_tip']=0
    assert '_RXFA_VERIFY_SECOND' not in render('_RXFA_FINISH_SEATED')
    p['extruder'].update(target=0,temperature=25)
    # Heating finish must not repeat the shared advance.
    s.update(active=6,gripped_tip=1,clamped=0,hot_load=1)
    assert 'Heat nozzle' in render('FINISH_FILAMENT_LOAD')
    p['extruder'].update(target=210,temperature=210)
    assert '_RXFA_VERIFY_SECOND' in render('FINISH_FILAMENT_LOAD')
    assert '_AUTOLOADER_HANDOFF' not in render('FINISH_FILAMENT_LOAD')
cold_handoff_tests()
print('PASS cold handoff, blocked permission, and heated finish without repeated advance')

simulate(580,0,20,fault='mid',expected_wait=0)
simulate(580,0,20,inlet_only=True,fault='smooth',expected_wait=0)
simulate(580,80,100,inlet_only=True,fault='smooth',expected_wait=0)

def end_tests():
    s = {k: ast.literal_eval(v) for k,v in re.findall(r'^variable_(\w+): (.*)$',cfg,re.M)}
    s.update(after_job=1,park_distance=150,cut_hook='FILAMENT_JUST_CUT')
    tool=dict(enabled=True,filament_detected=True)
    p={'gcode_macro _AUTOLOADER':s,'print_stats':dict(state='printing'),'virtual_sdcard':dict(is_active=True),'pause_resume':dict(is_paused=False),
       'filament_switch_sensor loader_entry':tool.copy(),'filament_switch_sensor material_0':tool,
       'extruder':dict(can_extrude=True,temperature=245,target=245),'configfile':dict(settings=dict(extruder=dict(max_extrude_only_distance=50)))}
    def run(name='RXFA_PRINT_END',**params):
        return mac[name].render(printer=p,params=params)
    assert 'END_JOB=1 PARK=1' in run() and '_RXFA_END_JOB' not in cfg
    assert 'Pause the print' in run('RXFA_UNLOAD_FILAMENT')
    out=run('RXFA_UNLOAD_FILAMENT',END_JOB='1',PARK='1')
    assert out.index('FILAMENT_JUST_CUT') < out.index('G1 E-') < out.index('_RXFA_END_PULL')
    assert out.count('_RXFA_END_PULL')==2 and '_RXFA_END_PULL VERIFY=1' in out
    assert 'SKIP_CUT=1' in run(SKIP_CUT='1')
    assert 'END_JOB=1' not in run(SKIP_CUT='bad')
    for mode in [1,2]:
        s['after_job']=mode
        for hook,skip in [('', '0'), ('FILAMENT_JUST_CUT','1')]:
            s['cut_hook']=hook
            result=run('RXFA_UNLOAD_FILAMENT',END_JOB='1',PARK=str(2-mode),SKIP_CUT=skip)
            assert 'FILAMENT_JUST_CUT' not in result and 'Shared unload START' in result
    s['unload_hook']='CUSTOM_RELEASE'
    result=run('RXFA_UNLOAD_FILAMENT',END_JOB='1',SKIP_CUT='1')
    assert 'CUSTOM_RELEASE' in result and 'FILAMENT_JUST_CUT' not in result
    s.update(after_job=1,unload_hook='')
    s.update(active=2,clamped=1,park_only=1,cold_retract=1,travel=0)
    assert 'AUTOLOADER_ABORT' in run('_RXFA_END_PULL')
    tool['filament_detected']=False
    for mm in (150, 46.5, 8):
        s.update(park_distance=mm,travel=0)
        pull=run('_RXFA_END_PULL')
        assert pull.count('MOVE=')==1 and f'MOVE=-{mm} ' in pull
        s['travel']=mm
        check=run('_RXFA_END_PULL',VERIFY='1')
        assert 'VARIABLE=parked VALUE=1' in check and 'MOVE=' not in check
    s.update(active=0,parked=1)
    assert 'already parked' in run()
    assert 'already parked' in run('RXFA_UNLOAD_FILAMENT',PARK='1')
    p['print_stats']['state']='complete'
    p['virtual_sdcard']['is_active']=False
    assert 'RXFA_LOAD_FILAMENT' not in run('_RXFA_INSERT')
    p['print_stats']['state']='printing'
    p['virtual_sdcard']['is_active']=True
    s.update(parked=0)
    tool['filament_detected']=True
    s.update(active=0,after_job=2,park_only=0)
    assert 'END_JOB=1 PARK=0' in run()
    assert 'Shared unload START' in run('RXFA_UNLOAD_FILAMENT',END_JOB='1')
    p['extruder']['can_extrude']=False
    assert 'Heat the nozzle' in run('RXFA_UNLOAD_FILAMENT',END_JOB='1')
    for state in ['paused','cancelled','error']:
        p['print_stats']['state']=state
        assert 'blocked' in run()
end_tests()
print('PASS inline reverse handoff, 150 mm park, unload and interlocks')

def runout_tests():
    s={k:ast.literal_eval(v) for k,v in re.findall(r'^variable_(\w+): (.*)$',cfg,re.M)}
    p={'gcode_macro _AUTOLOADER':s,'print_stats':dict(state='printing'),'virtual_sdcard':dict(is_active=True),'pause_resume':dict(is_paused=False)}
    def run(name,**params):
        return mac[name].render(printer=p,params=params)
    for mode in [1,2]:
        s.update(after_job=mode,active=0,suppress_runout=0)
        out=run('RXFA_PRINT_END')
        assert out.index('suppress_runout VALUE=1') < out.index('END_JOB=1') < out.rindex('ID=_RXFA_REARM_RUNOUT DURATION=1')
        assert 'G4 ' not in out and 'SET_FILAMENT_SENSOR' not in out
        for source in ['loader','toolhead']:
            for active,guard in [(2,1),(0,1),(2,0),(0,0)]:
                s.update(active=active,suppress_runout=guard)
                assert ('PAUSE' in run('_RXFA_RUNOUT',SOURCE=source)) == (not active and not guard)
    assert 'suppress_runout VALUE=0' in run('_RXFA_REARM_RUNOUT')
    assert 'PAUSE' not in run('_RXFA_REARM_RUNOUT')
    off=run('RXFA_RUNOUT_OFF')
    assert 'suppress_runout VALUE=1' in off and 'DURATION=90' in off
    s.update(suppress_runout=1,cancel_release=0)
    for name in ('RXFA_RUNOUT_ON','RXFA_PRINT_CANCEL'):
        out=run(name)
        assert 'suppress_runout VALUE=0' in out and 'DURATION=0' in out
        assert 'PAUSE' not in out and 'SET_FILAMENT_SENSOR' not in out
    p['print_stats']['state']='complete'
    p['virtual_sdcard']['is_active']=False
    assert 'PAUSE' not in run('_RXFA_RUNOUT',SOURCE='toolhead')
    assert 'suppress_runout VALUE=0' in cfg.split('[gcode_macro RXFA_PRINT_START]')[1].split('[gcode_macro')[0]
runout_tests()
print('PASS runout during print, reverse handoff and delayed reset')

def check_blocks():
    s={k:ast.literal_eval(v) for k,v in re.findall(r'^variable_(\w+): (.*)$',cfg,re.M)}
    sensor=dict(enabled=True,filament_detected=True)
    p={'gcode_macro _AUTOLOADER':s,'print_stats':dict(state='printing'),'pause_resume':dict(is_paused=False),'extruder':dict(temperature=245,target=245,can_extrude=True),'filament_switch_sensor loader_entry':sensor,'filament_switch_sensor material_0':sensor}
    def error(msg): raise ValueError(msg)
    for obj,key,value,reason in [(s,'active',2,'busy'),(s,'clamped',1,'grip'),(s,'heat_goal',200,'pending'),(s,'remove_tip',1,'previous unload'),(p['pause_resume'],'is_paused',True,'job state'),(p['print_stats'],'state','error','job state')]:
        old=obj[key]
        obj[key]=value
        try: mac['RXFA_PRINT_START'].render(printer=p,params={'AFTER_HEAT':'1'},action_raise_error=error)
        except ValueError as ex: assert reason in str(ex) and 'clamped=' in str(ex),ex
        else: raise AssertionError(key)
        obj[key]=old
check_blocks()

def test_reinsert():
    s=dict(active=0,parked=1,service=0,manual_reload=0,remove_tip=0,auto_insert=1,auto_prepare=1)
    entry=dict(enabled=True,filament_detected=True)
    p={'gcode_macro _AUTOLOADER':s,'print_stats':dict(state='cancelled'),'pause_resume':dict(is_paused=False),'virtual_sdcard':dict(is_active=False),'filament_switch_sensor loader_entry':entry}
    def render(name): return mac[name].render(printer=p).strip()
    assert not render('_RXFA_INSERT') and not render('_RXFA_ENTRY_EMPTY')
    entry['filament_detected']=False
    assert render('_RXFA_ENTRY_EMPTY')=='SET_GCODE_VARIABLE MACRO=_AUTOLOADER VARIABLE=parked VALUE=0'
    s['parked']=0
    entry['filament_detected']=True
    assert render('_RXFA_INSERT')=='RXFA_LOAD_FILAMENT PREPARE=1'
    for k in ['manual_reload','active','service','remove_tip']:
        s[k]=1
        assert not render('_RXFA_INSERT')
        s[k]=0
    p['pause_resume']['is_paused']=True
    assert not render('_RXFA_INSERT')
test_reinsert()
print('PASS parked removal and idle reinsertion after cancel')
