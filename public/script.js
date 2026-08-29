/* ==========================================================================
   PayNow — script principal
   Protótipo de frontend (Sprint 1). 
   Atualizado: Busca de saldo dinâmico e salvamento no DynamoDB.

   Índice:
   1. Estado da aplicação
   2. Utilitários (formatação, máscaras)
   3. Validações (CPF, cartão/Luhn, validade, boleto/módulo 10)
   4. Renderização das telas
   5. Sistema de modal
   6. Fluxos (Pix, transferência, boleto, cartões, depósito)
   7. Eventos e inicialização
   ========================================================================== */

/* ============ 1. ESTADO ============ */

const hoje = new Date();
const diasAtras = (n) => new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - n, 10, 30).toISOString();

const state = {
  usuarioAtual: 'u1',
  saldoVisivel: true,
  filtro: 'all',
  busca: '',
  usuarios: {
    u1: {
      id: 'u1',
      nome: 'Ana Beatriz Ramos',
      primeiroNome: 'Ana',
      iniciais: 'AR',
      conta: '184552-7',
      cpf: '391.402.318-01',
      email: 'ana.ramos@paynow.com.br',
      celular: '(11) 98812-4407',
      saldo: 0, // Começa zerado até o backend responder
      limiteCredito: 4500,
      chaves: [
        { tipo: 'CPF', valor: '391.402.318-01' },
        { tipo: 'E-mail', valor: 'ana.ramos@paynow.com.br' },
        { tipo: 'Celular', valor: '(11) 98812-4407' }
      ],
      cartoes: [
        { id: 'c1', nome: 'PayNow Gold', bandeira: 'Visa', final: '6853', tipo: 'Crédito e débito', validade: '09/29', estilo: 'gold' },
        { id: 'c2', nome: 'PayNow Virtual', bandeira: 'Mastercard', final: '1473', tipo: 'Crédito', validade: '03/28', estilo: 'dark' }
      ]
    },
    u2: {
      id: 'u2',
      nome: 'Lucas Ferreira Dias',
      primeiroNome: 'Lucas',
      iniciais: 'LF',
      conta: '207914-3',
      cpf: '527.863.491-09',
      email: 'lucas.dias@paynow.com.br',
      celular: '(11) 99164-2038',
      saldo: 0, // Começa zerado até o backend responder
      limiteCredito: 3000,
      chaves: [
        { tipo: 'Celular', valor: '(11) 99164-2038' },
        { tipo: 'Aleatória', valor: 'b7f2c1a9-40de-4c88-9b31-7ea5d0c62f14' }
      ],
      cartoes: [
        { id: 'c3', nome: 'PayNow Clássico', bandeira: 'Visa', final: '5170', tipo: 'Crédito e débito', validade: '11/27', estilo: 'dark' }
      ]
    }
  },
  // type: 'in' | 'out' · metodo: 'pix' | 'boleto' | 'credito' | 'debito' | 'transferencia'
  transacoes: [
    { id: 't1', user: 'u1', type: 'in', metodo: 'pix', titulo: 'Salário — Zitec Tecnologia', desc: 'Pix recebido', valor: 3200, data: diasAtras(2) },
    { id: 't2', user: 'u1', type: 'out', metodo: 'debito', titulo: 'Mercado São Jorge', desc: 'Cartão de débito', valor: 187.4, data: diasAtras(2) },
    { id: 't3', user: 'u1', type: 'out', metodo: 'pix', titulo: 'Lucas Ferreira Dias', desc: 'Pix enviado · rachar conta', valor: 65, data: diasAtras(3) },
    { id: 't4', user: 'u1', type: 'out', metodo: 'boleto', titulo: 'Enel Distribuição SP', desc: 'Boleto pago', valor: 143.29, data: diasAtras(4) },
    { id: 't5', user: 'u1', type: 'out', metodo: 'credito', titulo: 'Livraria Cultura', desc: 'Crédito · 3x de R$ 39,90', valor: 119.7, data: diasAtras(5), parcelas: 3 },
    { id: 't6', user: 'u1', type: 'in', metodo: 'pix', titulo: 'Marina Costa', desc: 'Pix recebido', valor: 120, data: diasAtras(7) },
    { id: 't7', user: 'u1', type: 'out', metodo: 'credito', titulo: 'Assinatura streaming', desc: 'Crédito · à vista', valor: 39.9, data: diasAtras(8) },
    { id: 't8', user: 'u1', type: 'out', metodo: 'debito', titulo: 'Posto Ipiranga', desc: 'Cartão de débito', valor: 210, data: diasAtras(11) },

    { id: 't9', user: 'u2', type: 'in', metodo: 'pix', titulo: 'Ana Beatriz Ramos', desc: 'Pix recebido · rachar conta', valor: 65, data: diasAtras(3) },
    { id: 't10', user: 'u2', type: 'in', metodo: 'transferencia', titulo: 'Pagamento freelance', desc: 'TED recebida', valor: 1800, data: diasAtras(6) },
    { id: 't11', user: 'u2', type: 'out', metodo: 'boleto', titulo: 'Faculdade Anhanguera', desc: 'Boleto pago', valor: 689.9, data: diasAtras(6) },
    { id: 't12', user: 'u2', type: 'out', metodo: 'credito', titulo: 'Kabum Informática', desc: 'Crédito · 6x de R$ 94,90', valor: 569.4, data: diasAtras(9), parcelas: 6 },
    { id: 't13', user: 'u2', type: 'out', metodo: 'pix', titulo: 'Padaria do Bairro', desc: 'Pix enviado', valor: 28.5, data: diasAtras(10) }
  ],
  boletos: []
};

const usuario = () => state.usuarios[state.usuarioAtual];
const outroUsuario = () => state.usuarios[state.usuarioAtual === 'u1' ? 'u2' : 'u1'];

/* ============ 2. UTILITÁRIOS ============ */

const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

const dinheiro = (v) =>
  Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const soDigitos = (s) => String(s || '').replace(/\D/g, '');

function dataCurta(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '');
}

function grupoDia(iso) {
  const d = new Date(iso);
  const base = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const alvo = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dif = Math.round((base - alvo) / 86400000);
  if (dif === 0) return 'Hoje';
  if (dif === 1) return 'Ontem';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' });
}

function icone(nome, classe = 'ico') {
  return `<svg class="${classe}" aria-hidden="true"><use href="#i-${nome}"></use></svg>`;
}

function toast(msg, erro = false) {
  const el = document.createElement('div');
  el.className = 'toast' + (erro ? ' is-error' : '');
  el.innerHTML = icone(erro ? 'close' : 'check', 'ico ico--xs') + `<span>${msg}</span>`;
  $('#toasts').appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity .3s';
    setTimeout(() => el.remove(), 300);
  }, 3200);
}

function copiar(texto) {
  navigator.clipboard?.writeText(texto)
    .then(() => toast('Código copiado'))
    .catch(() => toast('Não foi possível copiar. Selecione o código manualmente.', true));
}

/* --- máscaras --- */
const mascaras = {
  moeda(v) {
    const n = soDigitos(v).slice(0, 11);
    if (!n) return '';
    return (Number(n) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  },
  cpf(v) {
    const n = soDigitos(v).slice(0, 11);
    return n.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  },
  celular(v) {
    const n = soDigitos(v).slice(0, 11);
    if (n.length <= 10) return n.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{4})(\d)/, '$1-$2');
    return n.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{5})(\d)/, '$1-$2');
  },
  cartao(v) {
    return soDigitos(v).slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ');
  },
  validade(v) {
    const n = soDigitos(v).slice(0, 4);
    return n.length > 2 ? n.slice(0, 2) + '/' + n.slice(2) : n;
  },
  boleto(v) {
    const n = soDigitos(v).slice(0, 47);
    return n
      .replace(/^(\d{5})(\d)/, '$1.$2')
      .replace(/^(\d{5})\.(\d{5})(\d)/, '$1.$2 $3')
      .replace(/^(\d{5})\.(\d{5}) (\d{5})(\d)/, '$1.$2 $3.$4')
      .replace(/^(\d{5})\.(\d{5}) (\d{5})\.(\d{6})(\d)/, '$1.$2 $3.$4 $5')
      .replace(/^(\d{5})\.(\d{5}) (\d{5})\.(\d{6}) (\d{5})(\d)/, '$1.$2 $3.$4 $5.$6')
      .replace(/^(\d{5})\.(\d{5}) (\d{5})\.(\d{6}) (\d{5})\.(\d{6})(\d)/, '$1.$2 $3.$4 $5.$6 $7')
      .replace(/^(\d{5})\.(\d{5}) (\d{5})\.(\d{6}) (\d{5})\.(\d{6}) (\d{1})(\d)/, '$1.$2 $3.$4 $5.$6 $7 $8');
  }
};

