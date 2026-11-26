import { useEffect, useMemo, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  CaretLeft,
  CaretRight,
  ChartPie,
  Globe,
  MagnifyingGlass,
  PencilSimple,
  Plus,
  Trash,
  Wallet,
  X,
} from '@phosphor-icons/react'
import { loadLang, loadStored, saveStored, translate, uid, type Lang } from './lib/i18n'

type TxType = 'income' | 'expense'
type Currency = 'EGP' | 'USD' | 'EUR'

interface Tx {
  id: string
  type: TxType
  amount: number
  category: string
  date: string
  note: string
}

interface Budget {
  category: string
  amount: number
}

const EXPENSE_CATS = [
  { id: 'food', color: '#047857' },
  { id: 'transport', color: '#b45309' },
  { id: 'housing', color: '#3730a3' },
  { id: 'shopping', color: '#be185d' },
  { id: 'entertainment', color: '#0f766e' },
  { id: 'health', color: '#a83232' },
  { id: 'other', color: '#57534e' },
]

const INCOME_CATS = [
  { id: 'salary', color: '#047857' },
  { id: 'freelance', color: '#0f766e' },
  { id: 'other', color: '#57534e' },
]

const CURRENCY_SYMBOL: Record<Currency, string> = { EGP: 'E£', USD: '$', EUR: '€' }

