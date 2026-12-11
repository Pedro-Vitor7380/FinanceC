// FinanceC: controle financeiro pessoal (PWA, dados no navegador)

const KEY = 'financec.v1';
const PAGAMENTOS = { credito: 'Crédito', debito: 'Débito', pix: 'Pix', dinheiro: 'Dinheiro' };
const LUGARES_PADRAO = ['Mercado', 'Restaurante', 'Posto', 'Farmácia'];
const COISAS_PADRAO = ['Almoço/Jantar', 'Transporte', 'Lazer', 'Compras'];
const LUGARES_COM_ESTAB = ['Mercado', 'Restaurante'];
const LIMITE_SUGESTAO = 10; // sugerir cadastro quando passar de 10 gastos no mês

let state = carregar();
let editandoId = null;

// ---------- Dados ----------

function padrao() {
  return { gastos: [], emprestimos: [], aPagar: [], fixos: [], lugares: [...LUGARES_PADRAO], coisas: [...COISAS_PADRAO] };
}

function carregar() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s) return { ...padrao(), ...s };
  } catch (e) { /* dados inválidos: começa do zero */ }
  return padrao();
}

function salvar() {
  localStorage.setItem(KEY, JSON.stringify(state));
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// ---------- Utilitários ----------

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function iso(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function hojeISO() { return iso(new Date()); }
function mesAtual() { return hojeISO().slice(0, 7); }

function brl(v) {
  return Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function fmtData(s) {
  const [y, m, d] = s.split('-');
  return `${d}/${m}/${y}`;
}

function fmtMes(ym) {
  const [y, m] = ym.split('-');
  const nomes = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  return `${nomes[Number(m) - 1]} de ${y}`;
}

// Aceita "12,50", "12.50" e "1.234,56"
function parseValor(s) {
  let t = String(s ?? '').trim();
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(t);
  return isNaN(n) ? NaN : n;
}

function indiceMes(ym) {
  const [y, m] = ym.split('-').map(Number);
  return y * 12 + (m - 1);
}

function parcelasDe(g) { return Math.max(1, Number(g.parcelas) || 1); }

// Parcela do gasto cai no mês da compra e nos seguintes, até acabar
function ocorreEm(g, ym) {
  const diff = indiceMes(ym) - indiceMes(g.data.slice(0, 7));
  return diff >= 0 && diff < parcelasDe(g);
}

function valorNoMes(g) { return g.valor / parcelasDe(g); }

function opcoesSelect(lista, atual) {
  const itens = [...lista];
  if (atual && !itens.includes(atual)) itens.push(atual);
  return itens.map(i => `<option value="${esc(i)}" ${i === atual ? 'selected' : ''}>${esc(i)}</option>`).join('');
}

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { t.hidden = true; }, 2200);
}

// ---------- Navegação ----------

function mostrarPagina(p) {
  document.querySelectorAll('.page').forEach(el => { el.hidden = el.id !== `page-${p}`; });
  document.querySelectorAll('.barra button').forEach(b => b.classList.toggle('ativo', b.dataset.page === p));
  if (p === 'novo') renderNovo();
  if (p === 'emprestimos') renderEmprestimos();
  if (p === 'resumo') renderResumo();
  if (p === 'gastos') renderGastos();
  if (p === 'apagar') renderAPagar();
  if (p === 'fixos') renderFixos();
  window.scrollTo(0, 0);
}

// ---------- Novo gasto ----------

function renderNovo() {
  const g = editandoId ? state.gastos.find(x => x.id === editandoId) : null;
  const pagamentoAtual = g ? g.pagamento : 'debito';
  const page = document.getElementById('page-novo');

  page.innerHTML = `
    <h2>${g ? 'Editar gasto' : 'Novo gasto'}</h2>
    <div id="sugestoes"></div>
    <form id="form-gasto" class="card">
      <label>Valor (R$)
        <input name="valor" inputmode="decimal" required placeholder="0,00" value="${g ? esc(String(g.valor).replace('.', ',')) : ''}">
      </label>

      <label>Dia
        <input type="date" name="data" required value="${g ? g.data : hojeISO()}">
      </label>

      <label>Lugar
        <select name="lugar">
          ${opcoesSelect(state.lugares, g ? g.lugar : null)}
          <option value="__novo__">+ Criar novo lugar…</option>
        </select>
      </label>
      <label class="novo-lugar" hidden>Nome do novo lugar
        <input name="lugarNovo" placeholder="Ex.: Academia">
      </label>

      <label class="estab" hidden>Nome do estabelecimento
        <input name="estabelecimento" placeholder="Ex.: Pão de Açúcar" value="${g ? esc(g.estabelecimento || '') : ''}">
      </label>

      <label>Coisa
        <select name="coisa">
          ${opcoesSelect(state.coisas, g ? g.coisa : null)}
          <option value="__nova__">+ Criar nova coisa…</option>
        </select>
      </label>
      <label class="nova-coisa" hidden>Nome da nova coisa
        <input name="coisaNova" placeholder="Ex.: Presente">
      </label>

      <label>Descrição (opcional)
        <input name="nota" placeholder="Lembrete ou detalhe" value="${g ? esc(g.nota || '') : ''}">
      </label>

      <fieldset>
        <legend>Alguém vai pagar?</legend>
        <div class="opcoes">
          <label><input type="radio" name="alguemPaga" value="nao" ${!g || !g.alguemPaga ? 'checked' : ''}>Não</label>
          <label><input type="radio" name="alguemPaga" value="sim" ${g && g.alguemPaga ? 'checked' : ''}>Sim</label>
        </div>
      </fieldset>
      <label class="quem-paga" hidden>Quem deve pagar
        <input name="quemPaga" placeholder="Ex.: Maria" value="${g ? esc(g.quemPaga || '') : ''}">
      </label>

      <fieldset>
        <legend>Forma de pagamento</legend>
        <div class="opcoes">
          ${Object.entries(PAGAMENTOS).map(([k, v]) =>
            `<label><input type="radio" name="pagamento" value="${k}" ${k === pagamentoAtual ? 'checked' : ''}>${v}</label>`).join('')}
        </div>
      </fieldset>

      <label class="parcelas" hidden>Número de parcelas (valor total ÷ parcelas)
        <input type="number" name="parcelas" min="1" value="${g ? parcelasDe(g) : 1}">
      </label>

      <button type="submit" class="bloco">${g ? 'Salvar alterações' : 'Salvar gasto'}</button>
      ${g ? '<button type="button" class="bloco secundario" data-action="cancelar-edicao">Cancelar edição</button>' : ''}
    </form>
  `;

  const form = document.getElementById('form-gasto');
  atualizarCamposCondicionais(form);
  renderSugestoes();
}

function atualizarCamposCondicionais(form) {
  const lugar = form.lugar.value;
  form.querySelector('.novo-lugar').hidden = lugar !== '__novo__';
  form.querySelector('.estab').hidden = !LUGARES_COM_ESTAB.includes(lugar);

  form.querySelector('.nova-coisa').hidden = form.coisa.value !== '__nova__';

  const alguemPaga = form.querySelector('input[name="alguemPaga"]:checked')?.value === 'sim';
  form.querySelector('.quem-paga').hidden = !alguemPaga;

  const pagamento = form.querySelector('input[name="pagamento"]:checked')?.value;
  form.querySelector('.parcelas').hidden = pagamento !== 'credito';
}

// Lugares usados mais de LIMITE vezes no mês e ainda não cadastrados
function renderSugestoes() {
  const contagem = {};
  gastosDoMes(mesAtual()).forEach(g => {
    contagem[g.lugar] = (contagem[g.lugar] || 0) + 1;
  });
  const sugestoes = Object.entries(contagem)
    .filter(([lugar, n]) => n > LIMITE_SUGESTAO && !state.lugares.includes(lugar));

  document.getElementById('sugestoes').innerHTML = sugestoes.map(([lugar, n]) => `
    <div class="sugestao">
      Você já gastou <strong>${n}x</strong> em <strong>${esc(lugar)}</strong> neste mês.
      Quer cadastrar como lugar?
      <br><button class="pequeno" data-action="cadastrar-lugar" data-valor="${esc(lugar)}">Cadastrar</button>
    </div>`).join('');
}

function salvarGasto(form) {
  const f = new FormData(form);
  const valor = parseValor(f.get('valor'));
  if (!(valor > 0)) return toast('Informe um valor válido.');

  let lugar = f.get('lugar');
  if (lugar === '__novo__') {
    lugar = (f.get('lugarNovo') || '').trim();
    if (!lugar) return toast('Digite o nome do novo lugar.');
    if (!state.lugares.includes(lugar)) state.lugares.push(lugar);
  }

  let coisa = f.get('coisa');
  if (coisa === '__nova__') {
    coisa = (f.get('coisaNova') || '').trim();
    if (!coisa) return toast('Digite o nome da nova coisa.');
    if (!state.coisas.includes(coisa)) state.coisas.push(coisa);
  }

  const alguemPaga = f.get('alguemPaga') === 'sim';
  const pagamento = f.get('pagamento') || 'debito';
  const antigo = editandoId ? state.gastos.find(x => x.id === editandoId) : null;

  const registro = {
    id: editandoId || uid(),
    valor,
    data: f.get('data'),
    lugar,
    estabelecimento: LUGARES_COM_ESTAB.includes(lugar) ? (f.get('estabelecimento') || '').trim() : '',
    nota: (f.get('nota') || '').trim(),
    coisa,
    alguemPaga,
    quemPaga: alguemPaga ? (f.get('quemPaga') || '').trim() : '',
    jaPagou: antigo ? antigo.jaPagou : false,
    pagamento,
    parcelas: pagamento === 'credito' ? Math.max(1, parseInt(f.get('parcelas'), 10) || 1) : 1
  };

  if (antigo) {
    state.gastos = state.gastos.map(x => x.id === editandoId ? registro : x);
  } else {
    state.gastos.push(registro);
  }
  salvar();

  const eraEdicao = !!editandoId;
  editandoId = null;
  toast(eraEdicao ? 'Gasto atualizado.' : 'Gasto salvo.');
  mostrarPagina(eraEdicao ? 'gastos' : 'novo');
}

// ---------- Empréstimos ----------

function renderEmprestimos() {
  const page = document.getElementById('page-emprestimos');
  const lista = [...state.emprestimos].sort((a, b) => b.data.localeCompare(a.data));

  page.innerHTML = `
    <h2>A receber</h2>
    <form id="form-emprestimo" class="card">
      <label>Valor (R$)
        <input name="valor" inputmode="decimal" required placeholder="0,00">
      </label>
      <label>Dia
        <input type="date" name="data" required value="${hojeISO()}">
      </label>
      <label>Com quem
        <input name="comQuem" required placeholder="Ex.: João">
      </label>
      <label>Descrição (opcional)
        <input name="nota" placeholder="Lembrete ou detalhe">
      </label>
      <fieldset>
        <legend>Forma de pagamento</legend>
        <div class="opcoes">
          ${Object.entries(PAGAMENTOS).map(([k, v]) =>
            `<label><input type="radio" name="pagamento" value="${k}" ${k === 'debito' ? 'checked' : ''}>${v}</label>`).join('')}
        </div>
      </fieldset>
      <label class="parcelas-emp" hidden>Número de parcelas
        <input type="number" name="parcelas" min="1" value="1">
      </label>
      <button type="submit" class="bloco">Registrar empréstimo</button>
    </form>

    <div class="card">
      <h3>Registros</h3>
      ${lista.length ? lista.map(e => `
        <div class="linha">
          <div>
            <strong>${esc(e.comQuem)}</strong>
            <span class="badge ${e.devolvido ? 'ok' : 'alerta'}">${e.devolvido ? 'devolvido' : 'em aberto'}</span>
            <small>${fmtData(e.data)} · ${PAGAMENTOS[e.pagamento] || ''}${e.parcelas > 1 ? ` · ${e.parcelas}x` : ''}${e.nota ? ' · ' + esc(e.nota) : ''}</small>
          </div>
          <div class="acoes">
            <span class="valor">${brl(e.valor)}</span>
            <button class="pequeno secundario" data-action="toggle-devolvido" data-id="${e.id}">${e.devolvido ? 'Reabrir' : 'Marcar devolvido'}</button>
            <button class="pequeno perigo" data-action="apagar-emprestimo" data-id="${e.id}">Apagar</button>
          </div>
        </div>`).join('') : '<p class="vazio">Nenhum empréstimo registrado.</p>'}
    </div>
  `;

  const form = document.getElementById('form-emprestimo');
  const atualizar = () => {
    const pag = form.querySelector('input[name="pagamento"]:checked')?.value;
    form.querySelector('.parcelas-emp').hidden = pag !== 'credito';
  };
  form.addEventListener('change', atualizar);
  atualizar();
}

function salvarEmprestimo(form) {
  const f = new FormData(form);
  const valor = parseValor(f.get('valor'));
  if (!(valor > 0)) return toast('Informe um valor válido.');
  const pagamento = f.get('pagamento') || 'debito';
  state.emprestimos.push({
    id: uid(),
    valor,
    data: f.get('data'),
    comQuem: (f.get('comQuem') || '').trim(),
    nota: (f.get('nota') || '').trim(),
    pagamento,
    parcelas: pagamento === 'credito' ? Math.max(1, parseInt(f.get('parcelas'), 10) || 1) : 1,
    devolvido: false
  });
  salvar();
  toast('Registro salvo.');
  renderEmprestimos();
}

// ---------- Resumo ----------

function renderResumo(ym) {
  const mes = ym || (document.getElementById('mes-resumo')?.value) || mesAtual();
  const doMes = gastosDoMes(mes);

  const total = doMes.reduce((s, g) => s + valorNoMes(g), 0);
  const aReceber = doMes
    .filter(g => g.alguemPaga && !g.jaPagou)
    .reduce((s, g) => s + valorNoMes(g), 0);

  const porLugar = {};
  doMes.forEach(g => {
    if (!porLugar[g.lugar]) porLugar[g.lugar] = { total: 0, qtd: 0 };
    porLugar[g.lugar].total += valorNoMes(g);
    porLugar[g.lugar].qtd += 1;
  });
  const linhas = Object.entries(porLugar).sort((a, b) => b[1].total - a[1].total);

  const page = document.getElementById('page-resumo');
  page.innerHTML = `
    <h2>Resumo</h2>
    <div class="card">
      <label>Mês
        <input type="month" id="mes-resumo" value="${mes}">
      </label>
    </div>

    <div class="resumo-cards">
      <div class="stat"><span>Total gasto</span><strong>${brl(total)}</strong></div>
      <div class="stat receber"><span>A receber</span><strong>${brl(aReceber)}</strong></div>
    </div>

    <div class="card" style="margin-top:12px">
      <h3>Por lugar · ${fmtMes(mes)}</h3>
      ${linhas.length ? `
        <table>
          <thead><tr><th>Lugar</th><th class="num">Qtd</th><th class="num">Total</th></tr></thead>
          <tbody>
            ${linhas.map(([lugar, v]) => `
              <tr><td>${esc(lugar)}</td><td class="num">${v.qtd}</td><td class="num">${brl(v.total)}</td></tr>`).join('')}
          </tbody>
          <tfoot>
            <tr><th>Total geral</th><th class="num">${doMes.length}</th><th class="num">${brl(total)}</th></tr>
          </tfoot>
        </table>` : '<p class="vazio">Nenhum gasto neste mês.</p>'}
    </div>

    <button class="bloco" data-action="enviar-resumo">Enviar resumo no WhatsApp</button>
    <button class="bloco perigo" data-action="apagar-mes">Apagar gastos deste mês</button>
  `;

  document.getElementById('mes-resumo').addEventListener('change', e => renderResumo(e.target.value));
}

// Texto completo do mês: totais, por lugar, lista de gastos e empréstimos
function montarResumoTexto(mes) {
  const doMes = gastosDoMes(mes)
    .sort((a, b) => a.data.localeCompare(b.data));

  const total = doMes.reduce((s, g) => s + valorNoMes(g), 0);
  const aReceber = doMes
    .filter(g => g.alguemPaga && !g.jaPagou)
    .reduce((s, g) => s + valorNoMes(g), 0);

  const porLugar = {};
  doMes.forEach(g => {
    porLugar[g.lugar] = (porLugar[g.lugar] || 0) + valorNoMes(g);
  });
  const lugares = Object.entries(porLugar).sort((a, b) => b[1] - a[1]);

  const emprestimosMes = state.emprestimos
    .filter(e => e.data.slice(0, 7) === mes)
    .sort((a, b) => a.data.localeCompare(b.data));

  const linhas = [];
  linhas.push(`*Resumo FinanceC · ${fmtMes(mes)}*`);
  linhas.push('');
  linhas.push(`Total gasto: ${brl(total)}`);
  linhas.push(`A receber: ${brl(aReceber)}`);
  linhas.push(`Quantidade de gastos: ${doMes.length}`);

  linhas.push('');
  linhas.push('*Por lugar*');
  lugares.forEach(([lugar, v]) => linhas.push(`- ${lugar}: ${brl(v)}`));

  linhas.push('');
  linhas.push('*Gastos*');
  doMes.forEach(g => {
    const partes = [
      fmtData(g.data),
      brl(valorNoMes(g)),
      g.lugar + (g.estabelecimento ? ` (${g.estabelecimento})` : ''),
      g.coisa,
      PAGAMENTOS[g.pagamento] || ''
    ];
    if (parcelasDe(g) > 1) partes.push(`${parcelasDe(g)}x de ${brl(valorNoMes(g))} (total ${brl(g.valor)})`);
    if (g.nota) partes.push(g.nota);
    if (g.alguemPaga) partes.push(g.jaPagou ? 'pago por ' + (g.quemPaga || '?') : 'a receber de ' + (g.quemPaga || '?'));
    linhas.push('- ' + partes.join(' | '));
  });
  if (!doMes.length) linhas.push('Nenhum gasto neste mês.');

  if (emprestimosMes.length) {
    linhas.push('');
    linhas.push('*Dinheiro emprestado (não entra no total)*');
    emprestimosMes.forEach(e => {
      linhas.push(`- ${fmtData(e.data)} | ${brl(e.valor)} | ${e.comQuem} | ${PAGAMENTOS[e.pagamento] || ''}${e.devolvido ? ' | devolvido' : ''}`);
    });
  }

  return linhas.join('\n');
}

// Soma k meses à data (AAAA-MM-DD), mantendo o dia quando o mês tem esse dia
function addMeses(dataISO, k) {
  const [y, m, d] = dataISO.split('-').map(Number);
  const alvo = new Date(y, m - 1 + k, 1);
  const ultimoDia = new Date(alvo.getFullYear(), alvo.getMonth() + 1, 0).getDate();
  return iso(new Date(alvo.getFullYear(), alvo.getMonth(), Math.min(d, ultimoDia)));
}

// Remove só as parcelas do mês escolhido. Compras parceladas que continuam
// em outros meses são divididas: a parte anterior e a parte posterior ficam.
function calcularApagarMes(mes) {
  const idxMes = indiceMes(mes);
  const gastos = [];
  let afetados = 0;

  state.gastos.forEach(g => {
    if (!ocorreEm(g, mes)) { gastos.push(g); return; }
    afetados++;
    const inicio = indiceMes(g.data.slice(0, 7));
    const n = parcelasDe(g);
    const antes = idxMes - inicio;          // parcelas antes do mês
    const depois = n - antes - 1;           // parcelas depois do mês

    if (antes > 0) {
      gastos.push({ ...g, parcelas: antes, valor: valorNoMes(g) * antes });
    }
    if (depois > 0) {
      gastos.push({ ...g, id: uid(), data: addMeses(g.data, antes + 1), parcelas: depois, valor: valorNoMes(g) * depois });
    }
  });

  // Fixos ativos no mês saem desse mês (ficam marcados como excluídos nele)
  const fixos = state.fixos.map(f => fixoAtivoEm(f, mes)
    ? { ...f, excluidos: [...(f.excluidos || []), mes] }
    : f);
  afetados += state.fixos.filter(f => fixoAtivoEm(f, mes)).length;

  // Dívidas pagas neste mês saem junto com os gastos do mês
  const aPagar = state.aPagar.filter(x => !(x.pago && x.dataPagamento && x.dataPagamento.slice(0, 7) === mes));
  afetados += state.aPagar.length - aPagar.length;

  const emprestimos = state.emprestimos.filter(e => e.data.slice(0, 7) !== mes);
  return {
    gastos,
    emprestimos,
    fixos,
    aPagar,
    afetados,
    emprestRemovidos: state.emprestimos.length - emprestimos.length
  };
}

function apagarMes(mes) {
  const plano = calcularApagarMes(mes);
  if (!plano.afetados && !plano.emprestRemovidos) return toast('Nada para apagar neste mês.');

  const msg = `Apagar os gastos de ${fmtMes(mes)}?\n\n` +
    `• ${plano.afetados} gasto(s) com parcela neste mês serão removidos.\n` +
    `• ${plano.emprestRemovidos} empréstimo(s) deste mês serão apagados.\n` +
    `• Parcelas de compras que continuam em outros meses são mantidas.\n\n` +
    `Já enviou o resumo no WhatsApp? Esta ação não pode ser desfeita.`;
  if (!confirm(msg)) return;

  state.gastos = plano.gastos;
  state.emprestimos = plano.emprestimos;
  state.fixos = plano.fixos;
  state.aPagar = plano.aPagar;
  salvar();
  toast('Gastos do mês apagados.');
  renderResumo(mes);
}

// ---------- Modo escuro ----------

const TEMA_KEY = 'financec.tema';

function temaAtual() {
  return localStorage.getItem(TEMA_KEY)
    || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro');
}

function aplicarTema(tema) {
  document.documentElement.dataset.tema = tema;
  const btn = document.getElementById('btn-tema');
  if (btn) btn.textContent = tema === 'escuro' ? '☀️' : '🌙';
}

function alternarTema() {
  const novo = temaAtual() === 'escuro' ? 'claro' : 'escuro';
  localStorage.setItem(TEMA_KEY, novo);
  aplicarTema(novo);
}

// No celular abre o menu de compartilhar (escolha WhatsApp e o seu contato).
// Sem menu de compartilhar (PC), abre o WhatsApp Web com o texto pronto.
function enviarResumoWhatsApp(mes) {
  const texto = montarResumoTexto(mes);
  if (navigator.share) {
    navigator.share({ title: `FinanceC ${mes}`, text: texto }).catch(() => { /* cancelado */ });
  } else {
    window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
  }
}

// ---------- Gastos (lista) ----------

function renderGastos() {
  const mes = document.getElementById('mes-gastos')?.value || mesAtual();
  const lista = gastosDoMes(mes)
    .sort((a, b) => b.data.localeCompare(a.data));

  const page = document.getElementById('page-gastos');
  page.innerHTML = `
    <h2>Gastos</h2>
    <div class="card">
      <label>Mês
        <input type="month" id="mes-gastos" value="${mes}">
      </label>
    </div>
    <div class="card">
      ${lista.length ? lista.map(g => {
        const parcela = parcelasDe(g) > 1
          ? ` · parcela ${indiceMes(mes) - indiceMes(g.data.slice(0, 7)) + 1}/${parcelasDe(g)}`
          : '';
        const badgeReceber = g.alguemPaga
          ? (g.jaPagou
              ? '<span class="badge ok">pago</span>'
              : `<span class="badge alerta">a receber${g.quemPaga ? ': ' + esc(g.quemPaga) : ''}</span>`)
          : '';
        return `
        <div class="linha">
          <div>
            <strong>${esc(g.lugar)}${g.estabelecimento ? ` · ${esc(g.estabelecimento)}` : ''}</strong>
            ${badgeReceber}
            <small>${fmtData(g.data)} · ${esc(g.coisa)} · ${PAGAMENTOS[g.pagamento] || ''}${parcela}${g.nota ? ' · ' + esc(g.nota) : ''}</small>
          </div>
          <div class="acoes">
            <span class="valor">${brl(valorNoMes(g))}</span>
            ${g.alguemPaga && !g.jaPagou ? `<button class="pequeno secundario" data-action="ja-pagou" data-id="${g.id}">Já pagou</button>` : ''}
            ${g.somenteLeitura ? `<small>${g.fixo ? 'fixo · edite na aba Fixos' : 'vem da aba A pagar'}</small>` : `<button class="pequeno secundario" data-action="editar" data-id="${g.id}">Editar</button>
            <button class="pequeno perigo" data-action="apagar" data-id="${g.id}">Apagar</button>`}
          </div>
        </div>`;
      }).join('') : '<p class="vazio">Nenhum gasto neste mês.</p>'}
    </div>
  `;

  document.getElementById('mes-gastos').addEventListener('change', renderGastos);
}

// ---------- Gastos fixos (cobrados todo mês) ----------

function fmtMesCurto(ym) {
  const [y, m] = ym.split('-');
  return `${m}/${y}`;
}

function fixoAtivoEm(f, ym) {
  const i = indiceMes(ym);
  return i >= indiceMes(f.inicio)
    && (!f.fim || i <= indiceMes(f.fim))
    && !(f.excluidos || []).includes(ym);
}

// Transforma o fixo em um gasto do mês (só para exibição e totais)
function fixoComoGasto(f, ym) {
  const [y, m] = ym.split('-').map(Number);
  const ultimoDia = new Date(y, m, 0).getDate();
  const dia = String(Math.min(f.dia, ultimoDia)).padStart(2, '0');
  return {
    id: `fixo-${f.id}-${ym}`,
    fixoId: f.id,
    fixo: true,
    somenteLeitura: true,
    valor: f.valor,
    data: `${ym}-${dia}`,
    lugar: f.lugar,
    estabelecimento: '',
    coisa: f.descricao,
    nota: f.nota || '',
    alguemPaga: false,
    quemPaga: '',
    jaPagou: false,
    pagamento: f.pagamento,
    parcelas: 1
  };
}

// Dívida paga vira gasto no mês em que foi paga (dataPagamento)
function aPagarComoGasto(x) {
  return {
    id: `apagar-${x.id}`,
    origemId: x.id,
    somenteLeitura: true,
    origem: 'a pagar',
    valor: x.valor,
    data: x.dataPagamento,
    lugar: 'A pagar',
    estabelecimento: '',
    coisa: `${x.descricao} (${x.paraQuem})`,
    nota: x.nota || '',
    alguemPaga: false,
    quemPaga: '',
    jaPagou: false,
    pagamento: x.pagamento || 'debito',
    parcelas: 1
  };
}

// Todos os gastos que contam no mês: compras (com parcelas), fixos e dívidas pagas
function gastosDoMes(ym) {
  return [
    ...state.gastos.filter(g => ocorreEm(g, ym)),
    ...state.fixos.filter(f => fixoAtivoEm(f, ym)).map(f => fixoComoGasto(f, ym)),
    ...state.aPagar
      .filter(x => x.pago && x.dataPagamento && x.dataPagamento.slice(0, 7) === ym)
      .map(aPagarComoGasto)
  ];
}

function renderFixos() {
  const mes = mesAtual();
  const page = document.getElementById('page-fixos');
  const ativos = state.fixos.filter(f => fixoAtivoEm(f, mes));
  const totalMes = ativos.reduce((s, f) => s + f.valor, 0);
  const lista = [...state.fixos].sort((a, b) => a.descricao.localeCompare(b.descricao));

  page.innerHTML = `
    <h2>Gastos fixos</h2>
    <form id="form-fixo" class="card">
      <label>O que
        <input name="descricao" required placeholder="Ex.: Netflix">
      </label>
      <label>Descrição (opcional)
        <input name="nota" placeholder="Lembrete ou detalhe">
      </label>
      <label>Lugar
        <select name="lugar">
          ${opcoesSelect(state.lugares)}
          <option value="__novo__">+ Criar novo lugar…</option>
        </select>
      </label>
      <label class="novo-lugar" hidden>Nome do novo lugar
        <input name="lugarNovo" placeholder="Ex.: Academia">
      </label>
      <label>Valor mensal (R$)
        <input name="valor" inputmode="decimal" required placeholder="0,00">
      </label>
      <label>Dia da cobrança
        <input type="number" name="dia" min="1" max="31" required value="${new Date().getDate()}">
      </label>
      <fieldset>
        <legend>Forma de pagamento</legend>
        <div class="opcoes">
          ${Object.entries(PAGAMENTOS).map(([k, v]) =>
            `<label><input type="radio" name="pagamento" value="${k}" ${k === 'debito' ? 'checked' : ''}>${v}</label>`).join('')}
        </div>
      </fieldset>
      <label>Começa em
        <input type="month" name="inicio" required value="${mes}">
      </label>
      <button type="submit" class="bloco">Adicionar gasto fixo</button>
    </form>

    <div class="resumo-cards">
      <div class="stat"><span>Total fixo deste mês</span><strong>${brl(totalMes)}</strong></div>
      <div class="stat"><span>Ativos</span><strong>${ativos.length}</strong></div>
    </div>

    <div class="card" style="margin-top:12px">
      <h3>Cadastrados</h3>
      ${lista.length ? lista.map(f => {
        const ativoAgora = fixoAtivoEm(f, mes);
        const periodo = f.fim ? `até ${fmtMesCurto(f.fim)}` : 'sem data de fim';
        return `
        <div class="linha">
          <div>
            <strong>${esc(f.descricao)}</strong>
            <span class="badge ${ativoAgora ? 'ok' : ''}">${ativoAgora ? 'ativo' : 'inativo'}</span>
            <small>${f.nota ? esc(f.nota) + ' · ' : ''}dia ${f.dia} · desde ${fmtMesCurto(f.inicio)} · ${periodo} · ${esc(f.lugar)} · ${PAGAMENTOS[f.pagamento] || ''}</small>
          </div>
          <div class="acoes">
            <span class="valor">${brl(f.valor)}</span>
            ${f.fim
              ? `<button class="pequeno secundario" data-action="reativar-fixo" data-id="${f.id}">Reativar</button>`
              : (ativoAgora ? `<button class="pequeno secundario" data-action="encerrar-fixo" data-id="${f.id}">Encerrar</button>` : '')}
            <button class="pequeno perigo" data-action="apagar-fixo" data-id="${f.id}">Apagar</button>
          </div>
        </div>`;
      }).join('') : '<p class="vazio">Nenhum gasto fixo cadastrado.</p>'}
    </div>
  `;
}

function salvarFixo(form) {
  const f = new FormData(form);
  const valor = parseValor(f.get('valor'));
  const dia = parseInt(f.get('dia'), 10);
  if (!(valor > 0)) return toast('Informe um valor válido.');
  if (!(dia >= 1 && dia <= 31)) return toast('O dia deve estar entre 1 e 31.');

  let lugar = f.get('lugar');
  if (lugar === '__novo__') {
    lugar = (f.get('lugarNovo') || '').trim();
    if (!lugar) return toast('Digite o nome do novo lugar.');
    if (!state.lugares.includes(lugar)) state.lugares.push(lugar);
  }

  state.fixos.push({
    id: uid(),
    descricao: (f.get('descricao') || '').trim(),
    nota: (f.get('nota') || '').trim(),
    lugar,
    valor,
    dia,
    pagamento: f.get('pagamento') || 'debito',
    inicio: f.get('inicio'),
    fim: null,
    excluidos: []
  });
  salvar();
  toast('Gasto fixo adicionado.');
  renderFixos();
}

// ---------- A pagar (dívidas suas com outras pessoas) ----------
// Não entra no total de gastos nem no resumo mensal. É um controle separado.

function renderAPagar() {
  const page = document.getElementById('page-apagar');
  const abertos = state.aPagar.filter(x => !x.pago);
  const totalAberto = abertos.reduce((s, x) => s + x.valor, 0);
  const lista = [...state.aPagar].sort((a, b) => Number(a.pago) - Number(b.pago) || b.data.localeCompare(a.data));

  page.innerHTML = `
    <h2>A pagar</h2>
    <form id="form-apagar" class="card">
      <label>O que
        <input name="descricao" required placeholder="Ex.: Lanche">
      </label>
      <label>Para quem
        <input name="paraQuem" required placeholder="Ex.: João">
      </label>
      <label>Descrição (opcional)
        <input name="nota" placeholder="Lembrete ou detalhe">
      </label>
      <label>Valor (R$)
        <input name="valor" inputmode="decimal" required placeholder="0,00">
      </label>
      <label>Dia
        <input type="date" name="data" required value="${hojeISO()}">
      </label>
      <fieldset>
        <legend>Forma de pagamento (quando pagar)</legend>
        <div class="opcoes">
          ${Object.entries(PAGAMENTOS).map(([k, v]) =>
            `<label><input type="radio" name="pagamento" value="${k}" ${k === 'debito' ? 'checked' : ''}>${v}</label>`).join('')}
        </div>
      </fieldset>
      <button type="submit" class="bloco">Adicionar</button>
    </form>

    <div class="resumo-cards">
      <div class="stat"><span>Total a pagar</span><strong>${brl(totalAberto)}</strong></div>
      <div class="stat"><span>Em aberto</span><strong>${abertos.length}</strong></div>
    </div>

    <div class="card" style="margin-top:12px">
      <h3>Registros</h3>
      ${lista.length ? lista.map(x => `
        <div class="linha">
          <div>
            <strong>${esc(x.descricao)} · ${esc(x.paraQuem)}</strong>
            <span class="badge ${x.pago ? 'ok' : 'alerta'}">${x.pago ? 'pago' : 'em aberto'}</span>
            <small>${x.nota ? esc(x.nota) + ' · ' : ''}vence/registrado em ${fmtData(x.data)}${x.pago && x.dataPagamento ? ` · pago em ${fmtData(x.dataPagamento)} (entra no resumo)` : ' · ainda não entra no resumo'}</small>
          </div>
          <div class="acoes">
            <span class="valor">${brl(x.valor)}</span>
            <button class="pequeno secundario" data-action="toggle-pagar" data-id="${x.id}">${x.pago ? 'Reabrir' : 'Marcar pago'}</button>
            <button class="pequeno perigo" data-action="apagar-pagar" data-id="${x.id}">Apagar</button>
          </div>
        </div>`).join('') : '<p class="vazio">Nenhuma dívida registrada.</p>'}
    </div>
  `;
}

function salvarAPagar(form) {
  const f = new FormData(form);
  const valor = parseValor(f.get('valor'));
  if (!(valor > 0)) return toast('Informe um valor válido.');
  state.aPagar.push({
    id: uid(),
    descricao: (f.get('descricao') || '').trim(),
    paraQuem: (f.get('paraQuem') || '').trim(),
    nota: (f.get('nota') || '').trim(),
    valor,
    data: f.get('data'),
    pagamento: f.get('pagamento') || 'debito',
    pago: false,
    dataPagamento: null
  });
  salvar();
  toast('Adicionado em A pagar.');
  renderAPagar();
}

// ---------- Destaque da opção marcada (funciona em qualquer navegador) ----------

function marcarOpcoes() {
  document.querySelectorAll('.opcoes input[type="radio"]').forEach(r => {
    r.closest('label')?.classList.toggle('marcado', r.checked);
  });
}

// ---------- Eventos ----------

document.addEventListener('submit', e => {
  if (e.target.id === 'form-gasto') { e.preventDefault(); salvarGasto(e.target); }
  if (e.target.id === 'form-emprestimo') { e.preventDefault(); salvarEmprestimo(e.target); }
  if (e.target.id === 'form-apagar') { e.preventDefault(); salvarAPagar(e.target); }
  if (e.target.id === 'form-fixo') { e.preventDefault(); salvarFixo(e.target); }
});

document.addEventListener('change', e => {
  const form = e.target.closest('#form-gasto');
  if (form) atualizarCamposCondicionais(form);

  const formFixo = e.target.closest('#form-fixo');
  if (formFixo) {
    formFixo.querySelector('.novo-lugar').hidden = formFixo.querySelector('select[name="lugar"]').value !== '__novo__';
  }
});

document.addEventListener('click', e => {
  const nav = e.target.closest('.barra button');
  if (nav) {
    editandoId = null;
    return mostrarPagina(nav.dataset.page);
  }

  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const acao = btn.dataset.action;
  const id = btn.dataset.id;

  if (acao === 'enviar-resumo') {
    return enviarResumoWhatsApp(document.getElementById('mes-resumo')?.value || mesAtual());
  }

  if (acao === 'apagar-mes') {
    return apagarMes(document.getElementById('mes-resumo')?.value || mesAtual());
  }

  if (acao === 'alternar-tema') {
    return alternarTema();
  }

  if (acao === 'cancelar-edicao') {
    editandoId = null;
    return mostrarPagina('gastos');
  }

  if (acao === 'cadastrar-lugar') {
    const nome = btn.dataset.valor;
    if (!state.lugares.includes(nome)) state.lugares.push(nome);
    salvar();
    toast(`"${nome}" cadastrado como lugar.`);
    return renderNovo();
  }

  if (acao === 'editar') {
    editandoId = id;
    return mostrarPagina('novo');
  }

  if (acao === 'apagar') {
    if (!confirm('Apagar este gasto?')) return;
    state.gastos = state.gastos.filter(g => g.id !== id);
    salvar();
    toast('Gasto apagado.');
    return renderGastos();
  }

  if (acao === 'ja-pagou') {
    state.gastos = state.gastos.map(g => g.id === id ? { ...g, jaPagou: true } : g);
    salvar();
    toast('Marcado como pago.');
    return renderGastos();
  }

  if (acao === 'toggle-devolvido') {
    state.emprestimos = state.emprestimos.map(x => x.id === id ? { ...x, devolvido: !x.devolvido } : x);
    salvar();
    return renderEmprestimos();
  }

  if (acao === 'encerrar-fixo') {
    state.fixos = state.fixos.map(f => f.id === id ? { ...f, fim: mesAtual() } : f);
    salvar();
    toast('Fixo encerrado. A última cobrança é neste mês.');
    return renderFixos();
  }

  if (acao === 'reativar-fixo') {
    state.fixos = state.fixos.map(f => f.id === id ? { ...f, fim: null } : f);
    salvar();
    return renderFixos();
  }

  if (acao === 'apagar-fixo') {
    if (!confirm('Apagar este gasto fixo? Os meses anteriores também deixam de mostrá-lo.')) return;
    state.fixos = state.fixos.filter(f => f.id !== id);
    salvar();
    toast('Gasto fixo apagado.');
    return renderFixos();
  }

  if (acao === 'toggle-pagar') {
    // Ao marcar como pago, a dívida entra no resumo do mês de hoje (data do pagamento)
    state.aPagar = state.aPagar.map(x => x.id === id
      ? { ...x, pago: !x.pago, dataPagamento: !x.pago ? hojeISO() : null }
      : x);
    salvar();
    return renderAPagar();
  }

  if (acao === 'apagar-pagar') {
    if (!confirm('Apagar este registro?')) return;
    state.aPagar = state.aPagar.filter(x => x.id !== id);
    salvar();
    toast('Registro apagado.');
    return renderAPagar();
  }

  if (acao === 'apagar-emprestimo') {
    if (!confirm('Apagar este registro de A receber?')) return;
    state.emprestimos = state.emprestimos.filter(x => x.id !== id);
    salvar();
    toast('Registro apagado.');
    return renderEmprestimos();
  }
});

// ---------- Início ----------

aplicarTema(temaAtual());
mostrarPagina('novo');

// Atualiza o destaque ao escolher uma opção e sempre que uma tela é redesenhada
document.addEventListener('change', marcarOpcoes);
new MutationObserver(marcarOpcoes).observe(document.querySelector('main'), { childList: true, subtree: true });
marcarOpcoes();

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
