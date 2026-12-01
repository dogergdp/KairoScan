export const calculateCostByAge = (age: number | undefined | null): number => {
    if (age === undefined || age === null) return 0;
    if (age >= 12) return 200;
    if (age >= 5) return 100;
    return 0;
};

export const normalizeFamilyColor = (color: string): string => {
    return (color || 'none').toLowerCase();
};

export const validatePaymentAmount = (amount: string): { valid: boolean; error?: string } => {
    const parsedAmount = Number(amount);
    if (Number.isNaN(parsedAmount) || parsedAmount < 0) {
        return { valid: false, error: 'Please enter a valid amount in pesos.' };
    }
    return { valid: true };
};
