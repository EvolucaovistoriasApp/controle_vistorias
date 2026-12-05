import React, { useState, useEffect, useRef } from 'react';
import { Row, Col, Button, Table, Form, InputGroup, Modal, Alert, Spinner, Tab } from 'react-bootstrap';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPlus, faSearch, faTrash, faEdit, faBolt, faUserTie, faUsers, faCamera, faExpand, faTimes, faSync, faFilePdf, faMapMarkerAlt, faCalendarAlt, faBuilding, faFilter, faChevronDown, faChevronUp, faWallet, faReceipt } from '@fortawesome/free-solid-svg-icons';

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import DashboardLayout from '../components/DashboardLayout';
import PreencherComPrint from '../components/PreencherComPrint';
import { vistoriasService, imobiliariasService, vistoriadoresService, tiposService, tiposConsumoService, creditosService, migrationService, imagensVistoriaService, custosDiariosService } from '../lib/supabase';

const CATEGORIAS_CUSTO = [
  { value: 'transporte', label: 'Transporte' },
  { value: 'alimentacao', label: 'Alimentação' },
  { value: 'estacionamento', label: 'Estacionamento' },
  { value: 'material', label: 'Material' },
  { value: 'outros', label: 'Outros' }
];

const labelCategoriaCusto = (value) =>
  CATEGORIAS_CUSTO.find((item) => item.value === value)?.label || 'Outros';

const formatCurrencyBRL = (value) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);

// Hook para detectar se está em mobile
const useMediaQuery = (query) => {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);

  useEffect(() => {
    const mediaQuery = window.matchMedia(query);
    const handler = (event) => setMatches(event.matches);
    
    // Adicionar listener
    mediaQuery.addEventListener('change', handler);
    
    // Verificar imediatamente
    setMatches(mediaQuery.matches);
    
    return () => mediaQuery.removeEventListener('change', handler);
  }, [query]);

  return matches;
};

// Componente para upload de imagens da trena a laser
const ImageUploadTrena = ({ imagens, onImagensChange, maxImages = 2 }) => {
  const [showImageModal, setShowImageModal] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);

  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files);
    const remainingSlots = maxImages - imagens.length;
    
    if (files.length > remainingSlots) {
      alert(`Você pode adicionar no máximo ${remainingSlots} imagem(ns) restante(s).`);
      return;
    }

    const maxFileSize = 5 * 1024 * 1024; // 5MB
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

    files.forEach(file => {
      // Validar tipo de arquivo
      if (!allowedTypes.includes(file.type)) {
        alert(`Formato não suportado: ${file.name}. Use apenas JPEG, PNG ou WebP.`);
        return;
      }

      // Validar tamanho do arquivo
      if (file.size > maxFileSize) {
        alert(`Arquivo muito grande: ${file.name}. Tamanho máximo: 5MB.`);
        return;
      }

      const reader = new FileReader();
      reader.onload = (event) => {
        const novaImagem = {
          id: Date.now() + Math.random(),
          file: file,
          dataUrl: event.target.result,
          nome: file.name,
          tamanho: (file.size / 1024 / 1024).toFixed(2) + ' MB'
        };
        onImagensChange([...imagens, novaImagem]);
      };
      reader.readAsDataURL(file);
    });

    // Limpar o input
    e.target.value = '';
  };

  const removerImagem = async (imageId) => {
    const imagemParaRemover = imagens.find(img => img.id === imageId);
    
    // Se for uma imagem que veio do banco de dados, excluir do servidor
    if (imagemParaRemover && imagemParaRemover.fromDatabase) {
      if (window.confirm('Tem certeza que deseja excluir esta imagem? Esta ação não pode ser desfeita.')) {
        try {
          // Aqui você pode implementar a exclusão individual no servidor se necessário
          // Por enquanto, apenas remove do estado local
          onImagensChange(imagens.filter(img => img.id !== imageId));
        } catch (error) {
          console.error('Erro ao remover imagem:', error);
          alert('Erro ao remover imagem. Tente novamente.');
        }
      }
    } else {
      // Para imagens novas (ainda não salvas), apenas remove do estado
      onImagensChange(imagens.filter(img => img.id !== imageId));
    }
  };

  const visualizarImagem = (imagem) => {
    setSelectedImage(imagem);
    setShowImageModal(true);
  };

  return (
    <>
      <Form.Group className="mb-3">
        <Form.Label className="small text-muted">
          <FontAwesomeIcon icon={faCamera} className="me-1" />
          Imagens da Trena a Laser (Máximo {maxImages})
        </Form.Label>
        
        {/* Área de upload compacta */}
        <div className="border border-1 border-dashed rounded p-2 text-center" style={{ backgroundColor: '#f8f9fa' }}>
          {imagens.length < maxImages && (
            <div className="mb-2">
              <input
                type="file"
                id="imageUpload"
                multiple
                accept="image/*"
                onChange={handleFileSelect}
                style={{ display: 'none' }}
              />
              <Button
                variant="outline-secondary"
                size="sm"
                onClick={() => document.getElementById('imageUpload').click()}
                className="btn-sm px-2 py-1"
              >
                <FontAwesomeIcon icon={faCamera} className="me-1" size="sm" />
                Anexar Fotos da Trena
              </Button>
              <div className="mt-1 text-muted" style={{ fontSize: '0.75rem' }}>
                Anexe fotos da trena a laser para validação da área
              </div>
            </div>
          )}

          {/* Miniaturas das imagens - compactas */}
          {imagens.length > 0 && (
            <div className="d-flex flex-wrap gap-1 justify-content-center">
              {imagens.map((imagem) => (
                <div key={imagem.id} className="position-relative">
                  <div
                    className="border rounded"
                    style={{
                      width: '60px',
                      height: '45px',
                      cursor: 'pointer',
                      overflow: 'hidden'
                    }}
                    onClick={() => visualizarImagem(imagem)}
                  >
                    <img
                      src={imagem.dataUrl}
                      alt={imagem.nome}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover'
                      }}
                    />
                    <div className="position-absolute top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center bg-dark bg-opacity-50"
                         style={{ 
                           transition: 'opacity 0.2s',
                           opacity: '0'
                         }}
                         onMouseEnter={(e) => e.currentTarget.style.opacity = '1'}
                         onMouseLeave={(e) => e.currentTarget.style.opacity = '0'}>
                      <FontAwesomeIcon icon={faExpand} className="text-white" size="lg" />
                    </div>
                  </div>
                  <Button
                    variant="danger"
                    size="sm"
                    className="position-absolute top-0 end-0 rounded-circle"
                    style={{
                      width: '18px',
                      height: '18px',
                      padding: '0',
                      fontSize: '10px',
                      transform: 'translate(50%, -50%)'
                    }}
                    onClick={async (e) => {
                      e.stopPropagation();
                      await removerImagem(imagem.id);
                    }}
                  >
                    <FontAwesomeIcon icon={faTimes} size="xs" />
                  </Button>
                  <div className="text-center mt-1">
                    <small className="text-muted" style={{ fontSize: '0.7rem' }}>
                      {imagem.nome.length > 8 ? imagem.nome.substring(0, 8) + '...' : imagem.nome}
                    </small>
                  </div>
                </div>
              ))}
            </div>
          )}

          {imagens.length === 0 && (
            <div className="text-muted">
              <FontAwesomeIcon icon={faCamera} size="lg" className="mb-1 opacity-50" />
              <div style={{ fontSize: '0.8rem' }}>Nenhuma imagem anexada</div>
            </div>
          )}
        </div>

        <Form.Text className="text-muted" style={{ fontSize: '0.7rem' }}>
          Clique nas miniaturas para expandir. Máximo de {maxImages} imagens.
        </Form.Text>
      </Form.Group>

      {/* Modal para visualização da imagem */}
      <Modal show={showImageModal} onHide={() => setShowImageModal(false)} size="lg" centered>
        <Modal.Header closeButton>
          <Modal.Title>
            <FontAwesomeIcon icon={faCamera} className="me-2" />
            Visualizar Imagem da Trena
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className="text-center">
          {selectedImage && (
            <>
              <img
                src={selectedImage.dataUrl}
                alt={selectedImage.nome}
                style={{
                  maxWidth: '100%',
                  maxHeight: '70vh',
                  objectFit: 'contain'
                }}
              />
              <div className="mt-3">
                <div><strong>Nome do arquivo:</strong> {selectedImage.nome}</div>
                {selectedImage.tamanho && (
                  <div className="text-muted"><strong>Tamanho:</strong> {selectedImage.tamanho}</div>
                )}
              </div>
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowImageModal(false)}>
            Fechar
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  );
};

// �� Componente para exibir valor monetário da vistoria (valor fixo salvo no momento do lançamento)
const ValorMonetarioVistoria = ({ vistoria }) => {
  const [valorMonetario, setValorMonetario] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const obterValor = async () => {
      try {
        setLoading(true);
        
        // 🆕 Verificar se a data da vistoria já passou ou é hoje
        const hoje = new Date()
        hoje.setHours(0, 0, 0, 0)
        const dataVistoria = new Date(vistoria.data_vistoria + 'T00:00:00')
        dataVistoria.setHours(0, 0, 0, 0)
        
        // Se a data é futura, valor é zero
        if (dataVistoria > hoje) {
          setValorMonetario(0);
          setLoading(false);
          return;
        }
        
        let valorBase = 0;
        
        // Se a vistoria já tem valor_monetario salvo, usar esse valor
        if (vistoria.valor_monetario && vistoria.valor_monetario > 0) {
          valorBase = parseFloat(vistoria.valor_monetario);
        } else {
          // Para vistorias antigas sem valor_monetario, calcular baseado no valor unitário mais recente
          const result = await creditosService.obterValorUnitarioMaisRecente(vistoria.imobiliaria_id);
          let valorUnitario = 0;
          
          if (result.success) {
            valorUnitario = result.data;
          }
          
          const consumo = parseFloat(vistoria.consumo_calculado) || 0;
          valorBase = valorUnitario * consumo;
        }
        
        // Aplicar desconto se existir
        const desconto = parseFloat(vistoria.desconto) || 0;
        const valorFinal = Math.max(0, valorBase - desconto);
        
        setValorMonetario(valorFinal);
      } catch (error) {
        console.error('Erro ao obter valor monetário:', error);
        setValorMonetario(0);
      } finally {
        setLoading(false);
      }
    };

    obterValor();
  }, [vistoria.valor_monetario, vistoria.imobiliaria_id, vistoria.consumo_calculado, vistoria.desconto, vistoria.data_vistoria]);

  if (loading) {
    return <Spinner animation="border" size="sm" />;
  }

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value || 0);
  };

  return (
    <span className={`fw-bold ${valorMonetario > 0 ? 'text-success' : 'text-muted'}`} style={{ fontSize: '0.9em' }}>
      {formatCurrency(valorMonetario)}
    </span>
  );
};

// 🆕 Componente para calcular e exibir o total de valores das vistorias
// 🆕 Considera apenas vistorias já executadas (data passada ou atual)
const TotalValorVistorias = ({ vistorias }) => {
  const [totalValor, setTotalValor] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const calcularTotal = async () => {
      try {
        setLoading(true);
        let total = 0;
        
        // 🆕 Data atual (sem horas, apenas data)
        const hoje = new Date()
        hoje.setHours(0, 0, 0, 0)
        
        // Calcular valor apenas para vistorias já executadas
        for (const vistoria of vistorias) {
          // 🆕 Verificar se a data da vistoria já passou ou é hoje
          const dataVistoria = new Date(vistoria.data_vistoria + 'T00:00:00')
          dataVistoria.setHours(0, 0, 0, 0)
          
          // Só calcular se a data da vistoria já passou ou é hoje
          if (dataVistoria > hoje) {
            continue // Pular vistorias futuras
          }
          
          let valorBase = 0;
          
          // Se a vistoria tem valor_monetario salvo, usar esse valor
          if (vistoria.valor_monetario && vistoria.valor_monetario > 0) {
            valorBase = parseFloat(vistoria.valor_monetario);
          } else {
            // Para vistorias antigas sem valor_monetario, calcular baseado no valor unitário mais recente
            const result = await creditosService.obterValorUnitarioMaisRecente(vistoria.imobiliaria_id);
            if (result.success) {
              const valorUnitario = result.data;
              const consumo = parseFloat(vistoria.consumo_calculado) || 0;
              valorBase = valorUnitario * consumo;
            }
          }
          
          // Aplicar desconto e adicionar ao total
          const desconto = parseFloat(vistoria.desconto) || 0;
          const valorFinal = Math.max(0, valorBase - desconto);
          total += valorFinal;
        }
        
        setTotalValor(total);
      } catch (error) {
        console.error('Erro ao calcular total:', error);
        setTotalValor(0);
      } finally {
        setLoading(false);
      }
    };

    calcularTotal();
  }, [vistorias]);

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value || 0);
  };

  if (loading) {
    return <Spinner animation="border" size="sm" />;
  }

  return (
    <span className="fw-bold text-primary fs-6">
      {formatCurrency(totalValor)}
    </span>
  );
};

// Calcula remuneração usando o valor unitário congelado na vistoria (ou o atual do vistoriador)
const calcularRemuneracaoVistoria = async (vistoria) => {
  let valorUnitario = 0;

  if (vistoria.valor_unitario_vistoriador && vistoria.valor_unitario_vistoriador > 0) {
    valorUnitario = parseFloat(vistoria.valor_unitario_vistoriador);
  } else if (vistoria.vistoriador_id) {
    const result = await vistoriadoresService.obterValorUnitarioCredito(vistoria.vistoriador_id);
    if (result.success) {
      valorUnitario = result.data;
    }
  }

  const consumo = parseFloat(vistoria.consumo_calculado) || 0;
  return valorUnitario * consumo;
};

