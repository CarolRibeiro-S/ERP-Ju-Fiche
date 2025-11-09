
// ===== Helpers =====
const $$ = sel => document.querySelector(sel);
const $$$ = sel => document.querySelectorAll(sel);
const money = v => (isNaN(v)?0:v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});

// ===== Storage =====
const STORAGE_KEYS = {
  insumos: 'cp_insumos_v1',
  receitas: 'cp_receitas_v1'
};
const getInsumos = () => JSON.parse(localStorage.getItem(STORAGE_KEYS.insumos) || '[]');
const setInsumos = (arr) => localStorage.setItem(STORAGE_KEYS.insumos, JSON.stringify(arr));
const getReceitas = () => JSON.parse(localStorage.getItem(STORAGE_KEYS.receitas) || '[]');
const setReceitas = (arr) => localStorage.setItem(STORAGE_KEYS.receitas, JSON.stringify(arr));

// ===== Seed default data (Panetone) if empty =====
(function seed(){
  if(getInsumos().length === 0){
    setInsumos([
      {nome:'Farinha de trigo', base:'1000g', preco:5.49},
      {nome:'Açúcar', base:'1000g', preco:5.99},
      {nome:'Manteiga', base:'1000g', preco:42},
      {nome:'Fermento seco', base:'1000g', preco:2.39},
      {nome:'Água', base:'1000g', preco:1.99},
      {nome:'Essência fruta fresca', base:'1000g', preco:14.99},
      {nome:'Sal', base:'1000g', preco:2.90},
      {nome:'Ovo', base:'un', preco:0.79},
      {nome:'Frutas cristalizadas', base:'1000g', preco:22.90},
      {nome:'Uvas passas', base:'1000g', preco:16.50},
      {nome:'Gotas de chocolate', base:'1000g', preco:28.90},
      {nome:'Leite', base:'1000ml', preco:4.50}
    ]);
  }
  if(getReceitas().length === 0){
    setReceitas([
      {
        nome:'Panetone',
        preparo:'Misture os ingredientes secos, adicione os líquidos e sove a massa. Deixe descansar por 1 hora. Adicione as frutas, modele os panetones e deixe crescer. Asse em forno pré-aquecido a 180°C por 40 minutos.',
        porcoes:3,
        margem:0.70,
        linhas:[
          {insumo:'Farinha de trigo', qtd:0.55},
          {insumo:'Açúcar', qtd:0.10},
          {insumo:'Manteiga', qtd:0.13},
          {insumo:'Fermento seco', qtd:0.01},
          {insumo:'Água', qtd:0.305},
          {insumo:'Essência fruta fresca', qtd:0.04},
          {insumo:'Sal', qtd:0.003},
          {insumo:'Ovo', qtd:4}
        ]
      }
    ]);
  }
})();

// ===== State =====
let working = { nome:'', porcoes:1, margem:0.70, preparo:'', linhas:[], valorVendaMercearia: 0.00 };
let chart;

// ===== UI =====
function refreshInsumosTable(){
  const tbody = $$('#insumos-table');
  tbody.innerHTML = '';
  getInsumos().forEach((i, idx) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${i.nome}</td><td>${i.base}</td><td>${money(i.preco)}</td>
    <td><button data-idx="${idx}" class="ghost btn-del-insumo">Excluir</button></td>`;
    tbody.appendChild(tr);
  });
  const sel = $$('#rec-insumo-select');
  sel.innerHTML = '<option value="">Selecione o insumo…</option>' + getInsumos().map(i=>`<option value="${i.nome}">${i.nome} (${i.base})</option>`).join('');
  $$$('.btn-del-insumo').forEach(btn=>{
    btn.onclick = () => {
      const idx = +btn.dataset.idx;
      const arr = getInsumos();
      const name = arr[idx].nome;
      arr.splice(idx,1);
      setInsumos(arr);
      working.linhas = working.linhas.filter(l => l.insumo !== name);
      renderRecipe();
      refreshInsumosTable();
    };
  });
}

function renderRecipe(){
  $$('#rec-name').value = working.nome;
  $$('#rec-porcoes').value = working.porcoes;
  $$('#rec-margem').value = working.margem;
  $$('#rec-preparo').value = working.preparo;
  $$('#rec-valor-venda-mercearia').value = working.valorVendaMercearia.toFixed(2);

  const tbody = $$('#receita-table');
  tbody.innerHTML = '';
  const insumos = getInsumos();
  let total = 0;

  working.linhas.forEach((l, idx) => {
    const ins = insumos.find(i => i.nome === l.insumo);
    if(!ins) return;
    let subtotal = 0;
    if(ins.base === 'un') subtotal = l.qtd * ins.preco;
    else subtotal = l.qtd * ins.preco; // qtd em kg ou L
    total += subtotal;

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${ins.nome}</td>
      <td>${ins.base}</td>
      <td>${money(ins.preco)}</td>
      <td><input data-idx="${idx}" class="inp-qtd" type="number" step="0.001" value="${l.qtd}"></td>
      <td>${money(subtotal)}</td>
      <td><button data-idx="${idx}" class="ghost btn-del-linha">Remover</button></td>
    `;
    tbody.appendChild(tr);
  });

  $$('#receita-total').innerText = money(total);

  const margem = parseFloat(working.margem||0);
  const porcoes = Math.max(1, parseInt(working.porcoes||1));
  const custoPorPorcao = total / porcoes;
  const preco = custoPorPorcao * (1 + margem);

  $$('#kpi-total').innerText = money(total);
  $$('#kpi-preco').innerText = money(preco);
  $$('#kpi-porcao').innerText = money(custoPorPorcao);

  $$$('.inp-qtd').forEach(inp => {
    inp.oninput = () => {
      const i = +inp.dataset.idx;
      working.linhas[i].qtd = parseFloat(inp.value || 0);
      renderRecipe();
    };
  });
  $$$('.btn-del-linha').forEach(btn => {
    btn.onclick = () => {
      const i = +btn.dataset.idx;
      working.linhas.splice(i,1);
      renderRecipe();
    };
  });

  updateChart();
}

