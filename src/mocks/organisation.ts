import { rupees } from '@/domain/money.ts'
import type { ExchangeRates } from '@/domain/money.ts'
import type { CostCentre, User } from '@/domain/schemas.ts'

/** An invented company. People, teams, budgets and exchange rates are all made up. */

const centre = (
  id: string,
  name: string,
  parentId: string | null,
  budgetInRupees = 0,
): CostCentre => ({
  id,
  name,
  parentId,
  quarterlyBudgetPaise: rupees(budgetInRupees),
})

export const costCentres: CostCentre[] = [
  centre('eng', 'Engineering', null),
  centre('eng-platform', 'Platform', 'eng'),
  centre('eng-cloud', 'Cloud', 'eng-platform', 2_100_000),
  centre('eng-tools', 'Developer tools', 'eng-platform', 1_850_000),
  centre('eng-mobile', 'Mobile', 'eng', 1_600_000),
  centre('eng-quality', 'Quality', 'eng', 1_500_000),
  centre('sales', 'Sales', null),
  centre('sales-india', 'India', 'sales'),
  centre('sales-enterprise', 'Enterprise', 'sales-india', 1_300_000),
  centre('sales-midmarket', 'Mid-market', 'sales-india', 1_250_000),
  centre('sales-europe', 'Europe', 'sales', 1_300_000),
  centre('marketing', 'Marketing', null),
  centre('marketing-brand', 'Brand', 'marketing', 1_350_000),
  centre('marketing-events', 'Events', 'marketing', 1_650_000),
  centre('people', 'People', null),
  centre('people-hiring', 'Hiring', 'people', 1_700_000),
  centre('people-learning', 'Learning', 'people', 1_050_000),
  centre('finance', 'Finance and legal', null),
  centre('finance-accounts', 'Accounts', 'finance', 1_150_000),
  centre('finance-legal', 'Legal', 'finance', 1_100_000),
]

export const leafCostCentreIds = costCentres
  .filter((item) => !costCentres.some((other) => other.parentId === item.id))
  .map((item) => item.id)

/** Paise for one whole unit of each currency. Fixed sample rates, not live ones. */
export const exchangeRates: ExchangeRates = {
  INR: 100,
  USD: 8_750,
  EUR: 9_500,
  GBP: 11_200,
  JPY: 58,
}

/** The three people a visitor can act as. */
export const EMPLOYEE_ID = 'u-ananya'
export const MANAGER_ID = 'u-vikram'
export const FINANCE_ID = 'u-farah'

const personas: User[] = [
  { id: EMPLOYEE_ID, name: 'Ananya Rao', role: 'employee', costCentreId: 'eng-tools' },
  { id: MANAGER_ID, name: 'Vikram Menon', role: 'manager', costCentreId: 'eng' },
  { id: FINANCE_ID, name: 'Farah Qureshi', role: 'finance', costCentreId: 'finance-accounts' },
]

const otherManagers: User[] = [
  { id: 'u-meera', name: 'Meera Iyer', role: 'manager', costCentreId: 'sales' },
  { id: 'u-daniel', name: 'Daniel Pinto', role: 'manager', costCentreId: 'marketing' },
  { id: 'u-sunita', name: 'Sunita Das', role: 'manager', costCentreId: 'people' },
  { id: 'u-harish', name: 'Harish Nair', role: 'manager', costCentreId: 'finance' },
]

const EMPLOYEE_NAMES = [
  'Aarav Kulkarni',
  'Aisha Khan',
  'Amit Saxena',
  'Bhavna Shetty',
  'Chirag Patel',
  'Deepa Krishnan',
  'Elena Fernandes',
  'Gaurav Joshi',
  'Harini Subramanian',
  'Imran Sheikh',
  'Ishita Bose',
  'Jaspreet Gill',
  'Karthik Reddy',
  'Kavya Hegde',
  'Lakshmi Pillai',
  'Manish Tiwari',
  'Nandini Ghosh',
  'Neha Agarwal',
  'Omkar Desai',
  'Pooja Bhatt',
  'Pranav Murthy',
  'Rahul Chatterjee',
  'Riya Thomas',
  'Rohan Malhotra',
  'Sameer Ali',
  'Sanjana Prasad',
  'Shreya Banerjee',
  'Siddharth Rane',
  'Tanvi Mehta',
  'Tenzin Dorjee',
  'Usha Narayan',
  'Varun Chopra',
  'Vidya Ramesh',
  'Yash Gokhale',
  'Zoya Merchant',
  'Arjun Sethi',
]

const employees: User[] = EMPLOYEE_NAMES.map((name, index) => ({
  id: `u-${index + 1}`,
  name,
  role: 'employee',
  costCentreId: leafCostCentreIds[index % leafCostCentreIds.length] ?? 'eng-tools',
}))

export const users: User[] = [...personas, ...otherManagers, ...employees]
