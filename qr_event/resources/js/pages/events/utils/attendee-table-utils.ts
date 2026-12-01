import type { Attendee } from '../types';

export const formatPhoneNumber = (phoneNumber: string): string => {
    if (!phoneNumber) return '';
    const digits = phoneNumber.replace(/\D/g, '');
    if (digits.length !== 11) return phoneNumber;
    return `(${digits.substring(0, 4)}) ${digits.substring(4, 7)}-${digits.substring(7)}`;
};

export const calculateDueAmount = (attendee: Attendee): number => {
    return Number(attendee.amount_paid ?? 0);
};

export const agePassesFilter = (
    age: number | null,
    minAge: number,
    maxAge: number,
): boolean => {
    if (age === null) return true;
    return age >= minAge && age <= maxAge;
};

export const buildCSVContent = (
    headers: string[],
    rows: string[][],
    exportDate: string,
): string => {
    const csvHeaders = headers.map((h) => `"${h}"`).join(',');
    const csvRows = rows
        .map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
        .join('\n');

    return [csvHeaders, csvRows, '', `Exported on: ${exportDate}`].join('\n');
};

export const downloadCSV = (content: string, filename: string): void => {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);

    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
};
