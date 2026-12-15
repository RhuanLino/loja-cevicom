/**
 * Confirmação automática de Pix — Rhuan Lanches
 *
 * Backend gratuito em Google Apps Script, ligado a uma planilha do Google.
 * Passo a passo de instalação: docs/pagamento-automatico.md
 *
 * Como funciona:
 *  1. O site chama  ?action=criar  informando os itens e o NOME de quem vai pagar o Pix.
 *  2. O celular Android (MacroDroid) lê a notificação do banco
 *     ("Fulano, CPF/CNPJ ***.628.163-**, enviou um Pix de R$ 7,00 ...")
 *     e envia o texto para  ?action=notificacao&token=...
 *  3. O script acha o pedido pendente com esse VALOR e esse NOME e marca como "pago".
 *  4. O site pergunta  ?action=status&pedido=...  a cada poucos segundos.
 *
 * Propriedades do script (Configurações do projeto → Propriedades do script):
 *   TOKEN         (obrigatória) senha longa que só o seu celular conhece
 *   PRODUTOS_URL  (recomendada) endereço público do produtos.json do site; com ela
 *                 o preço é conferido aqui e não pode ser adulterado no navegador
 *   SENHA_PAINEL  (para o dashboard.html) senha que você digita para ver vendas e despesas
 */

const EXPIRA_MIN = 30;         // minutos que o pedido aguarda pagamento
const TOLERANCIA_MIN = 10;     // depois de expirar, o valor segue reservado e ainda aceita pagamento
const EXIGIR_NOME = true;      // true: o nome do pagador na notificação precisa bater com o nome digitado no pedido
const MAX_PENDENTES = 40;      // limite de pedidos aguardando pagamento ao mesmo tempo
const MAX_ITENS = 30;
const LINHAS_LIDAS = 200;      // só os pedidos mais recentes são consultados

const ABA_PEDIDOS = 'Pedidos';
const ABA_LOG = 'Notificacoes';
const ABA_DESPESAS = 'Despesas';
const COLS_DESPESAS = ['ID', 'Data', 'Descrição', 'Categoria', 'Valor (R$)', 'Lançado em'];
const COLS_PEDIDOS = ['Pedido', 'Criado em', 'Expira em', 'Valor (R$)', 'Itens', 'Status', 'Pago em', 'Pagador', 'Pago por (banco)'];
const COLS_LOG = ['Recebido em', 'Texto da notificação', 'Resultado'];

/** Rode uma vez no editor (▶ Executar) para criar as abas e autorizar o script. */
function configurar() {
  aba_(ABA_PEDIDOS, COLS_PEDIDOS);
  aba_(ABA_LOG, COLS_LOG);
  aba_(ABA_DESPESAS, COLS_DESPESAS);
  if (!prop_('TOKEN')) {
    throw new Error('Defina a propriedade do script TOKEN (uma senha longa) e rode configurar de novo.');
  }
}

function doGet(e) { return json_(tratar_(e)); }
function doPost(e) { return json_(tratar_(e)); }

function tratar_(e) {
  const p = (e && e.parameter) || {};
  try {
    switch (p.action) {
      case 'criar':
        return criarPedido_(p.itens, p.nome);
      case 'status':
        return statusPedido_(p.pedido);
      case 'notificacao':
        return receberNotificacao_(p.token, p.texto || (e.postData && e.postData.contents) || '');
      case 'painel':
        return comSenha_(p.senha, function () { return dadosPainel_(); });
      case 'despesa':
        return comSenha_(p.senha, function () { return lancarDespesa_(p); });
      case 'excluir_despesa':
        return comSenha_(p.senha, function () { return excluirDespesa_(p.id); });
      default:
        return { ok: true, servico: 'pix-rhuan-lanches' };
    }
  } catch (err) {
    console.error(err);
    return { erro: 'interno' };
  }
}

// ---------- Criar pedido (chamado pelo site) ----------