function aplicarMascara(input, tipo) {
  input.addEventListener('input', () => {
    const pos = input.selectionStart === input.value.length;
    input.value = mascaras[tipo](input.value);
    if (pos) input.setSelectionRange(input.value.length, input.value.length);
    input.closest('.field')?.classList.remove('has-error');
  });
}

/* ============ 3. VALIDAÇÕES ============ */

function cpfValido(valor) {
  const c = soDigitos(valor);
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  let soma = 0;
  for (let i = 0; i < 9; i++) soma += Number(c[i]) * (10 - i);
  let d1 = 11 - (soma % 11);
  if (d1 >= 10) d1 = 0;
  if (d1 !== Number(c[9])) return false;
  soma = 0;
  for (let i = 0; i < 10; i++) soma += Number(c[i]) * (11 - i);
  let d2 = 11 - (soma % 11);
  if (d2 >= 10) d2 = 0;
  return d2 === Number(c[10]);
}

function luhnValido(numero) {
  const n = soDigitos(numero);
  if (n.length < 13 || n.length > 19) return false;
  let soma = 0;
  for (let i = 0; i < n.length; i++) {
    let d = Number(n[n.length - 1 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    soma += d;
  }
  return soma % 10 === 0;
}

function bandeiraCartao(numero) {
  const n = soDigitos(numero);
  if (/^4/.test(n)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(n)) return 'Mastercard';
  if (/^3[47]/.test(n)) return 'American Express';
  if (/^(4011|4312|5041|6362|6504)/.test(n)) return 'Elo';
  if (/^(38|60)/.test(n)) return 'Hipercard';
  return 'Cartão';
}

function validadeValida(valor) {
  const m = /^(\d{2})\/(\d{2})$/.exec(valor);
  if (!m) return false;
  const mes = Number(m[1]);
  const ano = 2000 + Number(m[2]);
  if (mes < 1 || mes > 12) return false;
  const ultimo = new Date(ano, mes, 0, 23, 59, 59);
  return ultimo >= hoje;
}

function emailValido(v) {
  return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(String(v).trim());
}

function celularValido(v) {
  const n = soDigitos(v);
  return n.length === 11 && n[2] === '9';
}

function chaveAleatoriaValida(v) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v).trim());
}

function modulo10(bloco) {
  let soma = 0, peso = 2;
  for (let i = bloco.length - 1; i >= 0; i--) {
    let r = Number(bloco[i]) * peso;
    if (r > 9) r = Math.floor(r / 10) + (r % 10);
    soma += r;
    peso = peso === 2 ? 1 : 2;
  }
  const resto = soma % 10;
  return resto === 0 ? 0 : 10 - resto;
}

function lerBoleto(linha) {
  const n = soDigitos(linha);
  if (n.length !== 47) return { ok: false, erro: 'A linha digitável precisa ter 47 dígitos.' };

  const campos = [
    { corpo: n.slice(0, 9), dv: Number(n[9]) },
    { corpo: n.slice(10, 20), dv: Number(n[20]) },
    { corpo: n.slice(21, 31), dv: Number(n[31]) }
  ];
  for (let i = 0; i < campos.length; i++) {
    if (modulo10(campos[i].corpo) !== campos[i].dv) {
      return { ok: false, erro: `Dígito verificador do campo ${i + 1} não confere.` };
    }
  }

  const valor = Number(n.slice(37, 47)) / 100;
  if (valor <= 0) return { ok: false, erro: 'Este boleto não tem valor definido.' };

  const banco = n.slice(0, 3);
  const bancos = { '001': 'Banco do Brasil', '033': 'Santander', '104': 'Caixa Econômica', '237': 'Bradesco', '341': 'Itaú Unibanco', '260': 'Nu Pagamentos', '077': 'Banco Inter', '999': 'PayNow S.A.' };

  const fator = Number(n.slice(33, 37));
  let vencimento = null;
  if (fator > 0) {
    const base = new Date(1997, 9, 7);
    let dias = fator;
    vencimento = new Date(base.getTime() + dias * 86400000);
    const limite = new Date(hoje.getTime() - 365 * 86400000);
    while (vencimento < limite) {
      dias += 9000;
      vencimento = new Date(base.getTime() + dias * 86400000);
    }
  }

  return { ok: true, valor, banco: bancos[banco] || `Banco ${banco}`, vencimento };
}

function gerarLinhaBoleto(valorReais, diasParaVencer = 5) {
  const centavos = String(Math.round(valorReais * 100)).padStart(10, '0');
  const base = new Date(1997, 9, 7);
  const venc = new Date(hoje.getTime() + diasParaVencer * 86400000);

  let dias = Math.round((venc - base) / 86400000);
  if (dias > 9999) dias = ((dias - 1000) % 9000) + 1000;
  const fator = String(dias).padStart(4, '0');

  const banco = '999', moeda = '9';
  const livre = '4571300253817002649100000';
  const c1 = banco + moeda + livre.slice(0, 5);
  const c2 = livre.slice(5, 15);
  const c3 = livre.slice(15, 25);
  const dvGeral = '4';

  return c1 + modulo10(c1) + c2 + modulo10(c2) + c3 + modulo10(c3) + dvGeral + fator + centavos;
}

/* ============ 4. RENDERIZAÇÃO ============ */

function transacoesDoUsuario() {
  return state.transacoes
    .filter((t) => t.user === state.usuarioAtual)
    .sort((a, b) => new Date(b.data) - new Date(a.data));
}

function lancamentosFatura() {
  return transacoesDoUsuario().filter((t) => t.metodo === 'credito' && t.type === 'out' && !t.faturado);
}

function faturaAtual() {
  return lancamentosFatura().reduce((s, t) => s + t.valor, 0);
}

function renderTopo() {
  const u = usuario();
  const partes = u.nome.split(' ');
  $('#chipName').textContent = partes[0] + ' ' + partes[partes.length - 1];
  $('#chipAvatar').textContent = u.iniciais;
  $('#homeAvatar').textContent = u.iniciais;
  $('#t-home').textContent = u.primeiroNome;
  $('#acctNumber').textContent = u.conta;

  const h = new Date().getHours();
  $('#greetHi').textContent = h < 12 ? 'Bom dia,' : h < 18 ? 'Boa tarde,' : 'Boa noite,';
}

function renderSaldo() {
  $('#balanceValue').textContent = dinheiro(usuario().saldo);
  document.body.classList.toggle('is-hidden-balance', !state.saldoVisivel);
  const btn = $('#eyeBtn');
  btn.setAttribute('aria-pressed', String(!state.saldoVisivel));
  btn.setAttribute('aria-label', state.saldoVisivel ? 'Esconder saldo' : 'Mostrar saldo');
}

function renderFatura() {
  const u = usuario();
  const fatura = faturaAtual();
  const disponivel = Math.max(0, u.limiteCredito - fatura);
  const pct = u.limiteCredito ? Math.min(100, (fatura / u.limiteCredito) * 100) : 0;

  ['', '2'].forEach((sufixo) => {
    const inv = $('#ccInvoice' + sufixo);
    if (inv) inv.textContent = dinheiro(fatura);
    const av = $('#ccAvailable' + sufixo);
    if (av) av.textContent = dinheiro(disponivel);
    const lim = $('#ccLimit' + sufixo);
    if (lim) lim.textContent = dinheiro(u.limiteCredito);
    const fill = $('#ccMeterFill' + sufixo);
    if (fill) fill.style.width = pct + '%';
  });
}

function itemTransacao(t) {
  const entrada = t.type === 'in';
  const sinal = entrada ? '+ ' : '− ';
  return `
    <li class="tx">
      <span class="tx__ico ${entrada ? 'is-in' : 'is-out'}">${icone(entrada ? 'down' : 'up', 'ico ico--xs')}</span>
      <div class="tx__body">
        <p class="tx__title">${t.titulo}</p>
        <p class="tx__meta">${t.desc} · ${dataCurta(t.data)}</p>
      </div>
      <span class="tx__amt ${entrada ? 'is-pos' : ''}" data-sensitive>${sinal}${dinheiro(t.valor)}</span>
    </li>`;
}

function vazio(titulo, texto) {
  return `<li class="empty"><b>${titulo}</b>${texto}</li>`;
}

