export const costBracketForAge = (age: number | null | undefined): string => {
    if (age === null || age === undefined) return '0';
    const num = Number(age);
    if (Number.isNaN(num)) return '0';

    if (num >= 12) return '200';
    if (num >= 5) return '100';
    return '0';
};