function criarPedido_(itensJson, nomePagador) {
  const pagador = String(nomePagador || '').trim().slice(0, 60);
  if (EXIGIR_NOME && !tokens_(pagador).length) return { erro: 'nome_invalido' };
  let itens;
  try { itens = JSON.parse(itensJson); } catch (e) { return { erro: 'itens_invalidos' }; }
  if (!Array.isArray(itens) || !itens.length || itens.length > MAX_ITENS) return { erro: 'itens_invalidos' };

  const catalogo = catalogo_();
  let centavos = 0;
  const resumo = [];
  for (const it of itens) {
    const qtd = Math.floor(Number(it && it.qtd));
    const nome = String((it && it.nome) || '').slice(0, 80);
    if (!(qtd >= 1 && qtd <= 50) || !nome) return { erro: 'itens_invalidos' };
    let preco;
    if (catalogo) {
      if (!(nome in catalogo)) return { erro: 'produto_desconhecido', produto: nome };
      preco = catalogo[nome];
    } else {
      preco = Number(it.preco); // sem PRODUTOS_URL, confia no preço enviado pelo site
    }
    if (!(preco > 0 && preco < 10000)) return { erro: 'itens_invalidos' };
    centavos += Math.round(preco * 100) * qtd;
    resumo.push(qtd + 'x ' + nome);
  }
  if (centavos <= 0 || centavos > 1000000) return { erro: 'itens_invalidos' };

  return comLock_(function () {
    const agora = Date.now();
    const lido = lerPedidos_();
    let pendentes = 0;
    lido.linhas.forEach(function (l) {
      if (l.status !== 'pendente') return;
      if (agora > l.expira + TOLERANCIA_MIN * 60000) {
        lido.aba.getRange(l.linha, 6).setValue('expirado');
        return;
      }
      pendentes++;
    });
    if (pendentes >= MAX_PENDENTES) return { erro: 'ocupado' };

    const total = centavos;
    const id = novoId_(lido.linhas);
    const expira = agora + EXPIRA_MIN * 60000;
    lido.aba.appendRow([id, new Date(agora), new Date(expira), total / 100, resumo.join(', '), 'pendente', '', pagador]);
    return { ok: true, pedido: id, valor: total / 100, expiraEm: expira };
  });
}

// ---------- Status (o site consulta a cada poucos segundos) ----------

function statusPedido_(id) {
  id = String(id || '');
  const l = lerPedidos_().linhas.filter(function (x) { return x.pedido === id; })[0];
  if (!l) return { status: 'nao_encontrado' };
  let status = l.status;
  if (status === 'pendente' && Date.now() > l.expira) status = 'expirado';
  return { status: status };
}

// ---------- Notificação do celular ----------

function receberNotificacao_(token, texto) {
  const esperado = prop_('TOKEN');
  if (!esperado || token !== esperado) return { erro: 'token' };
  texto = String(texto || '').slice(0, 500);

  const resultado = comLock_(function () { return conciliar_(texto); });
  aba_(ABA_LOG, COLS_LOG).appendRow([new Date(), texto, resultado]);
  return { ok: true, resultado: resultado };
}

function conciliar_(texto) {
  // Aceita "Pix Recebido... Fulano enviou um Pix de R$ 7,00 ... para sua conta", "Você recebeu...",
  // "Fulano te enviou..."; recusa "Você enviou/pagou...".
  const recebido = /receb|te enviou|te transferiu|te pagou|enviou um pix.*para (a )?sua conta/i.test(texto);
  const saida = /voc[eê]\s+(enviou|pagou|fez|transferiu)|paguei|d[eé]bito|compra/i.test(texto);
  if (!recebido || saida) return 'ignorada: não parece um Pix recebido';
  const centavos = extrairCentavos_(texto);
  if (centavos === null) return 'ignorada: valor não encontrado';

  const agora = Date.now();
  const lido = lerPedidos_();
  const mesmoValor = lido.linhas.filter(function (l) {
    return l.status === 'pendente' && l.centavos === centavos && agora <= l.expira + TOLERANCIA_MIN * 60000;
  });
  if (!mesmoValor.length) return 'sem pedido pendente com R$ ' + (centavos / 100).toFixed(2);

  const candidatos = mesmoValor
    .filter(function (l) { return !EXIGIR_NOME || nomeConfere_(l.pagador, texto); })
    .sort(function (a, b) { return a.criado - b.criado; });
  const doBanco = nomePagadorNotificacao_(texto) || '(nome não encontrado no texto)';
  if (!candidatos.length) {
    return 'valor bate com ' + mesmoValor.map(function (l) { return l.pedido + ' ("' + l.pagador + '")'; }).join(', ') +
      ', mas o banco mostrou "' + doBanco + '" — confira e marque como pago na planilha, se for o caso';
  }

  const l = candidatos[0];
  lido.aba.getRange(l.linha, 6).setValue('pago');
  lido.aba.getRange(l.linha, 7).setValue(new Date());
  lido.aba.getRange(l.linha, 9).setValue(doBanco);
  return 'pedido ' + l.pedido + ' marcado como pago ("' + l.pagador + '" = "' + doBanco + '")';
}