function renderRecentes() {
  const lista = transacoesDoUsuario().slice(0, 6);
  $('#recentList').innerHTML = lista.length
    ? lista.map(itemTransacao).join('')
    : vazio('Nenhum lançamento ainda', 'Suas movimentações aparecem aqui.');
}

function renderExtrato() {
  const termo = state.busca.trim().toLowerCase();
  let lista = transacoesDoUsuario();

  if (state.filtro === 'in' || state.filtro === 'out') lista = lista.filter((t) => t.type === state.filtro);
  else if (state.filtro !== 'all') lista = lista.filter((t) => t.metodo === state.filtro);

  if (termo) lista = lista.filter((t) => (t.titulo + ' ' + t.desc).toLowerCase().includes(termo));

  const entradas = lista.filter((t) => t.type === 'in').reduce((s, t) => s + t.valor, 0);
  const saidas = lista.filter((t) => t.type === 'out').reduce((s, t) => s + t.valor, 0);
  $('#sumIn').textContent = dinheiro(entradas);
  $('#sumOut').textContent = dinheiro(saidas);
  $('#sumCount').textContent = lista.length;

  if (!lista.length) {
    $('#fullList').innerHTML = vazio('Nada encontrado', 'Tente outro filtro ou outro termo de busca.');
    return;
  }

  let html = '', grupoAtual = '';
  lista.forEach((t) => {
    const g = grupoDia(t.data);
    if (g !== grupoAtual) {
      grupoAtual = g;
      html += `<li class="daygroup">${g}</li>`;
    }
    html += itemTransacao(t);
  });
  $('#fullList').innerHTML = html;
}

function renderCartoes() {
  const u = usuario();
  $('#cardCarousel').innerHTML = u.cartoes.map((c) => `
    <article class="creditcard ${c.estilo === 'gold' ? 'creditcard--gold' : ''}">
      <span class="creditcard__type">${c.tipo}</span>
      <div class="creditcard__top">
        <div>
          <p class="creditcard__brand">PayNow</p>
          <p class="creditcard__flag">${c.nome}</p>
        </div>
      </div>
      <div class="creditcard__chip"></div>
      <p class="creditcard__num">•••• •••• •••• ${c.final}</p>
      <div class="creditcard__row">
        <div><span>Titular</span><b>${u.nome.toUpperCase()}</b></div>
        <div><span>Validade</span><b>${c.validade}</b></div>
        <div><span>&nbsp;</span><b>${c.bandeira}</b></div>
      </div>
    </article>`).join('');

  const lancamentos = lancamentosFatura();
  $('#ccList').innerHTML = lancamentos.length
    ? lancamentos.map(itemTransacao).join('')
    : vazio('Fatura zerada', 'Nenhuma compra no crédito neste período.');
}

function renderChaves() {
  const u = usuario();
  $('#keyList').innerHTML = u.chaves.map((k) => `
    <li class="keyitem">
      <span class="keyitem__ico">${icone('key', 'ico ico--xs')}</span>
      <div class="keyitem__body">
        <p class="keyitem__type">${k.tipo}</p>
        <p class="keyitem__val">${k.valor}</p>
      </div>
      <button class="iconbtn" type="button" data-copiar="${k.valor}" aria-label="Copiar chave">${icone('copy', 'ico ico--xs')}</button>
    </li>`).join('') || vazio('Nenhuma chave cadastrada', 'Cadastre uma chave para receber por Pix.');
}

function renderContatos() {
  const o = outroUsuario();
  $('#contactList').innerHTML = `
    <li>
      <button class="contact" type="button" data-action="transferir">
        <span class="contact__av">${o.iniciais}</span>
        <div class="contact__body">
          <p class="contact__name">${o.nome}</p>
          <p class="contact__key">Conta PayNow · Ag. 0001 · ${o.conta}</p>
        </div>
        ${icone('chevron', 'ico ico--xs')}
      </button>
    </li>`;
}

function renderBoletos() {
  $('#boletoList').innerHTML = state.boletos.filter((b) => b.user === state.usuarioAtual).length
    ? state.boletos.filter((b) => b.user === state.usuarioAtual).map((b) => `
      <li class="tx">
        <span class="tx__ico is-out">${icone('barcode', 'ico ico--xs')}</span>
        <div class="tx__body">
          <p class="tx__title">Boleto de depósito</p>
          <p class="tx__meta">${b.pago ? 'Compensado' : 'Aguardando pagamento'} · vence ${b.vencimento}</p>
        </div>
        <span class="tx__amt" data-sensitive>${dinheiro(b.valor)}</span>
      </li>`).join('')
    : vazio('Nenhum boleto gerado', 'Gere um boleto para adicionar saldo à conta.');
}

function renderTudo() {
  renderTopo();
  renderSaldo();
  renderFatura();
  renderRecentes();
  renderExtrato();
  renderCartoes();
  renderChaves();
  renderContatos();
  renderBoletos();
}

/* ============ 5. MODAL ============ */

const modal = {
  el: null,
  pilha: [],

  abrir(titulo, html, aoRenderizar) {
    this.pilha = [];
    this.el = $('#modal');
    this.el.hidden = false;
    document.body.style.overflow = 'hidden';
    this.mostrar(titulo, html, aoRenderizar);
  },

  mostrar(titulo, html, aoRenderizar) {
    this.pilha.push({ titulo, html, aoRenderizar });
    this._pintar();
  },

  voltar() {
    if (this.pilha.length <= 1) return this.fechar();
    this.pilha.pop();
    this._pintar();
  },

  _pintar() {
    const passo = this.pilha[this.pilha.length - 1];
    $('#modalTitle').textContent = passo.titulo;
    $('#modalBody').innerHTML = passo.html;
    $('#modalBack').hidden = this.pilha.length <= 1;
    $('#modalBody').scrollTop = 0;
    passo.aoRenderizar?.($('#modalBody'));
    const primeiro = $('#modalBody input:not([readonly]), #modalBody select');
    if (primeiro && window.innerWidth >= 768) primeiro.focus();
  },

  fechar() {
    if (!this.el) return;
    this.el.hidden = true;
    this.pilha = [];
    document.body.style.overflow = '';
  }
};

/* ============ 6. FLUXOS ============ */

function campoValor(label = 'Quanto você quer transferir?') {
  const u = usuario();
  return `
    <div class="amountbox">
      <p class="amountbox__label">${label}</p>
      <input class="amountbox__input" id="fValor" inputmode="decimal" placeholder="R$ 0,00" autocomplete="off">
      <p class="amountbox__hint">Saldo disponível: ${dinheiro(u.saldo)}</p>
    </div>
    <p class="field__error" id="erroValor" style="text-align:center">Informe um valor válido.</p>`;
}

function seletorMetodo(valor) {
  const u = usuario();
  const disponivel = Math.max(0, u.limiteCredito - faturaAtual());
  return `
    <p class="field__label">Como você quer pagar?</p>
    <div class="options" id="metodos">
      <button class="option is-active" type="button" data-metodo="saldo" ${u.saldo < valor ? 'disabled' : ''}>
        <span class="option__ico">${icone('wallet', 'ico ico--xs')}</span>
        <span class="option__body"><strong>Saldo em conta</strong><small>${dinheiro(u.saldo)} disponível</small></span>
      </button>
      <button class="option" type="button" data-metodo="debito" ${u.saldo < valor ? 'disabled' : ''}>
        <span class="option__ico">${icone('card', 'ico ico--xs')}</span>
        <span class="option__body"><strong>Cartão de débito</strong><small>Desconta do saldo na hora</small></span>
      </button>
      <button class="option" type="button" data-metodo="credito" ${disponivel < valor ? 'disabled' : ''}>
        <span class="option__ico">${icone('card', 'ico ico--xs')}</span>
        <span class="option__body"><strong>Cartão de crédito</strong><small>${dinheiro(disponivel)} de limite disponível</small></span>
      </button>
    </div>
    <div class="field" id="boxParcelas" style="display:none;margin-top:12px">
      <label class="field__label" for="fParcelas">Parcelamento</label>
      <select class="field__input" id="fParcelas"></select>
    </div>`;
}

function preencherParcelas(box, valor) {
  const select = $('#fParcelas', box);
  if (!select) return;
  const anterior = select.value;
  select.innerHTML = '';
  for (let i = 1; i <= 12; i++) {
    const parcela = valor / i;
    if (i > 1 && parcela < 5) break;
    const complemento = i === 1 ? ' à vista' : (i > 6 ? ' · com juros de 1,99% a.m.' : ' · sem juros');
    select.innerHTML += `<option value="${i}">${i}x de ${dinheiro(parcela)}${complemento}</option>`;
  }
  if (anterior && select.querySelector(`option[value="${anterior}"]`)) select.value = anterior;
}

