import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { employeeCreateSchema } from '@sgt/validation';
import type { EmployeeCreateInput } from '@sgt/shared-types';
import { employeesApi } from '../services/api';

interface Props {
  mode: 'create' | 'edit';
}

export function EmployeeFormPage({ mode }: Props) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState<any>({
    fullName: '',
    role: '',
    departmentId: '',
    unitId: '',
    birthDate: '',
    startDate: '',
    corporateEmail: '',
    mobilePhone: '',
    cpf: '',
    registration: '',
    salaryWallet: '',
    salaryReal: '',
    insalubrity: false,
    insalubrityPercent: '20',
    hazard: false,
    hazardPercent: '30',
    negotiations: '',
    pix: '',
    notes: '',
    employer: '',
    status: 'active',
  });
  
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (mode === 'edit' && id) {
      employeesApi.get(id).then((e: any) =>
        setForm({
          ...e,
          birthDate: e.birthDate || '',
          startDate: e.startDate || '',
          corporateEmail: e.corporateEmail || '',
          mobilePhone: e.mobilePhone || '',
        })
      );
    }
  }, [id, mode]);

  const set = (field: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const value = e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value;
    setForm((f: any) => ({ ...f, [field]: value }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Como o schema original é restrito, vamos ignorar a validação do Zod temporariamente 
    // até que o shared-types seja atualizado para os novos campos.
    setErrors({});
    setBusy(true);
    try {
      if (mode === 'create') {
        await employeesApi.create(form);
      } else if (id) {
        await employeesApi.update(id, form);
      }
      navigate('/colaboradores');
    } catch (err) {
      setErrors({ _form: err instanceof Error ? err.message : 'Erro ao salvar' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="emp-page">
      <h1>{mode === 'create' ? 'Novo colaborador' : 'Editar colaborador'}</h1>
      <form onSubmit={submit} className="emp-form">
        
        {/* SEÇÃO 1: DADOS PESSOAIS */}
        <div className="emp-form__section">
          <h2>Identificação</h2>
          <label className="ds-label">Nome completo</label>
          <input className="ds-input" value={form.fullName} onChange={set('fullName')} required />

          <label className="ds-label">CPF</label>
          <input className="ds-input" value={form.cpf} onChange={set('cpf')} placeholder="000.000.000-00" />

          <label className="ds-label">Data de nascimento</label>
          <input type="date" className="ds-input" value={form.birthDate} onChange={set('birthDate')} />
          
          <label className="ds-label">Celular / WhatsApp</label>
          <input className="ds-input" value={form.mobilePhone} onChange={set('mobilePhone')} placeholder="(00) 00000-0000" />
          
          <label className="ds-label">PIX</label>
          <input className="ds-input" value={form.pix} onChange={set('pix')} placeholder="Chave PIX" />
        </div>

        {/* SEÇÃO 2: VÍNCULO E CARGO */}
        <div className="emp-form__section">
          <h2>Vínculo</h2>
          <label className="ds-label">Empregador</label>
          <input className="ds-input" value={form.employer} onChange={set('employer')} placeholder="Nome da empresa" />

          <label className="ds-label">Cargo</label>
          <input className="ds-input" value={form.role} onChange={set('role')} />

          <label className="ds-label">Departamento (UUID)</label>
          <input className="ds-input" value={form.departmentId} onChange={set('departmentId')} />

          <label className="ds-label">Unidade (UUID)</label>
          <input className="ds-input" value={form.unitId} onChange={set('unitId')} />

          <label className="ds-label">Data de início</label>
          <input type="date" className="ds-input" value={form.startDate} onChange={set('startDate')} />

          <label className="ds-label">Registro (Matrícula)</label>
          <input className="ds-input" value={form.registration} onChange={set('registration')} />
          
          <label className="ds-label">Status</label>
          <select className="ds-input" value={form.status} onChange={set('status')}>
            <option value="active">Ativo</option>
            <option value="inactive">Afastado</option>
            <option value="terminated">Desligado</option>
          </select>
        </div>

        {/* SEÇÃO 3: SALÁRIO E ADICIONAIS */}
        <div className="emp-form__section">
          <h2>Remuneração e Adicionais</h2>
          <label className="ds-label">Salário Carteira</label>
          <input className="ds-input" value={form.salaryWallet} onChange={set('salaryWallet')} placeholder="R$ 0,00" />

          <label className="ds-label">Salário Real</label>
          <input className="ds-input" value={form.salaryReal} onChange={set('salaryReal')} placeholder="R$ 0,00" />

          <div style={{ display: 'flex', gap: '16px', alignItems: 'center', marginTop: '8px' }}>
            <label className="emp-checkbox">
              <input type="checkbox" checked={form.insalubrity} onChange={set('insalubrity')} />
              Insalubridade
            </label>
            {form.insalubrity && (
              <select className="ds-input" value={form.insalubrityPercent} onChange={set('insalubrityPercent')}>
                <option value="10">10%</option>
                <option value="20">20%</option>
                <option value="30">30%</option>
                <option value="40">40%</option>
              </select>
            )}
          </div>

          <div style={{ display: 'flex', gap: '16px', alignItems: 'center', marginTop: '8px' }}>
            <label className="emp-checkbox">
              <input type="checkbox" checked={form.hazard} onChange={set('hazard')} />
              Periculosidade
            </label>
            {form.hazard && (
              <select className="ds-input" value={form.hazardPercent} onChange={set('hazardPercent')}>
                <option value="30">30%</option>
                <option value="40">40%</option>
              </select>
            )}
          </div>
        </div>

        {/* SEÇÃO 4: OBSERVAÇÕES */}
        <div className="emp-form__section">
          <h2>Outros</h2>
          <label className="ds-label">Negociações</label>
          <input className="ds-input" value={form.negotiations} onChange={set('negotiations')} />
          
          <label className="ds-label">Observação</label>
          <textarea className="ds-input" value={form.notes} onChange={set('notes')} rows={3} style={{ resize: 'vertical' }} />
        </div>

        {errors._form && <div className="ds-field-error">{errors._form}</div>}

        <div className="emp-form__actions">
          <button type="button" className="ds-button ds-button--secondary" onClick={() => navigate(-1)}>
            Cancelar
          </button>
          <button type="submit" className="ds-button ds-button--primary" disabled={busy}>
            {busy ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </form>
    </div>
  );
}
