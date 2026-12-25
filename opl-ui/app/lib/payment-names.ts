import type { Player } from './types'

/** The name a player has with each payment app, so the admin can tell whose payment it is */
export const PAYMENT_NAMES = [
    { method: 'cashapp', field: 'cashapp_name', label: 'Cash App', placeholder: '$yourname' },
    { method: 'venmo', field: 'venmo_name', label: 'Venmo', placeholder: '@your-name' },
    {
        method: 'zelle',
        field: 'zelle_name',
        label: 'Zelle',
        placeholder: 'The name on your bank account',
    },
] as const

export type PaymentName = (typeof PAYMENT_NAMES)[number]

/** For their text fields */
export const PAYMENT_NAME_INPUT = { maxLength: 100, autoCapitalize: 'none' } as const

/** The name on the account a player pays from, if they've filled it in. Hidden from other players. */
export const paymentNameOf = (player: Player | undefined, method: string | null): string => {
    const name = PAYMENT_NAMES.find((n) => n.method === method)

    return (name && player?.[name.field]) ?? ''
}