function ligarSeletorMetodo(box, valor) {
  const boxParcelas = $('#boxParcelas', box);
  preencherParcelas(box, valor);

  $$('#metodos .option', box).forEach((op) => {
    op.addEventListener('click', () => {
      $$('#metodos .option', box).forEach((o) => o.classList.remove('is-active'));
      op.classList.add('is-active');
      boxParcelas.style.display = op.dataset.metodo === 'credito' ? 'block' : 'none';
    });
  });
}

function metodoEscolhido(box) {
  const ativo = $('#metodos .option.is-active', box);
  const metodo = ativo ? ativo.dataset.metodo : 'saldo';
  const parcelas = metodo === 'credito' ? Number($('#fParcelas', box).value || 1) : 1;
  return { metodo, parcelas };
}

function lerValor(box) {
  const raw = soDigitos($('#fValor', box).value);
  return Number(raw) / 100;
}

function debitar(valor, metodo, parcelas, origem = 'pix') {
  const u = usuario();

  if (metodo === 'credito') {
    const disponivel = u.limiteCredito - faturaAtual();
    if (valor > disponivel) return { ok: false, erro: 'Limite de crédito insuficiente.' };
    return {
      ok: true,
      metodoTx: 'credito',
      desc: parcelas > 1 ? `Crédito · ${parcelas}x de ${dinheiro(valor / parcelas)}` : 'Crédito · à vista'
    };
  }

  if (valor > u.saldo) return { ok: false, erro: 'Saldo insuficiente para esta operação.' };
  u.saldo -= valor;

  if (metodo === 'debito') return { ok: true, metodoTx: 'debito', desc: 'Cartão de débito' };

  const rotulos = {
    pix: { metodoTx: 'pix', desc: 'Pix enviado' },
    transferencia: { metodoTx: 'transferencia', desc: 'Transferência enviada' },
    boleto: { metodoTx: 'boleto', desc: 'Boleto pago' },
    compra: { metodoTx: 'debito', desc: 'Débito em conta' }
  };
  return Object.assign({ ok: true }, rotulos[origem] || rotulos.pix);
}

// ==============================================================================
// FUNÇÃO REGISTRAR: SALVA A TRANSAÇÃO NO BACKEND
// ==============================================================================
async function registrar(tx) {
  const novaTx = Object.assign({ id: 'tx' + Date.now() + Math.random().toString(16).slice(2, 6) }, tx);
  state.transacoes.unshift(novaTx);

  try {
    const resposta = await fetch('/api/transacoes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(novaTx)
    });

    if (!resposta.ok) {
      console.error("Falha ao salvar no servidor.");
      toast("A transação ocorreu, mas não foi salva no banco.", true);
    }
  } catch (erro) {
    console.error("Erro de conexão:", erro);
  }
}

function telaComprovante({ titulo, valor, linhas }) {
  const agora = new Date();
  return `
    <div class="receipt">
      <div class="receipt__badge">${icone('check')}</div>
      <p class="receipt__title">${titulo}</p>
      <p class="receipt__amount">${dinheiro(valor)}</p>
    </div>
    <div class="review">
      ${linhas.map((l) => `<div class="review__row"><span>${l[0]}</span><b>${l[1]}</b></div>`).join('')}
      <div class="review__row"><span>Data e hora</span><b>${agora.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</b></div>
      <div class="review__row"><span>ID da transação</span><b>${Math.random().toString(36).slice(2, 10).toUpperCase()}</b></div>
    </div>
    <div class="stack">
      <button class="btn btn--primary btn--block" data-close type="button">Concluir</button>
    </div>`;
}

const TIPOS_CHAVE = [
  { id: 'cpf', rotulo: 'CPF', dica: '000.000.000-00', mascara: 'cpf', valida: cpfValido, erro: 'CPF inválido. Confira os dígitos.' },
  { id: 'celular', rotulo: 'Celular', dica: '(11) 90000-0000', mascara: 'celular', valida: celularValido, erro: 'Informe um celular válido com DDD.' },
  { id: 'email', rotulo: 'E-mail', dica: 'nome@email.com', mascara: null, valida: emailValido, erro: 'E-mail inválido.' },
  { id: 'aleatoria', rotulo: 'Aleatória', dica: '00000000-0000-0000-0000-000000000000', mascara: null, valida: chaveAleatoriaValida, erro: 'Chave aleatória inválida (formato UUID).' }
];

function fluxoPixEnviar() {
  const html = `
    <p class="field__label">Tipo de chave</p>
    <div class="options" id="tiposChave">
      ${TIPOS_CHAVE.map((t, i) => `
        <button class="option ${i === 0 ? 'is-active' : ''}" type="button" data-tipo="${t.id}">
          <span class="option__ico">${icone('key', 'ico ico--xs')}</span>
          <span class="option__body"><strong>${t.rotulo}</strong><small>${t.dica}</small></span>
        </button>`).join('')}
    </div>
    <div class="field" style="margin-top:16px">
      <label class="field__label" for="fChave">Chave do recebedor</label>
      <input class="field__input" id="fChave" placeholder="000.000.000-00" autocomplete="off">
      <p class="field__hint" id="dicaChave">Digite a chave de quem vai receber.</p>
      <p class="field__error" id="erroChave">Chave inválida.</p>
    </div>
    <div class="note">${icone('shield', 'ico ico--xs')}<span>Para testar, use uma chave de <b>${outroUsuario().primeiroNome}</b>: ${outroUsuario().chaves[0].valor}</span></div>
    <div class="stack">
      <button class="btn btn--primary btn--block" id="btnContinuar" type="button">Continuar</button>
    </div>`;

  modal.abrir('Pagar com Pix', html, (box) => {
    let tipo = TIPOS_CHAVE[0];
    const input = $('#fChave', box);

    const aplicar = () => {
      input.value = '';
      input.placeholder = tipo.dica;
      $('#dicaChave', box).textContent = `Formato esperado: ${tipo.dica}`;
      input.closest('.field').classList.remove('has-error');
    };

    $$('#tiposChave .option', box).forEach((op) => {
      op.addEventListener('click', () => {
        $$('#tiposChave .option', box).forEach((o) => o.classList.remove('is-active'));
        op.classList.add('is-active');
        tipo = TIPOS_CHAVE.find((t) => t.id === op.dataset.tipo);
        aplicar();
      });
    });

    input.addEventListener('input', () => {
      if (tipo.mascara) input.value = mascaras[tipo.mascara](input.value);
      input.closest('.field').classList.remove('has-error');
    });

    $('#btnContinuar', box).addEventListener('click', () => {
      const valor = input.value.trim();
      const campo = input.closest('.field');
      if (!tipo.valida(valor)) {
        $('#erroChave', box).textContent = tipo.erro;
        campo.classList.add('has-error');
        return;
      }
      const chaveNormal = soDigitos(valor) || valor.toLowerCase();
      const destino = Object.values(state.usuarios).find((u) =>
        u.id !== state.usuarioAtual &&
        u.chaves.some((k) => (soDigitos(k.valor) || k.valor.toLowerCase()) === chaveNormal)
      );
      passoValor(destino ? { nome: destino.nome, id: destino.id } : { nome: 'Recebedor externo', id: null }, valor, 'pix');
    });
  });
}

function fluxoTransferir() {
  const o = outroUsuario();
  passoValor({ nome: o.nome, id: o.id }, `Conta PayNow · Ag. 0001 · ${o.conta}`, 'transferencia', true);
}