function updateChart(){
  const ctx = $$('#chart');
  const insumos = getInsumos();
  const labels = [];
  const data = [];
  working.linhas.forEach(l => {
    const ins = insumos.find(i=>i.nome===l.insumo);
    if(!ins) return;
    labels.push(l.insumo);
    const subtotal = (ins.base === 'un') ? l.qtd*ins.preco : l.qtd*ins.preco;
    data.push(+subtotal.toFixed(2));
  });
  if(chart) chart.destroy();
  chart = new Chart(ctx, {
    type: 'pie',
    data: { labels, datasets: [{ data }] },
    options: { responsive: true, plugins: { legend: { position: 'bottom' } } }
  });
}

// ===== Events =====
window.addEventListener('DOMContentLoaded', () => {
  if('serviceWorker' in navigator){ navigator.serviceWorker.register('../service-worker.js'); }

  refreshInsumosTable();
  refreshReceitasSelect();
  displayRecipe(getReceitas()[0]?.nome); // Display first recipe on load

  $$('#rec-name').oninput = e => working.nome = e.target.value;
  $$('#rec-porcoes').oninput = e => { working.porcoes = parseInt(e.target.value || 1); renderRecipe(); };
  $$('#rec-margem').oninput = e => { working.margem = parseFloat(e.target.value || 0); renderRecipe(); };
  $$('#rec-preparo').oninput = e => working.preparo = e.target.value;
  $$('#rec-valor-venda-mercearia').oninput = e => { working.valorVendaMercearia = parseFloat(e.target.value || 0); renderRecipe(); };

  $$('#receitas-saved').onchange = e => displayRecipe(e.target.value);

  $$('#btn-add-23-percent').onclick = () => {
    const total = working.linhas.reduce((sum, l) => {
      const ins = getInsumos().find(i => i.nome === l.insumo);
      if(!ins) return sum;
      return sum + (ins.base === 'un' ? l.qtd * ins.preco : l.qtd * ins.preco);
    }, 0);
    const porcoes = Math.max(1, parseInt(working.porcoes||1));
    const custoPorPorcao = total / porcoes;
    const margem = parseFloat(working.margem||0);
    const precoSugerido = custoPorPorcao * (1 + margem);
    working.valorVendaMercearia = precoSugerido * 1.23;
    renderRecipe();
  };

  $$('#btn-add-insumo').onclick = () => {
    const nome = $$('#insumo-name').value.trim();
    const base = $$('#insumo-base').value;
    const preco = parseFloat($$('#insumo-preco').value || 0);
    if(!nome) return alert('Dê um nome ao insumo.');
    const arr = getInsumos();
    if(arr.some(i=>i.nome.toLowerCase()===nome.toLowerCase())) return alert('Já existe um insumo com esse nome.');
    arr.push({nome, base, preco});
    setInsumos(arr);
    $$('#insumo-name').value = ''; $$('#insumo-preco').value = '';
    refreshInsumosTable();
  };

  $$('#btn-clear-insumos').onclick = () => {
    if(confirm('Apagar TODOS os insumos?')){
      setInsumos([]);
      refreshInsumosTable();
      working.linhas = [];
      renderRecipe();
    }
  };

  $$('#btn-add-linha').onclick = () => {
    const ins = $$('#rec-insumo-select').value;
    if(!ins) return alert('Selecione um insumo.');
    const qtd = parseFloat($$('#rec-qtd').value || 0);
    if(!(qtd>0)) return alert('Informe uma quantidade.');
    working.linhas.push({insumo: ins, qtd});
    $$('#rec-qtd').value='';
    renderRecipe();
  };

  $$('#btn-new-receita').onclick = () => {
    working = { nome:'', porcoes:1, margem:0.70, preparo:'', linhas:[] };
    renderRecipe();
  };

  $$('#btn-save-receita').onclick = () => {
    if(!working.nome) return alert('Dê um nome para a receita antes de salvar.');
    const arr = getReceitas();
    const idx = arr.findIndex(r=>r.nome.toLowerCase()===working.nome.toLowerCase());
    if(idx>=0) arr[idx] = {...working};
    else arr.push({...working});
    setReceitas(arr);
    refreshReceitasSelect();
    displayRecipe(working.nome);
    alert('Receita salva!');
  };

  $$('#btn-edit-receita').onclick = () => {
    const sel = $$('#receitas-saved').value;
    if(!sel) return;
    const r = getReceitas().find(r=>r.nome===sel);
    if(!r) return;
    working = JSON.parse(JSON.stringify(r));
    if (working.valorVendaMercearia === undefined) {
      working.valorVendaMercearia = 0.00;
    }
    renderRecipe();
    $$('#rec-name').focus();
  };

  $$('#btn-del-receita').onclick = () => {
    const sel = $$('#receitas-saved').value;
    if(!sel) return;
    if(confirm('Excluir receita "'+sel+'"?')){
      let arr = getReceitas().filter(r=>r.nome!==sel);
      setReceitas(arr);
      refreshReceitasSelect();
      if(working.nome===sel){ working = { nome:'', porcoes:1, margem:0.70, preparo:'', linhas:[] }; renderRecipe(); }
      $$('#receita-display').innerHTML = '';
    }
  };

  $$('#btn-print-receita').onclick = () => {
    const sel = $$('#receitas-saved').value;
    if(!sel) return alert('Selecione uma receita para imprimir.');
    window.print();
  };

  $$('#btn-export').onclick = () => {
    const blob = new Blob([ JSON.stringify({insumos:getInsumos(), receitas:getReceitas()}, null, 2) ], {type:'application/json'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'backup_custo_preco.json';
    a.click();
  };

  $$('#btn-import').onclick = () => $$('#file-import').click();
  $$('#file-import').onchange = async (e) => {
    const file = e.target.files[0];
    if(!file) return;
    const txt = await file.text();
    try {
      const data = JSON.parse(txt);
      if(Array.isArray(data.insumos)) setInsumos(data.insumos);
      if(Array.isArray(data.receitas)) setReceitas(data.receitas);
      refreshInsumosTable();
      refreshReceitasSelect();
      alert('Backup importado!');
    } catch(err){
      alert('Arquivo inválido.');
    }
  };

  // PWA install prompt
  let deferredPrompt;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
  });
  $$('#btn-install').onclick = async () => {
    if(deferredPrompt){
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      deferredPrompt = null;
    } else {
      alert('Se o botão não funcionar, use o ícone de instalar do navegador na barra de endereços.');
    }
  };

  renderRecipe();
});

