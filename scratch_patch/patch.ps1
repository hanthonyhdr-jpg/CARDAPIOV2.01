$ErrorActionPreference = 'Stop'
$path = 'i:\GERADOR DE CARDAPIO ONLINE - Copia\gerador_cardapio online.html'
$enc = New-Object System.Text.UTF8Encoding($false)
$raw = [System.IO.File]::ReadAllText($path, $enc)
$nl = if ($raw.Contains("`r`n")) { "`r`n" } else { "`n" }
$lines = New-Object 'System.Collections.Generic.List[string]'
$lines.AddRange([string[]]($raw -split "`r?`n"))

function Splice($start, $end, $expect, $text) {
  # substitui linhas start..end (1-indexado). end = start-1 => inserção antes de start
  if ($expect -ne '') {
    $chk = $script:lines[$start - 1]
    if (-not $chk.Contains($expect)) { throw "Linha $start nao contem '$expect' : $chk" }
  }
  $count = $end - $start + 1
  if ($count -gt 0) { $script:lines.RemoveRange($start - 1, $count) }
  $new = [string[]]($text -split "`r?`n")
  $script:lines.InsertRange($start - 1, $new)
}

# ───────────────────────── CLIENTE: enviarPedido ─────────────────────────
$f1643 = @'
  if (ref)   msg += '📌 Ref: ' + ref + '\\n';
  const cidadeCli = document.getElementById('fCidade').value.trim();
  if (cidadeCli) msg += '🏙️ Cidade: ' + cidadeCli + '\\n';
  if (FRETE_ATIVO && frete.calculado && !frete.aCombinar) msg += '🛣️ Distância: ' + fmtKm(frete.km) + ' km' + (frete.estimado ? ' (aprox.)' : '') + '\\n';
  msg += '🗺️ Mapa: https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([rua + ', ' + num, bairro, cidadeCli, cep].filter(Boolean).join(', ')) + '\\n';
  }
'@
Splice 1643 1643 'Ref: ' $f1643

