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
  
  // Filtros
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('active'); // Aba ativa por padrão
  const [department, setDepartment] = useState('');
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  
  const pageSize = 50; // Aumentei para 50 para caber mais na tabela

  const fetchData = () => {
    setLoading(true);
    setError(null);
    employeesApi
      .list({ search, status, department, page, pageSize })
      .then((r) => {
        setItems(r.items);
        setTotal(r.total);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchData();
  }, [search, status, department, page]);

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
    // Implementação básica via Blob
    const html = `<html><body><h1>Relatório de Colaboradores (${status})</h1><table border="1"><tr><th>Nome</th><th>Cargo</th></tr>${items.map(e => `<tr><td>${e.fullName}</td><td>${e.role}</td></tr>`).join('')}</table></body></html>`;
    const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `colaboradores-${status}.doc`;
    a.click();
  };

  const exportToPDF = () => {
    window.print(); // Solução rápida: usa o diálogo de impressão do navegador (Salvar como PDF)
  };

  // --- FUNÇÕES DE UPLOAD (MOCK) ---
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    // Aqui entraria a lógica real de upload para o Worker/Supabase
    setTimeout(() => {
      alert(`Arquivo ${file.name} importado com sucesso! (Simulação)`);
      setImporting(false);
      fetchData();
    }, 1500);
  };

  return (
    <div className="emp-page">
      <div className="emp-page__header">
        <h1>Colaboradores</h1>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          
          {/* Relatórios */}
          <select className="ds-input" onChange={(e) => {
            if (e.target.value === 'excel') exportToExcel();
            if (e.target.value === 'pdf') exportToPDF();
            if (e.target.value === 'word') exportToWord();
            e.target.value = ''; // Reset
          }}>
            <option value="">Gerar Relatório...</option>
            <option value="excel">Excel (.xlsx)</option>
            <option value="pdf">PDF (Imprimir)</option>
            <option value="word">Word (.doc)</option>
          </select>

          {/* Importação em Massa */}
          {canWrite && (
            <label className="ds-button ds-button--secondary" style={{ cursor: 'pointer' }}>
              {importing ? 'Importando...' : '↑ Importar Lote'}
              <input 
                type="file" 
                accept=".pdf,.xls,.xlsx,.doc,.docx" 
                style={{ display: 'none' }} 
                onChange={handleFileUpload}
                disabled={importing}
              />
            </label>
          )}

          {/* Novo Colaborador */}
          {canWrite && (
            <Link to="/colaboradores/novo" className="ds-button ds-button--primary">
              + Novo Colaborador
            </Link>
          )}
        </div>
      </div>

      {/* ABAS DE STATUS */}
      <div className="emp-tabs">
        <button className={`emp-tab ${status === 'active' ? 'active' : ''}`} onClick={() => { setStatus('active'); setPage(1); }}>Ativos</button>
        <button className={`emp-tab ${status === 'inactive' ? 'active' : ''}`} onClick={() => { setStatus('inactive'); setPage(1); }}>Afastados</button>
        <button className={`emp-tab ${status === 'terminated' ? 'active' : ''}`} onClick={() => { setStatus('terminated'); setPage(1); }}>Desligados</button>
      </div>

      {/* FILTROS */}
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
          value={department}
          onChange={(e) => { setPage(1); setDepartment(e.target.value); }}
        />
      </div>

      {error && <div className="ds-field-error">{error}</div>}

      {/* TABELA COM ROLAGEM HORIZONTAL */}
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
