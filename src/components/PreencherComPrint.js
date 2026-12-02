import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Badge, Button, ProgressBar, Spinner } from 'react-bootstrap';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faCloudUploadAlt,
  faClipboard,
  faMagic,
  faTimes,
  faCheckCircle,
  faExclamationTriangle,
  faImage
} from '@fortawesome/free-solid-svg-icons';
import { extrairDadosDoPrint, mapearParaFormulario } from '../lib/ocrVistoriaPrint';

/**
 * Zona de preenchimento automático via print da vistoria.
 * Processa a imagem 100% no navegador — nada é enviado ao Storage.
 */
const PreencherComPrint = ({
  catalogs,
  onAplicar,
  enabled = true,
  pasteActive = true
}) => {
  const inputRef = useRef(null);
  const [arrastando, setArrastando] = useState(false);
  const [processando, setProcessando] = useState(false);
  const [progresso, setProgresso] = useState(0);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [resultado, setResultado] = useState(null);
  const [erro, setErro] = useState('');

  const limparPreview = useCallback(() => {
    setPreviewUrl((atual) => {
      if (atual) URL.revokeObjectURL(atual);
      return null;
    });
  }, []);

  useEffect(() => () => limparPreview(), [limparPreview]);

  // Limpa estado ao fechar o modal
  useEffect(() => {
    if (!enabled) {
      setResultado(null);
      setErro('');
      setProcessando(false);
      setProgresso(0);
      setArrastando(false);
      limparPreview();
    }
  }, [enabled, limparPreview]);

  const processarArquivo = useCallback(
    async (file) => {
      if (!file || !enabled) return;

      if (!file.type?.startsWith('image/')) {
        setErro('Envie um arquivo de imagem (PNG, JPG ou WEBP).');
        return;
      }

      // Limite razoável só para UX — a imagem não é armazenada
      if (file.size > 12 * 1024 * 1024) {
        setErro('Imagem muito grande. Use um print com até 12 MB.');
        return;
      }

      setErro('');
      setResultado(null);
      setProcessando(true);
      setProgresso(0);
      limparPreview();
      setPreviewUrl(URL.createObjectURL(file));

      try {
        const extraido = await extrairDadosDoPrint(file, setProgresso);
        const mapeado = mapearParaFormulario(extraido, catalogs);

        if (mapeado.preenchidos.length === 0) {
          setErro(
            'Não foi possível ler os campos do print. Tente um recorte mais nítido da ficha da vistoria.'
          );
          setResultado(mapeado);
          return;
        }

        setResultado(mapeado);
        if (typeof onAplicar === 'function') {
          await onAplicar(mapeado);
        }
      } catch (e) {
        console.error('Erro no OCR do print:', e);
        setErro('Falha ao ler a imagem. Tente novamente com outro print.');
      } finally {
        setProcessando(false);
        setProgresso(0);
        // Descarta preview após processar — nada fica persistido
        limparPreview();
      }
    },
    [catalogs, enabled, limparPreview, onAplicar]
  );

  // Colar print com Ctrl+V enquanto o modal estiver ativo
  useEffect(() => {
    if (!pasteActive || !enabled) return undefined;

    const handlePaste = (event) => {
      const items = event.clipboardData?.items;
      if (!items) return;

      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            event.preventDefault();
            processarArquivo(file);
          }
          break;
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [pasteActive, enabled, processarArquivo]);

  const onDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setArrastando(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) processarArquivo(file);
  };

  if (!enabled) return null;

  return (
    <div className="ocr-print-panel mb-4">
      <div className="d-flex align-items-start justify-content-between gap-2 mb-2">
        <div>
          <div className="fw-semibold text-dark">
            <FontAwesomeIcon icon={faMagic} className="me-2 text-primary" />
            Preencher com print
          </div>
          <div className="small text-muted">
            Cole (Ctrl+V) ou envie o print da ficha. A imagem é lida no navegador e{' '}
            <strong>não é armazenada</strong>.
          </div>
        </div>
        {(resultado || erro) && !processando && (
          <Button
            variant="link"
            size="sm"
            className="text-muted p-0"
            onClick={() => {
              setResultado(null);
              setErro('');
              limparPreview();
            }}
            title="Limpar resultado"
          >
            <FontAwesomeIcon icon={faTimes} />
          </Button>
        )}
      </div>

      <div
        className={`ocr-dropzone ${arrastando ? 'is-dragging' : ''} ${processando ? 'is-busy' : ''}`}
        onDragEnter={(e) => {
          e.preventDefault();
          setArrastando(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setArrastando(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setArrastando(false);
        }}
        onDrop={onDrop}
        onClick={() => !processando && inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/jpg,image/webp"
          className="d-none"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) processarArquivo(file);
            e.target.value = '';
          }}
        />

        {processando ? (
          <div className="text-center py-2 w-100">
            <Spinner animation="border" size="sm" variant="primary" className="me-2" />
            <span className="fw-medium">Lendo print… {progresso}%</span>
            <ProgressBar
              now={Math.max(progresso, 8)}
              className="mt-2 ocr-progress"
              animated
              striped
            />
          </div>
        ) : (
          <div className="d-flex flex-column flex-sm-row align-items-center justify-content-between gap-3 w-100">
            <div className="d-flex align-items-center gap-3">
              <div className="ocr-dropzone-icon">
                <FontAwesomeIcon icon={previewUrl ? faImage : faCloudUploadAlt} />
              </div>
              <div className="text-start">
                <div className="fw-medium">Arraste o print aqui ou clique para selecionar</div>
                <div className="small text-muted">PNG, JPG ou WEBP · também funciona colar da área de transferência</div>
              </div>
            </div>
            <div className="d-flex gap-2">
              <Button
                variant="outline-primary"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  inputRef.current?.click();
                }}
              >
                <FontAwesomeIcon icon={faCloudUploadAlt} className="me-1" />
                Selecionar
              </Button>
              <Button
                variant="outline-secondary"
                size="sm"
                onClick={(e) => e.stopPropagation()}
                title="Com o modal aberto, use Ctrl+V para colar o print"
              >
                <FontAwesomeIcon icon={faClipboard} className="me-1" />
                Ctrl+V
              </Button>
            </div>
          </div>
        )}
      </div>

      {erro && (
        <Alert variant="warning" className="mt-2 mb-0 py-2 small">
          <FontAwesomeIcon icon={faExclamationTriangle} className="me-2" />
          {erro}
        </Alert>
      )}

      {resultado && resultado.preenchidos.length > 0 && (
        <Alert variant="success" className="mt-2 mb-0 py-2">
          <div className="d-flex align-items-center gap-2 mb-1">
            <FontAwesomeIcon icon={faCheckCircle} />
            <strong className="small">
              {resultado.preenchidos.length} campo(s) preenchido(s) automaticamente
            </strong>
          </div>
          <div className="d-flex flex-wrap gap-1">
            {resultado.preenchidos.map((campo) => (
              <Badge key={campo} bg="success" pill className="fw-normal">
                {campo}
              </Badge>
            ))}
          </div>
          {resultado.naoEncontrados.length > 0 && (
            <div className="small text-muted mt-2 mb-0">
              Não vinculado automaticamente:{' '}
              {resultado.naoEncontrados.join(' · ')}. Selecione manualmente no formulário.
            </div>
          )}
          {resultado.avisos.length > 0 && (
            <div className="small text-muted mt-1 mb-0">
              {resultado.avisos.join(' · ')}
            </div>
          )}
        </Alert>
      )}
    </div>
  );
};

export default PreencherComPrint;
