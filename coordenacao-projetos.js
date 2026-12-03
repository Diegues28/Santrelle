/* Santrelle | Coordenação de projetos integrada ao cadastro central. */
(()=>{
 const WORKFLOWS={
  'levantamento':['Início digitalização','Término digitalização','Revisão','Correção','Conclusão'],
  'estudo preliminar':['Início criação/modelagem','Término criação/modelagem','Conferência modelagem','Início render','Conclusão render','Revisão render','Conclusão da apresentação','Apresentação'],
  'anteprojeto':['Detalhamentos e especificações','Revisão de plantas pela coordenadora','Envio para a loja','Correção dos orçamentos','Preenchimento da planilha','Revisão da planilha pela coordenação','Alteração geral dos orçamentos','Planilha finalizada e apresentação pronta','Revisão final da coordenação','Apresentação','Visita às lojas'],
  'projeto executivo':['Início da etapa','Análise interna','Início da compatibilização da marcenaria','Conclusão da compatibilização da marcenaria','Análise interna final','Conclusão','Apresentação','Início da revisão após apresentação','Término da revisão após apresentação'],
  'planejamento de obra':['Início','Análise interna de cronogramas','Conclusão'],
  'caderno final':['Início','Análise interna','Conclusão']
 };
 const STATUS=['Aguardando cliente','Tarefa a iniciar','Trabalhando no cliente','Tarefa concluída','Render terceirizado','Finalizada, aguardando reunião'];
 const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
 const isoDate=v=>/^\d{4}-\d{2}-\d{2}$/.test(String(v||''))?String(v):'';
 const formatDate=v=>isoDate(v)?String(v).split('-').reverse().join('/'):'—';
 let filters={search:'',owner:'',status:'',stage:''},expanded=new Set();
 const isAdmin=()=>window.santrelleIsAdmin===true;
 function myOwner(){
  return String(window.santrelleCalendarOwnName?.()||'');
 }
 function projectRows(){
  const rows=[];
  for(const project of projects){
   if(project.status==='Concluído')continue;
   const steps=projectSteps(project);
   steps.forEach((stage,i)=>{
    const schedule=project.schedule?.[i]||{};
    const subs=stage.subs||[];
    const owners=[...new Set(subs.map((sub,j)=>projectSubOwner(project,i,j)).filter(x=>x&&x!=='Não definido'&&x!=='Sem responsável'))];
    if(!owners.length&&schedule.owner&&schedule.owner!=='Não definido')owners.push(schedule.owner);
    if(!isAdmin()&&!owners.some(o=>norm(o)===norm(myOwner())))return;
    const key=String(project.id)+'|'+String(stage.name);
    const data=project.coordination?.[stage.name]||{};
    const contractual=typeof registrationContractDays==='function'?registrationContractDays(stage):stage.contractualDays||'';
    const considered=stage.coordinationConsideredDays??schedule.days??(stage.subs||[]).reduce((n,s)=>n+(Number(s.days)||0),0);
    const start=data.periodStart||schedule.start||'';
    const end=data.periodEnd||schedule.deadline||'';
    const status=data.status||(schedule.completed?'Tarefa concluída':project.status==='Aguardando aprovação'?'Aguardando cliente':'Tarefa a iniciar');
    const workflow=WORKFLOWS[norm(stage.name)]||subs.map(sub=>sub.name);
    rows.push({project,stage,i,key,owners,contractual,considered,start,end,status,workflow,data,subs});
   });
  }
  return rows;
 }
 const opt=(value,label,selected)=>'<option value="'+esc(value)+'"'+(value===selected?' selected':'')+'>'+esc(label||value)+'</option>';
 function filtered(){
  return projectRows().filter(row=>{
   const text=norm([row.project.name,row.project.client,row.stage.name,row.owners.join(' ')].join(' '));
   return (!filters.search||text.includes(norm(filters.search)))&&
    (!filters.owner||row.owners.includes(filters.owner))&&
    (!filters.status||row.status===filters.status)&&
    (!filters.stage||row.stage.name===filters.stage);
  });
 }
 function canEdit(row){
  return isAdmin()||row.owners.some(x=>norm(x)===norm(myOwner()));
 }
 function record(row){
  row.project.coordination=row.project.coordination||{};
  row.project.coordination[row.stage.name]=row.project.coordination[row.stage.name]||{};
  return row.project.coordination[row.stage.name];
 }
 function lookup(id,index){
  const project=projects.find(p=>String(p.id)===String(id));
  if(!project)return null;
  const stage=projectSteps(project)[index];
  if(!stage)return null;
  return projectRows().find(x=>x.project===project&&x.i===index)||null;
 }
 function editable(id,i){
  const row=lookup(id,i);
  if(!row||!canEdit(row)){alert('Você não tem permissão para alterar esta etapa.');return null}
  return row;
 }
 function saveRow(row){save();render()}
 window.coordinationFilter=function(field,value){filters[field]=String(value||'');render()};
 window.coordinationExpand=function(id,index){
  const key=String(id)+'|'+String(index);
  if(expanded.has(key))expanded.delete(key);else expanded.add(key);
  render();
 };
 window.coordinationChange=function(id,index,field,value){
  const row=editable(id,index);if(!row)return;
  const info=record(row);
  if(field==='status'){
   if(!STATUS.includes(value))return;
   info.status=value;
  }else if(field==='periodStart'||field==='periodEnd'){
   if(value&&!isoDate(value)){alert('Informe uma data válida.');return}
   const another=field==='periodStart'?(info.periodEnd||row.end):(info.periodStart||row.start);
   if(value&&another&&((field==='periodStart'&&value>another)||(field==='periodEnd'&&value<another))){
    alert('O término não pode ser anterior ao início.');return;
   }
   info[field]=value;
  }else if(field==='notes'||field==='workPeriod'){
   info[field]=String(value||'').slice(0,1500);
  }else if(field==='considered'){
   const days=Number(value);
   if(!Number.isInteger(days)||days<1||days>3650){alert('Informe o prazo em dias úteis (1 a 3650).');return}
   row.stage.coordinationConsideredDays=days;
  }else return;
  saveRow(row);
 };
 window.coordinationMilestone=function(id,index,milestone,value,field){
  const row=editable(id,index);if(!row)return;
  if(!row.workflow.includes(milestone))return;
  const info=record(row);
  info.milestones=info.milestones||{};
  const current=info.milestones[milestone]||{};
  if(field==='date'){
   if(value&&!isoDate(value))return;
   current.date=value;
  }else if(field==='done'){current.done=!!value}
  else return;
  info.milestones[milestone]=current;
  saveRow(row);
 };
 window.coordinationSetSubOwner=function(id,index,subindex,owner){
  const row=editable(id,index);if(!row)return;
  if(!row.subs[subindex])return;
  if(!isAdmin()&&norm(owner)!==norm(myOwner())){
   alert('A transferência de responsabilidades precisa ser feita por um administrador.');return;
  }
  setProjectSubOwner(row.project.id,index,subindex,owner);
 };
 window.coordinationOpenProject=function(id){openProject(id)};
 function detail(row){
  const id=row.project.id,index=row.i,disabled=!canEdit(row),st=row.data.milestones||{};
  const milestoneHtml=row.workflow.length?row.workflow.map(name=>{
    const item=st[name]||{};
    return '<div class="coord-milestone"><label class="coord-checkbox"><input type="checkbox" '+(item.done?'checked ':'')+
     'onchange="coordinationMilestone('+id+','+index+','+JSON.stringify(name).replace(/"/g,'&quot;')+',this.checked,\'done\')" '+(disabled?'disabled':'')+'><span>'+esc(name)+'</span></label>'+
     '<input aria-label="Data de '+esc(name)+'" type="date" value="'+esc(item.date||'')+
     '" onchange="coordinationMilestone('+id+','+index+','+JSON.stringify(name).replace(/"/g,'&quot;')+',this.value,\'date\')" '+(disabled?'disabled':'')+'></div>';
   }).join(''):'<p class="muted">Adicione subetapas na ficha do projeto para acompanhá-las aqui.</p>';
  const subOwners=row.subs.length?'<div class="coord-subowners"><strong>Responsáveis por subetapa</strong>'+
   row.subs.map((sub,j)=>{
     const owner=projectSubOwner(row.project,index,j);
     return '<label><span>'+esc(sub.name)+'</span><select onchange="coordinationSetSubOwner('+id+','+index+','+j+',this.value)" '+(disabled?'disabled':'')+'>'+
      opt('Não definido','Selecionar funcionário',owner)+employees.map(e=>opt(e.name,e.name,owner)).join('')+'</select></label>';
   }).join('')+'</div>':'';
  return '<tr class="coord-details"><td colspan="11"><div class="coord-details-content"><div><h4>Atividades da etapa</h4>'+milestoneHtml+'</div>'+
   '<div class="coord-side"><h4>Acompanhamento</h4>'+
   '<label>Período em que estará trabalhando <input maxlength="150" value="'+esc(row.data.workPeriod||'')+'" onchange="coordinationChange('+id+','+index+',\'workPeriod\',this.value)" '+(disabled?'disabled':'')+' placeholder="Ex.: semana de 06/12"></label>'+
   '<label>Observações <textarea maxlength="1500" rows="4" onchange="coordinationChange('+id+','+index+',\'notes\',this.value)" '+(disabled?'disabled':'')+'>'+esc(row.data.notes||'')+'</textarea></label>'+
   subOwners+'<p class="muted">As datas das atividades e observações ficam vinculadas a esta etapa do projeto e são sincronizadas pelo Supabase.</p></div></div></td></tr>';
 }
 window.renderProjectCoordination=function(){
  const rows=filtered(),all=projectRows();
  const stages=[...new Set(all.map(r=>r.stage.name))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
  const owners=[...new Set(all.flatMap(r=>r.owners))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
  const today=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
  const pending=rows.filter(r=>r.status!=='Tarefa concluída').length;
  const late=rows.filter(r=>r.end&&r.end<today&&r.status!=='Tarefa concluída').length;
  const cards='<div class="coord-metrics"><div><small>Etapas visíveis</small><strong>'+rows.length+'</strong></div><div><small>Em acompanhamento</small><strong>'+pending+'</strong></div><div><small>Períodos vencidos</small><strong>'+late+'</strong></div></div>';
  const filtersHtml='<div class="coord-filters">'+
   '<label>Buscar cliente ou etapa<input value="'+esc(filters.search)+'" placeholder="Cliente, etapa ou colaborador" onchange="coordinationFilter(\'search\',this.value)"></label>'+
   (isAdmin()?'<label>Equipe<select onchange="coordinationFilter(\'owner\',this.value)">'+opt('','Todos',filters.owner)+owners.map(o=>opt(o,o,filters.owner)).join('')+'</select></label>':'')+
   '<label>Etapa<select onchange="coordinationFilter(\'stage\',this.value)">'+opt('','Todas',filters.stage)+stages.map(o=>opt(o,o,filters.stage)).join('')+'</select></label>'+
   '<label>Situação<select onchange="coordinationFilter(\'status\',this.value)">'+opt('','Todas',filters.status)+STATUS.map(o=>opt(o,o,filters.status)).join('')+'</select></label></div>';
  const table='<div class="coord-table-scroll"><table class="coord-table"><thead><tr>'+
   '<th>Etapa</th><th>Equipe</th><th>Cliente / projeto</th><th>Prazo contrato</th><th>Prazo considerado</th><th>Período de trabalho</th><th>Data início</th><th>Data término</th><th>Observações</th><th>Situação</th><th>Atividades</th>'+
   '</tr></thead><tbody>'+rows.map(row=>{
    const id=row.project.id,index=row.i,disabled=!canEdit(row);
    const expandedNow=expanded.has(String(id)+'|'+String(index));
    const input=(field,val,type='text',extra='')=>'<input type="'+type+'" '+extra+' value="'+esc(val||'')+'" onchange="coordinationChange('+id+','+index+',\''+field+'\',this.value)" '+(disabled?'disabled':'')+'>';
    const status='<select class="coord-status" onchange="coordinationChange('+id+','+index+',\'status\',this.value)" '+(disabled?'disabled':'')+'>'+
      STATUS.map(o=>opt(o,o,row.status)).join('')+'</select>';
    const visibleOwner=row.owners.length?row.owners.join(', '):'Não definido';
    return '<tr><td><strong>'+esc(row.stage.name)+'</strong></td>'+
     '<td>'+esc(visibleOwner)+'</td>'+
     '<td><button class="coord-project" title="Abrir projeto" onclick="coordinationOpenProject('+id+')">'+esc(row.project.client||row.project.name)+'</button></td>'+
     '<td>'+esc(row.contractual?row.contractual+' dias úteis':'—')+'</td>'+
     '<td>'+input('considered',row.considered,'number','min="1" aria-label="Prazo considerado em dias úteis"')+'</td>'+
     '<td><span class="coord-short">'+esc(row.data.workPeriod||'—')+'</span></td>'+
     '<td>'+input('periodStart',row.start,'date')+'</td>'+
     '<td>'+input('periodEnd',row.end,'date')+'</td>'+
     '<td><span class="coord-short">'+esc(row.data.notes||'—')+'</span></td>'+
     '<td>'+status+'</td>'+
     '<td><button class="secondary" onclick="coordinationExpand('+id+','+index+')">'+(expandedNow?'Fechar':'Detalhar')+'</button></td></tr>'+
     (expandedNow?detail(row):'');
   }).join('')+'</tbody></table></div>';
  const intro='<section class="panel"><div class="coord-top"><div><h3 style="margin:0">Coordenação de Projetos</h3>'+
   '<p class="muted">Visão da produção do escritório baseada na planilha de coordenação. Dados ligados à ficha, responsáveis e prazos de cada projeto; sem duplicar cadastros.</p></div></div>'+
   cards+filtersHtml+(rows.length?table:'<p class="muted">Nenhuma etapa encontrada para estes filtros. Verifique os responsáveis nas subetapas dos projetos.</p>')+
   '<p class="muted" style="margin-top:14px">As datas de trabalho específicas e os marcos de conferência são independentes dos prazos contratuais. Para alterar o cronograma oficial, abra o projeto.</p></section>';
  el.innerHTML=intro;
 };
})();
