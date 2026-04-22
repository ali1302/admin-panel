import type { PackageTier } from './types'

export const PACKAGE_TIER_OPTIONS: readonly PackageTier[] = ['Basic', 'Premium', 'Family']

export const DEFAULT_PACKAGE_TIER: PackageTier = 'Basic'

export function coercePackageTier(raw: string): PackageTier {
  return (PACKAGE_TIER_OPTIONS as readonly string[]).includes(raw)
    ? (raw as PackageTier)
    : DEFAULT_PACKAGE_TIER
}

/** Form `name` attributes — keep in sync with modal fields */
export const PACKAGE_FORM_FIELDS = {
  name: 'packageName',
  tier: 'packageType',
  priceKd: 'priceKd',
  features: 'features',
} as const

export const PACKAGE_UI = {
  page: {
    title: 'Package Management',
    subtitle: 'Manage subscription packages and pricing',
    addButton: '+ Add Package',
    gridAriaLabel: 'Subscription packages',
    emptyList: 'No packages yet. Use “Add Package” to create one.',
  },
  card: {
    featuresHeading: 'Features:',
    installmentsHeading: 'Installment Options:',
    featuresEmpty: 'No features listed.',
    pricePeriod: 'per 12 months',
    currency: 'KD',
  },
  modal: {
    title: 'Create New Package',
    editTitle: 'Edit Package',
    backdropCloseAria: 'Close dialog',
    dialogCloseAria: 'Close',
    nameLabel: 'Package Name',
    namePlaceholder: 'e.g., Gold Package',
    tierLabel: 'Package Type',
    priceLabel: 'Price (KD)',
    pricePlaceholder: '300',
    featuresLabel: 'Features (one per line)',
    featuresPlaceholder: 'Feature 1\nFeature 2\nFeature 3',
    featuresRows: 5,
    submitButton: 'Create Package',
    saveButton: 'Save changes',
    priceInputMin: 0,
    priceInputStep: 1,
  },
} as const

/** Used with `window.confirm` before removing a package from the list. */
export function formatPackageDeleteConfirmMessage(packageTitle: string): string {
  const title = packageTitle.replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim() || 'this package'
  return [
    `Delete package “${title}”?`,
    '',
    'This will permanently remove this package from the catalog. Any pricing and feature details shown to users will no longer be available for this entry.',
    '',
    'This action cannot be undone.',
    '',
    'Click OK to delete, or Cancel to keep the package.',
  ].join('\n')
}
