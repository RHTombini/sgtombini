import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Employee } from '@sgt/shared-types';
import { employeesApi } from '../services/api';
import { useAuth } from '../app/auth-context';
import * as XLSX from 'xlsx';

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

  const canWrite = user?.role === 'admin' || user?.role === 'rh';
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

  // --- FUNÇÃO DE UPLOAD (LÊ O EXCEL E ENVIA JSON PARA O WORKER) ---
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    setImportMessage(null);
    setError(null);

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      
      // CORREÇÃO AQUI: verifica se existe alguma aba antes de acessar
      const sheetName = workbook.SheetNames[0];
      if (!sheetName) {
        throw new Error('A planilha não contém abas válidas.');
      }
      const worksheet = workbook.Sheets[sheetName];
      if (!worksheet) {
        throw new Error('Não foi possível ler os dados da planilha.');
      }
      
      // Lê a planilha como JSON (espera colunas com cabeçalhos)
      const json: any[] = XLSX.utils.sheet_to_json(worksheet);

      // Mapeia as colunas em português para o formato que o Worker espera
      const rows = json.map((row) => ({
        fullName: row['Nome'] || row['nome'] || row['Nome Completo'] || '',
        role: row['Cargo'] || row['cargo'] || '',
        departmentId: row['Departamento ID'] || row['departmentId'] || '00000000-0000-0000-0000-000000000000',
        unitId: row['Unidade ID'] || row['unitId'] || '00000000-0000-0000-0000-000000000000',
        birthDate: row['Nascimento'] || row['birthDate'] || '1900-01-01',
        startDate: row['Data Início'] || row['startDate'] || new Date().toISOString().split('T')[0],
        corporateEmail: row['Email'] || row['corporateEmail'] || null,
        mobilePhone: row['Celular'] || row['mobilePhone'] || null,
        cpf: row['CPF'] || row['cpf'] || null,
        registration: row['Registro'] || row['registration'] || null,
        salaryWallet: row['Salário Carteira'] || row['salaryWallet'] || null,
        salaryReal: row['Salário Real'] || row['salaryReal'] || null,
        insalubrity: row['Insalubridade'] || row['insalubrity'] || false,
        insalubrityPercent: row['Insalubridade %'] || row['insalubrityPercent'] || null,
        hazard: row['Periculosidade'] || row['hazard'] || false,
        hazardPercent: row['Periculosidade %'] || row['hazardPercent'] || null,
        negotiations: row['Negociações'] || row['negotiations'] || null,
        pix: row['PIX'] || row['pix'] || null,
        notes: row['Observação'] || row['notes'] || null,
      }));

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
      setImportMessage(`Importação concluída: ${result.data.inserted} inseridos, ${result.data.skipped} ignorados.`);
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
              <input 
                type="file" 
                accept=".xlsx,.xls"
                style={{ display: 'none' }} 
                onChange={handleFileUpload}
                disabled={importing}
              />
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
        <input
          className="ds-input"
          placeholder="Buscar por nome ou CPF..."
          value={search}
          onChange={(e) => { setPage(1); setSearch(e.target.value); }}
        />
        <input
          className="ds-input"
          placeholder="Filtrar por departamento..."
          value={departmentId}
          onChange={(e) => { setPage(1); setDepartmentId(e.target.value); }}
        />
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
