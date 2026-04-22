export type PackageTier = 'Basic' | 'Premium' | 'Family'

export type PackageCard = {
  id: string
  title: string
  tier: PackageTier | string
  priceKd: number
  features: readonly string[]
  installmentsKd: readonly number[]
}