function passoValor(destino, chave, origem, novo = false) {
  const html = `
    <div class="review" style="margin-bottom:18px">
      <div class="review__row"><span>Para</span><b>${destino.nome}</b></div>
      <div class="review__row"><span>${origem === 'pix' ? 'Chave Pix' : 'Conta'}</span><b>${chave}</b></div>
      ${destino.id ? `<div class="review__row"><span>Instituição</span><b>PayNow S.A.</b></div>` : ''}
    </div>
    ${campoValor()}
    <div class="field" style="margin-top:8px">
      <label class="field__label" for="fDesc">Mensagem (opcional)</label>
      <input class="field__input" id="fDesc" placeholder="Ex.: aluguel, presente, rachar conta" maxlength="40">
    </div>
    ${seletorMetodo(0)}
    <div class="stack">
      <button class="btn btn--primary btn--block" id="btnRevisar" type="button">Revisar transferência</button>
    </div>`;

  const render = (box) => {
    const inputValor = $('#fValor', box);
    aplicarMascara(inputValor, 'moeda');
    inputValor.addEventListener('input', () => atualizarMetodos(box, lerValor(box)));
    ligarSeletorMetodo(box, 1);

    $('#btnRevisar', box).addEventListener('click', () => {
      const valor = lerValor(box);
      const erro = $('#erroValor', box);

      if (!valor || valor < 0.01) {
        erro.textContent = 'Informe um valor válido.';
        erro.style.display = 'block';
        return;
      }
      if (!$('#metodos .option:not([disabled])', box)) {
        const u = usuario();
        const limite = Math.max(0, u.limiteCredito - faturaAtual());
        erro.textContent = `Valor acima do disponível. Você tem ${dinheiro(u.saldo)} em conta e ${dinheiro(limite)} de limite no crédito.`;
        erro.style.display = 'block';
        return;
      }
      erro.style.display = 'none';

      const { metodo, parcelas } = metodoEscolhido(box);
      passoRevisao({ destino, chave, origem, valor, parcelas, metodo, msg: $('#fDesc', box).value.trim() });
    });
  };

  if (novo) modal.abrir('Transferir', html, render);
  else modal.mostrar('Valor da transferência', html, render);
}

function atualizarMetodos(box, valor) {
  const u = usuario();
  const disponivel = u.limiteCredito - faturaAtual();
  $$('#metodos .option', box).forEach((op) => {
    const m = op.dataset.metodo;
    const cabe = m === 'credito' ? valor <= disponivel : valor <= u.saldo;
    op.disabled = !cabe && valor > 0;
    if (op.disabled) op.classList.remove('is-active');
  });
  if (!$('#metodos .option.is-active', box)) {
    const primeiro = $('#metodos .option:not([disabled])', box);
    primeiro?.classList.add('is-active');
  }
  const ativo = $('#metodos .option.is-active', box);
  $('#boxParcelas', box).style.display = ativo?.dataset.metodo === 'credito' ? 'block' : 'none';
  preencherParcelas(box, valor || 1);
}

function passoRevisao(dados) {
  const nomeMetodo = { saldo: 'Saldo em conta', debito: 'Cartão de débito', credito: 'Cartão de crédito' }[dados.metodo];
  const html = `
    <div class="review">
      <div class="review__row"><span>Para</span><b>${dados.destino.nome}</b></div>
      <div class="review__row"><span>${dados.origem === 'pix' ? 'Chave Pix' : 'Conta'}</span><b>${dados.chave}</b></div>
      <div class="review__row"><span>Forma de pagamento</span><b>${nomeMetodo}</b></div>
      ${dados.metodo === 'credito' && dados.parcelas > 1 ? `<div class="review__row"><span>Parcelamento</span><b>${dados.parcelas}x de ${dinheiro(dados.valor / dados.parcelas)}</b></div>` : ''}
      ${dados.msg ? `<div class="review__row"><span>Mensagem</span><b>${dados.msg}</b></div>` : ''}
      <div class="review__row review__total"><span>Valor total</span><b>${dinheiro(dados.valor)}</b></div>
    </div>
    <div class="note">${icone('shield', 'ico ico--xs')}<span>Confira os dados antes de confirmar. Transferências por Pix são concluídas em segundos e não podem ser desfeitas.</span></div>
    <div class="stack">
      <button class="btn btn--primary btn--block" id="btnConfirmar" type="button">Confirmar e ${dados.origem === 'pix' ? 'pagar' : 'transferir'}</button>
      <button class="btn btn--ghost btn--block" id="btnVoltar" type="button">Voltar e corrigir</button>
    </div>`;

  modal.mostrar('Revisar e confirmar', html, (box) => {
    $('#btnVoltar', box).addEventListener('click', () => modal.voltar());
    $('#btnConfirmar', box).addEventListener('click', () => {
      const r = debitar(dados.valor, dados.metodo, dados.parcelas, dados.origem);
      if (!r.ok) return toast(r.erro, true);

      registrar({
        user: state.usuarioAtual,
        type: 'out',
        metodo: r.metodoTx,
        titulo: dados.destino.nome,
        desc: dados.msg ? `${r.desc} · ${dados.msg}` : r.desc,
        valor: dados.valor,
        data: new Date().toISOString(),
        parcelas: dados.parcelas
      });

      if (dados.destino.id) {
        state.usuarios[dados.destino.id].saldo += dados.valor;
        registrar({
          user: dados.destino.id,
          type: 'in',
          metodo: dados.origem === 'pix' ? 'pix' : 'transferencia',
          titulo: usuario().nome,
          desc: dados.msg ? `${dados.origem === 'pix' ? 'Pix recebido' : 'Transferência recebida'} · ${dados.msg}` : (dados.origem === 'pix' ? 'Pix recebido' : 'Transferência recebida'),
          valor: dados.valor,
          data: new Date().toISOString()
        });
      }

      renderTudo();
      modal.mostrar('Comprovante', telaComprovante({
        titulo: dados.origem === 'pix' ? 'Pix enviado' : 'Transferência concluída',
        valor: dados.valor,
        linhas: [['Para', dados.destino.nome], ['Forma de pagamento', nomeMetodo], ['De', usuario().nome]]
      }));
    });
  });
}

function qrFalso(semente) {
  let x = 0;
  for (const c of String(semente)) x = (x * 31 + c.charCodeAt(0)) % 100000;
  let celulas = '';
  for (let i = 0; i < 121; i++) {
    const linha = Math.floor(i / 11), col = i % 11;
    const cantoFixo = (linha < 3 && col < 3) || (linha < 3 && col > 7) || (linha > 7 && col < 3);
    x = (x * 1103515245 + 12345) % 2147483648;
    const on = cantoFixo ? !((linha === 1 && col === 1) || (linha === 1 && col === 9) || (linha === 9 && col === 1)) : (x >> 16) % 2 === 0;
    celulas += `<i class="${on ? '' : 'off'}"></i>`;
  }
  return `<div class="qrwrap"><div class="qr" role="img" aria-label="QR Code da cobrança">${celulas}</div></div>`;
}

function fluxoPixCobrar() {
  const html = `
    ${campoValor('Quanto você quer receber?')}
    <div class="field">
      <label class="field__label" for="fDesc">Descrição da cobrança (opcional)</label>
      <input class="field__input" id="fDesc" placeholder="Ex.: mensalidade de outubro" maxlength="40">
    </div>
    <div class="stack">
      <button class="btn btn--primary btn--block" id="btnGerar" type="button">Gerar cobrança</button>
    </div>`;

  modal.abrir('Cobrar com Pix', html, (box) => {
    aplicarMascara($('#fValor', box), 'moeda');
    $('#btnGerar', box).addEventListener('click', () => {
      const valor = lerValor(box);
      if (!valor || valor < 0.01) return ($('#erroValor', box).style.display = 'block');
      const desc = $('#fDesc', box).value.trim();
      const u = usuario();
      const codigo = `00020126580014BR.GOV.BCB.PIX0136${(u.chaves[0].valor).replace(/\D/g, '').padEnd(36, '0').slice(0, 36)}5204000053039865802BR5913${u.primeiroNome.toUpperCase()}6009SAO PAULO62070503***6304${Math.random().toString(16).slice(2, 6).toUpperCase()}`;

      modal.mostrar('Sua cobrança', `
        ${qrFalso(codigo)}
        <div class="review">
          <div class="review__row"><span>Recebedor</span><b>${u.nome}</b></div>
          <div class="review__row"><span>Chave</span><b>${u.chaves[0].valor}</b></div>
          ${desc ? `<div class="review__row"><span>Descrição</span><b>${desc}</b></div>` : ''}
          <div class="review__row review__total"><span>Valor</span><b>${dinheiro(valor)}</b></div>
        </div>
        <p class="field__label">Pix copia e cola</p>
        <div class="codebox"><code>${codigo}</code><button class="iconbtn" type="button" data-copiar="${codigo}" aria-label="Copiar código">${icone('copy', 'ico ico--xs')}</button></div>
        <div class="stack">
          <button class="btn btn--primary btn--block" id="btnSimular" type="button">Simular recebimento</button>
          <button class="btn btn--ghost btn--block" data-close type="button">Fechar</button>
        </div>
        <div class="note">${icone('shield', 'ico ico--xs')}<span>O botão acima existe só neste protótipo, para demonstrar a entrada do dinheiro sem um backend.</span></div>`, (b2) => {
        $('#btnSimular', b2).addEventListener('click', () => {
          usuario().saldo += valor;
          registrar({
            user: state.usuarioAtual, type: 'in', metodo: 'pix',
            titulo: 'Cobrança Pix recebida', desc: desc || 'Pix recebido',
            valor, data: new Date().toISOString()
          });
          renderTudo();
          modal.mostrar('Comprovante', telaComprovante({
            titulo: 'Pix recebido', valor,
            linhas: [['Para', usuario().nome], ['Chave', usuario().chaves[0].valor], ['Descrição', desc || 'Cobrança Pix']]
          }));
        });
      });
    });
  });
}