$f1633 = @'
  if (modoEntrega === 'retirada') {
    msg += '🏪 *RETIRADA NO LOCAL*\\n';
    msg += '📍 ' + [EMPRESA.endereco, EMPRESA.cidade].filter(Boolean).join(' — ') + '\\n';
  } else {
  msg += '📍 *ENDEREÇO DE ENTREGA*\\n';
'@
Splice 1633 1633 'ENDERE' $f1633

$f1628 = @'
  const taxaMsg = taxaAtual();
  if (modoEntrega === 'entrega' && FRETE_ATIVO) {
    msg += '\\n🧾 Subtotal: R$ ' + total.toFixed(2).replace('.',',');
    msg += frete.aCombinar ? '\\n🛵 Taxa de entrega: *a combinar*' : '\\n🛵 Taxa de entrega: R$ ' + taxaMsg.toFixed(2).replace('.',',');
  }
  msg += '\\n💰 *TOTAL DO PEDIDO: R$ ' + (total + taxaMsg).toFixed(2).replace('.',',') + '*' + (frete.aCombinar && modoEntrega === 'entrega' ? ' (sem entrega)' : '') + '\\n';
'@
Splice 1628 1628 'TOTAL DO PEDIDO' $f1628

$f1608 = @'
  if (!validarStep2()) { mudarStep(2); return; }
'@
Splice 1608 1611 'if (!nome || !tel' $f1608

# ───────────────────────── CLIENTE: entrega/frete + validarStep2 ─────────────────────────
$f1576 = @'
// ── ENTREGA / FRETE (rota por CEP) ──
const FRETE_ATIVO = (EMPRESA.valorKm > 0 || EMPRESA.minimo > 0);
let modoEntrega = 'entrega';
let frete = { calculado:false, calculando:false, taxa:0, km:0, estimado:false, fora:false, aCombinar:false, erro:'' };
let empCoord = (EMPRESA.lat && EMPRESA.lng) ? { lat: EMPRESA.lat, lng: EMPRESA.lng } : null;
let cliUF = '';
let calcSeq = 0;
let calcTimer = null;

function val(id) { return document.getElementById(id).value.trim(); }
function cepDigitos() { return document.getElementById('fCep').value.replace(/\\D/g,''); }
function fmtMoeda(n) { return 'R$ ' + n.toFixed(2).replace('.',','); }
function fmtKm(n) { return n.toFixed(1).replace('.',','); }
function taxaAtual() {
  return (modoEntrega === 'entrega' && FRETE_ATIVO && frete.calculado && !frete.aCombinar) ? frete.taxa : 0;
}

function initEntrega() {
  if (EMPRESA.retirada === false) document.getElementById('modoEntrega').style.display = 'none';
  const loja = [EMPRESA.endereco, EMPRESA.cidade].filter(Boolean).join(' — ');
  document.getElementById('retiradaInfo').innerHTML = '🏪 <b>Retire seu pedido na loja</b><br>' + esc(loja || 'Endereço da loja') + '<br><span>Sem taxa de entrega.</span>';
  renderFreteBox();
}

function setModoEntrega(m) {
  modoEntrega = m;
  document.getElementById('modoBtnEntrega').classList.toggle('active', m === 'entrega');
  document.getElementById('modoBtnRetirada').classList.toggle('active', m === 'retirada');
  document.getElementById('enderecoBox').style.display = m === 'entrega' ? 'block' : 'none';
  document.getElementById('retiradaInfo').style.display = m === 'retirada' ? 'block' : 'none';
  renderFreteBox();
  if (m === 'entrega' && FRETE_ATIVO && !frete.calculado && cepDigitos().length === 8) agendarCalculo(0);
}

function onCepInput(el) {
  maskCep(el);
  const d = cepDigitos();
  if (d.length === 8) { buscarCepCliente(d); }
  else { document.getElementById('cepStatus').textContent = ''; invalidarFrete(); }
}

function invalidarFrete() {
  calcSeq++;
  clearTimeout(calcTimer);
  frete = { calculado:false, calculando:false, taxa:0, km:0, estimado:false, fora:false, aCombinar:false, erro:'' };
  renderFreteBox();
}

async function buscarCepCliente(d) {
  const st = document.getElementById('cepStatus');
  st.textContent = '🔎 Buscando CEP…';
  const r = await viaCEP(d);
  if (cepDigitos() !== d) return;
  if (!r) { st.textContent = '⚠️ CEP não localizado — preencha o endereço manualmente.'; agendarCalculo(300); return; }
  if (r.rua) document.getElementById('fRua').value = r.rua;
  if (r.bairro) document.getElementById('fBairro').value = r.bairro;
  document.getElementById('fCidade').value = r.cidade || '';
  cliUF = r.uf || '';
  st.textContent = '✅ ' + [r.rua, r.bairro, (r.cidade || '') + '/' + (r.uf || '')].filter(Boolean).join(' — ');
  if (!val('fNumero')) document.getElementById('fNumero').focus();
  agendarCalculo(300);
}

function agendarCalculo(delay) {
  invalidarFrete();
  if (!FRETE_ATIVO || modoEntrega !== 'entrega') return;
  if (cepDigitos().length !== 8) return;
  frete.calculando = true;
  renderFreteBox();
  calcTimer = setTimeout(calcularEntrega, delay === undefined ? 900 : delay);
}

async function calcularEntrega() {
  if (!FRETE_ATIVO || modoEntrega !== 'entrega') return;
  const cep = cepDigitos();
  if (cep.length !== 8) { renderFreteBox(); return; }
  const seq = ++calcSeq;
  frete = { calculado:false, calculando:true, taxa:0, km:0, estimado:false, fora:false, aCombinar:false, erro:'' };
  renderFreteBox();
  try {
    if (!empCoord) {
      empCoord = await geocodeBR({ rua:EMPRESA.rua, numero:EMPRESA.numero, bairro:EMPRESA.bairro, cidade:EMPRESA.cidadeNome, uf:EMPRESA.uf, cep:EMPRESA.cep });
    }
    if (!empCoord) throw new Error('Não foi possível localizar o endereço da loja no mapa.');
    const dest = await geocodeBR({ rua:val('fRua'), numero:val('fNumero'), bairro:val('fBairro'), cidade:val('fCidade') || EMPRESA.cidadeNome, uf:cliUF || EMPRESA.uf, cep:cep });
    if (seq !== calcSeq) return;
    if (!dest) throw new Error('Não encontramos esse endereço no mapa. Confira o CEP e o número.');
    const rota = await rotaKm(empCoord, dest);
    if (seq !== calcSeq) return;
    const f = calcFrete(rota.km, { valorKm:EMPRESA.valorKm, minimo:EMPRESA.minimo, raio:EMPRESA.raio });
    frete = {
      calculado:true, calculando:false, taxa:f.taxa, km:rota.km, minAplicado:f.minAplicado,
      estimado: !!rota.estimado || dest.precisao === 'bairro' || dest.precisao === 'cep',
      fora:f.fora, aCombinar:false, erro:''
    };
  } catch (e) {
    if (seq !== calcSeq) return;
    frete = { calculado:false, calculando:false, taxa:0, km:0, estimado:false, fora:false, aCombinar:false, erro:(e && e.message) || 'Falha ao calcular a entrega.' };
  }
  renderFreteBox();
}

function taxaACombinar() {
  frete = { calculado:true, calculando:false, taxa:0, km:0, estimado:false, fora:false, aCombinar:true, erro:'' };
  renderFreteBox();
}

function renderFreteBox() {
  const box = document.getElementById('freteBox');
  if (!box) return;
  if (modoEntrega !== 'entrega' || !FRETE_ATIVO) { box.style.display = 'none'; return; }
  box.style.display = 'block';
  let h;
  const regra = 'R$ ' + (EMPRESA.valorKm || 0).toFixed(2).replace('.',',') + ' por km' + (EMPRESA.minimo > 0 ? ' • mínimo R$ ' + EMPRESA.minimo.toFixed(2).replace('.',',') : '');
  if (frete.calculando) {
    h = '<div class="frete-line"><span class="spin"></span> Calculando a rota até você…</div>';
  } else if (frete.calculado && frete.aCombinar) {
    h = '<div class="frete-ok"><div class="frete-row"><span>🛵 Taxa de entrega</span><b>A combinar no WhatsApp</b></div></div>';
  } else if (frete.calculado && frete.fora) {
    h = '<div class="frete-bad">🚫 Fora da área de entrega: ' + fmtKm(frete.km) + ' km (máximo ' + fmtKm(EMPRESA.raio) + ' km). Escolha “Retirar no local”.</div>';
  } else if (frete.calculado) {
    h = '<div class="frete-ok">' +
      '<div class="frete-row"><span>🛣️ Distância de carro' + (frete.estimado ? ' (aprox.)' : '') + '</span><b>' + fmtKm(frete.km) + ' km</b></div>' +
      '<div class="frete-row"><span>🛵 Taxa de entrega</span><b>' + fmtMoeda(frete.taxa) + '</b></div>' +
      '<div class="frete-note">' + (frete.minAplicado ? 'Aplicado o valor mínimo da corrida. ' : '') + regra + '</div></div>';
  } else if (frete.erro) {
    h = '<div class="frete-bad">⚠️ ' + esc(frete.erro) + '</div>' +
      '<div class="frete-actions"><button type="button" class="frete-btn" onclick="calcularEntrega()">🔄 Tentar novamente</button>' +
      '<button type="button" class="frete-btn alt" onclick="taxaACombinar()">Combinar taxa no WhatsApp</button></div>';
  } else {
    h = '<div class="frete-hint">📍 Informe o CEP e o número para calcular a taxa de entrega automaticamente.<br>' + regra + '</div>';
  }
  box.innerHTML = h;
}

// ── VALIDAR STEP 2 ──
function validarStep2() {
  const req = { fNome:'Nome', fTelefone:'Telefone' };
  if (modoEntrega === 'entrega') {
    if (FRETE_ATIVO) req.fCep = 'CEP';
    req.fRua = 'Rua'; req.fNumero = 'Número'; req.fBairro = 'Bairro';
  }
  for (const [id, label] of Object.entries(req)) {
    if (!document.getElementById(id).value.trim()) {
      alert('Preencha o campo: ' + label);
      document.getElementById(id).focus();
      return false;
    }
  }
  if (modoEntrega === 'entrega' && FRETE_ATIVO) {
    if (cepDigitos().length !== 8) { alert('Informe um CEP válido (8 dígitos).'); document.getElementById('fCep').focus(); return false; }
    if (frete.calculando) { alert('Aguarde, estamos calculando a taxa de entrega…'); return false; }
    if (!frete.calculado) { calcularEntrega(); alert('Calculando a taxa de entrega. Confira o valor e continue.'); return false; }
    if (frete.fora) { alert('Endereço fora da área de entrega. Escolha “Retirar no local”.'); return false; }
  }
  return true;
}
'@
Splice 1576 1587 'VALIDAR STEP 2' $f1576

# ───────────────────────── CLIENTE: resumo final com frete ─────────────────────────
$f1544 = @'
  if (modoEntrega === 'entrega' && FRETE_ATIVO && frete.calculado) {
    document.getElementById('finalResumo').innerHTML += '<div style="display:flex;justify-content:space-between;font-size:0.83rem;margin-top:6px;padding-top:6px;border-top:1px dashed var(--border-dark)"><span>🛵 Entrega' + (frete.aCombinar ? '' : ' (' + fmtKm(frete.km) + ' km)') + '</span><span style="font-weight:700">' + (frete.aCombinar ? 'a combinar' : fmtMoeda(frete.taxa)) + '</span></div>';
  } else if (modoEntrega === 'retirada') {
    document.getElementById('finalResumo').innerHTML += '<div style="display:flex;justify-content:space-between;font-size:0.83rem;margin-top:6px;padding-top:6px;border-top:1px dashed var(--border-dark)"><span>🏪 Retirada no local</span><span style="font-weight:700">Grátis</span></div>';
  }
  document.getElementById('finalTotal').textContent = 'R$ ' + (total + taxaAtual()).toFixed(2).replace('.',',');
'@
Splice 1544 1544 'finalTotal' $f1544

$f1495 = @'
  if (n === 3 && !validarStep2()) n = 2;
  [1,2,3].forEach(i => {
'@
Splice 1495 1495 '[1,2,3].forEach' $f1495

$f1222 = @'
  if (EMPRESA.taxa) meta.push('<span class="meta-item">🛵 Entrega: ' + EMPRESA.taxa + '</span>');
  else if (EMPRESA.valorKm > 0) meta.push('<span class="meta-item">🛵 Entrega: R$ ' + EMPRESA.valorKm.toFixed(2).replace('.',',') + '/km' + (EMPRESA.minimo > 0 ? ' (mín. R$ ' + EMPRESA.minimo.toFixed(2).replace('.',',') + ')' : '') + '</span>');
  else if (EMPRESA.minimo > 0) meta.push('<span class="meta-item">🛵 Entrega a partir de R$ ' + EMPRESA.minimo.toFixed(2).replace('.',',') + '</span>');
'@
Splice 1222 1222 'EMPRESA.taxa' $f1222

Splice 1167 1167 'renderHeader();' @'
  renderHeader();
  initEntrega();
'@

$f1031 = @'
${[fetchJSON, viaCEP, nominatim, geocodeBR, haversine, rotaKm, calcFrete].map(function (f) { return f.toString(); }).join('\n')}

// ── CATEGORIA ICONS & CORES ──
'@
Splice 1031 1031 'CATEGORIA ICONS' $f1031

[System.IO.File]::WriteAllText($path, ($lines -join $nl), $enc)
Write-Host 'PARTE 1 OK'
