import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownCircle,
  ArrowUpCircle,
  DollarSign,
  Edit3,
  Eye,
  Plus,
  Search,
  UserPlus,
} from 'lucide-react';
import {
  Customer,
  CustomerMovementType,
  StoreDatabase,
} from '../../types/store';
import { CustomerInput, storeService } from '../../services/storeService';
import {
  addDaysToDateStr,
  formatCurrency,
  formatDate,
  formatDateTime,
  getCustomerFullName,
  isDateOverdue,
  roundMoney,
  toLocalDateInput,
} from '../../utils/format';
import { ModuleHeader } from '../common/ModuleHeader';
import { Modal } from '../common/Modal';

interface FiadosModuleProps {
  db: StoreDatabase;
  onBack: () => void;
  onReplaceDatabase: (nextDb: StoreDatabase) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

const CUSTOMER_MOVEMENT_LABELS: Record<CustomerMovementType, string> = {
  credito: 'Crédito otorgado',
  venta_fiada: 'Venta fiada (POS)',
  pago: 'Pago recibido',
  devolucion: 'Devolución / Cancelación',
  ajuste: 'Ajuste',
};

const EMPTY_CUSTOMER_FORM: CustomerInput = {
  firstName: '',
  paternalLastName: '',
  maternalLastName: '',
  phone: '',
  cellPhone: '',
  email: '',
  guarantorName: '',
  guarantorPhone: '',
};

export const FiadosModule: React.FC<FiadosModuleProps> = ({
  db,
  onBack,
  onReplaceDatabase,
  onNotify,
}) => {
  const [tab, setTab] = useState<'clientes' | 'vencidos'>('clientes');
  const [search, setSearch] = useState('');

  // Customer form screen (create / edit)
  const [customerFormOpen, setCustomerFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [customerForm, setCustomerForm] = useState<CustomerInput>(EMPTY_CUSTOMER_FORM);
  const [withInitialCredit, setWithInitialCredit] = useState(false);
  const [initialCreditAmount, setInitialCreditAmount] = useState('');
  const [initialCreditDate, setInitialCreditDate] = useState(toLocalDateInput());
  const [initialCreditDue, setInitialCreditDue] = useState(
    addDaysToDateStr(toLocalDateInput(), 15)
  );
  const [initialCreditConcept, setInitialCreditConcept] = useState('Crédito inicial');
  const [customerFormError, setCustomerFormError] = useState<string | null>(null);

  // Account detail view
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);

  // Add Payment modal
  const [paymentCustomer, setPaymentCustomer] = useState<Customer | null>(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentError, setPaymentError] = useState<string | null>(null);

  // Add Credit modal (existing customer)
  const [creditCustomer, setCreditCustomer] = useState<Customer | null>(null);
  const [creditAmount, setCreditAmount] = useState('');
  const [creditDate, setCreditDate] = useState(toLocalDateInput());
  const [creditDue, setCreditDue] = useState(addDaysToDateStr(toLocalDateInput(), 15));
  const [creditConcept, setCreditConcept] = useState('');
  const [creditError, setCreditError] = useState<string | null>(null);

  const activeCustomers = useMemo(
    () => db.customers.filter((c) => c.active),
    [db.customers]
  );

  const overdueCustomers = useMemo(
    () =>
      activeCustomers.filter((c) => c.balance > 0 && isDateOverdue(c.dueDate)),
    [activeCustomers]
  );

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const source = tab === 'vencidos' ? overdueCustomers : activeCustomers;
    return source.filter((c) => {
      if (!q) return true;
      const fullName = getCustomerFullName(c).toLowerCase();
      return (
        fullName.includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.cellPhone.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
      );
    });
  }, [tab, activeCustomers, overdueCustomers, search]);

  const selectedCustomer = useMemo(
    () => activeCustomers.find((c) => c.id === selectedCustomerId) ?? null,
    [activeCustomers, selectedCustomerId]
  );

  const selectedCustomerMovements = useMemo(() => {
    if (!selectedCustomer) return [];
    return db.customerMovements.filter((m) => m.customerId === selectedCustomer.id);
  }, [db.customerMovements, selectedCustomer]);

  const totalPendingReceivables = useMemo(
    () => roundMoney(activeCustomers.reduce((acc, c) => acc + c.balance, 0)),
    [activeCustomers]
  );

  const openNewCustomer = () => {
    setEditingCustomer(null);
    setCustomerForm(EMPTY_CUSTOMER_FORM);
    setWithInitialCredit(false);
    setInitialCreditAmount('');
    setInitialCreditDate(toLocalDateInput());
    setInitialCreditDue(addDaysToDateStr(toLocalDateInput(), 15));
    setInitialCreditConcept('Crédito inicial');
    setCustomerFormError(null);
    setCustomerFormOpen(true);
  };

  const openEditCustomer = (c: Customer) => {
    setEditingCustomer(c);
    setCustomerForm({
      firstName: c.firstName,
      paternalLastName: c.paternalLastName,
      maternalLastName: c.maternalLastName,
      phone: c.phone,
      cellPhone: c.cellPhone,
      email: c.email,
      guarantorName: c.guarantorName ?? '',
      guarantorPhone: c.guarantorPhone ?? '',
    });
    setWithInitialCredit(false);
    setCustomerFormError(null);
    setCustomerFormOpen(true);
  };

  const handleSaveCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    setCustomerFormError(null);
    try {
      if (editingCustomer) {
        const nextDb = storeService.updateCustomer(
          db,
          editingCustomer.id,
          customerForm
        );
        onReplaceDatabase(nextDb);
        onNotify('Datos del cliente actualizados.');
        setCustomerFormOpen(false);
        return;
      }

      const created = storeService.createCustomer(db, customerForm);
      let nextDb = created.db;

      if (withInitialCredit) {
        const amt = Number(initialCreditAmount);
        if (!Number.isFinite(amt) || amt <= 0) {
          setCustomerFormError('El monto inicial del crédito debe ser mayor a 0.');
          return;
        }
        nextDb = storeService.registerCustomerCredit(nextDb, {
          customerId: created.customer.id,
          amount: amt,
          creditDate: initialCreditDate,
          dueDate: initialCreditDue,
          concept: initialCreditConcept || 'Crédito inicial',
        });
      }

      onReplaceDatabase(nextDb);
      setCustomerFormOpen(false);
      onNotify(`Cliente "${getCustomerFullName(created.customer)}" registrado.`);
    } catch (err) {
      setCustomerFormError(
        err instanceof Error ? err.message : 'Error al guardar cliente.'
      );
    }
  };

  const openPaymentModal = (c: Customer) => {
    if (c.balance <= 0) {
      onNotify('Este cliente no tiene saldo pendiente.', true);
      return;
    }
    setPaymentCustomer(c);
    setPaymentAmount('');
    setPaymentError(null);
  };

  const calculatedNewBalance = useMemo(() => {
    if (!paymentCustomer) return 0;
    const amt = Number(paymentAmount);
    if (!Number.isFinite(amt) || amt <= 0) return paymentCustomer.balance;
    return roundMoney(paymentCustomer.balance - amt);
  }, [paymentCustomer, paymentAmount]);

  const handleSavePayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentCustomer) return;
    setPaymentError(null);
    const amt = Number(paymentAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setPaymentError('Ingresa un monto válido mayor a 0.');
      return;
    }
    if (amt > paymentCustomer.balance) {
      setPaymentError('El monto a pagar no puede superar el saldo pendiente.');
      return;
    }
    try {
      const nextDb = storeService.registerCustomerPayment(db, {
        customerId: paymentCustomer.id,
        amount: amt,
      });
      onReplaceDatabase(nextDb);
      setPaymentCustomer(null);
      onNotify('Pago registrado correctamente.');
    } catch (err) {
      setPaymentError(err instanceof Error ? err.message : 'Error al registrar pago.');
    }
  };

  const openCreditModal = (c: Customer) => {
    setCreditCustomer(c);
    setCreditAmount('');
    setCreditDate(toLocalDateInput());
    setCreditDue(addDaysToDateStr(toLocalDateInput(), 15));
    setCreditConcept('');
    setCreditError(null);
  };

  const handleSaveCredit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!creditCustomer) return;
    setCreditError(null);
    const amt = Number(creditAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setCreditError('Ingresa un monto de crédito mayor a 0.');
      return;
    }
    try {
      const nextDb = storeService.registerCustomerCredit(db, {
        customerId: creditCustomer.id,
        amount: amt,
        creditDate,
        dueDate: creditDue,
        concept: creditConcept,
      });
      onReplaceDatabase(nextDb);
      setCreditCustomer(null);
      onNotify('Crédito agregado a la cuenta del cliente.');
    } catch (err) {
      setCreditError(err instanceof Error ? err.message : 'Error al registrar crédito.');
    }
  };

  // Customer Create/Edit Form View
  if (customerFormOpen) {
    return (
      <div className="min-h-screen flex flex-col bg-[#f4f6fa]">
        <ModuleHeader
          title={editingCustomer ? 'Editar cliente' : 'Nuevo cliente'}
          onBack={() => setCustomerFormOpen(false)}
        />

        <main className="max-w-2xl w-full mx-auto px-4 py-5 flex-1">
          <form
            onSubmit={handleSaveCustomer}
            className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-2xs space-y-5"
          >
            {customerFormError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-semibold">
                {customerFormError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nombre *
                </label>
                <input
                  type="text"
                  required
                  value={customerForm.firstName}
                  onChange={(e) =>
                    setCustomerForm({ ...customerForm, firstName: e.target.value })
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Apellido paterno *
                </label>
                <input
                  type="text"
                  required
                  value={customerForm.paternalLastName}
                  onChange={(e) =>
                    setCustomerForm({
                      ...customerForm,
                      paternalLastName: e.target.value,
                    })
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Apellido materno
                </label>
                <input
                  type="text"
                  value={customerForm.maternalLastName}
                  onChange={(e) =>
                    setCustomerForm({
                      ...customerForm,
                      maternalLastName: e.target.value,
                    })
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Teléfono
                </label>
                <input
                  type="tel"
                  value={customerForm.phone}
                  onChange={(e) =>
                    setCustomerForm({ ...customerForm, phone: e.target.value })
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Celular *
                </label>
                <input
                  type="tel"
                  required
                  value={customerForm.cellPhone}
                  onChange={(e) =>
                    setCustomerForm({ ...customerForm, cellPhone: e.target.value })
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={customerForm.email}
                  onChange={(e) =>
                    setCustomerForm({ ...customerForm, email: e.target.value })
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nombre del aval (opcional)
                </label>
                <input
                  type="text"
                  value={customerForm.guarantorName}
                  onChange={(e) =>
                    setCustomerForm({
                      ...customerForm,
                      guarantorName: e.target.value,
                    })
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Celular del aval (opcional)
                </label>
                <input
                  type="tel"
                  value={customerForm.guarantorPhone}
                  onChange={(e) =>
                    setCustomerForm({
                      ...customerForm,
                      guarantorPhone: e.target.value,
                    })
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                />
              </div>
            </div>

            {!editingCustomer && (
              <div className="pt-3 border-t border-slate-100 space-y-3">
                <label className="inline-flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={withInitialCredit}
                    onChange={(e) => setWithInitialCredit(e.target.checked)}
                    className="w-4 h-4 accent-[#051b7f]"
                  />
                  <span className="text-sm font-semibold text-slate-800">
                    Registrar crédito inicial de una vez
                  </span>
                </label>

                {withInitialCredit && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Monto inicial ($) *
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        value={initialCreditAmount}
                        onChange={(e) => setInitialCreditAmount(e.target.value)}
                        className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Fecha del crédito *
                      </label>
                      <input
                        type="date"
                        required
                        value={initialCreditDate}
                        onChange={(e) => setInitialCreditDate(e.target.value)}
                        className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Fecha de vencimiento *
                      </label>
                      <input
                        type="date"
                        required
                        value={initialCreditDue}
                        onChange={(e) => setInitialCreditDue(e.target.value)}
                        className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Descripción o concepto *
                      </label>
                      <input
                        type="text"
                        required
                        value={initialCreditConcept}
                        onChange={(e) => setInitialCreditConcept(e.target.value)}
                        className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCustomerFormOpen(false)}
                className="flex-1 min-h-[48px] rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-bold"
              >
                Regresar
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[48px] rounded-xl bg-[#051b7f] hover:bg-[#041566] text-white text-sm font-bold"
              >
                Guardar cliente
              </button>
            </div>
          </form>
        </main>
      </div>
    );
  }

  // Account Detail & Movement History View (6.5)
  if (selectedCustomer) {
    const overdue =
      selectedCustomer.balance > 0 && isDateOverdue(selectedCustomer.dueDate);

    return (
      <div className="min-h-screen flex flex-col bg-[#f4f6fa]">
        <ModuleHeader
          title="Cuenta del cliente"
          onBack={() => setSelectedCustomerId(null)}
          rightAction={
            <button
              type="button"
              onClick={() => openEditCustomer(selectedCustomer)}
              className="min-h-[42px] px-3 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Editar</span>
            </button>
          }
        />

        <main className="max-w-4xl w-full mx-auto px-4 sm:px-6 py-4 space-y-4 flex-1">
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {getCustomerFullName(selectedCustomer)}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Cel: {selectedCustomer.cellPhone || selectedCustomer.phone}
                  {selectedCustomer.phone && selectedCustomer.cellPhone
                    ? ` · Tel: ${selectedCustomer.phone}`
                    : ''}
                  {selectedCustomer.email ? ` · ${selectedCustomer.email}` : ''}
                </p>
                {selectedCustomer.guarantorName && (
                  <p className="text-xs text-slate-500 mt-0.5">
                    Aval: {selectedCustomer.guarantorName}
                    {selectedCustomer.guarantorPhone
                      ? ` (${selectedCustomer.guarantorPhone})`
                      : ''}
                  </p>
                )}
              </div>

              <div className="sm:text-right tabular-nums">
                <p className="text-xs text-slate-500">Saldo pendiente</p>
                <p
                  className={`text-2xl font-bold ${
                    overdue ? 'text-rose-700' : 'text-[#051b7f]'
                  }`}
                >
                  {formatCurrency(selectedCustomer.balance)}
                </p>
                {selectedCustomer.dueDate && selectedCustomer.balance > 0 && (
                  <p
                    className={`text-xs font-semibold mt-0.5 ${
                      overdue ? 'text-rose-700' : 'text-slate-600'
                    }`}
                  >
                    {overdue ? 'Vencido el ' : 'Vence: '}
                    {formatDate(selectedCustomer.dueDate)}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={selectedCustomer.balance <= 0}
                onClick={() => openPaymentModal(selectedCustomer)}
                className="min-h-[46px] px-4 rounded-xl bg-[#051b7f] hover:bg-[#041566] disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
              >
                <DollarSign className="w-4 h-4" />
                <span>Agregar pago</span>
              </button>

              <button
                type="button"
                onClick={() => openCreditModal(selectedCustomer)}
                className="min-h-[46px] px-4 rounded-xl border border-[#051b7f] bg-white hover:bg-[#051b7f]/5 text-[#051b7f] text-sm font-bold inline-flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>Registrar nuevo crédito</span>
              </button>
            </div>
          </div>

          <section className="space-y-2.5">
            <h3 className="text-sm font-bold text-slate-800">
              Historial de movimientos ({selectedCustomerMovements.length})
            </h3>

            {selectedCustomerMovements.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">
                Sin movimientos registrados en esta cuenta.
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200/90 divide-y divide-slate-100">
                {selectedCustomerMovements.map((mov) => {
                  const isCharge = mov.type === 'credito' || mov.type === 'venta_fiada';
                  return (
                    <div
                      key={mov.id}
                      className="p-4 flex items-start justify-between gap-3"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        {isCharge ? (
                          <ArrowUpCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        ) : (
                          <ArrowDownCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900">
                            {CUSTOMER_MOVEMENT_LABELS[mov.type]}
                          </p>
                          <p className="text-xs text-slate-600">{mov.concept}</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            {formatDateTime(mov.date)}
                            {mov.referenceId ? ` · Ref: ${mov.referenceId}` : ''}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <p
                          className={`text-sm font-bold ${
                            isCharge ? 'text-amber-800' : 'text-emerald-700'
                          }`}
                        >
                          {isCharge ? '+' : '-'}
                          {formatCurrency(mov.amount)}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Saldo: {formatCurrency(mov.newBalance)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </main>

        {/* Payment & Credit Modals also rendered below */}
        {renderModals()}
      </div>
    );
  }

  function renderModals() {
    return (
      <>
        {/* 6.4 Agregar pago Modal */}
        <Modal
          open={Boolean(paymentCustomer)}
          onClose={() => setPaymentCustomer(null)}
          title="Agregar pago"
        >
          {paymentCustomer && (
            <form onSubmit={handleSavePayment} className="space-y-4">
              <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 space-y-1">
                <p className="text-sm font-bold text-slate-900">
                  {getCustomerFullName(paymentCustomer)}
                </p>
                <p className="text-xs text-slate-600 tabular-nums">
                  Saldo actual:{' '}
                  <span className="font-bold text-[#051b7f]">
                    {formatCurrency(paymentCustomer.balance)}
                  </span>
                </p>
              </div>

              {paymentError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                  {paymentError}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Monto a pagar ($) *
                  </label>
                  <button
                    type="button"
                    onClick={() => setPaymentAmount(String(paymentCustomer.balance))}
                    className="text-xs font-bold text-[#051b7f] hover:underline"
                  >
                    Liquidar total
                  </button>
                </div>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={paymentCustomer.balance}
                  required
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 text-lg font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                />
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-sm tabular-nums">
                <span className="text-slate-600 font-medium">Nuevo saldo:</span>
                <span
                  className={`font-bold text-base ${
                    calculatedNewBalance < 0 ? 'text-rose-700' : 'text-emerald-700'
                  }`}
                >
                  {formatCurrency(calculatedNewBalance)}
                </span>
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setPaymentCustomer(null)}
                  className="flex-1 min-h-[46px] rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[46px] rounded-xl bg-[#051b7f] hover:bg-[#041566] text-white text-sm font-bold"
                >
                  Guardar
                </button>
              </div>
            </form>
          )}
        </Modal>

        {/* 6.3 Registrar crédito Modal */}
        <Modal
          open={Boolean(creditCustomer)}
          onClose={() => setCreditCustomer(null)}
          title="Registrar crédito a cliente"
        >
          {creditCustomer && (
            <form onSubmit={handleSaveCredit} className="space-y-4">
              <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
                <p className="text-sm font-bold text-slate-900">
                  {getCustomerFullName(creditCustomer)}
                </p>
                <p className="text-xs text-slate-600 tabular-nums">
                  Saldo actual: {formatCurrency(creditCustomer.balance)}
                </p>
              </div>

              {creditError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                  {creditError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Monto del crédito ($) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={creditAmount}
                    onChange={(e) => setCreditAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-base font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Fecha del crédito *
                  </label>
                  <input
                    type="date"
                    required
                    value={creditDate}
                    onChange={(e) => setCreditDate(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Fecha de vencimiento *
                  </label>
                  <input
                    type="date"
                    required
                    value={creditDue}
                    onChange={(e) => setCreditDue(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Descripción o concepto *
                  </label>
                  <input
                    type="text"
                    required
                    value={creditConcept}
                    onChange={(e) => setCreditConcept(e.target.value)}
                    placeholder="Ej. Despensa semanal"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setCreditCustomer(null)}
                  className="flex-1 min-h-[46px] rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[46px] rounded-xl bg-[#051b7f] hover:bg-[#041566] text-white text-sm font-bold"
                >
                  Guardar crédito
                </button>
              </div>
            </form>
          )}
        </Modal>
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f6fa]">
      <ModuleHeader
        title="Fiados"
        onBack={onBack}
        rightAction={
          <button
            type="button"
            onClick={openNewCustomer}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#051b7f] hover:bg-[#041566] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            <span>Nuevo cliente</span>
          </button>
        }
      />

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 space-y-4 flex-1">
        {/* Quick summary strip */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500">Total por cobrar</p>
            <p className="text-xl font-bold text-[#051b7f] tabular-nums">
              {formatCurrency(totalPendingReceivables)}
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-600 tabular-nums">
            <span>
              <strong className="text-slate-900">{activeCustomers.length}</strong> clientes
            </span>
            <span>·</span>
            <span className={overdueCustomers.length > 0 ? 'text-rose-700 font-semibold' : ''}>
              <strong>{overdueCustomers.length}</strong> vencidos
            </span>
          </div>
        </div>

        {/* Tabs & Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-white border border-slate-200/90 rounded-xl w-full sm:w-fit">
            <button
              type="button"
              onClick={() => setTab('clientes')}
              className={`flex-1 sm:flex-initial min-h-[42px] px-4 rounded-lg text-sm font-bold transition-colors whitespace-nowrap ${
                tab === 'clientes'
                  ? 'bg-[#051b7f] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Clientes ({activeCustomers.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('vencidos')}
              className={`flex-1 sm:flex-initial min-h-[42px] px-4 rounded-lg text-sm font-bold transition-colors whitespace-nowrap ${
                tab === 'vencidos'
                  ? 'bg-[#051b7f] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Vencidos ({overdueCustomers.length})
            </button>
          </div>

          <div className="relative flex-1 sm:max-w-sm">
            <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar cliente por nombre o teléfono..."
              className="w-full min-h-[44px] pl-11 pr-4 rounded-xl bg-white border border-slate-200/90 text-sm focus:outline-none focus:ring-2 focus:ring-[#051b7f]"
            />
          </div>
        </div>

        {/* Customer Cards */}
        {filteredCustomers.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-600">
            {tab === 'vencidos'
              ? 'No hay clientes con cuentas vencidas.'
              : 'No se encontraron clientes con esa búsqueda.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredCustomers.map((customer) => {
              const overdue =
                customer.balance > 0 && isDateOverdue(customer.dueDate);
              return (
                <article
                  key={customer.id}
                  className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs flex flex-col justify-between gap-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-slate-900 truncate">
                        {getCustomerFullName(customer)}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        Tel: {customer.cellPhone || customer.phone}
                      </p>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <p className="text-[11px] text-slate-500">Saldo pendiente</p>
                      <p
                        className={`text-lg font-bold ${
                          customer.balance > 0
                            ? overdue
                              ? 'text-rose-700'
                              : 'text-[#051b7f]'
                            : 'text-emerald-700'
                        }`}
                      >
                        {formatCurrency(customer.balance)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-2 border-t border-slate-100">
                    <span className="inline-flex items-center gap-1">
                      {overdue && (
                        <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      )}
                      <span className={overdue ? 'text-rose-700 font-semibold' : ''}>
                        {customer.balance > 0 && customer.dueDate
                          ? `${overdue ? 'Vencido' : 'Vence'}: ${formatDate(customer.dueDate)}`
                          : 'Sin vencimiento'}
                      </span>
                    </span>
                    <span>
                      Últ. mov: {formatDate(customer.lastMovementAt)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={customer.balance <= 0}
                      onClick={() => openPaymentModal(customer)}
                      className="min-h-[44px] px-3 rounded-xl bg-[#051b7f] hover:bg-[#041566] disabled:bg-slate-100 disabled:text-slate-400 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                    >
                      <DollarSign className="w-4 h-4" />
                      <span>Agregar pago</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedCustomerId(customer.id)}
                      className="min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold inline-flex items-center justify-center gap-1.5"
                    >
                      <Eye className="w-4 h-4 text-[#051b7f]" />
                      <span>Ver cuenta</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {renderModals()}
    </div>
  );
};