function fluxoDepositar() {
  const html = `
    ${campoValor('Quanto você quer depositar?')}
    <p class="field__label" style="margin-top:8px">Como você quer depositar?</p>
    <div class="options" id="metodosDep">
      <button class="option is-active" type="button" data-dep="pix">
        <span class="option__ico">${icone('pix', 'ico ico--xs')}</span>
        <span class="option__body"><strong>Pix</strong><small>Cai na conta em segundos</small></span>
      </button>
      <button class="option" type="button" data-dep="boleto">
        <span class="option__ico">${icone('barcode', 'ico ico--xs')}</span>
        <span class="option__body"><strong>Boleto</strong><small>Compensa em até 3 dias úteis</small></span>
      </button>
    </div>
    <div class="stack">
      <button class="btn btn--primary btn--block" id="btnDepositar" type="button">Continuar</button>
    </div>`;

  modal.abrir('Depositar', html, (box) => {
    aplicarMascara($('#fValor', box), 'moeda');
    $$('#metodosDep .option', box).forEach((op) => op.addEventListener('click', () => {
      $$('#metodosDep .option', box).forEach((o) => o.classList.remove('is-active'));
      op.classList.add('is-active');
    }));

    $('#btnDepositar', box).addEventListener('click', () => {
      const valor = lerValor(box);
      if (!valor || valor < 0.01) return ($('#erroValor', box).style.display = 'block');
      const via = $('#metodosDep .option.is-active', box).dataset.dep;
      via === 'pix' ? telaDepositoPix(valor) : telaDepositoBoleto(valor);
    });
  });
}

function telaDepositoPix(valor) {
  const u = usuario();
  const codigo = `00020126360014BR.GOV.BCB.PIX0114${soDigitos(u.cpf)}520400005303986540${String(valor.toFixed(2)).length}${valor.toFixed(2)}5802BR5911PAYNOW S A6009SAO PAULO6304${Math.random().toString(16).slice(2, 6).toUpperCase()}`;
  modal.mostrar('Depositar via Pix', `
    ${qrFalso(codigo)}
    <div class="review">
      <div class="review__row"><span>Destino</span><b>${u.nome}</b></div>
      <div class="review__row"><span>Conta</span><b>Ag. 0001 · ${u.conta}</b></div>
      <div class="review__row review__total"><span>Valor</span><b>${dinheiro(valor)}</b></div>
    </div>
    <p class="field__label">Pix copia e cola</p>
    <div class="codebox"><code>${codigo}</code><button class="iconbtn" type="button" data-copiar="${codigo}" aria-label="Copiar código">${icone('copy', 'ico ico--xs')}</button></div>
    <div class="stack">
      <button class="btn btn--primary btn--block" id="btnSimular" type="button">Simular confirmação</button>
    </div>`, (b2) => {
    $('#btnSimular', b2).addEventListener('click', () => {
      usuario().saldo += valor;
      registrar({ user: state.usuarioAtual, type: 'in', metodo: 'pix', titulo: 'Depósito via Pix', desc: 'Pix recebido', valor, data: new Date().toISOString() });
      renderTudo();
      modal.mostrar('Comprovante', telaComprovante({ titulo: 'Depósito confirmado', valor, linhas: [['Para', usuario().nome], ['Forma', 'Pix']] }));
    });
  });
}

function telaDepositoBoleto(valor) {
  const linha = gerarLinhaBoleto(valor, 3);
  const formatada = mascaras.boleto(linha);
  const venc = new Date(hoje.getTime() + 3 * 86400000).toLocaleDateString('pt-BR');
  const id = 'b' + Date.now();
  state.boletos.unshift({ id, user: state.usuarioAtual, valor, vencimento: venc, pago: false });
  renderBoletos();

  modal.mostrar('Boleto de depósito', `
    <div class="review">
      <div class="review__row"><span>Pagador</span><b>${usuario().nome}</b></div>
      <div class="review__row"><span>Beneficiário</span><b>PayNow S.A.</b></div>
      <div class="review__row"><span>Vencimento</span><b>${venc}</b></div>
      <div class="review__row review__total"><span>Valor</span><b>${dinheiro(valor)}</b></div>
    </div>
    <p class="field__label">Linha digitável</p>
    <div class="codebox"><code>${formatada}</code><button class="iconbtn" type="button" data-copiar="${formatada}" aria-label="Copiar linha digitável">${icone('copy', 'ico ico--xs')}</button></div>
    <div class="stack">
      <button class="btn btn--primary btn--block" id="btnSimular" type="button">Simular compensação</button>
      <button class="btn btn--ghost btn--block" data-close type="button">Fechar</button>
    </div>
    <div class="note">${icone('shield', 'ico ico--xs')}<span>Esta linha digitável é válida no módulo 10 — dá para colá-la na tela "Pagar boleto" para testar a leitura do valor.</span></div>`, (b2) => {
    $('#btnSimular', b2).addEventListener('click', () => {
      usuario().saldo += valor;
      const b = state.boletos.find((x) => x.id === id);
      if (b) b.pago = true;
      registrar({ user: state.usuarioAtual, type: 'in', metodo: 'boleto', titulo: 'Depósito por boleto', desc: 'Boleto compensado', valor, data: new Date().toISOString() });
      renderTudo();
      modal.mostrar('Comprovante', telaComprovante({ titulo: 'Boleto compensado', valor, linhas: [['Para', usuario().nome], ['Forma', 'Boleto bancário']] }));
    });
  });
}

function fluxoPagarBoleto() {
  const exemplo = mascaras.boleto(gerarLinhaBoleto(143.29, 5));
  const html = `
    <div class="field">
      <label class="field__label" for="fBoleto">Linha digitável</label>
      <input class="field__input" id="fBoleto" inputmode="numeric" placeholder="00000.00000 00000.000000 00000.000000 0 00000000000000" autocomplete="off">
      <p class="field__hint">Digite os 47 números que aparecem no topo do boleto.</p>
      <p class="field__error" id="erroBoleto">Código inválido.</p>
    </div>
    <button class="btn btn--ghost btn--sm" id="btnExemplo" type="button">${icone('copy', 'ico ico--xs')} Usar código de exemplo</button>
    <div class="stack">
      <button class="btn btn--primary btn--block" id="btnLer" type="button">Continuar</button>
    </div>
    <div class="note">${icone('shield', 'ico ico--xs')}<span>Validamos os dígitos verificadores de cada campo pelo módulo 10 e lemos o valor direto do código.</span></div>`;

  modal.abrir('Pagar boleto', html, (box) => {
    const input = $('#fBoleto', box);
    aplicarMascara(input, 'boleto');
    $('#btnExemplo', box).addEventListener('click', () => {
      input.value = exemplo;
      input.closest('.field').classList.remove('has-error');
    });

    $('#btnLer', box).addEventListener('click', () => {
      const r = lerBoleto(input.value);
      if (!r.ok) {
        $('#erroBoleto', box).textContent = r.erro;
        input.closest('.field').classList.add('has-error');
        return;
      }
      passoPagarBoleto(r, input.value);
    });
  });
}