const now = new Date()
const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`

const DEMO_TX: Tx[] = [
  { id: 'demo-1', type: 'income', amount: 12450.75, category: 'salary', date: `${thisMonth}-03`, note: 'Monthly salary' },
  { id: 'demo-2', type: 'expense', amount: 1240.5, category: 'food', date: `${thisMonth}-05`, note: 'Weekly groceries' },
  { id: 'demo-3', type: 'expense', amount: 380.25, category: 'transport', date: `${thisMonth}-07`, note: 'Metro card top up' },
  { id: 'demo-4', type: 'expense', amount: 2150.0, category: 'housing', date: `${thisMonth}-02`, note: 'Electricity bill' },
  { id: 'demo-5', type: 'income', amount: 1850.5, category: 'freelance', date: `${thisMonth}-09`, note: 'Design work' },
  { id: 'demo-6', type: 'expense', amount: 640.75, category: 'shopping', date: `${thisMonth}-11`, note: 'New shoes' },
]

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function shiftMonth(key: string, delta: number): string {
  const [y, m] = key.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return monthKey(d)
}

function monthLabel(key: string, lang: Lang): string {
  const [y, m] = key.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { month: 'long', year: 'numeric' })
}

export default function App() {
  const [lang, setLang] = useState<Lang>(() => loadLang('spendwise-lang'))
  const t = (key: string) => translate(lang, key)
  const [txs, setTxs] = useState<Tx[]>(() => loadStored('spendwise-txs', DEMO_TX))
  const [budgets, setBudgets] = useState<Budget[]>(() => loadStored('spendwise-budgets', [] as Budget[]))
  const [currency, setCurrency] = useState<Currency>(() => loadStored('spendwise-currency', 'EGP' as Currency))
  const [month, setMonth] = useState(thisMonth)
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState<'all' | TxType>('all')
  const [catFilter, setCatFilter] = useState('all')
  const [editing, setEditing] = useState<Tx | null>(null)
  const [isNew, setIsNew] = useState(false)
  const [formType, setFormType] = useState<TxType>('expense')
  const [formAmount, setFormAmount] = useState('')
  const [formCategory, setFormCategory] = useState('food')
  const [formDate, setFormDate] = useState(new Date().toISOString().slice(0, 10))
  const [formNote, setFormNote] = useState('')
  const [formError, setFormError] = useState('')
  const [budgetCat, setBudgetCat] = useState('food')
  const [budgetAmount, setBudgetAmount] = useState('')
  const [budgetSaved, setBudgetSaved] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
    saveStored('spendwise-lang', lang)
  }, [lang])
  useEffect(() => saveStored('spendwise-txs', txs), [txs])
  useEffect(() => saveStored('spendwise-budgets', budgets), [budgets])
  useEffect(() => saveStored('spendwise-currency', currency), [currency])

  const sym = CURRENCY_SYMBOL[currency]
  const fmt = (n: number) => `${sym} ${n.toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  const catName = (id: string) => t(`cat${id[0].toUpperCase()}${id.slice(1)}`)
  const catColor = (id: string) => EXPENSE_CATS.find((c) => c.id === id)?.color ?? INCOME_CATS.find((c) => c.id === id)?.color ?? '#57534e'

  const monthTxs = useMemo(() => txs.filter((tx) => tx.date.startsWith(month)), [txs, month])
  const income = monthTxs.filter((tx) => tx.type === 'income').reduce((s, tx) => s + tx.amount, 0)
  const expenses = monthTxs.filter((tx) => tx.type === 'expense').reduce((s, tx) => s + tx.amount, 0)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return [...monthTxs]
      .filter((tx) => (typeFilter === 'all' || tx.type === typeFilter) && (catFilter === 'all' || tx.category === catFilter))
      .filter((tx) => !q || tx.note.toLowerCase().includes(q) || catName(tx.category).toLowerCase().includes(q))
      .sort((a, b) => b.date.localeCompare(a.date))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthTxs, query, typeFilter, catFilter, lang])

  const byCategory = useMemo(() => {
    const map = new Map<string, number>()
    monthTxs.filter((tx) => tx.type === 'expense').forEach((tx) => map.set(tx.category, (map.get(tx.category) ?? 0) + tx.amount))
    return [...map.entries()].sort((a, b) => b[1] - a[1])
  }, [monthTxs])

  const trend = useMemo(() => {
    const out: { key: string; label: string; income: number; expenses: number }[] = []
    for (let i = 5; i >= 0; i--) {
      const key = shiftMonth(month, -i)
      const list = txs.filter((tx) => tx.date.startsWith(key))
      out.push({
        key,
        label: new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, 1).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { month: 'short' }),
        income: list.filter((tx) => tx.type === 'income').reduce((s, tx) => s + tx.amount, 0),
        expenses: list.filter((tx) => tx.type === 'expense').reduce((s, tx) => s + tx.amount, 0),
      })
    }
    return out
  }, [txs, month, lang])

  const trendMax = Math.max(1, ...trend.flatMap((m) => [m.income, m.expenses]))

  const donutTotal = byCategory.reduce((s, [, v]) => s + v, 0)
  const donutSegments = useMemo(() => {
    let acc = 0
    return byCategory.map(([cat, value]) => {
      const pct = donutTotal > 0 ? (value / donutTotal) * 100 : 0
      const seg = { cat, value, pct, offset: 25 - acc, color: catColor(cat) }
      acc += pct
      return seg
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [byCategory, donutTotal])

  function openNew() {
    setIsNew(true)
    setFormType('expense')
    setFormAmount('')
    setFormCategory('food')
    setFormDate(new Date().toISOString().slice(0, 10))
    setFormNote('')
    setFormError('')
    setEditing({ id: uid(), type: 'expense', amount: 0, category: 'food', date: new Date().toISOString().slice(0, 10), note: '' })
  }

  function openEdit(tx: Tx) {
    setIsNew(false)
    setFormType(tx.type)
    setFormAmount(String(tx.amount))
    setFormCategory(tx.category)
    setFormDate(tx.date)
    setFormNote(tx.note)
    setFormError('')
    setEditing(tx)
  }

  function saveTx() {
    const amount = Number(formAmount)
    if (!formAmount || Number.isNaN(amount) || amount <= 0) {
      setFormError(t('amountError'))
      return
    }
    if (!editing) return
    const saved: Tx = { ...editing, type: formType, amount, category: formCategory, date: formDate, note: formNote.trim() }
    setTxs((prev) => (isNew ? [saved, ...prev] : prev.map((tx) => (tx.id === saved.id ? saved : tx))))
    setEditing(null)
    if (saved.date.startsWith(month) === false) setMonth(saved.date.slice(0, 7))
  }

  function saveBudget() {
    const amount = Number(budgetAmount)
    if (!budgetAmount || Number.isNaN(amount) || amount <= 0) return
    setBudgets((prev) => {
      const rest = prev.filter((b) => b.category !== budgetCat)
      return [...rest, { category: budgetCat, amount }]
    })
    setBudgetSaved(true)
    setBudgetAmount('')
  }

  const formCats = formType === 'expense' ? EXPENSE_CATS : INCOME_CATS

  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold">
        {t('skipToContent')}
      </a>
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 pt-8">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#181818] text-white">
            <Wallet size={24} weight="fill" />
          </span>
          <div>
            <p className="title-1 font-semibold">{t('appName')}</p>
            <p className="caption-2 text-neutral-500">{t('appTagline')}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor="currency">{t('currency')}</label>
          <select id="currency" value={currency} onChange={(e) => setCurrency(e.target.value as Currency)} className="rounded-full border border-neutral-300 bg-white px-3 py-2 text-sm font-semibold outline-none">
            <option value="EGP">EGP</option>
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
          </select>
          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
            className="flex items-center gap-2 rounded-full border border-neutral-300 bg-white px-3 py-2 text-sm font-semibold transition-colors duration-300 hover:bg-neutral-100"
            aria-label={t('language')}
          >
            <Globe size={18} />
            {lang === 'en' ? t('arabic') : t('english')}
          </button>
        </div>
      </header>

      <main id="main" className="mx-auto max-w-6xl px-4 pb-16 pt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 rounded-full border border-neutral-300 bg-white px-2 py-1">
            <button type="button" onClick={() => setMonth(shiftMonth(month, -1))} aria-label={t('prevMonth')} className="rounded-full p-2 hover:bg-neutral-100">
              <CaretLeft size={18} />
            </button>
            <span className="title-3 min-w-32 text-center font-semibold">{monthLabel(month, lang)}</span>
            <button type="button" onClick={() => setMonth(shiftMonth(month, 1))} aria-label={t('nextMonth')} className="rounded-full p-2 hover:bg-neutral-100">
              <CaretRight size={18} />
            </button>
          </div>
          <button type="button" onClick={openNew} className="flex items-center gap-2 rounded-full bg-[#047857] px-4 py-2 text-sm font-semibold text-white transition-colors duration-300 hover:bg-[#065f46]">
            <Plus size={18} />
            {t('addTransaction')}
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-3xl border border-neutral-200 bg-white px-6 py-8">
            <p className="caption-2 flex items-center gap-2 text-neutral-500"><ArrowUp size={16} className="text-[#047857]" />{t('totalIncome')}</p>
            <p className="text-3xl font-semibold tabular-nums mt-2 text-[#047857]">{fmt(income)}</p>
          </div>
          <div className="rounded-3xl border border-neutral-200 bg-white px-6 py-8">
            <p className="caption-2 flex items-center gap-2 text-neutral-500"><ArrowDown size={16} className="text-[#a83232]" />{t('totalSpent')}</p>
            <p className="text-3xl font-semibold tabular-nums mt-2 text-[#a83232]">{fmt(expenses)}</p>
          </div>
          <div className="rounded-3xl border border-neutral-200 bg-[#181818] px-6 py-8 text-white">
            <p className="caption-2 text-neutral-400">{t('balance')}</p>
            <p className="text-3xl font-semibold tabular-nums mt-2">{fmt(income - expenses)}</p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <section className="rounded-3xl border border-neutral-200 bg-white px-6 py-8" aria-label={t('spendingByCategory')}>
            <h2 className="title-1 font-semibold">{t('spendingByCategory')}</h2>
            {byCategory.length === 0 ? (
              <p className="body-3 mt-6 text-neutral-500">{t('noDataYet')}</p>
            ) : (
              <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row">
                <svg viewBox="0 0 42 42" className="h-40 w-40 shrink-0" role="img" aria-label={t('spendingByCategory')}>
                  <circle cx="21" cy="21" r="15.9155" fill="none" stroke="#f0ede9" strokeWidth="6" />
                  {donutSegments.map((seg) => (
                    <circle key={seg.cat} cx="21" cy="21" r="15.9155" fill="none" stroke={seg.color} strokeWidth="6" strokeDasharray={`${seg.pct} ${100 - seg.pct}`} strokeDashoffset={seg.offset} />
                  ))}
                  <text x="21" y="21" textAnchor="middle" dominantBaseline="middle" fontSize="6" fontWeight="600" fill="#181818">{fmt(expenses)}</text>
                </svg>
                <ul className="w-full space-y-2">
                  {byCategory.map(([cat, value]) => (
                    <li key={cat} className="flex items-center gap-2 text-sm">
                      <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: catColor(cat) }} />
                      <span className="font-medium">{catName(cat)}</span>
                      <span className="ms-auto tabular-nums text-neutral-600">{fmt(value)}</span>
                      <span className="w-12 text-end tabular-nums text-neutral-400">{donutTotal > 0 ? Math.round((value / donutTotal) * 100) : 0}%</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section className="rounded-3xl border border-neutral-200 bg-white px-6 py-8" aria-label={t('monthlyTrend')}>
            <h2 className="title-1 font-semibold">{t('monthlyTrend')}</h2>
            <div className="mt-8 flex items-end gap-3" style={{ height: 160 }}>
              {trend.map((m) => (
                <div key={m.key} className="flex flex-1 flex-col items-center gap-1">
                  <div className="flex h-32 w-full items-end justify-center gap-1">
                    <div className="w-5 rounded-t-md bg-[#047857] transition-all duration-500" style={{ height: `${Math.max(2, (m.income / trendMax) * 120)}px` }} title={`${t('income')}: ${fmt(m.income)}`} />
                    <div className="w-5 rounded-t-md bg-[#a83232] transition-all duration-500" style={{ height: `${Math.max(2, (m.expenses / trendMax) * 120)}px` }} title={`${t('expenses')}: ${fmt(m.expenses)}`} />
                  </div>
                  <span className="caption-4 text-neutral-500">{m.label}</span>
                </div>
              ))}
            </div>
            <p className="caption-2 mt-4 flex gap-4 text-neutral-500">
              <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-sm bg-[#047857]" />{t('income')}</span>
              <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-sm bg-[#a83232]" />{t('expenses')}</span>
            </p>
          </section>
        </div>

        <section className="mt-6 rounded-3xl border border-neutral-200 bg-white px-6 py-8" aria-label={t('budgets')}>
          <h2 className="title-1 font-semibold">{t('budgets')}</h2>
          <p className="body-3 mt-2 text-neutral-600">{t('budgetsBody')}</p>
          <form className="mt-4 flex flex-col gap-3 sm:flex-row" onSubmit={(e) => { e.preventDefault(); saveBudget() }}>
            <label className="sr-only" htmlFor="budget-cat">{t('category')}</label>
            <select id="budget-cat" value={budgetCat} onChange={(e) => setBudgetCat(e.target.value)} className="rounded-2xl border border-neutral-300 bg-white px-4 py-3 text-base outline-none">
              {EXPENSE_CATS.map((c) => <option key={c.id} value={c.id}>{catName(c.id)}</option>)}
            </select>
            <label className="sr-only" htmlFor="budget-amount">{t('budget')}</label>
            <input id="budget-amount" type="number" min="0" step="0.01" value={budgetAmount} onChange={(e) => setBudgetAmount(e.target.value)} placeholder={t('amount')} className="min-w-0 flex-1 rounded-2xl border border-neutral-300 px-4 py-3 text-base outline-none focus:border-[#047857]" />
            <button type="submit" className="rounded-full bg-[#181818] px-6 py-3 text-base font-semibold text-white">{t('addBudget')}</button>
          </form>
          {budgetSaved && <p className="mt-2 text-sm font-medium text-[#065f46]" role="status">{t('budgetSaved')}</p>}
          {budgets.length === 0 ? (
            <p className="body-3 mt-6 text-neutral-500">{t('noBudget')}</p>
          ) : (
            <ul className="mt-6 space-y-4">
              {budgets.map((b) => {
                const spent = monthTxs.filter((tx) => tx.type === 'expense' && tx.category === b.category).reduce((s, tx) => s + tx.amount, 0)
                const pct = b.amount > 0 ? Math.min(100, Math.round((spent / b.amount) * 100)) : 0
                const over = spent > b.amount
                return (
                  <li key={b.category}>
                    <div className="flex flex-wrap justify-between gap-2 text-sm">
                      <span className="font-semibold">{catName(b.category)}</span>
                      <span className="tabular-nums text-neutral-600">{fmt(spent)} {t('ofBudget')} {fmt(b.amount)} · {over ? t('overBudget') : `${t('remaining')} ${fmt(Math.max(0, b.amount - spent))}`}</span>
                    </div>
                    <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-neutral-100">
                      <div className={`h-full rounded-full transition-all duration-500 ${over ? 'bg-[#a83232]' : 'bg-[#047857]'}`} style={{ width: `${pct}%` }} />
                    </div>
                    <p className="caption-4 mt-1 text-neutral-400">{pct}% {t('used')}</p>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <section className="mt-6" aria-label={t('transactions')}>
          <h2 className="heading-5">{t('transactions')}</h2>
          <p className="caption-4 mt-2 text-neutral-400">{t('demoNote')}</p>
          <div className="mt-4 flex flex-col gap-3 lg:flex-row">
            <div className="relative flex-1">
              <MagnifyingGlass size={18} className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-neutral-400" />
              <label className="sr-only" htmlFor="tx-search">{t('searchPlaceholder')}</label>
              <input id="tx-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('searchPlaceholder')} className="w-full rounded-2xl border border-neutral-300 bg-white py-3 pe-4 ps-11 text-base outline-none focus:border-[#047857]" />
            </div>
            <div className="flex flex-wrap gap-2">
              <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as 'all' | TxType)} aria-label={t('filterType')} className="rounded-full border border-neutral-300 bg-white px-3 py-2 text-sm font-medium outline-none">
                <option value="all">{t('typeAll')}</option>
                <option value="income">{t('income')}</option>
                <option value="expense">{t('expenses')}</option>
              </select>
              <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} aria-label={t('category')} className="rounded-full border border-neutral-300 bg-white px-3 py-2 text-sm font-medium outline-none">
                <option value="all">{t('allCategories')}</option>
                {[...EXPENSE_CATS, ...INCOME_CATS].filter((c, i, arr) => arr.findIndex((x) => x.id === c.id) === i).map((c) => (
                  <option key={c.id} value={c.id}>{catName(c.id)}</option>
                ))}
              </select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="mt-6 rounded-3xl border border-neutral-300 bg-white px-6 py-12 text-center">
              <ChartPie size={32} className="mx-auto text-neutral-400" />
              <p className="title-1 mt-4 font-semibold">{t('noTransactions')}</p>
              <p className="body-3 mt-2 text-neutral-600">{t('noTransactionsBody')}</p>
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {filtered.map((tx) => (
                <li key={tx.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-neutral-200 bg-white px-4 py-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: `${catColor(tx.category)}1a`, color: catColor(tx.category) }}>
                    {tx.type === 'income' ? <ArrowUp size={18} /> : <ArrowDown size={18} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="title-3 font-medium">{tx.note || catName(tx.category)}</p>
                    <p className="caption-4 text-neutral-500">{catName(tx.category)} · {tx.date}</p>
                  </div>
                  <p className={`title-3 font-semibold tabular-nums ${tx.type === 'income' ? 'text-[#047857]' : 'text-[#a83232]'}`}>
                    {tx.type === 'income' ? '+' : '−'}{fmt(tx.amount)}
                  </p>
                  <button type="button" onClick={() => openEdit(tx)} aria-label={t('edit')} className="rounded-full p-2 text-neutral-400 hover:bg-neutral-100 hover:text-[#181818]">
                    <PencilSimple size={18} />
                  </button>
                  {confirmDelete === tx.id ? (
                    <span className="flex items-center gap-2">
                      <button type="button" onClick={() => { setTxs((prev) => prev.filter((item) => item.id !== tx.id)); setConfirmDelete(null) }} className="rounded-full bg-[#a83232] px-3 py-2 text-xs font-semibold text-white">{t('delete')}</button>
                      <button type="button" onClick={() => setConfirmDelete(null)} className="rounded-full bg-neutral-100 px-3 py-2 text-xs font-semibold">{t('cancel')}</button>
                    </span>
                  ) : (
                    <button type="button" onClick={() => setConfirmDelete(tx.id)} aria-label={t('delete')} className="rounded-full p-2 text-neutral-400 hover:bg-neutral-100 hover:text-[#a83232]">
                      <Trash size={18} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label={t('addTransaction')}>
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="heading-5">{isNew ? t('addTransaction') : t('edit')}</h2>
              <button type="button" onClick={() => setEditing(null)} aria-label={t('close')} className="rounded-full p-2 text-neutral-400 hover:bg-neutral-100">
                <X size={20} />
              </button>
            </div>
            <div className="mt-6 space-y-4">
              <div className="flex gap-2" role="group" aria-label={t('type')}>
                {(['expense', 'income'] as TxType[]).map((ty) => (
                  <button key={ty} type="button" onClick={() => { setFormType(ty); setFormCategory((ty === 'expense' ? EXPENSE_CATS : INCOME_CATS)[0].id) }} aria-pressed={formType === ty} className={`flex-1 rounded-full px-4 py-3 text-sm font-semibold transition-colors duration-300 ${formType === ty ? (ty === 'income' ? 'bg-[#047857] text-white' : 'bg-[#a83232] text-white') : 'bg-neutral-100 text-neutral-600'}`}>
                    {ty === 'income' ? t('income') : t('expenses')}
                  </button>
                ))}
              </div>
              <div>
                <label className="title-3 font-medium" htmlFor="tx-amount">{t('amount')} ({sym})</label>
                <input id="tx-amount" type="number" min="0" step="0.01" value={formAmount} onChange={(e) => setFormAmount(e.target.value)} className="mt-2 w-full rounded-2xl border border-neutral-300 px-4 py-3 text-base outline-none focus:border-[#047857]" />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="title-3 font-medium" htmlFor="tx-cat">{t('category')}</label>
                  <select id="tx-cat" value={formCategory} onChange={(e) => setFormCategory(e.target.value)} className="mt-2 w-full rounded-2xl border border-neutral-300 bg-white px-4 py-3 text-base outline-none">
                    {formCats.map((c) => <option key={c.id} value={c.id}>{catName(c.id)}</option>)}
                  </select>
                </div>
                <div>
                  <label className="title-3 font-medium" htmlFor="tx-date">{t('date')}</label>
                  <input id="tx-date" type="date" value={formDate} onChange={(e) => setFormDate(e.target.value)} className="mt-2 w-full rounded-2xl border border-neutral-300 px-4 py-3 text-base outline-none" />
                </div>
              </div>
              <div>
                <label className="title-3 font-medium" htmlFor="tx-note">{t('note')}</label>
                <input id="tx-note" value={formNote} onChange={(e) => setFormNote(e.target.value)} placeholder={t('notePlaceholder')} className="mt-2 w-full rounded-2xl border border-neutral-300 px-4 py-3 text-base outline-none focus:border-[#047857]" />
              </div>
              {formError && <p className="text-sm font-medium text-[#a83232]" role="alert">{formError}</p>}
              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditing(null)} className="rounded-full bg-neutral-100 px-6 py-3 text-base font-semibold">{t('cancel')}</button>
                <button type="button" onClick={saveTx} className="rounded-full bg-[#181818] px-6 py-3 text-base font-semibold text-white">{t('save')}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      <footer className="border-t border-neutral-200 py-8 text-center">
        <p className="caption-2 text-neutral-500">{t('footerNote')}</p>
      </footer>
    </div>
  )
}
