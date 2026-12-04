import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Employee } from '@sgt/shared-types';
import { employeesApi } from '../services/api';
import { useAuth } from '../app/auth-context';
import * as XLSX from 'xlsx';

// Função para normalizar o nome da coluna (remove acentos, espaços e deixa minúsculo)
function normalizeKey(key: string): string {
  return key
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Remove acentos
    .replace(/[^a-zA-Z0-9]/g, '')    // Remove espaços e símbolos
    .toLowerCase();
}

export function EmployeeListPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<Employee[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('active');
  const [departmentId, setDepartmentId] = useState('');
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [importing, setImporting] = useState(false);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  
  const pageSize = 50;

  const fetchData = () => {
    setLoading(true);
    setError(null);
    employeesApi
      .list({ search, status, departmentId, page, pageSize })
      .then((r) => {
        setItems(r.items);
        setTotal(r.total);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchData();
  }, [search, status, departmentId, page]);

  const canWrite = true; // FORÇADO PARA TESTE
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  // --- FUNÇÕES DE EXPORTAÇÃO ---
  const exportToExcel = () => {
    const ws = XLSX.utils.json_to_sheet(items);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Colaboradores');
    XLSX.writeFile(wb, `colaboradores-${status}.xlsx`);
  };

  const exportToWord = () => {
    const html = `<html><body><h1>Relatório de Colaboradores (${status})</h1><table border="1"><tr><th>Nome</th><th>Cargo</th></tr>${items.map(e => `<tr><td>${e.fullName}</td><td>${e.role}</td></tr>`).join('')}</table></body></html>`;
    const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `colaboradores-${status}.doc`;
    a.click();
  };

  const exportToPDF = () => {
    window.print();
  };

  // --- FUNÇÃO DE UPLOAD COM MAPEAMENTO FLEXÍVEL ---
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    setImportMessage(null);
    setError(null);

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      if (!sheetName) throw new Error('A planilha não contém abas.');
      
      const worksheet = workbook.Sheets[sheetName];
      if (!worksheet) throw new Error('Não foi possível ler a planilha.');
      
      // Lê os dados como JSON (a primeira linha vira as chaves)
      const json: any[] = XLSX.utils.sheet_to_json(worksheet);

      if (json.length === 0) {
        throw new Error('A planilha está vazia.');
      }

      // Pega a primeira linha para descobrir quais colunas existem
      const firstRow = json[0];
      const availableKeys = Object.keys(firstRow);
      
      // Cria um "dicionário" das colunas normalizadas para o nome original
      // Ex: se a coluna for "Nome Completo", o dicionário terá "nomecompleto" -> "Nome Completo"
      const keyMap: Record<string, string> = {};
      availableKeys.forEach(k => {
        keyMap[normalizeKey(k)] = k;
      });

      // Função que busca o valor da coluna, independente de acento/maiúscula/ordem
      const getVal = (row: any, aliases: string[]) => {
        for (const alias of aliases) {
          const normalized = normalizeKey(alias);
          if (keyMap[normalized]) {
            return row[keyMap[normalized]];
          }
        }
        return null;
      };

      // Mapeia os dados usando a função inteligente
      const rows = json.map((row) => ({
        fullName: getVal(row, ['Nome', 'Nome Completo', 'Colaborador']) || 'Sem nome',
        role: getVal(row, ['Cargo', 'Função', 'Role']) || 'Não informado',
        departmentId: getVal(row, ['Departamento ID', 'DepartamentoID', 'DepartmentId']) || '00000000-0000-0000-0000-000000000000',
        unitId: getVal(row, ['Unidade ID', 'UnidadeID', 'UnitId']) || '00000000-0000-0000-0000-000000000000',
        birthDate: getVal(row, ['Nascimento', 'Data Nascimento', 'BirthDate']) || '1900-01-01',
        startDate: getVal(row, ['Data Início', 'Data Inicio', 'Admissão', 'StartDate']) || new Date().toISOString().split('T')[0],
        corporateEmail: getVal(row, ['Email', 'E-mail', 'CorporateEmail']),
        mobilePhone: getVal(row, ['Celular', 'WhatsApp', 'MobilePhone', 'Telefone']),
        cpf: getVal(row, ['CPF', 'Documento']),
        registration: getVal(row, ['Registro', 'Matrícula', 'Registration']),
        salaryWallet: getVal(row, ['Salário Carteira', 'Salario Carteira', 'SalaryWallet']),
        salaryReal: getVal(row, ['Salário Real', 'Salario Real', 'SalaryReal']),
        insalubrity: getVal(row, ['Insalubridade', 'Insalubrity']),
        insalubrityPercent: getVal(row, ['Insalubridade %', 'Percentual Insalubridade']),
        hazard: getVal(row, ['Periculosidade', 'Hazard']),
        hazardPercent: getVal(row, ['Periculosidade %', 'Percentual Periculosidade']),
        negotiations: getVal(row, ['Negociações', 'Negociacoes']),
        pix: getVal(row, ['PIX', 'Pix']),
        notes: getVal(row, ['Observação', 'Observacao', 'Notas']),
      }));

      // Avisa quais colunas foram encontradas para o usuário
      const foundColumns = availableKeys.join(', ');
      console.log('Colunas encontradas na planilha:', foundColumns);
      
      const response = await fetch(`${import.meta.env.VITE_EMPLOYEES_API_URL}/v1/employees/import`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('sgt.access_token')}`,
        },
        body: JSON.stringify({ rows }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error?.message || 'Erro ao importar dados');
      }

      const result = await response.json();
      setImportMessage(`Sucesso! ${result.data.inserted} importados. (Colunas lidas: ${foundColumns})`);
      fetchData();
      
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro desconhecido no upload');
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  return (
    <div className="emp-page">
      <div className="emp-page__header">
        <h1>Colaboradores</h1>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          
          <select className="ds-input" onChange={(e) => {
            if (e.target.value === 'excel') exportToExcel();
            if (e.target.value === 'pdf') exportToPDF();
            if (e.target.value === 'word') exportToWord();
            e.target.value = '';
          }}>
            <option value="">Gerar Relatório...</option>
            <option value="excel">Excel (.xlsx)</option>
            <option value="pdf">PDF (Imprimir)</option>
            <option value="word">Word (.doc)</option>
          </select>

          {canWrite && (
            <label className="ds-button ds-button--secondary" style={{ cursor: 'pointer' }}>
              {importing ? 'Processando...' : '↑ Importar Lote (Excel)'}
              <input type="file" accept=".xlsx,.xls" style={{ display: 'none' }} onChange={handleFileUpload} disabled={importing} />
            </label>
          )}

          {canWrite && (
            <Link to="/colaboradores/novo" className="ds-button ds-button--primary">
              + Novo Colaborador
            </Link>
          )}
        </div>
      </div>

      {importMessage && <div style={{ padding: '12px', background: '#E8F2D4', color: '#65A70A', borderRadius: '8px', marginBottom: '16px' }}>{importMessage}</div>}
      {error && <div className="ds-field-error" style={{ marginBottom: '16px' }}>{error}</div>}

      <div className="emp-tabs">
        <button className={`emp-tab ${status === 'active' ? 'active' : ''}`} onClick={() => { setStatus('active'); setPage(1); }}>Ativos</button>
        <button className={`emp-tab ${status === 'inactive' ? 'active' : ''}`} onClick={() => { setStatus('inactive'); setPage(1); }}>Afastados</button>
        <button className={`emp-tab ${status === 'terminated' ? 'active' : ''}`} onClick={() => { setStatus('terminated'); setPage(1); }}>Desligados</button>
      </div>

      <div className="emp-filters">
        <input className="ds-input" placeholder="Buscar por nome ou CPF..." value={search} onChange={(e) => { setPage(1); setSearch(e.target.value); }} />
        <input className="ds-input" placeholder="Filtrar por departamento..." value={departmentId} onChange={(e) => { setPage(1); setDepartmentId(e.target.value); }} />
      </div>

      <div style={{ overflowX: 'auto', background: '#fff', borderRadius: '8px', border: '1px solid #E5E9E1' }}>
        <table className="ds-table" style={{ minWidth: '2000px' }}>
          <thead>
            <tr>
              <th>Empregador</th>
              <th>Qtd</th>
              <th>Nome</th>
              <th>Cargo</th>
              <th>Departamento</th>
              <th>CPF</th>
              <th>Nascimento</th>
              <th>Data Início</th>
              <th>Registro</th>
              <th>Salário Carteira</th>
              <th>Salário Real</th>
              <th>Insalubridade</th>
              <th>Periculosidade</th>
              <th>Negociações</th>
              <th>Cel/WhatsApp</th>
              <th>PIX</th>
              <th>Observação</th>
              <th>Operações</th>
            </tr>
          </thead>
          <tbody>
            {items.map((e: any) => (
              <tr key={e.id}>
                <td>{e.employer || '-'}</td>
                <td>{e.quantity || '1'}</td>
                <td><strong>{e.fullName}</strong></td>
                <td>{e.role}</td>
                <td>{e.departmentName || e.departmentId}</td>
                <td>{e.cpf || '-'}</td>
                <td>{e.birthDate ? new Date(e.birthDate).toLocaleDateString('pt-BR') : '-'}</td>
                <td>{e.startDate ? new Date(e.startDate).toLocaleDateString('pt-BR') : '-'}</td>
                <td>{e.registration || '-'}</td>
                <td>{e.salaryWallet ? `R$ ${e.salaryWallet}` : '-'}</td>
                <td>{e.salaryReal ? `R$ ${e.salaryReal}` : '-'}</td>
                <td>{e.insalubrity ? `Sim (${e.insalubrityPercent}%)` : 'Não'}</td>
                <td>{e.hazard ? `Sim (${e.hazardPercent}%)` : 'Não'}</td>
                <td>{e.negotiations || '-'}</td>
                <td>{e.mobilePhone || '-'}</td>
                <td>{e.pix || '-'}</td>
                <td>{e.notes || '-'}</td>
                <td style={{ display: 'flex', gap: '4px' }}>
                  <Link to={`/colaboradores/${e.id}`} className="ds-button ds-button--ghost ds-button--icon" title="Visualizar">👁</Link>
                  {canWrite && (
                    <Link to={`/colaboradores/${e.id}/editar`} className="ds-button ds-button--ghost ds-button--icon" title="Editar">✎</Link>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {loading && <p>Carregando…</p>}
      {!loading && items.length === 0 && <p>Nenhum colaborador encontrado nesta aba.</p>}

      <div className="emp-pagination">
        <button className="ds-button ds-button--secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Anterior</button>
        <span>Página {page} de {totalPages} (Total: {total})</span>
        <button className="ds-button ds-button--secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Próxima</button>
      </div>
    </div>
  );
}
