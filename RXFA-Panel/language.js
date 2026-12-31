// Display-only translations. Never rewrite command strings, option values or inputs.
if(typeof MutationObserver==='function' && document.createTreeWalker){
 const languages=['en','pt','es','zh-Hans'], names=['English','Português','Español','简体中文'];
 const labels=new Map(`
In printer.cfg, check min_extrude_temp under [extruder]. Set the nozzle target to a suitable material temperature at or above that minimum.|Em printer.cfg, confira min_extrude_temp em [extruder]. Selecione uma temperatura adequada ao material igual ou superior a esse mínimo.|En printer.cfg, revisa min_extrude_temp en [extruder]. Elige una temperatura adecuada para el material igual o superior a ese mínimo.|在 printer.cfg 的 [extruder] 中查看 min_extrude_temp。请根据耗材设置喷嘴温度，目标温度不得低于该值。
Brightness|Brilho|Brillo|亮度
Theme|Tema|Tema|主题
Original|Original|Original|原版
Gold|Dourado|Dorado|金色
Rainbow|Arco-íris|Arcoíris|彩虹
White|Branco|Blanco|白色
Dark|Escuro|Oscuro|深色
Light|Claro|Claro|浅色
Language|Idioma|Idioma|语言
Pin setup|Configurar pinos|Configurar pines|引脚设置
Settings|Configurações|Ajustes|设置
Back|Voltar|Volver|返回
Connecting…|A ligar…|Conectando…|连接中…
Retry connection|Reconectar|Reconectar|重新连接
Filament Autoloader|Carregador automático de filamento|Cargador automático de filamento|自动供料器
Overview|Visão geral|Resumen|概览
Calibration|Calibração|Calibración|校准
Diagnostics|Diagnóstico|Diagnóstico|诊断
Filament path|Percurso do filamento|Recorrido del filamento|耗材路径
Filament actions|Ações do filamento|Acciones del filamento|耗材操作
Entry|Entrada|Entrada|入口
Entry sensor|Sensor de entrada|Sensor de entrada|入口传感器
Grip switch|Sensor de aperto|Sensor de agarre|夹紧开关
Toolhead|Cabeçote|Cabezal|工具头
Detected|Detectado|Detectado|已检测
Clear|Livre|Libre|无耗材
No switch|Sem sensor|Sin sensor|未安装开关
Ready|Pronto|Listo|就绪
Printing|Imprimindo|Imprimiendo|打印中
Paused|Em pausa|En pausa|已暂停
Waiting for heat|Aguardando aquecimento|Esperando calor|等待加热
Load failed|Falha na carga|Error de carga|进料失败
Controls|Controles|Controles|控制
Nozzle temperature ↗|Temperatura do bico ↗|Temperatura de la boquilla ↗|喷嘴温度 ↗
Nozzle temperature|Temperatura do bico|Temperatura de la boquilla|喷嘴温度
Cooldown|Resfriar|Enfriar|冷却
Load|Carregar|Cargar|进料
Unload|Descarregar|Descargar|退料
Retry|Repetir|Reintentar|重试
Finish load|Concluir carga|Finalizar carga|完成进料
Abort cycle|Cancelar ciclo|Cancelar ciclo|中止循环
✂ Cut filament|✂ Cortar filamento|✂ Cortar filamento|✂ 切料
⌂ Home XY|⌂ Referenciar XY|⌂ Origen XY|⌂ XY 归零
⌂ Home all (G28)|⌂ Referenciar tudo (G28)|⌂ Origen total (G28)|⌂ 全部归零 (G28)
Feeder|Alimentador|Alimentador|供料器
PTFE tube|Tubo PTFE|Tubo PTFE|PTFE 管
Park|Estacionar|Estacionar|停放
Cold|Frio|Frío|冷态
Hot|Quente|Caliente|热态
Sensor 1|Sensor 1|Sensor 1|传感器 1
Sensor 2|Sensor 2|Sensor 2|传感器 2
Prepare|Preparar|Preparar|预送
Extruder|Extrusor|Extrusor|挤出机
Handoff|Transferência|Transferencia|交接
Nozzle|Bico|Boquilla|喷嘴
Load hot|Carga a quente|Carga en caliente|热进料
Nozzle °C|Bico °C|Boquilla °C|喷嘴 °C
Purge mm|Purga mm|Purga mm|清料 mm
My profiles|Meus perfis|Mis perfiles|我的配置
Apply tuning|Aplicar ajustes|Aplicar ajustes|应用参数
Use spool color|Usar cor do rolo|Usar color de bobina|使用线盘颜色
Material profiles|Perfis de material|Perfiles de material|材料配置
Save profile|Salvar perfil|Guardar perfil|保存配置
Cooldown after load/unload|Resfriar após carga/descarga|Enfriar tras carga/descarga|进退料后冷却
Delay (s)|Espera (s)|Espera (s)|延时 (秒)
Before print|Antes de imprimir|Antes de imprimir|打印前
After print|Após imprimir|Después de imprimir|打印后
On cancel|Ao cancelar|Al cancelar|取消时
Require filament|Exigir filamento|Exigir filamento|要求有耗材
Leave in place|Manter posição|Mantener posición|保持原位
Nothing|Nada|Nada|无操作
Apply|Aplicar|Aplicar|应用
Copy|Copiar|Copiar|复制
Activity|Atividade|Actividad|活动
Target °C|Alvo °C|Objetivo °C|目标 °C
Cancel|Cancelar|Cancelar|取消
Off|Desligar|Apagar|关闭
Set target|Definir alvo|Fijar objetivo|设置目标
Set target & unload|Aquecer e descarregar|Calentar y descargar|加热并退料
Autoloader settings|Configurações do alimentador|Ajustes del alimentador|自动供料器设置
Hot load|Carga a quente|Carga en caliente|热进料
Search settings|Buscar ajustes|Buscar ajustes|搜索设置
Advanced|Avançado|Avanzado|高级
Feed|Avanço|Avance|送料
Servo|Servo|Servo|舵机
Retries|Tentativas|Reintentos|重试次数
Camera|Câmera|Cámara|摄像头
Cutter|Cortador|Cortador|切刀
Search distance|Distância de busca|Distancia de búsqueda|搜索距离
Fast feed|Avanço rápido|Avance rápido|快速送料
Slow section|Trecho lento|Tramo lento|慢速段
Approach speed|Velocidade de aproximação|Velocidad de aproximación|接近速度
Grip angle|Ângulo de aperto|Ángulo de agarre|夹紧角度
Release angle|Ângulo de liberação|Ángulo de liberación|释放角度
Signal reset|Reinício do sinal|Reinicio de señal|信号复位
Servo settling time|Tempo de estabilização|Tiempo de estabilización|舵机稳定时间
Retry count|Número de tentativas|Número de reintentos|重试次数
Back up|Recuar|Retroceder|回退
Search again|Buscar novamente|Buscar de nuevo|重新搜索
Retry speed|Velocidade de repetição|Velocidad de reintento|重试速度
Sensor delay|Atraso do sensor|Retardo del sensor|传感器延时
Heat timeout|Tempo limite de aquecimento|Tiempo límite de calentamiento|加热超时
Shared advance|Avanço conjunto|Avance conjunto|同步进料
Shared speed|Velocidade conjunta|Velocidad conjunta|同步速度
Purge after release|Purga após soltar|Purga tras liberar|释放后清料
Initial retract|Recuo inicial|Retracción inicial|初始回抽
Shared retract|Recuo conjunto|Retracción conjunta|同步回抽
Final retract|Recuo final|Retracción final|最终回抽
Minimum target|Alvo mínimo|Objetivo mínimo|最低目标温度
Unload speed|Velocidade de descarga|Velocidad de descarga|退料速度
Macros & pins|Macros e pinos|Macros y pines|宏与引脚
Undo edits|Desfazer alterações|Deshacer cambios|撤销更改
Save settings|Salvar ajustes|Guardar ajustes|保存设置
Edit cutter macro|Editar macro de corte|Editar macro de corte|编辑切料宏
Refresh cameras|Atualizar câmeras|Actualizar cámaras|刷新摄像头
Save display settings|Salvar exibição|Guardar visualización|保存显示设置
Feeder checks|Testes do alimentador|Pruebas del alimentador|供料器检查
Measure travel|Medir percurso|Medir recorrido|测量行程
Done|Concluído|Listo|完成
Load to handoff|Carregar até a transferência|Cargar hasta la transferencia|送料至交接点
Skip|Pular|Omitir|跳过
Continue →|Continuar →|Continuar →|继续 →
← Back|← Voltar|← Volver|← 返回
Cycle statistics|Estatísticas de ciclos|Estadísticas de ciclos|循环统计
Read printer|Ler impressora|Leer impresora|读取打印机
Filament sensors|Sensores de filamento|Sensores de filamento|耗材传感器
Motor socket|Conector do motor|Conector del motor|电机接口
Apply motor pins|Aplicar pinos do motor|Aplicar pines del motor|应用电机引脚
`.trim().split('\n').map(row=>{const a=row.split('|');return [a[0],a]}));
 const originals=new WeakMap(), key='rxfa.language';
 let index=0;
 try{index=Math.max(0,languages.indexOf(localStorage.getItem(key)))}catch{}
 const globe='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.4" ry="10"/><path d="M2 12h20"/></svg>';
 const picks=[];
 {
  const id='pinOpen';
  const box=document.createElement('label'),pick=document.createElement('select');
  box.style.cssText='display:inline-flex;position:relative;align-items:center;gap:6px;padding:7px;color:#84ceff;cursor:pointer;border:1px solid #425467;border-radius:9px;background:#19232e';
  box.innerHTML=globe;
  pick.style.cssText='position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer';
  names.forEach((name,i)=>pick.add(new Option(name,languages[i])));
  pick.onfocus=()=>box.style.outline='2px solid #78bfff';
  pick.onblur=()=>box.style.outline='';
  pick.onchange=()=>{index=pick.selectedIndex;try{localStorage.setItem(key,languages[index])}catch{} refresh()};
  const caption=document.createElement('span');
  box.append(caption,pick);document.getElementById(id).before(box);picks.push({box,pick,caption,id});
 }
 function translate(node){
  const value=node.data, old=originals.get(node);
  if(!index&&!old)return;
  const source=old&&old.output===value?old.source:value;
  const word=source.trim(), row=labels.get(word);
  if(!row||!node.parentElement||node.parentElement.closest('script,style,code,pre,textarea,#routeProfiles,#cameraSelect,option:not([value]),[translate=no]'))return;
  const output=source.replace(word,row[index]);
  originals.set(node,{source,output});
  if(value!==output)node.data=output;
 }
 function scan(root){
  if(root.nodeType===3)return translate(root);
  if(root.nodeType!==1)return;
  const walker=document.createTreeWalker(root,4);
  while(walker.nextNode())translate(walker.currentNode);
 }
 function refresh(){
  document.documentElement.lang=languages[index];
  for(const {box,pick,caption,id} of picks){
   pick.selectedIndex=index;box.title=labels.get('Language')[index];pick.setAttribute('aria-label',box.title);
   caption.hidden=true;
  }
  scan(document.body);
 }
 refresh();
 new MutationObserver(records=>{if(index)for(const r of records)if(r.type==='characterData')translate(r.target);else r.addedNodes.forEach(scan)}).observe(document.body,{childList:true,characterData:true,subtree:true});
}
