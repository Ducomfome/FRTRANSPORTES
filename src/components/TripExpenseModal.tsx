import React, { useState, useEffect } from 'react';
import { 
  DollarSign, 
  Plus, 
  Trash2, 
  Calculator, 
  Truck, 
  Fuel, 
  Receipt,
  ArrowDownCircle,
  TrendingUp,
  X,
  Paperclip,
  Download,
  Loader2,
  Edit2,
  CreditCard,
  ArrowLeftRight
} from 'lucide-react';
import { dbService } from '../lib/dbService';
import { Trip, TripExpense } from '../types';
import { formatCurrency, formatDate, cn, openDocument } from '../lib/utils';
import { useToast } from './ui/Toast';
import { FileDropzone } from './ui/FileDropzone';
import { Modal } from './ui/Modal';
import { DocPreviewModal } from './ui/DocPreviewModal';

interface TripExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  trip: Trip;
  onUpdateTrip: () => void;
}

// Modal de gastos da viagem
export function TripExpenseModal({ isOpen, onClose, trip, onUpdateTrip }: TripExpenseModalProps) {
  const [expenses, setExpenses] = useState<TripExpense[]>([]);
  const [loading, setLoading] = useState(true);
  const [kmInitial, setKmInitial] = useState(trip.km_initial || 0);
  const [kmFinal, setKmFinal] = useState(trip.km_final || 0);
  const [expenseType, setExpenseType] = useState<'fuel' | 'diverse' | 'advance' | 'driver_payment'>('fuel');
  const [responsibleParty, setResponsibleParty] = useState<'ederval' | 'loirinho'>('ederval');
  const [editingExpense, setEditingExpense] = useState<TripExpense | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [receiptUrl, setReceiptUrl] = useState<string>('');
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewTitle, setPreviewTitle] = useState('');
  const { showToast } = useToast();

  useEffect(() => {
    if (isOpen) {
      loadExpenses();
      setKmInitial(trip.km_initial || 0);
      setKmFinal(trip.km_final || 0);
    }
  }, [isOpen, trip.id, trip.km_initial, trip.km_final]);

  const loadExpenses = async () => {
    try {
      const data = await dbService.getTripExpenses(trip.id);
      setExpenses(data);
    } catch (error) {
      console.error('Erro ao carregar gastos:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFileDrop = async (file: File) => {
    setIsUploading(true);
    try {
      const fileName = `expense_${Date.now()}_${file.name.replace(/\s+/g, '_')}`;
      const bucket = 'documents';
      const publicUrl = await dbService.uploadFile(bucket, fileName, file);
      
      setReceiptUrl(publicUrl);
      showToast('Comprovante anexado!', 'success');
    } catch (error: any) {
      showToast(`Erro no upload: ${error.message}`, 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const handleSaveExpense = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const type = formData.get('type') as 'fuel' | 'diverse' | 'advance' | 'driver_payment';
    
    const expenseData = {
      trip_id: trip.id,
      type,
      responsible_party: responsibleParty,
      date: formData.get('date') as string,
      description: formData.get('description') as string,
      value: Number(formData.get('value')),
      liters: type === 'fuel' ? Number(formData.get('liters')) : undefined,
      receipt_url: receiptUrl || undefined
    };

    try {
      if (editingExpense) {
        await dbService.updateTripExpense(editingExpense.id, expenseData);
        showToast('Gasto atualizado!', 'success');
        setEditingExpense(null);
        setReceiptUrl('');
      } else {
        await dbService.addTripExpense(expenseData);
        showToast('Gasto adicionado!', 'success');
        setReceiptUrl('');
      }
      loadExpenses();
      (e.target as HTMLFormElement).reset();
    } catch (error: any) {
      showToast(error.message || 'Erro ao salvar gasto', 'error');
    }
  };

  const handleDeleteExpense = async (id: string) => {
    try {
      await dbService.deleteTripExpense(id);
      showToast('Gasto excluído!', 'success');
      loadExpenses();
    } catch (error: any) {
      showToast(error.message || 'Erro ao excluir gasto', 'error');
    }
  };

  const handleUpdateKM = async () => {
    try {
      await dbService.updateTrip(trip.id, { 
        km_initial: kmInitial, 
        km_final: kmFinal 
      });
      showToast('KMs atualizados!', 'success');
      onUpdateTrip();
    } catch (error: any) {
      showToast(error.message || 'Erro ao atualizar KM', 'error');
    }
  };

  const handleToggleResponsible = async (expense: TripExpense) => {
    try {
      const newParty = (expense.responsible_party === 'loirinho') ? 'ederval' : 'loirinho';
      await dbService.updateTripExpense(expense.id, { responsible_party: newParty });
      loadExpenses();
      showToast('Responsável alterado com sucesso', 'success');
    } catch (error: any) {
      showToast(error.message || 'Erro ao alterar responsável', 'error');
    }
  };

  const totalFuel = expenses.filter(e => e.type === 'fuel').reduce((sum, e) => sum + e.value, 0);
  const totalLiters = expenses.filter(e => e.type === 'fuel').reduce((sum, e) => sum + (e.liters || 0), 0);
  const totalDiverse = expenses.filter(e => e.type === 'diverse').reduce((sum, e) => sum + e.value, 0);
  const totalAdvances = expenses.filter(e => e.type === 'advance' || e.type === 'driver_payment').reduce((sum, e) => sum + e.value, 0);
  
  // Totais por Responsável (Default: Ederval se estiver vazio)
  const totalEderval = expenses.filter(e => e.responsible_party === 'ederval' || !e.responsible_party).reduce((sum, e) => sum + e.value, 0);
  const totalLoirinho = expenses.filter(e => e.responsible_party === 'loirinho').reduce((sum, e) => sum + e.value, 0);
  
  // Despesas Operacionais (Abastecimento + Diversos + Adiantamentos/Pagamentos)
  const totalOperationalExpenses = totalFuel + totalDiverse + totalAdvances;
  
  // Lucro = Frete - Despesas Operacionais (Combustível, Borracharia, Pagamento Motorista, etc)
  const profit = trip.freight_value - totalOperationalExpenses;
  
  const kmTraveled = kmFinal > kmInitial ? kmFinal - kmInitial : 0;
  const fuelMedia = kmTraveled > 0 && totalLiters > 0 ? (kmTraveled / totalLiters).toFixed(2) : '0.00';

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Controle de Gastos - ${trip.drivers?.name}`} maxWidth="max-w-5xl">
      <div className="space-y-8 max-h-[80vh] overflow-y-auto pr-2 custom-scrollbar">
        
        {/* Trip Summary Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="panel p-4 bg-brand-primary/10 border-brand-primary/20">
            <p className="text-[10px] font-bold text-brand-primary uppercase tracking-widest mb-1">Valor do Frete</p>
            <p className="text-sm font-bold text-brand-text">{formatCurrency(trip.freight_value)}</p>
          </div>
          <div className="panel p-4 bg-red-500/10 border-red-500/20">
            <p className="text-[10px] font-bold text-red-500 uppercase tracking-widest mb-1">Total Despesas</p>
            <p className="text-sm font-bold text-red-500">{formatCurrency(totalOperationalExpenses)}</p>
          </div>
          <div className="panel p-4 bg-emerald-500/10 border-emerald-500/20">
            <p className="text-[10px] font-bold text-emerald-500 uppercase tracking-widest mb-1">Resultado Líquido</p>
            <p className="text-sm font-bold text-emerald-500">{formatCurrency(profit)}</p>
          </div>
          <div className="panel p-4 bg-white/5 border-brand-border">
            <p className="text-[10px] font-bold text-brand-text-muted uppercase tracking-widest mb-1">Gasto Ederval</p>
            <p className="text-sm font-bold text-blue-500">{formatCurrency(totalEderval)}</p>
          </div>
          <div className="panel p-4 bg-white/5 border-brand-border">
            <p className="text-[10px] font-bold text-brand-text-muted uppercase tracking-widest mb-1">Gasto Loirinho</p>
            <p className="text-sm font-bold text-purple-500">{formatCurrency(totalLoirinho)}</p>
          </div>
        </div>

        {/* KM Management */}
        <div className="panel p-6">
          <h3 className="text-xs font-bold text-brand-text-muted uppercase tracking-widest mb-4 flex items-center gap-2">
            <TrendingUp size={16} /> Monitoramento de Rodagem
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <div>
              <label className="block text-[10px] font-bold text-brand-text-muted uppercase tracking-widest mb-1.5">KM Inicial</label>
              <input 
                type="number" 
                value={kmInitial} 
                onChange={(e) => setKmInitial(Number(e.target.value))}
                className="w-full px-4 py-2 bg-brand-bg border border-brand-border rounded-lg text-sm font-bold text-brand-text placeholder:text-brand-text-muted"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-brand-text-muted uppercase tracking-widest mb-1.5">KM Final</label>
              <input 
                type="number" 
                value={kmFinal} 
                onChange={(e) => setKmFinal(Number(e.target.value))}
                className="w-full px-4 py-2 bg-brand-bg border border-brand-border rounded-lg text-sm font-bold text-brand-text placeholder:text-brand-text-muted"
              />
            </div>
            <div className="bg-red-500/5 p-2 rounded-lg border border-red-500/10 text-center">
              <p className="text-[9px] font-bold text-red-500/70 uppercase">Média Km/L</p>
              <p className="text-sm font-bold text-red-500">{fuelMedia}</p>
            </div>
            <button 
              onClick={handleUpdateKM}
              className="bg-brand-dark text-white border border-brand-border px-6 py-2 rounded-lg font-bold text-xs uppercase tracking-wider hover:bg-black transition-all"
            >
              Atualizar KMs
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Add Expense Form */}
          <div className="lg:col-span-1">
            <form onSubmit={handleSaveExpense} key={editingExpense?.id || 'new'} className="panel p-6 space-y-4 sticky top-0">
              <h3 className="text-xs font-bold text-brand-text-muted uppercase tracking-widest mb-2 flex items-center justify-between">
                <span>{editingExpense ? 'Editar Gasto' : 'Lançar Gasto'}</span>
                {editingExpense && <span className="text-[10px] text-brand-primary">Editando...</span>}
              </h3>
              
              <div className="space-y-2">
                <label className="block text-[10px] font-bold text-brand-text-muted uppercase tracking-widest">Responsável pelo Gasto</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setResponsibleParty('ederval')}
                    className={cn(
                      "py-2 px-3 rounded-lg text-[10px] font-bold uppercase transition-all border",
                      responsibleParty === 'ederval' 
                        ? "bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-600/20" 
                        : "bg-brand-bg border-brand-border text-brand-text-muted hover:border-blue-600/30"
                    )}
                  >
                    Ederval
                  </button>
                  <button
                    type="button"
                    onClick={() => setResponsibleParty('loirinho')}
                    className={cn(
                      "py-2 px-3 rounded-lg text-[10px] font-bold uppercase transition-all border",
                      responsibleParty === 'loirinho' 
                        ? "bg-purple-600 border-purple-600 text-white shadow-lg shadow-purple-600/20" 
                        : "bg-brand-bg border-brand-border text-brand-text-muted hover:border-purple-600/30"
                    )}
                  >
                    Loirinho
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-brand-text-muted uppercase tracking-widest mb-1.5">Tipo de Despesa</label>
                <select 
                  name="type" 
                  value={expenseType}
                  onChange={(e) => setExpenseType(e.target.value as any)}
                  required 
                  className="w-full px-4 py-2 border border-brand-border rounded-lg text-sm font-bold"
                >
                  <option value="fuel">Abastecimento</option>
                  <option value="diverse">Manutenção / Diversos</option>
                  <option value="advance">Pagamento Motorista / Adiantamento</option>
                  {/* driver_payment is deprecated due to DB constraints but kept here for type safety */}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-brand-text-muted uppercase tracking-widest mb-1.5">Data</label>
                  <input 
                    type="date" 
                    name="date" 
                    required 
                    defaultValue={editingExpense?.date || new Date().toISOString().split('T')[0]} 
                    className="w-full px-4 py-2 border border-brand-border rounded-lg text-sm font-bold" 
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-brand-text-muted uppercase tracking-widest mb-1.5">Valor (R$)</label>
                  <input 
                    type="number" 
                    step="0.01" 
                    name="value" 
                    required 
                    defaultValue={editingExpense?.value || ''}
                    className="w-full px-4 py-2 border border-brand-border rounded-lg text-sm font-bold" 
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-brand-text-muted uppercase tracking-widest mb-1.5">Descrição</label>
                <input 
                  name="description" 
                  required 
                  defaultValue={editingExpense?.description || ''}
                  placeholder="Ex: Posto, Peças, Pagto..." 
                  className="w-full px-4 py-2 border border-brand-border rounded-lg text-sm font-bold" 
                />
              </div>

              {expenseType === 'fuel' && (
                <div>
                  <label className="block text-[10px] font-bold text-brand-text-muted uppercase tracking-widest mb-1.5">Litros Abastecidos</label>
                  <input 
                    type="number" 
                    step="0.01" 
                    name="liters" 
                    defaultValue={editingExpense?.liters || ''}
                    className="w-full px-4 py-2 border border-brand-border rounded-lg text-sm font-bold" 
                    placeholder="0.00" 
                  />
                </div>
              )}

              <div>
                <label className="block text-[10px] font-bold text-brand-text-muted uppercase tracking-widest mb-1.5">Comprovante (Arraste aqui)</label>
                <FileDropzone 
                  onFileSelect={handleFileDrop}
                  isUploading={isUploading}
                  currentValue={receiptUrl}
                  onClear={() => setReceiptUrl('')}
                />
              </div>

              <div className="flex flex-col gap-2 pt-2">
                <button 
                  type="submit" 
                  disabled={isUploading}
                  className={cn(
                    "w-full py-3 rounded-xl shadow-md disabled:opacity-50 font-bold text-xs uppercase tracking-widest transition-all",
                    editingExpense ? "bg-brand-primary text-white hover:bg-blue-600" : "bg-emerald-600 text-white hover:bg-emerald-700"
                  )}
                >
                  {editingExpense ? 'Confirmar Alteração' : 'Registrar Gasto'}
                </button>
                {editingExpense && (
                  <button 
                    type="button"
                    onClick={() => {
                      setEditingExpense(null);
                      setExpenseType('fuel');
                    }}
                    className="w-full bg-brand-bg text-brand-text-muted border border-brand-border py-2 rounded-xl font-bold text-[10px] uppercase tracking-widest hover:bg-brand-primary/10 transition-all"
                  >
                    Descartar Edição
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* Expense Lists */}
          <div className="lg:col-span-2 space-y-8">
            
            {/* Extrato Ederval */}
            <div className="panel overflow-hidden border-blue-500/20">
              <div className="panel-header py-3 px-4 flex justify-between items-center bg-blue-500/10 border-b border-blue-500/20">
                <span className="flex items-center gap-2 text-blue-500 font-bold uppercase tracking-widest text-[10px]">
                  <CreditCard size={16} /> Extrato Ederval
                </span>
                <span className="text-xs font-bold text-blue-500">{formatCurrency(totalEderval)}</span>
              </div>
              <div className="max-h-[350px] overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-brand-panel border-b border-brand-border shadow-sm z-10">
                    <tr>
                      <th className="px-4 py-2 font-bold text-brand-text-muted uppercase tracking-widest">Descrição</th>
                      <th className="px-4 py-2 font-bold text-brand-text-muted uppercase tracking-widest">Tipo</th>
                      <th className="px-4 py-2 font-bold text-brand-text-muted uppercase tracking-widest text-right">Valor</th>
                      <th className="px-4 py-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {expenses.filter(e => e.responsible_party === 'ederval' || !e.responsible_party).map(e => (
                      <tr key={e.id} className="border-b border-brand-border hover:bg-brand-bg/50 group transition-colors">
                        <td className="px-4 py-3">
                          <p className="font-bold text-brand-text">{e.description}</p>
                          <p className="text-[10px] text-brand-text-muted font-medium">{formatDate(e.date)}</p>
                        </td>
                        <td className="px-4 py-3">
                          <span className={cn(
                            "px-1.5 py-0.5 rounded-[4px] text-[9px] font-bold uppercase tracking-tighter",
                            e.type === 'fuel' ? "bg-red-500/10 text-red-500" : 
                            (e.type === 'driver_payment' || e.type === 'advance') ? "bg-emerald-500/10 text-emerald-500" :
                            "bg-blue-500/10 text-blue-500"
                          )}>
                            {(e.type === 'driver_payment' || e.type === 'advance') ? 'Pagto/Vale' : e.type === 'fuel' ? 'Combustível' : 'Diversos'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-brand-text">{formatCurrency(e.value)}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button 
                              onClick={() => handleToggleResponsible(e)}
                              className="p-1.5 text-brand-text-muted hover:text-brand-primary"
                              title="Mover para Loirinho"
                            >
                              <ArrowLeftRight size={14} />
                            </button>
                            {e.receipt_url && (
                              <button onClick={() => {
                                setPreviewUrl(e.receipt_url!);
                                setPreviewTitle(e.description || 'comprovante');
                                setIsPreviewOpen(true);
                              }} className="p-1.5 text-brand-primary hover:bg-brand-primary/10 rounded-lg" title="Visualizar Comprovante"><Download size={14} /></button>
                            )}
                            <button onClick={() => { 
                              setEditingExpense(e); 
                              setExpenseType(e.type); 
                              setResponsibleParty(e.responsible_party || 'ederval');
                              setReceiptUrl(e.receipt_url || '');
                            }} className="p-1.5 text-brand-text-muted hover:text-brand-primary"><Edit2 size={14} /></button>
                            <button onClick={() => handleDeleteExpense(e.id)} className="p-1.5 text-red-500/50 hover:text-red-500"><Trash2 size={14} /></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {expenses.filter(e => e.responsible_party === 'ederval' || !e.responsible_party).length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-4 py-8 text-center text-brand-text-muted italic opacity-50 uppercase text-[9px] tracking-widest">Nenhum lançamento para Ederval</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Extrato Loirinho */}
            <div className="panel overflow-hidden border-purple-500/20">
              <div className="panel-header py-3 px-4 flex justify-between items-center bg-purple-500/10 border-b border-purple-500/20">
                <span className="flex items-center gap-2 text-purple-500 font-bold uppercase tracking-widest text-[10px]">
                  <CreditCard size={16} /> Extrato Loirinho
                </span>
                <span className="text-xs font-bold text-purple-500">{formatCurrency(totalLoirinho)}</span>
              </div>
              <div className="max-h-[350px] overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-brand-panel border-b border-brand-border shadow-sm z-10">
                    <tr>
                      <th className="px-4 py-2 font-bold text-brand-text-muted uppercase tracking-widest">Descrição</th>
                      <th className="px-4 py-2 font-bold text-brand-text-muted uppercase tracking-widest">Tipo</th>
                      <th className="px-4 py-2 font-bold text-brand-text-muted uppercase tracking-widest text-right">Valor</th>
                      <th className="px-4 py-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {expenses.filter(e => e.responsible_party === 'loirinho').map(e => (
                      <tr key={e.id} className="border-b border-brand-border hover:bg-brand-bg/50 group transition-colors">
                        <td className="px-4 py-3">
                          <p className="font-bold text-brand-text">{e.description}</p>
                          <p className="text-[10px] text-brand-text-muted font-medium">{formatDate(e.date)}</p>
                        </td>
                        <td className="px-4 py-3">
                          <span className={cn(
                            "px-1.5 py-0.5 rounded-[4px] text-[9px] font-bold uppercase tracking-tighter",
                            e.type === 'fuel' ? "bg-red-500/10 text-red-500" : 
                            (e.type === 'driver_payment' || e.type === 'advance') ? "bg-emerald-500/10 text-emerald-500" :
                            "bg-blue-500/10 text-blue-500"
                          )}>
                            {(e.type === 'driver_payment' || e.type === 'advance') ? 'Pagto/Vale' : e.type === 'fuel' ? 'Combustível' : 'Diversos'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-brand-text">{formatCurrency(e.value)}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button 
                              onClick={() => handleToggleResponsible(e)}
                              className="p-1.5 text-brand-text-muted hover:text-brand-primary"
                              title="Mover para Ederval"
                            >
                              <ArrowLeftRight size={14} />
                            </button>
                            {e.receipt_url && (
                              <button onClick={() => {
                                setPreviewUrl(e.receipt_url!);
                                setPreviewTitle(e.description || 'comprovante');
                                setIsPreviewOpen(true);
                              }} className="p-1.5 text-brand-primary hover:bg-brand-primary/10 rounded-lg" title="Visualizar Comprovante"><Download size={14} /></button>
                            )}
                            <button onClick={() => { setEditingExpense(e); setExpenseType(e.type); setResponsibleParty(e.responsible_party); }} className="p-1.5 text-brand-text-muted hover:text-brand-primary"><Edit2 size={14} /></button>
                            <button onClick={() => handleDeleteExpense(e.id)} className="p-1.5 text-red-500/50 hover:text-red-500"><Trash2 size={14} /></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {expenses.filter(e => e.responsible_party === 'loirinho').length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-4 py-8 text-center text-brand-text-muted italic opacity-50 uppercase text-[9px] tracking-widest">Nenhum lançamento para Loirinho</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        </div>
      </div>

      <DocPreviewModal 
        isOpen={isPreviewOpen} 
        onClose={() => setIsPreviewOpen(false)} 
        fileUrl={previewUrl} 
        title={previewTitle} 
      />
    </Modal>
  );
}
