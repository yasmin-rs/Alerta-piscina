'use strict';
// Painel + aviso no celular para a Boia Conectada.
// Requer Node.js 18 ou mais novo (usa fetch nativo) e o pacote "mqtt".

const http = require('http');
const mqtt = require('mqtt');

// ---- Configuracao (pode ser trocada por variaveis de ambiente) ----
const BROKER = process.env.BROKER || 'mqtt://127.0.0.1:1887';
const PREFIX = process.env.PREFIX || 'sm/g01/boia01';
const NTFY_TOPIC = process.env.NTFY_TOPIC || 'TROQUE_POR_UM_NOME_SECRETO';
const PORTA = Number(process.env.PORTA || 3000);
// HOST 0.0.0.0 permite abrir o painel de outros aparelhos da mesma rede.
const HOST = process.env.HOST || '127.0.0.1';
// Se definida, os botoes (ARM/ACK/DISARM/teste) exigem esta senha.
const SENHA = process.env.SENHA || '';
function autorizado(url) {
  return !SENHA || url.searchParams.get('k') === SENHA;
}
const COMANDOS = new Set(['ARM', 'DISARM', 'ACK', 'TEST']);

// ---- Estado mostrado no painel ----
const estado = {
  conectado: false, status: '?', state: '?', alarm: '?',
  a_rms_g: null, w_rms_dps: null, threshold_a: null, threshold_w: null,
  ack: '', avisos: []
};
const clientes = new Set();

function atualizarPainel() {
  const dados = 'data: ' + JSON.stringify(estado) + '\n\n';
  for (const resposta of clientes) resposta.write(dados);
}

// ---- Aviso no celular (ntfy) ----
async function avisar(titulo, texto, prioridade, tags) {
  const hora = new Date().toLocaleTimeString('pt-BR');
  let resultado;
  try {
    const r = await fetch('https://ntfy.sh/' + encodeURIComponent(NTFY_TOPIC), {
      method: 'POST',
      headers: { Title: titulo, Priority: prioridade, Tags: tags },
      body: texto
    });
    resultado = r.ok ? 'enviado' : 'erro HTTP ' + r.status;
  } catch (e) {
    resultado = 'falha: ' + e.message;
  }
  estado.avisos.unshift(hora + ' ' + titulo + ' (' + resultado + ')');
  estado.avisos.length = Math.min(estado.avisos.length, 8);
  console.log('Aviso:', titulo, '->', resultado);
  atualizarPainel();
}

// Avisa somente na MUDANCA para SUSPEITA ou ALARME, sem repetir.
let estadoAnterior;
function tratarEstado(novo) {
  estado.state = novo;
  if (novo === estadoAnterior) return;
  estadoAnterior = novo;
  if (novo === 'ALARME') {
    avisar('Boia: ALARME', 'ALARME na boia: movimento confirmado.', 'urgent', 'rotating_light');
  } else if (novo === 'SUSPEITA') {
    avisar('Boia: SUSPEITA', 'Suspeita: movimento acima do limiar na boia.', 'high', 'warning');
  }
}

// ---- MQTT ----
const cliente = mqtt.connect(BROKER, {
  clientId: 'alerta-node-' + Math.random().toString(16).slice(2, 8)
});
cliente.on('connect', () => {
  estado.conectado = true;
  cliente.subscribe(PREFIX + '/#');
  console.log('MQTT conectado a', BROKER);
  atualizarPainel();
});
cliente.on('close', () => { estado.conectado = false; atualizarPainel(); });
cliente.on('error', (e) => console.error('MQTT:', e.message));
cliente.on('message', (topico, carga) => {
  const sufixo = topico.slice(PREFIX.length + 1);
  const texto = carga.toString().trim();
  switch (sufixo) {
    case 'state': tratarEstado(texto); break;
    case 'status': estado.status = texto; break;
    case 'alarm': estado.alarm = texto; break;
    case 'a_rms_g': estado.a_rms_g = Number(texto); break;
    case 'w_rms_dps': estado.w_rms_dps = Number(texto); break;
    case 'threshold_a': estado.threshold_a = Number(texto); break;
    case 'threshold_w': estado.threshold_w = Number(texto); break;
    case 'ack': estado.ack = texto; break;
    default: return;
  }
  atualizarPainel();
});

