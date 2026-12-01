// Which parts of /finance/summary a save can change, so the refresh after it fetches only those
// (the server's ?only= list) instead of every table and the whole transaction history.
//
// api() reports every finished save here; DataProvider's refresh() takes what has piled up.
// Anything not listed — or any save that failed or timed out, where we can't be sure what
// changed — falls back to a full load, which is what every refresh used to be.

const MONEY = ['transactions', 'accounts', 'credit_cards', 'credit_card_transactions', 'categories']
const LOAN = ['loans', 'loan_payments']
const LEND = ['lend_borrow', 'lend_repayments', 'lend_borrow_additions']
const CHIT = ['chit_funds', 'chit_fund_payments']
const SCHOLARSHIP = ['scholarships', 'scholarship_payments']
const PROFILES = ['money_profiles', 'money_profile_entries', 'recurring_money_profile_entries']
const INVEST = ['portfolios', 'holdings', 'sips', 'other_investments', 'kite_orders']
const BUDGET = ['budgets', 'budget_months', 'budget_month_categories']

// Keyed by the first segment after /finance/. Saves that move money also refresh MONEY, since a
// linked transaction and account balance change with them. A transaction edit or delete can undo
// a loan/lend/chit/scholarship/profile payment it's linked to, so it refreshes those too.
const SCOPE = {
  transactions: [...MONEY, ...LOAN, ...LEND, ...CHIT, ...SCHOLARSHIP, ...PROFILES, 'recurring_transactions'],
  loans: [...MONEY, ...LOAN],
  loan_payments: [...MONEY, ...LOAN],
  lend_borrow: [...MONEY, ...LEND],
  lend_repayments: [...MONEY, ...LEND],
  lend_borrow_additions: [...MONEY, ...LEND],
  lend_borrow_shares: [...LEND],
  chit_funds: [...MONEY, ...CHIT],
  chit_fund_payments: [...MONEY, ...CHIT],
  credit_cards: MONEY,
  credit_card_transactions: MONEY,
  scholarships: [...MONEY, ...SCHOLARSHIP],
  scholarship_payments: [...MONEY, ...SCHOLARSHIP],
  money_profiles: [...MONEY, ...PROFILES],
  money_profile_entries: [...MONEY, ...PROFILES],
  money_profile_shares: PROFILES,
  recurring_money_profile_entries: [...MONEY, ...PROFILES],
  recurring_transactions: [...MONEY, 'recurring_transactions'],
  budgets: BUDGET,
  budget_months: BUDGET,
  bucket_list: [...MONEY, 'bucket_list'],
  money_rules: ['money_rules'],
  vault_items: ['vault_items'],
  portfolios: [...MONEY, ...INVEST],
  holdings: [...MONEY, ...INVEST],
  sips: [...MONEY, ...INVEST],
  other_investments: [...MONEY, ...INVEST],
  kite_orders: INVEST,
  prices: INVEST,
  profile: ['profile'],
  // Not part of the summary at all.
  notifications: [],
  device_tokens: [],
  push_subscriptions: [],
}

let pending = new Set()
let needFull = false

// null = can't tell what changed, so load everything.
export function scopeFor(path) {
  const m = /^\/finance\/([a-z_]+)/.exec(path)
  return (m && SCOPE[m[1]]) || null
}

export function noteSave(path, ok) {
  const scope = ok ? scopeFor(path) : null
  if (scope === null) needFull = true
  else scope.forEach((t) => pending.add(t))
}

// What the next refresh should ask for: a list of tables, or null for a full load. Nothing saved
// since the last refresh (app launch, pull-to-refresh) also means a full load.
export function takePending() {
  const only = needFull || pending.size === 0 ? null : [...pending]
  pending = new Set()
  needFull = false
  return only
}

// A refresh that failed puts back what it was meant to fetch, so the next one still covers it.
export function putBack(only) {
  if (only === null) needFull = true
  else only.forEach((t) => pending.add(t))
}

export function resetPending() {
  pending = new Set()
  needFull = false
}
