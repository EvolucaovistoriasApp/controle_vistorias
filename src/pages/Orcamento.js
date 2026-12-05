import React, { useState, useEffect } from 'react';
import { Form, InputGroup, Spinner } from 'react-bootstrap';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faCalculator,
  faCheck,
  faCopy,
  faPrint,
  faArrowsRotate,
  faRulerCombined,
  faRoad,
  faPercent,
  faImage
} from '@fortawesome/free-solid-svg-icons';
import html2canvas from 'html2canvas';
import DashboardLayout from '../components/DashboardLayout';
import { tiposConsumoService } from '../lib/supabase';

const Orcamento = ({ deslogar, usuarioLogado }) => {
  const [tiposConsumo, setTiposConsumo] = useState([]);
  const [loading, setLoading] = useState(true);

  const [areaImovel, setAreaImovel] = useState('');
  const [creditoAvulso, setCreditoAvulso] = useState('1.85');
  const [taxasSelecionadas, setTaxasSelecionadas] = useState(new Set());
  const [taxasDeslocamentoSelecionadas, setTaxasDeslocamentoSelecionadas] = useState(new Set());

  const [resultadoCalculo, setResultadoCalculo] = useState(null);
  const [showResultado, setShowResultado] = useState(false);
  const [capturandoImagem, setCapturandoImagem] = useState(false);

  const taxasDeslocamento = [
    { id: 'desl_31_60', nome: 'Taxa de deslocamento 31 a 60 km', metros: 50, descricao: 'Adicional de 50m² para deslocamentos de 31 a 60km' },
    { id: 'desl_61_90', nome: 'Taxa de deslocamento 61 a 90 km', metros: 100, descricao: 'Adicional de 100m² para deslocamentos de 61 a 90km' },
    { id: 'desl_91_120', nome: 'Taxa de deslocamento 91 a 120 km', metros: 150, descricao: 'Adicional de 150m² para deslocamentos de 91 a 120km' },
    { id: 'desl_121_150', nome: 'Taxa de deslocamento 121 a 150 km', metros: 200, descricao: 'Adicional de 200m² para deslocamentos de 121 a 150km' }
  ];

  useEffect(() => {
    carregarTiposConsumo();
  }, []);

  const carregarTiposConsumo = async () => {
    setLoading(true);
    try {
      const result = await tiposConsumoService.listarTiposConsumo();
      if (result.success) {
        setTiposConsumo(result.data || []);
      } else {
        console.error('Erro ao carregar tipos de consumo:', result.error);
      }
    } catch (error) {
      console.error('Erro ao carregar dados:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleTaxa = (nomeCategoria, porcentagem) => {
    const novaSelecao = new Set(taxasSelecionadas);
    const chave = `${nomeCategoria}|${porcentagem}`;

    if (novaSelecao.has(chave)) {
      novaSelecao.delete(chave);
    } else {
      novaSelecao.add(chave);
    }

    setTaxasSelecionadas(novaSelecao);
  };

  const isTaxaSelecionada = (nomeCategoria, porcentagem) => {
    const chave = `${nomeCategoria}|${porcentagem}`;
    return taxasSelecionadas.has(chave);
  };

  const toggleTaxaDeslocamento = (taxaId) => {
    const novaSelecao = new Set(taxasDeslocamentoSelecionadas);

    if (novaSelecao.has(taxaId)) {
      novaSelecao.delete(taxaId);
    } else {
      novaSelecao.add(taxaId);
    }

    setTaxasDeslocamentoSelecionadas(novaSelecao);
  };

  const isTaxaDeslocamentoSelecionada = (taxaId) => {
    return taxasDeslocamentoSelecionadas.has(taxaId);
  };

  const calcularOrcamento = () => {
    if (!areaImovel || parseFloat(areaImovel) <= 0) {
      alert('Por favor, insira uma área válida para o imóvel.');
      return;
    }

    const area = parseFloat(areaImovel);
    const valorCredito = parseFloat(creditoAvulso) || 1.85;
    const valorBase = area * valorCredito;

    const adicionaisPercentuais = [];
    let totalAdicionaisPercentuais = 0;

    taxasSelecionadas.forEach((chave) => {
      const [nome, porcentagemStr] = chave.split('|');
      const porcentagem = parseFloat(porcentagemStr);
      const valorAdicional = (valorBase * porcentagem) / 100;

      adicionaisPercentuais.push({
        nome,
        porcentagem,
        valor: valorAdicional,
        tipo: 'percentual'
      });

      totalAdicionaisPercentuais += valorAdicional;
    });

    const taxasDeslocamentoAplicadas = [];
    let totalMetrosDeslocamento = 0;

    taxasDeslocamentoSelecionadas.forEach((taxaId) => {
      const taxa = taxasDeslocamento.find((t) => t.id === taxaId);
      if (taxa) {
        const valorTaxa = taxa.metros * valorCredito;

        taxasDeslocamentoAplicadas.push({
          nome: taxa.nome,
          metros: taxa.metros,
          valor: valorTaxa,
          tipo: 'deslocamento'
        });

        totalMetrosDeslocamento += taxa.metros;
      }
    });

    const totalValorDeslocamento = totalMetrosDeslocamento * valorCredito;
    const totalConsumoCreditos = area + totalMetrosDeslocamento + (totalAdicionaisPercentuais / valorCredito);
    const valorTotal = valorBase + totalAdicionaisPercentuais + totalValorDeslocamento;

    const resultado = {
      areaImovel: area,
      valorCreditoAvulso: valorCredito,
      valorBase,
      adicionaisPercentuais,
      totalAdicionaisPercentuais,
      taxasDeslocamento: taxasDeslocamentoAplicadas,
      totalMetrosDeslocamento,
      totalValorDeslocamento,
      totalConsumoCreditos,
      valorTotal,
      dataCalculo: new Date()
    };

    setResultadoCalculo(resultado);
    setShowResultado(true);
  };

  const limparFormulario = () => {
    setAreaImovel('');
    setCreditoAvulso('1.85');
    setTaxasSelecionadas(new Set());
    setTaxasDeslocamentoSelecionadas(new Set());
    setResultadoCalculo(null);
    setShowResultado(false);
  };

  const copiarOrcamento = () => {
    if (!resultadoCalculo) return;

    const adicionaisPercentuaisTexto = resultadoCalculo.adicionaisPercentuais?.length > 0
      ? resultadoCalculo.adicionaisPercentuais.map((ad) =>
          `• ${ad.nome} (+${ad.porcentagem}%): R$ ${ad.valor.toFixed(2)}`
        ).join('\n')
      : '';

    const taxasDeslocamentoTexto = resultadoCalculo.taxasDeslocamento?.length > 0
      ? resultadoCalculo.taxasDeslocamento.map((td) =>
          `• ${td.nome} (+${td.metros}m²): R$ ${td.valor.toFixed(2)}`
        ).join('\n')
      : '';

    const texto = `
ORÇAMENTO DE VISTORIA TÉCNICA
═══════════════════════════════════════

Área do imóvel: ${resultadoCalculo.areaImovel.toFixed(2)} m²
Valor do crédito avulso: R$ ${resultadoCalculo.valorCreditoAvulso.toFixed(2)}

${adicionaisPercentuaisTexto ? 'ADICIONAIS PERCENTUAIS:' : ''}
${adicionaisPercentuaisTexto}

${taxasDeslocamentoTexto ? 'TAXAS DE DESLOCAMENTO:' : ''}
${taxasDeslocamentoTexto}

${(adicionaisPercentuaisTexto || taxasDeslocamentoTexto) ? `
RESUMO:
Valor base: R$ ${resultadoCalculo.valorBase.toFixed(2)}
Total adicionais percentuais: R$ ${(resultadoCalculo.totalAdicionaisPercentuais || 0).toFixed(2)}
Total taxas de deslocamento: R$ ${(resultadoCalculo.totalValorDeslocamento || 0).toFixed(2)}
` : ''}
TOTAL DE CONSUMO: ${resultadoCalculo.totalConsumoCreditos.toFixed(2)} créditos
VALOR DA VISTORIA TÉCNICA: R$ ${resultadoCalculo.valorTotal.toFixed(2)}

Data do orçamento: ${resultadoCalculo.dataCalculo.toLocaleString('pt-BR')}
    `.trim();

    navigator.clipboard.writeText(texto).then(() => {
      alert('Orçamento copiado para a área de transferência!');
    }).catch(() => {
      alert('Erro ao copiar orçamento. Tente novamente.');
    });
  };

  const imprimirOrcamento = async () => {
    if (!resultadoCalculo) return;

    setCapturandoImagem(true);
    let originalStyle = null;

    try {
      const elemento = document.getElementById('resultado-orcamento');
      if (!elemento) {
        alert('Erro ao encontrar a área de resultado do orçamento.');
        return;
      }

      originalStyle = elemento.style.cssText;
      elemento.style.width = '480px';
      elemento.style.maxWidth = '480px';
      elemento.style.minWidth = '480px';

      await new Promise((resolve) => setTimeout(resolve, 100));

      const canvas = await html2canvas(elemento, {
        backgroundColor: '#ffffff',
        scale: 2,
        useCORS: true,
        allowTaint: true,
        removeContainer: true,
        logging: false,
        width: 480,
        height: elemento.offsetHeight,
        windowWidth: 480,
        windowHeight: elemento.offsetHeight + 50,
        x: 0,
        y: 0,
        scrollX: 0,
        scrollY: 0
      });

      elemento.style.cssText = originalStyle;

      canvas.toBlob(async (blob) => {
        if (blob) {
          try {
            if (navigator.clipboard && window.ClipboardItem) {
              await navigator.clipboard.write([
                new ClipboardItem({
                  'image/png': blob
                })
              ]);
              alert('Imagem do orçamento copiada para a área de transferência!');
            } else {
              const url = URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = url;
              link.download = `orcamento-vistoria-${new Date().toISOString().split('T')[0]}.png`;
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);
              URL.revokeObjectURL(url);
              alert('Imagem do orçamento baixada! Você pode compartilhá-la pelo WhatsApp.');
            }
          } catch (error) {
            console.error('Erro ao copiar imagem:', error);
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `orcamento-vistoria-${new Date().toISOString().split('T')[0]}.png`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
            alert('Imagem do orçamento baixada! Você pode compartilhá-la pelo WhatsApp.');
          }
        }
      }, 'image/png', 0.95);
    } catch (error) {
      console.error('Erro ao capturar imagem:', error);
      alert('Erro ao gerar imagem do orçamento. Tente novamente.');

      const elemento = document.getElementById('resultado-orcamento');
      if (elemento && originalStyle !== null) {
        elemento.style.cssText = originalStyle;
      }
    } finally {
      setCapturandoImagem(false);
    }
  };

  const formatMoney = (value) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);

  if (loading) {
    return (
      <DashboardLayout deslogar={deslogar} usuarioLogado={usuarioLogado}>
        <div className="dash-loading">
          <Spinner animation="border" />
          <p>Carregando dados de orçamento...</p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout deslogar={deslogar} usuarioLogado={usuarioLogado}>
      <div className="orc-page">
        <section className="orc-hero">
          <div className="orc-hero__copy">
            <p className="orc-kicker">Engenharia &amp; precificação</p>
            <h2>Calculadora de orçamento</h2>
            <p className="orc-hero__lead">
              Dimensione a vistoria técnica com área, adicionais e deslocamento — de forma clara para o cliente.
            </p>
          </div>
          <div className="orc-hero__stats">
            <div className="orc-stat">
              <span>Adicionais</span>
              <strong>{taxasSelecionadas.size}</strong>
            </div>
            <div className="orc-stat">
              <span>Deslocamento</span>
              <strong>{taxasDeslocamentoSelecionadas.size}</strong>
            </div>
          </div>
        </section>

        <div className="orc-layout">
          <section className="orc-panel">
            <header className="orc-panel__head">
              <div className="orc-panel__icon">
                <FontAwesomeIcon icon={faRulerCombined} />
              </div>
              <div>
                <h3>Dados do imóvel</h3>
                <p>Área e valor do crédito avulso</p>
              </div>
            </header>

            <div className="orc-fields">
              <Form.Group className="orc-field">
                <Form.Label>Área do imóvel</Form.Label>
                <InputGroup>
                  <Form.Control
                    type="number"
                    step="0.01"
                    value={areaImovel}
                    onChange={(e) => setAreaImovel(e.target.value)}
                    placeholder="Ex: 65.27"
                  />
                  <InputGroup.Text>m²</InputGroup.Text>
                </InputGroup>
              </Form.Group>

              <Form.Group className="orc-field">
                <Form.Label>Valor do crédito avulso</Form.Label>
                <InputGroup>
                  <InputGroup.Text>R$</InputGroup.Text>
                  <Form.Control
                    type="number"
                    step="0.01"
                    value={creditoAvulso}
                    onChange={(e) => setCreditoAvulso(e.target.value)}
                    placeholder="1.85"
                  />
                </InputGroup>
                <Form.Text className="orc-hint">Valor personalizado por cliente</Form.Text>
              </Form.Group>
            </div>

            <div className="orc-block">
              <header className="orc-block__head">
                <FontAwesomeIcon icon={faPercent} />
                <div>
                  <h4>Adicionais percentuais</h4>
                  <p>Condições técnicas do imóvel</p>
                </div>
              </header>

              <div className="orc-options">
                {tiposConsumo.length === 0 ? (
                  <p className="orc-empty">Nenhuma taxa adicional configurada</p>
                ) : (
                  tiposConsumo.map((tipo) => {
                    const isSelected = isTaxaSelecionada(tipo.nome, tipo.porcentagem);
                    return (
                      <button
                        key={tipo.id}
                        type="button"
                        className={`orc-option ${isSelected ? 'is-selected' : ''}`}
                        onClick={() => toggleTaxa(tipo.nome, tipo.porcentagem)}
                      >
                        <span className="orc-option__check" aria-hidden="true">
                          {isSelected && <FontAwesomeIcon icon={faCheck} />}
                        </span>
                        <span className="orc-option__body">
                          <strong>{tipo.nome}</strong>
                          <small>{tipo.descricao}</small>
                        </span>
                        <span className="orc-option__badge">+{tipo.porcentagem}%</span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="orc-block">
              <header className="orc-block__head">
                <FontAwesomeIcon icon={faRoad} />
                <div>
                  <h4>Taxas de deslocamento</h4>
                  <p>Adicional por distância de campo</p>
                </div>
              </header>

              <div className="orc-options">
                {taxasDeslocamento.map((taxa) => {
                  const isSelected = isTaxaDeslocamentoSelecionada(taxa.id);
                  return (
                    <button
                      key={taxa.id}
                      type="button"
                      className={`orc-option orc-option--mint ${isSelected ? 'is-selected' : ''}`}
                      onClick={() => toggleTaxaDeslocamento(taxa.id)}
                    >
                      <span className="orc-option__check" aria-hidden="true">
                        {isSelected && <FontAwesomeIcon icon={faCheck} />}
                      </span>
                      <span className="orc-option__body">
                        <strong>{taxa.nome}</strong>
                        <small>{taxa.descricao}</small>
                      </span>
                      <span className="orc-option__badge">+{taxa.metros}m²</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="orc-actions">
              <button
                type="button"
                className="dash-btn dash-btn--primary"
                onClick={calcularOrcamento}
                disabled={!areaImovel}
              >
                <FontAwesomeIcon icon={faCalculator} />
                Calcular orçamento
              </button>
              <button
                type="button"
                className="dash-btn dash-btn--ghost"
                onClick={limparFormulario}
              >
                <FontAwesomeIcon icon={faArrowsRotate} />
                Limpar formulário
              </button>
            </div>
          </section>

          <section className="orc-panel orc-panel--result">
            <header className="orc-panel__head">
              <div className="orc-panel__icon orc-panel__icon--mint">
                <FontAwesomeIcon icon={faCalculator} />
              </div>
              <div className="orc-panel__head-main">
                <div>
                  <h3>Resultado do orçamento</h3>
                  <p>Resumo técnico para envio ao cliente</p>
                </div>
                {showResultado && resultadoCalculo && (
                  <div className="orc-result-tools">
                    <button type="button" className="dash-btn dash-btn--ghost" onClick={copiarOrcamento}>
                      <FontAwesomeIcon icon={faCopy} />
                      Copiar
                    </button>
                    <button
                      type="button"
                      className="dash-btn dash-btn--ghost"
                      onClick={imprimirOrcamento}
                      disabled={capturandoImagem}
                    >
                      {capturandoImagem ? (
                        <>
                          <Spinner animation="border" size="sm" />
                          Gerando...
                        </>
                      ) : (
                        <>
                          <FontAwesomeIcon icon={faPrint} />
                          Print
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </header>

            {showResultado && resultadoCalculo ? (
              <>
                <div id="resultado-orcamento" className="orc-receipt">
                  <div className="orc-receipt__header">
                    <FontAwesomeIcon icon={faCalculator} />
                    <div>
                      <strong>Orçamento de vistoria técnica</strong>
                      <span>Controle de Vistorias</span>
                    </div>
                  </div>

                  <div className="orc-receipt__rows">
                    <div className="orc-receipt__row">
                      <span>Área do imóvel</span>
                      <strong>{resultadoCalculo.areaImovel.toFixed(2)} m²</strong>
                    </div>

                    {resultadoCalculo.adicionaisPercentuais?.length > 0 && (
                      <div className="orc-receipt__group">
                        <p>Adicionais percentuais</p>
                        {resultadoCalculo.adicionaisPercentuais.map((adicional, index) => (
                          <div className="orc-receipt__row" key={`ad-${index}`}>
                            <span>{adicional.nome} (+{adicional.porcentagem}%)</span>
                            <strong>{formatMoney(adicional.valor)}</strong>
                          </div>
                        ))}
                      </div>
                    )}

                    {resultadoCalculo.taxasDeslocamento?.length > 0 && (
                      <div className="orc-receipt__group">
                        <p>Taxas de deslocamento</p>
                        {resultadoCalculo.taxasDeslocamento.map((taxa, index) => (
                          <div className="orc-receipt__row" key={`td-${index}`}>
                            <span>{taxa.nome} (+{taxa.metros}m²)</span>
                            <strong>{formatMoney(taxa.valor)}</strong>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="orc-receipt__row">
                      <span>Total de consumo</span>
                      <strong>{resultadoCalculo.totalConsumoCreditos.toFixed(2)} créditos</strong>
                    </div>

                    <div className="orc-receipt__row">
                      <span>Valor do crédito avulso</span>
                      <strong>{formatMoney(resultadoCalculo.valorCreditoAvulso)}</strong>
                    </div>

                    <div className="orc-receipt__total">
                      <span>Valor da vistoria técnica</span>
                      <strong>{formatMoney(resultadoCalculo.valorTotal)}</strong>
                    </div>
                  </div>

                  <div className="orc-receipt__note">
                    <strong>Importante:</strong> com base nas informações fornecidas pelo cliente, o valor
                    da vistoria técnica fica em <strong>{formatMoney(resultadoCalculo.valorTotal)}</strong>.
                    As informações serão analisadas no local e o valor final pode sofrer ajustes.
                  </div>

                  <div className="orc-receipt__footer">
                    <FontAwesomeIcon icon={faCalculator} />
                    Orçamento calculado em {resultadoCalculo.dataCalculo.toLocaleString('pt-BR')}
                  </div>
                </div>

                <div className="orc-tip">
                  <FontAwesomeIcon icon={faImage} />
                  <div>
                    <strong>Dica de campo</strong>
                    <span>Use Print para gerar imagem e enviar no WhatsApp ao cliente.</span>
                  </div>
                </div>
              </>
            ) : (
              <div className="orc-placeholder">
                <div className="orc-placeholder__icon">
                  <FontAwesomeIcon icon={faCalculator} />
                </div>
                <h4>Aguardando cálculo</h4>
                <p>Preencha os dados e clique em “Calcular orçamento” para ver o resultado técnico.</p>
              </div>
            )}
          </section>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Orcamento;