function passoPagarBoleto(boleto, linha) {
  const venc = boleto.vencimento ? boleto.vencimento.toLocaleDateString('pt-BR') : 'à vista';
  const html = `
    <div class="review">
      <div class="review__row"><span>Beneficiário</span><b>${boleto.banco}</b></div>
      <div class="review__row"><span>Vencimento</span><b>${venc}</b></div>
      <div class="review__row"><span>Código</span><b style="font-size:11.5px">${linha}</b></div>
      <div class="review__row review__total"><span>Valor</span><b>${dinheiro(boleto.valor)}</b></div>
    </div>
    ${seletorMetodo(boleto.valor)}
    <div class="stack">
      <button class="btn btn--primary btn--block" id="btnPagar" type="button">Pagar ${dinheiro(boleto.valor)}</button>
    </div>`;

  modal.mostrar('Confirmar pagamento', html, (box) => {
    ligarSeletorMetodo(box, boleto.valor);
    $('#btnPagar', box).addEventListener('click', () => {
      const { metodo, parcelas } = metodoEscolhido(box);
      const r = debitar(boleto.valor, metodo, parcelas, 'boleto');
      if (!r.ok) return toast(r.erro, true);

      registrar({
        user: state.usuarioAtual, type: 'out',
        metodo: r.metodoTx,
        titulo: boleto.banco,
        desc: r.desc,
        valor: boleto.valor, data: new Date().toISOString(), parcelas
      });
      renderTudo();
      modal.mostrar('Comprovante', telaComprovante({
        titulo: 'Boleto pago', valor: boleto.valor,
        linhas: [['Beneficiário', boleto.banco], ['Vencimento', venc], ['Pago com', metodo === 'credito' ? `Crédito ${parcelas}x` : metodo === 'debito' ? 'Cartão de débito' : 'Saldo em conta']]
      }));
    });
  });
}

function fluxoGerarBoleto() {
  const html = `
    ${campoValor('Valor do boleto de depósito')}
    <div class="stack">
      <button class="btn btn--primary btn--block" id="btnGerar" type="button">Gerar boleto</button>
    </div>`;
  modal.abrir('Gerar boleto', html, (box) => {
    aplicarMascara($('#fValor', box), 'moeda');
    $('#btnGerar', box).addEventListener('click', () => {
      const valor = lerValor(box);
      if (!valor || valor < 0.01) return ($('#erroValor', box).style.display = 'block');
      telaDepositoBoleto(valor);
    });
  });
}

function fluxoAdicionarCartao() {
  const html = `
    <div class="field">
      <label class="field__label" for="fNum">Número do cartão</label>
      <input class="field__input" id="fNum" inputmode="numeric" placeholder="0000 0000 0000 0000" autocomplete="cc-number">
      <p class="field__hint" id="dicaBandeira">Aceitamos Visa, Mastercard, Elo, Amex e Hipercard.</p>
      <p class="field__error" id="erroNum">Número de cartão inválido.</p>
    </div>
    <div class="field">
      <label class="field__label" for="fTitular">Nome impresso no cartão</label>
      <input class="field__input" id="fTitular" placeholder="COMO ESTÁ NO CARTÃO" autocomplete="cc-name" style="text-transform:uppercase">
      <p class="field__error" id="erroTitular">Informe nome e sobrenome.</p>
    </div>
    <div class="field__row">
      <div class="field">
        <label class="field__label" for="fVal">Validade</label>
        <input class="field__input" id="fVal" inputmode="numeric" placeholder="MM/AA" autocomplete="cc-exp">
        <p class="field__error" id="erroVal">Validade inválida ou vencida.</p>
      </div>
      <div class="field">
        <label class="field__label" for="fCvv">CVV</label>
        <input class="field__input" id="fCvv" inputmode="numeric" placeholder="000" maxlength="4" autocomplete="cc-csc">
        <p class="field__error" id="erroCvv">CVV inválido.</p>
      </div>
    </div>
    <div class="field">
      <label class="field__label" for="fCpfCartao">CPF do titular</label>
      <input class="field__input" id="fCpfCartao" inputmode="numeric" placeholder="000.000.000-00">
      <p class="field__error" id="erroCpf">CPF inválido.</p>
    </div>
    <div class="field">
      <label class="field__label" for="fTipo">Função do cartão</label>
      <select class="field__input" id="fTipo">
        <option value="Crédito e débito">Crédito e débito</option>
        <option value="Crédito">Somente crédito</option>
        <option value="Débito">Somente débito</option>
      </select>
    </div>
    <div class="stack">
      <button class="btn btn--primary btn--block" id="btnSalvar" type="button">Adicionar cartão</button>
    </div>
    <div class="note">${icone('shield', 'ico ico--xs')}<span>Protótipo: nenhum dado sai do navegador. Para testar a validação de Luhn, use 4539 5789 0102 6853.</span></div>`;

  modal.abrir('Adicionar cartão', html, (box) => {
    const num = $('#fNum', box);
    aplicarMascara(num, 'cartao');
    aplicarMascara($('#fVal', box), 'validade');
    aplicarMascara($('#fCpfCartao', box), 'cpf');
    $('#fCvv', box).addEventListener('input', (e) => { e.target.value = soDigitos(e.target.value).slice(0, 4); });

    num.addEventListener('input', () => {
      const b = bandeiraCartao(num.value);
      $('#dicaBandeira', box).textContent = soDigitos(num.value).length >= 4 ? `Bandeira detectada: ${b}` : 'Aceitamos Visa, Mastercard, Elo, Amex e Hipercard.';
    });

    $('#btnSalvar', box).addEventListener('click', () => {
      const marcar = (id, ok) => {
        const campo = $('#' + id, box).closest('.field');
        campo.classList.toggle('has-error', !ok);
        campo.classList.toggle('is-ok', ok);
        return ok;
      };
      const titular = $('#fTitular', box).value.trim();
      const okNum = marcar('fNum', luhnValido(num.value));
      const okTit = marcar('fTitular', titular.split(/\s+/).filter(Boolean).length >= 2);
      const okVal = marcar('fVal', validadeValida($('#fVal', box).value));
      const okCvv = marcar('fCvv', /^\d{3,4}$/.test($('#fCvv', box).value));
      const okCpf = marcar('fCpfCartao', cpfValido($('#fCpfCartao', box).value));

      if (!(okNum && okTit && okVal && okCvv && okCpf)) return toast('Confira os campos destacados.', true);

      const u = usuario();
      u.cartoes.push({
        id: 'c' + Date.now(),
        nome: 'PayNow ' + (u.cartoes.length ? 'Adicional' : 'Principal'),
        bandeira: bandeiraCartao(num.value),
        final: soDigitos(num.value).slice(-4),
        tipo: $('#fTipo', box).value,
        validade: $('#fVal', box).value,
        estilo: u.cartoes.length % 2 === 0 ? 'gold' : 'dark'
      });
      renderCartoes();
      modal.fechar();
      toast('Cartão adicionado com sucesso');
      irPara('cartoes');
    });
  });
}

function fluxoPagarFatura() {
  const fatura = faturaAtual();
  if (fatura <= 0) return toast('Sua fatura já está zerada.');
  const u = usuario();

  modal.abrir('Pagar fatura', `
    <div class="review">
      <div class="review__row"><span>Cartão</span><b>${u.cartoes[0]?.nome || 'PayNow'} ···· ${u.cartoes[0]?.final || '0000'}</b></div>
      <div class="review__row"><span>Pagando com</span><b>Saldo em conta</b></div>
      <div class="review__row"><span>Saldo após pagamento</span><b>${dinheiro(u.saldo - fatura)}</b></div>
      <div class="review__row review__total"><span>Total da fatura</span><b>${dinheiro(fatura)}</b></div>
    </div>
    <div class="stack">
      <button class="btn btn--primary btn--block" id="btnPagar" type="button" ${u.saldo < fatura ? 'disabled' : ''}>
        ${u.saldo < fatura ? 'Saldo insuficiente' : 'Pagar ' + dinheiro(fatura)}
      </button>
    </div>`, (box) => {
    $('#btnPagar', box)?.addEventListener('click', () => {
      u.saldo -= fatura;
      lancamentosFatura().forEach((t) => { t.faturado = true; });
      registrar({ user: u.id, type: 'out', metodo: 'transferencia', titulo: 'Fatura do cartão PayNow', desc: 'Pagamento de fatura', valor: fatura, data: new Date().toISOString() });
      renderTudo();
      modal.mostrar('Comprovante', telaComprovante({ titulo: 'Fatura paga', valor: fatura, linhas: [['Cartão', u.cartoes[0]?.nome || 'PayNow'], ['Pago com', 'Saldo em conta']] }));
    });
  });
}

