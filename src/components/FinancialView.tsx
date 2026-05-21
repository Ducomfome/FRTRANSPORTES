import React, { useState, useEffect } from 'react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Cell,
  PieChart,
  Pie
} from 'recharts';
import { motion, AnimatePresence } from 'motion/react';
import { formatCurrency } from '../lib/utils';
import { TrendingUp, TrendingDown, DollarSign, Wallet, Fuel, Wrench } from 'lucide-react';
import { dbService } from '../lib/dbService';
import { supabase } from '../lib/supabase';
import { cn } from '../lib/utils';

export function FinancialView({ month, year }: { month: number, year: number }) {
  const [trips, setTrips] = useState<any[]>([]);
  const [tripExpenses, setTripExpenses] = useState<any[]>([]);
  const [companyExpenses, setCompanyExpenses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [tripsData, tripExpensesData, companyExpensesData] = await Promise.all([
          dbService.getTrips(),
          supabase.from('trip_expenses').select('*'),
          dbService.getCompanyExpenses()
        ]);
        
        // Filter by month/year
        const filteredTrips = tripsData.filter(t => {
          if (t.loading_date && typeof t.loading_date === 'string') {
            const [y, m] = t.loading_date.split('-').map(Number);
            return y === year && (m - 1) === month;
          }
          const date = new Date(t.loading_date);
          return date.getMonth() === month && date.getFullYear() === year;
        });

        const tripIds = new Set(filteredTrips.map(t => t.id));
        const filteredTripExpenses = (tripExpensesData.data || []).filter(e => tripIds.has(e.trip_id));

        const filteredCompanyExpenses = (companyExpensesData || []).filter(e => {
          if (e.date && typeof e.date === 'string') {
            const [y, m] = e.date.split('-').map(Number);
            return y === year && (m - 1) === month;
          }
          const date = new Date(e.date);
          return date.getMonth() === month && date.getFullYear() === year;
        });

        setTrips(filteredTrips);
        setTripExpenses(filteredTripExpenses);
        setCompanyExpenses(filteredCompanyExpenses);
      } catch (error) {
        console.error('Erro ao buscar dados financeiros:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [month, year]);

  // 1. Receita Bruta (Fretes)
  const totalRevenue = trips.reduce((acc, trip) => acc + (trip.freight_value || 0), 0);
  
  // 2. Despesas de Viagem (Diesel + Diversos + Pagamentos/Vales)
  const totalFuel = tripExpenses.filter(e => e.type === 'fuel').reduce((acc, e) => acc + (e.value || 0), 0);
  const totalDiverse = tripExpenses.filter(e => e.type === 'diverse').reduce((acc, e) => acc + (e.value || 0), 0);
  const totalAdvances = tripExpenses.filter(e => e.type === 'advance' || e.type === 'driver_payment').reduce((acc, e) => acc + (e.value || 0), 0);
  const totalTripExpenses = totalFuel + totalDiverse + totalAdvances;

  // 3. Gastos Gerais da Empresa
  const totalCompanyExpenses = companyExpenses.reduce((acc, e) => acc + (e.value || 0), 0);

  // 4. Despesa Total (Viagem + Empresa)
  const totalAllExpenses = totalTripExpenses + totalCompanyExpenses;

  // 5. Lucro Líquido Real (Receita - Tudo que saiu do caixa)
  const netProfit = totalRevenue - totalAllExpenses;

  const chartData = [
    { name: 'Faturamento', valor: totalRevenue, fill: '#f97316' },
    { name: 'Gastos Frota', valor: totalTripExpenses, fill: '#ef4444' },
    { name: 'Gastos Empresa', valor: totalCompanyExpenses, fill: '#f97316' },
    { name: 'Lucro Líquido', valor: netProfit, fill: '#10b981' },
  ];

  if (loading) return <div className="flex items-center justify-center h-64 text-brand-primary animate-pulse font-bold">Calculando finanças...</div>;

  return (
    <div className="space-y-8">
      {/* Resumo Financeiro */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        <div className="bg-brand-dark p-8 rounded-3xl text-white shadow-xl relative overflow-hidden group border border-brand-border">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
            <DollarSign size={80} />
          </div>
          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-white/10 rounded-xl">
                <DollarSign size={20} className="text-brand-primary" />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-brand-text-muted/60">Receita Bruta</span>
            </div>
            <h3 className="text-4xl font-bold tracking-tight mb-2">{formatCurrency(totalRevenue)}</h3>
            <p className="text-[10px] font-medium text-brand-text-muted/60 uppercase tracking-wider">Total de fretes no período</p>
          </div>
        </div>

        <div className="panel p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-red-500/10 rounded-xl">
                <TrendingDown size={20} className="text-red-500" />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-brand-text-muted">Despesas Operacionais</span>
            </div>
            <h3 className="text-4xl font-bold tracking-tight text-brand-text mb-2">{formatCurrency(totalAllExpenses)}</h3>
            <p className="text-[10px] font-medium text-brand-text-muted uppercase tracking-wider">Saídas de caixa consolidadas</p>
          </div>
        </div>

        <div className="panel p-8 border-l-4 border-l-brand-primary flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-brand-primary/10 rounded-xl">
                <TrendingUp size={20} className="text-brand-primary" />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-brand-text-muted">Resultado Líquido</span>
            </div>
            <h3 className={cn(
              "text-4xl font-bold tracking-tight mb-2",
              netProfit >= 0 ? "text-brand-text" : "text-red-500"
            )}>
              {formatCurrency(netProfit)}
            </h3>
            <p className="text-[10px] font-medium text-brand-text-muted uppercase tracking-wider text-left">Margem de lucro após custos</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Gráfico de Performance */}
        <div className="panel overflow-hidden">
          <div className="px-6 py-4 border-b border-brand-border flex items-center justify-between">
            <h4 className="text-[10px] font-bold text-brand-text-muted uppercase tracking-[0.2em]">Fluxo de Caixa Mensal</h4>
            <div className="flex gap-2">
              <div className="w-2 h-2 rounded-full bg-brand-primary"></div>
              <div className="w-2 h-2 rounded-full bg-brand-bg"></div>
            </div>
          </div>
          <div className="p-8 h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} layout="vertical" margin={{ left: 20, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border-color)" />
                <XAxis type="number" hide />
                <YAxis 
                  dataKey="name" 
                  type="category" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: 'var(--text-muted-color)', fontSize: 11, fontWeight: '700' }} 
                />
                <Tooltip 
                  cursor={{ fill: 'rgba(249, 115, 22, 0.05)' }}
                  formatter={(value: number) => formatCurrency(value)}
                  contentStyle={{ 
                    border: '1px solid var(--border-color)', 
                    borderRadius: '12px',
                    backgroundColor: 'var(--panel-color)',
                    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                    fontWeight: '700',
                    fontSize: '12px',
                    padding: '12px',
                    color: 'var(--text-color)'
                  }}
                  itemStyle={{ color: 'var(--text-color)' }}
                />
                <Bar dataKey="valor" radius={[0, 4, 4, 0]} barSize={24}>
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Breakdown de Despesas */}
        <div className="panel p-8 flex flex-col justify-between">
          <div className="space-y-10">
            <div>
              <div className="flex justify-between items-center mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-red-500/10 text-red-500 rounded-lg flex items-center justify-center">
                    <Fuel size={16} />
                  </div>
                  <span className="text-[10px] font-bold text-brand-text uppercase tracking-widest">Gastos Operacionais</span>
                </div>
                <span className="text-sm font-bold text-brand-text font-mono tracking-tight">{formatCurrency(totalTripExpenses)}</span>
              </div>
              <div className="w-full bg-brand-bg rounded-full h-2 border border-brand-border overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${totalAllExpenses > 0 ? (totalTripExpenses / totalAllExpenses) * 100 : 0}%` }}
                  className="bg-red-500 h-full rounded-full transition-all"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-brand-primary/10 text-brand-primary rounded-lg flex items-center justify-center">
                    <Wrench size={16} />
                  </div>
                  <span className="text-[10px] font-bold text-brand-text uppercase tracking-widest">Gastos Administrativos</span>
                </div>
                <span className="text-sm font-bold text-brand-text font-mono tracking-tight">{formatCurrency(totalCompanyExpenses)}</span>
              </div>
              <div className="w-full bg-brand-bg rounded-full h-2 border border-brand-border overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${totalAllExpenses > 0 ? (totalCompanyExpenses / totalAllExpenses) * 100 : 0}%` }}
                  className="bg-brand-primary h-full rounded-full transition-all"
                />
              </div>
            </div>
          </div>

          <div className="pt-8 border-t border-brand-border mt-10">
            <div className="grid grid-cols-2 gap-8">
              <div>
                <p className="text-[10px] font-bold text-brand-text-muted uppercase tracking-widest mb-2">Margem Bruta</p>
                <p className={cn(
                  "text-4xl font-bold tracking-tight",
                  netProfit >= 0 ? "text-emerald-500" : "text-red-500"
                )}>
                  {totalRevenue > 0 ? Math.round((netProfit / totalRevenue) * 100) : 0}%
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-bold text-brand-text-muted uppercase tracking-widest mb-2">Operating Ratio</p>
                <p className="text-2xl font-bold text-brand-text font-mono tracking-tight">
                  {totalRevenue > 0 ? Math.round((totalAllExpenses / totalRevenue) * 100) : 0}%
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