// 🆕 Componente para exibir valor da remuneração do vistoriador
const ValorRemuneracaoVistoriador = ({ vistoria }) => {
  const [valorRemuneracao, setValorRemuneracao] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const calcularRemuneracao = async () => {
      try {
        setLoading(true);
        setValorRemuneracao(await calcularRemuneracaoVistoria(vistoria));
      } catch (error) {
        console.error('Erro ao calcular remuneração:', error);
        setValorRemuneracao(0);
      } finally {
        setLoading(false);
      }
    };

    calcularRemuneracao();
  }, [vistoria]);

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value);
  };

  if (loading) {
    return <span className="text-muted">Calculando...</span>;
  }

  if (valorRemuneracao === null || valorRemuneracao === 0) {
    return <span className="text-muted">R$ 0,00</span>;
  }

  return (
    <span className="text-success fw-bold">
      {formatCurrency(valorRemuneracao)}
    </span>
  );
};

// 🆕 Componente para calcular o total da remuneração dos vistoriadores
// 🆕 Considera apenas vistorias já executadas (data passada ou atual)
const TotalRemuneracaoVistoriadores = ({ vistorias }) => {
  const [totalRemuneracao, setTotalRemuneracao] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const calcularTotal = async () => {
      try {
        setLoading(true);
        let total = 0;
        
        // 🆕 Data atual (sem horas, apenas data)
        const hoje = new Date()
        hoje.setHours(0, 0, 0, 0)
        
        // Calcular remuneração apenas para vistorias já executadas
        for (const vistoria of vistorias) {
          // 🆕 Verificar se a data da vistoria já passou ou é hoje
          const dataVistoria = new Date(vistoria.data_vistoria + 'T00:00:00')
          dataVistoria.setHours(0, 0, 0, 0)
          
          // Só calcular se a data da vistoria já passou ou é hoje
          if (dataVistoria > hoje) {
            continue // Pular vistorias futuras
          }
          
          let valorUnitario = 0;
          
          // Se a vistoria já tem valor_unitario_vistoriador salvo, usar esse valor
          if (vistoria.valor_unitario_vistoriador && vistoria.valor_unitario_vistoriador > 0) {
            valorUnitario = parseFloat(vistoria.valor_unitario_vistoriador);
          } else {
            // Para vistorias antigas sem valor_unitario_vistoriador, buscar o valor atual do vistoriador
            if (vistoria.vistoriador_id) {
              const result = await vistoriadoresService.obterValorUnitarioCredito(vistoria.vistoriador_id);
              if (result.success) {
                valorUnitario = result.data;
              }
            }
          }
          
          const consumo = parseFloat(vistoria.consumo_calculado) || 0;
          const remuneracao = valorUnitario * consumo;
          total += remuneracao;
        }
        
        setTotalRemuneracao(total);
      } catch (error) {
        console.error('Erro ao calcular total de remuneração:', error);
        setTotalRemuneracao(0);
      } finally {
        setLoading(false);
      }
    };

    calcularTotal();
  }, [vistorias]);

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value);
  };

  if (loading) {
    return <Spinner animation="border" size="sm" />;
  }

  return (
    <span className="fw-bold text-success fs-6">
      {formatCurrency(totalRemuneracao || 0)}
    </span>
  );
};

// Total de custos do período (lançados por dia, independentes da vistoria)
const TotalCustosPeriodo = ({ custos }) => {
  const total = custosDiariosService.somarValores(custos);

  return (
    <span className="fw-bold fs-6">
      {formatCurrencyBRL(total)}
    </span>
  );
};

// Remuneração líquida = remuneração bruta do período − custos do período
const RemuneracaoLiquidaPeriodo = ({ vistorias, custos }) => {
  const [liquido, setLiquido] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const calcular = async () => {
      try {
        setLoading(true);
        let bruto = 0;
        const hoje = new Date();
        hoje.setHours(0, 0, 0, 0);

        for (const vistoria of vistorias) {
          const dataVistoria = new Date(vistoria.data_vistoria + 'T00:00:00');
          dataVistoria.setHours(0, 0, 0, 0);
          if (dataVistoria > hoje) continue;

          let valorUnitario = 0;
          if (vistoria.valor_unitario_vistoriador && vistoria.valor_unitario_vistoriador > 0) {
            valorUnitario = parseFloat(vistoria.valor_unitario_vistoriador);
          } else if (vistoria.vistoriador_id) {
            const result = await vistoriadoresService.obterValorUnitarioCredito(vistoria.vistoriador_id);
            if (result.success) valorUnitario = result.data;
          }

          bruto += valorUnitario * (parseFloat(vistoria.consumo_calculado) || 0);
        }

        const totalCustos = custosDiariosService.somarValores(custos);
        setLiquido(bruto - totalCustos);
      } catch (error) {
        console.error('Erro ao calcular remuneração líquida:', error);
        setLiquido(0);
      } finally {
        setLoading(false);
      }
    };

    calcular();
  }, [vistorias, custos]);

  if (loading) {
    return <Spinner animation="border" size="sm" />;
  }

  const valor = liquido || 0;
  const tom = valor >= 0 ? 'is-positive' : 'is-negative';

  return (
    <span className={`fw-bold fs-6 dash-liquido ${tom}`}>
      {formatCurrencyBRL(valor)}
    </span>
  );
};

// Componente de Card para Mobile
const VistoriaCardMobile = ({ 
  vistoria, 
  formatDate, 
  handleEditarVistoria, 
  handleConfirmarExclusao, 
  isVistoriadorView = false,
  showVistoriadorColumn = true
}) => {
  return (
    <article className="dash-vistoria-card">
      <header className="dash-vistoria-card__head">
        <div className="dash-vistoria-card__identity">
          <div className="dash-vistoria-card__code-row">
            <strong className="dash-vistoria-card__code">{vistoria.codigo}</strong>
            {vistoria.is_express && (
              <span className="dash-pill dash-pill--warn" title="Express">
                <FontAwesomeIcon icon={faBolt} />
              </span>
            )}
            {vistoria.is_filmagem && (
              <span className="dash-pill dash-pill--info" title="Filmagem">
                <FontAwesomeIcon icon={faCamera} />
              </span>
            )}
          </div>
          <div className="dash-vistoria-card__date">
            <FontAwesomeIcon icon={faCalendarAlt} />
            {formatDate(vistoria.data_vistoria)}
          </div>
        </div>
        <div className="dash-vistoria-card__value">
          {isVistoriadorView ? (
            <ValorRemuneracaoVistoriador vistoria={vistoria} />
          ) : (
            <ValorMonetarioVistoria vistoria={vistoria} />
          )}
        </div>
      </header>

      <div className="dash-vistoria-card__meta">
        <div className="dash-vistoria-card__meta-item">
          <FontAwesomeIcon icon={faBuilding} />
          <span>{vistoria.imobiliarias?.nome || 'N/A'}</span>
        </div>
        {showVistoriadorColumn && vistoria.vistoriadores?.nome && (
          <div className="dash-vistoria-card__meta-item">
            <FontAwesomeIcon icon={faUserTie} />
            <span>
              {vistoria.vistoriadores.nome.split(' ')[0] + ' ' + (vistoria.vistoriadores.nome.split(' ')[1] || '')}
            </span>
          </div>
        )}
        <div className="dash-vistoria-card__meta-item dash-vistoria-card__meta-item--address">
          <FontAwesomeIcon icon={faMapMarkerAlt} />
          <span title={vistoria.endereco}>{vistoria.endereco}</span>
        </div>
      </div>

      <div className="dash-vistoria-card__grid">
        <div>
          <span>Tipo</span>
          <strong>{vistoria.tipos_imoveis?.nome || 'N/A'}</strong>
        </div>
        <div>
          <span>Área</span>
          <strong>{vistoria.area_imovel} m²</strong>
        </div>
        <div>
          <span>Mobília</span>
          <strong>{vistoria.tipos_mobilia?.nome || 'N/A'}</strong>
        </div>
        <div>
          <span>Consumo</span>
          <strong className="dash-accent">{parseFloat(vistoria.consumo_calculado).toFixed(1)}</strong>
        </div>
      </div>

      <footer className="dash-vistoria-card__actions">
        <button
          type="button"
          className="dash-btn dash-btn--ghost"
          onClick={() => handleEditarVistoria(vistoria, isVistoriadorView)}
        >
          <FontAwesomeIcon icon={faEdit} />
          Editar
        </button>
        {!isVistoriadorView && (
          <button
            type="button"
            className="dash-btn dash-btn--danger-ghost"
            onClick={() => handleConfirmarExclusao(vistoria)}
          >
            <FontAwesomeIcon icon={faTrash} />
            Excluir
          </button>
        )}
      </footer>
    </article>
  );
};

// 🆕 Componente para tabela de vistorias (reutilizável para admin e vistoriador)
const TabelaVistorias = ({ 
  vistoriasFiltradas, 
  formatDate, 
  handleEditarVistoria, 
  handleConfirmarExclusao, 
  isVistoriadorView = false,
  usuarioLogado 
}) => {
  // Detectar se está em mobile
  const isMobile = useMediaQuery('(max-width: 768px)');
  
  // 🔍 Lógica correta: ocultar coluna apenas se o usuário logado é vistoriador
  const showVistoriadorColumn = usuarioLogado?.tipo !== 'vistoriador';
  
  if (vistoriasFiltradas.length === 0) {
    return (
      <div className="dash-empty">
        <div className="dash-empty__icon">
          <FontAwesomeIcon icon={faSearch} />
        </div>
        <h3>Nenhuma vistoria encontrada</h3>
        <p>
          {!isVistoriadorView
            ? 'Clique em "Nova Vistoria" para cadastrar a primeira vistoria.'
            : 'Não há vistorias disponíveis para visualização.'}
        </p>
      </div>
    );
  }

  // Renderizar cards no mobile
  if (isMobile) {
    return (
      <div className="vistorias-mobile-list">
        {vistoriasFiltradas.map((vistoria) => (
          <VistoriaCardMobile
            key={vistoria.id}
            vistoria={vistoria}
            formatDate={formatDate}
            handleEditarVistoria={handleEditarVistoria}
            handleConfirmarExclusao={handleConfirmarExclusao}
            isVistoriadorView={isVistoriadorView}
            showVistoriadorColumn={showVistoriadorColumn}
          />
        ))}
      </div>
    );
  }

  // Renderizar tabela no desktop
  return (
    <div className="dash-table-wrap">
      <Table hover className="dash-table mb-0">
        <thead>
          <tr>
            <th className="dash-table__codigo">Código</th>
            <th className="dash-table__imob">Imobiliária</th>
            {showVistoriadorColumn && <th className="dash-table__vist">Vistoriador</th>}
            <th className="dash-table__data">Data</th>
            <th className="dash-table__tipo">Tipo</th>
            <th className="dash-table__area">Área</th>
            <th className="dash-table__mobilia">Mobília</th>
            <th className="dash-table__consumo text-center">Consumo</th>
            <th className="dash-table__address">Endereço</th>
            <th className="dash-table__valor">Valor</th>
            <th className="dash-table__acoes">Ações</th>
          </tr>
        </thead>
        <tbody>
          {vistoriasFiltradas.map((vistoria) => {
            const nomeVistoriador = vistoria.vistoriadores?.nome
              ? vistoria.vistoriadores.nome.split(' ')[0] + ' ' + (vistoria.vistoriadores.nome.split(' ')[1] || '')
              : 'N/A';
            const nomeImobiliaria = vistoria.imobiliarias?.nome || 'N/A';

            return (
            <tr key={vistoria.id}>
              <td className="dash-table__codigo">
                <strong className="dash-accent">
                  {vistoria.codigo}
                </strong>
                {vistoria.is_express && (
                  <span className="dash-pill dash-pill--warn ms-1" title="Express">
                    <FontAwesomeIcon icon={faBolt} />
                  </span>
                )}
                {vistoria.is_filmagem && (
                  <span className="dash-pill dash-pill--info ms-1" title="Filmagem">
                    <FontAwesomeIcon icon={faCamera} />
                  </span>
                )}
              </td>
              <td className="dash-table__imob" title={nomeImobiliaria}>
                <span className="dash-table__clip">{nomeImobiliaria}</span>
              </td>
              {showVistoriadorColumn && (
                <td className="dash-table__vist" title={nomeVistoriador}>
                  <span className="dash-table__clip">{nomeVistoriador}</span>
                </td>
              )}
              <td className="dash-table__data text-nowrap">
                {formatDate(vistoria.data_vistoria)}
              </td>
              <td className="dash-table__tipo" title={vistoria.tipos_imoveis?.nome || 'N/A'}>
                <span className="dash-table__clip">{vistoria.tipos_imoveis?.nome || 'N/A'}</span>
              </td>
              <td className="dash-table__area text-nowrap">
                {vistoria.area_imovel}m²
              </td>
              <td className="dash-table__mobilia" title={vistoria.tipos_mobilia?.nome || 'N/A'}>
                <span className="dash-table__clip">{vistoria.tipos_mobilia?.nome || 'N/A'}</span>
              </td>
              <td className="dash-table__consumo text-nowrap text-center">
                <strong>{parseFloat(vistoria.consumo_calculado).toFixed(1)}</strong>
              </td>
              <td
                className="dash-table__address"
                title={vistoria.endereco}
              >
                <span className="dash-table__address-text">{vistoria.endereco}</span>
              </td>
              <td className="text-nowrap dash-table__valor">
                {isVistoriadorView ? (
                  <ValorRemuneracaoVistoriador vistoria={vistoria} />
                ) : (
                  <ValorMonetarioVistoria vistoria={vistoria} />
                )}
              </td>
              <td className="text-nowrap dash-table__acoes">
                <div className="dash-table__actions">
                  <button
                    type="button"
                    className="dash-icon-action"
                    title="Editar vistoria"
                    onClick={() => handleEditarVistoria(vistoria, isVistoriadorView)}
                  >
                    <FontAwesomeIcon icon={faEdit} />
                  </button>
                  {!isVistoriadorView && (
                    <button
                      type="button"
                      className="dash-icon-action dash-icon-action--danger"
                      title="Excluir vistoria"
                      onClick={() => handleConfirmarExclusao(vistoria)}
                    >
                      <FontAwesomeIcon icon={faTrash} />
                    </button>
                  )}
                </div>
              </td>
            </tr>
            );
          })}
        </tbody>
      </Table>
    </div>
  );
};