/** Palavras do nome sem acento/maiúsculas, sem "de", "da"... Com comIniciais, mantém letras soltas ("S"). */
function palavras_(nome, comIniciais) {
  return String(nome || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ').split(/\s+/)
    .filter(function (t) {
      return t && (comIniciais || t.length >= 2) && ['de', 'da', 'do', 'das', 'dos', 'e'].indexOf(t) < 0;
    });
}

function tokens_(nome) { return palavras_(nome, false); }

/** Extrai o nome do pagador da notificação: o trecho antes do "CPF/CNPJ", sem a saudação. */
function nomePagadorNotificacao_(texto) {
  let nome = String(texto || '');
  const corte = nome.search(/CPF|CNPJ/i); // "... THIAGO S FERREIRA, CPF ***.628.163-**"
  if (corte > 0) nome = nome.slice(0, corte);
  nome = nome.replace(/^[^!:]*[!:]\s*/, '');            // tira "Pix recebido:", "Que ótimo!" etc.
  nome = nome.replace(/\b(enviou|te enviou|transferiu|pagou)\b[\s\S]*$/i, ''); // "Fulano enviou um Pix..."
  return nome.replace(/^[\s,.;-]+|[\s,.;-]+$/g, '').trim();
}

/**
 * O primeiro nome digitado precisa aparecer inteiro na notificação. Os demais podem aparecer
 * inteiros ou só pela inicial (o banco costuma abreviar: "THIAGO S FERREIRA").
 */
function nomeConfere_(digitado, texto) {
  const procurados = tokens_(digitado);
  if (!procurados.length) return false;
  const presentes = palavras_(nomePagadorNotificacao_(texto), true);
  const inteiros = presentes.filter(function (t) { return t.length >= 2; });
  const iniciais = presentes.filter(function (t) { return t.length === 1; });
  if (inteiros.indexOf(procurados[0]) < 0) return false;
  return procurados.slice(1).every(function (t) {
    return inteiros.indexOf(t) >= 0 || iniciais.indexOf(t.charAt(0)) >= 0;
  });
}

/** "Você recebeu um Pix de R$ 1.234,56" -> 123456 */
function extrairCentavos_(texto) {
  const m = /R\$\s*((?:\d{1,3}(?:\.\d{3})+|\d+),\d{2})/.exec(texto);
  return m ? parseInt(m[1].replace(/\./g, '').replace(',', ''), 10) : null;
}

// ---------- Painel do dono (dashboard.html) ----------

/** Confere a SENHA_PAINEL; depois de 8 erros em 15 min, recusa tudo por 15 min. */
function comSenha_(senha, fn) {
  const esperada = prop_('SENHA_PAINEL');
  if (!esperada) return { erro: 'sem_senha_configurada' };
  const cache = CacheService.getScriptCache();
  const erros = Number(cache.get('painel_erros') || 0);
  if (erros >= 8) return { erro: 'bloqueado' };
  if (String(senha || '') !== esperada) {
    cache.put('painel_erros', String(erros + 1), 900);
    return { erro: 'senha' };
  }
  return fn();
}

/** Todos os pedidos e despesas. O filtro por período e as contas são feitos no navegador. */
function dadosPainel_() {
  const agora = Date.now();
  const abaP = aba_(ABA_PEDIDOS, COLS_PEDIDOS);
  const pedidos = linhas_(abaP, COLS_PEDIDOS.length).map(function (v) {
    const criado = ms_(v[1]);
    let status = String(v[5] || '').trim().toLowerCase();
    if (status === 'pendente' && agora > ms_(v[2])) status = 'expirado';
    return {
      pedido: String(v[0]),
      criado: criado,
      valor: num_(v[3]),
      itens: String(v[4] || ''),
      status: status,
      pagoEm: ms_(v[6]) || (status === 'pago' ? criado : null),
      pagador: String(v[7] || ''),
    };
  }).filter(function (p) { return p.pedido && p.criado; });

  const abaD = aba_(ABA_DESPESAS, COLS_DESPESAS);
  const despesas = linhas_(abaD, COLS_DESPESAS.length).map(function (v) {
    return {
      id: String(v[0]),
      data: ms_(v[1]),
      descricao: String(v[2] || ''),
      categoria: String(v[3] || '') || 'Outros',
      valor: num_(v[4]),
    };
  }).filter(function (d) { return d.data && d.valor; });

  return { ok: true, agora: agora, pedidos: pedidos, despesas: despesas };
}

function lancarDespesa_(p) {
  const valor = num_(p.valor);
  const descricao = String(p.descricao || '').trim().slice(0, 120);
  const categoria = String(p.categoria || '').trim().slice(0, 40) || 'Outros';
  const data = ms_(p.data);
  if (!(valor > 0 && valor < 1000000) || !descricao || !data) return { erro: 'despesa_invalida' };
  return comLock_(function () {
    const aba = aba_(ABA_DESPESAS, COLS_DESPESAS);
    const id = 'D' + Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 1296).toString(36).toUpperCase();
    aba.appendRow([id, new Date(data), descricao, categoria, valor, new Date()]);
    return { ok: true, id: id };
  });
}

