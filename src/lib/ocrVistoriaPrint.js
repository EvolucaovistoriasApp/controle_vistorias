import { createWorker } from 'tesseract.js';

const TIPOS_VISTORIA_CONHECIDOS = ['Entrada', 'Saída', 'Conferência'];

/**
 * Normaliza texto para comparação (sem acentos, minúsculo).
 */
export function normalizarTexto(valor = '') {
  return String(valor)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Converte data DD/MM/YYYY para YYYY-MM-DD (input type="date").
 */
export function dataBrParaIso(dataBr) {
  if (!dataBr) return '';
  const match = String(dataBr).match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (!match) return '';
  const [, dia, mes, ano] = match;
  return `${ano}-${mes}-${dia}`;
}

/**
 * Converte metragem "52,58" / "52.58 m²" para número decimal com ponto.
 */
export function parseMetragem(valor) {
  if (!valor) return '';
  const limpo = String(valor)
    .replace(/m[²2?]*/gi, '')
    .replace(/\s/g, '')
    .replace(',', '.');
  const num = parseFloat(limpo);
  if (Number.isNaN(num) || num < 0) return '';
  return String(num);
}

function pontuacaoMatch(consulta, candidato) {
  const qRaw = normalizarTexto(consulta);
  const c = normalizarTexto(candidato);
  if (!qRaw || !c) return 0;

  const q = qRaw
    .replace(/^imobiliaria\s+/, '')
    .replace(/^tipo\s+/, '')
    .replace(/^vistoriador\s+/, '')
    .trim();

  if (!q) return 0;

  // Compara também sem espaços: "IMOB 2000" ≈ "IMOB2000"
  const qCompact = q.replace(/\s+/g, '');
  const cCompact = c.replace(/\s+/g, '');

  if (c === q || cCompact === qCompact) return 100;
  if (c.startsWith(q) || q.startsWith(c) || cCompact.startsWith(qCompact) || qCompact.startsWith(cCompact)) return 95;
  if (c.includes(q) || q.includes(c) || cCompact.includes(qCompact) || qCompact.includes(cCompact)) return 90;

  const tokensQ = q.split(' ').filter(Boolean);
  const tokensC = c.split(' ').filter(Boolean);
  if (tokensQ.length === 0) return 0;

  const overlap = tokensQ.filter((tq) =>
    tokensC.some((tc) => tc === tq || tc.startsWith(tq) || tq.startsWith(tc))
  ).length;

  return Math.round((overlap / tokensQ.length) * 80);
}

/**
 * Localiza imobiliária pelo nome dentro do texto OCR bruto
 * (útil quando o print mostra só o badge, ex.: "IMOB 2000").
 */
function encontrarImobiliariaNoTexto(texto, imobiliarias = []) {
  if (!texto || !imobiliarias.length) return null;

  const textoN = normalizarTexto(texto);
  const textoCompacto = textoN.replace(/\s+/g, '');

  let melhor = null;
  let melhorScore = 0;

  imobiliarias.forEach((item) => {
    const nome = normalizarTexto(item.nome || '').replace(/^imobiliaria\s+/, '');
    if (!nome || nome.length < 3) return;

    const nomeCompacto = nome.replace(/\s+/g, '');
    let score = 0;

    if (textoN.includes(nome)) score = 100;
    else if (textoCompacto.includes(nomeCompacto)) score = 95;

    if (score < 95) return;

    // Preferir nomes mais longos para evitar match parcial fraco
    if (
      score > melhorScore ||
      (score === melhorScore &&
        melhor &&
        nomeCompacto.length > normalizarTexto(melhor.nome).replace(/\s+/g, '').length)
    ) {
      melhor = item;
      melhorScore = score;
    }
  });

  return melhor;
}

function extrairNomeImobiliaria(texto) {
  // Formato clássico curto: "Imobiliária Jacarandá" (quando Imobiliária é rótulo)
  const comPrefixo = texto.match(
    /(?:^|\n)\s*imobili[aá]ria\s+([A-Za-zÀ-ú0-9][A-Za-zÀ-ú0-9 .&'-]{1,60}?)(?=\s+metragem|\s+vistoriador|\s+data\s*e|\s+mob[ií]lia|\n|$)/i
  );
  if (comPrefixo) {
    const nome = limparNomeCapturado(comPrefixo[1]);
    // Evita capturar endereço/metragem
    if (nome && !pareceLogradouro(nome) && !/metragem/i.test(nome)) return nome;
  }

  // Badge na mesma linha da metragem (ex.: "IMOB 2000 ... Metragem" ou
  // "Pimentel de Mesquita Assessoria Jurídica e Imobiliária & Metragem")
  const antesMetragem = texto.match(
    /(?:^|\n)\s*([A-Za-zÀ-ú0-9][A-Za-zÀ-ú0-9 .&'/-]{2,120}?)\s*[&|]?\s*Metragem\s*:/i
  );
  if (antesMetragem) {
    const nome = limparNomeCapturado(antesMetragem[1]);
    if (
      nome &&
      !pareceLogradouro(nome) &&
      !/metragem/i.test(nome) &&
      !/^(entrada|sa[ií]da|finalizada|confer[eê]ncia|vistoria|tipo)\b/i.test(nome)
    ) {
      return nome;
    }
  }

  return '';
}

/**
 * Encontra o melhor item de uma lista pelo nome.
 */
export function encontrarMelhorMatch(texto, lista, { minimo = 70 } = {}) {
  if (!texto || !Array.isArray(lista) || lista.length === 0) {
    return { item: null, score: 0 };
  }

  let melhor = null;
  let melhorScore = 0;

  lista.forEach((item) => {
    const score = pontuacaoMatch(texto, item.nome || '');
    if (score > melhorScore) {
      melhorScore = score;
      melhor = item;
    }
  });

  if (melhorScore < minimo) {
    return { item: null, score: melhorScore };
  }

  return { item: melhor, score: melhorScore };
}

function limparNomeCapturado(valor) {
  return String(valor || '')
    .replace(/\b(metragem|vistoriador|data|hora|mobilia|mobília|tipo|fotos?)\b.*$/i, '')
    .replace(/^[^A-Za-zÀ-ú0-9]+/, '')
    .replace(/\s*[&|]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function limparLinhaEndereco(linha) {
  return String(linha || '')
    // Remove lixo de ícone/OCR no início (inclui O/0/Q/G e letras gregas/cirílicas parecidas)
    .replace(/^[\s|Oo0©®•·\-–—QG)(ΘОο°]+/i, '')
    .replace(/^[^A-Za-zÀ-ú0-9]{1,6}/, '')
    .replace(/\s*[&|]?\s*Mob[ií]lia:.*$/i, '')
    .replace(/\s*[&|]?\s*Metragem\s*:.*$/i, '')
    .replace(/\s*\[\d.*$/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function pareceLogradouro(linha) {
  // Aceita variações comuns do OCR: RVA, RUÁ, R. etc.
  return /^(rua|ruá|rva|r\.?\s*ua|av\.?|avenida|travessa|alameda|estrada|rodovia|pra[cç]a)\b/i.test(
    String(linha || '').trim()
  );
}

/**
 * Extrai só os dígitos do título "Vistoria #837" → "837".
 * Cobre ruídos comuns do OCR (# virando 4/H/N, espaços, acentos).
 */
function extrairCodigo(texto) {
  const bruto = String(texto || '');
  // Cabeçalho costuma estar no início; limita o escopo para evitar falsos positivos
  const inicio = bruto.slice(0, 220);

  const veioDeHashOcr =
    /v[ií1l]stor[ií1l]a\s*[Hh]\s*\d/i.test(inicio) ||
    /v[ií1l]stor[ií1l]a\s*[48]\d{3,5}\b/i.test(inicio);

  const cabeca = inicio
    .replace(/[＃№]/g, '#')
    // "#837" às vezes vira "H837" / "N837"
    .replace(/(v[ií1l]stor[ií1l]a)\s*[Hh]\s*(?=\d{2,6}\b)/gi, '$1 #')
    .replace(/(v[ií1l]stor[ií1l]a)\s*n[ºo°.]?\s*(?=\d{2,6}\b)/gi, '$1 #');

  // Só considera "#" legível se já existia no texto original (não veio do OCR "H")
  const temHashLegivel =
    /v[ií1l]stor[ií1l]a\s*#\s*\d/i.test(inicio) ||
    (/v[ií1l]stor[ií1l]a\s*#\s*\d/i.test(cabeca) && !veioDeHashOcr);

  const patterns = [
    /v[ií1l]stor[ií1l]a\s*#\s*(\d{2,6})\b/i,
    /v[ií1l]stor[ií1l]a\s*[:.\-–—]\s*(\d{2,6})\b/i,
    /v[ií1l]stor[ií1l]a\s+(?:n[ºo°.]?|num\.?|nro\.?|numero)?\s*#?\s*(\d{2,6})\b/i,
    /v[ií1l]stor[ií1l]a[^\d]{0,12}(\d{2,6})\b/i,
    /#\s*(\d{2,6})\b/
  ];

  for (const re of patterns) {
    const match = cabeca.match(re) || bruto.match(re);
    if (!match) continue;

    let codigo = match[1];

    // OCR frequente: "#" lido como "4"/"8"/"H8" colado → "Vistoria 4837" / "H8840"
    if (
      !temHashLegivel &&
      codigo.length === 4 &&
      /^[48]/.test(codigo) &&
      /v[ií1l]stor[ií1l]a\s*[H#48]\d{3,5}\b/i.test(cabeca)
    ) {
      codigo = codigo.slice(1);
    }

    if (/^\d{2,6}$/.test(codigo)) {
      return codigo;
    }
  }

  return '';
}

function extrairTipoVistoria(texto, linhas) {
  const textoN = ` ${normalizarTexto(texto)} `;

  for (const tipo of TIPOS_VISTORIA_CONHECIDOS) {
    const n = normalizarTexto(tipo);
    if (textoN.includes(` ${n} `) || textoN.includes(` ${n}\n`)) {
      return tipo;
    }
  }

  // Fallback: tokens curtos no topo (badges), com similaridade simples
  const topo = linhas.slice(0, 10).join(' ');
  const tokens = topo.split(/[\s,|]+/).filter((t) => t.length >= 4 && t.length <= 14);

  let melhor = '';
  let melhorScore = 0;
  tokens.forEach((token) => {
    TIPOS_VISTORIA_CONHECIDOS.forEach((tipo) => {
      const score = pontuacaoMatch(token, tipo);
      if (score > melhorScore) {
        melhorScore = score;
        melhor = tipo;
      }
    });
  });

  return melhorScore >= 70 ? melhor : '';
}

function pontuarCandidatoEndereco(s) {
  let sc = (s.match(/,/g) || []).length * 15 + s.length;
  if (/-\s*[A-Z]{2}\b/.test(s)) sc += 50;
  if (pareceLogradouro(s)) sc += 30;
  if (/\d/.test(s)) sc += 10;
  if (/metragem|imobiliaria|assessoria|vistoriador/i.test(s)) sc -= 120;
  return sc;
}

function rejeitarCandidatoEndereco(linha) {
  const n = normalizarTexto(linha);
  if (!n || n.length < 12) return true;
  if (/metragem|vistoriador|data e hora|\bfotos\b|\bvideos\b|filmagem|assessoria|juridica/.test(n)) {
    return true;
  }
  if (/^(vistoria|entrada|saida|finalizada|tipo|imobiliaria|centro|\d+\s*fotos)/.test(n)) return true;
  if (/\bimobiliaria\b/.test(n) && !pareceLogradouro(linha)) return true;
  return false;
}

/**
 * Fallback robusto: procura endereço no texto OCR inteiro
 * (útil quando a leitura por linha falha no navegador).
 */
function extrairEnderecoDoTexto(texto) {
  const bruto = String(texto || '').replace(/\s+/g, ' ');

  const padroes = [
    // Logradouro completo até UF: "RUA MARQUES DE PARANA, 59, centro, 402, Niterói - RJ"
    /\b((?:RUA|RUÁ|RVA|AV\.?|AVENIDA|TRAVESSA|ALAMEDA|ESTRADA|RODOVIA|PRA[CÇ]A)\s+[A-Za-zÀ-ú0-9][A-Za-zÀ-ú0-9\s.,-]{8,140}?-\s*[A-Z]{2})\b/i,
    // Sem UF, mas com vírgulas e número
    /\b((?:RUA|RUÁ|RVA|AV\.?|AVENIDA|TRAVESSA|ALAMEDA|ESTRADA|RODOVIA|PRA[CÇ]A)\s+[A-Za-zÀ-ú0-9][A-Za-zÀ-ú0-9\s.,-]{8,140}?,\s*\d{1,6}[A-Za-zÀ-ú0-9\s.,-]{3,80})/i
  ];

  for (const re of padroes) {
    const match = bruto.match(re);
    if (!match) continue;
    const limpo = limparLinhaEndereco(match[1]);
    if (!rejeitarCandidatoEndereco(limpo)) return limpo;
  }

  return '';
}

function extrairEndereco(linhas, textoCompleto = '') {
  const candidatos = [];

  for (let i = 0; i < linhas.length; i += 1) {
    let linha = limparLinhaEndereco(linhas[i]);
    if (rejeitarCandidatoEndereco(linha)) continue;

    // Preferência: começa com logradouro
    // Fallback de linha: tem vírgulas + número + UF (mesmo se o OCR perder "RUA")
    const temEstrutura =
      pareceLogradouro(linha) ||
      ((linha.match(/,/g) || []).length >= 2 && /\d/.test(linha) && /-\s*[A-Z]{2}\b/.test(linha));

    if (!temEstrutura) continue;

    // Junta continuação quebrada pelo OCR (ex.: "RECREIO DOS" + "BANDEIRANTES, APT 102, … - RJ")
    let j = i + 1;
    while (j < linhas.length && j <= i + 2) {
      const proxima = limparLinhaEndereco(linhas[j]);
      const pn = normalizarTexto(proxima);
      if (!proxima || !pn) break;
      if (/^(tipo|data|vistoriador|metragem|mobilia|fotos|videos|vistoria|entrada)/.test(pn)) break;
      if (/metragem|mobilia|\bfotos\b|\bvideos\b/.test(pn)) break;

      const continuaEndereco =
        /,\s*\d/.test(proxima) ||
        /-\s*[A-Z]{2}\b/.test(proxima) ||
        /^(apto?|bl\.?|bloco|casa|sala|loja|bandeirantes|centro|santa|niteroi|rio)\b/i.test(proxima) ||
        (/^[A-Za-zÀ-ú\s.,-]+$/i.test(proxima) && proxima.length <= 60 && !pareceLogradouro(proxima));

      if (!continuaEndereco) break;

      linha = `${linha} ${proxima}`.replace(/\s{2,}/g, ' ').trim();
      j += 1;
    }

    if (!rejeitarCandidatoEndereco(linha)) {
      candidatos.push(linha);
    }
  }

  if (candidatos.length > 0) {
    candidatos.sort((a, b) => pontuarCandidatoEndereco(b) - pontuarCandidatoEndereco(a));
    return candidatos[0];
  }

  // Fallback no texto corrido
  return extrairEnderecoDoTexto(textoCompleto);
}

/**
 * Extrai campos brutos do texto OCR do print da vistoria.
 */
export function parseTextoVistoria(textoOcr = '') {
  const texto = String(textoOcr).replace(/\r/g, '\n');
  const linhas = texto
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const resultado = {
    codigo: '',
    dataVistoria: '',
    imobiliaria: '',
    vistoriador: '',
    tipoImovel: '',
    tipoVistoria: '',
    tipoMobilia: '',
    endereco: '',
    area: '',
    temVideos: false,
    textoBruto: texto
  };

  resultado.codigo = extrairCodigo(texto);

  const dataMatch = texto.match(/data\s*e?\s*hora\s*:?\s*(\d{2}\/\d{2}\/\d{4})/i);
  if (dataMatch) {
    resultado.dataVistoria = dataBrParaIso(dataMatch[1]);
  }

  resultado.imobiliaria = extrairNomeImobiliaria(texto);

  const vistMatch = texto.match(
    /vistoriador\s*:?\s*(.+?)(?=\s+metragem|\s+mob[ií]lia|\s+data\s*e|\n|$)/i
  );
  if (vistMatch) {
    resultado.vistoriador = limparNomeCapturado(vistMatch[1]);
  }

  const tipoImovelMatch = texto.match(/tipo\s*:?\s*([a-zà-ú\s]+?)(?:\s*\/|\s*\d|$)/i);
  if (tipoImovelMatch) {
    resultado.tipoImovel = tipoImovelMatch[1].trim();
  }

  const mobiliaMatch = texto.match(
    /mob[ií]lia\s*:?\s*(.+?)(?=\s+\d+\s*fotos|\s+metragem|\n|$)/i
  );
  if (mobiliaMatch) {
    resultado.tipoMobilia = limparNomeCapturado(mobiliaMatch[1]);
  }

  const metragemMatch = texto.match(/metragem\s*:?\s*([\d.,]+)/i);
  if (metragemMatch) {
    resultado.area = parseMetragem(metragemMatch[1]);
  }

  resultado.tipoVistoria = extrairTipoVistoria(texto, linhas);
  resultado.endereco = extrairEndereco(linhas, texto);

  // Filmagem: "16 vídeos" / "vídeos (54 MB)" → marca.
  // "Sem fotos nem vídeos" → NÃO marca.
  resultado.temVideos = detectarTemVideos(texto);

  return resultado;
}

/**
 * Detecta presença real de vídeos no print, sem confundir com a frase negativa.
 */
function detectarTemVideos(texto) {
  const textoNorm = normalizarTexto(texto);

  // Frases negativas explícitas
  if (
    /sem\s+fotos?\s+nem\s+videos?/.test(textoNorm) ||
    /sem\s+fotos?\s+e\s+videos?/.test(textoNorm) ||
    /sem\s+videos?/.test(textoNorm) ||
    /nenhum\s+video/.test(textoNorm)
  ) {
    return false;
  }

  // Contagem: "16 vídeos", "16videos", "cx 16 vídeos"
  if (/\b\d{1,4}\s*videos?\b/.test(textoNorm)) return true;
  if (/\b\d{1,4}\s*v[ií]deos?\b/i.test(texto)) return true;

  // Tamanho típico de vídeos: "vídeos (54.92 MB)"
  if (/\bv[ií]deos?\s*\(\s*[\d.,]+\s*mb\s*\)/i.test(texto)) return true;
  if (/\bvideos?\s+[\d\s.,]+\s*mb\b/.test(textoNorm)) return true;

  // Fallback: palavra "vídeos" perto de "fotos", sem "sem" antes
  // (OCR do navegador às vezes perde o número por causa do texto cinza)
  if (
    /\bfotos?\b[\s\S]{0,40}\bvideos?\b/.test(textoNorm) &&
    !/\bsem\b[\s\S]{0,30}\bvideos?\b/.test(textoNorm)
  ) {
    return true;
  }

  return false;
}

/**
 * Mapeia campos extraídos para IDs do formulário + relatório de preenchimento.
 */
export function mapearParaFormulario(extraido, catalogs = {}) {
  const {
    imobiliarias = [],
    vistoriadores = [],
    tiposImovel = [],
    tiposVistoria = [],
    tiposMobilia = []
  } = catalogs;

  const formPatch = {};
  const preenchidos = [];
  const naoEncontrados = [];
  const avisos = [];

  if (extraido.codigo) {
    formPatch.codigo = extraido.codigo;
    preenchidos.push('Código');
  }

  if (extraido.dataVistoria) {
    formPatch.dataVistoria = extraido.dataVistoria;
    preenchidos.push('Data da Vistoria');
  }

  if (extraido.endereco) {
    formPatch.endereco = extraido.endereco;
    preenchidos.push('Endereço');
  }

  if (extraido.area) {
    formPatch.area = extraido.area;
    preenchidos.push('Área do Imóvel');
  }

  if (extraido.temVideos) {
    formPatch.isFilmagem = true;
    preenchidos.push('Filmagem');
  }

  const matchCampo = (label, texto, lista, campoId) => {
    if (!texto) return;
    const { item, score } = encontrarMelhorMatch(texto, lista);
    if (item) {
      formPatch[campoId] = item.id;
      preenchidos.push(label);
      if (score < 90) {
        avisos.push(`${label}: correspondente aproximado "${item.nome}"`);
      }
    } else {
      naoEncontrados.push(`${label} ("${texto}")`);
    }
  };

  matchCampo('Imobiliária', extraido.imobiliaria, imobiliarias, 'imobiliariaId');

  // Fallback: badge sem prefixo "Imobiliária" (ex.: "IMOB 2000")
  if (!formPatch.imobiliariaId && extraido.textoBruto) {
    const encontrada = encontrarImobiliariaNoTexto(extraido.textoBruto, imobiliarias);
    if (encontrada) {
      formPatch.imobiliariaId = encontrada.id;
      preenchidos.push('Imobiliária');
    } else if (extraido.imobiliaria) {
      // já registrado em naoEncontrados pelo matchCampo
    }
  }

  matchCampo('Vistoriador', extraido.vistoriador, vistoriadores, 'vistoriadorId');
  matchCampo('Tipo de Imóvel', extraido.tipoImovel, tiposImovel, 'tipoImovelId');
  matchCampo('Tipo de Vistoria', extraido.tipoVistoria, tiposVistoria, 'tipoVistoriaId');
  matchCampo('Tipo de Mobília', extraido.tipoMobilia, tiposMobilia, 'tipoMobiliaId');

  return { formPatch, preenchidos, naoEncontrados, avisos, extraido };
}

/**
 * Melhora contraste/escala da imagem no browser antes do OCR.
 */
export async function preprocessarImagemParaOcr(imagem) {
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') {
    return imagem;
  }

  try {
    const bitmap = await createImageBitmap(imagem);
    const scale = bitmap.width < 1200 ? 2.2 : 1.6;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const { data } = imgData;
    for (let i = 0; i < data.length; i += 4) {
      const cinza = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
      // Contraste suave: não apaga texto cinza claro (ex.: "16 vídeos")
      let contraste = cinza;
      if (cinza > 210) contraste = 255;
      else if (cinza < 110) contraste = Math.max(0, cinza * 0.8);
      else if (cinza > 150 && cinza <= 210) contraste = Math.min(255, cinza * 0.72);
      data[i] = contraste;
      data[i + 1] = contraste;
      data[i + 2] = contraste;
    }
    ctx.putImageData(imgData, 0, 0);
    bitmap.close?.();

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    return blob || imagem;
  } catch (error) {
    console.warn('Falha no pré-processamento da imagem; usando original.', error);
    return imagem;
  }
}

/**
 * Executa OCR no navegador (sem upload/armazenamento).
 * @param {File|Blob|string} imagem
 * @param {(progress: number) => void} onProgress - 0 a 100
 */
export async function extrairDadosDoPrint(imagem, onProgress) {
  // Idioma servido localmente em /por.traineddata (pasta public) — reduz dependência do CDN
  const publicBase = (process.env.PUBLIC_URL || '').replace(/\/$/, '');
  const langPath = `${typeof window !== 'undefined' ? window.location.origin : ''}${publicBase}`;

  const worker = await createWorker('por', 1, {
    langPath,
    logger: (m) => {
      if (m.status === 'recognizing text' && typeof m.progress === 'number' && onProgress) {
        onProgress(Math.round(m.progress * 100));
      }
    }
  });

  try {
    if (onProgress) onProgress(3);
    const imagemProcessada = await preprocessarImagemParaOcr(imagem);

    await worker.setParameters({
      tessedit_pageseg_mode: '6',
      preserve_interword_spaces: '1'
    });

    if (onProgress) onProgress(8);
    const {
      data: { text }
    } = await worker.recognize(imagemProcessada);
    if (onProgress) onProgress(100);
    return parseTextoVistoria(text);
  } finally {
    await worker.terminate();
  }
}