const Dashboard = ({ deslogar, usuarioLogado }) => {
  // Detectar se está em mobile
  const isMobile = useMediaQuery('(max-width: 768px)');
  
  // Estados para dados das vistorias
  const [vistorias, setVistorias] = useState([]);
  const [imobiliarias, setImobiliarias] = useState([]);
  const [vistoriadores, setVistoriadores] = useState([]);
  const [tiposImovel, setTiposImovel] = useState([]);
  const [tiposMobilia, setTiposMobilia] = useState([]);
  const [tiposVistoria, setTiposVistoria] = useState([]);
  const [tiposConsumo, setTiposConsumo] = useState([]);

  // Estados de controle
  const [loading, setLoading] = useState(true);
  const [loadingModal, setLoadingModal] = useState(false);
  const [salvandoVistoria, setSalvandoVistoria] = useState(false);
  // 🆕 Estado para controlar a aba ativa - vistoriadores iniciam na aba vistoriador
  const [activeTab, setActiveTab] = useState(usuarioLogado?.tipo === 'admin' ? 'administrador' : 'vistoriador');

  const [filtroTexto, setFiltroTexto] = useState('');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [vistoriadorFiltro, setVistoriadorFiltro] = useState('');
  // Estado para controlar visibilidade dos filtros
  const [filtrosVisiveis, setFiltrosVisiveis] = useState(false);

  // Estados para o modal de nova vistoria
  const [showNovaVistoriaModal, setShowNovaVistoriaModal] = useState(false);
  const [vistoriaData, setVistoriaData] = useState({
    codigo: '',
    imobiliariaId: '',
    vistoriadorId: '',
    tipoImovelId: '',
    tipoVistoriaId: '',
    endereco: '',
    dataVistoria: '',
    area: '',
    tipoMobiliaId: '',
    taxaDeslocamento: '',
    desconto: '',
    isExpress: false,
    isFilmagem: false
  });
  const [vistoriaErrors, setVistoriaErrors] = useState({});
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [valorUnitarioAtual, setValorUnitarioAtual] = useState(0);
  // 🆕 Estado para armazenar créditos disponíveis da imobiliária selecionada
  const [creditosDisponiveis, setCreditosDisponiveis] = useState(0);
  const [vistoriaEditando, setVistoriaEditando] = useState(null);
  const [isVistoriadorEditing, setIsVistoriadorEditing] = useState(false); // 🆕 Controla se é o vistoriador editando
  const [showConfirmExcluir, setShowConfirmExcluir] = useState(false);
  const [vistoriaParaExcluir, setVistoriaParaExcluir] = useState(null);
  const [excluindoVistoria, setExcluindoVistoria] = useState(false);
  // 1ª vez com área < 50 → força 50; da 2ª edição em diante, aceita
  const AREA_MINIMA_PADRAO = 50;
  const areaMinimaJaCorrigidaRef = useRef(false);
  
  // Estado para imagens da trena a laser
  const [imagensTrena, setImagensTrena] = useState([]);
  
  // Estados para geração de relatório
  const [gerandoRelatorio, setGerandoRelatorio] = useState(false);

  // Custos diários do vistoriador (independentes da vistoria)
  const [custosDiarios, setCustosDiarios] = useState([]);
  const [vistoriadorLogadoId, setVistoriadorLogadoId] = useState(null);
  const [showCustosModal, setShowCustosModal] = useState(false);
  const [salvandoCusto, setSalvandoCusto] = useState(false);
  const [custoEditando, setCustoEditando] = useState(null);
  const [custoForm, setCustoForm] = useState({
    vistoriadorId: '',
    dataCusto: '',
    categoria: 'transporte',
    descricao: '',
    valor: ''
  });
  const [custoErrors, setCustoErrors] = useState({});
  const [custoFeedback, setCustoFeedback] = useState({ type: '', message: '' });

  // Carregamento de dados do Supabase
  useEffect(() => {
    if (usuarioLogado) {
      carregarDadosReaisDoSupabase();
      inicializarSistemaRemuneracao(); // 🆕 Inicializar sistema de remuneração
    }
  }, [usuarioLogado]);

  // Carregar custos conforme filtros de período / vistoriador
  useEffect(() => {
    if (!usuarioLogado) return;
    // Vistoriador só consulta depois de resolver o próprio ID
    if (usuarioLogado.tipo === 'vistoriador' && !vistoriadorLogadoId) return;
    carregarCustosDiarios();
  }, [usuarioLogado, dataInicio, dataFim, vistoriadorFiltro, vistoriadorLogadoId]);

  const carregarDadosReaisDoSupabase = async () => {
    try {
      setLoading(true);
      
      // Carregar vistorias
      console.log('🔄 Carregando vistorias para usuário:', usuarioLogado.id, 'Tipo:', usuarioLogado?.tipo);
      const vistoriaResult = await vistoriasService.listarVistorias(usuarioLogado.id);
      if (vistoriaResult.success) {
        console.log('✅ Vistorias carregadas:', vistoriaResult.data.length);
        console.log('📋 Códigos das vistorias encontradas:', vistoriaResult.data.map(v => v.codigo));
        
        // Log simples das vistorias carregadas
        if (usuarioLogado?.tipo === 'admin') {
          console.log('✅ [ADMIN] Carregando TODAS as vistorias do sistema');
        } else {
          console.log('✅ [VISTORIADOR] Carregando apenas vistorias próprias');
        }
        
        setVistorias(vistoriaResult.data);
      } else {
        console.error('❌ Erro ao carregar vistorias:', vistoriaResult.error);
      }

      // Carregar imobiliárias
      const imobiliariaResult = await imobiliariasService.listar();
      if (imobiliariaResult.success) {
        setImobiliarias(imobiliariaResult.data);
      }

      // Carregar vistoriadores
      const vistoriadorResult = await vistoriadoresService.listar();
      if (vistoriadorResult.success) {
        setVistoriadores(vistoriadorResult.data);
      }

      // Resolver ID do vistoriador logado (para custos diários)
      if (usuarioLogado?.tipo === 'vistoriador') {
        const vistoriadorIdResult = await custosDiariosService.obterVistoriadorIdPorUsuario(usuarioLogado.id);
        if (vistoriadorIdResult.success) {
          setVistoriadorLogadoId(vistoriadorIdResult.data);
        }
      } else {
        setVistoriadorLogadoId(null);
      }

      // Carregar tipos
      const [tiposImovelResult, tiposMobiliaResult, tiposVistoriaResult, tiposConsumoResult] = await Promise.all([
        tiposService.listarTiposImoveis(),
        tiposService.listarTiposMobilia(),
        tiposService.listarTiposVistorias(),
        tiposConsumoService.listarTiposConsumo()
      ]);

      if (tiposImovelResult.success) setTiposImovel(tiposImovelResult.data);
      if (tiposMobiliaResult.success) setTiposMobilia(tiposMobiliaResult.data);
      if (tiposVistoriaResult.success) setTiposVistoria(tiposVistoriaResult.data);
      if (tiposConsumoResult.success) setTiposConsumo(tiposConsumoResult.data);

    } catch (error) {
      console.error('Erro ao carregar dados:', error);
    } finally {
      setLoading(false);
    }
  };

  const resolverVistoriadorIdParaCustos = () => {
    if (usuarioLogado?.tipo === 'vistoriador') {
      return vistoriadorLogadoId;
    }
    return vistoriadorFiltro || null;
  };

  const carregarCustosDiarios = async () => {
    try {
      const result = await custosDiariosService.listar({
        vistoriadorId: resolverVistoriadorIdParaCustos(),
        dataInicio: dataInicio || null,
        dataFim: dataFim || null
      });

      if (result.success) {
        setCustosDiarios(result.data);
      } else {
        console.error('Erro ao carregar custos diários:', result.error);
        setCustosDiarios([]);
      }
    } catch (error) {
      console.error('Erro ao carregar custos diários:', error);
      setCustosDiarios([]);
    }
  };

  const resetCustoForm = (overrides = {}) => {
    const hojeIso = new Date().toISOString().slice(0, 10);
    setCustoForm({
      vistoriadorId: usuarioLogado?.tipo === 'vistoriador'
        ? (vistoriadorLogadoId || '')
        : (vistoriadorFiltro || ''),
      dataCusto: hojeIso,
      categoria: 'transporte',
      descricao: '',
      valor: '',
      ...overrides
    });
    setCustoErrors({});
    setCustoEditando(null);
  };

  const handleOpenCustosModal = () => {
    resetCustoForm();
    setCustoFeedback({ type: '', message: '' });
    setShowCustosModal(true);
  };

  const handleCloseCustosModal = () => {
    setShowCustosModal(false);
    setCustoFeedback({ type: '', message: '' });
    resetCustoForm();
  };

  const validarCustoForm = () => {
    const errors = {};
    const vistoriadorId = usuarioLogado?.tipo === 'vistoriador'
      ? vistoriadorLogadoId
      : custoForm.vistoriadorId;

    if (!vistoriadorId) errors.vistoriadorId = 'Selecione o vistoriador';
    if (!custoForm.dataCusto) errors.dataCusto = 'Informe a data do custo';
    if (!custoForm.categoria) errors.categoria = 'Selecione a categoria';
    if (!custoForm.descricao?.trim()) errors.descricao = 'Descreva o custo (ex.: Uber, passagem)';
    const valorNum = parseFloat(custoForm.valor);
    if (!custoForm.valor || Number.isNaN(valorNum) || valorNum <= 0) {
      errors.valor = 'Informe um valor maior que zero';
    }

    setCustoErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSalvarCusto = async (e) => {
    e.preventDefault();
    if (!validarCustoForm()) return;

    try {
      setSalvandoCusto(true);
      setCustoFeedback({ type: '', message: '' });

      const payload = {
        vistoriadorId: usuarioLogado?.tipo === 'vistoriador'
          ? vistoriadorLogadoId
          : custoForm.vistoriadorId,
        dataCusto: custoForm.dataCusto,
        categoria: custoForm.categoria,
        descricao: custoForm.descricao.trim(),
        valor: custoForm.valor
      };

      const result = custoEditando
        ? await custosDiariosService.atualizar(custoEditando.id, payload)
        : await custosDiariosService.criar(payload);

      if (!result.success) {
        setCustoFeedback({ type: 'danger', message: result.error || 'Não foi possível salvar o custo' });
        return;
      }

      setCustoFeedback({
        type: 'success',
        message: custoEditando ? 'Custo atualizado com sucesso.' : 'Custo do dia registrado com sucesso.'
      });
      resetCustoForm({
        vistoriadorId: payload.vistoriadorId,
        dataCusto: payload.dataCusto
      });
      await carregarCustosDiarios();
    } catch (error) {
      console.error('Erro ao salvar custo:', error);
      setCustoFeedback({ type: 'danger', message: 'Erro interno ao salvar o custo' });
    } finally {
      setSalvandoCusto(false);
    }
  };

  const handleEditarCusto = (custo) => {
    setCustoEditando(custo);
    setCustoForm({
      vistoriadorId: custo.vistoriador_id,
      dataCusto: custo.data_custo,
      categoria: custo.categoria || 'transporte',
      descricao: custo.descricao || '',
      valor: String(custo.valor ?? '')
    });
    setCustoErrors({});
    setCustoFeedback({ type: '', message: '' });
  };

  const handleExcluirCusto = async (custo) => {
    if (!window.confirm(`Excluir o custo "${custo.descricao}" de ${formatCurrencyBRL(custo.valor)}?`)) {
      return;
    }

    const result = await custosDiariosService.excluir(custo.id);
    if (!result.success) {
      setCustoFeedback({ type: 'danger', message: result.error || 'Não foi possível excluir o custo' });
      return;
    }

    if (custoEditando?.id === custo.id) {
      resetCustoForm({ vistoriadorId: custo.vistoriador_id });
    }

    setCustoFeedback({ type: 'success', message: 'Custo excluído.' });
    await carregarCustosDiarios();
  };

  // Função para inicializar sistema de remuneração (executar apenas uma vez)
  const inicializarSistemaRemuneracao = async () => {
    try {
      const result = await migrationService.adicionarColunasRemuneracao();
      console.log('Sistema de remuneração inicializado:', result);
    } catch (error) {
      console.error('Erro ao inicializar sistema de remuneração:', error);
    }
  };

  // Função para filtrar vistorias com base nos filtros ativos
  // (O service já filtra por usuário/vistoriador)
  const vistoriasFiltradas = vistorias.filter(vistoria => {
    const textoFiltro = filtroTexto.toLowerCase();
    
    // Filtro de texto
    const matchTexto = (
      vistoria.codigo.toLowerCase().includes(textoFiltro) ||
      (vistoria.imobiliarias?.nome || '').toLowerCase().includes(textoFiltro) ||
      (vistoria.vistoriadores?.nome || '').toLowerCase().includes(textoFiltro) ||
      vistoria.endereco.toLowerCase().includes(textoFiltro) ||
      (vistoria.tipos_imoveis?.nome || '').toLowerCase().includes(textoFiltro)
    );
    
    // Filtro de período
    const dataVistoria = new Date(vistoria.data_vistoria);
    const matchDataInicio = !dataInicio || dataVistoria >= new Date(dataInicio);
    const matchDataFim = !dataFim || dataVistoria <= new Date(dataFim);
    
    // Filtro de vistoriador (apenas para admin)
    const matchVistoriador = !vistoriadorFiltro || vistoria.vistoriador_id === vistoriadorFiltro;
    
    return matchTexto && matchDataInicio && matchDataFim && matchVistoriador;
  });

  // Função para obter data atual
  const getCurrentDate = () => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  };

  // Funções do modal Nova Vistoria
  const handleShowNovaVistoriaModal = async () => {
    try {
      setLoadingModal(true);
      areaMinimaJaCorrigidaRef.current = false;
      
      setVistoriaData({
        codigo: '', // Campo iniciando vazio
        imobiliariaId: '',
        vistoriadorId: '',
        tipoImovelId: '',
        tipoVistoriaId: '',
        endereco: '',
        dataVistoria: getCurrentDate(),
        area: '',
        tipoMobiliaId: '',
        taxaDeslocamento: '',
        desconto: '',
        isExpress: false,
        isFilmagem: false
      });
      setShowNovaVistoriaModal(true);
    } catch (error) {
      console.error('Erro ao abrir modal:', error);
    } finally {
      setLoadingModal(false);
    }
  };

  const handleCloseNovaVistoriaModal = () => {
    setShowNovaVistoriaModal(false);
    areaMinimaJaCorrigidaRef.current = false;
    setVistoriaData({
      codigo: '',
      imobiliariaId: '',
      vistoriadorId: '',
      tipoImovelId: '',
      tipoVistoriaId: '',
      endereco: '',
      dataVistoria: '',
      area: '',
      tipoMobiliaId: '',
      taxaDeslocamento: '',
      desconto: '',
      isExpress: false,
      isFilmagem: false
    });
    setVistoriaErrors({});
    setSuccessMessage('');
    setErrorMessage('');
    setValorUnitarioAtual(0);
    setCreditosDisponiveis(0);
    setVistoriaEditando(null);
    setIsVistoriadorEditing(false);
    setImagensTrena([]);
  };

  /**
   * Regra da área mínima:
   * - 1ª ocorrência de valor < 50 (manual ou print) → corrige para 50
   * - Tentativas seguintes → aceita o valor informado
   */
  const aplicarRegraAreaMinima = (valorArea) => {
    if (valorArea === '' || valorArea === null || valorArea === undefined) {
      return valorArea;
    }

    const num = parseFloat(String(valorArea).replace(',', '.'));
    if (Number.isNaN(num)) return valorArea;

    if (num < AREA_MINIMA_PADRAO && !areaMinimaJaCorrigidaRef.current) {
      areaMinimaJaCorrigidaRef.current = true;
      return String(AREA_MINIMA_PADRAO);
    }

    return String(num);
  };

  const handleAreaBlur = (e) => {
    const { value } = e.target;
    if (value === '') return;

    const areaAjustada = aplicarRegraAreaMinima(value);
    if (String(areaAjustada) !== String(value)) {
      setVistoriaData((prev) => ({ ...prev, area: areaAjustada }));
    }
  };

  // Função para obter valor unitário mais recente
  const obterValorUnitarioMaisRecente = async (imobiliariaId) => {
    try {
      const result = await creditosService.obterValorUnitarioMaisRecente(imobiliariaId);
      if (result.success) {
        return result.data;
      }
      return 0;
    } catch (error) {
      console.error('Erro ao obter valor unitário:', error);
      return 0;
    }
  };

  // 🆕 Função para obter créditos disponíveis da imobiliária
  const obterCreditosDisponiveis = async (imobiliariaId) => {
    try {
      const result = await creditosService.obterResumoCreditos(imobiliariaId);
      if (result.success) {
        return result.data.creditosDisponiveis;
      }
      return 0;
    } catch (error) {
      console.error('Erro ao obter créditos:', error);
      return 0;
    }
  };

  // Função para lidar com mudanças no formulário
  const handleVistoriaInputChange = async (e) => {
    const { name, value, type, checked } = e.target;
    setVistoriaData({
      ...vistoriaData,
      [name]: type === 'checkbox' ? checked : value
    });

    // Quando selecionar uma imobiliária, carregar o valor unitário mais recente e créditos disponíveis
    if (name === 'imobiliariaId' && value) {
      try {
        const [valorUnitario, creditos] = await Promise.all([
          obterValorUnitarioMaisRecente(value),
          obterCreditosDisponiveis(value)
        ]);
        setValorUnitarioAtual(valorUnitario);
        setCreditosDisponiveis(creditos);
      } catch (error) {
        console.error('Erro ao carregar dados da imobiliária:', error);
        setValorUnitarioAtual(0);
        setCreditosDisponiveis(0);
      }
    }
  };

  // Aplica campos lidos do print (OCR local) no formulário da vistoria
  const handleAplicarDadosDoPrint = async (mapeado) => {
    if (!mapeado?.formPatch) return;

    const formPatch = { ...mapeado.formPatch };

    // Vistoriador em edição não altera imobiliária/vistoriador/filmagem
    if (isVistoriadorEditing) {
      delete formPatch.imobiliariaId;
      delete formPatch.vistoriadorId;
      delete formPatch.isFilmagem;
    }

    // Área via print também passa pela regra do mínimo (1ª vez)
    if (formPatch.area !== undefined && formPatch.area !== '') {
      formPatch.area = aplicarRegraAreaMinima(formPatch.area);
    }

    setVistoriaData((prev) => ({ ...prev, ...formPatch }));
    setVistoriaErrors({});
    setErrorMessage('');

    if (formPatch.imobiliariaId) {
      try {
        const [valorUnitario, creditos] = await Promise.all([
          obterValorUnitarioMaisRecente(formPatch.imobiliariaId),
          obterCreditosDisponiveis(formPatch.imobiliariaId)
        ]);
        setValorUnitarioAtual(valorUnitario);
        setCreditosDisponiveis(creditos);
      } catch (error) {
        console.error('Erro ao carregar dados da imobiliária após OCR:', error);
        setValorUnitarioAtual(0);
        setCreditosDisponiveis(0);
      }
    }
  };

  // Função para validar formulário
  const validateVistoriaForm = () => {
    const errors = {};
    
    if (!vistoriaData.codigo.trim()) errors.codigo = 'Código é obrigatório';
    if (!vistoriaData.imobiliariaId) errors.imobiliariaId = 'Imobiliária é obrigatória';
    if (!vistoriaData.vistoriadorId) errors.vistoriadorId = 'Vistoriador é obrigatório';
    if (!vistoriaData.tipoImovelId) errors.tipoImovelId = 'Tipo de imóvel é obrigatório';
    if (!vistoriaData.tipoVistoriaId) errors.tipoVistoriaId = 'Tipo de vistoria é obrigatório';
    if (!vistoriaData.endereco.trim()) errors.endereco = 'Endereço é obrigatório';
    if (!vistoriaData.dataVistoria) errors.dataVistoria = 'Data da vistoria é obrigatória';
    // 🆕 Permitir área zero (para permitir consumo zero)
    if (!vistoriaData.area || parseFloat(vistoriaData.area) < 0) errors.area = 'Área deve ser maior ou igual a zero';
    if (!vistoriaData.tipoMobiliaId) errors.tipoMobiliaId = 'Tipo de mobília é obrigatório';

    setVistoriaErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Salvar/Atualizar vistoria
  const handleSaveVistoria = async () => {
    if (!validateVistoriaForm()) return;

    try {
      setSalvandoVistoria(true);
      setErrorMessage('');

      const consumoCalculado = calculateConsumo();
      const valorMonetario = consumoCalculado * valorUnitarioAtual;

      // 🔍 Debug: Log detalhado do processo de edição
      console.log('🔍 PROCESSO DE EDIÇÃO - NOVA LÓGICA SEM DONO:');
      console.log('- Vistoria sendo editada:', vistoriaEditando?.codigo);
      console.log('- Usuário atual (quem está editando):', usuarioLogado.id);
      console.log('- É vistoriador editando?', isVistoriadorEditing);
      console.log('- Tipo do usuário:', usuarioLogado?.tipo);

      const dadosVistoria = {
        codigo: vistoriaData.codigo.trim(),
        // 🆕 Nova lógica: usuario_id não é mais relevante para filtros, mas mantemos para auditoria
        usuario_id: usuarioLogado.id,
        imobiliaria_id: vistoriaData.imobiliariaId,
        vistoriador_id: vistoriaData.vistoriadorId,
        tipo_imovel_id: vistoriaData.tipoImovelId,
        tipo_vistoria_id: vistoriaData.tipoVistoriaId,
        tipo_mobilia_id: vistoriaData.tipoMobiliaId,
        endereco: vistoriaData.endereco.trim(),
        data_vistoria: vistoriaData.dataVistoria,
        area_imovel: parseFloat(vistoriaData.area),
        // 🆕 Se for vistoriador editando, manter valores originais dos campos restritos
        taxa_deslocamento: isVistoriadorEditing && vistoriaEditando ? 
          vistoriaEditando.taxa_deslocamento : 
          (parseFloat(vistoriaData.taxaDeslocamento) || 0),
        desconto: isVistoriadorEditing && vistoriaEditando ? 
          vistoriaEditando.desconto : 
          (parseFloat(vistoriaData.desconto) || 0),
        is_express: isVistoriadorEditing && vistoriaEditando ? 
          vistoriaEditando.is_express : 
          vistoriaData.isExpress,
        is_filmagem: isVistoriadorEditing && vistoriaEditando ? 
          vistoriaEditando.is_filmagem : 
          vistoriaData.isFilmagem,
        consumo_calculado: consumoCalculado,
        valor_monetario: valorMonetario,
        status: 'pendente'
      };

      console.log('📦 Dados que serão enviados para atualização:', dadosVistoria);

      let result;
      if (vistoriaEditando) {
        // 🆕 Editar vistoria existente
        console.log('🔄 Enviando atualização para o servidor...');
        result = await vistoriasService.atualizarVistoria(vistoriaEditando.id, dadosVistoria);
        
        if (result.success) {
          console.log('✅ Atualização bem-sucedida. Dados retornados:', result.data);
          console.log('✅ Usuario_id após atualização:', result.data?.usuario_id);
          
          // 🆕 Recarregar lista completa para garantir sincronização entre usuários
          console.log('🔄 Recarregando lista do servidor...');
          await carregarDadosReaisDoSupabase();
          setSuccessMessage(`Vistoria ${vistoriaData.codigo} atualizada com sucesso!`);
        } else {
          console.error('❌ Erro na atualização:', result.error);
        }
      } else {
        // Criar nova vistoria
        result = await vistoriasService.criarVistoria(dadosVistoria);
        
        if (result.success) {
          setVistorias([result.data, ...vistorias]);
          const creditosDebitados = parseFloat(calculateConsumo().toFixed(2));
          
          // 🆕 Mensagem apropriada baseada na situação
          if (result.dataFutura) {
            setSuccessMessage(`✅ Vistoria cadastrada com sucesso! Como a data é futura (${formatDate(dadosVistoria.data_vistoria)}), os créditos serão debitados quando a data chegar.`);
          } else if (result.consumoZero || creditosDebitados === 0) {
            setSuccessMessage(`✅ Vistoria cadastrada com sucesso! Nenhum crédito debitado (consumo zero).`);
          } else if (result.creditosInsuficientes) {
            setSuccessMessage(`⚠️ Vistoria cadastrada com créditos insuficientes! ${creditosDebitados} créditos foram debitados da imobiliária. Saldo atual: ${result.novoSaldo.toFixed(2)} créditos.`);
          } else {
            setSuccessMessage(`✅ Vistoria cadastrada com sucesso! ${creditosDebitados} créditos foram debitados da imobiliária.`);
          }
        }
      }
      
      if (result.success) {
        // Processar imagens da trena a laser
        if (imagensTrena.length > 0) {
          try {
            const vistoriaId = vistoriaEditando ? vistoriaEditando.id : result.data.id;
            
            // Separar imagens novas das que já existem no banco
            const imagensNovas = imagensTrena.filter(img => !img.fromDatabase);
            const imagensExistentes = imagensTrena.filter(img => img.fromDatabase);
            
            // Upload apenas das imagens novas
            if (imagensNovas.length > 0) {
              const uploadResult = await imagensVistoriaService.uploadImagensTrena(vistoriaId, imagensNovas);
              
              if (uploadResult.success) {
                // Salvar metadados das imagens novas no banco
                await imagensVistoriaService.salvarImagensVistoria(vistoriaId, uploadResult.data);
                console.log(`✅ ${imagensNovas.length} nova(s) imagem(ns) da trena a laser salva(s) com sucesso`);
              } else {
                console.warn('⚠️ Erro ao salvar imagens novas:', uploadResult.error);
                setErrorMessage(`Vistoria salva, mas houve erro ao salvar as imagens: ${uploadResult.error}`);
              }
            }
            
            if (imagensExistentes.length > 0) {
              console.log(`✅ ${imagensExistentes.length} imagem(ns) existente(s) mantida(s)`);
            }
            
          } catch (imageError) {
            console.error('Erro ao processar imagens:', imageError);
            setErrorMessage('Vistoria salva, mas houve erro ao processar as imagens da trena');
          }
        }
        
        setTimeout(() => {
          handleCloseNovaVistoriaModal();
        }, 2000);
      } else {
        setErrorMessage(result.error);
      }
    } catch (error) {
      console.error('Erro ao salvar vistoria:', error);
      setErrorMessage('Erro interno do servidor');
    } finally {
      setSalvandoVistoria(false);
    }
  };

  // Cálculo de consumo baseado em dados da tabela tipos_consumo
  const calculateConsumo = () => {
    const area = parseFloat(vistoriaData.area) || 0;
    if (area === 0) return 0;

    let consumoTotal = area; // Base: 1 crédito por m²

    // Adicionar percentual por tipo de imóvel
    if (vistoriaData.tipoImovelId) {
      const tipoImovel = tiposImovel.find(t => t.id === vistoriaData.tipoImovelId);
      if (tipoImovel) {
        const tipoConsumo = tiposConsumo.find(tc => 
          tc.nome.toLowerCase() === tipoImovel.nome.toLowerCase()
        );
        if (tipoConsumo) {
          consumoTotal += (area * tipoConsumo.porcentagem / 100);
        }
      }
    }

    // Adicionar percentual por tipo de mobília
    if (vistoriaData.tipoMobiliaId) {
      const tipoMobilia = tiposMobilia.find(t => t.id === vistoriaData.tipoMobiliaId)
        || (vistoriaEditando?.tipo_mobilia_id === vistoriaData.tipoMobiliaId
          ? vistoriaEditando.tipos_mobilia
          : null);
      if (tipoMobilia) {
        const tipoConsumo = tiposConsumo.find(tc => 
          tc.nome.toLowerCase() === tipoMobilia.nome.toLowerCase()
        );
        if (tipoConsumo) {
          consumoTotal += (area * tipoConsumo.porcentagem / 100);
        }
      }
    }

    // Adicionar percentual se for Express
    const isExpressValue = isVistoriadorEditing && vistoriaEditando ? 
      vistoriaEditando.is_express : 
      vistoriaData.isExpress;
    
    if (isExpressValue) {
      const tipoConsumo = tiposConsumo.find(tc => 
        tc.nome.toLowerCase() === 'express'
      );
      if (tipoConsumo) {
        consumoTotal += (area * tipoConsumo.porcentagem / 100);
      }
    }

    // Adicionar percentual se for Filmagem
    const isFilmagemValue = isVistoriadorEditing && vistoriaEditando ? 
      vistoriaEditando.is_filmagem : 
      vistoriaData.isFilmagem;
    
    if (isFilmagemValue) {
      const tipoConsumo = tiposConsumo.find(tc => 
        tc.nome.toLowerCase() === 'filmagem'
      );
      if (tipoConsumo) {
        consumoTotal += (area * tipoConsumo.porcentagem / 100);
      }
    }

    // 🆕 Adicionar Taxa de Deslocamento (valor fixo, não multiplicado)
    const taxaDeslocamento = isVistoriadorEditing && vistoriaEditando ? 
      (parseFloat(vistoriaEditando.taxa_deslocamento) || 0) : 
      (parseFloat(vistoriaData.taxaDeslocamento) || 0);
    consumoTotal += taxaDeslocamento;

    return consumoTotal;
  };

  // Função para formatar data
  const formatDate = (dateString) => {
    const date = new Date(dateString + 'T00:00:00');
    return date.toLocaleDateString('pt-BR');
  };

  // 🚧 Função para recuperar vistoria específica por código
  const recuperarVistoriaPorCodigo = async (codigo) => {
    try {
      console.log(`🔍 Investigando vistoria ${codigo}...`);
      
      const result = await vistoriasService.buscarVistoriaPorCodigo(codigo);
      
      if (result.success) {
        console.log(`✅ Vistoria ${codigo} encontrada:`, result.data);
        
        // Verificar se o usuario_id está correto (deve ser do admin)
        const adminUserId = usuarioLogado.id;
        
        if (result.data.usuario_id !== adminUserId) {
          // Corrigir o usuario_id para o admin
          console.log(`🔧 Corrigindo usuario_id da vistoria ${codigo} de ${result.data.usuario_id} para ${adminUserId}`);
          
          const correcao = await vistoriasService.atualizarVistoria(result.data.id, {
            usuario_id: adminUserId
          });
          
          if (correcao.success) {
            console.log(`✅ Usuario_id da vistoria ${codigo} corrigido!`);
            // Recarregar lista
            await carregarDadosReaisDoSupabase();
            alert(`Vistoria ${codigo} recuperada com sucesso! Ela deve aparecer no painel agora.`);
            return true;
          } else {
            console.error(`❌ Erro ao corrigir usuario_id da vistoria ${codigo}:`, correcao.error);
            alert(`Erro ao corrigir vistoria ${codigo}: ${correcao.error}`);
            return false;
          }
        } else {
          alert(`Vistoria ${codigo} encontrada e já está correta!\n\nUsuário ID: ${result.data.usuario_id}\nVerifique os filtros ou tente recarregar a página.`);
          return true;
        }
      } else {
        console.log(`❌ Vistoria ${codigo} não encontrada:`, result.error);
        alert(`Vistoria ${codigo} não encontrada: ${result.error}`);
        return false;
      }
    } catch (error) {
      console.error(`Erro ao investigar vistoria ${codigo}:`, error);
      alert(`Erro ao investigar vistoria ${codigo}`);
      return false;
    }
  };

  // 🔧 Função robusta para recuperar todas as vistorias órfãs
  const recuperarTodasVistoriasOrfas = async () => {
    try {
      console.log('🔍 Iniciando busca por vistorias órfãs...');
      setLoading(true);
      
      // Buscar vistorias órfãs
      const result = await vistoriasService.buscarVistoriasOrfas(usuarioLogado.id);
      
      if (!result.success) {
        alert(`Erro ao buscar vistorias órfãs: ${result.error}`);
        return;
      }
      
      if (result.data.length === 0) {
        alert('✅ Nenhuma vistoria órfã encontrada! Todas as vistorias estão devidamente vinculadas.');
        return;
      }
      
      // Mostrar as vistorias encontradas e pedir confirmação
      const listaOrfas = result.data.map(v => 
        `- ${v.codigo} (${v.imobiliarias?.nome || 'S/Imob'}) - Área: ${v.area_imovel}m²`
      ).join('\n');
      
      const confirmar = window.confirm(
        `🔍 Encontradas ${result.data.length} vistorias órfãs:\n\n${listaOrfas}\n\n` +
        `Deseja transferir a propriedade dessas vistorias para sua conta de administrador?\n\n` +
        `⚠️ Isso fará com que elas apareçam novamente no seu painel.`
      );
      
      if (!confirmar) {
        console.log('❌ Correção cancelada pelo usuário');
        return;
      }
      
      // Corrigir as vistorias órfãs
      const idsParaCorrigir = result.data.map(v => v.id);
      const correcaoResult = await vistoriasService.corrigirVistoriasOrfas(idsParaCorrigir, usuarioLogado.id);
      
      if (correcaoResult.success) {
        // Recarregar lista
        await carregarDadosReaisDoSupabase();
        alert(`✅ ${correcaoResult.data.length} vistorias recuperadas com sucesso!\n\nElas devem aparecer no seu painel agora.`);
      } else {
        alert(`❌ Erro ao corrigir vistorias: ${correcaoResult.error}`);
      }
      
    } catch (error) {
      console.error('Erro geral ao recuperar vistorias órfãs:', error);
      alert('Erro geral ao recuperar vistorias órfãs');
    } finally {
      setLoading(false);
    }
  };

  // 🔄 Função para recarregar lista manualmente
  const handleRecarregarLista = async () => {
    try {
      setLoading(true);
      await carregarDadosReaisDoSupabase();
      setSuccessMessage('Lista de vistorias recarregada com sucesso!');
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (error) {
      console.error('Erro ao recarregar lista:', error);
      setErrorMessage('Erro ao recarregar lista de vistorias');
      setTimeout(() => setErrorMessage(''), 3000);
    } finally {
      setLoading(false);
    }
  };

  // 📄 Gera relatório em PDF A4 (multipágina automática via autoTable)
  const handleGerarRelatorio = async (isVistoriadorView = false) => {
    if (vistoriasFiltradas.length === 0) {
      alert('Não há vistorias para gerar o relatório!');
      return;
    }

    try {
      setGerandoRelatorio(true);

      const formatDate = (dateString) => {
        const date = new Date(dateString + 'T00:00:00');
        return date.toLocaleDateString('pt-BR');
      };

      const formatCurrency = (value) => {
        return new Intl.NumberFormat('pt-BR', {
          style: 'currency',
          currency: 'BRL'
        }).format(value || 0);
      };

      const remuneracoesPorVistoria = {};
      if (isVistoriadorView) {
        for (const vistoria of vistoriasFiltradas) {
          remuneracoesPorVistoria[vistoria.id] = await calcularRemuneracaoVistoria(vistoria);
        }
      }

      const totalGeral = vistoriasFiltradas.reduce((total, vistoria) => {
        if (isVistoriadorView) {
          return total + (remuneracoesPorVistoria[vistoria.id] || 0);
        }
        return total + (parseFloat(vistoria.valor_monetario) || 0);
      }, 0);

      const tableColumns = isVistoriadorView
        ? ['Código', 'Imobiliária', 'Data', 'Tipo', 'Área', 'Status', 'Consumo', 'Endereço', 'Remuneração']
        : ['Código', 'Imobiliária', 'Vistoriador', 'Data', 'Tipo', 'Área', 'Status', 'Consumo', 'Endereço', 'Valor'];

      // Pesos relativos das colunas (convertidos para mm no espaço útil)
      const colPesos = isVistoriadorView
        ? [10, 18, 10, 12, 8, 12, 8, 30, 12]
        : [8, 14, 12, 9, 11, 7, 11, 7, 28, 11];

      const body = vistoriasFiltradas.map((vistoria) => {
        const endereco = vistoria.endereco || 'N/A';
        const nomeVist = vistoria.vistoriadores?.nome || 'N/A';
        const partesNome = nomeVist.split(' ');

        return [
          String(vistoria.codigo ?? ''),
          vistoria.imobiliarias?.nome || 'N/A',
          ...(isVistoriadorView ? [] : [`${partesNome[0]} ${partesNome[1] || ''}`.trim()]),
          formatDate(vistoria.data_vistoria),
          vistoria.tipos_imoveis?.nome || 'N/A',
          `${vistoria.area_imovel}m²`,
          vistoria.tipos_mobilia?.nome || 'N/A',
          parseFloat(vistoria.consumo_calculado).toFixed(1),
          endereco,
          isVistoriadorView
            ? formatCurrency(remuneracoesPorVistoria[vistoria.id] || 0)
            : formatCurrency(vistoria.valor_monetario)
        ];
      });

      const agora = new Date();
      const dataHoraRelatorio = agora.toLocaleString('pt-BR');
      const timestamp = agora.toISOString().slice(0, 19).replace(/:/g, '-');
      const tipoRelatorio = isVistoriadorView ? 'remuneracao' : 'vistorias';
      const tituloRelatorio = isVistoriadorView
        ? 'Relatório de Remuneração - Vistoriador'
        : 'Relatório de Vistorias - Administração';

      const filtrosLinhas = [];
      if (filtroTexto) filtrosLinhas.push(`Busca: ${filtroTexto}`);
      if (dataInicio) filtrosLinhas.push(`Data Início: ${formatDate(dataInicio)}`);
      if (dataFim) filtrosLinhas.push(`Data Fim: ${formatDate(dataFim)}`);
      if (vistoriadorFiltro) filtrosLinhas.push(`Vistoriador: ${vistoriadorFiltro}`);

      // Paisagem: cabem todas as colunas sem cortar endereço
      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const marginX = 10;
      const metaEsquerda = [
        `Usuário: ${usuarioLogado?.nome || 'N/A'}`,
        `Data/Hora: ${dataHoraRelatorio}`,
        `Total de registros: ${vistoriasFiltradas.length}`
      ];
      const linhasMeta = Math.max(metaEsquerda.length, filtrosLinhas.length > 0 ? filtrosLinhas.length + 1 : 0);
      const headerHeight = 24 + linhasMeta * 3.5 + 4;
      const larguraUtil = pageWidth - marginX * 2;
      const somaPesos = colPesos.reduce((acc, peso) => acc + peso, 0);
      const colWidths = colPesos.map((peso) => (peso / somaPesos) * larguraUtil);

      const desenharCabecalho = () => {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(16);
        doc.setTextColor(13, 110, 253);
        doc.text('Controle de Vistorias', pageWidth / 2, 12, { align: 'center' });

        doc.setFontSize(11);
        doc.setTextColor(51, 51, 51);
        doc.text(tituloRelatorio, pageWidth / 2, 19, { align: 'center' });

        doc.setDrawColor(13, 110, 253);
        doc.setLineWidth(0.5);
        doc.line(marginX, 22, pageWidth - marginX, 22);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(102, 102, 102);

        metaEsquerda.forEach((linha, i) => {
          doc.text(linha, marginX, 26 + i * 3.5);
        });

        if (filtrosLinhas.length > 0) {
          doc.setFont('helvetica', 'bold');
          doc.text('Filtros Aplicados:', pageWidth - marginX, 26, { align: 'right' });
          doc.setFont('helvetica', 'normal');
          filtrosLinhas.forEach((linha, i) => {
            doc.text(linha, pageWidth - marginX, 29.5 + i * 3.5, { align: 'right' });
          });
        }
      };

      autoTable(doc, {
        head: [tableColumns],
        body,
        startY: headerHeight,
        margin: { top: headerHeight, left: marginX, right: marginX, bottom: 16 },
        tableWidth: 'auto',
        styles: {
          font: 'helvetica',
          fontSize: 7.5,
          cellPadding: 1.4,
          overflow: 'linebreak',
          valign: 'middle',
          textColor: [51, 51, 51],
          lineColor: [221, 221, 221],
          lineWidth: 0.1
        },
        headStyles: {
          fillColor: [13, 110, 253],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 8,
          halign: 'left'
        },
        alternateRowStyles: {
          fillColor: [248, 249, 250]
        },
        columnStyles: Object.fromEntries(
          tableColumns.map((col, index) => {
            const style = { cellWidth: colWidths[index] };
            if (['Código', 'Área', 'Consumo'].includes(col)) {
              style.halign = 'center';
            }
            if (['Remuneração', 'Valor'].includes(col)) {
              style.halign = 'right';
            }
            return [index, style];
          })
        ),
        didDrawPage: () => {
          desenharCabecalho();

          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7);
          doc.setTextColor(153, 153, 153);
          doc.text(
            `Sistema de Controle de Vistorias · © ${agora.getFullYear()}`,
            marginX,
            pageHeight - 8
          );
        }
      });

      // Bloco de encerramento na última página
      const finalY = doc.lastAutoTable?.finalY || headerHeight + 10;
      let resumoY = finalY + 8;

      if (resumoY > pageHeight - 28) {
        doc.addPage();
        desenharCabecalho();
        resumoY = headerHeight + 4;
      }

      doc.setDrawColor(13, 110, 253);
      doc.setFillColor(248, 251, 255);
      doc.setLineWidth(0.4);
      doc.roundedRect(marginX, resumoY, pageWidth - marginX * 2, 16, 1, 1, 'FD');

      doc.setFillColor(13, 110, 253);
      doc.rect(marginX, resumoY, 1.5, 16, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(51, 51, 51);
      doc.text('Encerramento do relatório', marginX + 5, resumoY + 5.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(85, 85, 85);
      doc.text(
        `${vistoriasFiltradas.length} registro(s) · Gerado em ${dataHoraRelatorio}`,
        marginX + 5,
        resumoY + 11
      );

      doc.setFontSize(8);
      doc.setTextColor(102, 102, 102);
      doc.text(
        isVistoriadorView ? 'Total de Remuneração' : 'Total Geral',
        pageWidth - marginX - 5,
        resumoY + 5.5,
        { align: 'right' }
      );

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(13, 110, 253);
      doc.text(formatCurrency(totalGeral), pageWidth - marginX - 5, resumoY + 12, { align: 'right' });

      // Numeração "Página X de Y" em todas as páginas (direita, sem sobrepor o rodapé)
      const totalPaginas = doc.internal.getNumberOfPages();
      for (let i = 1; i <= totalPaginas; i++) {
        doc.setPage(i);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(102, 102, 102);
        doc.text(`Página ${i} de ${totalPaginas}`, pageWidth - marginX, pageHeight - 8, { align: 'right' });
      }

      doc.save(`relatorio-${tipoRelatorio}-${timestamp}.pdf`);

      setSuccessMessage(
        totalPaginas === 1
          ? 'Relatório PDF gerado com sucesso (1 página A4)'
          : `Relatório PDF gerado com sucesso (${totalPaginas} páginas A4)`
      );
      setTimeout(() => setSuccessMessage(''), 6000);
    } catch (error) {
      console.error('Erro ao gerar relatório PDF:', error);
      setErrorMessage('Erro ao gerar relatório PDF. Tente novamente.');
      setTimeout(() => setErrorMessage(''), 5000);
    } finally {
      setGerandoRelatorio(false);
    }
  };

  // 🆕 Função para editar vistoria
  const handleEditarVistoria = async (vistoria, isFromVistoriador = false) => {
    try {
      setLoadingModal(true);
      areaMinimaJaCorrigidaRef.current = false;
      setVistoriaEditando(vistoria);
      setIsVistoriadorEditing(isFromVistoriador); // 🆕 Define se é do vistoriador

      // Carregar valor unitário da imobiliária
      const valorUnitario = await obterValorUnitarioMaisRecente(vistoria.imobiliaria_id);
      setValorUnitarioAtual(valorUnitario);

      // Preencher formulário com dados da vistoria
      setVistoriaData({
        codigo: vistoria.codigo,
        imobiliariaId: vistoria.imobiliaria_id,
        vistoriadorId: vistoria.vistoriador_id,
        tipoImovelId: vistoria.tipo_imovel_id,
        tipoVistoriaId: vistoria.tipo_vistoria_id,
        endereco: vistoria.endereco,
        dataVistoria: vistoria.data_vistoria,
        area: vistoria.area_imovel.toString(),
        tipoMobiliaId: vistoria.tipo_mobilia_id,
        taxaDeslocamento: vistoria.taxa_deslocamento ? vistoria.taxa_deslocamento.toString() : '',
        desconto: vistoria.desconto ? vistoria.desconto.toString() : '',
        isExpress: vistoria.is_express,
        isFilmagem: vistoria.is_filmagem
      });

      // Carregar imagens existentes da vistoria
      try {
        const imagensResult = await imagensVistoriaService.carregarImagensVistoria(vistoria.id);
        if (imagensResult.success && imagensResult.data.length > 0) {
          // Converter dados do banco para o formato do componente
          const imagensFormatadas = imagensResult.data.map(img => ({
            id: img.id,
            nome: img.nome_arquivo,
            dataUrl: img.url_publica,
            tamanho: img.tamanho_arquivo,
            fromDatabase: true, // Flag para identificar que veio do banco
            databaseId: img.id
          }));
          setImagensTrena(imagensFormatadas);
        } else {
          setImagensTrena([]);
        }
      } catch (error) {
        console.error('Erro ao carregar imagens da vistoria:', error);
        setImagensTrena([]);
      }
      
      setShowNovaVistoriaModal(true);
    } catch (error) {
      console.error('Erro ao abrir modal de edição:', error);
    } finally {
      setLoadingModal(false);
    }
  };

  // 🆕 Função para confirmar exclusão
  const handleConfirmarExclusao = (vistoria) => {
    setVistoriaParaExcluir(vistoria);
    setShowConfirmExcluir(true);
  };

  // 🆕 Função para excluir vistoria
  const handleExcluirVistoria = async () => {
    if (!vistoriaParaExcluir) return;

    try {
      setExcluindoVistoria(true);

      // Primeiro, excluir as imagens associadas à vistoria
      try {
        await imagensVistoriaService.excluirImagensVistoria(vistoriaParaExcluir.id);
        console.log('✅ Imagens da vistoria excluídas com sucesso');
      } catch (imagensError) {
        console.warn('⚠️ Erro ao excluir imagens da vistoria:', imagensError);
        // Continua com a exclusão da vistoria mesmo se falhar ao excluir imagens
      }

      const result = await vistoriasService.excluirVistoria(vistoriaParaExcluir.id);
      
      if (result.success) {
        // Atualizar lista de vistorias
        setVistorias(vistorias.filter(v => v.id !== vistoriaParaExcluir.id));
        
        // Fechar modal de confirmação
        setShowConfirmExcluir(false);
        setVistoriaParaExcluir(null);
        
        // Mostrar mensagem de sucesso
        alert(`Vistoria ${vistoriaParaExcluir.codigo} excluída com sucesso! Os créditos foram devolvidos à imobiliária.`);
      } else {
        alert('Erro ao excluir vistoria: ' + result.error);
      }
    } catch (error) {
      console.error('Erro ao excluir vistoria:', error);
      alert('Erro interno do servidor');
    } finally {
      setExcluindoVistoria(false);
    }
  };

  const filtrosAtivosAdmin = [
    filtroTexto ? 1 : 0,
    dataInicio ? 1 : 0,
    dataFim ? 1 : 0,
    vistoriadorFiltro ? 1 : 0
  ].reduce((a, b) => a + b, 0);

  const filtrosAtivosVistoriador = [
    filtroTexto ? 1 : 0,
    dataInicio ? 1 : 0,
    dataFim ? 1 : 0
  ].reduce((a, b) => a + b, 0);

  if (loading) {
    return (
      <DashboardLayout deslogar={deslogar} usuarioLogado={usuarioLogado}>
        <div className="dash-loading">
          <Spinner animation="border" />
          <p>Carregando dashboard...</p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout deslogar={deslogar} usuarioLogado={usuarioLogado}>
      <div className="dash-page">
        <section className="dash-hero">
          <div className="dash-hero__copy">
            <p className="dash-kicker">Operação de campo</p>
            <h2>Painel de vistorias</h2>
            <p className="dash-hero__lead">
              Acompanhe, filtre e registre vistorias com visão clara para gestão e equipe de campo.
            </p>
          </div>
          <div className="dash-hero__stats">
            <div className="dash-stat">
              <span>Registros</span>
              <strong>{vistoriasFiltradas.length}</strong>
            </div>
            <div className="dash-stat">
              <span>Visão</span>
              <strong>{activeTab === 'administrador' ? 'Admin' : 'Campo'}</strong>
            </div>
          </div>
        </section>

        <section className="dash-panel">
          <Tab.Container activeKey={activeTab} onSelect={(key) => setActiveTab(key)}>
            <div className="dash-tabs" role="tablist">
              {usuarioLogado?.tipo === 'admin' && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'administrador'}
                  className={`dash-tab ${activeTab === 'administrador' ? 'is-active' : ''}`}
                  onClick={() => setActiveTab('administrador')}
                >
                  <FontAwesomeIcon icon={faUserTie} />
                  <span>Administrador</span>
                  <em>{vistoriasFiltradas.length}</em>
                </button>
              )}
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'vistoriador'}
                className={`dash-tab ${activeTab === 'vistoriador' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('vistoriador')}
              >
                <FontAwesomeIcon icon={faUsers} />
                <span>Vistoriador</span>
                <em>{vistoriasFiltradas.length}</em>
              </button>
            </div>

            <Tab.Content>
              {usuarioLogado?.tipo === 'admin' && (
                <Tab.Pane eventKey="administrador">
                  <div className="dash-toolbar">
                    <p className="dash-toolbar__hint">
                      Visão completa — criar, editar e excluir vistorias
                    </p>
                    <div className="dash-toolbar__actions">
                      <button
                        type="button"
                        className="dash-btn dash-btn--ghost"
                        onClick={() => handleGerarRelatorio(false)}
                        title="Gerar relatório em PDF"
                        disabled={loading || gerandoRelatorio || vistoriasFiltradas.length === 0}
                      >
                        {gerandoRelatorio ? (
                          <Spinner animation="border" size="sm" />
                        ) : (
                          <>
                            <FontAwesomeIcon icon={faFilePdf} />
                            Relatório
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        className="dash-btn dash-btn--ghost"
                        onClick={handleRecarregarLista}
                        title="Recarregar lista de vistorias"
                        disabled={loading}
                      >
                        <FontAwesomeIcon icon={faSync} spin={loading} />
                        {isMobile ? 'Recarregar' : null}
                      </button>

                      <button
                        type="button"
                        className="dash-btn dash-btn--primary"
                        onClick={handleShowNovaVistoriaModal}
                        disabled={loading || loadingModal}
                      >
                        {loadingModal ? (
                          <>
                            <Spinner animation="border" size="sm" />
                            Carregando...
                          </>
                        ) : (
                          <>
                            <FontAwesomeIcon icon={faPlus} />
                            Nova Vistoria
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="dash-summary">
                    <div className="dash-summary__filters">
                      <button
                        type="button"
                        className={`dash-btn dash-btn--ghost ${filtrosVisiveis ? 'is-active' : ''}`}
                        onClick={() => setFiltrosVisiveis(!filtrosVisiveis)}
                      >
                        <FontAwesomeIcon icon={faFilter} />
                        Filtros
                        <FontAwesomeIcon icon={filtrosVisiveis ? faChevronUp : faChevronDown} />
                      </button>
                      {filtrosAtivosAdmin > 0 && (
                        <span className="dash-count-badge">{filtrosAtivosAdmin}</span>
                      )}
                    </div>
                    <div className="dash-metric">
                      <span>Total de valores</span>
                      <strong className="dash-metric__value">
                        <TotalValorVistorias vistorias={vistoriasFiltradas} />
                      </strong>
                    </div>
                  </div>

                  {filtrosVisiveis && (
                    <div className="dash-filters">
                      <div className="dash-field dash-field--search">
                        <FontAwesomeIcon icon={faSearch} />
                        <input
                          type="text"
                          placeholder="Buscar vistorias..."
                          value={filtroTexto}
                          onChange={(e) => setFiltroTexto(e.target.value)}
                        />
                      </div>
                      <input
                        type="date"
                        className="dash-input"
                        value={dataInicio}
                        onChange={(e) => setDataInicio(e.target.value)}
                        title="Data de início"
                      />
                      <input
                        type="date"
                        className="dash-input"
                        value={dataFim}
                        onChange={(e) => setDataFim(e.target.value)}
                        title="Data final"
                      />
                      <select
                        className="dash-input"
                        value={vistoriadorFiltro}
                        onChange={(e) => setVistoriadorFiltro(e.target.value)}
                      >
                        <option value="">Todos os vistoriadores</option>
                        {vistoriadores.map((vistoriador) => (
                          <option key={vistoriador.id} value={vistoriador.id}>
                            {vistoriador.nome}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="dash-btn dash-btn--ghost"
                        onClick={() => {
                          setFiltroTexto('');
                          setDataInicio('');
                          setDataFim('');
                          setVistoriadorFiltro('');
                        }}
                      >
                        Limpar
                      </button>
                    </div>
                  )}

                  <TabelaVistorias
                    vistoriasFiltradas={vistoriasFiltradas}
                    formatDate={formatDate}
                    handleEditarVistoria={handleEditarVistoria}
                    handleConfirmarExclusao={handleConfirmarExclusao}
                    isVistoriadorView={false}
                    usuarioLogado={usuarioLogado}
                  />
                </Tab.Pane>
              )}

              <Tab.Pane eventKey="vistoriador">
                <div className="dash-toolbar">
                  <p className="dash-toolbar__hint">
                    Suas vistorias — edição permitida. Custos são lançados por dia, não por vistoria.
                  </p>
                  <div className="dash-toolbar__actions">
                    <button
                      type="button"
                      className="dash-btn dash-btn--ghost"
                      onClick={handleOpenCustosModal}
                      title="Registrar custos do dia (Uber, passagem, etc.)"
                    >
                      <FontAwesomeIcon icon={faWallet} />
                      Custos do dia
                    </button>
                    <button
                      type="button"
                      className="dash-btn dash-btn--ghost"
                      onClick={() => handleGerarRelatorio(true)}
                      title="Gerar relatório de remuneração em PDF"
                      disabled={loading || gerandoRelatorio || vistoriasFiltradas.length === 0}
                    >
                      {gerandoRelatorio ? (
                        <Spinner animation="border" size="sm" />
                      ) : (
                        <>
                          <FontAwesomeIcon icon={faFilePdf} />
                          Relatório
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="dash-summary">
                  <div className="dash-summary__filters">
                    <button
                      type="button"
                      className={`dash-btn dash-btn--ghost ${filtrosVisiveis ? 'is-active' : ''}`}
                      onClick={() => setFiltrosVisiveis(!filtrosVisiveis)}
                    >
                      <FontAwesomeIcon icon={faFilter} />
                      Filtros
                      <FontAwesomeIcon icon={filtrosVisiveis ? faChevronUp : faChevronDown} />
                    </button>
                    {filtrosAtivosVistoriador > 0 && (
                      <span className="dash-count-badge">{filtrosAtivosVistoriador}</span>
                    )}
                  </div>
                  <div className="dash-metrics-row">
                    <div className="dash-metric dash-metric--mint">
                      <span>Total de remuneração</span>
                      <strong className="dash-metric__value">
                        <TotalRemuneracaoVistoriadores vistorias={vistoriasFiltradas} />
                      </strong>
                    </div>
                    <div className="dash-metric dash-metric--cost">
                      <span>Custos do período</span>
                      <strong className="dash-metric__value">
                        <TotalCustosPeriodo custos={custosDiarios} />
                      </strong>
                    </div>
                    <div className="dash-metric dash-metric--liquid">
                      <span>Remuneração líquida</span>
                      <strong className="dash-metric__value">
                        <RemuneracaoLiquidaPeriodo
                          vistorias={vistoriasFiltradas}
                          custos={custosDiarios}
                        />
                      </strong>
                    </div>
                  </div>
                </div>

                {filtrosVisiveis && (
                  <div className="dash-filters">
                    <div className="dash-field dash-field--search">
                      <FontAwesomeIcon icon={faSearch} />
                      <input
                        type="text"
                        placeholder="Buscar vistorias..."
                        value={filtroTexto}
                        onChange={(e) => setFiltroTexto(e.target.value)}
                      />
                    </div>
                    <input
                      type="date"
                      className="dash-input"
                      value={dataInicio}
                      onChange={(e) => setDataInicio(e.target.value)}
                      title="Data de início"
                    />
                    <input
                      type="date"
                      className="dash-input"
                      value={dataFim}
                      onChange={(e) => setDataFim(e.target.value)}
                      title="Data final"
                    />
                    <button
                      type="button"
                      className="dash-btn dash-btn--ghost"
                      onClick={() => {
                        setFiltroTexto('');
                        setDataInicio('');
                        setDataFim('');
                      }}
                    >
                      Limpar
                    </button>
                  </div>
                )}

                <TabelaVistorias
                  vistoriasFiltradas={vistoriasFiltradas}
                  formatDate={formatDate}
                  handleEditarVistoria={handleEditarVistoria}
                  handleConfirmarExclusao={handleConfirmarExclusao}
                  isVistoriadorView={true}
                  usuarioLogado={usuarioLogado}
                />
              </Tab.Pane>
            </Tab.Content>
          </Tab.Container>
        </section>

        {/* Modal Nova/Editar Vistoria */}
        <Modal
          show={showNovaVistoriaModal}
          onHide={handleCloseNovaVistoriaModal}
          size="xl"
          className="vist-modal"
          dialogClassName="vist-modal-dialog"
          contentClassName="vist-modal-content"
          centered
          scrollable
        >
          <Modal.Header closeButton className="vist-modal__header">
            <div className="vist-modal__title-wrap">
              <div className="vist-modal__mark" aria-hidden="true">
                <FontAwesomeIcon icon={vistoriaEditando ? faEdit : faPlus} />
              </div>
              <div>
                <p className="vist-modal__kicker">Operação de campo</p>
                <Modal.Title as="h2">
                  {vistoriaEditando
                    ? (isVistoriadorEditing ? 'Editar Vistoria (Vistoriador)' : 'Editar Vistoria')
                    : 'Nova Vistoria'}
                </Modal.Title>
                <p className="vist-modal__lead">
                  Preencha os dados técnicos do imóvel e confirme o lançamento.
                </p>
              </div>
            </div>
          </Modal.Header>

          <Modal.Body className="vist-modal__body">
            {successMessage && (
              <Alert variant="success" className="vist-alert vist-alert--ok">{successMessage}</Alert>
            )}

            {errorMessage && (
              <Alert variant="danger" className="vist-alert vist-alert--error">{errorMessage}</Alert>
            )}

            <PreencherComPrint
              enabled={showNovaVistoriaModal}
              pasteActive={showNovaVistoriaModal}
              catalogs={{
                imobiliarias,
                vistoriadores,
                tiposImovel,
                tiposVistoria,
                tiposMobilia
              }}
              onAplicar={handleAplicarDadosDoPrint}
            />

            <Form className="vist-form">
              <section className="vist-section">
                <header className="vist-section__head">
                  <h3>Identificação</h3>
                  <p>Código e data da vistoria</p>
                </header>
                <div className="vist-grid vist-grid--2">
                  <Form.Group className="vist-field">
                    <Form.Label>Código</Form.Label>
                    <Form.Control
                      type="text"
                      name="codigo"
                      value={vistoriaData.codigo}
                      onChange={handleVistoriaInputChange}
                      isInvalid={!!vistoriaErrors.codigo}
                      placeholder="Ex: VST-2025-001"
                    />
                    <Form.Control.Feedback type="invalid">
                      {vistoriaErrors.codigo}
                    </Form.Control.Feedback>
                  </Form.Group>

                  <Form.Group className="vist-field">
                    <Form.Label>Data da Vistoria</Form.Label>
                    <Form.Control
                      type="date"
                      name="dataVistoria"
                      value={vistoriaData.dataVistoria}
                      onChange={handleVistoriaInputChange}
                      isInvalid={!!vistoriaErrors.dataVistoria}
                    />
                    <Form.Control.Feedback type="invalid">
                      {vistoriaErrors.dataVistoria}
                    </Form.Control.Feedback>
                  </Form.Group>
                </div>
              </section>

              <section className="vist-section">
                <header className="vist-section__head">
                  <h3>Responsáveis</h3>
                  <p>Imobiliária e profissional de campo</p>
                </header>
                <div className="vist-grid vist-grid--2">
                  <Form.Group className="vist-field">
                    <Form.Label>Imobiliária</Form.Label>
                    <Form.Select
                      name="imobiliariaId"
                      value={vistoriaData.imobiliariaId}
                      onChange={handleVistoriaInputChange}
                      isInvalid={!!vistoriaErrors.imobiliariaId}
                      disabled={isVistoriadorEditing}
                      style={isVistoriadorEditing ? { cursor: 'not-allowed' } : {}}
                    >
                      <option value="">Selecione uma imobiliária</option>
                      {imobiliarias.map((imobiliaria) => (
                        <option key={imobiliaria.id} value={imobiliaria.id}>
                          {imobiliaria.nome}
                        </option>
                      ))}
                    </Form.Select>
                    <Form.Control.Feedback type="invalid">
                      {vistoriaErrors.imobiliariaId}
                    </Form.Control.Feedback>
                  </Form.Group>

                  <Form.Group className="vist-field">
                    <Form.Label>Vistoriador</Form.Label>
                    <Form.Select
                      name="vistoriadorId"
                      value={vistoriaData.vistoriadorId}
                      onChange={handleVistoriaInputChange}
                      isInvalid={!!vistoriaErrors.vistoriadorId}
                      disabled={isVistoriadorEditing}
                      style={isVistoriadorEditing ? { cursor: 'not-allowed' } : {}}
                    >
                      <option value="">Selecione um vistoriador</option>
                      {vistoriadores.map((vistoriador) => (
                        <option key={vistoriador.id} value={vistoriador.id}>
                          {vistoriador.nome}
                        </option>
                      ))}
                    </Form.Select>
                    <Form.Control.Feedback type="invalid">
                      {vistoriaErrors.vistoriadorId}
                    </Form.Control.Feedback>
                  </Form.Group>
                </div>
              </section>

              <section className="vist-section">
                <header className="vist-section__head">
                  <h3>Classificação</h3>
                  <p>Tipologia do imóvel e da vistoria</p>
                </header>
                <div className="vist-grid vist-grid--3">
                  <Form.Group className="vist-field">
                    <Form.Label>Tipo de Imóvel</Form.Label>
                    <Form.Select
                      name="tipoImovelId"
                      value={vistoriaData.tipoImovelId}
                      onChange={handleVistoriaInputChange}
                      isInvalid={!!vistoriaErrors.tipoImovelId}
                    >
                      <option value="">Selecione o tipo</option>
                      {tiposImovel.map((tipo) => (
                        <option key={tipo.id} value={tipo.id}>
                          {tipo.nome}
                        </option>
                      ))}
                    </Form.Select>
                    <Form.Control.Feedback type="invalid">
                      {vistoriaErrors.tipoImovelId}
                    </Form.Control.Feedback>
                  </Form.Group>

                  <Form.Group className="vist-field">
                    <Form.Label>Tipo de Vistoria</Form.Label>
                    <Form.Select
                      name="tipoVistoriaId"
                      value={vistoriaData.tipoVistoriaId}
                      onChange={handleVistoriaInputChange}
                      isInvalid={!!vistoriaErrors.tipoVistoriaId}
                    >
                      <option value="">Selecione o tipo</option>
                      {tiposVistoria.map((tipo) => (
                        <option key={tipo.id} value={tipo.id}>
                          {tipo.nome}
                        </option>
                      ))}
                    </Form.Select>
                    <Form.Control.Feedback type="invalid">
                      {vistoriaErrors.tipoVistoriaId}
                    </Form.Control.Feedback>
                  </Form.Group>

                  <Form.Group className="vist-field">
                    <Form.Label>Tipo de Mobília</Form.Label>
                    <Form.Select
                      name="tipoMobiliaId"
                      value={vistoriaData.tipoMobiliaId}
                      onChange={handleVistoriaInputChange}
                      isInvalid={!!vistoriaErrors.tipoMobiliaId}
                    >
                      <option value="">Selecione o tipo</option>
                      {tiposMobilia.map((tipo) => (
                        <option key={tipo.id} value={tipo.id}>
                          {tipo.nome}
                        </option>
                      ))}
                      {vistoriaEditando?.tipos_mobilia &&
                        !tiposMobilia.some((t) => t.id === vistoriaEditando.tipo_mobilia_id) && (
                        <option value={vistoriaEditando.tipo_mobilia_id}>
                          {vistoriaEditando.tipos_mobilia.nome} (inativo)
                        </option>
                      )}
                    </Form.Select>
                    <Form.Control.Feedback type="invalid">
                      {vistoriaErrors.tipoMobiliaId}
                    </Form.Control.Feedback>
                  </Form.Group>
                </div>
              </section>

              <section className="vist-section">
                <header className="vist-section__head">
                  <h3>Localização e área</h3>
                  <p>Endereço do imóvel e metragem</p>
                </header>
                <div className="vist-grid vist-grid--address">
                  <Form.Group className="vist-field vist-field--wide">
                    <Form.Label>Endereço</Form.Label>
                    <Form.Control
                      type="text"
                      name="endereco"
                      value={vistoriaData.endereco}
                      onChange={handleVistoriaInputChange}
                      isInvalid={!!vistoriaErrors.endereco}
                      placeholder="Ex: Rua das Flores, 123 - Centro"
                    />
                    <Form.Control.Feedback type="invalid">
                      {vistoriaErrors.endereco}
                    </Form.Control.Feedback>
                  </Form.Group>

                  <Form.Group className="vist-field">
                    <Form.Label>Área do Imóvel</Form.Label>
                    <InputGroup>
                      <Form.Control
                        type="number"
                        name="area"
                        value={vistoriaData.area}
                        onChange={handleVistoriaInputChange}
                        onBlur={handleAreaBlur}
                        isInvalid={!!vistoriaErrors.area}
                        placeholder="120"
                        min="0"
                        step="0.01"
                      />
                      <InputGroup.Text>m²</InputGroup.Text>
                      <Form.Control.Feedback type="invalid">
                        {vistoriaErrors.area}
                      </Form.Control.Feedback>
                    </InputGroup>
                  </Form.Group>
                </div>
              </section>

              <section className="vist-section">
                <header className="vist-section__head">
                  <h3>Condições e complementos</h3>
                  <p>Taxas, descontos e serviços adicionais</p>
                </header>

                <div className={`vist-grid ${isVistoriadorEditing ? 'vist-grid--2' : 'vist-grid--2'}`}>
                  <Form.Group className="vist-field">
                    <Form.Label>Taxa de Deslocamento</Form.Label>
                    <InputGroup>
                      <Form.Control
                        type="number"
                        name="taxaDeslocamento"
                        value={vistoriaData.taxaDeslocamento}
                        onChange={handleVistoriaInputChange}
                        placeholder="0.00"
                        min="0"
                        step="0.01"
                        readOnly={isVistoriadorEditing}
                        style={isVistoriadorEditing ? { backgroundColor: '#f8f9fa', cursor: 'not-allowed' } : {}}
                      />
                      <InputGroup.Text>créditos</InputGroup.Text>
                    </InputGroup>
                    {!isVistoriadorEditing && (
                      <Form.Text className="vist-hint">
                        Valor fixo adicionado ao consumo total (não multiplicado pela área)
                      </Form.Text>
                    )}
                  </Form.Group>

                  {!isVistoriadorEditing && (
                    <Form.Group className="vist-field">
                      <Form.Label>Desconto</Form.Label>
                      <InputGroup>
                        <InputGroup.Text>R$</InputGroup.Text>
                        <Form.Control
                          type="number"
                          name="desconto"
                          value={vistoriaData.desconto}
                          onChange={handleVistoriaInputChange}
                          placeholder="0,00"
                          min="0"
                          step="0.01"
                        />
                      </InputGroup>
                      <Form.Text className="vist-hint">
                        Valor do desconto em reais aplicado ao valor final
                      </Form.Text>
                    </Form.Group>
                  )}
                </div>

                <div className="vist-toggles">
                  <label
                    className={`vist-toggle ${vistoriaData.isExpress ? 'is-on' : ''} ${isVistoriadorEditing ? 'is-disabled' : ''}`}
                  >
                    <input
                      type="checkbox"
                      className="form-check-input"
                      name="isExpress"
                      checked={vistoriaData.isExpress}
                      onChange={handleVistoriaInputChange}
                      disabled={isVistoriadorEditing}
                      style={isVistoriadorEditing ? { cursor: 'not-allowed' } : {}}
                    />
                    <span className="vist-toggle__icon vist-toggle__icon--warn">
                      <FontAwesomeIcon icon={faBolt} />
                    </span>
                    <span className="vist-toggle__copy">
                      <strong style={isVistoriadorEditing ? { color: '#6c757d' } : {}}>
                        Serviço Express
                      </strong>
                      {!isVistoriadorEditing && (
                        <small>Atendimento prioritário</small>
                      )}
                    </span>
                  </label>

                  <label
                    className={`vist-toggle ${vistoriaData.isFilmagem ? 'is-on' : ''} ${isVistoriadorEditing ? 'is-disabled' : ''}`}
                  >
                    <input
                      type="checkbox"
                      className="form-check-input"
                      name="isFilmagem"
                      checked={vistoriaData.isFilmagem}
                      onChange={handleVistoriaInputChange}
                      disabled={isVistoriadorEditing}
                      style={isVistoriadorEditing ? { cursor: 'not-allowed' } : {}}
                    />
                    <span className="vist-toggle__icon vist-toggle__icon--info">
                      <FontAwesomeIcon icon={faCamera} />
                    </span>
                    <span className="vist-toggle__copy">
                      <strong style={isVistoriadorEditing ? { color: '#6c757d' } : {}}>
                        Filmagem
                      </strong>
                      {!isVistoriadorEditing && (
                        <small>Inclui filmagem do imóvel</small>
                      )}
                    </span>
                  </label>
                </div>
              </section>

              <section className="vist-section vist-section--resumo">
                <header className="vist-section__head">
                  <h3>Resumo do cálculo</h3>
                  <p>Consumo e valor estimados automaticamente</p>
                </header>

                <div className="vist-resumo">
                  <div className="vist-resumo__consumo">
                    <span>Consumo</span>
                    <strong>{calculateConsumo().toFixed(2)}</strong>
                    <em>créditos</em>
                    <small>Cálculo automático baseado na área e parâmetros</small>
                  </div>

                  {vistoriaData.imobiliariaId && valorUnitarioAtual > 0 && (
                    <div className={`vist-resumo__valor ${isVistoriadorEditing ? 'is-mint' : ''}`}>
                      {(() => {
                        if (isVistoriadorEditing) {
                          const valorUnitarioVistoriador = vistoriaEditando?.valor_unitario_vistoriador || 0;
                          const remuneracao = calculateConsumo() * valorUnitarioVistoriador;

                          return (
                            <>
                              <span>Sua remuneração</span>
                              <strong>
                                {new Intl.NumberFormat('pt-BR', {
                                  style: 'currency',
                                  currency: 'BRL'
                                }).format(remuneracao)}
                              </strong>
                              <small>
                                {calculateConsumo().toFixed(2)} créditos × {new Intl.NumberFormat('pt-BR', {
                                  style: 'currency',
                                  currency: 'BRL'
                                }).format(valorUnitarioVistoriador)}
                              </small>
                            </>
                          );
                        }

                        const valorBase = calculateConsumo() * valorUnitarioAtual;
                        const desconto = parseFloat(vistoriaData.desconto) || 0;
                        const valorFinal = Math.max(0, valorBase - desconto);

                        return (
                          <>
                            <span>Valor da vistoria</span>
                            <strong>
                              {new Intl.NumberFormat('pt-BR', {
                                style: 'currency',
                                currency: 'BRL'
                              }).format(valorFinal)}
                            </strong>
                            <small>
                              {calculateConsumo().toFixed(2)} créditos × {new Intl.NumberFormat('pt-BR', {
                                style: 'currency',
                                currency: 'BRL'
                              }).format(valorUnitarioAtual)} = {new Intl.NumberFormat('pt-BR', {
                                style: 'currency',
                                currency: 'BRL'
                              }).format(valorBase)}
                              {desconto > 0 && (
                                <> · Desconto: -{new Intl.NumberFormat('pt-BR', {
                                  style: 'currency',
                                  currency: 'BRL'
                                }).format(desconto)}</>
                              )}
                            </small>
                          </>
                        );
                      })()}
                    </div>
                  )}
                </div>

              </section>

              {vistoriaEditando && (
                <section className="vist-section">
                  <header className="vist-section__head">
                    <h3>Evidências de campo</h3>
                    <p>Imagens da trena a laser</p>
                  </header>
                  <ImageUploadTrena
                    imagens={imagensTrena}
                    onImagensChange={setImagensTrena}
                    maxImages={2}
                  />
                </section>
              )}

              {vistoriaData.imobiliariaId && valorUnitarioAtual > 0 && creditosDisponiveis < calculateConsumo() && !isVistoriadorEditing && (
                <Alert variant="danger" className="vist-alert vist-alert--error">
                  <strong>Créditos insuficientes!</strong>
                  <div className="mt-2">
                    <small>
                      <strong>Créditos disponíveis:</strong> {creditosDisponiveis.toFixed(2)} créditos
                      <br />
                      <strong>Créditos necessários:</strong> {calculateConsumo().toFixed(2)} créditos
                      <br />
                      <strong>Saldo após vistoria:</strong> {(creditosDisponiveis - calculateConsumo()).toFixed(2)} créditos
                    </small>
                  </div>
                  <div className="mt-2">
                    <small className="text-muted">
                      Esta vistoria pode ser lançada mesmo com créditos insuficientes.
                      O saldo da imobiliária ficará negativo.
                    </small>
                  </div>
                </Alert>
              )}

              {vistoriaData.imobiliariaId && valorUnitarioAtual === 0 && (
                <Alert variant="warning" className="vist-alert vist-alert--warn">
                  <strong>Atenção:</strong> Esta imobiliária ainda não possui créditos cadastrados.
                  <br />
                  <small>É necessário realizar uma venda de créditos antes de lançar vistorias.</small>
                </Alert>
              )}
            </Form>
          </Modal.Body>

          <Modal.Footer className="vist-modal__footer">
            <button
              type="button"
              className="dash-btn dash-btn--ghost"
              onClick={handleCloseNovaVistoriaModal}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="dash-btn dash-btn--primary"
              onClick={handleSaveVistoria}
              disabled={salvandoVistoria || imobiliarias.length === 0 || vistoriadores.length === 0}
            >
              {salvandoVistoria ? (
                <>
                  <Spinner animation="border" size="sm" />
                  Salvando...
                </>
              ) : (
                <>
                  <FontAwesomeIcon icon={vistoriaEditando ? faEdit : faPlus} />
                  {vistoriaEditando ? 'Atualizar Vistoria' : 'Cadastrar Vistoria'}
                </>
              )}
            </button>
          </Modal.Footer>
        </Modal>

        {/* Modal de Confirmação de Exclusão */}
        <Modal show={showConfirmExcluir} onHide={() => setShowConfirmExcluir(false)}>
          <Modal.Header closeButton>
            <Modal.Title>Confirmar Exclusão</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <Alert variant="warning">
              <strong>⚠️ Atenção!</strong> Esta ação não pode ser desfeita.
            </Alert>
            <p>
              Deseja realmente excluir a vistoria <strong>{vistoriaParaExcluir?.codigo}</strong>?
            </p>
            <p className="text-muted">
              Os créditos consumidos (<strong>{vistoriaParaExcluir?.consumo_calculado} créditos</strong>) 
              serão automaticamente devolvidos à imobiliária <strong>{vistoriaParaExcluir?.imobiliarias?.nome}</strong>.
            </p>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowConfirmExcluir(false)}>
              Cancelar
            </Button>
            <Button 
              variant="danger" 
              onClick={handleExcluirVistoria}
              disabled={excluindoVistoria}
            >
              {excluindoVistoria ? (
                <>
                  <Spinner animation="border" size="sm" className="me-2" />
                  Excluindo...
                </>
              ) : (
                <>
                  <FontAwesomeIcon icon={faTrash} className="me-1" />
                  Confirmar Exclusão
                </>
              )}
            </Button>
          </Modal.Footer>
        </Modal>

        {/* Modal de Custos Diários — separado dos modais de vistoria */}
        <Modal
          show={showCustosModal}
          onHide={handleCloseCustosModal}
          size="lg"
          className="custo-modal"
          dialogClassName="custo-modal-dialog"
          contentClassName="custo-modal-content"
          centered
          scrollable
        >
          <Modal.Header closeButton className="custo-modal__header">
            <div className="custo-modal__title-wrap">
              <div className="custo-modal__mark" aria-hidden="true">
                <FontAwesomeIcon icon={faReceipt} />
              </div>
              <div>
                <p className="custo-modal__kicker">Controle financeiro de campo</p>
                <Modal.Title>
                  {custoEditando ? 'Editar custo do dia' : 'Custos do dia'}
                </Modal.Title>
                <p className="custo-modal__lead">
                  Lance despesas por data (Uber, passagem, estacionamento). Um único custo cobre todas as vistorias daquele dia — sem rateio manual.
                </p>
              </div>
            </div>
          </Modal.Header>

          <Modal.Body className="custo-modal__body">
            {custoFeedback.message && (
              <Alert
                variant={custoFeedback.type === 'success' ? 'success' : 'danger'}
                onClose={() => setCustoFeedback({ type: '', message: '' })}
                dismissible
              >
                {custoFeedback.message}
              </Alert>
            )}

            <form id="form-custo-diario" onSubmit={handleSalvarCusto} className="custo-form">
              <div className="custo-form__grid">
                {usuarioLogado?.tipo === 'admin' && (
                  <Form.Group className="custo-field">
                    <Form.Label>Vistoriador</Form.Label>
                    <Form.Select
                      value={custoForm.vistoriadorId}
                      onChange={(e) => setCustoForm((prev) => ({ ...prev, vistoriadorId: e.target.value }))}
                      isInvalid={!!custoErrors.vistoriadorId}
                      disabled={!!custoEditando}
                    >
                      <option value="">Selecione...</option>
                      {vistoriadores.map((v) => (
                        <option key={v.id} value={v.id}>{v.nome}</option>
                      ))}
                    </Form.Select>
                    <Form.Control.Feedback type="invalid">
                      {custoErrors.vistoriadorId}
                    </Form.Control.Feedback>
                  </Form.Group>
                )}

                <Form.Group className="custo-field">
                  <Form.Label>Data do custo</Form.Label>
                  <Form.Control
                    type="date"
                    value={custoForm.dataCusto}
                    onChange={(e) => setCustoForm((prev) => ({ ...prev, dataCusto: e.target.value }))}
                    isInvalid={!!custoErrors.dataCusto}
                  />
                  <Form.Control.Feedback type="invalid">
                    {custoErrors.dataCusto}
                  </Form.Control.Feedback>
                </Form.Group>

                <Form.Group className="custo-field">
                  <Form.Label>Categoria</Form.Label>
                  <Form.Select
                    value={custoForm.categoria}
                    onChange={(e) => setCustoForm((prev) => ({ ...prev, categoria: e.target.value }))}
                    isInvalid={!!custoErrors.categoria}
                  >
                    {CATEGORIAS_CUSTO.map((cat) => (
                      <option key={cat.value} value={cat.value}>{cat.label}</option>
                    ))}
                  </Form.Select>
                  <Form.Control.Feedback type="invalid">
                    {custoErrors.categoria}
                  </Form.Control.Feedback>
                </Form.Group>

                <Form.Group className="custo-field">
                  <Form.Label>Valor</Form.Label>
                  <InputGroup>
                    <InputGroup.Text>R$</InputGroup.Text>
                    <Form.Control
                      type="number"
                      min="0.01"
                      step="0.01"
                      placeholder="0,00"
                      value={custoForm.valor}
                      onChange={(e) => setCustoForm((prev) => ({ ...prev, valor: e.target.value }))}
                      isInvalid={!!custoErrors.valor}
                    />
                    <Form.Control.Feedback type="invalid">
                      {custoErrors.valor}
                    </Form.Control.Feedback>
                  </InputGroup>
                </Form.Group>

                <Form.Group className="custo-field custo-field--wide">
                  <Form.Label>Descrição</Form.Label>
                  <Form.Control
                    type="text"
                    placeholder="Ex.: Uber ida e volta — região norte"
                    value={custoForm.descricao}
                    onChange={(e) => setCustoForm((prev) => ({ ...prev, descricao: e.target.value }))}
                    isInvalid={!!custoErrors.descricao}
                  />
                  <Form.Control.Feedback type="invalid">
                    {custoErrors.descricao}
                  </Form.Control.Feedback>
                </Form.Group>
              </div>

              <div className="custo-form__actions">
                {custoEditando && (
                  <button
                    type="button"
                    className="dash-btn dash-btn--ghost"
                    onClick={() => resetCustoForm({
                      vistoriadorId: custoForm.vistoriadorId,
                      dataCusto: custoForm.dataCusto
                    })}
                  >
                    Cancelar edição
                  </button>
                )}
                <button
                  type="submit"
                  className="dash-btn dash-btn--primary"
                  disabled={salvandoCusto}
                >
                  {salvandoCusto ? (
                    <>
                      <Spinner animation="border" size="sm" />
                      Salvando...
                    </>
                  ) : (
                    <>
                      <FontAwesomeIcon icon={custoEditando ? faEdit : faPlus} />
                      {custoEditando ? 'Atualizar custo' : 'Adicionar custo'}
                    </>
                  )}
                </button>
              </div>
            </form>

            <section className="custo-list">
              <header className="custo-list__head">
                <div>
                  <h3>Lançamentos do período</h3>
                  <p>
                    {dataInicio || dataFim
                      ? 'Respeitam o filtro de datas do painel.'
                      : 'Todos os custos ativos. Use o filtro de datas no painel para isolar um período.'}
                  </p>
                </div>
                <strong>{formatCurrencyBRL(custosDiariosService.somarValores(custosDiarios))}</strong>
              </header>

              {custosDiarios.length === 0 ? (
                <div className="custo-list__empty">
                  <FontAwesomeIcon icon={faWallet} />
                  <p>Nenhum custo lançado neste período.</p>
                </div>
              ) : (
                <ul className="custo-list__items">
                  {custosDiarios.map((custo) => (
                    <li key={custo.id} className="custo-item">
                      <div className="custo-item__main">
                        <span className="custo-item__cat">{labelCategoriaCusto(custo.categoria)}</span>
                        <strong className="custo-item__desc">{custo.descricao}</strong>
                        <span className="custo-item__meta">
                          {formatDate(custo.data_custo)}
                          {usuarioLogado?.tipo === 'admin' && custo.vistoriadores?.nome
                            ? ` · ${custo.vistoriadores.nome}`
                            : ''}
                        </span>
                      </div>
                      <div className="custo-item__side">
                        <strong>{formatCurrencyBRL(custo.valor)}</strong>
                        <div className="custo-item__actions">
                          <button
                            type="button"
                            className="dash-btn dash-btn--ghost"
                            title="Editar"
                            onClick={() => handleEditarCusto(custo)}
                          >
                            <FontAwesomeIcon icon={faEdit} />
                          </button>
                          <button
                            type="button"
                            className="dash-btn dash-btn--danger-ghost"
                            title="Excluir"
                            onClick={() => handleExcluirCusto(custo)}
                          >
                            <FontAwesomeIcon icon={faTrash} />
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </Modal.Body>

          <Modal.Footer className="custo-modal__footer">
            <button type="button" className="dash-btn dash-btn--ghost" onClick={handleCloseCustosModal}>
              Fechar
            </button>
          </Modal.Footer>
        </Modal>
      </div>
    </DashboardLayout>
  );
};

export default Dashboard; 