function excluirDespesa_(id) {
  id = String(id || '');
  if (!id) return { erro: 'nao_encontrada' };
  return comLock_(function () {
    const aba = aba_(ABA_DESPESAS, COLS_DESPESAS);
    const ultima = aba.getLastRow();
    if (ultima < 2) return { erro: 'nao_encontrada' };
    const ids = aba.getRange(2, 1, ultima - 1, 1).getValues();
    for (let i = ids.length - 1; i >= 0; i--) {
      if (String(ids[i][0]) === id) { aba.deleteRow(i + 2); return { ok: true }; }
    }
    return { erro: 'nao_encontrada' };
  });
}

function linhas_(aba, colunas) {
  const ultima = aba.getLastRow();
  if (ultima < 2) return [];
  return aba.getRange(2, 1, ultima - 1, colunas).getValues();
}

/** Data da planilha (Date, número, "15/12/2026 14:30" ou "2026-12-15") -> milissegundos; 0 se vazia. */
function ms_(v) {
  if (v instanceof Date) return isNaN(v.getTime()) ? 0 : v.getTime();
  if (typeof v === 'number') return v > 1e11 ? v : 0;
  const s = String(v || '').trim();
  if (!s) return 0;
  if (/^\d{12,}$/.test(s)) return Number(s);
  const br = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})(?:\s+(\d{1,2}):(\d{2}))?/.exec(s);
  if (br) {
    const ano = Number(br[3]) < 100 ? 2000 + Number(br[3]) : Number(br[3]);
    return new Date(ano, Number(br[2]) - 1, Number(br[1]), Number(br[4] || 12), Number(br[5] || 0)).getTime();
  }
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); // só a data: meio-dia, para não cair no dia anterior
  if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]), 12).getTime();
  const t = new Date(s).getTime();
  return isNaN(t) ? 0 : t;
}

/** 12.5, "12,50", "R$ 1.234,56" -> número */
function num_(v) {
  if (typeof v === 'number') return v;
  let s = String(v || '').replace(/[^\d,.-]/g, '');
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  const n = Number(s);
  return isFinite(n) ? n : 0;
}

// ---------- Utilitários ----------

function prop_(nome) { return PropertiesService.getScriptProperties().getProperty(nome); }

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function comLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function aba_(nome, cabecalho) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let aba = ss.getSheetByName(nome);
  if (!aba) {
    aba = ss.insertSheet(nome);
    aba.appendRow(cabecalho);
    aba.setFrozenRows(1);
  } else if (aba.getLastColumn() < cabecalho.length) {
    aba.getRange(1, 1, 1, cabecalho.length).setValues([cabecalho]); // planilha antiga: completa o cabeçalho
  }
  return aba;
}

function lerPedidos_() {
  const aba = aba_(ABA_PEDIDOS, COLS_PEDIDOS);
  const ultima = aba.getLastRow();
  if (ultima < 2) return { aba: aba, linhas: [] };
  const ini = Math.max(2, ultima - LINHAS_LIDAS + 1);
  const vals = aba.getRange(ini, 1, ultima - ini + 1, COLS_PEDIDOS.length).getValues();
  const linhas = vals.map(function (v, i) {
    return {
      linha: ini + i,
      pedido: String(v[0]),
      criado: new Date(v[1]).getTime(),
      expira: new Date(v[2]).getTime(),
      centavos: Math.round(Number(v[3]) * 100),
      status: String(v[5]),
      pagador: String(v[7] || ''),
    };
  });
  return { aba: aba, linhas: linhas };
}

function novoId_(linhas) {
  const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const usados = {};
  linhas.forEach(function (l) { usados[l.pedido] = true; });
  let id;
  do {
    id = 'P';
    for (let i = 0; i < 5; i++) id += letras.charAt(Math.floor(Math.random() * letras.length));
  } while (usados[id]);
  return id;
}

/** Preços oficiais lidos do produtos.json do site (cache de 5 min). null = não configurado. */
function catalogo_() {
  const url = prop_('PRODUTOS_URL');
  if (!url) return null;
  const cache = CacheService.getScriptCache();
  let txt = cache.get('produtos');
  if (!txt) {
    txt = UrlFetchApp.fetch(url).getContentText();
    cache.put('produtos', txt, 300);
  }
  const cat = Object.create(null);
  JSON.parse(txt).forEach(function (p) { if (p && p.nome) cat[p.nome] = Number(p.preco) || 0; });
  return cat;
}