// ---- Pagina do painel ----
const PAGINA = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Boia Conectada</title>
<style>
:root { --fundo:#f4f5f7; --cartao:#fff; --texto:#1c1f24; --suave:#5f6773; --borda:#d9dde3; }
@media (prefers-color-scheme: dark) {
  :root { --fundo:#14171a; --cartao:#1e2227; --texto:#e8eaed; --suave:#9aa3ae; --borda:#323841; }
}
body { margin:0; font-family:system-ui,sans-serif; background:var(--fundo); color:var(--texto); }
main { max-width:560px; margin:0 auto; padding:16px; }
h1 { font-size:1.2rem; margin:0 0 12px; }
.cartao { background:var(--cartao); border:1px solid var(--borda); border-radius:12px; padding:16px; margin-bottom:12px; }
.estado { font-size:2rem; font-weight:700; text-align:center; padding:18px; border-radius:10px; color:#fff; background:#6b7280; }
.estado.VIGIANDO { background:#15803d; } .estado.DESARMADO { background:#475569; }
.estado.SUSPEITA { background:#b45309; } .estado.ALARME { background:#b91c1c; }
.estado.FALHA { background:#7c2d12; } .estado.ESTABILIZANDO, .estado.CALIBRANDO { background:#1d4ed8; }
.linha { display:flex; justify-content:space-between; font-size:.9rem; color:var(--suave); margin-top:8px; }
.barra { height:12px; background:var(--borda); border-radius:6px; overflow:hidden; margin-top:4px; }
.barra div { height:100%; width:0; background:#15803d; transition:width .3s; }
.botoes { display:flex; gap:8px; flex-wrap:wrap; }
button { flex:1; padding:12px; font-size:1rem; border:1px solid var(--borda); border-radius:8px; background:var(--cartao); color:var(--texto); cursor:pointer; }
ul { margin:8px 0 0; padding-left:18px; font-size:.85rem; color:var(--suave); }
</style></head><body><main>
<h1>Boia Conectada <span id="conexao" style="font-size:.8rem;color:var(--suave)"></span></h1>
<div class="cartao"><div id="estado" class="estado">?</div>
  <div class="linha"><span>Boia: <b id="status">?</b></span><span>Alarme: <b id="alarm">?</b></span></div>
  <div class="linha"><span>Ultima resposta a comando:</span><b id="ack">-</b></div></div>
<div class="cartao">
  <div class="linha"><span>Aceleracao RMS (g)</span><span id="a_txt">-</span></div>
  <div class="barra"><div id="a_bar"></div></div>
  <div class="linha"><span>Giro RMS (graus/s)</span><span id="w_txt">-</span></div>
  <div class="barra"><div id="w_bar"></div></div></div>
<div class="cartao"><div class="botoes">
  <button onclick="cmd('ARM')">ARM</button><button onclick="cmd('ACK')">ACK</button>
  <button onclick="cmd('DISARM')">DISARM</button></div></div>
<div class="cartao"><div class="botoes"><button onclick="teste()">Enviar aviso de teste ao celular</button></div>
  <ul id="avisos"></ul></div>
<script>
function $(id) { return document.getElementById(id); }
var senha = '';
function pedir() {
  if (!senha) senha = prompt('Senha do painel (deixe vazio se nao houver):') || '';
  return '&k=' + encodeURIComponent(senha);
}
function enviar(caminho) {
  fetch(caminho + pedir(), { method: 'POST' }).then(function (r) {
    if (r.status === 403) { senha = ''; alert('Senha incorreta.'); }
  });
}
function cmd(c) { enviar('/cmd?c=' + c); }
function teste() { enviar('/teste?x=1'); }
function barra(id, valor, limite) {
  var p = valor == null ? 0 : Math.min(100, valor / limite * 100);
  $(id).style.width = p + '%';
  $(id).style.background = valor >= limite ? '#b91c1c' : '#15803d';
}
var fonte = new EventSource('/events');
fonte.onmessage = function (e) {
  var d = JSON.parse(e.data);
  $('conexao').textContent = d.conectado ? '(broker conectado)' : '(sem broker)';
  $('estado').textContent = d.state;
  $('estado').className = 'estado ' + d.state;
  $('status').textContent = d.status;
  $('alarm').textContent = d.alarm;
  $('ack').textContent = d.ack || '-';
  var la = d.threshold_a || 0.15, lw = d.threshold_w || 30;
  $('a_txt').textContent = d.a_rms_g == null ? '-' : d.a_rms_g.toFixed(4) + ' / limiar ' + la;
  $('w_txt').textContent = d.w_rms_dps == null ? '-' : d.w_rms_dps.toFixed(2) + ' / limiar ' + lw;
  barra('a_bar', d.a_rms_g, la);
  barra('w_bar', d.w_rms_dps, lw);
  var ul = $('avisos'); ul.textContent = '';
  d.avisos.forEach(function (t) { var li = document.createElement('li'); li.textContent = t; ul.appendChild(li); });
};
</script></main></body></html>`;

// ---- Servidor web (somente neste PC) ----
const servidor = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'GET' && url.pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(PAGINA);
  } else if (req.method === 'GET' && url.pathname === '/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive'
    });
    res.write('data: ' + JSON.stringify(estado) + '\n\n');
    clientes.add(res);
    req.on('close', () => clientes.delete(res));
  } else if (req.method === 'POST' && !autorizado(url)) {
    res.writeHead(403); res.end('senha invalida');
  } else if (req.method === 'POST' && url.pathname === '/cmd') {
    const c = (url.searchParams.get('c') || '').toUpperCase();
    if (!COMANDOS.has(c)) { res.writeHead(400); res.end('comando invalido'); return; }
    cliente.publish(PREFIX + '/cmd', c, { retain: false });   // comandos sem retain
    res.writeHead(204); res.end();
  } else if (req.method === 'POST' && url.pathname === '/teste') {
    avisar('Boia: teste', 'Aviso de teste: o celular esta recebendo.', 'default', 'white_check_mark');
    res.writeHead(204); res.end();
  } else {
    res.writeHead(404); res.end('nao encontrado');
  }
});
servidor.listen(PORTA, HOST, () => {
  console.log('Painel em http://localhost:' + PORTA);
  if (HOST !== '127.0.0.1') {
    console.log('Rede: abra http://IP_DO_PC:' + PORTA + ' no celular (mesma rede).');
    if (!SENHA) console.warn('ATENCAO: sem SENHA, qualquer aparelho da rede pode armar/desarmar.');
  }
  if (NTFY_TOPIC === 'TROQUE_POR_UM_NOME_SECRETO') {
    console.warn('ATENCAO: defina NTFY_TOPIC (nome secreto do topico no ntfy).');
  }
});