function fluxoCompraCredito() {
  const html = `
    <div class="field">
      <label class="field__label" for="fLoja">Onde foi a compra?</label>
      <input class="field__input" id="fLoja" placeholder="Ex.: Livraria Cultura" maxlength="34">
      <p class="field__error" id="erroLoja">Informe o nome do estabelecimento.</p>
    </div>
    ${campoValor('Valor da compra')}
    ${seletorMetodo(0)}
    <div class="stack">
      <button class="btn btn--primary btn--block" id="btnComprar" type="button">Registrar compra</button>
    </div>`;

  modal.abrir('Nova compra', html, (box) => {
    aplicarMascara($('#fValor', box), 'moeda');
    ligarSeletorMetodo(box, 1);
    $$('#metodos .option', box).forEach((o) => o.classList.remove('is-active'));
    const credito = $('#metodos .option[data-metodo="credito"]', box);
    credito.classList.add('is-active');
    $('#boxParcelas', box).style.display = 'block';
    $('#fValor', box).addEventListener('input', () => preencherParcelas(box, lerValor(box) || 1));

    $('#btnComprar', box).addEventListener('click', () => {
      const loja = $('#fLoja', box).value.trim();
      const valor = lerValor(box);
      $('#fLoja', box).closest('.field').classList.toggle('has-error', !loja);
      if (!loja) return;
      if (!valor || valor < 0.01) return ($('#erroValor', box).style.display = 'block');

      const { metodo, parcelas } = metodoEscolhido(box);
      const r = debitar(valor, metodo, parcelas, 'compra');
      if (!r.ok) return toast(r.erro, true);

      registrar({ user: state.usuarioAtual, type: 'out', metodo: r.metodoTx, titulo: loja, desc: r.desc, valor, data: new Date().toISOString(), parcelas });
      renderTudo();
      modal.mostrar('Comprovante', telaComprovante({
        titulo: 'Compra registrada', valor,
        linhas: [['Estabelecimento', loja], ['Forma de pagamento', metodo === 'credito' ? `Crédito ${parcelas}x` : metodo === 'debito' ? 'Débito' : 'Saldo em conta']]
      }));
    });
  });
}

function fluxoNovaChave() {
  const html = `
    <p class="field__label">Tipo de chave</p>
    <div class="options" id="tiposChave">
      ${TIPOS_CHAVE.map((t, i) => `
        <button class="option ${i === 0 ? 'is-active' : ''}" type="button" data-tipo="${t.id}">
          <span class="option__ico">${icone('key', 'ico ico--xs')}</span>
          <span class="option__body"><strong>${t.rotulo}</strong><small>${t.dica}</small></span>
        </button>`).join('')}
    </div>
    <div class="field" style="margin-top:16px">
      <label class="field__label" for="fNovaChave">Valor da chave</label>
      <input class="field__input" id="fNovaChave" placeholder="000.000.000-00">
      <p class="field__error" id="erroNova">Chave inválida.</p>
    </div>
    <div class="stack">
      <button class="btn btn--ghost btn--block" id="btnAleatoria" type="button">Gerar chave aleatória</button>
      <button class="btn btn--primary btn--block" id="btnSalvarChave" type="button">Cadastrar chave</button>
    </div>`;

  modal.abrir('Nova chave Pix', html, (box) => {
    let tipo = TIPOS_CHAVE[0];
    const input = $('#fNovaChave', box);

    $$('#tiposChave .option', box).forEach((op) => op.addEventListener('click', () => {
      $$('#tiposChave .option', box).forEach((o) => o.classList.remove('is-active'));
      op.classList.add('is-active');
      tipo = TIPOS_CHAVE.find((t) => t.id === op.dataset.tipo);
      input.value = '';
      input.placeholder = tipo.dica;
      input.closest('.field').classList.remove('has-error');
    }));

    input.addEventListener('input', () => {
      if (tipo.mascara) input.value = mascaras[tipo.mascara](input.value);
      input.closest('.field').classList.remove('has-error');
    });

    $('#btnAleatoria', box).addEventListener('click', () => {
      const uuid = crypto.randomUUID ? crypto.randomUUID()
        : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
            const r = (Math.random() * 16) | 0;
            return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
          });
      $$('#tiposChave .option', box).forEach((o) => o.classList.toggle('is-active', o.dataset.tipo === 'aleatoria'));
      tipo = TIPOS_CHAVE[3];
      input.value = uuid;
      input.closest('.field').classList.remove('has-error');
    });

    $('#btnSalvarChave', box).addEventListener('click', () => {
      const valor = input.value.trim();
      if (!tipo.valida(valor)) {
        $('#erroNova', box).textContent = tipo.erro;
        input.closest('.field').classList.add('has-error');
        return;
      }
      const u = usuario();
      if (u.chaves.some((k) => k.valor === valor)) return toast('Essa chave já está cadastrada.', true);
      u.chaves.push({ tipo: tipo.rotulo, valor });
      renderChaves();
      modal.fechar();
      toast('Chave Pix cadastrada');
    });
  });
}

/* ============ 7. EVENTOS E INICIALIZAÇÃO ============ */

function irPara(destino) {
  $$('.view').forEach((v) => v.classList.toggle('is-active', v.id === 'view-' + destino));
  $$('.navitem, .tabbar__item').forEach((b) => b.classList.toggle('is-active', b.dataset.go === destino));
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

const acoes = {
  'pix-enviar': fluxoPixEnviar,
  'transferir': fluxoTransferir,
  'pix-cobrar': fluxoPixCobrar,
  'depositar': fluxoDepositar,
  'pagar-boleto': fluxoPagarBoleto,
  'gerar-boleto': fluxoGerarBoleto,
  'add-card': fluxoAdicionarCartao,
  'add-key': fluxoNovaChave,
  'pagar-fatura': fluxoPagarFatura,
  'pagar-credito': fluxoCompraCredito
};

// ==============================================================================
// FUNÇÃO NOVA: BUSCA O SALDO REAL DO BANCO ANTES DE RENDERIZAR A TELA
// ==============================================================================
async function carregarDadosDoBanco() {
  try {
    const resposta = await fetch(`/api/usuarios/${state.usuarioAtual}`);
    if (resposta.ok) {
      const dados = await resposta.json();
      state.usuarios[state.usuarioAtual].saldo = dados.saldo;
    }
  } catch (erro) {
    console.error("Erro ao buscar dados do banco:", erro);
  } finally {
    renderTudo();
  }
}

function iniciar() {
  document.addEventListener('click', (e) => {
    const nav = e.target.closest('[data-go]');
    if (nav) {
      e.preventDefault();
      irPara(nav.dataset.go);
      return;
    }

    const acao = e.target.closest('[data-action]');
    if (acao && acoes[acao.dataset.action]) {
      acoes[acao.dataset.action]();
      return;
    }

    const copia = e.target.closest('[data-copiar]');
    if (copia) {
      copiar(copia.dataset.copiar);
      return;
    }

    if (e.target.closest('[data-close]')) modal.fechar();
  });

  $$('.tab').forEach((t) => t.addEventListener('click', () => {
    $$('.tab').forEach((o) => { o.classList.remove('is-active'); o.setAttribute('aria-selected', 'false'); });
    t.classList.add('is-active');
    t.setAttribute('aria-selected', 'true');
    $$('.tabpanel').forEach((p) => p.classList.toggle('is-active', p.id === 'pane-' + t.dataset.tab));
  }));

  $('#eyeBtn').addEventListener('click', () => {
    state.saldoVisivel = !state.saldoVisivel;
    renderSaldo();
  });

  $('#themeToggle').addEventListener('click', () => {
    const atual = document.documentElement.dataset.theme;
    const novo = atual === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = novo;
    $('#themeToggle').setAttribute('aria-pressed', String(novo === 'dark'));
    $('meta[name="theme-color"]').setAttribute('content', novo === 'dark' ? '#0C0C0E' : '#F2F2EE');
  });

  // Atualizado para buscar os dados no banco ao trocar de usuário
  $('#userSwitch').addEventListener('click', () => {
    state.usuarioAtual = state.usuarioAtual === 'u1' ? 'u2' : 'u1';
    state.busca = '';
    $('#searchTx').value = '';
    carregarDadosDoBanco();
    toast(`Você está na conta de ${usuario().primeiroNome}`);
  });

  $('#searchTx').addEventListener('input', (e) => {
    state.busca = e.target.value;
    renderExtrato();
  });
  
  $$('.chip').forEach((c) => c.addEventListener('click', () => {
    $$('.chip').forEach((o) => o.classList.remove('is-active'));
    c.classList.add('is-active');
    state.filtro = c.dataset.filter;
    renderExtrato();
  }));

  $('#modalBack').addEventListener('click', () => modal.voltar());
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('#modal').hidden) modal.fechar();
  });

  if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    document.documentElement.dataset.theme = 'dark';
    $('#themeToggle').setAttribute('aria-pressed', 'true');
    $('meta[name="theme-color"]').setAttribute('content', '#0C0C0E');
  }

  // Troca do renderTudo() antigo pela nova função assíncrona
  carregarDadosDoBanco();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', iniciar);
} else {
  iniciar();
}