function refreshReceitasSelect(){
  const sel = $$('#receitas-saved');
  const arr = getReceitas();
  sel.innerHTML = '<option value="">Selecione…</option>' + arr.map(r=>`<option value="${r.nome}">${r.nome}</option>`).join('');
}

function displayRecipe(nome){
  const container = $$('#receita-display');
  if(!nome){
    container.innerHTML = '<div class="small">Selecione uma receita para visualizar.</div>';
    return;
  }
  const r = getReceitas().find(rec=>rec.nome===nome);
  if(!r){
    container.innerHTML = '<div class="small">Receita não encontrada.</div>';
    return;
  }

  const insumos = getInsumos();
  let total = 0;
  const tableRows = r.linhas.map(l => {
    const ins = insumos.find(i => i.nome === l.insumo);
    if(!ins) return '';
    let subtotal = 0;
    if(ins.base === 'un') subtotal = l.qtd * ins.preco;
    else subtotal = l.qtd * ins.preco; // qtd em kg ou L
    total += subtotal;
    return `<tr><td>${l.qtd} ${ins.base==='un'?'un':ins.base.slice(-1)}</td><td>${l.insumo}</td><td>${money(subtotal)}</td></tr>`;
  }).join('');

  const margem = parseFloat(r.margem||0);
  const porcoes = Math.max(1, parseInt(r.porcoes||1));
  const custoPorPorcao = total / porcoes;
  const precoPorPorcao = custoPorPorcao * (1 + margem);

  container.innerHTML = `
    <h3>${r.nome}</h3>
    <div class="row-3 small" style="margin-bottom:16px;">
      <div><strong>Custo Total:</strong> ${money(total)}</div>
      <div><strong>Preço/Porção:</strong> ${money(precoPorPorcao)}</div>
      <div><strong>Custo/Porção:</strong> ${money(custoPorPorcao)} (${r.porcoes} porções)</div>
      <div><strong>Valor venda - mercearia:</strong> ${money(r.valorVendaMercearia || 0)}</div>
    </div>
    <h4>Ingredientes</h4>
    <table class="small">
      <thead><tr><th>Qtd</th><th>Insumo</th><th>Custo</th></tr></thead>
      <tbody>${tableRows}</tbody>
    </table>
    <h4>Modo de Preparo</h4>
    <div class="preparo">${(r.preparo||'').replace(/\n/g, '<br>')}</div>
  `;
}
