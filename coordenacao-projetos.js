/* Santrelle | Coordenação de projetos integrada ao cadastro central. */
(()=>{
 const WORKFLOWS={
  'levantamento':['Início digitalização','Término digitalização','Fotos do levantamento','Revisão','Correção','Conclusão'],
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
 let filters={search:'',owner:'',status:'',stage:''};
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
 function saveRow(row){
  // Ao editar uma célula, manter a posição horizontal da planilha.
  const sections=Array.from(document.querySelectorAll('.coord-sheet-section .coord-table-scroll'));
  const offsets=sections.map(node=>node.scrollLeft);
  const vertical=window.scrollY;
  save();render();
  Array.from(document.querySelectorAll('.coord-sheet-section .coord-table-scroll'))
   .forEach((node,index)=>{node.scrollLeft=offsets[index]||0});
  if(typeof window.scrollTo==='function'&&Number.isFinite(vertical))window.scrollTo(0,vertical);
 }
 window.coordinationFilter=function(field,value){filters[field]=String(value||'');render()};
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
  if(field==='value'){
   current.value=String(value||'').slice(0,240);
   // O valor livre permite registrar datas, nomes e ocorrências como na planilha.
   // Os campos date/done de versões anteriores permanecem preservados.
  }else if(field==='date'){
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
 // Cada etapa tem seu próprio cabeçalho horizontal, como na planilha enviada.
 const LABELS={
  'levantamento':{
   'Início digitalização':'DATA INÍCIO DIGITALIZAÇÃO',
   'Término digitalização':'DATA TÉRMINO DIGITALIZAÇÃO',
   'Fotos do levantamento':'FOTOS DO LEVANTAMENTO',
   'Revisão':'DATA REVISÃO',
   'Correção':'DATA CORREÇÃO',
   'Conclusão':'DATA CONCLUSÃO'
  },
  'estudo preliminar':{
   'Início criação/modelagem':'DATA INÍCIO CRIAÇÃO/MODELAGEM',
   'Término criação/modelagem':'DATA TÉRMINO CRIAÇÃO/MODELAGEM',
   'Conferência modelagem':'CONFERÊNCIA MODELAGEM',
   'Início render':'DATA INÍCIO RENDER',
   'Conclusão render':'DATA CONCLUSÃO RENDER',
   'Revisão render':'DATA REVISÃO RENDER',
   'Conclusão da apresentação':'DATA CONCLUSÃO DA APRESENTAÇÃO',
   'Apresentação':'DATA APRESENTAÇÃO'
  },
  'anteprojeto':{
   'Detalhamentos e especificações':'DETALHAMENTOS / ESPECIFICAÇÕES',
   'Revisão de plantas pela coordenadora':'REVISÃO PLANTAS COORDENADORA',
   'Envio para a loja':'ENVIO PARA A LOJA',
   'Correção dos orçamentos':'CORREÇÃO DOS ORÇAMENTOS RECEBIDOS E ORGANIZAÇÃO',
   'Preenchimento da planilha':'PREENCHIMENTO PLANILHA',
   'Revisão da planilha pela coordenação':'REVISÃO PLANILHA COORD.',
   'Alteração geral dos orçamentos':'ALTERAÇÃO ORÇAMENTOS GERAL',
   'Planilha finalizada e apresentação pronta':'PLANILHA FINALIZADA + APRESENTAÇÃO PRONTA',
   'Revisão final da coordenação':'REVISÃO FINAL COORD.',
   'Apresentação':'APRESENTAÇÃO',
   'Visita às lojas':'VISITA LOJAS'
  },
  'projeto executivo':{
   'Início da etapa':'DATA DE INÍCIO',
   'Análise interna':'ANÁLISE INTERNA',
   'Início da compatibilização da marcenaria':'INÍCIO COMPATIBILIZAÇÃO MARCENARIA',
   'Conclusão da compatibilização da marcenaria':'DATA CONCLUSÃO COMPATIBILIZAÇÃO MARCENARIA',
   'Análise interna final':'ANÁLISE INTERNA FINAL',
   'Conclusão':'DATA CONCLUSÃO',
   'Apresentação':'DATA APRESENTAÇÃO',
   'Início da revisão após apresentação':'DATA INÍCIO REVISÃO APÓS APRESENTAÇÃO',
   'Término da revisão após apresentação':'DATA TÉRMINO REVISÃO APÓS APRESENTAÇÃO'
  },
  'planejamento de obra':{
   'Início':'DATA DE INÍCIO',
   'Análise interna de cronogramas':'ANÁLISE INTERNA — CRONOGRAMAS',
   'Conclusão':'DATA CONCLUSÃO'
  },
  'caderno final':{
   'Início':'DATA DE INÍCIO',
   'Análise interna':'ANÁLISE INTERNA',
   'Conclusão':'DATA CONCLUSÃO'
  }
 };
 const SECTION_ORDER=['briefing','levantamento','estudo preliminar','anteprojeto','projeto executivo','planejamento de obra','caderno final'];
 const ownerName=row=>row.owners.length?row.owners.join(' / '):'Não definido';
 function rowMarkup(row){
  const id=row.project.id,index=row.i,disabled=!canEdit(row);
  const attr=disabled?' disabled':'';
  const onchange=(field)=>'coordinationChange('+id+','+index+','+JSON.stringify(field).replace(/"/g,'&quot;')+',this.value)';
  const input=(field,val,type='text',extra='')=>'<input type="'+type+'" '+extra+' value="'+esc(val??'')+'" onchange="'+onchange(field)+'"'+attr+'>';
  const milestones=row.data.milestones||{};
  const detailCells=row.workflow.map(name=>{
   const record=milestones[name]||{};
   const value=record.value!==undefined?record.value:
    record.date?formatDate(record.date):record.done?'CONCLUÍDO':'';
   return '<td class="coord-activity-cell"><input type="text" maxlength="240" title="'+esc(name)+
    '" aria-label="'+esc(name)+' — '+esc(row.project.name)+'" value="'+esc(value)+
    '" placeholder="—" onchange="coordinationMilestone('+id+','+index+','+
    JSON.stringify(name).replace(/"/g,'&quot;')+',this.value,\'value\')"'+attr+'></td>';
  }).join('');
  const team=row.subs.length?
   '<div class="coord-team-text">'+esc(ownerName(row))+
    (isAdmin()?'<button type="button" class="coord-team-edit" title="Editar responsáveis no projeto" onclick="coordinationOpenProject('+id+')">Editar</button>':'')+'</div>':
   esc(ownerName(row));
  const status='<select aria-label="Situação da etapa" class="coord-status" onchange="'+onchange('status')+'"'+attr+'>'+
   STATUS.map(o=>opt(o,o,row.status)).join('')+'</select>';
  return '<tr class="coord-project-row">'+
   '<td class="coord-fixed-col coord-col-stage"><strong>'+esc(row.stage.name)+'</strong></td>'+
   '<td class="coord-fixed-col coord-col-team">'+team+'</td>'+
   '<td class="coord-fixed-col coord-col-client"><button class="coord-project" title="Abrir projeto" onclick="coordinationOpenProject('+id+')">'+esc(row.project.client||row.project.name)+'</button></td>'+
   '<td class="coord-general-cell">'+esc(row.contractual?row.contractual+' dias úteis':'—')+'</td>'+
   '<td class="coord-general-cell">'+input('considered',row.considered,'number','min="1" aria-label="Prazo considerado em dias úteis"')+'</td>'+
     '<td class="coord-general-cell">'+esc(({'levantamento':'LEV','estudo preliminar':'EP','anteprojeto':'AP','projeto executivo':'EXC','planejamento de obra':'P OBRA','caderno final':'C FINAL','briefing':'BRF'})[norm(row.stage.name)]||row.stage.name)+'</td>'+
   '<td class="coord-general-cell">'+input('workPeriod',row.data.workPeriod||'','text','maxlength="150" placeholder="Período de trabalho"')+'</td>'+
   '<td class="coord-general-cell">'+input('periodStart',row.start,'date')+'</td>'+
   '<td class="coord-general-cell">'+input('periodEnd',row.end,'date')+'</td>'+
   detailCells+
   '<td class="coord-notes-cell"><textarea aria-label="Observações" maxlength="1500" rows="2" placeholder="Observações" onchange="'+onchange('notes')+'"'+attr+'>'+esc(row.data.notes||'')+'</textarea></td>'+
   '<td class="coord-status-cell">'+status+'</td></tr>';
 }
 function sectionMarkup(name,items){
  if(!items.length)return '';
  const sample=items[0], keys=sample.workflow;
  const headers=['ETAPA','EQUIPE','CLIENTE','PRAZO DE CONTRATO','PRAZO CONSIDERADO','ETAPA','PERÍODO QUE ESTARÁ TRABALHANDO','DATA DE INÍCIO','DATA TÉRMINO'];
  const labelGroup=LABELS[norm(name)]||{};
  const activityHeaders=keys.map(key=>labelGroup[key]||key.toLocaleUpperCase('pt-BR'));
  const headerMarkup=headers.concat(activityHeaders,['OBSERVAÇÃO','STATUS'])
   .map((h,i)=>'<th class="'+(i<3?'coord-fixed-col coord-head-fixed coord-col-'+['stage','team','client'][i]:'')+
    '" scope="col">'+esc(h)+'</th>').join('');
  return '<section class="coord-sheet-section">'+
   '<div class="coord-section-top"><h3>'+esc(name.toLocaleUpperCase('pt-BR'))+'</h3>'+
   '<span>'+items.length+' '+(items.length===1?'projeto':'projetos')+'</span></div>'+
   '<div class="coord-table-scroll" role="region" aria-label="Planilha de '+esc(name)+'" tabindex="0">'+
   '<table class="coord-table coord-fullsheet"><thead><tr>'+headerMarkup+'</tr></thead>'+
   '<tbody>'+items.map(rowMarkup).join('')+'</tbody></table></div></section>';
 }
 window.renderProjectCoordination=function(){
  const rows=filtered(),all=projectRows();
  const stages=[...new Set(all.map(r=>r.stage.name))];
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
  const groups=new Map();
  for(const row of rows){
   const key=norm(row.stage.name);
   if(!groups.has(key))groups.set(key,{name:row.stage.name,rows:[]});
   groups.get(key).rows.push(row);
  }
  const order=stage=>{const pos=SECTION_ORDER.indexOf(stage);return pos<0?SECTION_ORDER.length:pos};
  const sections=[...groups.entries()].sort((a,b)=>order(a[0])-order(b[0])||a[1].name.localeCompare(b[1].name,'pt-BR'))
   .map(([,group])=>sectionMarkup(group.name,group.rows)).join('');
  el.innerHTML='<section class="panel coord-spreadsheet-panel"><h3 style="margin:0 0 7px">Coordenação de Projetos</h3>'+
   '<p class="muted">Planilha do escritório dentro da Santrelle: cada etapa tem suas próprias colunas de atividades, preenchíveis diretamente na grade. Deslize horizontalmente para ver todas.</p>'+
   cards+filtersHtml+(sections||'<p class="muted">Nenhum projeto encontrado para os filtros escolhidos.</p>')+
   '<p class="muted" style="margin-top:14px">Datas, observações e atividades são salvas no projeto e sincronizadas pelo Supabase. Os prazos oficiais do contrato continuam vinculados à ficha do cliente.</p></section>';
 };
})();